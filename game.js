(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const bag = $('#bag'),
    toy = $('#toy'),
    guide = $('#instructions');
  const front = $('#front');
  const film = Film.prepare($('#tension'), 1.5);
  const { catalog, oval, sparkle } = Toys;
  const sound = window.SquishSound;
  const textures = [];
  const controls = [];
  let view = Renderer.create(toy);
  let model, selected, frame, previousTime, accumulator, idle;
  let haptics = false,
    lastBuzz = -100,
    slowFrames = 0;
  const stepTime = 1000 / 60;

  function preference(button, key, apply) {
    let enabled = true;
    try {
      enabled = localStorage.getItem(key) !== 'off';
    } catch {}
    button.setAttribute('aria-pressed', enabled);
    if (!enabled) apply(false);
    button.addEventListener('click', () => {
      enabled = !enabled;
      button.setAttribute('aria-pressed', enabled);
      try {
        localStorage.setItem(key, enabled ? 'on' : 'off');
      } catch {}
      apply(enabled);
    });
  }

  if (typeof navigator.vibrate === 'function') {
    haptics = true;
    $('#haptic').hidden = false;
    preference($('#haptic'), 'nienie.vibration', (on) => {
      haptics = on;
      navigator.vibrate(on ? 16 : 0);
    });
  }
  preference($('#sound'), 'nienie.sound', (on) => {
    sound.setEnabled(on);
    if (on) sound.press(0, model.spec.kind);
  });

  function feedback(t, count, burst) {
    const strength = Math.min(1, 0.15 + count * 0.13 + t.speed * 0.02);
    if (count) sound.crack(t.x / 210, strength, model.spec.kind);
    if (burst) sound.burst(t.x / 210, strength, model.spec.kind);
    const now = performance.now();
    if (haptics && now - lastBuzz > 70) {
      navigator.vibrate(burst && count ? [12, 23, 8] : 7);
      lastBuzz = now;
    }
  }

  function drop(x, y, r, angle, stretch, spec) {
    film.save();
    film.translate(x, y);
    film.rotate(angle);
    film.scale(stretch, 1);
    const color = film.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
    color.addColorStop(0, spec.light);
    color.addColorStop(0.63, spec.mid);
    color.addColorStop(1, spec.dark + 'ce');
    oval(film, 0, 0, r, r, 0, color);
    oval(film, -r * 0.34, -r * 0.47, r * 0.25, r * 0.14, -0.6, '#fffe');
    film.restore();
  }

  function inclusions(p, spec) {
    if (!p.free || p.bubble > (spec.kind === 'foam' ? 0.68 : 0.22)) return;
    const x = p.x,
      y = p.y;
    const r = 2 + p.decor * 5;
    film.globalAlpha = Math.min(1, p.cell.age * 0.09);
    if (spec.kind === 'jelly' && p.decor > 0.4) {
      film.save();
      film.translate(x, y);
      film.rotate(p.decor * 7 + p.x * 0.017);
      film.fillStyle = '#8147c793';
      film.beginPath();
      if (film.roundRect) film.roundRect(-r, -r, r * 2, r * 2, 3);
      else film.rect(-r, -r, r * 2, r * 2);
      film.fill();
      oval(film, -r * 0.45, -r * 0.58, r * 0.32, 1, 0, '#ffffffb0');
      film.restore();
    } else if (p.decor > 0.84 && spec.kind === 'cream') {
      sparkle(film, x, y, r, p.bubble > 0.15 ? '#fff7b6' : '#fff');
    } else if (spec.kind === 'foam' || p.decor < 0.45) {
      oval(film, x, y, r, r, 0, '#fff5');
      oval(film, x - r * 0.3, y - r * 0.38, r * 0.4, r * 0.21, -0.58, '#fff');
      film.beginPath();
      film.arc(x, y, r, 0.2, 1.65);
      film.strokeStyle = spec.dark + '99';
      film.lineWidth = 1;
      film.stroke();
    } else {
      drop(x, y, r * 0.9, -0.45, 0.86, spec);
    }
  }

  function tension(t) {
    film.save();
    film.translate(t.x, t.y);
    film.globalAlpha = Math.min(1, t.power);
    const dent = film.createRadialGradient(-8, -10, 0, 0, 0, 68);
    dent.addColorStop(0, '#7d342e63');
    dent.addColorStop(0.48, '#6f2e2b31');
    dent.addColorStop(0.72, '#ffffff40');
    dent.addColorStop(1, '#ffffff00');
    oval(film, 0, 0, 68, 68, 0, dent);
    film.rotate(Math.sin(t.x * 0.014) * 0.35);
    // A dragging finger pulls longer folds behind it.
    const grip = Math.hypot(t.dragX, t.dragY);
    if (grip > 1) {
      film.save();
      film.rotate(Math.atan2(-t.dragY, -t.dragX));
      film.globalAlpha *= Math.min(1, grip * 0.038);
      for (const angle of [-0.62, -0.19, 0.16, 0.83]) {
        film.save();
        film.rotate(angle);
        const length = 60 + grip * 1.65;
        const streak = film.createLinearGradient(26, 0, length, 0);
        streak.addColorStop(0, '#ffffff18');
        streak.addColorStop(0.49, '#ffffffb3');
        streak.addColorStop(1, '#ffffff00');
        film.beginPath();
        film.moveTo(26, 0);
        film.quadraticCurveTo(length * 0.54, 12, length, -2);
        film.lineTo(length * 0.6, 0);
        film.fillStyle = streak;
        film.fill();
        film.restore();
      }
      film.restore();
    }
    for (let i = 0; i < 13; i++) {
      film.rotate(2.41);
      const length = 56 + ((i * 37) % 56) * t.power;
      const start = 22 + ((i * 13) % 17);
      film.fillStyle = i % 3 === 0 ? '#ffffff96' : '#ffffff59';
      film.beginPath();
      film.moveTo(start, 2);
      film.quadraticCurveTo(57, 5, length, 17);
      film.lineTo(length * 0.58, 7);
      film.fill();
    }
    film.rotate(1.2);
    film.strokeStyle = '#fff9';
    film.lineWidth = 3;
    film.beginPath();
    film.arc(0, 0, 35, 0.25, 1.17);
    film.stroke();
    film.restore();
  }

  function draw() {
    view.draw(model);
    film.clearRect(-250, -280, 500, 560);
    film.save();
    film.beginPath();
    if (film.roundRect) film.roundRect(-204, -211, 408, 422, 23);
    else film.rect(-204, -211, 408, 422);
    film.clip();
    if (model.broken) {
      for (const p of model.particles) inclusions(p, model.spec);
      for (const d of model.drops) {
        film.globalAlpha = Math.min(1, (d.life - d.age) / 18);
        const speed = Math.hypot(d.vx, d.vy);
        drop(d.x, d.y, d.size, Math.atan2(d.vy, d.vx), 1 + speed * 0.075, model.spec);
      }
      for (const c of model.crumbs) {
        film.globalAlpha = Math.min(1, (c.life - c.age) / 28);
        film.save();
        film.translate(c.x, c.y);
        film.rotate(c.angle);
        film.beginPath();
        film.moveTo(-c.size, c.size * 0.42);
        film.lineTo(-c.size * 0.55, -c.size * 0.96);
        film.lineTo(c.size * 0.84, -c.size * 0.26);
        film.lineTo(c.size * 0.28, c.size * 0.71);
        film.closePath();
        film.strokeStyle = model.spec.dark + '88';
        film.lineWidth = 1.2;
        film.stroke();
        film.fillStyle = c.size > 3 ? '#fff8e9' : model.spec.light;
        film.fill();
        film.restore();
      }
    }
    film.globalAlpha = 1;
    let pullX = 0,
      pullY = 0,
      load = 0;
    for (const t of model.touches.values()) {
      tension(t);
      load += t.power;
      pullX += t.dragX * t.power;
      pullY += t.dragY * t.power;
    }
    const offset = 0.08 / Math.max(1, load);
    const stretch = Math.min(2, load) * 0.007;
    front.style.transform = load
      ? `translate(${pullX * offset}px,${pullY * offset}px) scale(${1 + stretch},${1 + stretch * 0.4})`
      : '';
    film.restore();
  }

  function tick(now) {
    frame = 0;
    const elapsed = now - previousTime;
    if (elapsed > 28) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames >= 7) {
      view.reduceResolution?.();
      slowFrames = 0;
    }
    accumulator += Math.min(66, Math.max(0, elapsed));
    previousTime = now;
    let changed = false;
    while (accumulator >= stepTime) {
      model.step();
      if (model.touches.size) idle = 0;
      else idle++;
      accumulator -= stepTime;
      changed = true;
    }
    if (changed) {
      draw();
      for (const t of model.touches.values()) {
        if (!t.up) sound.rub(t.x / 210, Math.min(1, t.speed / 15), model.spec.kind);
      }
    }
    if (idle < 132) frame = requestAnimationFrame(tick);
  }

  function press(id, x, y, force = 0.5) {
    if (model.touches.has(id)) release(id);
    model.press(id, x, y, force);
    sound.unlock();
    sound.press(x / 210, model.spec.kind);
    document.body.classList.add('playing');
    if (!frame) {
      previousTime = performance.now();
      accumulator = stepTime;
      idle = 0;
      frame = requestAnimationFrame(tick);
    }
  }

  function release(id) {
    const t = model.touches.get(id);
    if (!t) return;
    // Keep the release animation independent of a fast follow-up tap.
    t.up = true;
    model.touches.delete(id);
    t.id = Symbol();
    model.touches.set(t.id, t);
    sound.release(t.x / 210, model.spec.kind);
  }

  function point(event) {
    const rect = bag.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    const matrix = new DOMMatrixReadOnly(getComputedStyle(bag).transform).inverse();
    const scale = 500 / bag.offsetWidth;
    return {
      x: Math.max(-201, Math.min(201, (x * matrix.a + y * matrix.c) * scale)),
      y: Math.max(-211, Math.min(211, (x * matrix.b + y * matrix.d) * scale))
    };
  }

  toy.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const { x, y } = point(event);
    toy.setPointerCapture(event.pointerId);
    press(event.pointerId, x, y, event.pressure || 0.5);
  });
  toy.addEventListener('pointermove', (event) => {
    const t = model.touches.get(event.pointerId);
    if (!t) return;
    const p = point(event);
    t.tx = p.x;
    t.ty = p.y;
    t.force = event.pressure || 0.5;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    toy.addEventListener(type, (event) => release(event.pointerId));
  }
  toy.addEventListener('contextmenu', (event) => event.preventDefault());
  toy.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) press('keyboard', Math.random() * 160 - 80, Math.random() * 150 - 65);
  });
  toy.addEventListener('keyup', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') release('keyboard');
  });

  function releaseAll() {
    for (const t of model.touches.values()) if (!t.up) release(t.id);
  }
  window.addEventListener('blur', releaseAll);
  toy.addEventListener('blur', () => release('keyboard'));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAll();
  });

  function select(index, first = false) {
    if (!first) {
      sound.unlock();
      sound.swap();
      document.body.classList.add('playing');
    }
    cancelAnimationFrame(frame);
    frame = 0;
    model = new Squishy(index, feedback);
    const spec = model.spec;
    controls.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    toy.setAttribute('aria-label', spec.name + '，按住挤压，拖动揉捏，空格键捏一下');
    $('#flavor').textContent = spec.name + ' · ' + spec.filling;
    if (selected !== index) {
      textures[index] ||= Toys.bake(index, 800);
      Film.draw(spec.tint);
    }
    selected = index;
    view.load(model, textures[index]);
    draw();
    if (!first) for (const animation of bag.getAnimations()) animation.cancel();
    if (!first && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      bag.animate(
        [
          { transform: 'rotate(2deg) scale(.79)', opacity: 0.6 },
          { transform: 'rotate(-8deg) scale(1.035)', opacity: 1, offset: 0.66 },
          { transform: 'rotate(-6deg) scale(1)' }
        ],
        { duration: 360, easing: 'ease-out' }
      );
    }
  }

  toy.addEventListener('webglcontextlost', (event) => event.preventDefault());
  toy.addEventListener('webglcontextrestored', () => {
    view = Renderer.create(toy);
    view.load(model, textures[selected]);
    draw();
  });
  $('#reset').addEventListener('click', () => select(selected));
  $('#help').addEventListener('click', () => {
    releaseAll();
    guide.showModal();
  });
  guide.addEventListener('click', (event) => {
    if (event.target === guide) guide.close();
  });
  Film.logo();
  Film.background();
  window.addEventListener('resize', Film.background);
  for (const [index, spec] of catalog.entries()) {
    const choice = document.createElement('button');
    choice.title = spec.name + ' · ' + spec.filling;
    choice.setAttribute('aria-label', choice.title);
    choice.append(Toys.bake(index, 152));
    choice.addEventListener('click', () => select(index));
    $('#choices').append(choice);
    controls.push(choice);
  }
  select(0, true);
  $('link[rel="icon"]').href = controls[0].firstChild.toDataURL();
})();
