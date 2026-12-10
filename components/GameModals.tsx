'use client';

import React from 'react';
import { motion } from 'motion/react';
import {
  Crosshair,
  Flame,
  Heart,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Sword,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { formatTimer } from '@/lib/game/rules';
import type {
  AudioSettings,
  BuffDefinition,
  BuffId,
  LeaderboardEntry,
  RunSummary,
} from '@/lib/game/types';

function BuffIcon({ id, color }: { id: BuffId; color: string }) {
  const props = { className: 'h-6 w-6', style: { color } };
  switch (id) {
    case 'fire_sword':
      return <Flame {...props} />;
    case 'ice_sword':
      return <Snowflake {...props} />;
    case 'lightning_strike':
      return <Zap {...props} />;
    case 'hp_up':
    case 'hp_regen':
    case 'life_steal':
      return <Heart {...props} />;
    case 'shield':
    case 'defense':
      return <Shield {...props} />;
    case 'move_speed':
      return <Wind {...props} />;
    case 'weapon_bow':
    case 'multi_shot':
      return <Crosshair {...props} />;
    case 'weapon_magic_staff':
    case 'poison_aura':
      return <Sparkles {...props} />;
    default:
      return <Sword {...props} />;
  }
}

export function LevelUpModal({
  level,
  choices,
  onSelect,
}: {
  level: number;
  choices: BuffDefinition[];
  onSelect: (buffId: BuffId) => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Level Up Buff Selection"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090B0E]/80 p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-2xl rounded border border-amber-700/70 bg-[#171A21] p-5 shadow-2xl sm:p-6"
      >
        <div className="mb-5 text-center">
          <p className="font-mono-num text-xs font-semibold uppercase tracking-widest text-amber-400">
            Level {level} Reached
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-stone-100 sm:text-3xl">
            Choose Your Blessing
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {choices.map((buff, index) => (
            <button
              key={buff.id}
              type="button"
              onClick={() => onSelect(buff.id)}
              className="group flex min-h-[156px] flex-col items-start justify-between rounded border border-stone-700 bg-[#1E222B] p-4 text-left transition-colors duration-150 hover:border-amber-500 hover:bg-[#252A35] focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <div className="flex w-full items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded border border-stone-700 bg-[#14171D]">
                  <BuffIcon id={buff.id} color={buff.accentColor} />
                </div>
                <span className="font-mono-num text-xs font-bold text-stone-400 group-hover:text-amber-300">
                  Key {index + 1}
                </span>
              </div>

              <div className="mt-3">
                <h3 className="font-display text-base font-bold text-stone-100">
                  {buff.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-300">
                  {buff.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

export function AudioControlsPanel({
  settings,
  onChange,
}: {
  settings: AudioSettings;
  onChange: (next: AudioSettings) => void;
}) {
  return (
    <div className="flex flex-col gap-3.5 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-medium text-stone-200">Sound Status</span>
        <button
          type="button"
          onClick={() => onChange({ ...settings, muted: !settings.muted })}
          className="flex min-h-[40px] items-center gap-2 rounded border border-stone-700 bg-[#1F242D] px-3 py-1.5 text-xs font-semibold text-stone-100 hover:border-amber-500"
        >
          {settings.muted ? (
            <>
              <VolumeX className="h-4 w-4 text-red-400" />
              <span>Muted</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4 text-amber-400" />
              <span>Active</span>
            </>
          )}
        </button>
      </div>

      {(
        [
          { key: 'masterVolume', label: 'Master Volume' },
          { key: 'musicVolume', label: 'Music Volume' },
          { key: 'sfxVolume', label: 'SFX Volume' },
        ] as const
      ).map((item) => {
        const val = Math.round(settings[item.key] * 100);
        return (
          <label key={item.key} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-stone-300">
              <span>{item.label}</span>
              <span className="font-mono-num">{val}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={val}
              onChange={(e) =>
                onChange({
                  ...settings,
                  [item.key]: Number(e.target.value) / 100,
                })
              }
              className="h-2 w-full cursor-pointer accent-amber-500"
            />
          </label>
        );
      })}
    </div>
  );
}

export function PauseModal({
  audioSettings,
  onAudioChange,
  onResume,
  onRestart,
  onMainMenu,
}: {
  audioSettings: AudioSettings;
  onAudioChange: (next: AudioSettings) => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090B0E]/82 p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded border border-amber-800/70 bg-[#171A21] p-6 shadow-2xl"
      >
        <h2 className="text-center font-display text-2xl font-bold tracking-wider text-stone-100">
          Battle Paused
        </h2>

        <div className="mt-5 rounded border border-stone-800 bg-[#12151B] p-4">
          <AudioControlsPanel settings={audioSettings} onChange={onAudioChange} />
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded bg-amber-600 px-5 py-2.5 font-display text-sm font-bold tracking-wider text-stone-950 hover:bg-amber-500"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Resume Battle</span>
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded border border-stone-700 bg-[#1E222B] px-4 py-2 text-sm font-semibold text-stone-200 hover:border-amber-500"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="flex min-h-[44px] items-center justify-center rounded border border-stone-700 bg-[#1E222B] px-4 py-2 text-sm font-semibold text-stone-200 hover:border-stone-500"
            >
              Main Menu
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export function GameOverModal({
  summary,
  bestScore,
  onRestart,
  onMainMenu,
}: {
  summary: RunSummary;
  bestScore: number;
  onRestart: () => void;
  onMainMenu: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Run Summary"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090B0E]/86 p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded border border-amber-800/70 bg-[#171A21] p-6 shadow-2xl"
      >
        <div className="text-center">
          {summary.isNewRecord && (
            <p className="font-mono-num text-xs font-bold uppercase tracking-widest text-amber-400">
              New High Score Record
            </p>
          )}
          <h2 className="mt-1 font-display text-3xl font-bold tracking-wide text-stone-100">
            {summary.victoryMilestone ? 'Warlord Slain' : 'Fallen in Battle'}
          </h2>
          <p className="mt-1 text-xs text-stone-400">
            Reached {summary.difficultyReached} Difficulty · {summary.swordName}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded border border-stone-800 bg-[#12151B] p-3">
            <span className="text-[11px] uppercase tracking-wider text-stone-400">
              Survived
            </span>
            <p className="font-mono-num mt-0.5 text-xl font-bold text-stone-100">
              {formatTimer(summary.elapsedSeconds)}
            </p>
          </div>
          <div className="rounded border border-stone-800 bg-[#12151B] p-3">
            <span className="text-[11px] uppercase tracking-wider text-stone-400">
              Monsters Slain
            </span>
            <p className="font-mono-num mt-0.5 text-xl font-bold text-stone-100">
              {summary.kills}
            </p>
          </div>
          <div className="rounded border border-stone-800 bg-[#12151B] p-3">
            <span className="text-[11px] uppercase tracking-wider text-stone-400">
              Run Score
            </span>
            <p className="font-mono-num mt-0.5 text-xl font-bold text-amber-400">
              {summary.score.toLocaleString()}
            </p>
          </div>
          <div className="rounded border border-stone-800 bg-[#12151B] p-3">
            <span className="text-[11px] uppercase tracking-wider text-stone-400">
              Best Score
            </span>
            <p className="font-mono-num mt-0.5 text-xl font-bold text-stone-200">
              {Math.max(bestScore, summary.score).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded bg-amber-600 px-5 py-3 font-display text-base font-bold tracking-wider text-stone-950 hover:bg-amber-500"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex min-h-[44px] items-center justify-center rounded border border-stone-700 bg-[#1E222B] px-4 py-2 text-sm font-semibold text-stone-200 hover:border-stone-500"
          >
            Return to Title
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export function TitleInfoModal({
  kind,
  leaderboard,
  audioSettings,
  onAudioChange,
  onClose,
}: {
  kind: 'leaderboard' | 'howto' | 'settings';
  leaderboard: LeaderboardEntry[];
  audioSettings: AudioSettings;
  onAudioChange: (next: AudioSettings) => void;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        kind === 'leaderboard'
          ? 'Local Leaderboard'
          : kind === 'howto'
            ? 'How To Play'
            : 'Audio Settings'
      }
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090B0E]/82 p-4"
    >
      <div className="w-full max-w-lg rounded border border-amber-800/70 bg-[#171A21] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wide text-stone-100">
            {kind === 'leaderboard' && (
              <>
                <Trophy className="h-5 w-5 text-amber-400" />
                <span>Hall of Survivors</span>
              </>
            )}
            {kind === 'howto' && (
              <>
                <Sword className="h-5 w-5 text-amber-400" />
                <span>Battlefield Guide</span>
              </>
            )}
            {kind === 'settings' && <span>Audio Settings</span>}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded border border-stone-700 text-stone-300 hover:border-amber-500 hover:text-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          {kind === 'leaderboard' && (
            <div>
              {leaderboard.length === 0 ? (
                <div className="py-8 text-center text-sm text-stone-400">
                  <Skull className="mx-auto mb-2 h-8 w-8 text-stone-600" />
                  <p>No survival records yet. Step into the courtyard to claim the first mark.</p>
                </div>
              ) : (
                <div className="flex max-h-72 flex-col divide-y divide-stone-800 overflow-y-auto">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-num w-6 text-xs font-bold text-amber-400">
                          #{idx + 1}
                        </span>
                        <div>
                          <p className="font-semibold text-stone-100">
                            {entry.swordName}
                          </p>
                          <p className="font-mono-num text-xs text-stone-400">
                            {formatTimer(entry.elapsedSeconds)} · {entry.kills} kills · LV {entry.level}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-num font-bold text-amber-300">
                        {entry.score.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {kind === 'howto' && (
            <div className="flex flex-col gap-3 text-sm leading-relaxed text-stone-300">
              <p>
                <strong className="text-stone-100">Movement & Dash:</strong> Move in 8 directions with{' '}
                <span className="font-mono-num text-amber-300">WASD</span> or{' '}
                <span className="font-mono-num text-amber-300">Arrow Keys</span> (or the virtual joystick on mobile). Press{' '}
                <span className="font-mono-num text-amber-300">Space</span> to Dash through danger with brief invulnerability.
              </p>
              <p>
                <strong className="text-stone-100">Auto-Combat & Evolution:</strong> Your blade strikes automatically. Collect sapphire and emerald EXP gems to level up, pick 1 of 3 tactical buffs, unlock weapons (Magic Staff, Bow, Spear, Dual Blade, Great Sword), and evolve from Basic Sword to Legendary Sword.
              </p>
              <p>
                <strong className="text-stone-100">Bosses & Scaling:</strong> Difficulty escalates from Easy to Nightmare over time. Watch for red ground telegraphs when Chargers and Dread Warlords (every 5 minutes) wind up area smashes and dashes.
              </p>
            </div>
          )}

          {kind === 'settings' && (
            <AudioControlsPanel settings={audioSettings} onChange={onAudioChange} />
          )}
        </div>
      </div>
    </div>
  );
}
