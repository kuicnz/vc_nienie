// A toy is a collection of smooth solids. Bake the lit surfaces once, then
// use the same surface coordinates on the moving pieces of the shell.
const Toys = (() => {
  const catalog = [
    {
      name: '桃桃猫爪',
      filling: '蜜桃奶油',
      kind: 'cream',
      spill: 0.66,
      light: '#ffdfdb',
      mid: '#ff849e',
      dark: '#ce375f',
      tint: '#ff879f',
      viscosity: 0.69,
      elasticity: 0.46,
      resistance: 0.99,
      size: 24
    },
    {
      name: '脆皮草莓',
      filling: '草莓爆浆',
      kind: 'juice',
      spill: 1,
      light: '#ffb49f',
      mid: '#ff414e',
      dark: '#a60947',
      tint: '#fa5364',
      viscosity: 0.1,
      elasticity: 0.04,
      resistance: 0.79,
      size: 22
    },
    {
      name: '太阳煎蛋',
      filling: '增稠蛋黄浆',
      kind: 'starch',
      light: '#fff497',
      mid: '#ffb10e',
      dark: '#df6106',
      tint: '#ffaf20',
      viscosity: 0.25,
      elasticity: 0.28,
      resistance: 1.18,
      size: 29
    },
    {
      name: '抹茶蛙蛙',
      filling: '抹茶软泥',
      kind: 'clay',
      light: '#e5ffe5',
      mid: '#78bf57',
      dark: '#326f3a',
      tint: '#7fcf89',
      solid: true,
      resistance: 0.89,
      size: 20
    },
    {
      name: '葡萄章鱼',
      filling: '葡萄果冻',
      kind: 'jelly',
      light: '#efd6ff',
      mid: '#9254ed',
      dark: '#5224ac',
      tint: '#b88aec',
      solid: true,
      resistance: 1.08,
      size: 27
    }
  ];

  function canvas(width, height = width) {
    const sheet = document.createElement('canvas');
    sheet.width = width;
    sheet.height = height;
    return sheet;
  }

  function random(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  const rgb = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const palettes = {
    milk: ['#fffcf7', '#ffede4', '#efae91', '#a65846'],
    pink: ['#ffafba', '#ff8098', '#f74064', '#c72a4b'],
    berry: ['#ff7971', '#ff444e', '#df1743', '#96163a'],
    leaf: ['#bbef70', '#87d348', '#50a242', '#286931'],
    yolk: ['#ffdf53', '#ffc024', '#ff8504', '#cb5700'],
    green: ['#caf787', '#a5e673', '#6cc361', '#398c50'],
    grape: ['#dec1ff', '#c49afa', '#995cdb', '#713ab1']
  };
  for (const key in palettes) palettes[key] = palettes[key].map(rgb);

  // Positive inside. Blend ellipsoids over a band to retain rounded valleys.
  function solid(parts, blend = 0) {
    const shapes = parts.map(([x, y, w, h, angle = 0]) => ({
      x,
      y,
      w,
      h,
      cos: Math.cos(angle),
      sin: Math.sin(angle),
      r: Math.min(w, h)
    }));
    return (x, y) => {
      let d = -Infinity;
      for (const s of shapes) {
        const dx = x - s.x,
          dy = y - s.y;
        const u = (dx * s.cos + dy * s.sin) / s.w;
        const v = (dy * s.cos - dx * s.sin) / s.h;
        const f = (1 - u * u - v * v) * s.r * 0.5;
        const mix = Math.max(0, blend - Math.abs(d - f));
        d = Math.max(d, f) + (mix ? (mix * mix) / (4 * blend) : 0);
      }
      return d;
    };
  }

  const toes = [
    [-126, -44, 49, 67, -0.49],
    [-48, -100, 53, 69, -0.2],
    [48, -100, 53, 69, 0.2],
    [126, -44, 49, 67, 0.49]
  ];
  const pads = toes.map(([x, y, , , angle]) => [x * 0.986, y - 4, 30, 40, angle]);
  const paw = solid([[0, 50, 140, 112], ...toes], 36);
  const beans = solid(
    [...pads, [-47, 76, 47, 41, -0.38], [47, 76, 47, 41, 0.38], [0, 42, 48, 50], [0, 69, 68, 33]],
    18
  );

  const fruit = (x, y) => {
    const u = (y - 14) / 161;
    const w = 1 - 0.33 * u;
    return (1 - u * u - (x * x) / (143 * 143 * w * w)) * 64;
  };
  const leaves = solid(
    [
      [0, -127, 24, 48, 0.23],
      [-51, -121, 57, 22, 0.29],
      [54, -125, 60, 24, -0.38],
      [-57, -91, 68, 21, -0.52],
      [60, -93, 57, 21, 0.44],
      [0, -90, 30, 52, 0.18]
    ],
    11
  );
  const egg = (x, y) => {
    const a = Math.atan2(y, x);
    const radius = (x * x) / 28000 + (y * y) / 22600;
    return (1 - radius * (1 - 0.106 * Math.sin(5 * a) - 0.041 * Math.sin(8 * a))) * 77;
  };
  const frog = solid(
    [
      [0, 22, 175, 124],
      [-92, -75, 65, 70],
      [92, -75, 65, 70]
    ],
    44
  );
  const octopus = solid(
    [
      [0, -31, 145, 135],
      [-122, 75, 49, 59, 0.63],
      [-49, 103, 49, 61, 0.21],
      [49, 103, 49, 61, -0.21],
      [122, 75, 49, 59, -0.63]
    ],
    34
  );
  const models = [
    [paw, 'milk', 86, beans, 'pink', 36],
    [fruit, 'berry', 141, leaves, 'leaf', 24],
    [egg, 'milk', 23, solid([[2, 4, 102, 97]]), 'yolk', 87],
    [
      frog,
      'green',
      116,
      solid([
        [-92, -78, 46, 47],
        [92, -78, 46, 47]
      ]),
      'milk',
      34
    ],
    [octopus, 'grape', 121, solid([[0, 8, 36, 30]]), 'pink', 20]
  ];

  // Orthographic view with a slight tilt. The rear silhouette is offset
  // from the front, exposing the curved return of the shell along the sides.
  const sideHeight = [22, 22, 14, 25, 24];

  function silhouette(index) {
    const [shape, , , detail] = models[index];
    const half = sideHeight[index] / 2;
    return (x, y) => Math.max(shape(x, y + half), shape(x, y - half), detail(x, y + half));
  }

  // Height of the front surface above the mid-plane, in pouch units.
  function elevation(index, x, y) {
    const [shape, , depth, detail, , rise] = models[index];
    y += sideHeight[index] / 2;
    const crown = Math.sqrt(Math.max(0, shape(x, y) * depth));
    const bump = Math.sqrt(Math.max(0, detail(x, y) * rise));
    return 0.75 * crown + 0.56 * bump;
  }

  // The gradient of a height field gives a per-pixel surface normal. The
  // different materials share a large softbox, a rim light and a peach bounce.
  function bake(index, resolution, normals) {
    const [shape, color, depth, detail, accent, rise] = models[index];
    const sheet = canvas(resolution);
    const ctx = sheet.getContext('2d');
    const pixels = ctx.createImageData(resolution, resolution);
    const side = sideHeight[index];
    const step = 400 / resolution;
    const back = new Float32Array(resolution * resolution);
    const count = resolution * resolution;
    const base = new Float32Array(count),
      top = new Float32Array(count);
    const height = new Float32Array(count),
      bump = new Float32Array(count);
    const rng = random(523);
    for (let i = 0; i < count; i++) {
      const x = ((i % resolution) + 0.5) * step - 200;
      const y = (Math.floor(i / resolution) + 0.5) * step - 200 + side / 2;
      back[i] = shape(x, y - side);
      const d = (base[i] = shape(x, y)),
        m = (top[i] = detail(x, y));
      height[i] = Math.sqrt(Math.max(0, d * depth));
      bump[i] = Math.sqrt(Math.max(0, m * rise));
    }
    for (let i = 0; i < count; i++) {
      const d = base[i],
        m = top[i];
      const outline = Math.max(d, m, back[i]);
      if (outline < -step) continue;
      const raised = m > 0;
      const wall = !raised && d < 0;
      const wallDepth = wall ? clamp(-d / Math.max(0.01, back[i] - d)) : 0;
      const colors = palettes[raised ? accent : color];
      const tilt = raised && index === 1 ? 0 : raised ? 0.32 : 1;
      let nx = (height[i - 1] - height[i + 1]) * tilt;
      let ny = (height[i - resolution] - height[i + resolution]) * tilt;
      if (raised) {
        nx += bump[i - 1] - bump[i + 1];
        ny += bump[i - resolution] - bump[i + resolution];
      }
      if (wall) {
        nx = base[i - 1] - base[i + 1];
        ny = base[i - resolution] - base[i + resolution];
      }
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 4 * step * step);
      nx *= inv;
      ny *= inv;
      const nz = 2 * step * inv;
      if (normals) {
        normals[4 * i] = (nx + 1) * 127.5;
        normals[4 * i + 1] = (ny + 1) * 127.5;
        normals[4 * i + 2] = nz * 255;
        normals[4 * i + 3] = wall ? 0 : 255;
      }
      const light = -0.38 * nx - 0.59 * ny + 0.71 * nz;
      const edge = raised ? m : d;
      const ao = raised ? 0 : clamp(1 + m / 18);
      let hue = Math.min(
        2.999,
        Math.max(0, (1 - light) * 2.06 + 1.11 * ao * ao + 0.46 * clamp(1 - edge / 5))
      );
      if (wall) {
        hue = Math.min(2.99, 1.86 + nx * 0.52 + wallDepth * 0.86);
      } else if (!raised) {
        // Keep the rounded transition from the crown into the turned edge.
        const roll = clamp(1 - d / 14) * clamp((back[i] - d) / 9);
        hue += (1.86 + nx * 0.52 - hue) * roll;
      }
      const a = Math.floor(hue);
      const half = Math.max(0, -0.34 * nx - 0.44 * ny + 0.83 * nz);
      const gloss = Math.pow(half, 14) * 0.23 + Math.pow(half, 105) * (raised ? 0.6 : 0.34);
      const bounce = 0.29 * Math.pow(Math.max(0, 0.32 * nx + 0.82 * ny + 0.46 * nz), 10);
      // Glossy wax reflects the same long strip lights across every color.
      const rim = clamp(1 - Math.abs(outline - 2.6) / 2.2);
      const strip = clamp(1 - Math.abs(nx * 0.87 + ny * 0.49 + 0.74) / 0.072) * clamp(nz * 2 - 0.5);
      const wrap = 0.38 * rim + 0.25 * clamp(1 - outline / 9);
      const shine = wall
        ? 0.21 * clamp(1 - Math.abs(wallDepth - 0.72) * 5) + wrap * 0.83
        : gloss + bounce * 0.65 + wrap + strip * 0.23 + 0.14 * Math.pow(1 - nz, 4);
      const noise = (rng() - 0.5) * 3;
      for (let c = 0; c < 3; c++) {
        const channel = colors[a][c] * (1 - hue + a) + colors[a + 1][c] * (hue - a);
        pixels.data[4 * i + c] = channel + (255 - channel) * shine + noise;
      }
      pixels.data[4 * i + 3] = 255 * clamp(0.5 + outline / step);
    }
    ctx.putImageData(pixels, 0, 0);
    ctx.translate(resolution / 2, resolution / 2);
    ctx.scale(1 / step, 1 / step);
    ctx.translate(0, -side / 2);
    decorate(ctx, index);
    return sheet;
  }

  function oval(ctx, x, y, rx, ry, angle, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fill();
  }

  function glint(ctx, x, y, scale, angle = -0.7) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    oval(ctx, 0, 0, 10, 4.7, 0, '#fffefaee');
    oval(ctx, -15, 2, 2.6, 2.4, 0, '#fffc');
    ctx.restore();
  }

  function sparkle(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    for (const [u, v] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1]
    ]) {
      ctx.quadraticCurveTo(
        x + (0.18 * u + 0.18 * v) * r,
        y + (0.18 * v - 0.18 * u) * r,
        x + u * r,
        y + v * r
      );
    }
    ctx.fill();
  }

  function blush(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.62);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    gradient.addColorStop(0, '#ff747bd4');
    gradient.addColorStop(0.62, '#ff747b97');
    gradient.addColorStop(1, '#ff747b00');
    oval(ctx, 0, 0, r, r, 0, gradient);
    ctx.restore();
  }

  function decorate(ctx, index) {
    const cocoa = '#552d2c';
    const rng = random(4557);
    if (index === 0) {
      for (const [x, y, , , angle] of pads) {
        glint(ctx, x - 11 + 10 * angle, y - 21 - 7 * angle, 0.9, angle - 0.85);
        oval(ctx, x + 12, y + 21, 5, 2, -0.62, '#ffebe699');
      }
      glint(ctx, -20, 13, 1.22);
      glint(ctx, -114, 58, 1.3, -1.2);
      glint(ctx, 33, -153, 0.93, -0.42);
      glint(ctx, -71, 64, 0.95, -0.86);
      sparkle(ctx, 50, 62, 10, '#fff9');
      sparkle(ctx, 61, 72, 4, '#fffd');
      for (let i = 0; i < 66; i++) {
        const x = rng() * 310 - 155,
          y = rng() * 300 - 150;
        if (beans(x, y) > 6) oval(ctx, x, y, rng() * 1.4 + 0.55, 1.4, 0, '#fff5');
      }
    } else if (index === 1) {
      for (let row = 0; row < 6; row++) {
        const width = [119, 125, 117, 99, 73, 36][row];
        const count = [6, 5, 6, 5, 4, 2][row];
        for (let i = 0; i < count; i++) {
          const x = ((2 * i) / (count - 1) - 1) * width;
          const y = row * 37 - 52 + 14 * (1 - (x / width) ** 2);
          if (leaves(x, y) > -8) continue;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(x / 350);
          oval(ctx, 0, 2, 10, 15, 0, '#ffb48866');
          oval(ctx, 0, -1, 9, 13, 0, '#be143d77');
          oval(ctx, 0, 0, 6, 9, 0, '#ffcc55');
          oval(ctx, -1, -3, 4, 5, 0, '#fff4b3');
          ctx.restore();
        }
      }
      glint(ctx, -122, -40, 1.45, -0.98);
      glint(ctx, -34, -130, 0.94, 0.04);
      sparkle(ctx, 78, 41, 10, '#fffc');
    } else {
      const frog = index === 3,
        egg = index === 2;
      const eyeY = frog ? -75 : egg ? 0 : -17;
      for (const sign of [-1, 1]) {
        const x = (frog ? 89 : egg ? 40 : 66) * sign;
        blush(ctx, (frog ? 111 : egg ? 59 : 91) * sign, frog ? 12 : eyeY + 20, egg ? 22 : 32);
        const size = frog ? 24 : egg ? 10 : 14;
        oval(ctx, x, eyeY, size, size * 1.14, 0, cocoa);
        oval(ctx, x - size * 0.27, eyeY - size * 0.45, size * 0.35, size * 0.35, 0, 'white');
        oval(ctx, x + size * 0.34, eyeY + size * 0.3, size * 0.15, size * 0.15, 0, '#ffd6ab');
      }
      if (index === 4) {
        oval(ctx, 0, 9, 18, 14, 0, '#983754');
        oval(ctx, -3, 16, 11, 5, 0, '#ff8093');
        for (let i = 0; i < 5; i++)
          oval(ctx, 64 + Math.sin(i * 3) * 34, -76 + i * 6, 5 + i, 5 + i, 0, '#f5dcff99');
        glint(ctx, -78, -108, 1.95);
        glint(ctx, -10, -9, 0.66);
      } else {
        ctx.lineWidth = egg ? 6 : 8;
        ctx.strokeStyle = cocoa;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (egg) {
          ctx.moveTo(-13, 12);
          ctx.bezierCurveTo(-10, 29, 10, 29, 13, 12);
        } else {
          ctx.moveTo(-55, -6);
          ctx.quadraticCurveTo(0, 40, 55, -6);
        }
        ctx.stroke();
        if (egg) glint(ctx, -53, -56, 1.52);
        else glint(ctx, -131, -104, 1);
      }
    }
  }
  return { catalog, canvas, random, rgb, bake, sparkle, oval, shape: silhouette, elevation };
})();
