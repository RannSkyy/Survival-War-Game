import type {
  AudioSettings,
  BuffDefinition,
  BuffId,
  DifficultyConfig,
  EnemyKind,
  LeaderboardEntry,
  PlayerStats,
  SecondaryWeaponId,
  SwordEvolutionSpec,
} from './types';

export const SWORD_EVOLUTIONS: SwordEvolutionSpec[] = [
  {
    id: 'basic_sword',
    name: 'Basic Sword',
    tier: 1,
    damageBonus: 0,
    range: 76,
    arcRadians: Math.PI * 0.72,
    color: '#D6D3CD',
    glowColor: 'rgba(214, 211, 205, 0.38)',
    elemental: 'none',
  },
  {
    id: 'long_sword',
    name: 'Long Sword',
    tier: 2,
    damageBonus: 8,
    range: 96,
    arcRadians: Math.PI * 0.85,
    color: '#E7E5E4',
    glowColor: 'rgba(245, 158, 11, 0.35)',
    elemental: 'none',
  },
  {
    id: 'flame_sword',
    name: 'Flame Sword',
    tier: 3,
    damageBonus: 18,
    range: 108,
    arcRadians: Math.PI * 0.96,
    color: '#F97316',
    glowColor: 'rgba(249, 115, 22, 0.5)',
    elemental: 'fire',
  },
  {
    id: 'thunder_sword',
    name: 'Thunder Sword',
    tier: 4,
    damageBonus: 30,
    range: 120,
    arcRadians: Math.PI * 1.08,
    color: '#38BDF8',
    glowColor: 'rgba(56, 189, 248, 0.55)',
    elemental: 'thunder',
  },
  {
    id: 'legendary_sword',
    name: 'Legendary Sword',
    tier: 5,
    damageBonus: 48,
    range: 138,
    arcRadians: Math.PI * 1.25,
    color: '#FBBF24',
    glowColor: 'rgba(251, 191, 36, 0.65)',
    elemental: 'legendary',
  },
];

export const BUFF_DEFINITIONS: BuffDefinition[] = [
  {
    id: 'atk_up',
    name: 'Warlord Might',
    description: 'Attack +10% across all weapons and elemental hits.',
    category: 'stat',
    accentColor: '#EF4444',
    maxStacks: 10,
  },
  {
    id: 'hp_up',
    name: 'Iron Vitality',
    description: 'Max HP +20 and immediately heal 20 HP.',
    category: 'defense',
    accentColor: '#22C55E',
    maxStacks: 10,
  },
  {
    id: 'atk_spd_up',
    name: 'Relentless Tempo',
    description: 'Attack Speed +15% for faster slashes and casts.',
    category: 'stat',
    accentColor: '#F59E0B',
    maxStacks: 8,
  },
  {
    id: 'crit_chance',
    name: 'Keen Edge',
    description: 'Critical Chance +8% on all strikes.',
    category: 'stat',
    accentColor: '#FB923C',
    maxStacks: 6,
  },
  {
    id: 'crit_damage',
    name: 'Executioner',
    description: 'Critical Damage +35% on critical strikes.',
    category: 'stat',
    accentColor: '#DC2626',
    maxStacks: 6,
  },
  {
    id: 'fire_sword',
    name: 'Fire Sword',
    description: 'Ignites enemies on slash and advances sword mastery.',
    category: 'elemental',
    accentColor: '#EA580C',
    maxStacks: 5,
  },
  {
    id: 'ice_sword',
    name: 'Ice Sword',
    description: 'Chills monsters hit by attacks, slowing their pursuit.',
    category: 'elemental',
    accentColor: '#38BDF8',
    maxStacks: 5,
  },
  {
    id: 'lightning_strike',
    name: 'Lightning Strike',
    description: 'Calls down sky bolts onto nearby enemies periodically.',
    category: 'elemental',
    accentColor: '#60A5FA',
    maxStacks: 5,
  },
  {
    id: 'poison_aura',
    name: 'Poison Aura',
    description: 'Emits a toxic ring that corrodes monsters around you.',
    category: 'elemental',
    accentColor: '#4ADE80',
    maxStacks: 5,
  },
  {
    id: 'life_steal',
    name: 'Blood Pact',
    description: 'Life Steal +4% chance to drain 3 HP on every hit.',
    category: 'defense',
    accentColor: '#E11D48',
    maxStacks: 5,
  },
  {
    id: 'move_speed',
    name: 'Swift Greaves',
    description: 'Movement Speed +12% for sharper kiting and dodges.',
    category: 'stat',
    accentColor: '#A3E635',
    maxStacks: 5,
  },
  {
    id: 'defense',
    name: 'Plate Bastion',
    description: 'Defense +3 flat damage reduction from every hit.',
    category: 'defense',
    accentColor: '#94A3B8',
    maxStacks: 6,
  },
  {
    id: 'multi_shot',
    name: 'Multi Shot',
    description: 'Fires +1 extra projectile or slash wave per volley.',
    category: 'stat',
    accentColor: '#C084FC',
    maxStacks: 4,
  },
  {
    id: 'shield',
    name: 'Aegis Ward',
    description: 'Grants +1 regenerating orbital shield charge.',
    category: 'defense',
    accentColor: '#6366F1',
    maxStacks: 3,
  },
  {
    id: 'hp_regen',
    name: 'Verdant Heart',
    description: 'HP Regeneration +1.5 HP per second continuously.',
    category: 'defense',
    accentColor: '#10B981',
    maxStacks: 6,
  },
  {
    id: 'weapon_magic_staff',
    name: 'Magic Staff',
    description: 'Fires homing arcane bolts at the nearest monster.',
    category: 'weapon',
    accentColor: '#A855F7',
    maxStacks: 5,
  },
  {
    id: 'weapon_bow',
    name: 'Hunter Bow',
    description: 'Looses high-velocity piercing arrows across packs.',
    category: 'weapon',
    accentColor: '#84CC16',
    maxStacks: 5,
  },
  {
    id: 'weapon_spear',
    name: 'War Spear',
    description: 'Thrusts a long-reach lance through charging foes.',
    category: 'weapon',
    accentColor: '#EAB308',
    maxStacks: 5,
  },
  {
    id: 'weapon_dual_blade',
    name: 'Dual Blade',
    description: 'Unleashes rapid twin cross-slashes at close range.',
    category: 'weapon',
    accentColor: '#F43F5E',
    maxStacks: 5,
  },
  {
    id: 'weapon_great_sword',
    name: 'Great Sword',
    description: 'Sweeps a heavy cleave with massive knockback.',
    category: 'weapon',
    accentColor: '#D97706',
    maxStacks: 5,
  },
];

