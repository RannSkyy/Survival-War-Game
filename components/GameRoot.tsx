'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ProceduralAudioEngine } from '@/lib/game/audio';
import { SurvivalGameEngine } from '@/lib/game/engine';
import {
  DEFAULT_AUDIO_SETTINGS,
  formatTimer,
  loadAudioSettings,
  loadLeaderboard,
  saveAudioSettings,
  saveLeaderboardEntry,
  SWORD_EVOLUTIONS,
} from '@/lib/game/rules';
import type {
  AudioSettings,
  BuffDefinition,
  BuffId,
  GameState,
  HudSnapshot,
  LeaderboardEntry,
  RunSummary,
} from '@/lib/game/types';
import GameHud from './GameHud';
import {
  GameOverModal,
  LevelUpModal,
  PauseModal,
  TitleInfoModal,
} from './GameModals';
import TitleScreen from './TitleScreen';

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  shieldCharges: 0,
  maxShieldCharges: 0,
  level: 1,
  exp: 0,
  expToNext: 24,
  elapsedSeconds: 0,
  kills: 0,
  difficulty: 'Easy',
  sword: SWORD_EVOLUTIONS[0],
  activeBuffs: [],
  boss: null,
  bossWarning: null,
  dashCooldownRatio: 0,
  isLowHp: false,
};

