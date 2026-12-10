import { ProceduralAudioEngine } from './audio';
import {
  applyBuff,
  computeAttackDamage,
  computeIncomingDamage,
  computeRunScore,
  createInitialPlayerStats,
  getDifficultyTier,
  getEnemyPoolForElapsed,
  getExpRequiredForLevel,
  getSwordEvolution,
  rollLevelUpBuffs,
  shouldSpawnBossAtTime,
  BUFF_DEFINITIONS,
} from './rules';
import { PixelSpriteBank } from './sprites';
import type {
  BuffDefinition,
  BuffId,
  EnemyKind,
  EnemyPolicy,
  GameState,
  HudSnapshot,
  PlayerStats,
  RunSummary,
} from './types';

interface EnemyEntity {
  active: boolean;
  id: number;
  kind: EnemyKind;
  policy: EnemyPolicy;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  expValue: number;
  facing: 1 | -1;
  walkPhase: number;
  flashTimer: number;
  slowTimer: number;
  burnTimer: number;
  burnDps: number;
  poisonTickTimer: number;
  hitCooldown: number;
  // AI state for chargers/ranged/boss
  aiPhase: 'move' | 'windup' | 'action' | 'recover' | 'ko';
  aiTimer: number;
  targetX: number;
  targetY: number;
  bossAttackKind: 'none' | 'smash' | 'dash' | 'summon';
  bossRage: boolean;
  koTimer: number;
  knockVx: number;
  knockVy: number;
}

interface ProjectileEntity {
  active: boolean;
  fromPlayer: boolean;
  kind: 'magic' | 'arrow' | 'bone' | 'fireball' | 'boss_orb';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  pierce: number;
  homing: boolean;
  color: string;
}

interface SlashEffect {
  active: boolean;
  kind: 'sword' | 'dual' | 'great' | 'spear' | 'lightning' | 'boss_smash' | 'shockwave';
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  timer: number;
  maxTimer: number;
  color: string;
  targetX: number;
  targetY: number;
}

interface ParticleEntity {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface DamageTextEntity {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  isCrit: boolean;
  life: number;
  maxLife: number;
}

interface ExpGemEntity {
  active: boolean;
  x: number;
  y: number;
  value: number;
  tier: 1 | 2 | 3;
  kind: 'exp' | 'heal' | 'magnet';
  bobPhase: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onLevelUpChoices: (choices: BuffDefinition[], stats: PlayerStats) => void;
  onGameOver: (summary: RunSummary) => void;
  onStateChange: (state: GameState) => void;
}

const MAX_ENEMIES = 210;
const MAX_PROJECTILES = 160;
const MAX_SLASHES = 40;
const MAX_PARTICLES = 320;
const MAX_DMG_TEXTS = 72;
const MAX_GEMS = 300;
const SPATIAL_CELL = 96;

const BOSS_NAMES = [
  'Dread Warlord Malakor',
  'Ash-Crown Ravager',
  'Abyssal Siegebreaker',
  'Eternal Doom Knight',
];

export class SurvivalGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private audio: ProceduralAudioEngine;
  private sprites: PixelSpriteBank;
  private groundPattern: CanvasPattern | null = null;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private state: GameState = 'title';
  private width = 1280;
  private height = 720;
  private dpr = 1;

  // Player state
  private playerX = 0;
  private playerY = 0;
  private playerFacing: 1 | -1 = 1;
  private playerAimAngle = 0;
  private playerWalkDist = 0;
  private playerSquashX = 1;
  private playerSquashY = 1;
  private playerHurtFlash = 0;
  private playerInvulnTimer = 0;
  private playerShieldRegenTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private dashBufferTimer = 0;

  private stats: PlayerStats = createInitialPlayerStats();
  private elapsedSeconds = 0;
  private kills = 0;
  private bossesDefeated = 0;
  private spawnedBossMinutes = new Set<number>();
  private nextEnemyId = 1;

  // Weapon timers
  private swordTimer = 0.2;
  private staffTimer = 0.5;
  private bowTimer = 0.7;
  private spearTimer = 0.8;
  private dualTimer = 0.4;
  private greatTimer = 1.4;
  private lightningTimer = 1.8;
  private poisonTimer = 0.4;
  private spawnTimer = 0.4;
  private hudSyncTimer = 0;

  // Juice & Camera
  private camX = 0;
  private camY = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private bossWarningText: string | null = null;
  private bossWarningTimer = 0;
  private deathDelayTimer = 0;
  private pendingGameOver = false;

  // Input
  private keysPressed = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private avgFrameDt = 1 / 60;

  // Pre-allocated pools
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private slashes: SlashEffect[] = [];
  private particles: ParticleEntity[] = [];
  private dmgTexts: DamageTextEntity[] = [];
  private gems: ExpGemEntity[] = [];
  private particleCursor = 0;
  private dmgCursor = 0;
  private slashCursor = 0;
  private spatialGrid = new Map<number, EnemyEntity[]>();

  // Ambient decor props (deterministic world pillars/torches)
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    audio: ProceduralAudioEngine,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.audio = audio;
    this.callbacks = callbacks;
    this.sprites = new PixelSpriteBank();

    const groundTile = this.sprites.createGroundTilePattern();
    this.groundPattern = this.ctx.createPattern(groundTile, 'repeat');

    this.initPools();
    this.attachInputListeners();
    this.handleResize();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (canvas.parentElement) {
      this.resizeObserver.observe(canvas.parentElement);
    }