export const SECONDARY_WEAPON_LABELS: Record<SecondaryWeaponId, string> = {
  magic_staff: 'Magic Staff',
  bow: 'Hunter Bow',
  spear: 'War Spear',
  dual_blade: 'Dual Blade',
  great_sword: 'Great Sword',
};

export function createInitialPlayerStats(): PlayerStats {
  return {
    level: 1,
    exp: 0,
    expToNext: getExpRequiredForLevel(1),
    hp: 100,
    maxHp: 100,
    attackMultiplier: 1,
    attackSpeedMultiplier: 1,
    critChance: 0.08,
    critDamageMultiplier: 1.75,
    moveSpeed: 195,
    defense: 0,
    lifeSteal: 0,
    hpRegen: 0.3,
    multiShot: 0,
    shieldCharges: 0,
    maxShieldCharges: 0,
    fireSwordLevel: 0,
    iceSwordLevel: 0,
    lightningLevel: 0,
    poisonAuraLevel: 0,
    swordUpgrades: 0,
    secondaryWeapons: {},
    buffCounts: {},
  };
}

export function getExpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.round(24 + (safeLevel - 1) * 18 + Math.pow(safeLevel - 1, 1.38) * 6);
}

export function getDifficultyTier(elapsedSeconds: number): DifficultyConfig {
  const minutes = Math.max(0, elapsedSeconds) / 60;

  if (minutes < 2) {
    return {
      name: 'Easy',
      spawnInterval: 1.05,
      maxMonsters: 36,
      hpMultiplier: 1.0 + minutes * 0.18,
      speedMultiplier: 1.0 + minutes * 0.04,
      damageMultiplier: 1.0,
      eliteChance: 0.02,
    };
  }
  if (minutes < 5) {
    const t = minutes - 2;
    return {
      name: 'Normal',
      spawnInterval: Math.max(0.62, 0.88 - t * 0.08),
      maxMonsters: 64,
      hpMultiplier: 1.45 + t * 0.32,
      speedMultiplier: 1.1 + t * 0.04,
      damageMultiplier: 1.2 + t * 0.12,
      eliteChance: 0.05,
    };
  }
  if (minutes < 10) {
    const t = minutes - 5;
    return {
      name: 'Hard',
      spawnInterval: Math.max(0.38, 0.6 - t * 0.04),
      maxMonsters: 105,
      hpMultiplier: 2.5 + t * 0.45,
      speedMultiplier: 1.24 + t * 0.035,
      damageMultiplier: 1.65 + t * 0.14,
      eliteChance: 0.09,
    };
  }
  if (minutes < 15) {
    const t = minutes - 10;
    return {
      name: 'Extreme',
      spawnInterval: Math.max(0.24, 0.38 - t * 0.025),
      maxMonsters: 145,
      hpMultiplier: 4.9 + t * 0.75,
      speedMultiplier: 1.42 + t * 0.03,
      damageMultiplier: 2.4 + t * 0.2,
      eliteChance: 0.14,
    };
  }

  const t = minutes - 15;
  return {
    name: 'Nightmare',
    spawnInterval: Math.max(0.16, 0.24 - Math.min(0.08, t * 0.01)),
    maxMonsters: 185,
    hpMultiplier: 8.8 + t * 1.15,
    speedMultiplier: Math.min(1.85, 1.58 + t * 0.025),
    damageMultiplier: 3.5 + t * 0.28,
    eliteChance: 0.2,
  };
}

