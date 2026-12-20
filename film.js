const Film = (() => {
  const { random, oval, sparkle } = Toys;
  const path = (data) => new Path2D(data);

  function stroke(ctx, line, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(typeof line === 'string' ? path(line) : line);
  }

  function paint(ctx, line, color) {
    ctx.fillStyle = color;
    ctx.fill(typeof line === 'string' ? path(line) : line);
  }

  function gradient(ctx, x, y, x2, y2, stops) {
    const g = ctx.createLinearGradient(x, y, x2, y2);
    for (const [at, color] of stops) g.addColorStop(at, color);
    return g;
  }

  function logo() {
    const ctx = document.querySelector('#logo').getContext('2d');
    ctx.scale(2, 2);
    ctx.translate(16, 37);
    ctx.lineCap = ctx.lineJoin = 'round';
    const letters = [
      'M6 68 Q11 52 10 9 L28 9 28 63 Q28 69 20 67 M11 27H27 M11 44H27 M37 23 Q46 13 48 5 M47 10 H69 L59 27 M77 27 H42 Q42 53 36 68 M54 41 H73 V49 Q73 56 65 54 M54 41 V62 Q54 68 64 68 H71 Q80 68 79 61',
      'M5 65 Q16 54 15 18 L73 18 70 26 M44 4 V35 M16 35 H65 Q57 57 22 68 M29 39 Q39 58 74 68',
      'M5 23 H28 M17 6 V62 Q17 70 9 67 M4 48 L28 37 M38 8 H72 V37 H38Z M39 22 H71 M36 51 H73 M54 39 V65 M30 67 H79'
    ];
    letters.push(letters[2]);
    // Rounded lettering, with one continuous die-cut edge.
    for (const [width, fill, offset] of [
      [28, '#fffefa', 3],
      [22, '#fffefa', -1],
      [10, '#77412c', 2],
      [10, null, 0]
    ]) {
      letters.forEach((letter, i) => {
        ctx.save();
        ctx.translate(83 + i * 90, (i % 2 ? 6 : 0) + offset);
        ctx.rotate(i % 2 ? 0.035 : -0.044);
        stroke(ctx, letter, i === 0 && width <= 10 ? 8.6 : width, fill || (i < 2 ? '#86462c' : '#ff7889'));
        ctx.restore();
      });
    }
    ctx.translate(38, 32);
    ctx.rotate(-0.14);
    const blob = path('M-40 9 Q-36-28 -17-31 Q-7-34 2-29 Q25-37 35-10 Q54 33 7 35 Q-41 39-40 9Z');
    stroke(ctx, blob, 20, '#fff');
    stroke(ctx, blob, 10, '#77412c');
    paint(ctx, blob, '#ff8c9f');
    paint(ctx, 'M-38 12 Q-13 40 38 10 Q38 32 7 34 Q-32 37-38 12', '#f5687f');
    stroke(ctx, 'M-8-29 L0-17 -6-14 3-7', 5, '#fff8eb');
    for (let sign of [-1, 1]) {
      oval(ctx, sign * 17, 3, 4, 6, 0, '#653928');
      oval(ctx, sign * 24, 11, 6, 3, 0, '#ffdfce');
    }
    stroke(ctx, 'M-5 9 Q0 16 5 9', 4, '#653928');
    for (const color of ['#fff', '#ffae31'])
      stroke(ctx, 'M-4 -45 L-8 -57 M12 -43 L19 -54', color === '#fff' ? 17 : 8, color);
    sparkle(ctx, 45, -34, 16, '#fff');
    sparkle(ctx, 45, -34, 11, '#ffba1b');
  }

  const heart = 'M0 26 C-9 19-35 4-27-13 Q-18-30 0-15 Q17-30 27-13 C35 4 10 19 0 26Z';
  function background() {
    const sheet = document.querySelector('#confetti');
    const w = sheet.clientWidth,
      h = sheet.clientHeight;
    const ratio = Math.min(2, devicePixelRatio);
    sheet.width = w * ratio;
    sheet.height = h * ratio;
    const ctx = sheet.getContext('2d');
    ctx.scale(ratio, ratio);
    const rng = random(24);
    const size = Math.min(1.25, h / 875, w / 780);
    ctx.lineJoin = ctx.lineCap = 'round';
    for (let i = 0; i < (w * h) / 21500; i++) {
      const x = w * rng(),
        y = h * rng();
      if (Math.abs(x - w / 2) < w * 0.15) continue;
      const r = 3 + rng() * 9;
      if (rng() > 0.4) sparkle(ctx, x, y, r, '#fffdfa');
      else oval(ctx, x, y, r * 0.33, r * 0.33, 0, '#fff9');
    }
    function charm(x, y, scale, tilt, type) {
      ctx.save();
      ctx.translate(w * x, h * y);
      ctx.rotate(tilt);
      ctx.scale(scale * size, scale * size);
      if (type === 'star') {
        const star =
          'M-7-24 Q0-38 7-24 L14-12 28-10 Q42-8 31 4 L21 14 23 28 Q25 42 11 35 L0 29 -13 35 Q-26 41-23 27 L-21 14-32 2 Q-42-8-28-10 L-14-12Z';
        stroke(ctx, star, 7, '#fffdf2');
        paint(ctx, star, '#ffbb48');
        ctx.translate(0, -4);
        paint(ctx, star, '#ffdc63');
        stroke(ctx, 'M-6-14 -2-21', 5, '#fff8c5');
      } else if (type === 'heart') {
        stroke(ctx, heart, 7, '#fffdf3');
        paint(ctx, heart, '#ff8a87');
        ctx.translate(0, -4);
        paint(ctx, heart, '#ffaaa1');
        oval(ctx, -14, -11, 5, 3, -0.55, '#fff2dc');
      } else {
        const spiral = 'M-42 10 C-20 1 5 0-4-18 C-13-32-34-8-12 6 Q14 21 42-10';
        stroke(ctx, spiral, 7, '#ffbc61');
      }
      ctx.restore();
    }
    if (w > h * 1.09) {
      charm(0.18, 0.34, 0.75, -0.29, 'star');
      charm(0.257, 0.704, 0.55, -0.24, 'heart');
      charm(0.098, 0.61, 0.72, 0.2);
      charm(0.81, 0.274, 0.54, 0.27, 'heart');
      charm(0.86, 0.623, 0.92, 0.23, 'star');
      charm(0.748, 0.789, 0.64, -0.36);
    } else {
      charm(0.12, 0.196, 0.88, -0.33, 'star');
      charm(0.896, 0.77, 0.62, 0.25, 'heart');
    }
  }

  // The two faces share a displacement field. Pressure takes up slack from
  // the edges, while shear moves a patch of film along with each fingertip.
  function displace(contacts) {
    return (x, y) => {
      let shiftX = 0,
        shiftY = 0,
        weight = 0;
      for (const t of contacts) {
        const dx = t.x - x,
          dy = t.y - y;
        const r2 = dx * dx + dy * dy;
        const tension = t.power * Math.exp(-r2 / 54000);
        const pull = 0.125 + 0.16 * Math.exp(-r2 / 7600);
        shiftX += tension * (dx * pull + t.dragX * 0.78);
        shiftY += tension * (dy * pull + t.dragY * 0.78);
        weight += tension;
      }

      // The contents prop up the sides. Allow more travel along a seam than
      // into the toy, and let the loose serrated ends curl farther in.
      const overlap = Math.max(1, weight);
      const limitX =
        shiftX * x < 0
          ? 10 + Math.max(0, 210 - Math.abs(x)) * 0.68
          : 24 + Math.max(0, 155 - Math.abs(x)) * 0.5;
      const limitY =
        shiftY * y < 0 ? 9 + Math.abs(215 - Math.abs(y)) * 0.52 : 13 + (255 - Math.abs(y)) * 0.52;
      return [
        x + limitX * Math.tanh(shiftX / (limitX * overlap)),
        y + limitY * Math.tanh(shiftY / (limitY * overlap))
      ];
    };
  }

  function line(point, coords) {
    const p = new Path2D();
    for (let i = 0; i < coords.length; i += 2) p.lineTo(...point(coords[i], coords[i + 1]));
    return p;
  }

  function sideX(y) {
    return 211 + 3 * Math.cos(y * 0.021) - 2 * Math.sin(y * 0.037);
  }

  function bagShape(point) {
    const outline = new Path2D();
    for (const s of [-1, 1]) {
      outline.lineTo(...point(211 * s, 250 * s));
      outline.lineTo(...point(211 * s, 218 * s));
      for (let i = 0; i <= 32; i++) {
        const y = 208 - i * 13;
        outline.lineTo(...point(sideX(y) * s, y * s));
      }
      outline.lineTo(...point(211 * s, -218 * s));
      for (let i = 0; i <= 76; i++)
        outline.lineTo(...point(s * (211 - (422 * i) / 76), -s * (250 + 5 * (i % 2))));
    }
    outline.closePath();
    return outline;
  }

  function seam(ctx, point, rng) {
    function band(start, end) {
      const ribbon = new Path2D();
      for (let x = -220; x <= 220; x += 11) ribbon.lineTo(...point(x, start));
      for (let x = 220; x >= -220; x -= 11) ribbon.lineTo(...point(x, end));
      return ribbon;
    }
    paint(ctx, band(216, 260), '#fff9dfc8');
    paint(ctx, band(215, 218), '#b5754e65');
    paint(ctx, band(217, 221), '#fffffbed');
    paint(ctx, band(243, 246), '#cc814958');
    paint(ctx, band(246, 260), '#fffc');
    stroke(ctx, band(211, 214), 1.2, '#fffef4be');
    const shadows = new Path2D(),
      highlights = new Path2D();
    for (let x = -210; x < 211; x += 4.22) {
      const y = 223 + rng() * 2;
      shadows.moveTo(...point(x, y));
      shadows.lineTo(...point(x, 243));
      highlights.moveTo(...point(x + 1.4, y));
      highlights.lineTo(...point(x + 1.4, 243));
    }
    stroke(ctx, shadows, 1.6, '#bb75353b');
    stroke(ctx, highlights, 2, '#fffd');

    for (const s of [1, -1]) {
      const corner = (x, y) => point(s * x, y);
      for (let i = 0; i < 27; i++) {
        const x = rng() * 202;
        const length = 11 + rng() * (38 + x * 0.23);
        const u = x - (x / 205 - 0.15) * length * (0.3 + rng()) + (rng() - 0.5) * 22;
        const shine = rng() > 0.38;
        const end = corner(u, 216 - length);
        const g = gradient(ctx, ...corner(x, 215), ...end, [
          [0, shine ? '#ffffffe5' : '#cc8c5e61'],
          [1, '#fff0']
        ]);
        paint(ctx, line(corner, [x, 216, x + 3 + rng() * 9, 216, u, 216 - length]), g);
      }
      paint(
        ctx,
        line(corner, [207, 219, 203, 170, 189, 143, 198, 192, 164, 142, 194, 200, 145, 182]),
        '#fffc'
      );
      paint(ctx, line(corner, [185, 163, 192, 191, 145, 163, 198, 204]), '#bf806329');
      paint(ctx, line(corner, [205, 214, 132, 170, 166, 199, 104, 168, 157, 203]), '#ffffff91');
      stroke(ctx, line(corner, [144, 166, 167, 190, 201, 211]), 2, '#fffe');
    }
  }

  function edges(ctx, point) {
    const strip = line(
      point,
      [-216, -216, -217, -96, -222, 0, -217, 97, -216, 216, -175, 134, -193, 0, -170, -137]
    );
    paint(ctx, strip, '#fffbeb77');
    const glint = new Path2D(),
      shade = new Path2D();
    for (let y = -208; y <= 208; y += 13) {
      const x = -sideX(-y);
      glint.lineTo(...point(x + 3, y));
      shade.lineTo(...point(x + 7, y));
    }
    stroke(ctx, glint, 3.5, '#fffef3de');
    stroke(ctx, shade, 2.3, '#b5744938');
    paint(
      ctx,
      line(
        point,
        [-208, -207, -196, -167, -208, -89, -210, -5, -198, -55, -193, -121, -176, -160, -196, -134]
      ),
      '#fffd'
    );
    paint(ctx, line(point, [-206, -55, -206, 102, -189, 172, -196, 99, -175, 148, -194, 61]), '#fff8');
    paint(ctx, line(point, [-211, 68, -196, 132, -187, 190, -197, 167]), '#ad674634');
    paint(ctx, line(point, [-202, 39, -185, 95, -157, 122, -189, 77]), '#fffb');
    paint(ctx, line(point, [-191, -130, -151, -179, -182, -125, -192, -86]), '#fff9');
    stroke(ctx, line(point, [-206, 23, -201, 80, -187, 127]), 3, '#fff');
    stroke(ctx, line(point, [-204, -68, -198, -113]), 3, '#fff');
    stroke(ctx, line(point, [-191, -80, -186, -118, -155, -165]), 4, '#fffe');
  }

  // Reflected ribbons run between the rim of the dent and the heat seals.
  // The trailing side tightens and shines more strongly during a drag.
  function creases(ctx, point, t) {
    ctx.save();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const [x, y] = point(sx * (166 + sy * 13), sy * (190 - sx * 11));
        const dx = x - t.x,
          dy = y - t.y;
        const length = Math.hypot(dx, dy);
        if (length < 57) continue;
        const ux = dx / length,
          uy = dy / length;
        const traction = -(ux * t.dragX + uy * t.dragY) / 65;
        const bend = sx * sy * (16 + traction * 9);
        const light = gradient(ctx, t.x, t.y, x, y, [
          [0, '#ffffff00'],
          [0.17, '#ffffffba'],
          [0.37, '#ffffff46'],
          [0.55, '#ffffff08'],
          [0.86, '#ffffff83'],
          [1, '#ffffff24']
        ]);
        ctx.globalAlpha = t.power * Math.min(0.84, Math.max(0.1, 0.52 + traction * 0.55));
        const fold = new Path2D();
        fold.moveTo(t.x + ux * 27, t.y + uy * 27);
        fold.quadraticCurveTo(t.x + dx * 0.42 - uy * bend, t.y + dy * 0.42 + ux * bend, x, y);
        fold.lineTo(t.x + dx * 0.45 - uy * bend, t.y + dy * 0.45 + ux * bend);
        fold.lineTo(t.x + ux * 34 - uy * bend * 0.43, t.y + uy * 34 + ux * bend * 0.43);
        stroke(ctx, fold, 1.5, '#9c544115');
        paint(ctx, fold, light);
      }
    }
    ctx.translate(t.x, t.y);
    ctx.rotate(-0.48 + 0.003 * t.dragX);
    ctx.globalAlpha = t.power;
    const rim = new Path2D();
    rim.ellipse(0, 0, 32, 37, 0, 0.55, 2.03);
    stroke(ctx, rim, 6, '#ffffff4d');
    stroke(ctx, rim, 2.5, '#ffffffdb');
    const valley = new Path2D();
    valley.ellipse(0, 0, 33, 39, 0, 3.8, 5.4);
    stroke(ctx, valley, 3, '#87423832');
    ctx.restore();
  }

  function sticker(ctx, tint, point) {
    ctx.save();
    const [x, y] = point(155, 144);
    const [leftX, leftY] = point(124, 144);
    const [topX, topY] = point(155, 113);
    ctx.transform(0.5 + (x - leftX) / 62, (y - leftY) / 62, (x - topX) / 62, 0.5 + (y - topY) / 62, x, y);
    ctx.rotate(0.38);
    ctx.scale(1.35, 1.35);
    stroke(ctx, heart, 8, '#bc6a4c44');
    ctx.translate(-0.5, -2);
    stroke(ctx, heart, 7, '#fffef5');
    paint(ctx, heart, tint);
    ctx.setLineDash([2, 3]);
    ctx.scale(0.87, 0.87);
    stroke(ctx, heart, 1.2, '#ffffffe6');
    ctx.setLineDash([]);
    for (const [x, y, a] of [
      [-13, -5, -0.67],
      [-5, -11, -0.3],
      [5, -11, 0.3],
      [13, -5, 0.67]
    ]) {
      oval(ctx, x, y, 2.7, 3.7, a, '#fff');
    }
    paint(ctx, 'M-10 3Q0-12 10 3Q15 12 6 11Q0 9-6 11Q-15 12-10 3', '#fff');
    ctx.restore();
  }

  function prepare(sheet, ratio) {
    sheet.width = Math.round(500 * ratio);
    sheet.height = Math.round(560 * ratio);
    const ctx = sheet.getContext('2d');
    ctx.setTransform(sheet.width / 500, 0, 0, sheet.height / 560, sheet.width / 2, sheet.height / 2);
    ctx.lineJoin = ctx.lineCap = 'round';
    return ctx;
  }

  let back, front, tint, previous;
  function draw(color) {
    const ratio = Math.min(2, Math.max(1.25, devicePixelRatio));
    back = prepare(document.querySelector('#back'), ratio);
    front = prepare(document.querySelector('#front'), ratio);
    tint = color;
    previous = null;
    deform(new Map());
  }

  function deform(touches) {
    // Motion inside the pouch can continue under a stationary finger. Avoid
    // rasterizing both layers again until the grip changes visibly.
    if (!touches.size && previous?.length === 0) return;
    const contacts = Array.from(touches.values(), ({ x, y, dragX, dragY, power }) => ({
      x,
      y,
      dragX,
      dragY,
      power
    }));
    if (
      previous?.length === contacts.length &&
      contacts.every((t, i) => {
        const p = previous[i];
        return (
          Math.abs(p.x - t.x) < 0.1 &&
          Math.abs(p.y - t.y) < 0.1 &&
          Math.abs(p.dragX - t.dragX) < 0.1 &&
          Math.abs(p.dragY - t.dragY) < 0.1 &&
          Math.abs(p.power - t.power) < 0.002
        );
      })
    )
      return;
    previous = contacts;
    const point = displace(contacts);
    const bag = bagShape(point),
      rng = random(7);
    const ratio = back.canvas.width / 500;
    back.clearRect(-250, -280, 500, 560);
    back.shadowColor = '#a9693499';
    back.shadowBlur = 12 * ratio;
    back.shadowOffsetX = 4 * ratio;
    back.shadowOffsetY = 9 * ratio;
    paint(back, bag, '#fff7e7a8');
    back.shadowColor = 'transparent';
    stroke(back, bag, 3, '#ce904e7d');
    front.clearRect(-250, -280, 500, 560);
    stroke(front, bag, 2.4, '#fffff7');
    front.save();
    front.clip(bag);
    for (const sign of [1, -1]) {
      const project = (x, y) => point(x * sign, y * sign);
      edges(front, project);
      seam(front, project, rng);
    }
    paint(front, line(point, [-204, 88, -172, -111, -67, -212, -136, -95]), '#fffb');
    paint(front, line(point, [-178, -116, -112, -174, 0, -189, -118, -167]), '#fff9');
    paint(front, line(point, [-92, -216, -174, -107, -116, -153, 13, -212]), '#fffa');
    paint(front, line(point, [-206, 92, -197, -34, -112, -180, -35, -208]), '#fff6');
    paint(front, line(point, [137, -185, 199, -140, 207, 36, 184, -73]), '#fffa');
    paint(front, line(point, [192, 4, 150, 131, 63, 183, 170, 144]), '#fff9');
    const arc = new Path2D();
    arc.moveTo(...point(-158, 139));
    arc.quadraticCurveTo(...point(-56, 206), ...point(82, 158));
    arc.quadraticCurveTo(...point(-54, 223), ...point(-158, 139));
    paint(front, arc, '#fffa');
    paint(front, line(point, [-88, 191, 134, 169, 40, 189, 146, 176, 196, 152, 142, 189]), '#fffd');
    for (const coords of [
      [-187, -27, -170, -76, -145, -114],
      [-134, -128, -121, -139],
      [-45, 182, -2, 186, 46, 178],
      [176, -102, 188, -66, 190, -26],
      [179, 57, 169, 86, 157, 102]
    ]) {
      stroke(front, line(point, coords), 4, '#fffe');
    }
    sparkle(front, ...point(-161, 98), 12, '#fff');
    sparkle(front, ...point(-146, 109), 6, '#fff');
    sparkle(front, ...point(130, -126), 15, '#fff');
    for (const t of contacts) creases(front, point, t);
    sticker(front, tint, point);
    front.restore();
  }

  return { logo, background, draw, prepare, deform };
})();
