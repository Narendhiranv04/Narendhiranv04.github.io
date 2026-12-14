import * as T from "./assets/panda/three.js";

// Quantized local-space vertices of the Panda visual meshes, grouped by link.
// See assets/panda/NOTICE.md for the source, transforms and license.
async function loadModel() {
  const [spec, response] = await Promise.all([
    fetch("./assets/panda/structure.json").then((r) => r.json()),
    fetch("./assets/panda/surface.gz"),
  ]);
  const blob = await response.blob();
  const magic = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const data =
    magic[0] === 31 && magic[1] === 139
      ? await new Response(
          blob.stream().pipeThrough(new DecompressionStream("gzip")),
        ).arrayBuffer()
      : await blob.arrayBuffer();
  let offset = 0;
  for (const part of spec) {
    const packed = new Int16Array(data, offset, part.vertices * 7);
    offset += packed.byteLength;
    const indices = new Uint16Array(data, offset, part.indices);
    offset += indices.byteLength;
    const pos = new Float32Array(part.vertices * 3),
      normals = new Float32Array(pos.length);
    const tone = new Float32Array(part.vertices);
    for (let i = 0; i < part.vertices; i++) {
      for (let j = 0; j < 3; j++) {
        pos[3 * i + j] = packed[7 * i + j] / 60000;
        normals[3 * i + j] = packed[7 * i + 3 + j] / 32767;
      }
      tone[i] = packed[7 * i + 6] / 3;
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.BufferAttribute(normals, 3));
    g.setAttribute("tone", new T.BufferAttribute(tone, 1));
    g.setIndex(new T.BufferAttribute(indices, 1));
    part.geometry = g;
  }
  return spec;
}

const vertexShader = `
attribute float tone;
varying vec3 N;
varying float ink;
varying vec3 P;
void main(){
  N=normalize(normalMatrix*normal);
  ink=tone;
  P=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader = `
varying vec3 N;
varying float ink;
varying vec3 P;
uniform float cut;
uniform vec3 lens;
uniform float pixel;
uniform float points;
float noise(vec2 coord) {
  return fract(52.982*fract(dot(coord,vec2(.06711056,.00583715))));
}
void main(){
  vec3 n=normalize(N);
  vec2 uv=gl_FragCoord.xy/pixel;
  float grain=noise(floor(gl_FragCoord.xy));
  float lamp=dot(n,normalize(vec3(-.45,.69,.57)));
  float sheen=pow(max(0.,dot(n,normalize(vec3(-.4,.48,.78)))),12.);
  float bounce=.18*max(0.,dot(n,normalize(vec3(.75,-.6,0.))));
  float rim=pow(1.-abs(n.z),3.);
  float l=clamp(.32+.47*lamp+sheen*.22+bounce+rim*.36,0.,1.);
  l=mix(.04+.2*l,l,ink);
  float screen=cos(2.1*uv.x+1.08*uv.y)*cos(2.1*uv.y-1.08*uv.x);
  l=clamp(l + (.12*screen+.27*(grain-.5))*(1.-abs(2.*l-1.)*.66),0.,1.);
  vec3 blue=vec3(.065,.235,.995);
  vec3 col=mix(vec3(.012,.038,.36),blue,smoothstep(.0,.42,l));
  col=mix(col,vec3(.95,.976,1.),smoothstep(.38,1.0,l));
  float scan=P.z+.25*P.x-cut;
  // A pale impression of the same mesh stays in place below the scan.
  if(scan<0.) col=mix(vec3(.973,.976,.988),col,.18);
  else if(scan<.005) col=blue;
  float reveal=1.-smoothstep(lens.z-2.,lens.z+2.,distance(uv,lens.xy));
  if(noise(floor(uv*1.2)) < max(reveal,points)) discard;
  gl_FragColor=vec4(col,1.);
}`;

// Sample each triangle by its area so tiny screw threads don't dominate the cloud.
function sampleSurface(g, material) {
  const coord = g.getAttribute("position"),
    ids = g.index.array;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    n = new T.Vector3();
  const xyz = [],
    seed = [];
  let state = 81173;
  const random = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < ids.length; i += 3) {
    a.fromBufferAttribute(coord, ids[i]);
    b.fromBufferAttribute(coord, ids[i + 1]).sub(a);
    c.fromBufferAttribute(coord, ids[i + 2]).sub(a);
    const count = Math.floor(n.crossVectors(b, c).length() * 32000 + random());
    for (let j = 0; j < count; j++) {
      const u = Math.sqrt(random()),
        w = random();
      n.copy(a)
        .addScaledVector(b, u * (1 - w))
        .addScaledVector(c, u * w);
      xyz.push(n.x, n.y, n.z);
      seed.push(random());
    }
  }
  const cloud = new T.BufferGeometry();
  cloud.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  cloud.setAttribute("seed", new T.Float32BufferAttribute(seed, 1));
  return new T.Points(cloud, material);
}

function particleInk(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
    attribute float seed;
    uniform float scatter, points, pixel;
    uniform vec3 lens;
    varying float alpha;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      float t=clamp(scatter*(.6+seed)+sin(points*3.14159)*.09,0.,1.);
      vec4 view=viewMatrix*p;
      view.x+=t*(.13+seed)*sin(6.*p.z+seed*2.+6.*t);
      view.y+=t*(seed-.3)*.62;
      gl_Position=projectionMatrix*view;
      gl_PointSize=pixel*(1.+seed*1.7);
      alpha=(.4+.52*seed)*(1.-scatter*.6);
    }`,
    fragmentShader: `
    varying float alpha;
    uniform vec3 lens;
    uniform float pixel,points;
    void main(){
      float reveal=1.-smoothstep(lens.z-2.,lens.z+2.,distance(gl_FragCoord.xy/pixel,lens.xy));
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.028,.16,.94,max(points,reveal)*alpha*(1.-smoothstep(.25,.5,d)));
    }
    `,
  });
}

