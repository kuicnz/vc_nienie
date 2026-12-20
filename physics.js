// World units are relative to the center of the pouch. All materials advance
// at 60 fixed steps per second, independently of the display refresh rate.
const Squishy = (() => {
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const distance2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const node = (x, y) => ({ u: x, v: y, x, y, light: 0 });

  // Clip a cell to the half-plane on this side of a neighboring seed.
  function cut(poly, seed, other) {
    const nx = other.x - seed.x,
      ny = other.y - seed.y;
    const mid = (nx * (seed.x + other.x)) / 2 + (ny * (seed.y + other.y)) / 2;
    const out = [];
    let a = poly[poly.length - 1],
      da = nx * a.x + ny * a.y - mid;
    for (const b of poly) {
      const db = nx * b.x + ny * b.y - mid;
      if ((da > 0) !== (db > 0)) {
        const t = da / (da - db);
        out.push(node(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t));
      }
      if (db <= 0) out.push(b);
      a = b;
      da = db;
    }
    return out;
  }

  function fracturePattern(shape, size) {
    const seeds = [],
      shared = new Map(),
      cells = [];
    const jitter = () => size * (Math.random() - 0.5) * 0.94;
    const bound = Math.ceil(222 / size);
    for (let i = -bound; i <= bound; i++) {
      for (let j = -bound; j <= bound; j++) seeds.push(node(i * size + jitter(), j * size + jitter()));
    }
    // Share edge vertices until the material actually cracks.
    for (const seed of seeds) {
      if (shape(seed.x, seed.y) < -size * 2.5) continue;
      let polygon = [node(-200, -200), node(200, -200), node(200, 200), node(-200, 200)];
      for (const other of seeds) {
        if (other !== seed && distance2(seed, other) < size * size * 12) polygon = cut(polygon, seed, other);
        if (!polygon.length) break;
      }
      if (!polygon.length) continue;
      const vertices = polygon.map((p) => {
        const key = Math.round(p.x * 1000) + ',' + Math.round(p.y * 1000);
        if (!shared.has(key)) shared.set(key, p);
        return shared.get(key);
      });
      const cx = vertices.reduce((sum, v) => sum + v.x, 0) / vertices.length;
      const cy = vertices.reduce((sum, v) => sum + v.y, 0) / vertices.length;
      cells.push({
        ...node(cx, cy),
        vertices,
        threshold: Math.random() * 0.32 + 0.87,
        gap: 0,
        visible: shape(cx, cy) > -6,
        age: 0,
        angle: 0,
        scale: 1,
        thickness: 1,
        opacity: 1
      });
    }
    return { cells, nodes: [...shared.values(), ...cells] };
  }

  function particleCloud(shape, cells) {
    const particles = [];
    const spacing = 13.6;
    for (let j = -15; j <= 15; j++) {
      const y = j * spacing * 0.866;
      for (let i = -14; i <= 14; i++) {
        const x = (i + Math.abs(j % 2) * 0.5) * spacing;
        if (shape(x, y) < 8) continue;
        const p = node(x, y);
        let closest = Infinity;
        for (const cell of cells) {
          const d = distance2(cell, p);
          if (d < closest) {
            closest = d;
            p.cell = cell;
          }
        }
        const dx = x - p.cell.x,
          dy = y - p.cell.y;
        if (!p.cell.particle || closest < distance2(p.cell.particle, p.cell)) p.cell.particle = p;
        particles.push(
          Object.assign(p, {
            dx,
            dy,
            vx: 0,
            vy: 0,
            free: false,
            variation:
              Math.sin(x * 0.059 + y * 0.032 + Math.sin(y * 0.061) * 1.6) * 0.38 + Math.random() * 0.2 + 0.4,
            bubble: Math.random(),
            decor: Math.random()
          })
        );
      }
    }
    return particles;
  }

  class Model {
    constructor(index, feedback) {
      this.spec = Toys.catalog[index];
      const shape = Toys.shape(index);
      const pattern = fracturePattern(shape, this.spec.size);
      this.cells = pattern.cells;
      this.nodes = pattern.nodes;
      this.particles = particleCloud(shape, this.cells);
      this.feedback = feedback;
      this.touches = new Map();
      this.drops = [];
      this.crumbs = [];
      this.broken = 0;
      this.grid = new Int16Array(20 * 20);
      this.next = new Int16Array(this.particles.length);
    }

    press(id, x, y, force) {
      this.touches.set(id, {
        id,
        x,
        y,
        tx: x,
        ty: y,
        force,
        age: 0,
        power: 0,
        dx: 0,
        dy: 0,
        dragX: 0,
        dragY: 0,
        up: false
      });
    }

    updateTouch(t) {
      const moving = !t.up || t.age < 4;
      t.age++;
      const dx = t.tx - t.x,
        dy = t.ty - t.y;
      const rate = Math.min(0.82, 36 / Math.max(1, Math.hypot(dx, dy)));
      t.dx = dx * rate;
      t.dy = dy * rate;
      t.x += t.dx;
      t.y += t.dy;
      t.speed = Math.hypot(t.dx, t.dy);
      t.dragX = clamp(t.dragX * 0.84 + t.dx * 0.72, -53, 53);
      t.dragY = clamp(t.dragY * 0.84 + t.dy * 0.72, -53, 53);
      const target = moving ? 0.86 + 0.26 * t.force : 0;
      t.power += (target - t.power) * (moving ? 0.126 : 0.22);
      if (!moving && t.power < 0.012) this.touches.delete(t.id);
    }

    deform() {
      for (const p of this.nodes) {
        let x = p.u,
          y = p.v,
          light = 0;
        for (const t of this.touches.values()) {
          const dx = p.u - t.x,
            dy = p.v - t.y;
          const r2 = dx * dx + dy * dy;
          const weight = Math.exp(-r2 / 14400) * t.power;
          const push = weight * (0.16 + 0.42 * Math.exp(-r2 / 2600));
          x += dx * push + weight * t.dragX;
          y += dy * push + weight * t.dragY;
          light += weight * (Math.min(1, (dx + dy) / 52) * 0.25 - 0.15 * Math.exp(-r2 / 1300));
        }
        p.x = clamp(x, -200, 200);
        p.y = clamp(y, -202, 202);
        p.light = light;
      }
    }

    split(cell, t, dx, dy, distance) {
      const speed = (3 + Math.random() * 5) / Math.max(5, distance);
      cell.age = 1;
      cell.vx = dx * speed + t.dx * 0.3;
      cell.vy = dy * speed + t.dy * 0.3;
      cell.spin = (Math.random() - 0.5) * 0.52;
      cell.remnant = 0.38 + Math.random() * 0.47;
      cell.roll = Math.random() * 3;
      cell.px = cell.x;
      cell.py = cell.y;
      this.broken++;
      if (cell.visible) {
        for (let i = 0; i < 2; i++) {
          this.crumbs.push({
            x: cell.x,
            y: cell.y,
            vx: cell.vx + (Math.random() - 0.5) * 11,
            vy: cell.vy + (Math.random() - 0.5) * 11,
            angle: Math.random() * 6,
            size: Math.random() * 4 + 1,
            age: 0,
            life: 32 + Math.random() * 62
          });
        }
      }
    }

    crack(t) {
      if (t.up && t.age > 5) return;
      let count = 0;
      const force = t.power + Math.min(0.22, t.speed / 70);
      const radius = (force * 78 + Math.min(50, t.age * 0.37)) / this.spec.resistance;
      for (const c of this.cells) {
        if (c.age) continue;
        const dx = c.x - t.x,
          dy = c.y - t.y;
        const distance = Math.hypot(dx, dy);
        const stress = radius - c.threshold * distance;
        if (stress < -27) continue;
        c.gap = Math.max(c.gap, clamp((27 + stress) / 27, 0, 1));
        if (stress > 0 && t.age >= 3) {
          this.split(c, t, dx, dy, distance);
          if (c.visible) count++;
        }
      }
      if (!count) {
        // A second squeeze on exposed filling expels small air bubbles.
        if (t.age === 4 && !t.burst && this.particles.some((p) => p.free && distance2(p, t) < 36 * 36)) {
          this.feedback(t, 0, true);
          this.splash(t, true);
          t.burst = t.age;
        }
        return;
      }
      const burst = !t.burst || (t.age - t.burst > 11 && t.speed > 4);
      this.feedback(t, count, burst);
      if (burst) {
        this.splash(t);
        t.burst = t.age;
      }
    }

    splash(t, wet = false) {
      const { viscosity } = this.spec;
      const offset = Math.random() * Math.PI;
      const number = wet || t.burst ? 6 : 15;
      for (let i = 0; i < number; i++) {
        const a = offset + i * 2.4;
        const vx = Math.cos(a),
          vy = Math.sin(a);
        const v = (5 + Math.random() * 14) * (1.25 - viscosity * 0.64) * (wet ? 0.58 : 1);
        this.drops.push({
          x: t.x + vx * 6,
          y: t.y + vy * 6,
          vx: vx * v + t.dx * 0.24,
          vy: vy * v + t.dy * 0.24,
          age: 0,
          size: 3 + Math.random() ** 2 * (wet ? 5 : 10),
          life: 25 + Math.random() * 60
        });
      }
    }

    // Particles start pinned to their shell cell. On fracture, convert the
    // accumulated squeeze to outward velocity and let neighbors carry it.
    flow() {
      const { particles, grid, next, spec } = this;
      const { elasticity, viscosity } = spec;
      grid.fill(-1);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.cell.age) {
          p.x = clamp(p.cell.x + p.dx, -191, 191);
          p.y = clamp(p.cell.y + p.dy, -194, 194);
        } else {
          if (!p.free) {
            p.free = true;
            p.vx = p.cell.vx * 1.48;
            p.vy = p.cell.vy * 1.48;
          }
          p.oldX = p.x;
          p.oldY = p.y;
          p.vx *= 0.95 - viscosity * 0.22;
          p.vy *= 0.95 - viscosity * 0.22;
          const elastic = 0.00048 + viscosity * 0.0016 + elasticity ** 2 * 0.038;
          p.vx += (p.u - p.x) * elastic - p.x * 0.00062;
          p.vy += (p.v - p.y) * elastic - p.y * 0.00062 + 0.038 * (1 - viscosity);
          for (const t of this.touches.values()) {
            const dx = p.x - t.x,
              dy = p.y - t.y;
            const r2 = dx * dx + dy * dy;
            const grip = Math.exp(-r2 / 5600) * t.power;
            const push = Math.exp(-r2 / 1370) * t.power * 0.115;
            p.vx += dx * push + (t.dx - p.vx) * grip * (0.42 + viscosity * 0.5);
            p.vy += dy * push + (t.dy - p.vy) * grip * (0.42 + viscosity * 0.5);
          }
          p.x = clamp(p.x + p.vx, -191, 191);
          p.y = clamp(p.y + p.vy, -194, 194);
        }
        const index = 20 * Math.floor((p.y + 240) / 24) + Math.floor((p.x + 240) / 24);
        p.bin = index;
        next[i] = grid[index];
        grid[index] = i;
      }

      // A short range repulsion keeps the filling thick under pressure.
      // Cohesion and velocity damping control how long a strand can stretch.
      const diameter = 15.9 + viscosity * 1.6;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.free) continue;
        for (let row = p.bin - 20; row <= p.bin + 20; row += 20) {
          for (let col = row - 1; col <= row + 1; col++) {
            for (let j = grid[col]; j >= 0; j = next[j]) {
              const q = particles[j];
              if (q.free && j <= i) continue;
              const dx = q.x - p.x,
                dy = q.y - p.y;
              const r2 = dx * dx + dy * dy;
              if (r2 >= 576 || r2 < 0.0001) continue;
              const d = Math.sqrt(r2);
              const pressure = d < diameter ? 0.36 : 0.012 + viscosity * 0.029;
              const ratio = ((d - diameter) * pressure) / d;
              p.x += ratio * dx;
              p.y += ratio * dy;
              if (q.free) {
                q.x -= ratio * dx;
                q.y -= ratio * dy;
              }
            }
          }
        }
      }
      for (const p of particles) {
        if (!p.free) continue;
        p.x = clamp(p.x, -191, 191);
        p.y = clamp(p.y, -194, 194);
        p.vx = clamp(p.x - p.oldX, -18, 18);
        p.vy = clamp(p.y - p.oldY, -18, 18);
      }
    }

    drift(p) {
      for (const t of this.touches.values()) {
        const dx = p.x - t.x,
          dy = p.y - t.y;
        const weight = t.power * Math.exp(-(dx * dx + dy * dy) / 4000);
        p.vx += (t.dx - p.vx + dx * 0.21) * weight * 0.52;
        p.vy += (t.dy - p.vy + dy * 0.21) * weight * 0.52;
      }
      if (Math.abs(p.x + p.vx) > 189) p.vx *= -0.46;
      if (Math.abs(p.y + p.vy) > 192) p.vy *= -0.46;
      p.x = clamp(p.x + p.vx, -189, 189);
      p.y = clamp(p.y + p.vy, -192, 192);
      p.vx *= 0.88;
      p.vy *= 0.88;
      p.age++;
    }

    fragments() {
      for (const c of this.cells) {
        if (!c.age) continue;
        c.x = c.px;
        c.y = c.py;
        const p = c.particle;
        if (p) {
          c.vx += (p.x - c.x) * 0.032;
          c.vy += (p.y - c.y) * 0.032;
        }
        for (const t of this.touches.values()) {
          if (distance2(c, t) < 2400 && c.age > 13) {
            c.remnant = Math.max(0.12, c.remnant - 0.008 - t.speed * 0.002);
            c.spin += 0.0025 * (t.dy - t.dx);
          }
        }
        this.drift(c);
        c.px = c.x;
        c.py = c.y;
        c.angle += c.spin;
        c.spin *= 0.91;
        c.gap = 1;
        c.scale += (c.remnant - c.scale) * 0.18;
        c.thickness = 0.68 + 0.32 * Math.cos(c.angle * 2 + c.roll);
        c.light = 0.13 * Math.sin(c.angle * 2 + c.roll);
        c.opacity = Math.min(1, c.scale * 2);
      }
      for (const d of this.drops) this.drift(d);
      for (const p of this.crumbs) {
        this.drift(p);
        p.angle += p.vx * 0.1;
      }
      this.drops = this.drops.filter((p) => p.age < p.life);
      this.crumbs = this.crumbs.filter((p) => p.age < p.life);
    }

    step() {
      for (const t of this.touches.values()) this.updateTouch(t);
      this.deform();
      for (const t of this.touches.values()) this.crack(t);
      if (this.broken) {
        this.flow();
        this.fragments();
      }
    }
  }
  return Model;
})();
