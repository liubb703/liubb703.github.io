(() => {
  'use strict';

  const frame = document.querySelector('.sculpture-frame');
  const canvas = frame?.querySelector('.sculpture-canvas');
  if (!canvas) return;

  const meshURL = new URL('assets/avatar.mesh', document.currentScript?.src || document.baseURI);
  const distance = 24;
  let yaw = 0.20;
  let pitch = 0;
  let mesh;
  let renderer;
  let frameRequest = 0;
  let auxiliaryCanvas;

  function readMesh(bytes) {
    const view = new DataView(bytes);
    const patchCount = view.getUint32(0, true);
    const patches = [];
    let offset = 4;
    let vertexCount = 0;
    let indexCount = 0;

    // Validate patch sizes before allocating the shared vertex and index buffers.
    for (let patch = 0; patch < patchCount; patch++) {
      const rows = view.getUint16(offset, true);
      const cols = view.getUint16(offset + 2, true);
      offset += 4;
      const size = rows * cols * 10;
      if (rows < 2 || cols < 2 || offset + size > bytes.byteLength) {
        throw new Error('Invalid avatar patch');
      }
      patches.push({rows, cols, offset});
      vertexCount += rows * cols;
      indexCount += (rows - 1) * (cols - 1) * 6;
      offset += size;
    }
    if (!patchCount || offset !== bytes.byteLength) throw new Error('Invalid avatar mesh');

    const positions = new Float32Array(vertexCount * 3);
    const colors = new Uint8Array(vertexCount * 3);
    const indices = vertexCount <= 65536 ? new Uint16Array(indexCount) : new Uint32Array(indexCount);
    let first = 0;
    let nextIndex = 0;
    for (const patch of patches) {
      const {rows, cols} = patch;
      let cursor = patch.offset;
      for (let vertex = 0; vertex < rows * cols; vertex++, cursor += 10) {
        const base = 3 * (first + vertex);
        for (let axis = 0; axis < 3; axis++) {
          positions[base + axis] = view.getInt16(cursor + 2 * axis, true) / 16000;
          colors[base + axis] = view.getUint8(cursor + 6 + axis);
        }
      }
      // The mesh already carries duplicated boundary vertices at closed seams.
      for (let row = 0; row < rows - 1; row++) {
        for (let col = 0; col < cols - 1; col++) {
          const top = first + row * cols + col;
          const bottom = top + cols;
          indices[nextIndex++] = top;
          indices[nextIndex++] = bottom;
          indices[nextIndex++] = top + 1;
          indices[nextIndex++] = top + 1;
          indices[nextIndex++] = bottom;
          indices[nextIndex++] = bottom + 1;
        }
      }
      first += rows * cols;
    }
    return {positions, colors, indices, vertexCount};
  }

  const vertexSource = `
    attribute vec3 a_position;
    attribute vec3 a_color;
    uniform vec4 u_turn;
    uniform vec2 u_scale;
    varying mediump vec3 v_color;
    void main() {
      float x = u_turn.x * a_position.x + u_turn.y * a_position.z;
      float z = -u_turn.y * a_position.x + u_turn.x * a_position.z;
      float y = u_turn.z * a_position.y - u_turn.w * z;
      float depth = u_turn.w * a_position.y + u_turn.z * z;
      float w = 1.0 - depth / ${distance.toFixed(1)};
      gl_Position = vec4(vec2(x, y) * u_scale, -depth * 0.32, w);
      v_color = a_color;
    }
  `;
  const fragmentSource = `
    precision mediump float;
    varying vec3 v_color;
    uniform float u_screen;
    void main() {
      // Crossed screens modulate only the ink on the mesh, never the background.
      vec3 c = v_color;
      if (u_screen > 0.0) {
        vec2 xy = gl_FragCoord.xy * u_screen;
        float screen = .5 + .25 * (cos(xy.x+xy.y) + cos(xy.x-xy.y));
        float l = clamp((dot(c, vec3(.27,.62,.11))-.105)*1.26,0.,1.);
        float v = mix(l, smoothstep(screen-.15,screen+.15,l), .58);
        c = mix(vec3(.055,.056,.048), vec3(.99,.95,.86), v);
      }
      gl_FragColor = vec4(c, 1.0);
    }
  `;

  function createGPU(gl) {
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    }
    const program = gl.createProgram();
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);

    function attribute(name, data, type, normalized) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const index = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, 3, type, normalized, 0, 0);
    }
    attribute('a_position', mesh.positions, gl.FLOAT, false);
    attribute('a_color', mesh.colors, gl.UNSIGNED_BYTE, true);
    const wide = mesh.indices instanceof Uint32Array;
    if (wide && !gl.getExtension('OES_element_index_uint')) throw new Error('32-bit indices unavailable');
    const indexType = wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

    const screen = gl.getUniformLocation(program, 'u_screen');
    const turn = gl.getUniformLocation(program, 'u_turn');
    const scale = gl.getUniformLocation(program, 'u_scale');
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    return {
      surface: canvas,
      maxScale: 2, pixelBudget: 2200000, maxSide: 2400,
      paint(width, height, sx, sy, frequency) {
        gl.viewport(0, 0, width, height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform4f(turn, Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch));
        gl.uniform2f(scale, sx, sy);
        gl.uniform1f(screen, frequency);
        gl.drawElements(gl.TRIANGLES, mesh.indices.length, indexType, 0);
      }
    };
  }

  function createSoftware(surface) {
    const context = surface.getContext('2d', {alpha:true});
    if (!context) return null;
    const {positions, colors, indices, vertexCount} = mesh;
    const px = new Float32Array(vertexCount);
    const py = new Float32Array(vertexCount);
    const inverseW = new Float64Array(vertexCount);
    let pixels;
    let depthBuffer, thresholds, lastFrequency;

    function paint(width, height, sx, sy, frequency) {
      if (!pixels || pixels.width !== width || pixels.height !== height) {
        thresholds = null;
        pixels = context.createImageData(width, height);
        depthBuffer = new Float64Array(width * height);
      }
      const data = pixels.data;
      data.fill(0);
      depthBuffer.fill(0);
      const cosYaw = Math.cos(yaw), sinYaw = Math.sin(yaw);
      const cosPitch = Math.cos(pitch), sinPitch = Math.sin(pitch);
      for (let v = 0; v < vertexCount; v++) {
        const i = 3 * v;
        const x = positions[i], y = positions[i + 1], z = positions[i + 2];
        const rotatedZ = -sinYaw * x + cosYaw * z;
        const depth = sinPitch * y + cosPitch * rotatedZ;
        const inv = 1 / (1 - depth / distance);
        inverseW[v] = inv;
        px[v] = (1 + (cosYaw * x + sinYaw * z) * sx * inv) * width / 2;
        py[v] = (1 - (cosPitch * y - sinPitch * rotatedZ) * sy * inv) * height / 2;
      }

      // Reciprocal clip depth increases towards the camera. It also gives the
      // perspective-correct colour weights used by WebGL's varying interpolator.
      for (let t = 0; t < indices.length; t += 3) {
        const a = indices[t], b = indices[t + 1], c = indices[t + 2];
        const x = px[a], y = py[a];
        const left = Math.max(0, Math.ceil(Math.min(x, px[b], px[c]) - 0.5));
        const right = Math.min(width - 1, Math.floor(Math.max(x, px[b], px[c]) - 0.5));
        if (left > right) continue;
        const top = Math.max(0, Math.ceil(Math.min(y, py[b], py[c]) - 0.5));
        const bottom = Math.min(height - 1, Math.floor(Math.max(y, py[b], py[c]) - 0.5));
        if (top > bottom) continue;
        const dx1 = px[b] - x, dy1 = py[b] - y;
        const dx2 = px[c] - x, dy2 = py[c] - y;
        const determinant = dx1 * dy2 - dx2 * dy1;
        if (Math.abs(determinant) < 1e-9) continue;
        const du = dy2 / determinant, dv = -dy1 / determinant;
        const ia = 3 * a, ib = 3 * b, ic = 3 * c;
        for (let row = top; row <= bottom; row++) {
          const ry = row + 0.5 - y, rx = left + 0.5 - x;
          let u = (rx * dy2 - ry * dx2) / determinant;
          let v = (ry * dx1 - rx * dy1) / determinant;
          let index = row * width + left;
          for (let col = left; col <= right; col++, index++, u += du, v += dv) {
            if (u < -1e-7 || v < -1e-7 || u + v > 1.0000001) continue;
            const wa = (1 - u - v) * inverseW[a];
            const wb = u * inverseW[b];
            const wc = v * inverseW[c];
            const depth = wa + wb + wc;
            if (depth <= depthBuffer[index]) continue;
            depthBuffer[index] = depth;
            const pixel = index * 4;
            for (let channel = 0; channel < 3; channel++) {
              data[pixel + channel] = (wa * colors[ia + channel] + wb * colors[ib + channel] +
                wc * colors[ic + channel]) / depth;
            }
            data[pixel + 3] = 255;
          }
        }
      }
      if (frequency) {
        // Precompute the stationary screen for the software rasterizer.
        if (!thresholds || lastFrequency !== frequency) {
          lastFrequency = frequency;
          thresholds = new Float32Array(width * height);
          const row = Float32Array.from({length:width},(_,x) => .5 * Math.cos((x+.5) * frequency));
          for (let y=0; y<height; y++) {
            const col = Math.cos((height-y-.5) * frequency);
            for (let x=0; x<width; x++) thresholds[y*width+x] = .5 + row[x]*col;
          }
        }
        for (let i=0; i<data.length; i+=4) {
          if (!data[i+3]) continue;
          const l = Math.min(1,Math.max(0,((data[i]*.27+data[i+1]*.62+data[i+2]*.11)/255-.105)*1.26));
          const t = Math.min(1,Math.max(0,(l-thresholds[i/4]+.15)/.30));
          const v = .42 * l + .58 * t*t*(3-2*t);
          data[i] = 14+238*v; data[i+1] = 14+228*v; data[i+2] = 12+207*v;
        }
      }
      context.putImageData(pixels, 0, 0);
    }
    return {surface, maxScale: 1.35, pixelBudget: 440000, maxSide: 900, paint};
  }

  function setReady(ready) {
    if (frame.classList.contains('ready') === ready) return;
    frame.classList.toggle('ready', ready);
    frame.dispatchEvent(new Event('oblique:sculpture-state'));
  }

  function softwareFallback() {
    if (!auxiliaryCanvas) {
      auxiliaryCanvas = canvas.cloneNode(false);
      auxiliaryCanvas.removeAttribute('id');
      canvas.after(auxiliaryCanvas);
    }
    canvas.hidden = true;
    auxiliaryCanvas.hidden = false;
    renderer = createSoftware(auxiliaryCanvas);
    frame.dataset.renderer = 'software';
    if (!renderer) setReady(false);
    requestPaint();
  }

  function startRenderer() {
    try {
      const gl = canvas.getContext('webgl', {alpha:true, antialias:true, premultipliedAlpha:false, depth:true, stencil:false});
      if (!gl) { softwareFallback(); return; }
      renderer = createGPU(gl);
      canvas.hidden = false;
      if (auxiliaryCanvas) auxiliaryCanvas.hidden = true;
      frame.dataset.renderer = 'webgl';
      requestPaint();
    } catch {
      softwareFallback();
    }
  }

  function paint() {
    frameRequest = 0;
    if (!renderer) return;
    const { surface } = renderer;
    const w = surface.clientWidth, h = surface.clientHeight;
    if (!w || !h) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, renderer.maxScale,
      renderer.maxSide/Math.max(w,h), Math.sqrt(renderer.pixelBudget/(w*h)));
    const width = Math.max(1,Math.round(w*pixelRatio)), height = Math.max(1,Math.round(h*pixelRatio));
    if (surface.width !== width) surface.width = width;
    if (surface.height !== height) surface.height = height;
    const sy = Math.min(0.96, 0.96 * w / (h * 0.81));
    const printed = document.documentElement.dataset.print === 'screen';
    const period = Math.max(6, Math.min(8, h * .011) * pixelRatio);
    renderer.paint(width, height, sy * h / w, sy, printed ? 2*Math.PI/period : 0);
    setReady(true);
  }
  function requestPaint() {
    if (!frameRequest && renderer) frameRequest = requestAnimationFrame(paint);
  }
  window.ObliqueSculpture = {
    setPose(nextYaw, nextPitch) {
      if (!Number.isFinite(nextYaw) || !Number.isFinite(nextPitch) || (nextYaw === yaw && nextPitch === pitch)) return;
      yaw = nextYaw;
      pitch = nextPitch;
      requestPaint();
    },
    resize:requestPaint
  };
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    if (mesh) softwareFallback();
  });
  canvas.addEventListener('webglcontextrestored', () => { if (mesh) startRenderer(); });
  new ResizeObserver(requestPaint).observe(frame);
  window.addEventListener('resize', requestPaint, {passive:true});
  fetch(meshURL).then(response => {
    if (!response.ok) throw new Error('Sculpture unavailable');
    return response.arrayBuffer();
  }).then(bytes => {
    mesh = readMesh(bytes);
    startRenderer();
  }).catch(() => {
    // The original image occupies the same frame while a model is unavailable.
    setReady(false);
  });
})();
