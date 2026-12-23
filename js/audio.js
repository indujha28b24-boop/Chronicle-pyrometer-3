class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.musicOscs = [];
    this.muted = false;
    this.volume = 0.65;
    this.started = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.started) {
      this.started = true;
      this.startAmbientMusic();
    }
  }

  startAmbientMusic() {
    if (!this.ctx || !this.masterGain || this.musicOscs.length) return;
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.035;
    this.musicGain.connect(this.masterGain);

    // Warm medieval open-fifth ambient drone (D3, A3, D4)
    const freqs = [146.83, 220.0, 293.66];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.connect(this.musicGain);
      osc.start();
      this.musicOscs.push(osc);
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    if (this.masterGain && !this.muted) {
      this.masterGain.gain.value = this.volume;
    }
    return this.volume;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
    return this.muted;
  }

  playTone(freqStart, freqEnd, duration, type = 'sine', peak = 0.08, delay = 0) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playRotate() {
    this.playTone(340, 180, 0.065, 'triangle', 0.1);
  }

  playCrucibleLock() {
    this.playTone(523.25, 783.99, 0.24, 'sine', 0.11);
  }

  playMismatch() {
    this.playTone(170, 110, 0.18, 'sawtooth', 0.055);
  }

  playOverheatWarning() {
    this.playTone(620, 440, 0.16, 'triangle', 0.075, 0);
    this.playTone(620, 440, 0.16, 'triangle', 0.075, 0.18);
  }

  playWaterSurge() {
    this.playTone(130, 82, 0.35, 'sine', 0.085);
  }

  playLevelComplete() {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq, 0.44, 'sine', 0.09, i * 0.075);
    });
  }

  playGameOver() {
    const notes = [293.66, 261.63, 220.0, 174.61];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq * 0.96, 0.36, 'triangle', 0.08, i * 0.12);
    });
  }
}

export const sound = new SoundEngine();
