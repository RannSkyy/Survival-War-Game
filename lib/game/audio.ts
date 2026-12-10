import type { AudioSettings } from './types';
import { DEFAULT_AUDIO_SETTINGS } from './rules';

export type MusicTheme = 'silent' | 'menu' | 'exploration' | 'battle' | 'boss' | 'last_stand';

export type SfxKind =
  | 'swordSlash'
  | 'criticalHit'
  | 'enemyHit'
  | 'enemyDeath'
  | 'bossRoar'
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'explosion'
  | 'uiClick'
  | 'buttonHover'
  | 'levelUp'
  | 'buffPickup'
  | 'expPickup'
  | 'dash'
  | 'playerHurt'
  | 'gameOver'
  | 'victory';

const THEME_PATTERNS: Record<Exclude<MusicTheme, 'silent'>, { tempoMs: number; notes: number[]; bass: number[] }> = {
  menu: {
    tempoMs: 420,
    notes: [293.66, 349.23, 440.0, 392.0, 349.23, 329.63, 293.66, 220.0],
    bass: [146.83, 146.83, 116.54, 116.54, 130.81, 130.81, 110.0, 110.0],
  },
  exploration: {
    tempoMs: 320,
    notes: [293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 349.23, 329.63],
    bass: [146.83, 146.83, 130.81, 130.81, 116.54, 116.54, 110.0, 130.81],
  },
  battle: {
    tempoMs: 220,
    notes: [293.66, 440.0, 349.23, 440.0, 466.16, 440.0, 392.0, 329.63],
    bass: [146.83, 146.83, 146.83, 174.61, 116.54, 116.54, 130.81, 110.0],
  },
  boss: {
    tempoMs: 175,
    notes: [220.0, 233.08, 293.66, 233.08, 220.0, 329.63, 311.13, 277.18],
    bass: [110.0, 110.0, 116.54, 110.0, 98.0, 98.0, 103.83, 110.0],
  },
  last_stand: {
    tempoMs: 155,
    notes: [293.66, 311.13, 440.0, 311.13, 293.66, 466.16, 440.0, 392.0],
    bass: [146.83, 146.83, 138.59, 138.59, 116.54, 116.54, 110.0, 110.0],
  },
};

