import { GameSettings } from './types';

/**
 * Procedural Web Audio synthesizer for CHAOS PLANET.
 * Zero external audio files required — generates upbeat playful synth music
 * and tactile SFX (jump, land, bounce, boost, checkpoint, star, bump, countdown, victory).
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private settings: GameSettings;
  private musicPlaying = false;

  constructor(settings: GameSettings) {
    this.settings = { ...settings };
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.musicPlaying) {
      this.startMusic();
    }
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = { ...settings };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.masterGain || !this.musicGain || !this.sfxGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.masterVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.24, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.48, now, 0.03);
  }

  private startMusic(): void {
    if (this.musicTimer !== null) return;
    this.musicPlaying = true;
    // Playful marimba/bubblegum party progression in C major / A minor
    const melody = [
      523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 0,
      493.88, 0, 587.33, 659.25, 523.25, 0, 392.0, 0,
      440.0, 0, 523.25, 659.25, 587.33, 0, 523.25, 0,
      493.88, 523.25, 587.33, 659.25, 783.99, 0, 659.25, 0,
    ];
    const bass = [
      130.81, 0, 130.81, 0, 196.0, 0, 146.83, 0,
      110.0, 0, 110.0, 0, 164.81, 0, 130.81, 0,
      146.83, 0, 146.83, 0, 220.0, 0, 196.0, 0,
      196.0, 0, 164.81, 0, 146.83, 0, 196.0, 0,
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (this.settings.masterVolume <= 0.001 || this.settings.musicVolume <= 0.001) return;

      const now = this.ctx.currentTime;
      const idx = this.stepIndex % melody.length;
      const note = melody[idx];
      const bNote = bass[idx];

      if (note > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.22);
      }

      if (bNote > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bNote, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.26);
      }

      this.stepIndex += 1;
    }, 178);
  }

  private tone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume = 0.5,
    delay = 0
  ): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    if (this.settings.masterVolume <= 0.001 || this.settings.sfxVolume <= 0.001) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, startFreq), now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.unlock();
    this.tone('sine', 520, 680, 0.07, 0.22);
  }

  public playJump(): void {
    this.tone('triangle', 260, 620, 0.14, 0.42);
  }

  public playDash(): void {
    this.tone('sawtooth', 420, 180, 0.16, 0.16);
    this.tone('triangle', 580, 920, 0.12, 0.2);
  }

  public playLand(intensity = 0.5): void {
    const v = Math.min(0.45, Math.max(0.1, intensity * 0.35));
    this.tone('sine', 150, 65, 0.09, v);
  }

  public playBounce(): void {
    this.tone('sine', 200, 740, 0.22, 0.5);
    this.tone('triangle', 320, 880, 0.18, 0.25, 0.03);
  }

  public playBoost(): void {
    this.tone('sawtooth', 300, 1080, 0.25, 0.18);
    this.tone('triangle', 520, 1200, 0.22, 0.24, 0.02);
  }

  public playBump(): void {
    this.tone('square', 210, 78, 0.18, 0.24);
    this.tone('triangle', 300, 120, 0.12, 0.25);
  }

  public playStar(): void {
    this.tone('triangle', 660, 880, 0.11, 0.42, 0);
    this.tone('triangle', 880, 1320, 0.18, 0.4, 0.06);
  }

  public playCheckpoint(): void {
    this.tone('triangle', 523.25, 523.25, 0.11, 0.38, 0);
    this.tone('triangle', 659.25, 659.25, 0.11, 0.38, 0.07);
    this.tone('triangle', 783.99, 1046.5, 0.26, 0.42, 0.14);
  }

  public playFall(): void {
    this.tone('sine', 420, 110, 0.32, 0.3);
  }

  public playCountdown(go: boolean): void {
    if (go) {
      this.tone('triangle', 587.33, 880, 0.22, 0.45, 0);
      this.tone('sine', 1174.66, 1174.66, 0.28, 0.3, 0.03);
    } else {
      this.tone('triangle', 440, 420, 0.12, 0.32, 0);
    }
  }

  public playSplash(intensity = 0.7): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    if (this.settings.masterVolume <= 0.001 || this.settings.sfxVolume <= 0.001) return;

    const now = this.ctx.currentTime;
    const dur = 0.24 + intensity * 0.14;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 1.8);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950 + intensity * 600, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + dur);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.28 + intensity * 0.22, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    // Playful water droplet plop
    this.tone('sine', 340, 620, 0.09, 0.2 * intensity, 0.02);
    this.tone('sine', 480, 860, 0.08, 0.14 * intensity, 0.08);
  }

  public playWaterStep(): void {
    this.tone('sine', 260, 420, 0.06, 0.12, 0);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const times = [0, 0.09, 0.18, 0.27, 0.42, 0.52];
    notes.forEach((n, i) => {
      this.tone('triangle', n, n * 1.01, i === notes.length - 1 ? 0.48 : 0.14, 0.42, times[i]);
    });
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicPlaying = false;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
