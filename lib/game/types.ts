export type GameState = 'title' | 'playing' | 'paused' | 'levelup' | 'gameover';

export type DifficultyName = 'Easy' | 'Normal' | 'Hard' | 'Extreme' | 'Nightmare';

export interface DifficultyConfig {
  name: DifficultyName;
  spawnInterval: number;
  maxMonsters: number;
  hpMultiplier: number;
  speedMultiplier: number;
  damageMultiplier: number;
  eliteChance: number;
}

export type SwordEvolutionId =
  | 'basic_sword'
  | 'long_sword'
  | 'flame_sword'
  | 'thunder_sword'
  | 'legendary_sword';

export interface SwordEvolutionSpec {
  id: SwordEvolutionId;
  name: string;
  tier: number;
  damageBonus: number;
  range: number;
  arcRadians: number;
  color: string;
  glowColor: string;
  elemental: 'none' | 'fire' | 'thunder' | 'legendary';
}

export type SecondaryWeaponId =
  | 'magic_staff'
  | 'bow'
  | 'spear'
  | 'dual_blade'
  | 'great_sword';

export type EnemyKind =
  | 'slime'
  | 'skeleton'
  | 'zombie'
  | 'goblin'
  | 'orc'
  | 'demon'
  | 'shadow_beast'
  | 'elite'
  | 'boss';

export type EnemyPolicy =
  | 'swarmer'
  | 'ranged_kiter'
  | 'flanker'
  | 'charger'
  | 'caster'
  | 'boss';

export type BuffCategory = 'stat' | 'elemental' | 'weapon' | 'defense';

export type BuffId =
  | 'atk_up'
  | 'hp_up'
  | 'atk_spd_up'
  | 'crit_chance'
  | 'crit_damage'
  | 'fire_sword'
  | 'ice_sword'
  | 'lightning_strike'
  | 'poison_aura'
  | 'life_steal'
  | 'move_speed'
  | 'defense'
  | 'multi_shot'
  | 'shield'
  | 'hp_regen'
  | 'weapon_magic_staff'
  | 'weapon_bow'
  | 'weapon_spear'
  | 'weapon_dual_blade'
  | 'weapon_great_sword';

export interface BuffDefinition {
  id: BuffId;
  name: string;
  description: string;
  category: BuffCategory;
  accentColor: string;
  maxStacks: number;
}

export interface PlayerStats {
  level: number;
  exp: number;
  expToNext: number;
  hp: number;
  maxHp: number;
  attackMultiplier: number;
  attackSpeedMultiplier: number;
  critChance: number;
  critDamageMultiplier: number;
  moveSpeed: number;
  defense: number;
  lifeSteal: number;
  hpRegen: number;
  multiShot: number;
  shieldCharges: number;
  maxShieldCharges: number;
  fireSwordLevel: number;
  iceSwordLevel: number;
  lightningLevel: number;
  poisonAuraLevel: number;
  swordUpgrades: number;
  secondaryWeapons: Partial<Record<SecondaryWeaponId, number>>;
  buffCounts: Partial<Record<BuffId, number>>;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shieldCharges: number;
  maxShieldCharges: number;
  level: number;
  exp: number;
  expToNext: number;
  elapsedSeconds: number;
  kills: number;
  difficulty: DifficultyName;
  sword: SwordEvolutionSpec;
  activeBuffs: Array<{ id: BuffId; name: string; count: number; color: string }>;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    rage: boolean;
  } | null;
  bossWarning: string | null;
  dashCooldownRatio: number;
  isLowHp: boolean;
}

export interface RunSummary {
  elapsedSeconds: number;
  kills: number;
  level: number;
  swordName: string;
  difficultyReached: DifficultyName;
  bossesDefeated: number;
  score: number;
  isNewRecord: boolean;
  victoryMilestone: boolean;
  timestamp: number;
}

export interface LeaderboardEntry {
  id: string;
  elapsedSeconds: number;
  kills: number;
  level: number;
  swordName: string;
  difficultyReached: DifficultyName;
  score: number;
  timestamp: number;
}

export interface AudioSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}