export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private settings: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };
  private currentTheme: MusicTheme = 'silent';
  private musicStep = 0;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private lastSfxTimestamp: Partial<Record<SfxKind, number>> = {};

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyGains();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.applyGains();
    if (this.settings.muted) {
      this.stopMusicTimer();
    } else if (this.currentTheme !== 'silent' && !this.musicTimer) {
      this.startMusicTimer(this.currentTheme);
    }
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.32, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.6, now, 0.02);
  }

  public setMusicTheme(theme: MusicTheme): void {
    if (this.currentTheme === theme && this.musicTimer) return;
    this.currentTheme = theme;
    this.stopMusicTimer();
    if (theme === 'silent' || this.settings.muted) return;
    this.startMusicTimer(theme);
  }

  private stopMusicTimer(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startMusicTimer(theme: Exclude<MusicTheme, 'silent'>): void {
    const pattern = THEME_PATTERNS[theme];
    this.musicStep = 0;
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.settings.muted) return;
      const idx = this.musicStep % pattern.notes.length;
      this.playMusicNote(pattern.notes[idx], pattern.bass[idx], pattern.tempoMs / 1000, idx % 2 === 0);
      this.musicStep += 1;
    }, pattern.tempoMs);
  }

  private playMusicNote(leadFreq: number, bassFreq: number, duration: number, playBass: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    const leadOsc = this.ctx.createOscillator();
    const leadFilter = this.ctx.createBiquadFilter();
    const leadEnv = this.ctx.createGain();
    leadOsc.type = 'triangle';
    leadOsc.frequency.setValueAtTime(leadFreq, now);
    leadFilter.type = 'lowpass';
    leadFilter.frequency.setValueAtTime(1100, now);

    leadEnv.gain.setValueAtTime(0.001, now);
    leadEnv.gain.linearRampToValueAtTime(0.18, now + 0.03);
    leadEnv.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.92);

    leadOsc.connect(leadFilter);
    leadFilter.connect(leadEnv);
    leadEnv.connect(this.musicGain);
    leadOsc.start(now);
    leadOsc.stop(now + duration);

    if (playBass) {
      const bassOsc = this.ctx.createOscillator();
      const bassEnv = this.ctx.createGain();
      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(bassFreq, now);
      const bassFilter = this.ctx.createBiquadFilter();
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(340, now);

      bassEnv.gain.setValueAtTime(0.001, now);
      bassEnv.gain.linearRampToValueAtTime(0.24, now + 0.02);
      bassEnv.gain.exponentialRampToValueAtTime(0.001, now + duration * 1.4);

      bassOsc.connect(bassFilter);
      bassFilter.connect(bassEnv);
      bassEnv.connect(this.musicGain);
      bassOsc.start(now);
      bassOsc.stop(now + duration * 1.45);
    }
  }

  public playSfx(kind: SfxKind): void {
    if (this.settings.muted || this.settings.masterVolume <= 0 || this.settings.sfxVolume <= 0) return;
    const nowMs = performance.now();
    const minInterval = kind === 'expPickup' || kind === 'enemyHit' ? 45 : 25;
    const last = this.lastSfxTimestamp[kind] ?? 0;
    if (nowMs - last < minInterval) return;
    this.lastSfxTimestamp[kind] = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;

    const pitchVar = 0.92 + Math.random() * 0.16;
    const t = ctx.currentTime;

    switch (kind) {
      case 'swordSlash':
        this.playSweep(ctx, t, 520 * pitchVar, 160 * pitchVar, 0.09, 'triangle', 0.2);
        this.playNoise(ctx, t, 0.07, 1400, 0.12);
        break;
      case 'criticalHit':
        this.playSweep(ctx, t, 780 * pitchVar, 220 * pitchVar, 0.14, 'sawtooth', 0.25);
        this.playTone(ctx, t, 1046 * pitchVar, 0.12, 'triangle', 0.18);
        break;
      case 'enemyHit':
        this.playSweep(ctx, t, 210 * pitchVar, 95 * pitchVar, 0.06, 'square', 0.12);
        break;
      case 'enemyDeath':
        this.playSweep(ctx, t, 280 * pitchVar, 68 * pitchVar, 0.14, 'sawtooth', 0.18);
        break;
      case 'bossRoar':
        this.playSweep(ctx, t, 140, 46, 0.58, 'sawtooth', 0.36);
        this.playNoise(ctx, t, 0.45, 380, 0.22);
        break;
      case 'fire':
        this.playNoise(ctx, t, 0.16, 920, 0.18);
        this.playSweep(ctx, t, 310 * pitchVar, 140, 0.14, 'triangle', 0.14);
        break;
      case 'ice':
        this.playTone(ctx, t, 1180 * pitchVar, 0.12, 'sine', 0.14);
        this.playTone(ctx, t + 0.04, 1520 * pitchVar, 0.1, 'triangle', 0.1);
        break;
      case 'lightning':
        this.playNoise(ctx, t, 0.18, 2800, 0.24);
        this.playSweep(ctx, t, 1250, 180, 0.16, 'sawtooth', 0.18);
        break;
      case 'explosion':
        this.playNoise(ctx, t, 0.28, 520, 0.32);
        this.playSweep(ctx, t, 150, 38, 0.26, 'sine', 0.3);
        break;
      case 'uiClick':
        this.playTone(ctx, t, 580, 0.055, 'triangle', 0.14);
        break;
      case 'buttonHover':
        this.playTone(ctx, t, 420, 0.035, 'sine', 0.06);
        break;
      case 'expPickup':
        this.playTone(ctx, t, 660 * pitchVar, 0.065, 'sine', 0.1);
        break;
      case 'buffPickup':
        this.playTone(ctx, t, 523.25, 0.09, 'triangle', 0.18);
        this.playTone(ctx, t + 0.07, 659.25, 0.11, 'triangle', 0.18);
        this.playTone(ctx, t + 0.14, 783.99, 0.16, 'triangle', 0.2);
        break;
      case 'levelUp':
        this.playTone(ctx, t, 440, 0.1, 'triangle', 0.2);
        this.playTone(ctx, t + 0.08, 554.37, 0.1, 'triangle', 0.2);
        this.playTone(ctx, t + 0.16, 659.25, 0.12, 'triangle', 0.22);
        this.playTone(ctx, t + 0.25, 880, 0.24, 'triangle', 0.24);
        break;
      case 'dash':
        this.playNoise(ctx, t, 0.11, 1800, 0.18);
        this.playSweep(ctx, t, 360, 620, 0.09, 'sine', 0.14);
        break;
      case 'playerHurt':
        this.playSweep(ctx, t, 190, 72, 0.16, 'sawtooth', 0.26);
        break;
      case 'gameOver':
        this.playTone(ctx, t, 293.66, 0.22, 'sawtooth', 0.22);
        this.playTone(ctx, t + 0.2, 261.63, 0.22, 'sawtooth', 0.22);
        this.playTone(ctx, t + 0.4, 220.0, 0.45, 'sawtooth', 0.24);
        break;
      case 'victory':
        this.playTone(ctx, t, 523.25, 0.12, 'triangle', 0.22);
        this.playTone(ctx, t + 0.1, 659.25, 0.12, 'triangle', 0.22);
        this.playTone(ctx, t + 0.2, 783.99, 0.14, 'triangle', 0.24);
        this.playTone(ctx, t + 0.34, 1046.5, 0.36, 'triangle', 0.26);
        break;
    }
  }

  private playTone(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.sfxGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private playSweep(
    ctx: AudioContext,
    startTime: number,
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.sfxGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private playNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    cutoff: number,
    volume: number
  ): void {
    if (!this.sfxGain) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoff, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    source.start(startTime);
  }

  public dispose(): void {
    this.stopMusicTimer();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
