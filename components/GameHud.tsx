'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Pause,
  Shield,
  Skull,
  Sword,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { formatTimer } from '@/lib/game/rules';
import type { HudSnapshot } from '@/lib/game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onJoystickMove: (dx: number, dy: number) => void;
  onDash: () => void;
}

export default function GameHud({
  hud,
  muted,
  onToggleMute,
  onPause,
  onJoystickMove,
  onDash,
}: GameHudProps) {
  const [ghostHpPct, setGhostHpPct] = useState(100);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const joyOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const expPct = Math.max(0, Math.min(100, (hud.exp / Math.max(1, hud.expToNext)) * 100));

  useEffect(() => {
    const t = setTimeout(() => setGhostHpPct(hpPct), 240);
    return () => clearTimeout(t);
  }, [hpPct]);

  useEffect(() => {
    const checkTouch = () => {
      const hasCoarse =
        typeof window !== 'undefined' &&
        (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900);
      setIsTouchDevice(hasCoarse);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joyOriginRef.current = { x: cx, y: cy, pointerId: e.pointerId };
    updateJoyFromClient(e.clientX, e.clientY, cx, cy);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = joyOriginRef.current;
    if (!origin || origin.pointerId !== e.pointerId) return;
    updateJoyFromClient(e.clientX, e.clientY, origin.x, origin.y);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyOriginRef.current?.pointerId === e.pointerId) {
      joyOriginRef.current = null;
      setJoyKnob({ x: 0, y: 0, active: false });
      onJoystickMove(0, 0);
    }
  };

  const updateJoyFromClient = (cx: number, cy: number, ox: number, oy: number) => {
    const maxR = 44;
    const dx = cx - ox;
    const dy = cy - oy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 2 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 2 ? Math.sin(ang) * clamped : 0;
    setJoyKnob({ x: kx, y: ky, active: true });
    onJoystickMove(kx / maxR, ky / maxR);
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.85rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.85rem, env(safe-area-inset-right))',
      }}
    >
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Vitality, Shield, Level & Sword Tier */}
        <div className="flex flex-col gap-1.5 rounded border border-amber-900/60 bg-[#14171D]/90 px-3 py-2 shadow-lg">
          <div className="flex items-center gap-2.5">
            <Heart
              className={`h-4 w-4 shrink-0 ${
                hud.isLowHp ? 'text-red-500' : 'text-red-400'
              } fill-current`}
            />
            <div className="relative h-3.5 w-36 overflow-hidden rounded-sm bg-stone-900 sm:w-44">
              <div
                className="absolute inset-y-0 left-0 bg-stone-200/75 transition-all duration-300"
                style={{ width: `${ghostHpPct}%` }}
              />
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-100 ${
                  hud.isLowHp ? 'bg-red-500' : 'bg-red-600'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="font-mono-num text-xs font-bold text-stone-100">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-stone-300">
            <span className="font-mono-num font-bold text-amber-400">
              LV {hud.level}
            </span>
            <span aria-hidden="true" className="text-stone-600">·</span>
            <span className="flex items-center gap-1 font-medium text-stone-200">
              <Sword className="h-3.5 w-3.5 text-amber-500" />
              {hud.sword.name}
            </span>
            {hud.maxShieldCharges > 0 && (
              <>
                <span aria-hidden="true" className="text-stone-600">·</span>
                <span className="font-mono-num flex items-center gap-1 text-indigo-300">
                  <Shield className="h-3.5 w-3.5" />
                  {hud.shieldCharges}/{hud.maxShieldCharges}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Top-Right: Survival Timer, Kills & Utility Controls */}
        <div className="flex items-start gap-2.5">
          <div className="flex flex-col items-end rounded border border-amber-900/60 bg-[#14171D]/90 px-3 py-2 shadow-lg">
            <div className="flex items-baseline gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                {hud.difficulty}
              </span>
              <span
                className="font-mono-num text-lg font-bold leading-none text-stone-100 sm:text-xl"
                data-testid="hud-timer"
              >
                {formatTimer(hud.elapsedSeconds)}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-3 text-xs text-stone-300">
              <span className="font-mono-num flex items-center gap-1" data-testid="hud-kills">
                <Skull className="h-3.5 w-3.5 text-stone-400" />
                {hud.kills}
              </span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="font-mono-num flex items-center gap-1 text-stone-300">
                <Wind className="h-3.5 w-3.5 text-amber-400" />
                {hud.dashCooldownRatio <= 0.01 ? 'Dash Ready' : 'Dash Recharging'}
              </span>
            </div>
          </div>

          {/* Square Utility Buttons */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-10 w-10 items-center justify-center rounded border border-stone-700 bg-[#14171D]/90 text-stone-200 transition-colors hover:border-amber-500 hover:text-amber-300"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="flex h-10 w-10 items-center justify-center rounded border border-stone-700 bg-[#14171D]/90 text-stone-200 transition-colors hover:border-amber-500 hover:text-amber-300"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Boss Warning & Active Boss Health Bar */}
      {(hud.bossWarning || hud.boss) && (
        <div className="mx-auto mt-2 flex w-full max-w-md flex-col items-center gap-1.5">
          {hud.bossWarning && (
            <div className="rounded border border-red-600 bg-[#2A0E12]/95 px-4 py-1.5 font-display text-sm font-bold tracking-wider text-red-200 shadow-lg">
              {hud.bossWarning}
            </div>
          )}
          {hud.boss && (
            <div className="w-full rounded border border-red-800/80 bg-[#14171D]/95 px-3 py-2 shadow-lg">
              <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                <span className="font-display tracking-wide text-red-300">
                  {hud.boss.name} {hud.boss.rage ? '· Enraged' : ''}
                </span>
                <span className="font-mono-num text-stone-200">
                  {hud.boss.hp} / {hud.boss.maxHp}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-sm bg-stone-900">
                <div
                  className="h-full bg-red-600 transition-all duration-100"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Middle Playfield kept completely open (>= 85% unobstructed) */}
      <div className="flex-1" />

      {/* Mobile Touch Controls (shown on touch/narrow viewports) */}
      {isTouchDevice && (
        <div className="mb-3 flex items-end justify-between px-2">
          <div
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            aria-label="Movement joystick"
            className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border border-stone-600/70 bg-[#14171D]/65"
          >
            <div
              className="h-11 w-11 rounded-full border border-amber-400/80 bg-amber-500/80 shadow"
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
            />
          </div>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onDash();
            }}
            aria-label="Dash skill"
            className="pointer-events-auto flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 border-amber-500/80 bg-[#14171D]/85 text-amber-300 active:scale-95"
          >
            <Wind className="h-6 w-6" />
            <span className="text-[10px] font-bold uppercase">Dash</span>
          </button>
        </div>
      )}

      {/* Bottom EXP Bar & Active Buff Strip */}
      <div className="flex flex-col gap-1.5">
        {hud.activeBuffs.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-stone-200">
            {hud.activeBuffs.slice(0, 6).map((b, idx) => (
              <span key={b.id} className="hud-stroke flex items-center gap-1">
                {idx > 0 && <span className="text-stone-500">·</span>}
                <span style={{ color: b.color }}>{b.name}</span>
                <span className="font-mono-num text-stone-300">x{b.count}</span>
              </span>
            ))}
          </div>
        )}

        <div className="rounded border border-stone-800 bg-[#12151B]/95 p-1 shadow">
          <div className="relative h-3 w-full overflow-hidden rounded-sm bg-stone-900">
            <div
              className="h-full bg-sky-500 transition-all duration-150"
              style={{ width: `${expPct}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between px-1 text-[11px] text-stone-400">
            <span className="font-mono-num font-semibold text-stone-200">
              EXP {hud.exp} / {hud.expToNext}
            </span>
            <span className="hidden sm:inline">
              Space to Dash · Esc to Pause
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
