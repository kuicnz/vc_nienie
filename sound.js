(() => {
  'use strict';

  // Generate short mono samples on demand. The envelopes and contact points
  // vary on every stroke, even when the same part of the toy is squeezed.
  const rate = 32000;
  const radians = (2 * Math.PI) / rate;
  const random = (min, max) => min + Math.random() * (max - min);
  const fillings = {
    cream: { pitch: 265, count: 15, spread: 0.18, air: 1050 },
    jelly: { pitch: 355, count: 8, spread: 0.16, air: 820 },
    juice: { pitch: 490, count: 27, spread: 0.14, air: 2400 },
    mochi: { pitch: 190, count: 7, spread: 0.25, air: 680 },
    foam: { pitch: 950, count: 49, spread: 0.21, air: 4300 }
  };

  let context;
  let master;
  let enabled = true;
  const last = {};

  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!enabled || !Audio) return;
    if (!context) {
      try {
        context = new Audio({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 7;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.09;
      master = context.createGain();
      master.gain.value = 0.88;
      const output = context.createGain();
      output.gain.value = 0.85;
      limiter.connect(output);
      output.connect(context.destination);
      master.connect(limiter);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  }

  function setEnabled(value) {
    enabled = value;
    if (enabled) unlock();
    if (master) master.gain.setTargetAtTime(enabled ? 0.88 : 0, context.currentTime, 0.003);
  }

  function play(name, x, kind, volume, interval, duration, render) {
    if (!enabled || !context || volume <= 0) return;
    const now = context.currentTime;
    if (now - (last[name] ?? -1) < interval) return;
    last[name] = now;
    const buffer = context.createBuffer(1, Math.ceil(duration * rate), rate);
    const samples = buffer.getChannelData(0);
    const filling = fillings[kind] || fillings.cream;

    // A broad, damped resonator driven by a short burst of noise. Overlap
    // grains of different sizes for both brittle edges and plastic folds.
    function grain(time, length, frequency, level, attack = 0) {
      const damping = Math.exp((-Math.PI * frequency) / rate);
      const a = damping * Math.cos(frequency * radians);
      const b = damping * Math.sin(frequency * radians);
      const decay = Math.exp(-5 / (length * rate));
      let gain = level * Math.sqrt(2 * (1 - damping * damping));
      let real = 0;
      let imag = 0;
      const start = Math.floor(time * rate);
      const stop = Math.min(samples.length, start + length * rate);
      for (let i = start; i < stop; i++) {
        const next = a * real - b * imag + gain * (2 * Math.random() - 1);
        imag = a * imag + b * real;
        real = next;
        samples[i] += attack ? imag * Math.min(1, (i - start) / (rate * attack)) : imag;
        gain *= decay;
      }
    }

    // A cavity shrinks rapidly as it vents. A falling sweep instead gives
    // a padded impact, felt underneath the high frequencies of a snap.
    function pulse(time, length, from, to, level) {
      const decay = Math.exp(-4.5 / (length * rate));
      let phase = 0;
      let envelope = 1;
      const start = Math.floor(time * rate);
      const stop = Math.min(samples.length, start + length * rate);
      for (let i = start; i < stop; i++) {
        phase += radians * (to + (from - to) * envelope);
        samples[i] += level * envelope * Math.sin(phase);
        envelope *= decay;
      }
    }

    function folds(count, span, level) {
      for (let i = 0; i < count; i++) {
        const progress = Math.random();
        const gain = level * random(0.25, 1) * (1 - progress * 0.6);
        const time = progress * span;
        grain(time, random(0.003, 0.015), random(3500, 8400), gain);
        grain(time, 0.008, random(1300, 3100), gain * 0.62);
      }
    }

    function bubbles(count, span, level) {
      for (let i = 0; i < count; i++) {
        const progress = Math.random();
        const pitch = filling.pitch * random(0.75, 2.65);
        const gain = level * random(0.32, 1) * (1 - progress * 0.65);
        const time = progress * span;
        pulse(time, random(7, 14) / pitch, pitch, pitch * random(1.5, 2.8), gain);
        grain(time, 0.013, 3 * pitch, gain * 0.72);
      }
    }

    render({ grain, pulse, folds, bubbles, filling });
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    if (context.createStereoPanner) {
      const pan = context.createStereoPanner();
      pan.pan.value = x * 0.55;
      gain.connect(pan);
      pan.connect(master);
    } else {
      gain.connect(master);
    }
    source.start();
  }

  window.SquishSound = {
    unlock,
    setEnabled,
    press(x, kind) {
      play('press', x, kind, 1, 0.015, 0.17, ({ grain, pulse, folds }) => {
        grain(0, 0.13, 890, 0.13, 0.008);
        pulse(0, 0.07, random(205, 250), 96, 0.16);
        folds(37, 0.146, 0.27);
      });
    },
    crack(x, strength, kind) {
      play('crack', x, kind, 0.59 + 0.51 * strength, 0.037, 0.2, ({ grain, pulse, folds }) => {
        const pitch = random(650, 1400);
        pulse(0, 0.016, pitch, pitch * 0.42, 0.18);
        grain(0, 0.019, 3900, 0.62);
        grain(0, 0.038, pitch, 0.37);
        folds(19, 0.157, 0.26);
        for (let i = 0; i < 10 + 13 * strength; i++) {
          const progress = Math.random();
          const time = 0.007 + progress ** 1.4 * 0.151;
          const gain = random(0.21, 0.48) * (1 - progress * 0.58);
          grain(time, random(0.009, 0.029), random(970, 3700), gain);
          grain(time, 0.008, random(4100, 7800), gain);
        }
      });
    },
    burst(x, strength, kind) {
      play('burst', x, kind, 0.68 + 0.52 * strength, 0.065, 0.32, ({ grain, pulse, bubbles, filling }) => {
        const pitch = random(125, 190) + filling.pitch * 0.2;
        pulse(0, 0.05, pitch, pitch * 0.43, 0.16);
        pulse(0.015, 0.038, pitch, pitch * 3.8, 0.27);
        grain(0, filling.spread * 1.2, filling.air, 0.17, 0.01);
        bubbles(filling.count, filling.spread, 0.36);
      });
    },
    rub(x, speed, kind) {
      if (speed < 0.025) return;
      play('rub', x, kind, Math.sqrt(speed), 0.047, 0.125, ({ grain, folds, bubbles, filling }) => {
        grain(0, 0.12, filling.air * random(0.43, 0.86), 0.14, 0.013);
        folds(random(4, 11), 0.062, 0.105);
        bubbles(filling.count / 6, 0.057, 0.21);
      });
    },
    release(x, kind) {
      // Touch gestures may only grant audio activation on pointerup.
      if (context && context.state !== 'running') unlock();
      play('release', x, kind, 1, 0.023, 0.19, ({ grain, pulse, folds, bubbles, filling }) => {
        const pitch = random(100, 160) + filling.pitch * 0.24;
        pulse(0, 0.034, pitch, pitch * 2.9, 0.15);
        grain(0, 0.075, filling.air, 0.11, 0.003);
        bubbles(5, 0.097, 0.17);
        folds(24, 0.168, 0.2);
      });
    },
    swap() {
      play('swap', 0, 'cream', 1, 0.08, 0.26, ({ grain, pulse, folds }) => {
        grain(0, 0.2, 1200, 0.22, 0.024);
        folds(67, 0.232, 0.24);
        grain(0.082, 0.15, 480, 0.17, 0.007);
        pulse(0.082, 0.093, 201, 83, 0.21);
      });
    }
  };
})();
