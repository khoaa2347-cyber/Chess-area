import type { SoundPackId } from './types';

class ChessSfxEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private soundPack: SoundPackId = 'modern';
  private volume = 0.72;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.soundPack === 'silent') return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted || this.soundPack === 'silent';
  }

  public setSoundPack(pack: SoundPackId) {
    this.soundPack = pack;
    this.muted = pack === 'silent';
  }

  public getSoundPack(): SoundPackId {
    return this.soundPack;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  private playWoodTap(pitchHz: number, duration: number, gainLevel: number, sharp = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = gainLevel * this.volume;
    const isClassic = this.soundPack === 'classic';

    const effectivePitch = isClassic ? pitchHz * 0.74 : pitchHz;
    const effectiveDur = isClassic ? duration * 1.25 : duration;

    // 1. Short wooden body resonance (triangle/sine drop)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = isClassic ? 'sine' : sharp ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(effectivePitch * (isClassic ? 1.18 : 1.35), now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, effectivePitch * (isClassic ? 0.48 : 0.55)),
      now + effectiveDur
    );

    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(vol * (isClassic ? 0.92 : 0.85), now + 0.005);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + effectiveDur);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + effectiveDur + 0.015);

    // 2. Filtered noise click transient (tactile wood impact)
    const sampleCount = Math.floor(ctx.sampleRate * (isClassic ? 0.042 : 0.032));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.exp(-i / (sampleCount * (sharp ? 0.35 : 0.22)));
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = isClassic ? 'lowpass' : 'bandpass';
    filter.frequency.setValueAtTime(
      isClassic ? (sharp ? 920 : 620) : sharp ? 1650 : 980,
      now
    );
    filter.Q.setValueAtTime(isClassic ? 1.1 : sharp ? 1.8 : 2.6, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(vol * (sharp ? 0.95 : 0.55), now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + (isClassic ? 0.042 : 0.032));

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
  }

  public playMove() {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playWoodTap(215 * jitter, 0.075, 0.55, false);
  }

  public playCapture() {
    const jitter = 0.96 + Math.random() * 0.08;
    this.playWoodTap(285 * jitter, 0.095, 0.78, true);
    setTimeout(() => {
      this.playWoodTap(150 * jitter, 0.06, 0.42, false);
    }, 18);
  }

  public playCastle() {
    this.playWoodTap(210, 0.07, 0.55, false);
    setTimeout(() => {
      this.playWoodTap(245, 0.075, 0.62, false);
    }, 95);
  }

  public playCheck() {
    this.playWoodTap(250, 0.08, 0.6, true);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const isClassic = this.soundPack === 'classic';
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isClassic ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isClassic ? 520 : 660, now);
    osc.frequency.exponentialRampToValueAtTime(isClassic ? 410 : 520, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22 * this.volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playPromote() {
    this.playWoodTap(290, 0.075, 0.6, true);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = this.soundPack === 'classic' ? [392, 493.88, 587.33] : [523.25, 659.25, 783.99];
    base.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(0.001, now + idx * 0.055);
      g.gain.linearRampToValueAtTime(0.16 * this.volume, now + idx * 0.055 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.24);
    });
  }

  public playIllegal() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(105, now + 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22 * this.volume, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playGameStart() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = this.soundPack === 'classic' ? [329.63, 440.0] : [392.0, 523.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = this.soundPack === 'classic' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      g.gain.setValueAtTime(0.001, now + idx * 0.08);
      g.gain.linearRampToValueAtTime(0.18 * this.volume, now + idx * 0.08 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.26);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.28);
    });
  }

  public playGameEnd(outcome: 'win' | 'loss' | 'draw') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes =
      outcome === 'win'
        ? [440, 554.37, 659.25, 880]
        : outcome === 'loss'
          ? [392, 349.23, 293.66, 220]
          : [440, 440, 523.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = this.soundPack === 'classic' ? 'sine' : 'triangle';
      const t = now + idx * 0.1;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2 * this.volume, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playTaunt() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.08);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.13 * this.volume, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playUiTick() {
    this.playWoodTap(420, 0.032, 0.25, false);
  }

  public playArrowTick() {
    this.playWoodTap(520, 0.025, 0.22, true);
  }

  public playCorrect() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = this.soundPack === 'classic' ? [440, 587.33] : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18 * this.volume, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playAlert() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 261.63].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(850, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16 * this.volume, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playShotgun() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy low-end boom
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.42 * this.volume, now + 0.006);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);

    // Scatter noise burst
    const len = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.soundPack === 'classic' ? 1400 : 2100, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.22);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.48 * this.volume, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  public playShotgunReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const triggerClack = (delaySec: number, centerHz: number, clickHz: number) => {
      const start = ctx.currentTime + delaySec;

      // Metallic pump-action click
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(clickHz, start);
      osc.frequency.exponentialRampToValueAtTime(clickHz * 0.42, start + 0.045);
      oscGain.gain.setValueAtTime(0.001, start);
      oscGain.gain.linearRampToValueAtTime(0.24 * this.volume, start + 0.004);
      oscGain.gain.exponentialRampToValueAtTime(0.001, start + 0.055);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.06);

      // Filtered slide friction noise
      const len = Math.floor(ctx.sampleRate * 0.055);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(centerHz, start);
      filter.Q.setValueAtTime(2.8, start);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.26 * this.volume, start);
      nGain.gain.exponentialRampToValueAtTime(0.001, start + 0.055);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(start);
    };

    // Classic two-stage pump-action *chk-chk*
    triggerClack(0, 1850, 740);
    triggerClack(0.075, 2450, 960);
  }
}

export const sfx = new ChessSfxEngine();
