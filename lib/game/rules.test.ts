import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBuff,
  computeAttackDamage,
  computeIncomingDamage,
  computeRunScore,
  createInitialPlayerStats,
  formatTimer,
  getDifficultyTier,
  getEnemyPoolForElapsed,
  getExpRequiredForLevel,
  getSwordEvolution,
  rollLevelUpBuffs,
  shouldSpawnBossAtTime,
  sortLeaderboard,
} from './rules';

test('difficulty scaling progresses through all 5 PRD tiers', () => {
  assert.equal(getDifficultyTier(0).name, 'Easy');
  assert.equal(getDifficultyTier(119).name, 'Easy');
  assert.equal(getDifficultyTier(120).name, 'Normal');
  assert.equal(getDifficultyTier(300).name, 'Hard');
  assert.equal(getDifficultyTier(600).name, 'Extreme');
  assert.equal(getDifficultyTier(900).name, 'Nightmare');
});

test('EXP curve grows monotonically with level', () => {
  let prev = 0;
  for (let lvl = 1; lvl <= 20; lvl++) {
    const req = getExpRequiredForLevel(lvl);
    assert.ok(req > prev, `Level ${lvl} EXP (${req}) should exceed ${prev}`);
    prev = req;
  }
});

test('sword evolves across all 5 PRD tiers', () => {
  const stats = createInitialPlayerStats();
  assert.equal(getSwordEvolution(stats).name, 'Basic Sword');

  stats.level = 4;
  assert.equal(getSwordEvolution(stats).name, 'Long Sword');

  stats.level = 8;
  stats.fireSwordLevel = 1;
  assert.equal(getSwordEvolution(stats).name, 'Flame Sword');

  stats.level = 13;
  stats.lightningLevel = 1;
  stats.swordUpgrades = 1;
  assert.equal(getSwordEvolution(stats).name, 'Thunder Sword');

  stats.level = 20;
  stats.swordUpgrades = 2;
  assert.equal(getSwordEvolution(stats).name, 'Legendary Sword');
});

test('rollLevelUpBuffs returns 3 unique buffs and respects maxStacks', () => {
  const stats = createInitialPlayerStats();
  const picks = rollLevelUpBuffs(stats, () => 0.37);
  assert.equal(picks.length, 3);
  const ids = new Set(picks.map((p) => p.id));
  assert.equal(ids.size, 3);

  const maxedStats = applyBuff(applyBuff(applyBuff(stats, 'shield'), 'shield'), 'shield');
  for (let i = 0; i < 15; i++) {
    const rolled = rollLevelUpBuffs(maxedStats);
    assert.equal(
      rolled.some((b) => b.id === 'shield'),
      false
    );
  }
});

test('applyBuff updates stats and unlocks secondary weapons', () => {
  let stats = createInitialPlayerStats();
  stats = applyBuff(stats, 'hp_up');
  assert.equal(stats.maxHp, 120);
  assert.equal(stats.hp, 120);

  stats = applyBuff(stats, 'atk_up');
  assert.equal(stats.attackMultiplier, 1.1);

  stats = applyBuff(stats, 'weapon_magic_staff');
  assert.equal(stats.secondaryWeapons.magic_staff, 1);

  stats = applyBuff(stats, 'weapon_magic_staff');
  assert.equal(stats.secondaryWeapons.magic_staff, 2);
});

test('bosses spawn at 5-minute intervals without duplicating', () => {
  const spawned = new Set<number>();
  assert.equal(shouldSpawnBossAtTime(299, spawned), null);
  assert.equal(shouldSpawnBossAtTime(300, spawned), 5);
  spawned.add(5);
  assert.equal(shouldSpawnBossAtTime(305, spawned), null);
  assert.equal(shouldSpawnBossAtTime(600, spawned), 10);
});

test('damage calculations handle crits and minimum 1 damage with defense', () => {
  const nonCrit = computeAttackDamage(20, 1.5, 0, 2.0, () => 0.9);
  assert.deepEqual(nonCrit, { damage: 30, isCrit: false });

  const crit = computeAttackDamage(20, 1.5, 1.0, 2.0, () => 0.1);
  assert.deepEqual(crit, { damage: 60, isCrit: true });

  assert.equal(computeIncomingDamage(10, 4), 6);
  assert.equal(computeIncomingDamage(2, 10), 1);
});

test('enemy pool expands over time and leaderboard sorts top 10 by score', () => {
  assert.deepEqual(getEnemyPoolForElapsed(10), ['slime', 'zombie']);
  assert.ok(getEnemyPoolForElapsed(650).includes('shadow_beast'));

  const sorted = sortLeaderboard([
    {
      id: '1',
      elapsedSeconds: 100,
      kills: 10,
      level: 3,
      swordName: 'Basic Sword',
      difficultyReached: 'Easy',
      score: 500,
      timestamp: 1,
    },
    {
      id: '2',
      elapsedSeconds: 320,
      kills: 150,
      level: 9,
      swordName: 'Flame Sword',
      difficultyReached: 'Hard',
      score: computeRunScore(320, 150, 9, 1),
      timestamp: 2,
    },
  ]);

  assert.equal(sorted[0].id, '2');
  assert.equal(formatTimer(305), '05:05');
});
