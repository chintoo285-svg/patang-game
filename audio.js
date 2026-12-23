// Zero-asset audio engine: Web Audio API (wind/snap/firki) + Speech callouts

class PatangAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientGain = null;
    this.windFilter = null;
    this.ambientStarted = false;
    this.customAudio = {
      kaipoche: null,
      lapet: null,
      kata: null
    };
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
    if (!this.ambientStarted) {
      this.startAmbientNoise();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(
        muted ? 0 : 0.045,
        this.ctx.currentTime,
        0.08
      );
    }
    if (muted && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  // Soft filtered noise for desi terrace breeze + distant hum
  startAmbientNoise() {
    if (!this.ctx || this.ambientStarted) return;
    this.ambientStarted = true;

    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;

    // Pink-ish noise for natural wind instead of harsh static
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.2;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 420;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.045;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();

    this.windFilter = filter;
    this.ambientGain = gain;
  }

  updateWind(windValue) {
    if (!this.windFilter || !this.ctx || this.muted) return;
    const freq = 320 + Math.min(550, Math.abs(windValue) * 6);
    this.windFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.25);
  }

  playSnap() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playFirkiPull() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  shout(key, fallbackText, rate = 1.08, pitch = 1.15) {
    if (this.muted) return;

    // Optional real MP3 hook if you later drop files in assets/audio/
    const clip = this.customAudio[key];
    if (clip) {
      clip.currentTime = 0;
      clip.play().catch(() => {});
      return;
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(fallbackText);
      utter.rate = rate;
      utter.pitch = pitch;
      utter.volume = 0.9;
      window.speechSynthesis.speak(utter);
    }
  }

  kaiPoChe() {
    this.playSnap();
    this.shout("kaipoche", "Kai po chhe!", 1.15, 1.25);
  }

  lapet() {
    this.playFirkiPull();
    this.shout("lapet", "Lapet! Lapet!", 1.2, 1.1);
  }

  kata() {
    this.playSnap();
    this.shout("kata", "Kata!", 0.95, 0.85);
  }
}

export const patangAudio = new PatangAudio();