// Pure Web Audio API game sound effects + EV motor hum + street horn & traffic

class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.motorOsc = null;
    this.motorSub = null;
    this.motorGain = null;
    this.motorStarted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.motorStarted) {
      this.startMotor();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.motorGain && this.ctx) {
      this.motorGain.gain.setTargetAtTime(muted ? 0 : 0.032, this.ctx.currentTime, 0.08);
    }
  }

  // Continuous electric scooter whine/hum
  startMotor() {
    if (!this.ctx || this.motorStarted) return;
    this.motorStarted = true;

    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.value = 115;

    sub.type = "sine";
    sub.frequency.value = 57.5;

    filter.type = "lowpass";
    filter.frequency.value = 420;

    gain.gain.value = 0; // Silent in menu; raised during PLAYING

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    sub.start();

    this.motorOsc = osc;
    this.motorSub = sub;
    this.motorGain = gain;
  }

  updateMotor(speed, active, duckAmount = 0) {
    if (!this.ctx || !this.motorOsc || !this.motorGain) return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.motorGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }

    // Pitch scales with scooter speed + slight dip during stunt slide
    const baseFreq = 95 + (speed - 175) * 0.65 - duckAmount * 18;
    this.motorOsc.frequency.setTargetAtTime(Math.max(85, baseFreq), now, 0.08);
    this.motorSub.frequency.setTargetAtTime(Math.max(42, baseFreq * 0.5), now, 0.08);
    this.motorGain.gain.setTargetAtTime(0.032 + duckAmount * 0.012, now, 0.08);
  }

  tone(freqStart, freqEnd, duration, type = "sine", volume = 0.14, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCatch() {
    this.tone(520, 880, 0.09, "triangle", 0.16, 0);
    this.tone(780, 1240, 0.12, "sine", 0.14, 0.07);
  }

  playDuck() {
    // Hydraulic stunt-drop whoosh
    this.tone(360, 95, 0.16, "sawtooth", 0.07, 0);
  }

  playDodgeSafe() {
    this.tone(440, 660, 0.07, "sine", 0.06, 0);
  }

  playHit() {
    this.tone(240, 75, 0.24, "sawtooth", 0.16, 0);
    this.tone(160, 55, 0.28, "square", 0.1, 0.05);
  }

  // Indian street "beep-beep" horn at junctions
  playHorn(double = true) {
    if (this.muted || !this.ctx) return;
    this.tone(430, 425, 0.12, "sawtooth", 0.045, 0);
    if (double) {
      this.tone(430, 425, 0.14, "sawtooth", 0.045, 0.17);
    }
  }

  // Subtle passing traffic rumble
  playTrafficPass() {
    if (this.muted || !this.ctx) return;
    this.tone(120, 70, 0.45, "triangle", 0.05, 0);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.18, "triangle", 0.16, times[i]);
    });
  }
}

export const gameAudio = new GameAudio();