export function getSwordEvolution(stats: PlayerStats): SwordEvolutionSpec {
  const score =
    stats.level +
    stats.swordUpgrades * 2 +
    stats.fireSwordLevel +
    stats.lightningLevel;

  if (score >= 22) return SWORD_EVOLUTIONS[4];
  if (score >= 15) return SWORD_EVOLUTIONS[3];
  if (score >= 9) return SWORD_EVOLUTIONS[2];
  if (score >= 4) return SWORD_EVOLUTIONS[1];
  return SWORD_EVOLUTIONS[0];
}

export function getEnemyPoolForElapsed(elapsedSeconds: number): EnemyKind[] {
  const minutes = elapsedSeconds / 60;
  if (minutes < 0.75) return ['slime', 'zombie'];
  if (minutes < 2) return ['slime', 'skeleton', 'zombie', 'goblin'];
  if (minutes < 5) return ['slime', 'skeleton', 'zombie', 'goblin', 'orc'];
  if (minutes < 10) return ['skeleton', 'zombie', 'goblin', 'orc', 'demon'];
  return ['skeleton', 'goblin', 'orc', 'demon', 'shadow_beast'];
}

export function shouldSpawnBossAtTime(
  elapsedSeconds: number,
  spawnedBossMinutes: ReadonlySet<number>
): number | null {
  const currentMinute = Math.floor(elapsedSeconds / 60);
  if (currentMinute >= 5 && currentMinute % 5 === 0 && !spawnedBossMinutes.has(currentMinute)) {
    return currentMinute;
  }
  return null;
}

export function rollLevelUpBuffs(
  stats: PlayerStats,
  rng: () => number = Math.random
): BuffDefinition[] {
  const available = BUFF_DEFINITIONS.filter((buff) => {
    const count = stats.buffCounts[buff.id] ?? 0;
    return count < buff.maxStacks;
  });

  const pool = [...(available.length >= 3 ? available : BUFF_DEFINITIONS)];
  const picked: BuffDefinition[] = [];

  while (picked.length < 3 && pool.length > 0) {
    const index = Math.floor(rng() * pool.length);
    const [chosen] = pool.splice(index, 1);
    if (chosen) picked.push(chosen);
  }

  return picked;
}