export async function mount(host) {
  const viewport = host.querySelector(".viewer");
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const parts = await loadModel();
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-0.6, 0.6, 0.6, -0.6, 0.01, 12);
  const joints = {},
    links = {};
  const uniforms = {
    cut: { value: -1 },
    lens: { value: new T.Vector3(-100, -100, 0) },
    pixel: { value: 1 },
    points: { value: 0 },
    scatter: { value: 0 },
  };
  const surface = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    side: T.DoubleSide,
  });
  const root = new T.Group();
  scene.add(root);
  const guideMaterial = new T.LineDashedMaterial({
    color: 0x2344fe,
    dashSize: 0.009,
    gapSize: 0.008,
    transparent: true,
    opacity: 0.65,
  });
  const guide = new T.LineSegments(new T.BufferGeometry(), guideMaterial);
  scene.add(guide);
  const v = new T.Vector3(),
    clouds = [],
    particles = particleInk(uniforms);
  for (const part of parts) {
    const { pos, quat, name, parent, geometry } = part;
    const socket = new T.Group(),
      axis = new T.Group();
    socket.position.fromArray(pos);
    socket.quaternion.set(quat[1], quat[2], quat[3], quat[0]).normalize();
    (joints[parent] || root).add(socket);
    socket.add(axis);
    joints[name] = axis;
    const link = new T.Mesh(geometry, surface);
    axis.add(link);
    links[name] = link;
    const cloud = sampleSurface(geometry, particles);
    link.add(cloud);
    clouds.push(cloud);
  }
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const canvas = renderer.domElement;
  viewport.append(canvas);
  const lens = document.createElement("i");
  lens.className = "loupe";
  viewport.append(lens);
  let probe = null,
    radius = 0;
  const controls = host.querySelectorAll("[data-mode]");
  let frame,
    previous = 0,
    enabled = true,
    loaded = false,
    drag,
    spin = 0,
    angle = 0,
    depth = 0;
  let mode = "solid",
    explode = 0,
    dots = 0,
    entry = reduced.matches ? 1 : 0,
    scroll = 0,
    aspect = 1;
  const clamp = T.MathUtils.clamp;
  function wake() {
    if (!frame && enabled && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  function resize() {
    const w = viewport.clientWidth,
      h = viewport.clientHeight;
    if (!w || !h) return;
    aspect = w / h;
    uniforms.pixel.value = Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(uniforms.pixel.value);
    renderer.setSize(w, h, false);
    wake();
  }
  function draw(ms) {
    frame = null;
    if (!enabled || document.hidden) return;
    const still = reduced.matches;
    const dt = Math.min(0.045, (ms - previous) / 1000 || 0.016);
    previous = ms;
    let active = false;
    function approach(a, b, rate = 9) {
      if (still || Math.abs(a - b) < 0.001) return b;
      active = true;
      return a + (b - a) * (1 - Math.exp(-rate * dt));
    }
    angle = approach(angle, spin, 14);
    explode = approach(explode, mode === "explode" ? 1 : 0, 6);
    dots = approach(dots, mode === "points" ? 1 : 0);
    if (entry < 1) {
      entry = still ? 1 : Math.min(1, entry + dt * 1.55);
      active = true;
    }
    depth = approach(depth, still ? 0 : scroll, 12);
    uniforms.cut.value = -0.1 + (1 - entry) * 1.25;
    const scatter = T.MathUtils.smoothstep(depth, 0.12, 0.89);
    uniforms.points.value = Math.max(
      dots,
      T.MathUtils.smoothstep(depth, 0.1, 0.32),
    );
    uniforms.scatter.value = scatter;
    surface.visible = uniforms.points.value < 1;
    // The lens uses the same projected points as the full point view.
    const showing =
      probe && !drag && mode === "solid" && !still && scroll < 0.03;
    radius = approach(
      radius,
      showing ? Math.min(viewport.clientWidth * 0.115, 92) : 0,
      17,
    );
    const center = uniforms.lens.value;
    if (probe) center.set(probe.x, viewport.clientHeight - probe.y, radius);
    else center.z = radius;
    lens.style.transform =
      "translate3d(" +
      center.x +
      "px," +
      (viewport.clientHeight - center.y) +
      "px,0) scale(" +
      radius / 90 +
      ")";
    for (const cloud of clouds)
      cloud.visible = uniforms.points.value > 0 || radius > 0;
    const label = host.querySelector(".turn span");
    if (label)
      label.textContent =
        Math.abs(angle) < 0.01
          ? "Drag to rotate"
          : "Rotation " + (Math.round((angle * 180) / Math.PI) % 360) + "°";
    host.style.setProperty(
      "--rotation",
      ((angle + depth * 0.45) * 180) / Math.PI + "deg",
    );
    const arm = [
      0,
      0,
      -0.33 + 0.3 * depth,
      0,
      -2.23 + 0.18 * depth,
      0,
      1.48 + 0.19 * depth,
      0.34,
    ];
    for (let i = 1; i < 8; i++) joints["link" + i].rotation.z = arm[i];
    joints.left_finger.position.y = 0.035;
    joints.right_finger.position.y = 0.035;
    // Expand in world space, parallel to the plane of the arm.
    const offsets = [
      [0, 0, 0],
      [0, 0, 0.052],
      [0, 0, 0.115],
      [0, 0, 0.19],
      [-0.04, 0, 0.26],
      [0.076, 0, 0.215],
      [0.155, 0, 0.115],
      [0.2, 0, 0.05],
      [0.22, 0, -0.048],
      [0.19, 0, -0.13],
      [0.25, 0, -0.13],
    ];
    const endpoints = [];
    for (let i = 1; i < parts.length; i++) {
      const part = parts[i],
        mesh = links[part.name];
      if (explode === 0) {
        mesh.position.set(0, 0, 0);
        continue;
      }
      const world = mesh.parent.getWorldPosition(v);
      mesh.position.fromArray(offsets[i]).multiplyScalar(explode).add(world);
      mesh.parent.worldToLocal(mesh.position);
      if (explode > 0)
        endpoints.push(
          ...mesh.parent.getWorldPosition(v).toArray(),
          ...mesh.getWorldPosition(v).toArray(),
        );
    }
    guide.visible = explode > 0.03;
    if (guide.visible) {
      if (!guide.geometry.attributes.position)
        guide.geometry.setAttribute(
          "position",
          new T.Float32BufferAttribute(endpoints, 3),
        );
      else {
        guide.geometry.attributes.position.array.set(endpoints);
        guide.geometry.attributes.position.needsUpdate = true;
      }
      guide.computeLineDistances();
      guide.frustumCulled = false;
    }
    // The x axis points left in this camera. Keep the base planted through a turn.
    const a = angle + 0.59 + depth * 0.45;
    const focus = new T.Vector3(
      0.19 + 0.05 * explode,
      0,
      0.38 + 0.12 * explode,
    );
    camera.up.set(0, 0, 1);
    camera.position.set(3 * Math.sin(a), 3 * Math.cos(a), 1.05).add(focus);
    camera.lookAt(focus);
    const height = Math.max(0.895, 0.95 / aspect) * (1 + 0.32 * explode);
    camera.left = (-height * aspect) / 2;
    camera.right = -camera.left;
    camera.top = height / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (!loaded) {
      host.classList.add("ready");
      loaded = true;
    }
    if (active) wake();
  }
  function move(d) {
    spin += d;
    wake();
  }
  viewport.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    probe = null;
    wake();
    drag = { id: e.pointerId, x: e.clientX };
    viewport.setPointerCapture(e.pointerId);
  });
  viewport.addEventListener("pointermove", (e) => {
    if (!drag && e.pointerType === "mouse" && !reduced.matches) {
      const rect = viewport.getBoundingClientRect();
      probe = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      wake();
    }
    if (drag?.id !== e.pointerId) return;
    move((e.clientX - drag.x) * 0.009);
    drag.x = e.clientX;
  });
  viewport.addEventListener("pointerleave", () => {
    probe = null;
    wake();
  });
  viewport.addEventListener("lostpointercapture", () => (drag = null));
  viewport.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      move(e.key === "ArrowRight" ? 0.2 : -0.2);
    }
    if (e.key === "Home") {
      e.preventDefault();
      spin = 0;
      wake();
    }
  });
  for (const b of controls)
    b.addEventListener("click", () => {
      mode = b.dataset.mode;
      for (const c of controls) c.setAttribute("aria-pressed", String(c === b));
      wake();
    });
  host.querySelector(".reset").onclick = () => {
    spin = 0;
    controls[0].click();
  };
  new ResizeObserver(resize).observe(viewport);
  new IntersectionObserver((entries) => {
    enabled = entries.at(-1).isIntersecting;
    if (enabled) wake();
  }).observe(host);
  reduced.addEventListener("change", wake);
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    host.classList.replace("ready", "fallback");
    enabled = false;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    host.classList.remove("fallback");
    enabled = true;
    loaded = false;
    wake();
  });
  function update() {
    scroll = clamp(
      -host.closest(".intro").getBoundingClientRect().top / innerHeight,
      0,
      1,
    );
    wake();
  }
  addEventListener("scroll", update, { passive: true });
  update();
  resize();
}
