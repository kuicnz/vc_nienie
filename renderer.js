// The filling is a continuous surface reconstructed from particle density.
// Shade it in screen space, then draw textured shell polygons on top.
const Renderer = (() => {
  const fieldSize = 224;
  const field = new Uint8Array(fieldSize * fieldSize * 4);

  function density(model) {
    field.fill(0);
    for (const p of model.particles) {
      const cx = (p.x + 224) * 0.5,
        cy = (p.y + 224) * 0.5;
      // Keep trapped filling inside the outline, even at thin tips. Released
      // cream forms broad folds, whereas juice breaks into smaller puddles.
      const radius = !p.free ? Math.min(9, p.inset * 0.4) : model.spec.kind === 'juice' ? 12 : 15;
      const height = 0.3 + 0.59 * p.z;
      const surface = model.spec.spill ? p.spill : p.jam;
      const x0 = Math.floor(cx - radius),
        y0 = Math.floor(cy - radius);
      const k = 1 / (radius * radius);
      for (let j = y0; j <= cy + radius; j++) {
        const row = 1 - (j - cy) * (j - cy) * k;
        if (row <= 0) continue;
        let i = (j * fieldSize + x0) * 4;
        for (let x = x0; x <= cx + radius; x++, i += 4) {
          const f = row - (x - cx) * (x - cx) * k;
          if (f <= 0) continue;
          const value = (model.spec.solid ? 42 : model.spec.kind === 'cream' ? 54 : 72) * f * f * f;
          field[i] = Math.min(255, field[i] + value);
          field[i + 1] = Math.min(255, field[i + 1] + value * p.variation);
          field[i + 2] = Math.min(255, field[i + 2] + value * height);
          field[i + 3] = Math.min(255, field[i + 3] + value * surface);
        }
      }
    }
  }

  // The intact skin shares vertices. After fracture, extrude strips down
  // the broken edges, then put the tilted faces on top of those strips.
  const stride = 10;
  function mesh(model, data) {
    let i = 0,
      attached = 0;
    function vertex(x, y, p, light, d, bevel, opacity, normal = p) {
      data[i++] = x;
      data[i++] = y;
      data[i++] = p.u;
      data[i++] = p.v;
      data[i++] = light;
      data[i++] = d;
      data[i++] = bevel;
      data[i++] = opacity;
      data[i++] = normal.nx;
      data[i++] = normal.ny;
    }

    // The back half of a cracked cell stays in the bag. Its inner face is
    // visible through the opening when the filling has been pushed aside.
    for (const c of model.cells) {
      if (!c.lining) continue;
      const scale = 0.72 + 0.28 * c.lining;
      const shade = 0.12 * Math.sin(c.u * 0.18 + c.v * 0.27);
      let a = c.vertices.at(-1);
      for (const b of c.vertices) {
        vertex(c.u, c.v, c, shade, -2, 0, c.lining);
        vertex(c.u + (a.x - c.u) * scale, c.v + (a.y - c.v) * scale, a, shade - 0.14, -2, 0, c.lining);
        vertex(c.u + (b.x - c.u) * scale, c.v + (b.y - c.v) * scale, b, shade - 0.14, -2, 0, c.lining);
        a = b;
      }
    }
    const back = i / stride;
    for (const loose of [false, true]) {
      if (loose) attached = i / stride;
      for (const wall of [true, false]) {
        for (const c of model.cells) {
          if (Boolean(c.age) !== loose || (wall && !c.gap)) continue;
          const scale = c.scale * (1 - 0.06 * c.gap);
          const cos = Math.cos(c.angle) * scale,
            sin = Math.sin(c.angle) * scale;
          const lift = loose ? Math.sin(c.angle * 2 + c.roll) : 0;
          if (loose) {
            c.nx = lift * 0.57;
            c.ny = 0.44 * Math.cos(c.angle + c.roll);
          }
          let a = c.vertices[c.vertices.length - 1];
          for (let k = 0; k < c.vertices.length; k++) {
            const b = c.vertices[k];
            const exposure = !loose && c.neighbors[k]?.age ? 1 : c.gap;
            const ax = loose ? a.u - c.u : a.x - c.x;
            const ay = loose ? a.v - c.v : a.y - c.y;
            const bx = loose ? b.u - c.u : b.x - c.x;
            const by = loose ? b.v - c.v : b.y - c.y;
            const x1 = c.x + ax * cos - ay * sin * c.thickness;
            const y1 = c.y + ax * sin + ay * cos * c.thickness;
            const x2 = c.x + bx * cos - by * sin * c.thickness;
            const y2 = c.y + bx * sin + by * cos * c.thickness;
            const length = Math.hypot(x1 - x2, y1 - y2) || 1;
            const facing = (x2 - x1 - y2 + y1) / length;
            if (wall) {
              const dx = (1.2 + 2.1 * lift) * scale * exposure;
              const dy = (loose ? 4.2 : 7) * scale * exposure;
              if ((x2 - x1) * dy < (y2 - y1) * dx) {
                const shade = -0.36 + 0.16 * facing;
                vertex(x1, y1, a, shade, -1, 0, c.opacity);
                vertex(x2, y2, b, shade, -1, 0, c.opacity);
                vertex(x1 + dx, y1 + dy, a, shade - 0.23, -1, 0, c.opacity);
                vertex(x1 + dx, y1 + dy, a, shade - 0.23, -1, 0, c.opacity);
                vertex(x2, y2, b, shade, -1, 0, c.opacity);
                vertex(x2 + dx, y2 + dy, b, shade - 0.23, -1, 0, c.opacity);
              }
            } else {
              const h = Math.abs((x1 - c.x) * (y2 - c.y) - (y1 - c.y) * (x2 - c.x)) / length;
              const bevel = exposure * (facing > 0 ? 0.69 : -0.38);
              vertex(c.x, c.y, c, c.light, h, bevel, c.opacity);
              vertex(x1, y1, a, loose ? c.light : a.light, 0, bevel, c.opacity, loose ? c : a);
              vertex(x2, y2, b, loose ? c.light : b.light, 0, bevel, c.opacity, loose ? c : b);
            }
            a = b;
          }
        }
      }
    }
    return { count: i / stride, back, attached };
  }

  const shellVertex = `
    attribute vec4 position;
    attribute vec4 detail;
    attribute vec2 bend;
    varying vec2 uv, tilt;
    varying vec4 edge;
    void main(){
      gl_Position=vec4(position.xy/vec2(250.,-280.),0.,1.);
      uv=position.zw/400.+0.5;
      edge=detail;
      tilt=bend;
    }`;
  const shellFragment = `
    precision mediump float;
    varying vec2 uv, tilt;
    varying vec4 edge;
    uniform sampler2D shell, normals;
    uniform vec3 lining;
    void main(){
      vec4 tex=texture2D(shell,uv);
      if (edge.y< -1.5) {
        gl_FragColor=vec4(lining*(1.+edge.x),tex.a*edge.w);
        return;
      }
      float light=edge.x+edge.z*(1.-smoothstep(.25,1.85,edge.y));
      vec3 color=mix(tex.rgb,vec3(1.),max(light,0.));
      color*=1.+min(0.,light)*vec3(.69,.94,1.08);
      if (edge.y>=0.) {
        vec4 normal=texture2D(normals,uv);
        vec3 n=normalize(vec3(normal.xy*2.-1.+tilt,max(.08,normal.z)));
        vec3 key = vec3(-.42,-.56,.71);
        light = dot(n,key);
        float terminator=1.-smoothstep(.02,.52,light);
        color *= 1.-terminator*vec3(.095,.16,.16);
        float reflectance=pow(max(0.,dot(n,vec3(-.22,-.4,.889))),19.);
        float gloss=pow(max(0.,dot(n,vec3(-.49,-.51,.707))),110.);
        float rim=pow(1.-n.z,2.)*.37;
        float bounce=pow(max(0.,dot(n,vec3(.82,.14,.55))),12.);
        float coat=normal.a*(.33*reflectance+.58*gloss+rim+.23*bounce);
        color=mix(color,vec3(1.,.992,.972),coat);
      }
      gl_FragColor=vec4(color,tex.a*edge.w);
    }`;

  const liquidVertex = `
    attribute vec2 position;
    varying vec2 uv;
    void main(){
      gl_Position=vec4(position*vec2(224./250.,-224./280.),0.,1.);
      uv=position*.5+.5;
    }`;
  const liquidFragment = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D liquid;
    uniform vec3 bright,mid,dark;
    uniform float solid,clay,cream,starch;
    uniform bool overflow;
    float sampleHeight(vec2 at) {
      vec4 dz = texture2D(liquid,at);
      if (overflow) return dz.a*.92;
      float crest = mix(dz.r+.16*dz.g,smoothstep(.07,.61,dz.r)*.62,solid);
      float compression = dz.b/max(.16,dz.r)-.30;
      return crest - compression*mix(.45,1.54,solid);
    }
    void main(){
      vec4 f=texture2D(liquid,uv);
      float level=overflow ? f.a : f.r;
      if(level<.066) discard;
      vec2 dx=vec2(.008,0.);
      float nx=sampleHeight(uv-dx)-sampleHeight(uv+dx);
      float ny=sampleHeight(uv-dx.yx)-sampleHeight(uv+dx.yx);
      float rim=1.-smoothstep(.09,.51,level);
      vec3 n=normalize(vec3(nx,ny,.46-.23*rim));
      float light=dot(n,vec3(-.42,-.68,.6));
      float indent=overflow ? 0. : clamp(f.b/f.r-.3,0.,1.);
      float jam=starch*clamp(f.a/f.r,0.,1.);
      float mixRatio=f.g/f.r;
      float stripe=smoothstep(.3,.79,mixRatio);
      float ribbon=1.-smoothstep(.018,.068,abs(mixRatio-.70));
      vec3 color=mix(mid,bright,.07+stripe*(.70-solid*.49)+ribbon*.16*(1.-solid)+.35*jam);
      color=mix(color,mix(mid,bright,.37+.52*stripe+.15*ribbon),cream);
      color=mix(color,dark,clamp(rim*.49-light*.41+.22+indent*.64,0.,1.));
      float glint=max(0.,dot(n,vec3(-.32,-.48,.817)));
      float shine=pow(glint,24.)*.22+pow(glint,106.)*.76;
      float bounce=pow(max(0.,dot(n,vec3(.22,.86,.46))),10.)*.52;
      float specular=mix(shine+bounce,.2*pow(glint,9.),clay+.63*cream);
      color=mix(color,vec3(1.),min(1.,specular)*(1.-.68*jam));
      gl_FragColor=vec4(color,smoothstep(.066, overflow ? .126 : .096,level));
    }`;

  function program(gl, vertex, fragment) {
    const id = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(id, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, vertex);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.bindAttribLocation(id, 0, 'position');
    gl.bindAttribLocation(id, 1, 'detail');
    gl.bindAttribLocation(id, 2, 'bend');
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
    return id;
  }

  function accelerated(gl) {
    const shell = program(gl, shellVertex, shellFragment);
    const liquid = program(gl, liquidVertex, liquidFragment);
    const overflow = gl.getUniformLocation(liquid, 'overflow');
    const quad = gl.createBuffer(),
      triangles = gl.createBuffer();
    const textures = [gl.createTexture(), gl.createTexture(), gl.createTexture()];
    let vertices;
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enableVertexAttribArray(0);
    function drawLiquid(front) {
      gl.useProgram(liquid);
      gl.uniform1i(overflow, front ? 1 : 0);
      gl.bindTexture(gl.TEXTURE_2D, textures[1]);
      if (!front)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fieldSize, fieldSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, field);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(1);
      gl.disableVertexAttribArray(2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function drawShell(start, count) {
      gl.useProgram(shell);
      gl.bindTexture(gl.TEXTURE_2D, textures[0]);
      gl.bindBuffer(gl.ARRAY_BUFFER, triangles);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, stride * 4, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride * 4, 16);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride * 4, 32);
      gl.drawArrays(gl.TRIANGLES, start, count);
    }
    for (const texture of textures) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    return {
      load(model, { art, normals }) {
        vertices = new Float32Array(model.cells.reduce((n, c) => n + c.vertices.length, 0) * 12 * stride);
        gl.bindTexture(gl.TEXTURE_2D, textures[0]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
        gl.useProgram(shell);
        gl.uniform3fv(
          gl.getUniformLocation(shell, 'lining'),
          Toys.rgb(model.spec.dark).map((v) => v / 255)
        );
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, textures[2]);
        gl.uniform1i(gl.getUniformLocation(shell, 'normals'), 1);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          art.width,
          art.height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          normals
        );
        gl.activeTexture(gl.TEXTURE0);
        gl.useProgram(liquid);
        gl.uniform1f(gl.getUniformLocation(liquid, 'solid'), model.spec.solid ? 1 : 0);
        gl.uniform1f(gl.getUniformLocation(liquid, 'clay'), model.spec.kind === 'clay' ? 1 : 0);
        gl.uniform1f(gl.getUniformLocation(liquid, 'cream'), model.spec.kind === 'cream' ? 1 : 0);
        gl.uniform1f(gl.getUniformLocation(liquid, 'starch'), model.spec.kind === 'starch' ? 1 : 0);
        for (const [key, value] of [
          ['bright', 'light'],
          ['mid', 'mid'],
          ['dark', 'dark']
        ]) {
          gl.uniform3fv(
            gl.getUniformLocation(liquid, key),
            Toys.rgb(model.spec[value]).map((v) => v / 255)
          );
        }
      },
      reduceResolution() {
        if (gl.canvas.width <= 432) return;
        gl.canvas.width = Math.max(432, Math.round(gl.canvas.width * 0.78));
        gl.canvas.height = Math.round(gl.canvas.width * 1.12);
        gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      },
      draw(model) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        const { count, back, attached } = mesh(model, vertices);
        gl.bindBuffer(gl.ARRAY_BUFFER, triangles);
        gl.bufferData(gl.ARRAY_BUFFER, vertices.subarray(0, count * stride), gl.DYNAMIC_DRAW);
        if (back) drawShell(0, back);
        if (model.broken) {
          density(model);
          drawLiquid(false);
        }
        if (model.spec.spill && model.particles.some((p) => p.spill > 0.07)) {
          drawShell(back, attached - back);
          drawLiquid(true);
          drawShell(attached, count - attached);
        } else drawShell(back, count - back);
      }
    };
  }

  // A 2D path for devices where GPU canvases are unavailable.
  function software(sheet) {
    const ctx = Film.prepare(sheet, 1.5);
    const pool = Toys.canvas(fieldSize);
    const paint = pool.getContext('2d');
    const pixels = paint.createImageData(fieldSize, fieldSize);
    const underside = Toys.canvas(800);
    let art;
    function drawLiquid(model, front = false) {
      if (!front) density(model);
      const mid = Toys.rgb(model.spec.mid),
        light = Toys.rgb(model.spec.light);
      const dst = pixels.data;
      for (let i = 0; i < field.length; i += 4) {
        const d = field[i];
        const level = front ? field[i + 3] : d;
        dst[i + 3] = Math.min(255, Math.max(0, (level - 16) * (front ? 16 : 34)));
        if (d < 16) continue;
        const delta = 4 * fieldSize;
        const slope = (field[i + 4] - field[i - 4] + field[i + delta] - field[i - delta]) / 240;
        const compression = field[i + 2] / d - 0.3;
        const jam = model.spec.kind === 'starch' ? field[i + 3] / d : 0;
        for (let j = 0; j < 3; j++) {
          dst[i + j] =
            mid[j] + (light[j] - mid[j]) * (field[i + 1] / d + 0.32 * jam) + slope * 78 - compression * 122;
        }
      }
      paint.putImageData(pixels, 0, 0);
      ctx.drawImage(pool, -224, -224, 448, 448);
    }

    return {
      load(model, texture) {
        art = texture.art;
        const shade = underside.getContext('2d');
        shade.globalCompositeOperation = 'copy';
        shade.drawImage(art, 0, 0, underside.width, underside.height);
        shade.globalCompositeOperation = 'source-atop';
        shade.fillStyle = '#672e25a8';
        shade.fillRect(0, 0, underside.width, underside.height);
      },
      draw(model) {
        ctx.clearRect(-250, -280, 500, 560);
        if (!model.broken && !model.touches.size) {
          ctx.drawImage(art, -200, -200, 400, 400);
          return;
        }
        if (model.broken) {
          for (const c of model.cells) {
            if (!c.lining) continue;
            ctx.save();
            ctx.globalAlpha = c.lining;
            ctx.beginPath();
            for (const p of c.vertices) ctx.lineTo(p.x, p.y);
            ctx.clip();
            ctx.drawImage(underside, -200, -200, 400, 400);
            ctx.restore();
          }
          drawLiquid(model);
        }
        for (const loose of [false, true]) {
          if (loose && model.spec.spill && model.particles.some((p) => p.spill > 0.07))
            drawLiquid(model, true);
          for (const wall of [true, false]) {
            for (const c of model.cells) {
              if (Boolean(c.age) !== loose || (wall && !c.gap)) continue;
              ctx.save();
              const lift = wall ? (c.cracked && !loose ? 5 : c.gap * 4 * c.scale) : 0;
              ctx.translate(c.x + lift * 0.23, c.y + lift);
              ctx.rotate(c.angle);
              const scale = c.scale * (1.045 - 0.12 * c.gap);
              ctx.scale(scale, scale * c.thickness);
              ctx.globalAlpha = c.opacity;
              ctx.beginPath();
              for (const p of c.vertices)
                ctx.lineTo(loose ? p.u - c.u : p.x - c.x, loose ? p.v - c.v : p.y - c.y);
              ctx.clip();
              ctx.drawImage(wall ? underside : art, -200 - c.u, -200 - c.v, 400, 400);
              ctx.restore();
            }
          }
        }
      }
    };
  }

  function create(sheet) {
    sheet.width = Math.round(Math.min(900, Math.max(460, sheet.clientWidth * devicePixelRatio)));
    sheet.height = Math.round(sheet.width * 1.12);
    const gl = sheet.getContext('webgl', { alpha: true, antialias: true, depth: false, stencil: false });
    if (gl) return accelerated(gl);
    return software(sheet);
  }
  return { create };
})();