export function applyBuff(stats: PlayerStats, buffId: BuffId): PlayerStats {
  const next: PlayerStats = {
    ...stats,
    secondaryWeapons: { ...stats.secondaryWeapons },
    buffCounts: {
      ...stats.buffCounts,
      [buffId]: (stats.buffCounts[buffId] ?? 0) + 1,
    },
  };

  switch (buffId) {
    case 'atk_up':
      next.attackMultiplier = Number((next.attackMultiplier + 0.1).toFixed(3));
      break;
    case 'hp_up':
      next.maxHp += 20;
      next.hp = Math.min(next.maxHp, next.hp + 20);
      break;
    case 'atk_spd_up':
      next.attackSpeedMultiplier = Number((next.attackSpeedMultiplier + 0.15).toFixed(3));
      break;
    case 'crit_chance':
      next.critChance = Math.min(0.75, Number((next.critChance + 0.08).toFixed(3)));
      break;
    case 'crit_damage':
      next.critDamageMultiplier = Number((next.critDamageMultiplier + 0.35).toFixed(3));
      break;
    case 'fire_sword':
      next.fireSwordLevel += 1;
      next.swordUpgrades += 1;
      break;
    case 'ice_sword':
      next.iceSwordLevel += 1;
      break;
    case 'lightning_strike':
      next.lightningLevel += 1;
      next.swordUpgrades += 1;
      break;
    case 'poison_aura':
      next.poisonAuraLevel += 1;
      break;
    case 'life_steal':
      next.lifeSteal = Math.min(0.35, Number((next.lifeSteal + 0.04).toFixed(3)));
      break;
    case 'move_speed':
      next.moveSpeed = Math.round(next.moveSpeed * 1.12);
      break;
    case 'defense':
      next.defense += 3;
      break;
    case 'multi_shot':
      next.multiShot += 1;
      break;
    case 'shield':
      next.maxShieldCharges += 1;
      next.shieldCharges += 1;
      break;
    case 'hp_regen':
      next.hpRegen = Number((next.hpRegen + 1.5).toFixed(2));
      break;
    case 'weapon_magic_staff':
      next.secondaryWeapons.magic_staff = (next.secondaryWeapons.magic_staff ?? 0) + 1;
      break;
    case 'weapon_bow':
      next.secondaryWeapons.bow = (next.secondaryWeapons.bow ?? 0) + 1;
      break;
    case 'weapon_spear':
      next.secondaryWeapons.spear = (next.secondaryWeapons.spear ?? 0) + 1;
      break;
    case 'weapon_dual_blade':
      next.secondaryWeapons.dual_blade = (next.secondaryWeapons.dual_blade ?? 0) + 1;
      break;
    case 'weapon_great_sword':
      next.secondaryWeapons.great_sword = (next.secondaryWeapons.great_sword ?? 0) + 1;
      break;
  }

  return next;
}

export function computeAttackDamage(
  baseDamage: number,
  attackMultiplier: number,
  critChance: number,
  critDamageMultiplier: number,
  rng: () => number = Math.random
): { damage: number; isCrit: boolean } {
  const isCrit = rng() < critChance;
  const raw = baseDamage * attackMultiplier * (isCrit ? critDamageMultiplier : 1);
  return {
    damage: Math.max(1, Math.round(raw)),
    isCrit,
  };
}

export function computeIncomingDamage(rawDamage: number, defense: number): number {
  return Math.max(1, Math.round(rawDamage - defense));
}

export function computeRunScore(
  elapsedSeconds: number,
  kills: number,
  level: number,
  bossesDefeated: number
): number {
  return Math.round(elapsedSeconds * 10 + kills * 25 + level * 150 + bossesDefeated * 2000);
}

export function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const LEADERBOARD_STORAGE_KEY = 'survival_war_leaderboard_v1';
export const AUDIO_SETTINGS_STORAGE_KEY = 'survival_war_audio_v1';

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.7,
  musicVolume: 0.45,
  sfxVolume: 0.8,
  muted: false,
};

export function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.elapsedSeconds - a.elapsedSeconds;
    })
    .slice(0, 10);
}

export function loadLeaderboard(): LeaderboardEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortLeaderboard(parsed);
  } catch {
    return [];
  }
}

export function saveLeaderboardEntry(entry: LeaderboardEntry): {
  entries: LeaderboardEntry[];
  isNewRecord: boolean;
} {
  const existing = loadLeaderboard();
  const previousBest = existing[0]?.score ?? 0;
  const isNewRecord = entry.score > previousBest && entry.score > 0;
  const updated = sortLeaderboard([...existing, entry]);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }
  return { entries: updated, isNewRecord };
}

export function loadAudioSettings(): AudioSettings {
  if (typeof window === 'undefined') return DEFAULT_AUDIO_SETTINGS;
  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_AUDIO_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      masterVolume:
        typeof parsed.masterVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.masterVolume))
          : DEFAULT_AUDIO_SETTINGS.masterVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_AUDIO_SETTINGS.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_AUDIO_SETTINGS.sfxVolume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_AUDIO_SETTINGS.muted,
    };
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
