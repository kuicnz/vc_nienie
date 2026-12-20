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
      const radius = p.free ? 13 : 9;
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
          const value = 78 * f * f * f;
          field[i] = Math.min(255, field[i] + value);
          field[i + 1] = Math.min(255, field[i + 1] + value * p.variation);
        }
      }
    }
  }

  // Each triangle runs from the center of a cell to one of its outer edges.
  // Attribute four stores the distance to that edge for the exposed bevel.
  const stride = 8;
  function mesh(model, data) {
    let i = 0;
    function vertex(x, y, p, light, d, bevel, opacity) {
      data[i++] = x;
      data[i++] = y;
      data[i++] = p.u;
      data[i++] = p.v;
      data[i++] = light;
      data[i++] = d;
      data[i++] = bevel;
      data[i++] = opacity;
    }
    // Intact cells go first so the loose pieces can tumble over them.
    for (const loose of [false, true]) {
      for (const c of model.cells) {
        if (Boolean(c.age) !== loose) continue;
        const scale = c.scale * (1 - 0.066 * c.gap);
        const cos = Math.cos(c.angle) * scale,
          sin = Math.sin(c.angle) * scale;
        let a = c.vertices[c.vertices.length - 1];
        for (const b of c.vertices) {
          const ax = loose ? a.u - c.u : a.x - c.x;
          const ay = loose ? a.v - c.v : a.y - c.y;
          const bx = loose ? b.u - c.u : b.x - c.x;
          const by = loose ? b.v - c.v : b.y - c.y;
          const x1 = c.x + ax * cos - ay * sin * c.thickness;
          const y1 = c.y + ax * sin + ay * cos * c.thickness;
          const x2 = c.x + bx * cos - by * sin * c.thickness;
          const y2 = c.y + bx * sin + by * cos * c.thickness;
          const length = Math.hypot(x1 - x2, y1 - y2) || 1;
          const h = Math.abs((x1 - c.x) * (y2 - c.y) - (y1 - c.y) * (x2 - c.x)) / length;
          const bevel = c.gap * ((x2 - x1 - y2 + y1) / length > 0 ? 0.57 : -0.42);
          vertex(c.x, c.y, c, c.light, h, bevel, c.opacity);
          vertex(x1, y1, a, loose ? c.light : a.light, 0, bevel, c.opacity);
          vertex(x2, y2, b, loose ? c.light : b.light, 0, bevel, c.opacity);
          a = b;
        }
      }
    }
    return i;
  }

  const shellVertex = `
    attribute vec4 position;
    attribute vec4 detail;
    varying vec2 uv;
    varying vec4 edge;
    void main(){
      gl_Position=vec4(position.xy/vec2(250.,-280.),0.,1.);
      uv=position.zw/400.+0.5;
      edge=detail;
    }`;
  const shellFragment = `
    precision mediump float;
    varying vec2 uv;
    varying vec4 edge;
    uniform sampler2D shell;
    void main(){
      vec4 tex=texture2D(shell,uv);
      float light=edge.x+edge.z*(1.-smoothstep(.25,1.85,edge.y));
      vec3 color=mix(tex.rgb,vec3(1.),max(light,0.));
      color*=1.+min(0.,light)*vec3(.72,1.02,1.2);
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
    float sampleHeight(vec2 at) {
      vec2 dz = texture2D(liquid,at).rg;
      return dz.r + .20*dz.g;
    }
    void main(){
      vec2 f=texture2D(liquid,uv).rg;
      if(f.r<.066) discard;
      vec2 dx=vec2(.008,0.);
      float nx=sampleHeight(uv-dx)-sampleHeight(uv+dx);
      float ny=sampleHeight(uv-dx.yx)-sampleHeight(uv+dx.yx);
      float rim=1.-smoothstep(.09,.51,f.r);
      vec3 n=normalize(vec3(nx,ny,.46-.23*rim));
      float light=dot(n,vec3(-.42,-.68,.6));
      float mixRatio=f.g/f.r;
      float stripe=smoothstep(.3,.79,mixRatio);
      float ribbon=1.-smoothstep(.018,.068,abs(mixRatio-.70));
      vec3 color=mix(mid,bright,.04+stripe*.72+ribbon*.16);
      color=mix(color,dark,clamp(rim*.49-light*.37+.18,0.,1.));
      float glint=max(0.,dot(n,vec3(-.32,-.48,.817)));
      float shine=pow(glint,24.)*.22+pow(glint,106.)*.76;
      float bounce=pow(max(0.,dot(n,vec3(.22,.86,.46))),10.)*.52;
      color=mix(color,vec3(1.),min(1.,shine+bounce));
      gl_FragColor=vec4(color,smoothstep(.066,.096,f.r));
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
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
    return id;
  }

  function accelerated(gl) {
    const shell = program(gl, shellVertex, shellFragment);
    const liquid = program(gl, liquidVertex, liquidFragment);
    const quad = gl.createBuffer(),
      triangles = gl.createBuffer();
    const textures = [gl.createTexture(), gl.createTexture()];
    let vertices;
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enableVertexAttribArray(0);
    for (const texture of textures) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    return {
      load(model, sheet) {
        vertices = new Float32Array(model.cells.reduce((n, c) => n + c.vertices.length, 0) * 3 * stride);
        gl.bindTexture(gl.TEXTURE_2D, textures[0]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
        gl.useProgram(liquid);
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
        if (model.broken) {
          density(model);
          gl.useProgram(liquid);
          gl.bindTexture(gl.TEXTURE_2D, textures[1]);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fieldSize, fieldSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, field);
          gl.bindBuffer(gl.ARRAY_BUFFER, quad);
          gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
          gl.disableVertexAttribArray(1);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        const count = mesh(model, vertices);
        gl.useProgram(shell);
        gl.bindTexture(gl.TEXTURE_2D, textures[0]);
        gl.bindBuffer(gl.ARRAY_BUFFER, triangles);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
        gl.drawArrays(gl.TRIANGLES, 0, count / stride);
      }
    };
  }

  // A 2D path for devices where GPU canvases are unavailable.
  function software(sheet) {
    const ctx = Film.prepare(sheet, 1.5);
    const pool = Toys.canvas(fieldSize);
    const paint = pool.getContext('2d');
    const pixels = paint.createImageData(fieldSize, fieldSize);
    let art;
    function drawLiquid(model) {
      density(model);
      const mid = Toys.rgb(model.spec.mid),
        light = Toys.rgb(model.spec.light);
      const dst = pixels.data;
      for (let i = 0; i < field.length; i += 4) {
        const d = field[i];
        dst[i + 3] = Math.min(255, Math.max(0, (d - 16) * 34));
        if (d < 16) continue;
        const slope =
          (field[i + 4] - field[i - 4] + field[i + 4 * fieldSize] - field[i - 4 * fieldSize]) / 240;
        for (let j = 0; j < 3; j++) {
          dst[i + j] = mid[j] + ((light[j] - mid[j]) * field[i + 1]) / d + slope * 78;
        }
      }
      paint.putImageData(pixels, 0, 0);
      ctx.drawImage(pool, -224, -224, 448, 448);
    }

    return {
      load(model, texture) {
        art = texture;
      },
      draw(model) {
        ctx.clearRect(-250, -280, 500, 560);
        if (!model.broken && !model.touches.size) {
          ctx.drawImage(art, -200, -200, 400, 400);
          return;
        }
        if (model.broken) drawLiquid(model);
        for (const loose of [false, true]) {
          for (const c of model.cells) {
            if (Boolean(c.age) !== loose) continue;
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.rotate(c.angle);
            const scale = c.scale * (1.045 - 0.12 * c.gap);
            ctx.scale(scale, scale * c.thickness);
            ctx.globalAlpha = c.opacity;
            ctx.beginPath();
            for (const p of c.vertices)
              ctx.lineTo(loose ? p.u - c.u : p.x - c.x, loose ? p.v - c.v : p.y - c.y);
            ctx.clip();
            ctx.drawImage(art, -200 - c.u, -200 - c.v, 400, 400);
            ctx.restore();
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
