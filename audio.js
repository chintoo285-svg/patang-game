// Pure Web Audio API game sound effects (zero human speech, zero external files)

class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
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
  }

  setMuted(muted) {
    this.muted = muted;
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
    // Bright coin-like rising chime
    this.tone(520, 880, 0.09, "triangle", 0.16, 0);
    this.tone(780, 1240, 0.12, "sine", 0.14, 0.07);
  }

  playDuck() {
    // Quick low whoosh down
    this.tone(320, 120, 0.12, "sine", 0.09, 0);
  }

  playDodgeSafe() {
    // Subtle crisp tick when a throat thread passes safely
    this.tone(440, 620, 0.06, "sine", 0.06, 0);
  }

  playHit() {
    // Arcade buzz/drop when throat touches manja
    this.tone(240, 75, 0.24, "sawtooth", 0.16, 0);
    this.tone(160, 55, 0.28, "square", 0.1, 0.05);
  }

  playWin() {
    // Upbeat victory fanfare for 1 Kodi (20 kites)!
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.18, "triangle", 0.16, times[i]);
    });
  }
}

export const gameAudio = new GameAudio();
