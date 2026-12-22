export type CollisionAudioKind = 'defender' | 'keeper' | 'rail' | 'blocker';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private hapticsEnabled = true;
  private lastHitTime = 0;
  private lastChargeTickStep = -1;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master bus with soft dynamics compression so layered goal/crowd FX never clip
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.92;
      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      // Shared 1.5s white noise buffer reused across snaps, swishes, collisions & cheers
      const sampleCount = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutput(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx || this.muted || !this.masterGain) return null;
    return this.masterGain;
  }

  /** Call inside any first pointer/key gesture to unlock mobile Web Audio cleanly */
  unlock() {
    this.ensureContext();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.92, this.ctx.currentTime, 0.015);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setHapticsEnabled(enabled: boolean) {
    this.hapticsEnabled = enabled;
  }

  isHapticsEnabled(): boolean {
    return this.hapticsEnabled;
  }

  triggerHaptic(pattern: number | number[]) {
    if (!this.hapticsEnabled) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore platforms that reject vibration outside active gestures
    }
  }

  resetChargeTicks() {
    this.lastChargeTickStep = -1;
  }

  /** Subtle rising cardstock tension tick as shot power climbs through 20% bands */
  playChargeTick(powerRatio: number) {
    const step = powerRatio >= 0.96 ? 5 : Math.floor(Math.max(0, Math.min(0.95, powerRatio)) / 0.2);
    if (step <= 0 || step <= this.lastChargeTickStep) return;
    this.lastChargeTickStep = step;

    this.triggerHaptic(step === 5 ? [10, 14, 14] : 6);

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const f = 220 + step * 75;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.03);
    gain.gain.setValueAtTime(0.035 + step * 0.008, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  /** Crisp paper standee placement tap on the tabletop turf */
  playPlaceCard() {
    this.triggerHaptic(10);

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.05);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.062);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      filter.Q.value = 1.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.055, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(out);
      src.start(now, Math.random() * 0.8, 0.03);
    }
  }

  /** Soft UI click for stage selection & controls */
  playUiTick() {
    this.triggerHaptic(7);

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.028);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  /**
   * Layered cardstock flick + whip transient + solid soccer ball strike punch.
   * Power ratio scales pitch, snap brightness, thump weight, and haptic kick.
   */
  playCardSnap(powerRatio: number, hitBall = true) {
    this.resetChargeTicks();
    const p = Math.max(0.15, Math.min(1, powerRatio));

    if (hitBall) {
      if (p >= 0.78) {
        this.triggerHaptic([16, 14, 38]);
      } else if (p >= 0.45) {
        this.triggerHaptic([14, 12, 24]);
      } else {
        this.triggerHaptic(18);
      }
    } else {
      // Lighter dry air-flick haptic on whiff
      this.triggerHaptic(10);
    }

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Folded cardstock whip/snap body
    const snapOsc = this.ctx.createOscillator();
    const snapGain = this.ctx.createGain();
    snapOsc.type = 'triangle';
    snapOsc.frequency.setValueAtTime(320 + p * 230, now);
    snapOsc.frequency.exponentialRampToValueAtTime(78, now + 0.088);
    snapGain.gain.setValueAtTime(0.18 * p + 0.06, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    snapOsc.connect(snapGain);
    snapGain.connect(out);
    snapOsc.start(now);
    snapOsc.stop(now + 0.1);

    // 2. High-frequency cardstock flick crackle noise
    if (this.noiseBuffer) {
      const flickNoise = this.ctx.createBufferSource();
      flickNoise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650 + p * 1200, now);
      bp.frequency.exponentialRampToValueAtTime(780, now + 0.055);
      bp.Q.value = 1.3;
      const fGain = this.ctx.createGain();
      fGain.gain.setValueAtTime(0.14 * p + 0.03, now);
      fGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      flickNoise.connect(bp);
      bp.connect(fGain);
      fGain.connect(out);
      flickNoise.start(now, Math.random() * 0.8, 0.06);
    }

    // 3. Low leather/ball impact punch when the flick connects cleanly with the ball
    if (hitBall) {
      const thump = this.ctx.createOscillator();
      const tGain = this.ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(155 + p * 55, now + 0.012);
      thump.frequency.exponentialRampToValueAtTime(48, now + 0.12);
      tGain.gain.setValueAtTime(0.001, now);
      tGain.gain.linearRampToValueAtTime(0.24 * p + 0.05, now + 0.016);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      thump.connect(tGain);
      tGain.connect(out);
      thump.start(now + 0.01);
      thump.stop(now + 0.14);
    }
  }

  /**
   * Velocity-scaled collision SFX with material-specific cardstock/glove/rail/blocker tones
   * and proportional haptic feedback.
   */
  playObstacleHit(speed: number, kind: CollisionAudioKind = 'defender') {
    const intensity = Math.min(1, Math.max(0.15, speed / 18));
    const ctx = this.ctx;
    if (ctx && ctx.currentTime - this.lastHitTime < 0.038) return;
    if (ctx) this.lastHitTime = ctx.currentTime;

    // Tactile haptic burst tuned per surface material
    if (kind === 'keeper') {
      this.triggerHaptic([
        Math.round(16 + intensity * 14),
        14,
        Math.round(18 + intensity * 20),
      ]);
    } else if (kind === 'defender') {
      this.triggerHaptic(Math.round(14 + intensity * 30));
    } else if (kind === 'blocker') {
      this.triggerHaptic(Math.round(16 + intensity * 18));
    } else {
      this.triggerHaptic(Math.round(10 + intensity * 16));
    }

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (kind === 'keeper') {
      // Soft padded glove pop-thud
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210 + intensity * 90, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.1);
      gain.gain.setValueAtTime(0.24 * intensity + 0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else if (kind === 'defender') {
      // Hollow folded cardstock thwack
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(310 + intensity * 160, now);
      osc.frequency.exponentialRampToValueAtTime(98, now + 0.072);
      gain.gain.setValueAtTime(0.21 * intensity + 0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    } else if (kind === 'blocker') {
      // Firm matte shutter clack
      osc.type = 'square';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620 + intensity * 500;
      osc.frequency.setValueAtTime(240 + intensity * 120, now);
      osc.frequency.exponentialRampToValueAtTime(88, now + 0.065);
      gain.gain.setValueAtTime(0.11 * intensity + 0.02, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.075);
      return;
    } else {
      // Cushioned side rail bonk
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380 + intensity * 120, now);
      osc.frequency.exponentialRampToValueAtTime(145, now + 0.055);
      gain.gain.setValueAtTime(0.16 * intensity + 0.02, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    }

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);

    // Subtle paper crinkle layer on defender/keeper collisions
    if ((kind === 'defender' || kind === 'keeper') && this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = kind === 'defender' ? 1450 + intensity * 850 : 680 + intensity * 420;
      bp.Q.value = kind === 'defender' ? 2.1 : 1.1;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.11 * intensity, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      nSrc.start(now, Math.random() * 0.8, 0.052);
    }
  }

  /** Metallic goalpost & crossbar clang + vibrating buzz haptic */
  playPostClang(speed: number) {
    const intensity = Math.min(1, Math.max(0.2, speed / 15));
    this.triggerHaptic([
      Math.round(18 + intensity * 14),
      20,
      Math.round(14 + intensity * 14),
    ]);

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    [790, 1190, 1740].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = idx === 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.3);
      const amp = idx === 0 ? 0.14 : idx === 1 ? 0.08 : 0.04;
      gain.gain.setValueAtTime(amp * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (idx === 2 ? 0.2 : 0.32));
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.34);
    });
  }

  /** Crisp nylon net swish sound layer (plays immediately as ball hits the net) */
  playGoalSwish() {
    this.triggerHaptic([28, 30, 56]);

    const out = this.getOutput();
    if (!out || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // 1. Primary net mesh catch swish (sweeping resonant bandpass noise)
    const swish = this.ctx.createBufferSource();
    swish.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(580, now + 0.24);
    bp.Q.value = 1.65;
    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.28, now + 0.025);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    swish.connect(bp);
    bp.connect(sGain);
    sGain.connect(out);
    swish.start(now, Math.random() * 0.5, 0.36);

    // 2. Secondary cord flutter / net rattle tail
    const rattle = this.ctx.createBufferSource();
    rattle.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1600, now + 0.08);
    const rGain = this.ctx.createGain();
    rGain.gain.setValueAtTime(0.001, now + 0.06);
    rGain.gain.linearRampToValueAtTime(0.08, now + 0.11);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    rattle.connect(hp);
    hp.connect(rGain);
    rGain.connect(out);
    rattle.start(now + 0.06, Math.random() * 0.5, 0.38);
  }

  /** Goal swish + warm tabletop stadium brass fanfare + crowd cheer + celebration haptics */
  playGoalFanfare() {
    this.playGoalSwish();
    this.triggerHaptic([32, 34, 65, 36, 115]);

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const t = now + 0.07 + idx * 0.06;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.52);
    });

    // Warm stadium crowd roar swell
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(640, now + 0.04);
      filter.frequency.linearRampToValueAtTime(1180, now + 0.4);
      filter.Q.value = 0.78;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now + 0.04);
      nGain.gain.linearRampToValueAtTime(0.11, now + 0.22);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.96);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(out);
      noise.start(now + 0.04, 0, 0.98);
    }
  }

  playWhistle() {
    this.triggerHaptic([14, 18, 22]);

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2680, now);
    lfo.frequency.value = 34;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(out);

    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.25);
    osc.stop(now + 0.25);
  }

  playMissCue() {
    this.triggerHaptic(22);

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(235, now);
    osc.frequency.exponentialRampToValueAtTime(132, now + 0.22);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playGustWhoosh(strength = 0.6) {
    const out = this.getOutput();
    if (!out || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = 0.42;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(640 + strength * 300, now + 0.2);
    filter.frequency.exponentialRampToValueAtTime(240, now + dur);
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    const amp = 0.025 + Math.min(1, Math.max(0.1, strength)) * 0.045;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now, Math.random() * 0.5, dur + 0.04);
  }

  playThunderRumble() {
    this.triggerHaptic([24, 30, 38]);

    const out = this.getOutput();
    if (!out || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = 1.25;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(62, now + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now, 0, dur + 0.05);
  }

  playTeammatePass() {
    this.triggerHaptic([12, 16, 18]);

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    [440, 587.33].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const t = now + idx * 0.045;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  playTargetHit() {
    this.triggerHaptic([14, 16, 28]);

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const t = now + idx * 0.04;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playCupFanfare() {
    this.triggerHaptic([38, 32, 38, 32, 85, 40, 130]);

    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const t = now + idx * 0.075;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }
}