export default function GameRoot() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SurvivalGameEngine | null>(null);
  const audioRef = useRef<ProceduralAudioEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [levelUpChoices, setLevelUpChoices] = useState<BuffDefinition[]>([]);
  const [levelUpLevel, setLevelUpLevel] = useState<number>(2);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);
  const [titleModal, setTitleModal] = useState<'leaderboard' | 'howto' | 'settings' | null>(null);

  const gameStateRef = useRef<GameState>('title');

  const syncBodyState = useCallback((next: GameState) => {
    gameStateRef.current = next;
    setGameState(next);
    if (typeof document !== 'undefined') {
      document.body.dataset.state = next;
    }
  }, []);

  useEffect(() => {
    const storedAudio = loadAudioSettings();
    const storedLeaderboard = loadLeaderboard();
    queueMicrotask(() => {
      setLeaderboard(storedLeaderboard);
      setAudioSettings(storedAudio);
    });

    const audio = new ProceduralAudioEngine();
    audio.updateSettings(storedAudio);
    audioRef.current = audio;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new SurvivalGameEngine(canvas, audio, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onLevelUpChoices: (choices, stats) => {
        setLevelUpChoices(choices);
        setLevelUpLevel(stats.level);
      },
      onGameOver: (summary) => {
        const entry: LeaderboardEntry = {
          id: `${summary.timestamp}-${Math.random().toString(36).slice(2, 7)}`,
          elapsedSeconds: summary.elapsedSeconds,
          kills: summary.kills,
          level: summary.level,
          swordName: summary.swordName,
          difficultyReached: summary.difficultyReached,
          score: summary.score,
          timestamp: summary.timestamp,
        };
        const { entries, isNewRecord } = saveLeaderboardEntry(entry);
        setLeaderboard(entries);
        setRunSummary({ ...summary, isNewRecord });
      },
      onStateChange: (next) => {
        syncBodyState(next);
      },
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewRun();
    }

    return () => {
      engine.destroy();
      audio.dispose();
    };
  }, [syncBodyState]);

  const handleStart = useCallback(() => {
    setTitleModal(null);
    setRunSummary(null);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    audioRef.current?.playSfx('uiClick');
    engineRef.current?.startNewRun();
  }, []);

  const handleToggleMute = useCallback(() => {
    setAudioSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveAudioSettings(next);
      audioRef.current?.updateSettings(next);
      return next;
    });
  }, []);

  const handleAudioChange = useCallback((next: AudioSettings) => {
    setAudioSettings(next);
    saveAudioSettings(next);
    audioRef.current?.updateSettings(next);
  }, []);

  const handlePause = useCallback(() => {
    if (gameStateRef.current === 'playing') {
      audioRef.current?.playSfx('uiClick');
      engineRef.current?.setState('paused');
    } else if (gameStateRef.current === 'paused') {
      audioRef.current?.playSfx('uiClick');
      engineRef.current?.setState('playing');
    }
  }, []);

  const handleSelectBuff = useCallback((buffId: BuffId) => {
    engineRef.current?.selectLevelUpBuff(buffId);
  }, []);

  const handleReturnToTitle = useCallback(() => {
    audioRef.current?.playSfx('uiClick');
    setRunSummary(null);
    engineRef.current?.setState('title');
  }, []);

  // Global keyboard shortcuts for Title, Pause, Mute, and 1/2/3 Level-Up
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      const cur = gameStateRef.current;
      if (cur === 'title' && !titleModal && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStart();
        return;
      }

      if (cur === 'title' && titleModal && e.code === 'Escape') {
        setTitleModal(null);
        return;
      }

      if ((cur === 'playing' || cur === 'paused') && (e.code === 'Escape' || e.code === 'KeyP')) {
        e.preventDefault();
        handlePause();
        return;
      }

      if (cur === 'levelup') {
        if (e.code === 'Digit1' && levelUpChoices[0]) {
          handleSelectBuff(levelUpChoices[0].id);
        } else if (e.code === 'Digit2' && levelUpChoices[1]) {
          handleSelectBuff(levelUpChoices[1].id);
        } else if (e.code === 'Digit3' && levelUpChoices[2]) {
          handleSelectBuff(levelUpChoices[2].id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePause, handleSelectBuff, handleStart, handleToggleMute, levelUpChoices, titleModal]);

  const bestScore = leaderboard[0]?.score ?? 0;
  const bestTimeLabel = leaderboard[0] ? formatTimer(leaderboard[0].elapsedSeconds) : '00:00';

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#111317]">
      {/* Isolated Canvas Mount */}
      <div className="absolute inset-0">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="block h-full w-full"
        />
      </div>

      {/* Title Screen */}
      {gameState === 'title' && (
        <TitleScreen
          bestScore={bestScore}
          bestTimeLabel={bestTimeLabel}
          onStart={handleStart}
          onOpenLeaderboard={() => {
            audioRef.current?.playSfx('uiClick');
            setTitleModal('leaderboard');
          }}
          onOpenHowToPlay={() => {
            audioRef.current?.playSfx('uiClick');
            setTitleModal('howto');
          }}
          onOpenSettings={() => {
            audioRef.current?.playSfx('uiClick');
            setTitleModal('settings');
          }}
          onHoverSfx={() => audioRef.current?.playSfx('buttonHover')}
        />
      )}

      {/* Active HUD */}
      {gameState !== 'title' && (
        <GameHud
          hud={hud}
          muted={audioSettings.muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onJoystickMove={(dx, dy) => engineRef.current?.setJoystickVector(dx, dy)}
          onDash={() => engineRef.current?.triggerDash()}
        />
      )}

      {/* Title Info Sub-Modals */}
      {gameState === 'title' && titleModal && (
        <TitleInfoModal
          kind={titleModal}
          leaderboard={leaderboard}
          audioSettings={audioSettings}
          onAudioChange={handleAudioChange}
          onClose={() => {
            audioRef.current?.playSfx('uiClick');
            setTitleModal(null);
          }}
        />
      )}

      {/* Level Up Modal */}
      {gameState === 'levelup' && (
        <LevelUpModal
          level={levelUpLevel}
          choices={levelUpChoices}
          onSelect={handleSelectBuff}
        />
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && (
        <PauseModal
          audioSettings={audioSettings}
          onAudioChange={handleAudioChange}
          onResume={handlePause}
          onRestart={handleStart}
          onMainMenu={handleReturnToTitle}
        />
      )}

      {/* Game Over / Victory Milestone Modal */}
      {gameState === 'gameover' && runSummary && (
        <GameOverModal
          summary={runSummary}
          bestScore={bestScore}
          onRestart={handleStart}
          onMainMenu={handleReturnToTitle}
        />
      )}
    </main>
  );
}
