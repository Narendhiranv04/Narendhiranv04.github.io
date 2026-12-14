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

// View-space strip lights, soft occlusion at the joints and green floor bounce.
const vertexShader = `
attribute float tone;
varying float colorIndex;
varying vec3 N, P;
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  N=normalMatrix*normal;
  colorIndex=tone;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader = `
varying float colorIndex;
varying vec3 N,P;
uniform vec3 joints[6];
uniform float scan;
float strip(vec3 d,vec3 l,float s){
 return pow(max(0.,dot(d,normalize(l))),s);
}
void main(){
 vec3 n=normalize(N);
 vec3 r=reflect(vec3(0.,0.,-1.),n);
 vec3 key=normalize(vec3(-.55,.8,.5));
 float diffuse=.47+.465*dot(n,key);
 float fresnel=pow(1.-abs(n.z),3.);
 float ao=1.;
 for(int i=0;i<6;i++){
   vec3 delta=joints[i]-P;
   float dist=length(delta);
   float incidence=dot(normalize((viewMatrix*vec4(delta,0.)).xyz),n);
   ao*=1.-max(0.,incidence)*.7*(1.-smoothstep(.055,.21,dist));
 }
 float reflection=.42*strip(r,key,12.)+.85*strip(r,vec3(.74,.29,-.7),9.)+.44*strip(r,vec3(-.3,.22,-1.),14.);
 reflection+=.36*smoothstep(.955,.989,abs(r.x*.96+r.y*.28))*smoothstep(-.5,.3,r.z);
 float occlusion=.69+.31*smoothstep(0.,.07,P.z);
 float shadow=ao*occlusion;
 float dark=step(.58,colorIndex);
 vec3 shell=mix(vec3(.018,.021,.024)+vec3(.065,.072,.082)*diffuse,
   mix(vec3(.13,.14,.152),vec3(.99,.99,.99),diffuse),dark);
 vec3 rim=mix(vec3(.69,.55,1.),vec3(.81,1.,.38),smoothstep(-.65,.65,-n.x));
 vec3 color=(shell*.96+reflection*mix(.85,.68,dark)+fresnel*rim*.63)*shadow;
 color+=rim*pow(1.-abs(n.z),5.)*.32;
 float ground=max(0.,-n.y-.14);
 color+=vec3(.26,.34,.04)*ground*(.2+.8*shadow)*(.42+.58*dark);
 color+=vec3(.014)*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.067,.0058))))-.5);
 // A thin inspection plane cuts across the actual articulated surfaces.
 // Grid lines are in world space and stay registered as the wrist turns.
 float cut=P.x+.21*P.z-scan;
 float windowing=1.-smoothstep(.04,.126,abs(cut));
 vec3 grid=P*54.;
 vec3 line=abs(fract(grid-.5)-.5)/max(fwidth(grid),vec3(.0001));
 float lattice=1.-smoothstep(.05,.85,min(min(line.x,line.y),line.z));
 float edge=1.-smoothstep(.0008,.004+fwidth(cut),abs(cut));
 vec3 graphite=vec3(.07,.09,.09)+.21*reflection+.46*fresnel;
 vec3 signal=vec3(.79,1.,.34);
 color=mix(color,mix(graphite,signal,.53*lattice),.94*windowing);
 color=mix(color,signal,edge);
 gl_FragColor=vec4(color,1.);
}`;

function makeToken() {
  const side = 0.033,
    r = 0.006;
  const geometry = new T.BoxGeometry(2 * side, 2 * side, 2 * side, 18, 18, 18);
  const { position, normal } = geometry.attributes;
  const v = new T.Vector3(),
    core = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    core.copy(v).clampScalar(-side + r, side - r);
    v.sub(core).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
    core.addScaledVector(v, r);
    position.setXYZ(i, core.x, core.y, core.z);
  }
  // The forward (+Y) face of the cube is a screen. Planar local coordinates
  // keep the picture aligned as the base turns and the camera levels out.
  const material = new T.ShaderMaterial({
    uniforms: {
      film: { value: null },
      reveal: { value: 0 },
      frameRatio: { value: 16 / 9 },
    },
    vertexShader: `
      varying vec3 p,n;
      void main(){
        p=position/.033;
        n=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 p,n;
      uniform sampler2D film;
      uniform float reveal,frameRatio;
      float smoothEdge(float d){
        float width=max(.0015,fwidth(d)*.58);
        return 1.-smoothstep(-width,width,d);
      }
      void main(){
        vec3 face=abs(n);
        vec2 xy=face.z>.7?p.xy:face.x>.7?p.yz:vec2(-p.x,p.z);
        float d=1.;
        float angle=reveal*1.570796;
        for(int i=0;i<6;i++){
          float a=float(i)*.523599+angle;
          vec2 pt=abs(mat2(cos(a),sin(a),-sin(a),cos(a))*xy);
          d=min(d,max(pt.x-.077,pt.y-.575));
        }
        vec3 lime=vec3(.76,.98,.275);
        float polish=pow(max(0.,dot(normalize(n),normalize(vec3(.22,.85,.65)))),12.);
        float bevel=1.-pow(max(max(face.x,face.y),face.z),5.);
        vec3 col=vec3(.045,.052,.045)+.065*polish+.18*bevel;
        col+=.05*p.z+.024*(p.x+p.y);
        col=mix(col,lime,smoothEdge(d)*(1.-smoothstep(.0,.37,reveal)));
        if(n.y>.99){
          // Range marks rotate away as the film expands into the viewport.
          float radial=length(xy);
          float theta=atan(xy.y,xy.x)+reveal*1.65;
          float marks=smoothstep(.84,.99,cos(theta*48.));
          float rim=smoothEdge(abs(radial-.698)-.004);
          float ticks=marks*smoothEdge(abs(radial-.744)-.027);
          float visible=smoothstep(.004,.15,reveal)*(1.-smoothstep(.43,.81,reveal));
          col=mix(col,lime,visible*max(.54*rim,.82*ticks));
          vec2 uv=xy*vec2(1.,frameRatio)/1.54;
          float rect=max(abs(uv.x),abs(uv.y));
          float shutter=step(.001,reveal)*smoothEdge(rect-reveal*.501);
          float edge=smoothEdge(abs(rect-.50)-.003);
          vec3 picture=texture2D(film,uv+.5).rgb;
          float bars=step(.501,abs(uv.y*1.77778/frameRatio));
          col=mix(col,lime,.82*edge);
          col=mix(col,mix(picture,vec3(.094,.098,.09),bars),shutter);
        }
        gl_FragColor=vec4(col,1.);
      }`,
  });
  return new T.Mesh(geometry, material);
}

// A calibrated floor and target reticle share the cube's coordinate frame.
function makeFloor() {
  return new T.Mesh(
    new T.PlaneGeometry(12, 12),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: {
        target: { value: new T.Vector2() },
        fade: { value: 1 },
        pulse: { value: 0 },
      },
      vertexShader: `varying vec2 v;
    void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;
    uniform vec2 target;
    uniform float fade,pulse;
    void main(){
      vec2 delta=v-target;
      float r=length(delta);
      vec2 p=(fract(v*10.+.5)-.5);
      float pix=max(.0001,fwidth(r));
      float field=(1.-smoothstep(.005,.022,length(p)))*.58*smoothstep(-.85,.3,v.y)*(1.-smoothstep(.32,.78,length(v-vec2(.36,0.))));
      float ring=(1.-smoothstep(.0004,.0006+pix,abs(r-.107)))*.42;
      float ticks=(1.-smoothstep(.004,.006,abs(r-.126)))*step(.92,cos(atan(delta.y,delta.x)*48.))*.44;
      float echo=0.;
      for(int i=0;i<3;i++){
        float phase=clamp(pulse-.105*float(i),0.,1.);
        float dist=abs(r-.112-.51*phase);
        echo+=smoothstep(.0,.06,phase)*(1.-phase)*(1.-smoothstep(.0004,.001+pix,dist));
      }
      gl_FragColor=vec4(.78,1.,.43,max(max(field*.78,ring+ticks),echo*.65)*fade);
    }`,
    }),
  );
}

function shadowPlane(size, opacity) {
  return new T.Mesh(
    new T.PlaneGeometry(size, size),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 coord;
 void main(){coord=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 coord;
 void main(){gl_FragColor=vec4(.09,.13,.0,${opacity.toFixed(3)}*pow(max(0.,1.-length(coord)*2.),2.));}`,
    }),
  );
}

