(() => {
  'use strict';

  const rate = 32000;
  const radians = (2 * Math.PI) / rate;
  const random = (min, max) => min + Math.random() * (max - min);
  const unit = (x) => Math.max(0, Math.min(1, x));
  const materials = {
    cream: { shell: 1350, body: 190, friction: 940 },
    juice: { shell: 2350, body: 230, friction: 2150 },
    starch: { shell: 830, body: 155, friction: 650 },
    clay: { shell: 1080, body: 140, friction: 1150 },
    jelly: { shell: 1790, body: 275, friction: 530 }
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

  // Render one contact into a small mono buffer. Time and duration are in seconds.
  class Contact {
    constructor(samples, kind, variant) {
      this.samples = samples;
      this.kind = kind;
      this.material = materials[kind];
      this.variant = variant;
    }

    // Short noise-driven resonances. Wide bands make scuffs, narrow ones
    // reproduce the ringing edge of a brittle shard or a taut film.
    grain(time, length, frequency, level, attack = 0, resonance = 1) {
      const damping = Math.exp((-Math.PI * frequency) / (rate * resonance));
      const a = damping * Math.cos(frequency * radians);
      const b = damping * Math.sin(frequency * radians);
      const decay = Math.exp(-5 / (length * rate));
      let gain = level * Math.sqrt(2 * (1 - damping * damping));
      let real = 0;
      let imag = 0;
      const start = Math.floor(time * rate);
      const stop = Math.min(this.samples.length, start + length * rate);
      const rise = attack * rate;
      for (let i = start; i < stop; i++) {
        const next = a * real - b * imag + gain * (2 * Math.random() - 1);
        imag = a * imag + b * real;
        real = next;
        this.samples[i] += i < start + rise ? imag * ((i - start) / rise) : imag;
        gain *= decay;
      }
    }

    // Air cavities chirp upwards as they shrink. A relaxing membrane
    // descends instead, with a small pitch rebound for elastic materials.
    pulse(time, length, from, to, level, rebound = 0) {
      const decay = Math.exp(-4.5 / (length * rate));
      let phase = 0;
      let envelope = 1;
      const start = Math.floor(time * rate);
      const stop = Math.min(this.samples.length, start + length * rate);
      for (let i = start; i < stop; i++) {
        const bend = rebound ? rebound * Math.sin((i - start) * radians * 18) : 0;
        phase += radians * (to + (from - to + bend) * envelope);
        this.samples[i] += level * envelope * Math.sin(phase);
        envelope *= decay;
      }
    }

    folds(time, span, count, level) {
      // Creases in a plastic bag buckle in small groups, leaving quiet gaps.
      for (let i = 0; i < count; i++) {
        const at = time + Math.random() * span;
        const gain = level * random(0.25, 1);
        const pitch = random(2200, 7400);
        this.grain(at, random(0.003, 0.014), pitch, gain);
        this.grain(at + random(0.001, 0.005), 0.007, pitch * 0.49, gain * 0.64);
      }
    }

    // Individual slip events get closer as tension increases, producing a
    // creak. Reverse their spacing and they make the sticky peel on release.
    grip(time, span, pitch, level, reverse = false) {
      const slips = Math.round(random(68, 185) * span);
      for (let i = 0; i < slips; i++) {
        const u = (i + random(0, 0.55)) / slips;
        const offset = reverse ? u ** 1.55 : 1 - (1 - u) ** 1.55;
        const frequency = pitch * random(0.8, 1.2) * (reverse ? 1.5 - u : 0.62 + u);
        const gain = level * random(0.5, 1) * Math.sin(Math.PI * u);
        this.grain(time + span * offset, 0.017, frequency, gain, 0, 4.5);
      }
    }

    pop(time, pitch, level) {
      this.grain(time, 0.014, pitch * 2.6, level * 0.72);
      this.pulse(time, random(7, 15) / pitch, pitch, pitch * random(1.35, 2.65), level);
    }

    // Each material has a different mechanism for dispensing or releasing
    // energy. A short rub uses the same mechanism over a smaller distance.
    filling(time, span, level, speed) {
      const variant = this.variant;
      const pitch = this.material.body * [0.73, 1.19, 0.91, 1.46][variant] * random(0.87, 1.15);
      const length = span * [0.58, 0.89, 1, 0.68][variant];
      const end = time + length;
      switch (this.kind) {
        case 'juice': {
          // A short jet followed by a scattering of smaller, brighter drops.
          this.grain(time, length, random(1200, 3100), level * 0.58, 0.008);
          const drops = length * random(48, 108);
          for (let i = 0; i < drops; i++) {
            const u = Math.random() ** 1.6;
            this.pop(time + length * u, pitch * random(1.8, 6.8), level * random(0.25, 0.82) * (1 - u * 0.5));
          }
          if (variant !== 0) {
            const drip = random(530, 1030);
            this.grain(end, 0.014, drip * 2, level * 0.42);
            this.pulse(end, 0.037, drip, drip * 1.34, level * 0.76);
          }
          break;
        }
        case 'jelly': {
          // A single elastic mass, with a damped second contact on rebound.
          this.pulse(time, length, pitch * 1.26, pitch * 0.44, level * 0.86, pitch * 0.46);
          this.grain(time, length, pitch * 2.7, level * 0.82, 0.004, 2);
          if (variant !== 0) {
            const bounce = time + length * random(0.33, 0.65);
            this.pulse(bounce, length * 0.65, pitch * 0.6, pitch * 1.4, level * 0.57, pitch * 0.25);
            this.grain(bounce, 0.042, pitch * 4, level * 0.5);
          }
          break;
        }
        case 'starch': {
          // A fast shear stiffens the yolk into a short knock. Under slow
          // pressure, thick pockets of liquid squeeze through one by one.
          if (speed > 0.58) {
            this.grain(time, 0.064, 430, level * 1.05);
            this.pulse(time, 0.063, pitch * 2.1, pitch * 0.6, level * 0.88);
            this.grip(time, length * 0.7, 580, level * 0.52);
          } else {
            this.grain(time, length * 1.2, 370, level, 0.014, 1.7);
            for (let i = 0; i < length * 24; i++) {
              this.pop(time + Math.random() * length, pitch * random(1, 2.6), level * random(0.46, 1.1));
            }
          }
          break;
        }
        case 'clay': {
          // Clay pulls into dry, grainy strands that tear off in clumps.
          this.grip(time, length, pitch * 4.5, level * 0.93, true);
          this.grain(time, length, pitch * 2, level * 1.1, 0.004);
          for (let i = 0; i < length * random(20, 67); i++) {
            const at = time + length * Math.random();
            this.grain(at, random(0.014, 0.044), random(440, 1400), level * random(0.34, 0.8));
            this.folds(at, 0.013, 3, level * 0.37);
          }
          break;
        }
        case 'cream': {
          // Air whipped into the cream escapes in intermittent soft gulps.
          this.grain(time, length, random(780, 1360), level * 0.85, 0.009);
          const groups = 1 + Math.floor(length * random(8, 19));
          for (let i = 0; i < groups; i++) {
            const at = time + ((i + Math.random() * 0.55) * length) / groups;
            this.pop(at, pitch * random(1.2, 2.5), level * random(0.59, 0.96));
            for (let j = 0; j < 4; j++) {
              this.pop(at + Math.random() * 0.021, pitch * random(2.5, 6.9), level * random(0.16, 0.4));
            }
          }
          break;
        }
      }
    }
  }

  function play(name, x, kind, volume, interval, duration, render) {
    if (!enabled || !context || volume <= 0) return;
    // Some touch browsers grant audio on the first pointerup. Don't queue a
    // whole gesture at time zero while waiting for that activation.
    if (context.state === 'suspended' && navigator.userActivation?.hasBeenActive === false) return;
    const now = context.currentTime;
    const previous = last[name];
    const elapsed = now - (previous?.time ?? -1);
    if (elapsed < interval) return;

    // Leave two other gestures between repeats of the same sound.
    const choices = [0, 1, 2, 3].filter((i) => i !== previous?.variant && i !== previous?.prior);
    const variant = choices[Math.floor(random(0, choices.length))];
    last[name] = { time: now, variant, prior: previous?.variant };
    const buffer = context.createBuffer(1, Math.ceil(duration * rate), rate);
    const contact = new Contact(buffer.getChannelData(0), kind, variant);
    render(contact, elapsed);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = random(0.91, 1.09);
    const gain = context.createGain();
    gain.gain.value = volume * Math.min(1, 0.62 + 2.8 * elapsed);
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
      play('press', x, kind, random(0.76, 1), 0.012, 0.18, (sound) => {
        const pitch = sound.material.body * random(0.86, 1.36);
        // Finger pad, a pair of sharp folds, sliding contact, or a tacky tap.
        // Vary the entire gesture, including its timing, even on light taps.
        switch (sound.variant) {
          case 0:
            sound.pulse(0, 0.108, pitch * 1.14, pitch * 0.43, 0.24);
            sound.grain(0, 0.112, pitch * 2.5, 0.19, 0.005);
            sound.folds(0.019, 0.047, 6, 0.12);
            break;
          case 1:
            sound.grain(0, 0.031, pitch * 8, 0.245);
            sound.folds(0, 0.028, 8, 0.27);
            sound.folds(random(0.042, 0.081), 0.03, 7, 0.22);
            break;
          case 2:
            sound.grain(0, 0.135, pitch * 4, 0.21, 0.014);
            sound.grip(0.005, random(0.066, 0.135), pitch * 6, 0.25);
            sound.folds(0, 0.065, 12, 0.18);
            break;
          case 3:
            sound.grain(0, 0.045, pitch * 3.7, 0.23);
            sound.pulse(0, 0.049, pitch * 1.77, pitch * 0.59, 0.24);
            sound.folds(0, 0.054, 9, 0.2);
            break;
        }
      });
    },
    strain(x, power, kind) {
      play('strain', x, kind, 0.58 + 0.41 * unit(power), 0.053, 0.24, (sound) => {
        const span = random(0.069, 0.174);
        const pitch = sound.material.shell * random(0.46, 1.25);
        if (sound.variant !== 1) sound.grip(0, span, pitch, 0.22, sound.variant === 2);
        sound.grain(0, span, random(1600, 4100), 0.17, span * 0.24);
        sound.folds(span * random(0, 0.7), span * 0.43, random(4, 16), 0.2);
      });
    },
    crack(x, strength, kind, count = Math.ceil(6 * strength)) {
      const power = unit(strength);
      play('crack', x, kind, 0.64 + power * 0.39, 0.022, 0.24, (sound, elapsed) => {
        const fresh = elapsed > 0.116;
        const pitch = sound.material.shell * random(0.7, 1.38);
        const chips = Math.min(19, count * 2 + (fresh ? 3 : 0));
        const span = random(0.007, 0.036) + chips * 0.006;
        const level = fresh ? 0.55 : 0.39;
        sound.grain(0, 0.016, pitch * 2.2, level);
        sound.grain(0, 0.037, pitch * 0.77, level * 0.78, 0, 2.1);
        if (fresh && sound.variant !== 0) sound.pulse(0, 0.022, pitch * 0.7, pitch * 0.22, 0.24);

        // A single splinter ticks. A larger failure propagates in a wave,
        // double snap, or cascade with a few loose chips landing afterwards.
        for (let i = 0; i < chips; i++) {
          const u = Math.random();
          const offset =
            sound.variant === 1 ? (u < 0.5 ? u * 0.29 : 0.64 + u * 0.36) : u ** (1 + 0.5 * sound.variant);
          const time = 0.004 + span * offset;
          const gain = level * random(0.32, 0.88) * (1 - offset * 0.42);
          sound.grain(time, random(0.008, 0.027), pitch * random(0.73, 1.85), gain, 0, random(1.3, 4.8));
          sound.grain(time, 0.007, random(3700, 8100), gain * 0.88);
        }
        if (chips > 6) sound.folds(span * 0.7, 0.075, chips, 0.18);
      });
    },
    burst(x, strength, kind, count = 1, jam = strength) {
      const power = unit(strength);
      play('burst', x, kind, 0.77 + 0.28 * power, 0.068, 0.44, (sound) => {
        const onset = count ? random(0.009, 0.042) : 0;
        const span = (count ? 0.23 : 0.16) + power * 0.067;
        if (sound.variant === 1) {
          sound.filling(onset, span * 0.38, 0.26, jam);
          sound.filling(onset + span * random(0.43, 0.65), span * 0.54, 0.35, jam);
        } else {
          sound.filling(onset, span, random(0.29, 0.38), jam);
          if (sound.variant === 2) sound.grip(onset, span * 0.76, sound.material.friction, 0.17, true);
        }
      });
    },
    rub(x, speed, kind, wet = false, jam = 0) {
      if (speed < 0.025) return;
      const drag = unit(speed);
      const interval = random(0.078, 0.116) - drag * 0.04;
      play('rub', x, kind, Math.sqrt(drag), interval, 0.21, (sound, elapsed) => {
        const span = random(0.074, 0.128);
        const pitch = wet ? sound.material.friction : 2900;
        sound.grain(0, 0.2, pitch * (0.56 + drag), 0.19, 0.025);
        sound.folds(0, span * 0.62, random(2, 8), wet ? 0.082 : 0.17);
        if (!wet) {
          if (sound.variant !== 0) sound.grip(0, span, random(800, 2200), 0.13);
          return;
        }
        // Rigid fillings catch occasionally during a continuous slide.
        sound.grain(0.023, 0.177, pitch * random(0.52, 1.45), 0.147, 0.019);
        const rigid = kind === 'jelly' || jam > 0.58;
        if (!rigid || elapsed > 0.13 || sound.variant === 1) {
          sound.filling(random(0, 0.021), span, random(0.105, 0.17), jam);
        } else {
          sound.grip(random(0, 0.045), span, pitch * 1.75, 0.099);
        }
      });
    },
    release(x, kind, pressure = 0.55, wet = true) {
      // Touch gestures may only grant audio activation on pointerup.
      if (context && context.state !== 'running') unlock();
      const power = unit(pressure);
      play('release', x, kind, 0.54 + 0.52 * power, 0.018, 0.33, (sound) => {
        const span = random(0.064, 0.144) + power * 0.071;
        const pitch = sound.material.body * random(0.78, 1.42);
        if (wet) {
          sound.filling(0, span, random(0.15, 0.23), 0);
          sound.folds(random(0, 0.032), span, random(3, 17), 0.16);
        } else if (sound.variant === 0) {
          sound.grain(0, 0.083, pitch * 4, 0.22, 0.007);
          sound.folds(0.031, span, 5, 0.16);
        } else if (sound.variant === 1) {
          sound.folds(0, span, random(16, 24), 0.24);
        } else if (sound.variant === 2) {
          sound.grip(0, span, pitch * 5, 0.23, true);
          sound.folds(0, span * 0.4, 6, 0.18);
        } else {
          sound.pop(0, pitch * 1.23, 0.24);
          sound.folds(0.01, span * 0.5, 9, 0.17);
        }
      });
    },
    swap() {
      play('swap', 0, 'cream', 1, 0.08, 0.34, (sound) => {
        const landing = random(0.081, 0.166);
        sound.grain(0, 0.27, random(1100, 2400), 0.28, 0.04);
        sound.folds(0, landing, 45, 0.21);
        sound.folds(landing, 0.142, 26, 0.19);
        sound.grain(landing, 0.15, 480, 0.17, 0.007);
        sound.pulse(landing, 0.093, random(158, 251), 83, 0.21);
      });
    }
  };
})();
