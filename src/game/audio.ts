import { MarkerId, SurfaceType } from './types';

/**
 * Zero-dependency procedural Web Audio synthesizer for authentic outdoor
 * paintball audio: pneumatic marker shots, wet splats, surface footsteps,
 * hopper reloads, round horns, and gentle woodland forest ambience.
 */
export class PaintballAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceStarted = false;
  private birdTimer: number | null = null;
  private volume = 0.72;
  private muted = false;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Reusable 1.5s white noise buffer
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, Math.floor(sr * 1.5), sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.startForestAmbience();
    } catch {
      // Ignore audio init errors in restricted headless environments
    }
  }

  public setVolume(vol: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  private createPanNode(pan: number): AudioNode {
    if (!this.ctx || !this.masterGain) {
      throw new Error('Audio unavailable');
    }
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      panner.connect(this.masterGain);
      return panner;
    }
    return this.masterGain;
  }

  private startForestAmbience(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ambienceStarted) return;
    this.ambienceStarted = true;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;

    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = 0.032;

    src.connect(filter);
    filter.connect(this.ambienceGain);
    this.ambienceGain.connect(this.masterGain);
    src.start();

    // Subtle woodland breeze modulation & occasional distant birdsong
    const scheduleBird = () => {
      if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') {
        this.birdTimer = window.setTimeout(scheduleBird, 4500);
        return;
      }
      if (!this.muted && Math.random() < 0.7) {
        this.playBirdChirp((Math.random() - 0.5) * 1.4);
      }
      this.birdTimer = window.setTimeout(scheduleBird, 4200 + Math.random() * 6500);
    };
    this.birdTimer = window.setTimeout(scheduleBird, 2600);
  }

  private playBirdChirp(pan: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const out = this.createPanNode(pan);
    const notes = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < notes; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const baseFreq = 2600 + Math.random() * 1400;
      const start = t + i * 0.14;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, start);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.18 + Math.random() * 0.12), start + 0.06);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, start + 0.11);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.018, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.13);
    }
  }

  public playShot(marker: MarkerId, pan = 0): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const out = this.createPanNode(pan);
    const pitchJitter = 0.93 + Math.random() * 0.14;

    // Pneumatic bolt thump
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    const startFreq = marker === 'precision' ? 230 : marker === 'speedball' ? 310 : 265;
    const dur = marker === 'precision' ? 0.11 : marker === 'speedball' ? 0.065 : 0.085;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq * pitchJitter, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + dur);

    oscGain.gain.setValueAtTime(marker === 'precision' ? 0.34 : 0.25, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.01);

    // Compressed CO2/HPA air puff snap
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (marker === 'precision' ? 1400 : marker === 'speedball' ? 2100 : 1750) * pitchJitter;
    filter.Q.value = marker === 'speedball' ? 1.8 : 1.1;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(marker === 'precision' ? 0.28 : 0.2, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.95);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(t);
    noise.stop(t + dur + 0.01);
  }

  public playImpact(surface: SurfaceType, pan = 0, gainScale = 1): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const out = this.createPanNode(pan);
    const vol = Math.min(1, 0.26 * gainScale);

    // Wet paint burst
    const splat = this.ctx.createBufferSource();
    splat.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(surface === 'metal' ? 2600 : surface === 'wood' ? 1800 : 1200, t);
    filter.frequency.exponentialRampToValueAtTime(320, t + 0.09);

    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(vol, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    splat.connect(filter);
    filter.connect(sGain);
    sGain.connect(out);
    splat.start(t);
    splat.stop(t + 0.12);

    // Surface resonance
    if (surface === 'metal' || surface === 'wood' || surface === 'player') {
      const osc = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      osc.type = surface === 'metal' ? 'sine' : 'triangle';
      const base =
        surface === 'metal'
          ? 640 + Math.random() * 140
          : surface === 'player'
            ? 150 + Math.random() * 35
            : 210 + Math.random() * 50;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.45, t + (surface === 'metal' ? 0.14 : 0.07));
      oGain.gain.setValueAtTime(surface === 'player' ? 0.34 * gainScale : 0.16 * gainScale, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + (surface === 'metal' ? 0.16 : 0.08));
      osc.connect(oGain);
      oGain.connect(out);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  }

  public playFootstep(surface: SurfaceType, pan = 0, sprinting = false): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const out = this.createPanNode(pan);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      surface === 'wood' ? 520 : surface === 'dirt' ? 880 : surface === 'metal' ? 1100 : 1250;
    filter.frequency.value *= 0.88 + Math.random() * 0.24;
    filter.Q.value = surface === 'wood' ? 2.2 : 1.0;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(sprinting ? 0.075 : 0.045, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (surface === 'wood' ? 0.065 : 0.085));
    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(t);
    src.stop(t + 0.1);
  }

  public playReload(pan = 0): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const out = this.createPanNode(pan);

    // Hopper lid flip + paintball pod rattle + snap close
    [0, 0.22, 0.55].forEach((offset, idx) => {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = idx === 1 ? 1200 : 2100;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(idx === 1 ? 0.12 : 0.09, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + (idx === 1 ? 0.25 : 0.05));
      src.connect(f);
      f.connect(g);
      g.connect(out);
      src.start(t + offset);
      src.stop(t + offset + 0.26);
    });
  }

  public playElimination(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const out = this.createPanNode(0);

    // Crisp sports buzzer + high confirmation tone
    [195, 292, 390].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.06);
      g.gain.setValueAtTime(0.11, t + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.36);
      osc.connect(g);
      g.connect(out);
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.38);
    });
  }

  public playCountdownBeep(finalGo = false): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const out = this.createPanNode(0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = finalGo ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(finalGo ? 660 : 440, t);
    if (finalGo) {
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.14);
    }
    g.gain.setValueAtTime(finalGo ? 0.14 : 0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (finalGo ? 0.42 : 0.16));
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.45);
  }

  public dispose(): void {
    if (this.birdTimer !== null) {
      clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
