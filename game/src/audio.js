// Synthesised sound: no audio files. Impacts are short filtered noise bursts
// with a sine thump, blasts are a low noise sweep, and a win plays a small
// major arpeggio. The context opens on the first user gesture.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.lastImpactAt = 0;
    this.pendingImpact = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    return true;
  }

  /** Called by the physics impact hook; throttled so chaos stays musical. */
  impact(strength) {
    this.pendingImpact = Math.max(this.pendingImpact, strength);
  }

  /** Flush at most one impact sound per animation frame. */
  flush(now) {
    if (!this.ctx || this.pendingImpact <= 0) return;
    if (now - this.lastImpactAt < 55) return;
    this.lastImpactAt = now;
    const strength = Math.min(1, this.pendingImpact / 700);
    this.pendingImpact = 0;
    this.thump(strength);
  }

  thump(strength) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const dur = 0.07 + strength * 0.08;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300 + strength * 900;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.25 * strength + 0.03, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(filter).connect(noiseGain).connect(ctx.destination);
    noise.start(t);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120 + strength * 60, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + dur);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.3 * strength, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  explode() {
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const dur = 0.5;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.6);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, t);
    filter.frequency.exponentialRampToValueAtTime(120, t + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(t);
  }

  pop() {
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.07);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  win() {
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.11;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }
}