export async function mount(host, cue) {
  const spec = await loadModel();
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 15);
  camera.up.set(0, 0, 1);
  const centers = Array.from({ length: 6 }, () => new T.Vector3());
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { joints: { value: centers }, scan: { value: -1 } },
  });
  const joints = {},
    parts = [];
  for (const { pos, quat, name, parent, geometry } of spec) {
    const socket = new T.Group(),
      axis = new T.Group();
    socket.position.fromArray(pos);
    socket.quaternion.set(quat[1], quat[2], quat[3], quat[0]).normalize();
    (joints[parent] || scene).add(socket);
    socket.add(axis);
    const part = new T.Mesh(geometry, material);
    axis.add(part);
    parts.push(part);
    joints[name] = axis;
  }
  const cube = makeToken(),
    foot = shadowPlane(0.5, 0.9),
    shade = shadowPlane(0.29, 0.63),
    broad = shadowPlane(1.2, 0.26);
  foot.scale.y = 1.4;
  broad.position.x = 0.17;
  const floor = makeFloor();
  floor.position.z = -0.002;
  floor.renderOrder = -1;
  scene.add(floor, cube, foot, shade, broad);
  let projection = 1,
    screenAspect = 16 / 9,
    filmLoaded = false,
    travel = 0;
  new T.TextureLoader().load(
    document.querySelector("#rimor-video").poster,
    (texture) => {
      cube.material.uniforms.film.value = texture;
      filmLoaded = true;
      wake();
    },
  );
  let aspect = 1,
    frame = 0,
    visible = true,
    prev = 0,
    age = 0,
    ready = false;
  const still = matchMedia("(prefers-reduced-motion:reduce)");
  // Separate the visual meshes in world space. Leave all the joint
  // assemblies intact, so inverse kinematics still drives the open view.
  const spread = [
    [-0.2, 0, -0.18],
    [-0.2, 0, 0],
    [-0.12, 0, 0.13],
    [0, 0, 0.24],
    [0.16, 0, 0.24],
    [0.31, 0, 0.16],
    [0.4, 0, 0.05],
    [0.4, 0, -0.044],
    [0.4, 0, -0.138],
    [0.48, 0, -0.21],
    [0.32, 0, -0.21],
  ].map((v) => new T.Vector3(...v));
  const displacement = parts.map(() => new T.Vector3());
  const orientation = new T.Quaternion();
  const button = document.querySelector(".inspect");
  const svgNS = "http://www.w3.org/2000/svg";
  const guides = document.createElementNS(svgNS, "svg");
  guides.classList.add("guides");
  host.append(guides);
  const connectors = parts.slice(1).map((part, i) => {
    const line = document.createElementNS(svgNS, "line");
    const end = document.createElementNS(svgNS, "circle");
    end.setAttribute("r", "3");
    guides.append(line, end);
    return { line, end, parent: i === 9 ? 8 : i };
  });
  const input = { x: 0, y: 0, scroll: 0, hover: 0, spread: 0 };
  const setSpread = (value) => {
    input.spread = value;
    button.setAttribute("aria-pressed", String(!!value));
    button.querySelector("span").textContent = value ? "Assemble" : "Explode";
    host.classList.toggle("exploded", !!value);
    wake();
  };
  button.onclick = () => {
    cue(input.spread ? "close" : "open");
    setSpread(1 - input.spread);
  };
  function disassemble(amount) {
    parts.forEach((mesh, i) => {
      const u = T.MathUtils.smoothstep(amount, i * 0.035, 0.6 + i * 0.035);
      displacement[i].copy(spread[i]).multiplyScalar(u);
      mesh.parent.getWorldQuaternion(orientation).invert();
      mesh.position.copy(displacement[i]).applyQuaternion(orientation);
    });
  }
  function guidesAt(amount) {
    guides.style.opacity = T.MathUtils.smoothstep(amount, 0.13, 0.73);
    if (amount < 0.13) return;
    const w = host.clientWidth,
      h = host.clientHeight;
    const v = new T.Vector3(),
      base = new T.Vector3();
    connectors.forEach(({ line, end, parent }, i) => {
      const child = parts[i + 1].parent;
      child.getWorldPosition(base);
      if (i === 0) base.z = 0.14;
      if (i === 2 || i === 4)
        base.lerp(parts[parent].parent.getWorldPosition(v), 0.46);
      const project = (offset) => {
        v.copy(base).add(offset).project(camera);
        return [(0.5 + 0.5 * v.x) * w, (0.5 - 0.5 * v.y) * h];
      };
      const [x1, y1] = project(displacement[parent]);
      const [x2, y2] = project(displacement[i + 1]);
      for (const [key, value] of Object.entries({ x1, y1, x2, y2 }))
        line.setAttribute(key, value);
      end.setAttribute("cx", x2);
      end.setAttribute("cy", y2);
    });
  }
  const state = { ...input };
  const clamp = T.MathUtils.clamp;
  // Solve the two-link shoulder/elbow triangle in the rotating base plane.
  // The wrist cancels the pitch, keeping the fingers vertical over the token.
  function solve(x, h, yaw, opening, twist) {
    const dx = x - 0.088,
      dz = h + 0.235 - 0.333;
    const a = Math.hypot(0.0825, 0.316),
      b = Math.hypot(0.0825, 0.384);
    const elbow = Math.acos(
      clamp((dx * dx + dz * dz - a * a - b * b) / (2 * a * b), -1, 1),
    );
    const shoulder =
      Math.atan2(dx, dz) -
      Math.atan2(b * Math.sin(elbow), a + b * Math.cos(elbow)) -
      Math.atan2(0.0825, 0.316);
    const bend = elbow + Math.atan2(0.0825, 0.316) + Math.atan2(0.0825, 0.384);
    const q = [
      0,
      yaw,
      shoulder,
      0,
      -bend,
      0,
      shoulder + bend,
      -Math.PI / 4 - twist,
    ];
    for (let i = 1; i <= 7; i++) joints["link" + i].rotation.z = q[i];
    joints.left_finger.position.y = joints.right_finger.position.y = opening;
    for (const [i, id] of [
      "link1",
      "link2",
      "link4",
      "link6",
      "link7",
      "hand",
    ].entries())
      joints[id].getWorldPosition(centers[i]);
  }
  function wake() {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  function draw(t) {
    frame = 0;
    if (!visible || document.hidden) return;
    const dt = prev ? clamp((t - prev) * 0.001, 0, 0.08) : 0.016;
    prev = t;
    age += dt;
    const reduced = still.matches;
    let moving = false;
    for (const key in state) {
      const delta = input[key] - state[key];
      if (reduced || Math.abs(delta) < 0.0004) state[key] = input[key];
      else {
        if (key === "spread")
          state[key] += Math.sign(delta) * Math.min(Math.abs(delta), dt * 0.68);
        else state[key] += delta * (1 - Math.exp(-dt * 7.6));
        moving = true;
      }
    }
    const { x, y, scroll, hover } = state;
    const s = T.MathUtils.smoothstep;
    const separation = state.spread * (1 - s(travel, 0, 0.29));
    const scaleOut = s(separation, 0, 0.94);
    if (!reduced && input.spread !== state.spread && separation > 0) {
      cue("servo", 0.66);
      if (
        Math.floor(separation * 10) !==
        Math.floor((separation - dt * 0.68 * (input.spread ? 1 : -1)) * 10)
      )
        cue("tick", Math.floor(separation * 10));
    }
    const pick = reduced ? 1 : Math.max(s(age, 0.64, 2.15), s(travel, 0, 0.36));
    const open = reduced ? 0 : 1 - s(age, 0.4, 0.65);
    const z =
      0.034 +
      pick * (0.158 + 0.056 * hover + 0.053 * y + 0.01 * scroll) +
      0.083 * (reduced ? 0 : 1 - s(age, 0.02, 0.41));
    const extent = 0.59 + 0.069 * pick - 0.089 * x - 0.14 * scroll;
    const pan = -0.1 * pick + 0.32 * x - 0.39 * scroll;
    const twist = -0.16 + 0.81 * scroll + 0.21 * x;
    if (!reduced && travel < 0.02) {
      const speed = Math.hypot(input.x - x, input.y - y, input.hover - hover);
      if (speed > 0.05 || (age > 0.3 && age < 2.05))
        cue("servo", Math.min(0.85, speed + 0.18));
      if (age - dt < 0.63 && age >= 0.63) cue("dock");
    }
    // Pass the inspection light from the base to the tool as the arm wakes.
    const inspection = reduced ? 0 : hover;
    material.uniforms.scan.value = reduced
      ? -1
      : -0.29 +
        1.44 *
          (age < 2.2 ? s(age, 0.38, 2.2) : 1 - 0.27 * inspection + x * 0.22);
    floor.material.uniforms.pulse.value = reduced
      ? 0
      : age < 2.2
        ? (age - 0.58) * 0.83
        : hover * 1.25;
    solve(extent, z, pan, 0.033 + 0.007 * open, twist);
    cube.position.set(
      extent * Math.cos(pan),
      extent * Math.sin(pan),
      Math.min(z, 0.034 + pick * 2),
    );
    disassemble(separation);
    cube.position.x += 0.4 * scaleOut;
    cube.position.z -= 0.285 * scaleOut;
    cube.rotation.z = pan + twist + scaleOut * Math.PI;
    shade.position.set(cube.position.x, cube.position.y, 0);
    shade.scale.setScalar(0.72 + cube.position.z * 2.1);
    // Dolly toward the grip. Interpolate the view volume logarithmically
    // to keep the apparent speed even across a 30x change in magnification.
    const lock = s(travel, 0.11, 0.64);
    const zoom = s(travel, 0.18, 0.93);
    const show = s(travel, 0.56, 0.81);
    floor.material.uniforms.target.value.copy(cube.position);
    floor.material.uniforms.fade.value = (1 - lock) * (1 - scaleOut);
    cube.material.uniforms.reveal.value = filmLoaded ? show : 0;
    cube.material.uniforms.frameRatio.value = screenAspect;
    const startHeight =
      Math.max(0.885, 1.119 / aspect) * (1 + 0.035 * scroll + 0.05 * hover);
    const finalHeight = 0.05082 / screenAspect;
    const height =
      startHeight *
      (1 + 0.58 * scaleOut) *
      Math.pow(finalHeight / startHeight, zoom);
    const focus = new T.Vector3(
      0.345 + 0.089 * scaleOut,
      0,
      0.286 + scroll * 0.029 + 0.016 * hover,
    ).lerp(cube.position, lock);
    const sweep = Math.sin(Math.PI * s(travel, 0, 0.72));
    const ang =
      T.MathUtils.lerp(
        -0.18 + 0.085 * x - 0.7 * scroll,
        -cube.rotation.z,
        lock,
      ) -
      0.46 * sweep;
    const roll = 0.15 * sweep;
    camera.up.set(Math.sin(roll), 0, Math.cos(roll));
    camera.position
      .set(
        3 * Math.sin(ang),
        3 * Math.cos(ang),
        (1.02 + 0.12 * y) * (1 - lock) + 0.34 * sweep,
      )
      .add(focus);
    camera.lookAt(focus);
    camera.top = height * 0.5;
    camera.bottom = -camera.top;
    camera.right = height * aspect * projection * 0.5;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    guidesAt(separation);
    const location = cube.position.clone().project(camera);
    host.style.setProperty("--tool-x", (location.x + 1) * 50 + "%");
    host.style.setProperty("--tool-y", (1 - location.y) * 50 + "%");
    host.style.setProperty(
      "--lock",
      (1 - s(travel, 0.05, 0.36)) * (1 - scaleOut),
    );
    host.dataset.pose = [cube.position.x, cube.position.y, cube.position.z]
      .map((n, i) => "XYZ"[i] + " " + Math.round(n * 1000))
      .join("   ");
    if (!ready) {
      ready = true;
      host.classList.add("ready");
      button.hidden = false;
    }
    if (moving || (!reduced && age < 2.25)) wake();
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    aspect = w / h;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio * 1.25));
    renderer.setSize(w, h, false);
    wake();
  }
  host.append(renderer.domElement);
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    prev = 0;
    wake();
  }).observe(host);
  document.addEventListener("visibilitychange", wake);
  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    host.classList.remove("ready");
    button.hidden = true;
    ready = false;
  });
  renderer.domElement.addEventListener("webglcontextrestored", wake);
  host.addEventListener("pointermove", (e) => {
    if (still.matches || e.pointerType === "touch") return;
    const box = host.getBoundingClientRect();
    input.x = clamp((2 * (e.clientX - box.left)) / box.width - 1, -1, 1);
    input.y = clamp(1 - (2 * (e.clientY - box.top)) / box.height, -1, 1);
    input.hover = 1;
    wake();
  });
  host.addEventListener("pointerleave", () => {
    input.x = input.y = input.hover = 0;
    wake();
  });
  resize();
  return (progress, flight = 0, stretch = 1, ratio = 16 / 9) => {
    if (
      input.scroll === progress &&
      travel === flight &&
      projection === stretch &&
      screenAspect === ratio
    )
      return;
    if (flight > 0.3 && input.spread) setSpread(0);
    input.scroll = progress;
    travel = flight;
    projection = stretch;
    screenAspect = ratio;
    if (frame) cancelAnimationFrame(frame);
    // Match the scroll frame, including an immediate direction reversal.
    draw(performance.now());
  };
}
