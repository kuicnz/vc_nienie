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
    // Pair each directed edge with the face across it. Only edges bordering
    // missing shell expose the full thickness of the cut.
    for (const p of shared.values()) p.edges = new Map();
    for (const c of cells) {
      let a = c.vertices.at(-1);
      for (const b of c.vertices) {
        a.edges.set(b, c);
        a = b;
      }
    }
    for (const c of cells) {
      let a = c.vertices.at(-1);
      c.neighbors = c.vertices.map((b) => {
        const adjacent = b.edges.get(a);
        a = b;
        return adjacent;
      });
    }
    for (const p of shared.values()) delete p.edges;
    return { cells, nodes: [...shared.values(), ...cells] };
  }

  function particleCloud(shape, cells) {
    const particles = [];
    const spacing = 13.6;
    for (let j = -15; j <= 15; j++) {
      const y = j * spacing * 0.866;
      for (let i = -14; i <= 14; i++) {
        const x = (i + Math.abs(j % 2) * 0.5) * spacing;
        const inset = shape(x, y);
        if (inset < 8) continue;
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
            inset,
            dx,
            dy,
            vx: 0,
            vy: 0,
            free: false,
            z: 0,
            vz: 0,
            restX: x,
            restY: y,
            restZ: 0,
            jam: 0,
            spill: 0,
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
      for (const p of this.nodes) {
        p.height = Toys.elevation(index, p.u, p.v);
        p.nx = 0;
        p.ny = 0;
        p.depth = 0;
      }
      this.particles = particleCloud(shape, this.cells);
      this.bonds = this.spec.solid ? this.makeBonds() : [];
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
        startX: x,
        startY: y,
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
      t.age++;
      const dx = t.tx - t.x,
        dy = t.ty - t.y;
      const rate = Math.min(0.82, 24 / Math.max(1, Math.hypot(dx, dy)));
      t.dx = dx * rate;
      t.dy = dy * rate;
      t.x += t.dx;
      t.y += t.dy;
      t.speed = Math.hypot(t.dx, t.dy);
      // The grip stays stretched while held. Sliding friction limits the travel
      // of the film, even when a captured pointer leaves the pouch.
      const x = t.x - t.startX,
        y = t.y - t.startY;
      const grip = 63 / Math.sqrt(63 * 63 + x * x + y * y);
      t.dragX += ((t.up ? 0 : x * grip) - t.dragX) * 0.5;
      t.dragY += ((t.up ? 0 : y * grip) - t.dragY) * 0.5;

      // A short tap compresses the bag, then releases without loading the
      // shell. A firm stylus can reach the yield point earlier than a mouse.
      const speed = (0.72 + t.force * 0.56) / 29;
      const load = clamp(t.age * speed, 0, 1);
      if (!t.up || t.age <= 2) {
        t.power = 0.16 + 0.84 * load * load * (3 - 2 * load);
      } else {
        t.power *= 0.79;
        if (t.power < 0.01) this.touches.delete(t.id);
      }
      if (this.spec.kind === 'starch') {
        const shear = t.up ? 0 : clamp((t.speed - 1.5) / 6, 0, 1);
        t.jam = Math.max(shear, (t.jam || 0) * 0.89);
      }
      t.wet = this.broken > 0 && this.particles.some((p) => p.free && distance2(t, p) < 32 * 32);
    }

    deform() {
      let pitch = 0,
        yaw = 0;
      for (const t of this.touches.values()) {
        yaw += t.power * (0.0008 * t.x + 0.0018 * t.dragX);
        pitch += t.power * (0.00065 * t.y + 0.0015 * t.dragY);
      }
      yaw = clamp(yaw, -0.19, 0.19);
      pitch = clamp(pitch, -0.16, 0.16);
      for (const p of this.nodes) {
        if (p.age) continue;
        let x = 0,
          y = 0,
          light = 0,
          weight = 0,
          depth = 0,
          nx = 0,
          ny = 0;
        for (const t of this.touches.values()) {
          const dx = p.u - t.x,
            dy = p.v - t.y;
          const r2 = dx * dx + dy * dy;
          if (r2 > 145 * 145) continue;
          const grip = Math.exp(-r2 / 5100) * t.power;
          const press = Math.exp(-r2 / 1850) * t.power;
          // Displace the curved surface down into the core, with a small
          // sideways bulge. Shade opposite slopes on either side of the dent.
          x += dx * press * 0.23 + grip * t.dragX * 0.38;
          y += dy * press * 0.23 + grip * t.dragY * 0.38 + press * 7;
          light += press * ((dx * 0.66 + dy) / 90 - 0.13);
          nx -= dx * press * 0.027;
          ny -= dy * press * 0.027;
          depth += press;
          weight += grip;
        }
        const normalize = 1 / Math.max(1, weight);
        const z = p.height * (1 - 0.38 * depth * normalize);
        p.x = clamp(p.u + x * normalize + z * yaw, -200, 200);
        p.y = clamp(p.v + y * normalize + z * pitch, -201, 201);
        p.nx = yaw + nx * normalize;
        p.ny = pitch + ny * normalize;
        p.light = light * normalize;
        p.depth = depth * normalize;
      }
    }

    split(c, t) {
      const angle = Math.atan2(c.y - t.y, c.x - t.x) + (Math.random() - 0.5) * 0.9;
      const speed = (this.spec.solid ? 0.8 : 1.65) + 1.9 * Math.random();
      c.age = 1;
      c.vx = Math.cos(angle) * speed + t.dx * 0.12;
      c.vy = Math.sin(angle) * speed + t.dy * 0.12;
      c.spin = (Math.random() - 0.5) * 0.31;
      c.remnant = 0.48 + Math.random() * 0.4;
      c.lining = 1;
      c.roll = Math.random() * 3;
      this.broken++;
      for (const neighbor of c.neighbors) {
        if (neighbor && !neighbor.age) {
          neighbor.cracked = true;
          neighbor.gap = Math.max(neighbor.gap, 0.22);
        }
      }
      for (let i = 0; i < 2; i++) {
        this.crumbs.push({
          x: c.x,
          y: c.y,
          vx: c.vx + (Math.random() - 0.5) * 4,
          vy: c.vy + (Math.random() - 0.5) * 4,
          angle: Math.random() * 6,
          size: Math.random() * 3 + 1,
          age: 0,
          life: 32 + Math.random() * 62
        });
      }
    }

    crack(t) {
      if (t.up) return;
      const threshold = 0.74 * this.spec.resistance + (t.jam || 0) * 0.13;
      const loaded = t.power >= threshold;
      // Sample the contact patch once at yield, then only as the finger
      // travels over fresh shell. Time at rest never enlarges the fracture.
      if (t.contact && distance2(t, t.contact) < 7 * 7) return;
      if (loaded) t.contact = { x: t.x, y: t.y };

      let count = 0;
      const radius = 37 + (t.force - 0.5) * 8;
      for (const c of this.cells) {
        if (c.age || !c.visible) continue;
        const dx = c.u - t.x,
          dy = c.v - t.y;
        const r2 = dx * dx + dy * dy;
        if (r2 > 52 * 52) continue;
        const contact = radius - Math.sqrt(r2) * c.threshold;
        if (loaded && contact >= 0) {
          this.split(c, t);
          count++;
        } else if (contact > -11) {
          const flex = clamp((t.power / threshold - 0.68) / 0.32, 0, 1);
          c.gap = Math.max(c.gap, flex * clamp((11 + contact) / 20, 0, 0.68));
        }
      }
      if (!count && !(loaded && t.wet && !t.burst)) return;
      const burst = !t.burst || (count && distance2(t, t.burst) > 55 * 55);
      this.feedback(t, count, burst);
      if (burst) {
        if (!this.spec.solid) this.splash(t, !count);
        t.burst = { x: t.x, y: t.y };
      }
    }

    splash(t, wet) {
      const juice = this.spec.kind === 'juice';
      const intensity = juice ? 1 : this.spec.kind === 'cream' ? 0.43 : 0.52 * (1 - (t.jam || 0));
      if (intensity < 0.15) return;
      const angle = t.speed > 1 ? Math.atan2(t.dy, t.dx) : Math.random() * Math.PI * 2;
      const number = t.burst || wet ? 3 : juice ? 11 : 5;
      for (let i = 0; i < number; i++) {
        // A few jets follow the openings, rather than a uniform radial spray.
        const a = angle + (i % 3) * 2.2 + (Math.random() - 0.5) * 0.74;
        const vx = Math.cos(a),
          vy = Math.sin(a);
        const v = (2 + Math.random() * 8) * intensity * (wet ? 0.5 : 1);
        this.drops.push({
          x: t.x + vx * 8,
          y: t.y + vy * 8,
          vx: vx * v + t.dx * 0.15,
          vy: vy * v + t.dy * 0.15,
          age: 0,
          size: 2 + Math.random() ** 2 * (wet ? 4 : 7),
          life: 22 + Math.random() * 44
        });
      }
    }

    // A triangular rest lattice keeps solid fillings connected. Dough yields
    // by changing the rest lengths and rest shape. Jelly keeps both.
    makeBonds() {
      const bonds = [];
      for (let i = 0; i < this.particles.length; i++) {
        const a = this.particles[i];
        for (let j = i + 1; j < this.particles.length; j++) {
          const b = this.particles[j];
          if (b.y - a.y > 14) break;
          if (distance2(a, b) < 14 * 14) bonds.push({ a, b, rest: 13.6 });
        }
      }
      return bonds;
    }

    solid() {
      const clay = this.spec.kind === 'clay';
      for (const p of this.particles) {
        if (!p.free) continue;
        let x = p.restX,
          y = p.restY,
          dent = p.restZ;
        let grip = 0;
        for (const t of this.touches.values()) {
          const dx = p.u - t.x,
            dy = p.v - t.y;
          const r2 = dx * dx + dy * dy;
          const pressure = Math.exp(-r2 / 1070) * t.power;
          const rim = Math.exp(-r2 / 2950) * t.power;
          const weight = Math.exp(-distance2(p, t) / 2300) * t.power;
          grip = Math.max(grip, weight);
          x += dx * pressure * 0.38 + t.dragX * weight * 0.64;
          y += dy * pressure * 0.38 + t.dragY * weight * 0.64;
          dent = Math.max(dent, 1.57 * pressure - rim * 0.57);
          if (clay && !t.up) {
            // Slow kneading permanently relocates material above its yield
            // strain. There is no creep below that strain or on release.
            const yieldRate = clamp((weight - 0.17) * 0.5, 0, 0.36);
            p.restX = p.u + clamp(p.restX - p.u + yieldRate * (t.dx + dx * (dent - p.restZ) * 0.44), -38, 38);
            p.restY = p.v + clamp(p.restY - p.v + yieldRate * (t.dy + dy * (dent - p.restZ) * 0.44), -38, 38);
            p.restZ += (dent - p.restZ) * yieldRate;
            if (t.speed > 1) p.restZ *= 1 - yieldRate * 0.23;
          }
        }
        const stiffness = clay ? 0.23 : 0.115;
        const damping = clay ? 0.36 : 0.9 - grip * 0.2;
        p.x += p.vx * damping + (x - p.x) * stiffness;
        p.y += p.vy * damping + (y - p.y) * stiffness;
        p.vz = p.vz * damping + (dent - p.z) * stiffness;
        p.z = clamp(p.z + p.vz, -0.55, 1.15);
      }
      for (let pass = 0; pass < 3; pass++) {
        for (const link of this.bonds) {
          const { a, b } = link;
          if (!a.free && !b.free) continue;
          const dx = b.x - a.x,
            dy = b.y - a.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
          if (clay && !pass && Math.abs(d - link.rest) > 2.2) {
            link.rest = clamp(link.rest + 0.16 * (d - link.rest), 9, 19);
          }
          const ratio = ((d - link.rest) / d) * (clay ? 0.18 : 0.26);
          if (a.free) {
            a.x += dx * ratio;
            a.y += dy * ratio;
          }
          if (b.free) {
            b.x -= dx * ratio;
            b.y -= dy * ratio;
          }
        }
      }
    }

    flow() {
      const { particles, grid, next, spec } = this;
      const { elasticity, viscosity } = spec;
      const thickening = spec.kind === 'starch';
      grid.fill(-1);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.free) {
          let shear = 0;
          for (const t of this.touches.values()) {
            shear = Math.max(shear, (t.jam || 0) * Math.exp(-distance2(p, t) / 3750));
          }
          // Fast shear jams the local suspension, then the network relaxes.
          p.jam = Math.max(shear, p.jam * 0.89);
          const damping = (1 - p.jam * 0.91) * (0.96 - viscosity * 0.42);
          p.vx *= damping;
          p.vy *= damping;
          const elastic = 0.00036 + elasticity ** 2 * 0.04;
          p.vx += (p.u - p.x) * elastic - p.x * 0.0005;
          p.vy += (p.v - p.y) * elastic - p.y * 0.0005 + 0.05 * (1 - viscosity);
          let depth = 0;
          for (const t of this.touches.values()) {
            const dx = p.x - t.x,
              dy = p.y - t.y;
            const r2 = dx * dx + dy * dy;
            const grip = Math.exp(-r2 / 2500) * t.power;
            const pressure = Math.exp(-r2 / 920) * t.power;
            const traction = grip * (0.32 + viscosity * 0.39);
            const push = pressure * (0.141 - viscosity * 0.14);
            const mobility = 1 - 0.96 * p.jam;
            p.vx += (dx * push + (t.dx - p.vx) * traction) * mobility;
            p.vy += (dy * push + (t.dy - p.vy) * traction) * mobility;
            depth = Math.max(depth, pressure * mobility);
          }
          p.z += (depth - p.z) * (0.38 - viscosity * 0.34);
          if (spec.spill) {
            // Pressure drives liquid up over the lip. It can slide across
            // intact shell until it settles, without loading any new cells.
            const lift = spec.spill * Math.min(1, depth * 4) * (p.decor < 0.27 ? 0.22 : 1);
            p.spill += (lift - p.spill) * (lift > p.spill ? 0.4 : 0.018);
          }
          p.x = clamp(p.x + p.vx, -191, 191);
          p.y = clamp(p.y + p.vy, -194, 194);
        }
        const index = 20 * Math.floor((p.y + 240) / 24) + Math.floor((p.x + 240) / 24);
        p.bin = index;
        next[i] = grid[index];
        grid[index] = i;
      }
      // Pair separation preserves volume, short range cohesion draws thick
      // cream into strands. Jammed particles resist relative sliding.
      const diameter = 17.3 - viscosity * 1.9;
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
              const resistance = q.free ? 1 : 1 - p.spill * 0.97;
              const pressure = (d < diameter ? 0.34 : 0.002 + viscosity ** 2 * 0.24) * resistance;
              const ratio = ((d - diameter) * pressure) / d;
              const lock = thickening ? 0.22 * Math.min(p.jam, q.jam) : viscosity ** 2 * 0.13;
              const moveX = dx * ratio + (dx - q.oldX + p.oldX) * lock;
              const moveY = dy * ratio + (dy - q.oldY + p.oldY) * lock;
              p.x += moveX;
              p.y += moveY;
              if (q.free) {
                q.x -= moveX;
                q.y -= moveY;
              }
            }
          }
        }
      }
    }

    filling() {
      for (const p of this.particles) {
        p.oldX = p.x;
        p.oldY = p.y;
        if (!p.cell.age) {
          p.x = clamp(p.cell.x + p.dx, -191, 191);
          p.y = clamp(p.cell.y + p.dy, -194, 194);
          p.z = p.cell.depth;
        } else if (!p.free) {
          p.free = true;
          const impulse = this.spec.solid ? 0.08 : (1 - this.spec.viscosity) * (this.spec.spill ? 1.68 : 1);
          p.vx = p.cell.vx * impulse;
          p.vy = p.cell.vy * impulse;
        }
      }
      if (this.spec.solid) this.solid();
      else this.flow();
      for (const p of this.particles) {
        if (!p.free) continue;
        p.x = clamp(p.x, -191, 191);
        p.y = clamp(p.y, -194, 194);
        p.vx = clamp(p.x - p.oldX, -14, 14);
        p.vy = clamp(p.y - p.oldY, -14, 14);
      }
    }

    drift(p) {
      for (const t of this.touches.values()) {
        const dx = p.x - t.x,
          dy = p.y - t.y;
        const weight = t.power * Math.exp(-(dx * dx + dy * dy) / 1300);
        p.vx += (t.dx - p.vx + dx * 0.11) * weight * 0.52;
        p.vy += (t.dy - p.vy + dy * 0.11) * weight * 0.52;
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
        const p = c.particle;
        if (p) {
          c.vx += (p.x - c.x) * 0.032;
          c.vy += (p.y - c.y) * 0.032;
        }
        for (const t of this.touches.values()) {
          // The far side of the shell remains beneath the filling until the
          // exposed patch has been rubbed through. Static pressure can't do it.
          if (
            c.lining &&
            !t.up &&
            t.speed > 0.5 &&
            c.age > 12 &&
            (c.u - t.x) ** 2 + (c.v - t.y) ** 2 < 38 * 38
          ) {
            c.lining = Math.max(0, c.lining - t.speed * t.power * 0.005);
          }
          if (!t.up && t.speed > 0.5 && distance2(c, t) < 1550 && c.age > 13) {
            c.remnant = Math.max(0.12, c.remnant - t.speed * 0.003);
            c.spin += 0.0025 * (t.dy - t.dx);
          }
        }
        this.drift(c);
        c.angle += c.spin;
        c.spin *= 0.91;
        c.gap = 1;
        c.scale += (c.remnant - c.scale) * 0.16;
        c.thickness = 0.76 + 0.24 * Math.cos(c.angle * 2 + c.roll);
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
      // Compression lines relax on release. Keep only the broken rim open.
      for (const c of this.cells) {
        if (c.age || !c.gap) continue;
        c.gap = Math.max(c.cracked ? 0.22 : 0, c.gap * 0.78);
        if (c.gap < 0.005) c.gap = 0;
      }
      for (const t of this.touches.values()) this.crack(t);
      if (this.broken) {
        this.filling();
        this.fragments();
      }
    }
  }
  return Model;
})();
