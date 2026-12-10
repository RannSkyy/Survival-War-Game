'use client';

import React from 'react';
import Image from 'next/image';
import { BookOpen, Play, Settings, Trophy } from 'lucide-react';
import titleBg from '@/src/assets/images/title_bg_1796914449670.jpg';

interface TitleScreenProps {
  bestScore: number;
  bestTimeLabel: string;
  onStart: () => void;
  onOpenLeaderboard: () => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
  onHoverSfx: () => void;
}

export default function TitleScreen({
  bestScore,
  bestTimeLabel,
  onStart,
  onOpenLeaderboard,
  onOpenHowToPlay,
  onOpenSettings,
  onHoverSfx,
}: TitleScreenProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-[#0e1014]"
      style={{
        paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.5rem, env(safe-area-inset-right))',
      }}
    >
      {/* Key-Art Backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <Image
          src={titleBg}
          alt="Armored knight holding an amber blade overlooking a haunted medieval forest"
          fill
          priority
          referrerPolicy="no-referrer"
          className="object-cover object-right md:object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(13,15,19,0.96) 0%, rgba(13,15,19,0.84) 36%, rgba(13,15,19,0.28) 68%, rgba(13,15,19,0.18) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(13,15,19,0.45) 0%, rgba(13,15,19,0) 24%, rgba(13,15,19,0.75) 100%)',
          }}
        />
      </div>

      {/* Top Spacer / Best Record Line */}
      <div className="relative z-10 flex items-center justify-between">
        {bestScore > 0 ? (
          <p className="font-mono-num text-xs tracking-wider text-stone-300/90">
            Best Record: {bestScore.toLocaleString()} pts · {bestTimeLabel}
          </p>
        ) : (
          <span className="sr-only">Survival War</span>
        )}
      </div>

      {/* Left-Third Title Lockup & Actions */}
      <div className="relative z-10 my-auto flex max-w-md flex-col items-start gap-7 md:ml-8 lg:ml-14">
        {/* Bespoke SVG Crest Title Lockup */}
        <div className="flex flex-col items-start gap-3">
          <svg
            viewBox="0 0 420 130"
            className="h-auto w-72 sm:w-96"
            role="img"
            aria-label="Survival War"
          >
            {/* Iron Crest Emblem & Crossed Blade */}
            <path
              d="M28 18 L52 10 L76 18 L76 48 C76 66 52 80 52 80 C52 80 28 66 28 48 Z"
              fill="#1E222A"
              stroke="#D97706"
              strokeWidth="2.5"
            />
            <path
              d="M52 20 L52 68 M40 34 L64 34"
              stroke="#F59E0B"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="52" cy="34" r="4" fill="#DC2626" />

            {/* Title Typography Lockup */}
            <text
              x="96"
              y="48"
              fill="#F5F1E8"
              fontFamily="var(--font-cinzel), Georgia, serif"
              fontWeight="800"
              fontSize="36"
              letterSpacing="4"
            >
              SURVIVAL
            </text>
            <text
              x="98"
              y="88"
              fill="#F59E0B"
              fontFamily="var(--font-cinzel), Georgia, serif"
              fontWeight="800"
              fontSize="42"
              letterSpacing="8"
            >
              WAR
            </text>
            <line
              x1="96"
              y1="102"
              x2="340"
              y2="102"
              stroke="#92400E"
              strokeWidth="2"
            />
          </svg>

          <p className="max-w-sm text-sm leading-relaxed text-stone-300 sm:text-base">
            Hold the cursed courtyard against relentless waves. Evolve your blade, stack elemental buffs, and endure the Dread Warlords.
          </p>
        </div>

        {/* Primary CTA + Compact Secondary Actions */}
        <div className="flex w-full max-w-xs flex-col gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            onMouseEnter={onHoverSfx}
            className="flex min-h-[52px] w-full items-center justify-center gap-3 rounded border border-amber-400/70 bg-amber-600 px-7 py-3.5 font-display text-lg font-bold tracking-widest text-stone-950 transition-transform duration-150 hover:bg-amber-500 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>Play</span>
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              onMouseEnter={onHoverSfx}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded border border-stone-700/90 bg-[#181B21]/90 px-3 py-2 text-xs font-semibold text-stone-200 transition-colors duration-150 hover:border-amber-600/70 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Trophy className="h-4 w-4 text-amber-500" />
              <span className="whitespace-nowrap">Scores</span>
            </button>

            <button
              type="button"
              onClick={onOpenHowToPlay}
              onMouseEnter={onHoverSfx}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded border border-stone-700/90 bg-[#181B21]/90 px-3 py-2 text-xs font-semibold text-stone-200 transition-colors duration-150 hover:border-amber-600/70 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <BookOpen className="h-4 w-4 text-amber-500" />
              <span className="whitespace-nowrap">Guide</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              onMouseEnter={onHoverSfx}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded border border-stone-700/90 bg-[#181B21]/90 px-3 py-2 text-xs font-semibold text-stone-200 transition-colors duration-150 hover:border-amber-600/70 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Settings className="h-4 w-4 text-amber-500" />
              <span className="whitespace-nowrap">Audio</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="relative z-10 flex items-center justify-between md:ml-8 lg:ml-14">
        <p className="text-xs font-medium tracking-wide text-stone-400">
          WASD / Arrows Move · Space Dash · Auto-Attack · Esc Pause · M Mute
        </p>
      </div>
    </div>
  );
}
