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

  // Heat seals, wrinkles and the clear film are separate from the contents.
  const side =
    'M-211-250 L-211-219 Q-211-204-206-188 C-196-138-220-81-214-22 Q-211 20-214 60 C-216 98-201 153-207 191 L-211 218 L-211 250';
  function bagShape() {
    const outline = path(side);
    for (let i = 0; i < 2; i++) {
      const sign = i ? -1 : 1;
      for (let j = 1; j <= 76; j++) outline.lineTo(sign * ((422 * j) / 76 - 211), sign * (250 + (j % 2) * 5));
      if (!i) outline.lineTo(211, 218);
      if (!i) {
        outline.bezierCurveTo(201, 159, 215, 96, 214, 49);
        outline.bezierCurveTo(209, -13, 221, -51, 210, -118);
        outline.quadraticCurveTo(199, -171, 211, -218);
        outline.lineTo(211, -250);
      }
    }
    outline.closePath();
    return outline;
  }

  function seam(ctx, rng) {
    const seal = gradient(ctx, 0, 216, 0, 255, [
      [0, '#b5754e77'],
      [0.04, '#fffeee'],
      [0.11, '#fffc'],
      [0.14, '#c8825066'],
      [0.2, '#fff8e796'],
      [0.62, '#fffc'],
      [0.81, '#fff9e7ad'],
      [0.87, '#cc814958'],
      [0.9, '#fff'],
      [1, '#fffc']
    ]);
    ctx.fillStyle = seal;
    ctx.fillRect(-212, 216, 424, 40);
    for (let i = -210; i < 211; i += 4.22) {
      const y = 223 + rng() * 2;
      stroke(ctx, 'M' + i + ' ' + y + 'v19', 1.65, '#bb75353b');
      stroke(ctx, 'M' + (i + 1.3) + ' ' + y + 'v19', 1.7, '#fffd');
    }
    for (let y of [211, 214, 221, 246]) {
      stroke(ctx, 'M-211 ' + y + 'h422', 2, '#fffef4be');
    }
    // Taut corners fold into long, thin triangular highlights.
    for (let s of [1, -1]) {
      ctx.save();
      ctx.scale(s, 1);
      for (let i = 0; i < 32; i++) {
        const x = rng() * 202;
        const length = 11 + rng() * (38 + x * 0.23);
        const v = x - (x / 205 - 0.15) * length * (0.3 + rng()) + (rng() - 0.5) * 22;
        const y = 216 - length;
        const shine = rng() > 0.38;
        const g = gradient(ctx, x, 215, v, y, [
          [0, shine ? '#ffffffe5' : '#cc8c5e61'],
          [0.7, shine ? '#fff6' : '#d989550d'],
          [1, '#fff0']
        ]);
        ctx.beginPath();
        ctx.moveTo(x, 216);
        ctx.lineTo(x + 3 + rng() * 9, 216);
        ctx.lineTo(v, y);
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
      }
      paint(ctx, 'M207 219L203 170L189 143L198 192L164 142L194 200L145 182Z', '#fffc');
      paint(ctx, 'M185 163L192 191L145 163L198 204Z', '#bf806329');
      paint(ctx, 'M205 214L132 170L166 199L104 168L157 203Z', '#ffffff91');
      stroke(ctx, 'M144 166Q167 192 201 211', 2, '#fffe');
      ctx.restore();
    }
  }

  function edges(ctx) {
    const strip = gradient(ctx, -216, 0, -157, 0, [
      [0, '#ffdca666'],
      [0.07, '#fffefaee'],
      [0.13, '#fff6'],
      [0.18, '#b3663e50'],
      [0.23, '#fff6de55'],
      [0.34, '#fff9'],
      [0.48, '#ffd8bd20'],
      [0.65, '#fffffb5c'],
      [1, '#fff0']
    ]);
    ctx.fillStyle = strip;
    ctx.fillRect(-220, -216, 64, 432);
    paint(ctx, 'M-208-207L-196-167 Q-211-65-210-5L-198-55L-193-121L-176-160L-196-134Z', '#fffd');
    paint(ctx, 'M-206-55L-206 102L-189 172 L-196 99 L-175 148 L-194 61Z', '#fff8');
    paint(ctx, 'M-211 68L-196 132L-187 190L-197 167Z', '#ad674634');
    paint(ctx, 'M-202 39L-185 95L-157 122L-189 77Z', '#fffb');
    paint(ctx, 'M-191-130L-151-179L-182-125L-192-86Z', '#fff9');
    stroke(ctx, 'M-206 23 Q-206 95-187 127M-204-68L-198-113', 3, '#fff');
    stroke(ctx, 'M-191-80 Q-195-120-155-165', 4, '#fffe');
  }

  function sticker(ctx, tint) {
    ctx.save();
    ctx.translate(155, 144);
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

  function draw(tint) {
    const back = prepare(document.querySelector('#back'), 2);
    const ctx = prepare(document.querySelector('#front'), 2);
    const bag = bagShape(),
      rng = random(7);
    back.shadowColor = '#a9693499';
    back.shadowBlur = 24;
    back.shadowOffsetX = 8;
    back.shadowOffsetY = 18;
    paint(back, bag, '#fff7e7a8');
    back.shadowColor = 'transparent';
    stroke(back, bag, 3, '#ce904e7d');
    stroke(ctx, bag, 2.4, '#fffff7');
    ctx.save();
    ctx.clip(bag);
    for (let i = 0; i < 2; i++) {
      edges(ctx);
      seam(ctx, rng);
      ctx.rotate(Math.PI);
    }
    paint(ctx, 'M-204 88L-172-111L-67-212L-136-95Z', '#fffb');
    paint(ctx, 'M-178-116Q-112-189 0-189L-118-167Z', '#fff9');
    paint(ctx, 'M-92-216L-174-107L-116-153L13-212Z', '#fffa');
    paint(ctx, 'M-206 92L-197-34L-112-180L-35-208Z', '#fff6');
    paint(ctx, 'M137-185L199-140L207 36L184-73Z', '#fffa');
    paint(ctx, 'M192 4L150 131L63 183L170 144Z', '#fff9');
    paint(ctx, 'M-158 139Q-56 206 82 158Q-54 223-158 139', '#fffa');
    paint(ctx, 'M-88 191L134 169L40 189L146 176L196 152L142 189Z', '#fffd');
    stroke(ctx, 'M-187-27Q-178-81-145-114M-134-128L-121-139M-45 182Q-2 190 46 178', 4, '#fffe');
    stroke(ctx, 'M176-102Q194-66 190-26M179 57Q172 86 157 102', 6, '#fffe');
    sparkle(ctx, -161, 98, 12, '#fff');
    sparkle(ctx, -146, 109, 6, '#fff');
    sparkle(ctx, 130, -126, 15, '#fff');
    ctx.restore();
    sticker(ctx, tint);
  }

  return { logo, background, draw, prepare };
})();
