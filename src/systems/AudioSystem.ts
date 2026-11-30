import * as THREE from 'three';
import { AUDIO_CONFIG, SurfaceType } from '../config/constants';
import { getRiverDistance } from '../world/Terrain';

/**
 * 100% procedural Web Audio API soundscape synthesizer.
 * Produces alpine wind, proximity-scaled waterfall/river rush, Whisperwood birdsong,
 * surface-aware footsteps, jump/land thuds, wall bump feedback, and lore inspection chimes.
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private started = false;
  private birdCooldown = 3.5;

  isMuted(): boolean {
    return this.muted;
  }

  unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : AUDIO_CONFIG.DEFAULT_VOLUME;
      this.masterGain.connect(this.ctx.destination);

      // Generate 2-second reusable pink-ish noise buffer
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.015) * 1.4;
      }

      // Layer 1: Gentle Alpine Wind
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuffer;
      windSrc.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 1.6;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.12;
      windSrc.connect(windFilter).connect(this.windGain).connect(this.masterGain);
      windSrc.start();

      // Layer 2: Proximity-attenuated Waterfall & Silverbrook River Rush
      const waterSrc = this.ctx.createBufferSource();
      waterSrc.buffer = this.noiseBuffer;
      waterSrc.loop = true;
      const waterFilter = this.ctx.createBiquadFilter();
      waterFilter.type = 'lowpass';
      waterFilter.frequency.value = 780;
      this.waterGain = this.ctx.createGain();
      this.waterGain.gain.value = 0.0;
      waterSrc.connect(waterFilter).connect(this.waterGain).connect(this.masterGain);
      waterSrc.start();

      this.started = true;
    } catch {
      // Ignore browser autoplay / audio device restrictions cleanly
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.started && !this.muted) {
      this.unlock();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : AUDIO_CONFIG.DEFAULT_VOLUME,
        this.ctx.currentTime,
        0.08,
      );
    }
    return this.muted;
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    if (!this.started || !this.ctx || this.muted) return;

    const now = this.ctx.currentTime;

    // Subtle wind swell with elevation (stronger up at Highspire Keep)
    const elevFactor = THREE.MathUtils.clamp((playerPos.y - 3) / 22, 0, 1);
    const windLevel = 0.09 + elevFactor * 0.14 + Math.sin(elapsed * 0.42) * 0.035;
    this.windGain?.gain.setTargetAtTime(windLevel, now, 0.2);

    // Water rush scales with proximity to Highspire Falls or Silverbrook River
    const distFalls = Math.hypot(
      playerPos.x - AUDIO_CONFIG.WATERFALL_POS.x,
      playerPos.z - AUDIO_CONFIG.WATERFALL_POS.z,
    );
    const fallsVol = Math.max(0, 1 - distFalls / AUDIO_CONFIG.WATERFALL_RANGE);
    const distRiver = playerPos.z > -4 ? getRiverDistance(playerPos.x, playerPos.z) : 99;
    const riverVol = Math.max(0, 1 - distRiver / 26) * 0.55;
    const waterLevel = Math.max(fallsVol * fallsVol * 0.36, riverVol * 0.25);
    this.waterGain?.gain.setTargetAtTime(waterLevel, now, 0.2);

    // Periodic woodland birdsong in Whisperwood & sunny meadows
    this.birdCooldown -= dt;
    if (this.birdCooldown <= 0) {
      const distForest = Math.hypot(
        playerPos.x - AUDIO_CONFIG.FOREST_CENTER.x,
        playerPos.z - AUDIO_CONFIG.FOREST_CENTER.z,
      );
      const inWoodland = distForest < AUDIO_CONFIG.FOREST_RADIUS + 20;
      this.birdCooldown = inWoodland ? 2.8 + Math.random() * 4.0 : 6.5 + Math.random() * 6.0;
      if (inWoodland || playerPos.y < 14) {
        this.playBirdChirp(inWoodland ? 0.055 : 0.025);
      }
    }
  }

  playFootstep(surface: SurfaceType, running: boolean): void {
    if (!this.started || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    let freq = 620;
    let duration = 0.08;
    let amp = running ? 0.16 : 0.11;

    if (surface === 'stone' || surface === 'cobble') {
      filter.type = 'highpass';
      freq = 1150 + Math.random() * 350;
      duration = 0.06;
      amp *= 1.15;
    } else if (surface === 'water') {
      filter.type = 'bandpass';
      freq = 900 + Math.random() * 400;
      duration = 0.14;
      amp *= 1.3;
    } else if (surface === 'dirt') {
      filter.type = 'bandpass';
      freq = 480 + Math.random() * 180;
      duration = 0.09;
    } else {
      // Grass soft brush
      filter.type = 'bandpass';
      freq = 720 + Math.random() * 240;
      duration = 0.095;
      amp *= 0.85;
    }

    filter.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(now, Math.random() * 1.4, duration + 0.02);

    if (surface !== 'water') {
      // Soft heel thump under the brush/scrape so steps read as weight, not just hiss.
      const osc = this.ctx.createOscillator();
      const thump = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(running ? 95 : 80, now);
      osc.frequency.exponentialRampToValueAtTime(45, now + 0.06);
      thump.gain.setValueAtTime(amp * 0.5, now);
      thump.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(thump).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.08);
    }
  }

  playJump(): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.11);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playLanding(surface: SurfaceType, impactSpeed: number): void {
    this.playFootstep(surface, true);
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    const amp = Math.min(0.18, impactSpeed * 0.016);
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playBump(): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(84, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Short synthesized combat cues; one entry per gameplay event, layered tone + low thump + noise. */
  playCombatSfx(kind: 'hit' | 'block' | 'hurt' | 'dodge' | 'death'): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    // thump: low body weight; ring: metallic partial (block clang).
    const cues = {
      hit: { type: 'square', from: 220, to: 70, amp: 0.08, dur: 0.12, noise: 0.09, thump: 0.16, ring: 0 },
      block: { type: 'triangle', from: 1400, to: 900, amp: 0.06, dur: 0.22, noise: 0.06, thump: 0.06, ring: 2350 },
      hurt: { type: 'sawtooth', from: 160, to: 60, amp: 0.08, dur: 0.16, noise: 0.06, thump: 0.13, ring: 0 },
      dodge: { type: 'sine', from: 500, to: 180, amp: 0.0, dur: 0.2, noise: 0.07, thump: 0, ring: 0 },
      death: { type: 'triangle', from: 180, to: 40, amp: 0.11, dur: 0.75, noise: 0.05, thump: 0.2, ring: 0 },
    } as const;
    const cue = cues[kind];
    const now = this.ctx.currentTime;
    const pitch = 0.94 + Math.random() * 0.12; // avoid machine-gun repetition on rapid hits
    const tone = (type: OscillatorType, from: number, to: number, amp: number, dur: number) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(to * pitch, now + dur);
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    };
    if (cue.amp > 0) tone(cue.type, cue.from, cue.to, cue.amp, cue.dur);
    if (cue.thump > 0) tone('sine', 110, 38, cue.thump, Math.min(0.32, cue.dur + 0.08));
    if (cue.ring > 0) {
      tone('sine', cue.ring, cue.ring * 0.97, 0.035, 0.38);
      tone('sine', cue.ring * 1.51, cue.ring * 1.49, 0.02, 0.3);
    }
    if (this.noiseBuffer) {
      // Filtered noise burst: impact crunch, or the whoosh of a dodge.
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = kind === 'dodge' ? 'bandpass' : kind === 'death' ? 'lowpass' : 'highpass';
      filter.frequency.value = kind === 'dodge' ? 900 : kind === 'death' ? 700 : 1800;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(cue.noise, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + cue.dur);
      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(now, Math.random() * 0.5);
      src.stop(now + cue.dur + 0.01);
    }
  }

  playInspectChime(): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    for (let i = 0; i < notes.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], now + i * 0.055);
      gain.gain.setValueAtTime(0.001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.065, now + i * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.42);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.45);
    }
  }

  private playBirdChirp(volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const baseFreq = 2200 + Math.random() * 1400;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.28, t + 0.06);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.94, t + 0.11);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.13);
    }
  }

  dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.started = false;
  }
}