    this.startLoop();
  }

  private initPools(): void {
    this.enemies = Array.from({ length: MAX_ENEMIES }, () => ({
      active: false,
      id: 0,
      kind: 'slime',
      policy: 'swarmer',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 16,
      hp: 10,
      maxHp: 10,
      speed: 70,
      damage: 8,
      expValue: 5,
      facing: 1,
      walkPhase: 0,
      flashTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      poisonTickTimer: 0,
      hitCooldown: 0,
      aiPhase: 'move',
      aiTimer: 0,
      targetX: 0,
      targetY: 0,
      bossAttackKind: 'none',
      bossRage: false,
      koTimer: 0,
      knockVx: 0,
      knockVy: 0,
    }));

    this.projectiles = Array.from({ length: MAX_PROJECTILES }, () => ({
      active: false,
      fromPlayer: true,
      kind: 'magic',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 6,
      damage: 10,
      life: 0,
      pierce: 0,
      homing: false,
      color: '#A855F7',
    }));

    this.slashes = Array.from({ length: MAX_SLASHES }, () => ({
      active: false,
      kind: 'sword',
      x: 0,
      y: 0,
      angle: 0,
      arc: 1.5,
      radius: 80,
      timer: 0,
      maxTimer: 0.2,
      color: '#F59E0B',
      targetX: 0,
      targetY: 0,
    }));

    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      life: 0,
      maxLife: 0.4,
      color: '#FFFFFF',
    }));

    this.dmgTexts = Array.from({ length: MAX_DMG_TEXTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -40,
      text: '',
      color: '#FFFFFF',
      isCrit: false,
      life: 0,
      maxLife: 0.65,
    }));

    this.gems = Array.from({ length: MAX_GEMS }, () => ({
      active: false,
      x: 0,
      y: 0,
      value: 5,
      tier: 1,
      kind: 'exp',
      bobPhase: 0,
    }));
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(320, Math.floor(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      if (this.state === 'playing') {
        e.preventDefault();
      }
    }

    if (e.repeat) return;

    if (this.state === 'playing' && code === 'Space') {
      this.dashBufferTimer = 0.14;
    }

    this.keysPressed.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
  };

  private onBlur = (): void => {
    this.keysPressed.clear();
    this.joyX = 0;
    this.joyY = 0;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysPressed.clear();
      this.joyX = 0;
      this.joyY = 0;
    }
  };

  private attachInputListeners(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  public setJoystickVector(dx: number, dy: number): void {
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      this.joyX = dx / mag;
      this.joyY = dy / mag;
    } else {
      this.joyX = dx;
      this.joyY = dy;
    }
  }

  public triggerDash(): void {
    if (this.state === 'playing') {
      this.dashBufferTimer = 0.14;
    }
  }

  public startNewRun(): void {
    this.audio.unlock();
    this.keysPressed.clear();
    this.joyX = 0;
    this.joyY = 0;

    this.playerX = 0;
    this.playerY = 0;
    this.camX = 0;
    this.camY = 0;
    this.playerFacing = 1;
    this.playerAimAngle = 0;
    this.playerWalkDist = 0;
    this.playerSquashX = 1;
    this.playerSquashY = 1;
    this.playerHurtFlash = 0;
    this.playerInvulnTimer = 0.8;
    this.playerShieldRegenTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashBufferTimer = 0;

    this.stats = createInitialPlayerStats();
    this.elapsedSeconds = 0;
    this.kills = 0;
    this.bossesDefeated = 0;
    this.spawnedBossMinutes.clear();
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.bossWarningText = null;
    this.bossWarningTimer = 0;
    this.pendingGameOver = false;
    this.deathDelayTimer = 0;

    this.swordTimer = 0.25;
    this.staffTimer = 0.5;
    this.bowTimer = 0.7;
    this.spearTimer = 0.8;
    this.dualTimer = 0.4;
    this.greatTimer = 1.4;
    this.lightningTimer = 1.8;
    this.poisonTimer = 0.4;
    this.spawnTimer = 0.35;

    for (const e of this.enemies) e.active = false;
    for (const p of this.projectiles) p.active = false;
    for (const s of this.slashes) s.active = false;
    for (const pt of this.particles) pt.active = false;
    for (const dt of this.dmgTexts) dt.active = false;
    for (const g of this.gems) g.active = false;

    // Seed initial opening monsters around the perimeter so combat begins cleanly within 1-2s
    for (let i = 0; i < 4; i++) {
      const ang = (Math.PI * 2 * i) / 4 + 0.4;
      this.spawnMonster('slime', Math.cos(ang) * 340, Math.sin(ang) * 340);
    }

    this.setState('playing');
    this.audio.setMusicTheme('exploration');
    this.emitHud();
  }

  public setState(next: GameState): void {
    this.state = next;
    this.callbacks.onStateChange(next);
    if (next === 'paused' || next === 'levelup' || next === 'gameover') {
      this.keysPressed.clear();
      this.joyX = 0;
      this.joyY = 0;
    }
    if (next === 'title') {
      this.audio.setMusicTheme('menu');
    } else if (next === 'paused') {
      this.audio.setMusicTheme('silent');
    } else if (next === 'playing') {
      this.updateMusicTheme();
    }
  }

  public selectLevelUpBuff(buffId: BuffId): void {
    if (this.state !== 'levelup') return;
    this.stats = applyBuff(this.stats, buffId);
    this.audio.playSfx('buffPickup');

    // Level-up shockwave pushes back nearby enemies fairly
    this.spawnSlash({
      kind: 'shockwave',
      x: this.playerX,
      y: this.playerY,
      angle: 0,
      arc: Math.PI * 2,
      radius: 170,
      maxTimer: 0.32,
      color: '#F59E0B',
      targetX: this.playerX,
      targetY: this.playerY,
    });
    for (const e of this.enemies) {
      if (!e.active || e.aiPhase === 'ko') continue;
      const dx = e.x - this.playerX;
      const dy = e.y - this.playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < 175) {
        const push = e.kind === 'boss' ? 90 : 240;
        e.knockVx += (dx / dist) * push;
        e.knockVy += (dy / dist) * push;
      }
    }

    // Check if excess EXP triggers another level right away
    if (this.stats.exp >= this.stats.expToNext) {
      this.triggerLevelUp();
    } else {
      this.setState('playing');
      this.emitHud();
    }
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.lastTimestamp === 0) this.lastTimestamp = now;
      const rawDt = Math.max(0.001, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);
      this.avgFrameDt = this.avgFrameDt * 0.92 + rawDt * 0.08;

      if (this.state === 'playing') {
        this.updatePlaying(dt);
      } else if (this.state === 'title') {
        this.camX += dt * 18;
        this.camY += dt * 8;
      }

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private updatePlaying(dt: number): void {
    // Handle death beat delay before Game Over modal opens
    if (this.pendingGameOver) {
      this.deathDelayTimer -= dt;
      this.updateVisualEffects(dt);
      if (this.deathDelayTimer <= 0) {
        this.pendingGameOver = false;
        this.finalizeGameOver();
      }
      return;
    }

    // Visual timers always advance in real dt
    this.updateVisualEffects(dt);

    // Hitstop pauses gameplay physics briefly for impactful heavy hits
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.elapsedSeconds += dt;
    const difficulty = getDifficultyTier(this.elapsedSeconds);

    // Passive HP Regen & Shield Recharge
    if (this.stats.hp < this.stats.maxHp && this.stats.hpRegen > 0) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + this.stats.hpRegen * dt);
    }
    if (this.stats.shieldCharges < this.stats.maxShieldCharges) {
      this.playerShieldRegenTimer += dt;
      if (this.playerShieldRegenTimer >= 10) {
        this.playerShieldRegenTimer = 0;
        this.stats.shieldCharges += 1;
        this.spawnParticles(this.playerX, this.playerY, '#6366F1', 10, 110);
      }
    }

    // Boss warning banner decay
    if (this.bossWarningTimer > 0) {
      this.bossWarningTimer -= dt;
      if (this.bossWarningTimer <= 0) {
        this.bossWarningText = null;
      }
    }

    // Update Player movement & Dash
    this.updatePlayerMovement(dt);

    // Boss spawn check (5, 10, 15, 20... minutes)
    const bossMinute = shouldSpawnBossAtTime(this.elapsedSeconds, this.spawnedBossMinutes);
    if (bossMinute !== null) {
      this.spawnedBossMinutes.add(bossMinute);
      this.spawnBoss(bossMinute);
    }

    // Regular monster spawning
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = difficulty.spawnInterval;
      this.spawnWaveBatch(difficulty);
    }

    // Update Weapons & Auto-Attacks
    this.updateWeapons(dt);

    // Rebuild spatial grid for active enemies
    this.rebuildSpatialGrid();

    // Update Enemies
    this.updateEnemies(dt, difficulty);

    // Update Projectiles
    this.updateProjectiles(dt);

    // Update EXP Gems & Pickups
    this.updateGems(dt);

    // Update camera smoothly onto player
    const camLerp = 1 - Math.exp(-12 * dt);
    this.camX += (this.playerX - this.camX) * camLerp;
    this.camY += (this.playerY - this.camY) * camLerp;

    // Periodic HUD sync (~12 Hz)
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.085) {
      this.hudSyncTimer = 0;
      this.emitHud();
      this.updateMusicTheme();
    }
  }

  private updateVisualEffects(dt: number): void {
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    this.playerHurtFlash = Math.max(0, this.playerHurtFlash - dt);
    this.playerInvulnTimer = Math.max(0, this.playerInvulnTimer - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);

    // Recover squash & stretch smoothly
    const squashLerp = 1 - Math.exp(-16 * dt);
    this.playerSquashX += (1 - this.playerSquashX) * squashLerp;
    this.playerSquashY += (1 - this.playerSquashY) * squashLerp;

    for (const s of this.slashes) {
      if (!s.active) continue;
      s.timer -= dt;
      if (s.timer <= 0) s.active = false;
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (const t of this.dmgTexts) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.92;
    }
  }

  private updatePlayerMovement(dt: number): void {
    let mx = this.joyX;
    let my = this.joyY;

    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) mx -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) mx += 1;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) my -= 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) my += 1;

    const mag = Math.hypot(mx, my);
    if (mag > 0.01) {
      mx /= Math.max(1, mag);
      my /= Math.max(1, mag);
      if (Math.abs(mx) > 0.1) {
        this.playerFacing = mx < 0 ? -1 : 1;
      }
      this.playerAimAngle = Math.atan2(my, mx);
    }

    // Input-buffered Dash
    if (this.dashBufferTimer > 0 && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.dashBufferTimer = 0;
      this.dashTimer = 0.16;
      this.dashCooldown = 2.2;
      this.playerInvulnTimer = Math.max(this.playerInvulnTimer, 0.24);
      this.dashDirX = mag > 0.05 ? mx : this.playerFacing;
      this.dashDirY = mag > 0.05 ? my : 0;
      const dMag = Math.hypot(this.dashDirX, this.dashDirY) || 1;
      this.dashDirX /= dMag;
      this.dashDirY /= dMag;
      this.playerSquashX = 1.28;
      this.playerSquashY = 0.76;
      this.audio.playSfx('dash');
      this.spawnParticles(this.playerX, this.playerY, '#F59E0B', 10, 140);
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = this.stats.moveSpeed * 3.1;
      this.playerX += this.dashDirX * dashSpeed * dt;
      this.playerY += this.dashDirY * dashSpeed * dt;
      this.spawnParticles(this.playerX, this.playerY, '#9CA3AF', 1, 35);
      return;
    }

    if (mag > 0.05) {
      const step = this.stats.moveSpeed * dt;
      this.playerX += mx * step;
      this.playerY += my * step;
      this.playerWalkDist += step * Math.min(1, mag);
    }
  }

  private rebuildSpatialGrid(): void {
    this.spatialGrid.clear();
    for (const e of this.enemies) {
      if (!e.active || e.aiPhase === 'ko') continue;
      const cx = Math.floor(e.x / SPATIAL_CELL);
      const cy = Math.floor(e.y / SPATIAL_CELL);
      const key = ((cx + 32768) << 16) | (cy + 32768);
      let cell = this.spatialGrid.get(key);
      if (!cell) {
        cell = [];
        this.spatialGrid.set(key, cell);
      }
      cell.push(e);
    }
  }

  private queryEnemiesInRadius(x: number, y: number, radius: number): EnemyEntity[] {
    const minCx = Math.floor((x - radius) / SPATIAL_CELL);
    const maxCx = Math.floor((x + radius) / SPATIAL_CELL);
    const minCy = Math.floor((y - radius) / SPATIAL_CELL);
    const maxCy = Math.floor((y + radius) / SPATIAL_CELL);
    const results: EnemyEntity[] = [];

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = ((cx + 32768) << 16) | (cy + 32768);
        const cell = this.spatialGrid.get(key);
        if (!cell) continue;
        for (const e of cell) {
          const dx = e.x - x;
          const dy = e.y - y;
          if (dx * dx + dy * dy <= (radius + e.radius) * (radius + e.radius)) {
            results.push(e);
          }
        }
      }
    }
    return results;
  }

  private findNearestEnemy(maxRange = 620): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD2 = maxRange * maxRange;
    for (const e of this.enemies) {
      if (!e.active || e.aiPhase === 'ko') continue;
      const dx = e.x - this.playerX;
      const dy = e.y - this.playerY;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  private updateWeapons(dt: number): void {
    const spd = this.stats.attackSpeedMultiplier;

    // 1. Primary Sword Auto-Attack
    this.swordTimer -= dt * spd;
    if (this.swordTimer <= 0) {
      this.swordTimer = 0.62;
      this.firePrimarySword();
    }

    // 2. Magic Staff (homing arcane bolts)
    const staffLvl = this.stats.secondaryWeapons.magic_staff ?? 0;
    if (staffLvl > 0) {
      this.staffTimer -= dt * spd;
      if (this.staffTimer <= 0) {
        this.staffTimer = Math.max(0.35, 1.05 - staffLvl * 0.1);
        const count = 1 + Math.floor((staffLvl - 1) / 2) + this.stats.multiShot;
        const target = this.findNearestEnemy(560);
        const baseAngle = target
          ? Math.atan2(target.y - this.playerY, target.x - this.playerX)
          : this.playerAimAngle;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.24;
          this.spawnProjectile({
            fromPlayer: true,
            kind: 'magic',
            x: this.playerX,
            y: this.playerY,
            angle: baseAngle + offset,
            speed: 370,
            radius: 7,
            damage: 14 + staffLvl * 6,
            life: 1.5,
            pierce: 0,
            homing: true,
            color: '#A855F7',
          });
        }
      }
    }

    // 3. Hunter Bow (piercing arrows)
    const bowLvl = this.stats.secondaryWeapons.bow ?? 0;
    if (bowLvl > 0) {
      this.bowTimer -= dt * spd;
      if (this.bowTimer <= 0) {
        this.bowTimer = Math.max(0.45, 1.25 - bowLvl * 0.12);
        const count = 1 + Math.floor(bowLvl / 2) + this.stats.multiShot;
        const target = this.findNearestEnemy(640);
        const baseAngle = target
          ? Math.atan2(target.y - this.playerY, target.x - this.playerX)
          : this.playerAimAngle;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.15;
          this.spawnProjectile({
            fromPlayer: true,
            kind: 'arrow',
            x: this.playerX,
            y: this.playerY,
            angle: baseAngle + offset,
            speed: 580,
            radius: 6,
            damage: 18 + bowLvl * 7,
            life: 1.15,
            pierce: 2 + bowLvl,
            homing: false,
            color: '#A3E635',
          });
        }
      }
    }

    // 4. War Spear (long linear thrust)
    const spearLvl = this.stats.secondaryWeapons.spear ?? 0;
    if (spearLvl > 0) {
      this.spearTimer -= dt * spd;
      if (this.spearTimer <= 0) {
        this.spearTimer = Math.max(0.5, 1.1 - spearLvl * 0.08);
        const target = this.findNearestEnemy(230);
        const angle = target
          ? Math.atan2(target.y - this.playerY, target.x - this.playerX)
          : this.playerAimAngle;
        const reach = 148 + spearLvl * 14;
        this.spawnSlash({
          kind: 'spear',
          x: this.playerX,
          y: this.playerY,
          angle,
          arc: 0.35,
          radius: reach,
          maxTimer: 0.18,
          color: '#EAB308',
          targetX: this.playerX + Math.cos(angle) * reach,
          targetY: this.playerY + Math.sin(angle) * reach,
        });
        this.damageEnemiesInCone(angle, 0.42, reach, 22 + spearLvl * 8, 220);
      }
    }

    // 5. Dual Blade (rapid twin cross-slashes)
    const dualLvl = this.stats.secondaryWeapons.dual_blade ?? 0;
    if (dualLvl > 0) {
      this.dualTimer -= dt * spd;
      if (this.dualTimer <= 0) {
        this.dualTimer = Math.max(0.24, 0.56 - dualLvl * 0.05);
        const target = this.findNearestEnemy(150);
        const angle = target
          ? Math.atan2(target.y - this.playerY, target.x - this.playerX)
          : this.playerAimAngle;
        const reach = 82 + dualLvl * 6;
        this.spawnSlash({
          kind: 'dual',
          x: this.playerX,
          y: this.playerY,
          angle,
          arc: Math.PI * 0.9,
          radius: reach,
          maxTimer: 0.14,
          color: '#FB7185',
          targetX: 0,
          targetY: 0,
        });
        this.damageEnemiesInCone(angle, Math.PI * 0.9, reach, 13 + dualLvl * 5, 95);
      }
    }

    // 6. Great Sword (massive heavy cleave)
    const greatLvl = this.stats.secondaryWeapons.great_sword ?? 0;
    if (greatLvl > 0) {
      this.greatTimer -= dt * spd;
      if (this.greatTimer <= 0) {
        this.greatTimer = Math.max(0.95, 1.85 - greatLvl * 0.12);
        const reach = 135 + greatLvl * 12;
        this.spawnSlash({
          kind: 'great',
          x: this.playerX,
          y: this.playerY,
          angle: this.playerAimAngle,
          arc: Math.PI * 1.45,
          radius: reach,
          maxTimer: 0.24,
          color: '#F59E0B',
          targetX: 0,
          targetY: 0,
        });
        this.damageEnemiesInCone(this.playerAimAngle, Math.PI * 1.45, reach, 34 + greatLvl * 11, 320);
        this.cameraTrauma = Math.min(0.4, this.cameraTrauma + 0.12);
      }
    }

    // 7. Lightning Strike Buff
    if (this.stats.lightningLevel > 0) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = Math.max(0.95, 2.5 - this.stats.lightningLevel * 0.25);
        const bolts = 1 + Math.floor(this.stats.lightningLevel / 2);
        const nearby = this.queryEnemiesInRadius(this.playerX, this.playerY, 380);
        if (nearby.length > 0) {
          this.audio.playSfx('lightning');
          for (let i = 0; i < Math.min(bolts, nearby.length); i++) {
            const target = nearby[Math.floor(Math.random() * nearby.length)];
            this.spawnSlash({
              kind: 'lightning',
              x: target.x,
              y: target.y - 220,
              angle: 0,
              arc: 0,
              radius: 56,
              maxTimer: 0.22,
              color: '#60A5FA',
              targetX: target.x,
              targetY: target.y,
            });
            const { damage, isCrit } = computeAttackDamage(
              24 + this.stats.lightningLevel * 12,
              this.stats.attackMultiplier,
              this.stats.critChance,
              this.stats.critDamageMultiplier
            );
            this.hitEnemy(target, damage, isCrit, 0, 0, '#60A5FA');
          }
        }
      }
    }

    // 8. Poison Aura Buff
    if (this.stats.poisonAuraLevel > 0) {
      this.poisonTimer -= dt;
      if (this.poisonTimer <= 0) {
        this.poisonTimer = 0.45;
        const auraRadius = 86 + this.stats.poisonAuraLevel * 16;
        const targets = this.queryEnemiesInRadius(this.playerX, this.playerY, auraRadius);
        for (const e of targets) {
          const dmg = Math.max(2, Math.round((4 + this.stats.poisonAuraLevel * 3) * this.stats.attackMultiplier));
          this.hitEnemy(e, dmg, false, 0, 0, '#4ADE80');
        }
      }
    }
  }

  private firePrimarySword(): void {
    const sword = getSwordEvolution(this.stats);
    const nearest = this.findNearestEnemy(sword.range + 110);
    const baseAngle = nearest
      ? Math.atan2(nearest.y - this.playerY, nearest.x - this.playerX)
      : this.playerFacing === 1
        ? 0
        : Math.PI;

    const waves = 1 + this.stats.multiShot;
    this.audio.playSfx('swordSlash');
    this.playerSquashX = 1.15;
    this.playerSquashY = 0.88;

    for (let w = 0; w < waves; w++) {
      const ang = baseAngle + (w === 0 ? 0 : w % 2 === 1 ? Math.PI : 0.35 * w);
      this.spawnSlash({
        kind: 'sword',
        x: this.playerX,
        y: this.playerY,
        angle: ang,
        arc: sword.arcRadians,
        radius: sword.range,
        maxTimer: 0.19,
        color: sword.color,
        targetX: 0,
        targetY: 0,
      });

      const baseDmg = 18 + sword.damageBonus + this.stats.level * 2;
      this.damageEnemiesInCone(ang, sword.arcRadians, sword.range, baseDmg, 165, true);
    }
  }

  private damageEnemiesInCone(
    angle: number,
    arc: number,
    range: number,
    baseDamage: number,
    knockback: number,
    applySwordElements = false
  ): void {
    const candidates = this.queryEnemiesInRadius(this.playerX, this.playerY, range + 20);
    const halfArc = arc * 0.52;
    let hitAny = false;

    for (const e of candidates) {
      const dx = e.x - this.playerX;
      const dy = e.y - this.playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > range + e.radius) continue;

      let diff = Math.atan2(dy, dx) - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      if (Math.abs(diff) <= halfArc || dist < 26) {
        const { damage, isCrit } = computeAttackDamage(
          baseDamage,
          this.stats.attackMultiplier,
          this.stats.critChance,
          this.stats.critDamageMultiplier
        );
        const nx = dist > 0.01 ? dx / dist : Math.cos(angle);
        const ny = dist > 0.01 ? dy / dist : Math.sin(angle);
        const kb = e.kind === 'boss' ? knockback * 0.18 : knockback;

        if (applySwordElements) {
          const sword = getSwordEvolution(this.stats);
          if (this.stats.fireSwordLevel > 0 || sword.elemental === 'fire' || sword.elemental === 'legendary') {
            e.burnTimer = 2.8;
            e.burnDps = 6 + this.stats.fireSwordLevel * 5;
          }
          if (this.stats.iceSwordLevel > 0) {
            e.slowTimer = 2.5 + this.stats.iceSwordLevel * 0.4;
          }
        }

        this.hitEnemy(e, damage, isCrit, nx * kb, ny * kb);
        hitAny = true;
      }
    }

    if (hitAny) {
      this.cameraTrauma = Math.min(0.45, this.cameraTrauma + 0.08);
    }
  }

  private hitEnemy(
    e: EnemyEntity,
    damage: number,
    isCrit: boolean,
    knockVx: number,
    knockVy: number,
    overrideColor?: string
  ): void {
    if (!e.active || e.aiPhase === 'ko') return;
    e.hp -= damage;
    e.flashTimer = 0.055;
    e.knockVx += knockVx;
    e.knockVy += knockVy;

    // Life steal chance
    if (this.stats.lifeSteal > 0 && Math.random() < this.stats.lifeSteal) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 3);
    }

    this.spawnDamageText(
      e.x + (Math.random() - 0.5) * 14,
      e.y - e.radius - 6,
      isCrit ? `${damage}!` : `${damage}`,
      overrideColor ?? (isCrit ? '#FBBF24' : '#F8FAFC'),
      isCrit
    );

    if (isCrit) {
      this.audio.playSfx('criticalHit');
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
      this.spawnParticles(e.x, e.y, '#FBBF24', 8, 160);
    } else {
      this.audio.playSfx('enemyHit');
      this.spawnParticles(e.x, e.y, overrideColor ?? '#E5E7EB', 4, 110);
    }

    if (e.hp <= 0) {
      e.hp = 0;
      e.aiPhase = 'ko';
      e.koTimer = e.kind === 'boss' ? 0.5 : 0.25;
      this.kills += 1;
      this.audio.playSfx(e.kind === 'boss' ? 'explosion' : 'enemyDeath');

      if (e.kind === 'boss') {
        this.bossesDefeated += 1;
        this.hitstopTimer = 0.075;
        this.cameraTrauma = 0.72;
        this.spawnParticles(e.x, e.y, '#F97316', 28, 260);
        this.spawnGem(e.x, e.y, e.expValue, 3, 'exp');
        this.spawnGem(e.x + 28, e.y, 40, 2, 'heal');
        this.spawnGem(e.x - 28, e.y, 1, 3, 'magnet');
      } else if (e.kind === 'elite') {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
        this.cameraTrauma = Math.min(0.6, this.cameraTrauma + 0.22);
        this.spawnParticles(e.x, e.y, '#FBBF24', 16, 190);
        this.spawnGem(e.x, e.y, e.expValue, 3, 'exp');
        if (Math.random() < 0.45) {
          this.spawnGem(e.x + 14, e.y, 20, 2, 'heal');
        }
      } else {
        this.spawnParticles(e.x, e.y, '#DC2626', 8, 130);
        this.spawnGem(
          e.x,
          e.y,
          e.expValue,
          e.expValue >= 18 ? 2 : 1,
          Math.random() < 0.025 ? 'heal' : 'exp'
        );
      }
    }
  }

  private spawnWaveBatch(difficulty: ReturnType<typeof getDifficultyTier>): void {
    let activeCount = 0;
    for (const e of this.enemies) {
      if (e.active) activeCount += 1;
    }
    if (activeCount >= difficulty.maxMonsters) return;

    const pool = getEnemyPoolForElapsed(this.elapsedSeconds);
    const batchCount = this.elapsedSeconds < 25 ? 1 : this.elapsedSeconds < 120 ? 2 : 3;

    for (let i = 0; i < batchCount; i++) {
      if (activeCount >= difficulty.maxMonsters) break;
      const angle = Math.random() * Math.PI * 2;
      const spawnDist = Math.max(this.width, this.height) * 0.56 + 70 + Math.random() * 90;
      const sx = this.playerX + Math.cos(angle) * spawnDist;
      const sy = this.playerY + Math.sin(angle) * spawnDist;

      const isElite = this.elapsedSeconds > 45 && Math.random() < difficulty.eliteChance;
      const kind: EnemyKind = isElite
        ? 'elite'
        : pool[Math.floor(Math.random() * pool.length)];

      this.spawnMonster(kind, sx, sy);
      activeCount += 1;
    }
  }

  private spawnMonster(kind: EnemyKind, x: number, y: number): void {
    const slot = this.enemies.find((e) => !e.active);
    if (!slot) return;

    const diff = getDifficultyTier(this.elapsedSeconds);
    let baseHp = 24;
    let baseSpeed = 76;
    let baseDmg = 8;
    let radius = 15;
    let exp = 7;
    let policy: EnemyPolicy = 'swarmer';

    switch (kind) {
      case 'slime':
        baseHp = 22;
        baseSpeed = 72;
        baseDmg = 7;
        radius = 15;
        exp = 6;
        policy = 'swarmer';
        break;
      case 'zombie':
        baseHp = 38;
        baseSpeed = 62;
        baseDmg = 10;
        radius = 16;
        exp = 8;
        policy = 'swarmer';
        break;
      case 'skeleton':
        baseHp = 26;
        baseSpeed = 84;
        baseDmg = 11;
        radius = 15;
        exp = 10;
        policy = 'ranged_kiter';
        break;
      case 'goblin':
        baseHp = 30;
        baseSpeed = 112;
        baseDmg = 10;
        radius = 14;
        exp = 10;
        policy = 'flanker';
        break;
      case 'orc':
        baseHp = 78;
        baseSpeed = 78;
        baseDmg = 16;
        radius = 21;
        exp = 18;
        policy = 'charger';
        break;
      case 'demon':
        baseHp = 64;
        baseSpeed = 90;
        baseDmg = 16;
        radius = 18;
        exp = 20;
        policy = 'caster';
        break;
      case 'shadow_beast':
        baseHp = 88;
        baseSpeed = 128;
        baseDmg = 19;
        radius = 18;
        exp = 24;
        policy = 'flanker';
        break;
      case 'elite':
        baseHp = 210;
        baseSpeed = 88;
        baseDmg = 22;
        radius = 24;
        exp = 45;
        policy = 'charger';
        break;
      case 'boss':
        baseHp = 1400;
        baseSpeed = 78;
        baseDmg = 28;
        radius = 38;
        exp = 250;
        policy = 'boss';
        break;
    }

    slot.active = true;
    slot.id = this.nextEnemyId++;
    slot.kind = kind;
    slot.policy = policy;
    slot.x = x;
    slot.y = y;
    slot.vx = 0;
    slot.vy = 0;
    slot.radius = radius;
    slot.maxHp = Math.round(baseHp * diff.hpMultiplier);
    slot.hp = slot.maxHp;
    slot.speed = baseSpeed * diff.speedMultiplier;
    slot.damage = Math.round(baseDmg * diff.damageMultiplier);
    slot.expValue = exp;
    slot.facing = x > this.playerX ? -1 : 1;
    slot.walkPhase = Math.random() * 10;
    slot.flashTimer = 0;
    slot.slowTimer = 0;
    slot.burnTimer = 0;
    slot.burnDps = 0;
    slot.poisonTickTimer = 0;
    slot.hitCooldown = 0;
    slot.aiPhase = 'move';
    slot.aiTimer = kind === 'boss' ? 2.4 : 1.0 + Math.random() * 1.4;
    slot.targetX = this.playerX;
    slot.targetY = this.playerY;
    slot.bossAttackKind = 'none';
    slot.bossRage = false;
    slot.koTimer = 0;
    slot.knockVx = 0;
    slot.knockVy = 0;
  }

  private spawnBoss(minuteMark: number): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.max(this.width, this.height) * 0.45 + 60;
    this.spawnMonster(
      'boss',
      this.playerX + Math.cos(angle) * dist,
      this.playerY + Math.sin(angle) * dist
    );
    const bossIdx = Math.max(0, Math.floor(minuteMark / 5) - 1) % BOSS_NAMES.length;
    this.bossWarningText = `${BOSS_NAMES[bossIdx]} Approaches!`;
    this.bossWarningTimer = 4.2;
    this.cameraTrauma = 0.55;
    this.audio.playSfx('bossRoar');
    this.updateMusicTheme();
  }

  private updateEnemies(dt: number, diff: ReturnType<typeof getDifficultyTier>): void {
    // Crowd attack token pool (max 4 simultaneous ranged/charger telegraphs)
    let activeAttackerTokens = 0;
    for (const e of this.enemies) {
      if (e.active && (e.aiPhase === 'windup' || e.aiPhase === 'action') && e.kind !== 'boss') {
        activeAttackerTokens += 1;
      }
    }

    for (const e of this.enemies) {
      if (!e.active) continue;

      if (e.flashTimer > 0) e.flashTimer -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.hitCooldown > 0) e.hitCooldown -= dt;

      // Burn DoT
      if (e.burnTimer > 0 && e.aiPhase !== 'ko') {
        e.burnTimer -= dt;
        e.poisonTickTimer -= dt;
        if (e.poisonTickTimer <= 0) {
          e.poisonTickTimer = 0.5;
          this.hitEnemy(e, Math.max(1, Math.round(e.burnDps * 0.5)), false, 0, 0, '#F97316');
        }
      }

      if (e.aiPhase === 'ko') {
        e.koTimer -= dt;
        e.x += e.knockVx * dt;
        e.y += e.knockVy * dt;
        e.knockVx *= 0.86;
        e.knockVy *= 0.86;
        if (e.koTimer <= 0) {
          e.active = false;
        }
        continue;
      }

      const dx = this.playerX - e.x;
      const dy = this.playerY - e.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const nx = dx / dist;
      const ny = dy / dist;
      if (Math.abs(dx) > 4) e.facing = dx < 0 ? -1 : 1;

      const slowFactor = e.slowTimer > 0 ? 0.58 : 1;
      const effectiveSpeed = e.speed * slowFactor;

      // Apply knockback decay
      if (Math.abs(e.knockVx) > 2 || Math.abs(e.knockVy) > 2) {
        e.x += e.knockVx * dt;
        e.y += e.knockVy * dt;
        e.knockVx *= Math.exp(-10 * dt);
        e.knockVy *= Math.exp(-10 * dt);
      }

      // Behavior Policies
      if (e.policy === 'swarmer') {
        e.x += nx * effectiveSpeed * dt;
        e.y += ny * effectiveSpeed * dt;
        e.walkPhase += effectiveSpeed * dt * 0.08;
      } else if (e.policy === 'flanker') {
        // Orbit/weave when mid-range, pounce when close
        const angle = Math.atan2(dy, dx);
        const strafeDir = e.id % 2 === 0 ? 1 : -1;
        const moveAngle = dist > 110 ? angle + strafeDir * 0.65 : angle;
        const boost = dist <= 110 ? 1.32 : 1.0;
        e.x += Math.cos(moveAngle) * effectiveSpeed * boost * dt;
        e.y += Math.sin(moveAngle) * effectiveSpeed * boost * dt;
        e.walkPhase += effectiveSpeed * dt * 0.1;
      } else if (e.policy === 'ranged_kiter' || e.policy === 'caster') {
        if (e.aiPhase === 'move') {
          const preferredDist = e.policy === 'caster' ? 270 : 230;
          if (dist > preferredDist + 30) {
            e.x += nx * effectiveSpeed * dt;
            e.y += ny * effectiveSpeed * dt;
          } else if (dist < preferredDist - 55) {
            e.x -= nx * effectiveSpeed * 0.7 * dt;
            e.y -= ny * effectiveSpeed * 0.7 * dt;
          } else {
            // Lateral kite
            e.x += -ny * effectiveSpeed * 0.5 * (e.id % 2 === 0 ? 1 : -1) * dt;
            e.y += nx * effectiveSpeed * 0.5 * (e.id % 2 === 0 ? 1 : -1) * dt;
          }
          e.aiTimer -= dt;
          if (e.aiTimer <= 0 && dist < 420 && activeAttackerTokens < 4) {
            activeAttackerTokens += 1;
            e.aiPhase = 'windup';
            e.aiTimer = 0.48;
            e.targetX = this.playerX;
            e.targetY = this.playerY;
          }
        } else if (e.aiPhase === 'windup') {
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            const aimAngle = Math.atan2(e.targetY - e.y, e.targetX - e.x);
            this.spawnProjectile({
              fromPlayer: false,
              kind: e.policy === 'caster' ? 'fireball' : 'bone',
              x: e.x,
              y: e.y,
              angle: aimAngle,
              speed: e.policy === 'caster' ? 245 : 220,
              radius: e.policy === 'caster' ? 8 : 6,
              damage: Math.max(6, Math.round(e.damage * 0.85)),
              life: 2.3,
              pierce: 0,
              homing: false,
              color: e.policy === 'caster' ? '#F97316' : '#E7E5E4',
            });
            e.aiPhase = 'move';
            e.aiTimer = 2.0 + Math.random() * 1.2;
          }
        }
        e.walkPhase += effectiveSpeed * dt * 0.08;
      } else if (e.policy === 'charger') {
        if (e.aiPhase === 'move') {
          e.x += nx * effectiveSpeed * dt;
          e.y += ny * effectiveSpeed * dt;
          e.aiTimer -= dt;
          if (e.aiTimer <= 0 && dist < 240 && dist > 65 && activeAttackerTokens < 4) {
            activeAttackerTokens += 1;
            e.aiPhase = 'windup';
            e.aiTimer = 0.55;
            e.targetX = this.playerX;
            e.targetY = this.playerY;
          }
        } else if (e.aiPhase === 'windup') {
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            const chargeAng = Math.atan2(e.targetY - e.y, e.targetX - e.x);
            e.vx = Math.cos(chargeAng) * effectiveSpeed * 3.1;
            e.vy = Math.sin(chargeAng) * effectiveSpeed * 3.1;
            e.aiPhase = 'action';
            e.aiTimer = 0.38;
          }
        } else if (e.aiPhase === 'action') {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiPhase = 'recover';
            e.aiTimer = 0.45;
          }
        } else if (e.aiPhase === 'recover') {
          e.aiTimer -= dt;
          if (e.aiTimer <= 0) {
            e.aiPhase = 'move';
            e.aiTimer = 2.4 + Math.random() * 1.2;
          }
        }
        e.walkPhase += effectiveSpeed * dt * 0.07;
      } else if (e.policy === 'boss') {
        this.updateBossBehavior(e, dt, dx, dy, dist, nx, ny, effectiveSpeed, diff);
      }

      // Soft separation between nearby monsters via spatial grid
      const cx = Math.floor(e.x / SPATIAL_CELL);
      const cy = Math.floor(e.y / SPATIAL_CELL);
      const key = ((cx + 32768) << 16) | (cy + 32768);
      const cell = this.spatialGrid.get(key);
      if (cell) {
        for (const other of cell) {
          if (other === e || other.aiPhase === 'ko') continue;
          const sdx = e.x - other.x;
          const sdy = e.y - other.y;
          const minSep = e.radius + other.radius;
          const sd2 = sdx * sdx + sdy * sdy;
          if (sd2 > 0.01 && sd2 < minSep * minSep) {
            const sd = Math.sqrt(sd2);
            const push = ((minSep - sd) * 0.45) / sd;
            e.x += sdx * push * 0.5;
            e.y += sdy * push * 0.5;
          }
        }
      }

      // Contact damage with player
      const pDist = Math.hypot(this.playerX - e.x, this.playerY - e.y);
      if (pDist < e.radius + 14 && e.hitCooldown <= 0) {
        e.hitCooldown = 0.55;
        this.damagePlayer(e.damage);
      }

      // Despawn far stray non-boss monsters and wrap them closer so action stays lively
      if (e.kind !== 'boss' && pDist > 1250) {
        const wrapAng = Math.random() * Math.PI * 2;
        const wrapDist = Math.max(this.width, this.height) * 0.55 + 80;
        e.x = this.playerX + Math.cos(wrapAng) * wrapDist;
        e.y = this.playerY + Math.sin(wrapAng) * wrapDist;
      }
    }
  }

  private updateBossBehavior(
    e: EnemyEntity,
    dt: number,
    _dx: number,
    _dy: number,
    dist: number,
    nx: number,
    ny: number,
    effectiveSpeed: number,
    _diff: ReturnType<typeof getDifficultyTier>
  ): void {
    if (!e.bossRage && e.hp <= e.maxHp * 0.4) {
      e.bossRage = true;
      this.bossWarningText = 'Boss Enraged!';
      this.bossWarningTimer = 2.5;
      this.audio.playSfx('bossRoar');
      this.spawnParticles(e.x, e.y, '#DC2626', 24, 210);
    }

    const rageMult = e.bossRage ? 1.35 : 1;

    if (e.aiPhase === 'move') {
      e.x += nx * effectiveSpeed * rageMult * dt;
      e.y += ny * effectiveSpeed * rageMult * dt;
      e.walkPhase += effectiveSpeed * dt * 0.07;
      e.aiTimer -= dt * rageMult;
      if (e.aiTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.42 && dist < 340) {
          e.bossAttackKind = 'smash';
          e.aiPhase = 'windup';
          e.aiTimer = 0.7;
          e.targetX = this.playerX;
          e.targetY = this.playerY;
        } else if (roll < 0.78) {
          e.bossAttackKind = 'dash';
          e.aiPhase = 'windup';
          e.aiTimer = 0.58;
          e.targetX = this.playerX;
          e.targetY = this.playerY;
        } else {
          e.bossAttackKind = 'summon';
          e.aiPhase = 'windup';
          e.aiTimer = 0.6;
          e.targetX = e.x;
          e.targetY = e.y;
        }
      }
    } else if (e.aiPhase === 'windup') {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        if (e.bossAttackKind === 'smash') {
          this.xJumpSmash(e);
        } else if (e.bossAttackKind === 'dash') {
          const ang = Math.atan2(e.targetY - e.y, e.targetX - e.x);
          e.vx = Math.cos(ang) * 430 * rageMult;
          e.vy = Math.sin(ang) * 430 * rageMult;
          e.aiPhase = 'action';
          e.aiTimer = 0.48;
          this.audio.playSfx('dash');
          return;
        } else if (e.bossAttackKind === 'summon') {
          this.audio.playSfx('bossRoar');
          for (let i = 0; i < 4; i++) {
            const ang = (Math.PI * 2 * i) / 4;
            this.spawnMonster('goblin', e.x + Math.cos(ang) * 75, e.y + Math.sin(ang) * 75);
          }
        }
        e.aiPhase = 'recover';
        e.aiTimer = 0.55;
      }
    } else if (e.aiPhase === 'action') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.aiTimer -= dt;
      if (Math.random() < 0.5) {
        this.spawnParticles(e.x, e.y, '#EF4444', 1, 60);
      }
      if (e.aiTimer <= 0) {
        e.aiPhase = 'recover';
        e.aiTimer = 0.5;
      }
    } else if (e.aiPhase === 'recover') {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiPhase = 'move';
        e.bossAttackKind = 'none';
        e.aiTimer = e.bossRage ? 1.5 : 2.3;
      }
    }
  }

  private xJumpSmash(e: EnemyEntity): void {
    e.x = e.targetX;
    e.y = e.targetY;
    this.audio.playSfx('explosion');
    this.cameraTrauma = Math.min(0.65, this.cameraTrauma + 0.35);
    this.spawnSlash({
      kind: 'boss_smash',
      x: e.x,
      y: e.y,
      angle: 0,
      arc: Math.PI * 2,
      radius: 135,
      maxTimer: 0.34,
      color: '#EF4444',
      targetX: e.x,
      targetY: e.y,
    });
    this.spawnParticles(e.x, e.y, '#F97316', 20, 220);

    // Radial boss projectiles in rage mode
    const projCount = e.bossRage ? 8 : 4;
    for (let i = 0; i < projCount; i++) {
      const ang = (Math.PI * 2 * i) / projCount;
      this.spawnProjectile({
        fromPlayer: false,
        kind: 'boss_orb',
        x: e.x,
        y: e.y,
        angle: ang,
        speed: 220,
        radius: 8,
        damage: Math.round(e.damage * 0.75),
        life: 2.1,
        pierce: 0,
        homing: false,
        color: '#EF4444',
      });
    }

    const pDist = Math.hypot(this.playerX - e.x, this.playerY - e.y);
    if (pDist <= 135) {
      this.damagePlayer(Math.round(e.damage * 1.2));
    }
  }

  private damagePlayer(rawDamage: number): void {
    if (this.playerInvulnTimer > 0 || this.pendingGameOver) return;

    // Orbital Shield absorbs hit
    if (this.stats.shieldCharges > 0) {
      this.stats.shieldCharges -= 1;
      this.playerInvulnTimer = 0.5;
      this.audio.playSfx('ice');
      this.spawnParticles(this.playerX, this.playerY, '#6366F1', 14, 150);
      this.emitHud();
      return;
    }

    const dmg = computeIncomingDamage(rawDamage, this.stats.defense);
    this.stats.hp = Math.max(0, this.stats.hp - dmg);
    this.playerInvulnTimer = 0.42;
    this.playerHurtFlash = 0.14;
    this.cameraTrauma = Math.min(0.6, this.cameraTrauma + 0.25);
    this.audio.playSfx('playerHurt');
    this.spawnDamageText(this.playerX, this.playerY - 24, `-${dmg}`, '#EF4444', false);
    this.spawnParticles(this.playerX, this.playerY, '#EF4444', 10, 140);

    if (this.stats.hp <= 0) {
      this.pendingGameOver = true;
      this.deathDelayTimer = 0.55;
      this.audio.setMusicTheme('silent');
      this.audio.playSfx('gameOver');
    }
    this.emitHud();
  }

  private finalizeGameOver(): void {
    const sword = getSwordEvolution(this.stats);
    const diff = getDifficultyTier(this.elapsedSeconds);
    const score = computeRunScore(
      this.elapsedSeconds,
      this.kills,
      this.stats.level,
      this.bossesDefeated
    );
    const summary: RunSummary = {
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      kills: this.kills,
      level: this.stats.level,
      swordName: sword.name,
      difficultyReached: diff.name,
      bossesDefeated: this.bossesDefeated,
      score,
      isNewRecord: false,
      victoryMilestone: this.bossesDefeated > 0 && this.elapsedSeconds >= 300,
      timestamp: Date.now(),
    };
    this.setState('gameover');
    this.callbacks.onGameOver(summary);
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      if (p.fromPlayer && p.homing) {
        const nearest = this.findNearestEnemy(380);
        if (nearest) {
          const desired = Math.atan2(nearest.y - p.y, nearest.x - p.x);
          const speed = Math.hypot(p.vx, p.vy) || 350;
          const cur = Math.atan2(p.vy, p.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAng = cur + diff * Math.min(1, dt * 6.5);
          p.vx = Math.cos(nextAng) * speed;
          p.vy = Math.sin(nextAng) * speed;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.fromPlayer) {
        const hits = this.queryEnemiesInRadius(p.x, p.y, p.radius + 14);
        for (const e of hits) {
          if (e.aiPhase === 'ko') continue;
          const { damage, isCrit } = computeAttackDamage(
            p.damage,
            this.stats.attackMultiplier,
            this.stats.critChance,
            this.stats.critDamageMultiplier
          );
          const speed = Math.hypot(p.vx, p.vy) || 1;
          this.hitEnemy(e, damage, isCrit, (p.vx / speed) * 85, (p.vy / speed) * 85, p.color);
          if (p.pierce > 0) {
            p.pierce -= 1;
          } else {
            p.active = false;
            break;
          }
        }
      } else {
        const d = Math.hypot(this.playerX - p.x, this.playerY - p.y);
        if (d < p.radius + 14) {
          p.active = false;
          this.damagePlayer(p.damage);
        }
      }
    }
  }

  private updateGems(dt: number): void {
    const magnetRadius = 112;
    for (const g of this.gems) {
      if (!g.active) continue;
      g.bobPhase += dt * 4;
      const dx = this.playerX - g.x;
      const dy = this.playerY - g.y;
      const dist = Math.hypot(dx, dy);

      if (dist < magnetRadius && dist > 0.1) {
        const pull = 390 * (1 - dist / magnetRadius) + 120;
        g.x += (dx / dist) * pull * dt;
        g.y += (dy / dist) * pull * dt;
      }

      if (dist < 22) {
        g.active = false;
        if (g.kind === 'heal') {
          this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + g.value);
          this.audio.playSfx('buffPickup');
          this.spawnDamageText(this.playerX, this.playerY - 22, `+${g.value} HP`, '#22C55E', false);
        } else if (g.kind === 'magnet') {
          this.audio.playSfx('buffPickup');
          for (const other of this.gems) {
            if (other.active && other.kind === 'exp') {
              other.x = this.playerX + (Math.random() - 0.5) * 32;
              other.y = this.playerY + (Math.random() - 0.5) * 32;
            }
          }
        } else {
          this.audio.playSfx('expPickup');
          this.stats.exp += g.value;
          if (this.stats.exp >= this.stats.expToNext) {
            this.triggerLevelUp();
            break;
          }
        }
      }
    }
  }

  private triggerLevelUp(): void {
    this.stats.exp -= this.stats.expToNext;
    this.stats.level += 1;
    this.stats.expToNext = getExpRequiredForLevel(this.stats.level);
    this.audio.playSfx('levelUp');

    const choices = rollLevelUpBuffs(this.stats);
    this.setState('levelup');
    this.emitHud();
    this.callbacks.onLevelUpChoices(choices, { ...this.stats });
  }

  private spawnProjectile(opts: {
    fromPlayer: boolean;
    kind: ProjectileEntity['kind'];
    x: number;
    y: number;
    angle: number;
    speed: number;
    radius: number;
    damage: number;
    life: number;
    pierce: number;
    homing: boolean;
    color: string;
  }): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.fromPlayer = opts.fromPlayer;
    slot.kind = opts.kind;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.vx = Math.cos(opts.angle) * opts.speed;
    slot.vy = Math.sin(opts.angle) * opts.speed;
    slot.radius = opts.radius;
    slot.damage = opts.damage;
    slot.life = opts.life;
    slot.pierce = opts.pierce;
    slot.homing = opts.homing;
    slot.color = opts.color;
  }

  private spawnSlash(opts: Omit<SlashEffect, 'active' | 'timer'>): void {
    const slot = this.slashes[this.slashCursor % MAX_SLASHES];
    this.slashCursor += 1;
    slot.active = true;
    slot.kind = opts.kind;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.angle = opts.angle;
    slot.arc = opts.arc;
    slot.radius = opts.radius;
    slot.timer = opts.maxTimer;
    slot.maxTimer = opts.maxTimer;
    slot.color = opts.color;
    slot.targetX = opts.targetX;
    slot.targetY = opts.targetY;
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed: number): void {
    const scale = this.avgFrameDt > 0.025 ? 0.5 : 1;
    const total = Math.max(1, Math.round(count * scale));
    for (let i = 0; i < total; i++) {
      const slot = this.particles[this.particleCursor % MAX_PARTICLES];
      this.particleCursor += 1;
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.7);
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = Math.sin(ang) * spd;
      slot.size = 2 + Math.random() * 3;
      slot.maxLife = 0.25 + Math.random() * 0.25;
      slot.life = slot.maxLife;
      slot.color = color;
    }
  }

  private spawnDamageText(x: number, y: number, text: string, color: string, isCrit: boolean): void {
    const slot = this.dmgTexts[this.dmgCursor % MAX_DMG_TEXTS];
    this.dmgCursor += 1;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vy = isCrit ? -62 : -44;
    slot.text = text;
    slot.color = color;
    slot.isCrit = isCrit;
    slot.maxLife = isCrit ? 0.8 : 0.6;
    slot.life = slot.maxLife;
  }

  private spawnGem(
    x: number,
    y: number,
    value: number,
    tier: 1 | 2 | 3,
    kind: ExpGemEntity['kind']
  ): void {
    const slot = this.gems.find((g) => !g.active);
    if (!slot) {
      // Consolidate into an existing gem so EXP is never lost when dense
      const existing = this.gems[0];
      if (existing && existing.kind === 'exp') {
        existing.value += value;
        existing.tier = 3;
      }
      return;
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.value = value;
    slot.tier = tier;
    slot.kind = kind;
    slot.bobPhase = Math.random() * 6;
  }

  private updateMusicTheme(): void {
    if (this.state !== 'playing') return;
    const hasBoss = this.enemies.some((e) => e.active && e.kind === 'boss' && e.aiPhase !== 'ko');
    if (this.stats.hp / this.stats.maxHp <= 0.28) {
      this.audio.setMusicTheme('last_stand');
    } else if (hasBoss) {
      this.audio.setMusicTheme('boss');
    } else if (this.elapsedSeconds >= 45 || this.kills >= 15) {
      this.audio.setMusicTheme('battle');
    } else {
      this.audio.setMusicTheme('exploration');
    }
  }

  private emitHud(): void {
    const boss = this.enemies.find((e) => e.active && e.kind === 'boss' && e.aiPhase !== 'ko');
    const sword = getSwordEvolution(this.stats);
    const diff = getDifficultyTier(this.elapsedSeconds);
    const activeBuffs: HudSnapshot['activeBuffs'] = [];

    for (const def of BUFF_DEFINITIONS) {
      const count = this.stats.buffCounts[def.id] ?? 0;
      if (count > 0) {
        activeBuffs.push({ id: def.id, name: def.name, count, color: def.accentColor });
      }
    }

    this.callbacks.onHudUpdate({
      hp: Math.round(this.stats.hp),
      maxHp: Math.round(this.stats.maxHp),
      shieldCharges: this.stats.shieldCharges,
      maxShieldCharges: this.stats.maxShieldCharges,
      level: this.stats.level,
      exp: Math.round(this.stats.exp),
      expToNext: Math.round(this.stats.expToNext),
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      kills: this.kills,
      difficulty: diff.name,
      sword,
      activeBuffs,
      boss: boss
        ? {
            name: BOSS_NAMES[Math.max(0, this.bossesDefeated) % BOSS_NAMES.length],
            hp: Math.round(boss.hp),
            maxHp: Math.round(boss.maxHp),
            rage: boss.bossRage,
          }
        : null,
      bossWarning: this.bossWarningText,
      dashCooldownRatio: Math.max(0, Math.min(1, this.dashCooldown / 2.2)),
      isLowHp: this.stats.hp / this.stats.maxHp <= 0.28,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = false;

    const shakeMag = this.cameraTrauma * this.cameraTrauma * 14;
    const shakeX = shakeMag > 0.2 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.2 ? (Math.random() * 2 - 1) * shakeMag : 0;

    const viewLeft = this.camX - this.width / 2 + shakeX;
    const viewTop = this.camY - this.height / 2 + shakeY;

    // 1. Tiled Stone Battlefield Ground
    ctx.fillStyle = '#15181C';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    ctx.translate(-viewLeft, -viewTop);

    if (this.groundPattern) {
      ctx.fillStyle = this.groundPattern;
      ctx.fillRect(viewLeft - 64, viewTop - 64, this.width + 128, this.height + 128);
    }

    if (this.state === 'title') {
      ctx.restore();
      ctx.restore();
      return;
    }

    // Poison Aura Ring
    if (this.stats.poisonAuraLevel > 0) {
      const auraRadius = 86 + this.stats.poisonAuraLevel * 16;
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, auraRadius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.08)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
      ctx.stroke();
    }

    // 2. EXP Gems & Pickups
    for (const g of this.gems) {
      if (!g.active) continue;
      if (
        g.x < viewLeft - 40 ||
        g.x > viewLeft + this.width + 40 ||
        g.y < viewTop - 40 ||
        g.y > viewTop + this.height + 40
      ) {
        continue;
      }
      const gy = g.y + Math.sin(g.bobPhase) * 3;
      if (g.kind === 'heal') {
        ctx.fillStyle = '#22C55E';
        ctx.fillRect(g.x - 6, gy - 6, 12, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(g.x - 1, gy - 4, 2, 8);
        ctx.fillRect(g.x - 4, gy - 1, 8, 2);
      } else if (g.kind === 'magnet') {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(g.x, gy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = g.tier === 3 ? '#FBBF24' : g.tier === 2 ? '#34D399' : '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(g.x, gy - 6);
        ctx.lineTo(g.x + 5, gy);
        ctx.lineTo(g.x, gy + 6);
        ctx.lineTo(g.x - 5, gy);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3. Enemy Windup Telegraphs (ground rings & aim lines)
    for (const e of this.enemies) {
      if (!e.active || e.aiPhase !== 'windup') continue;
      if (e.bossAttackKind === 'smash') {
        ctx.beginPath();
        ctx.arc(e.targetX, e.targetY, 135, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.stroke();
      } else if (e.policy === 'charger' || e.bossAttackKind === 'dash') {
        const ang = Math.atan2(e.targetY - e.y, e.targetX - e.x);
        const len = e.kind === 'boss' ? 280 : 190;
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.lineWidth = e.kind === 'boss' ? 18 : 10;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(ang) * len, e.y + Math.sin(ang) * len);
        ctx.stroke();
        ctx.restore();
      } else if (e.policy === 'ranged_kiter' || e.policy === 'caster') {
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.targetX, e.targetY);
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // 4. Enemies
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (
        e.x < viewLeft - 80 ||
        e.x > viewLeft + this.width + 80 ||
        e.y < viewTop - 80 ||
        e.y > viewTop + this.height + 80
      ) {
        continue;
      }

      const sprite = this.sprites.getEnemySprite(e.kind);
      const img = e.flashTimer > 0 ? sprite.flash : sprite.normal;
      const hopOffset = e.kind === 'slime' ? Math.abs(Math.sin(e.walkPhase)) * -6 : Math.sin(e.walkPhase) * 2;
      const koAlpha = e.aiPhase === 'ko' ? Math.max(0, e.koTimer / 0.3) : 1;

      // Ground shadow
      ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * koAlpha})`;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius * 0.75, e.radius * 0.85, e.radius * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.globalAlpha = koAlpha;
      ctx.translate(e.x, e.y + hopOffset);
      if (e.aiPhase === 'ko') {
        ctx.rotate(e.facing * 0.65);
      }
      ctx.scale(e.facing, 1);

      if (e.slowTimer > 0 && e.flashTimer <= 0) {
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 8;
      } else if (e.kind === 'boss' && e.bossRage) {
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 14;
      }

      ctx.drawImage(img, -sprite.width / 2, -sprite.height / 2);
      ctx.restore();

      // Mini HP bar on damaged elite / orc
      if (e.aiPhase !== 'ko' && e.hp < e.maxHp && (e.kind === 'elite' || e.kind === 'orc')) {
        const bw = 34;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 4);
        ctx.fillStyle = e.kind === 'elite' ? '#FBBF24' : '#EF4444';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * (e.hp / e.maxHp), 4);
      }
    }

    // 5. Hero Player Sprite
    this.renderPlayer(ctx);

    // 6. Slashes & Lightning Effects
    this.renderSlashes(ctx);

    // 7. Projectiles
    for (const p of this.projectiles) {
      if (!p.active) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.color;
      if (p.kind === 'arrow') {
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-10, -2, 20, 4);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(6, -3, 5, 6);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-1, -1, p.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. Particles
    for (const pt of this.particles) {
      if (!pt.active) continue;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 9. Floating Damage Numbers
    ctx.textAlign = 'center';
    for (const t of this.dmgTexts) {
      if (!t.active) continue;
      ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.4);
      ctx.font = t.isCrit ? 'bold 17px monospace' : 'bold 13px monospace';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Subtle atmospheric peripheral vignette (stronger crimson pulse at critical HP)
    const vignette = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      Math.min(this.width, this.height) * 0.34,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.72
    );
    const lowHp = this.stats.hp / this.stats.maxHp <= 0.28;
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, lowHp ? 'rgba(127, 29, 29, 0.42)' : 'rgba(8, 10, 14, 0.45)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.restore();
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const heroSprite = this.sprites.getHeroSprite();
    const img = this.playerHurtFlash > 0 ? heroSprite.flash : heroSprite.normal;
    const walkBob = Math.sin(this.playerWalkDist * 0.12) * 2.5;

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(this.playerX, this.playerY + 18, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Orbital Shield orbs
    if (this.stats.shieldCharges > 0) {
      const baseRot = this.elapsedSeconds * 2.6;
      for (let i = 0; i < this.stats.shieldCharges; i++) {
        const ang = baseRot + (Math.PI * 2 * i) / this.stats.shieldCharges;
        const ox = this.playerX + Math.cos(ang) * 32;
        const oy = this.playerY + Math.sin(ang) * 32;
        ctx.fillStyle = '#818CF8';
        ctx.beginPath();
        ctx.arc(ox, oy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#E0E7FF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.translate(this.playerX, this.playerY + walkBob);
    ctx.scale(this.playerFacing * this.playerSquashX, this.playerSquashY);
    if (this.playerInvulnTimer > 0 && Math.floor(this.playerInvulnTimer * 20) % 2 === 0 && this.dashTimer <= 0) {
      ctx.globalAlpha = 0.6;
    }
    ctx.drawImage(img, -heroSprite.width / 2, -heroSprite.height / 2);
    ctx.restore();
  }

  private renderSlashes(ctx: CanvasRenderingContext2D): void {
    for (const s of this.slashes) {
      if (!s.active) continue;
      const progress = 1 - s.timer / s.maxTimer;
      const alpha = Math.max(0, 1 - progress);
      ctx.save();
      ctx.globalAlpha = alpha;

      if (s.kind === 'lightning') {
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.targetX - 10, s.y + 80);
        ctx.lineTo(s.targetX + 8, s.y + 150);
        ctx.lineTo(s.targetX, s.targetY);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(s.targetX, s.targetY, 28 * (0.4 + progress), 0, Math.PI * 2);
        ctx.strokeStyle = '#60A5FA';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (s.kind === 'spear') {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.targetX, s.targetY);
        ctx.stroke();
      } else if (s.kind === 'shockwave' || s.kind === 'boss_smash') {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * (0.35 + progress * 0.65), 0, Math.PI * 2);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 5;
        ctx.stroke();
      } else {
        // Sword / Dual / Great Sword crescent arc
        const startAng = s.angle - s.arc / 2;
        const endAng = s.angle + s.arc / 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, startAng, endAng);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.kind === 'great' ? 14 : 9;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius - 6, startAng + 0.1, endAng - 0.1);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.resizeObserver?.disconnect();
  }
}
