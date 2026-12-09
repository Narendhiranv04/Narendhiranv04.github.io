import * as THREE from "./assets/vendor/three.module.min.js";

/** Original procedural manipulator. Poses illustrate the research narrative;
 *  they are art direction, not a benchmark or a physical robot controller. */
export function createRobotScene(container, initiallyPaused = false) {
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, innerWidth < 761 ? 1.5 : 1.8),
  );
  renderer.setClearColor(0x101212, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.4;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
  const world = new THREE.Group();
  scene.add(world);
  scene.add(new THREE.HemisphereLight(0xe8f3df, 0x303a35, 2.8));
  const key = new THREE.DirectionalLight(0xfff0d8, 4.8);
  key.position.set(-3, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -5;
  key.shadow.camera.right = 5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -5;
  key.shadow.normalBias = 0.025;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xbacdd7, 2.6);
  fill.position.set(5, 3, -4);
  scene.add(fill);
  const accentLight = new THREE.PointLight(0xff7040, 9, 7, 2);
  accentLight.position.set(-2, 1.5, 2);
  scene.add(accentLight);
  const ceramic = new THREE.MeshStandardMaterial({
    color: 0xd6dbd0,
    metalness: 0.3,
    roughness: 0.26,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x212927,
    metalness: 0.72,
    roughness: 0.28,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: 0x79847b,
    metalness: 0.8,
    roughness: 0.25,
  });
  const rubber = new THREE.MeshStandardMaterial({
    color: 0x141a18,
    roughness: 0.8,
  });
  const orange = new THREE.MeshStandardMaterial({
    color: 0xff7845,
    emissive: 0xeb5022,
    emissiveIntensity: 0.3,
    metalness: 0.4,
    roughness: 0.3,
  });
  const lineMaterial = new THREE.LineBasicMaterial({
    color: 0x87947e,
    transparent: true,
    opacity: 0.28,
  });
  const mesh = (geometry, material, parent, x = 0, y = 0, z = 0) => {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.castShadow = true;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  };
  const cylinder = (r1, r2, height, material, parent, y = 0) =>
    mesh(
      new THREE.CylinderGeometry(r1, r2, height, 48),
      material,
      parent,
      0,
      y,
    );
  function ring(radius, tube, material, parent, y = 0) {
    const part = mesh(
      new THREE.TorusGeometry(radius, tube, 8, 96),
      material,
      parent,
      0,
      y,
    );
    part.rotation.x = Math.PI / 2;
    return part;
  }
  const platform = new THREE.Group();
  world.add(platform);
  cylinder(
    2.35,
    2.4,
    0.1,
    new THREE.MeshStandardMaterial({
      color: 0x1c2420,
      metalness: 0.5,
      roughness: 0.65,
    }),
    platform,
    -0.07,
  );
  ring(2.31, 0.008, metal, platform, -0.008);
  ring(1.92, 0.003, metal, platform, -0.005);
  // Fine radial calibration marks make the platform read as an instrument.
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2,
      r = i % 8 === 0 ? 2.12 : 2.22;
    const points = [
      new THREE.Vector3(Math.cos(a) * r, 0.001, Math.sin(a) * r),
      new THREE.Vector3(Math.cos(a) * 2.29, 0.001, Math.sin(a) * 2.29),
    ];
    platform.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        lineMaterial,
      ),
    );
  }
  const grid = new THREE.GridHelper(4.1, 20, 0x52604c, 0x3c4938);
  grid.position.y = -0.005;
  grid.material.transparent = true;
  grid.material.opacity = 0.22;
  platform.add(grid);
  const base = new THREE.Group();
  base.position.set(0.35, 0.01, 0);
  world.add(base);
  cylinder(0.48, 0.55, 0.13, metal, base, 0.065);
  cylinder(0.39, 0.43, 0.12, dark, base, 0.18);
  cylinder(0.35, 0.37, 0.34, ceramic, base, 0.39);
  cylinder(0.36, 0.36, 0.04, dark, base, 0.54);
  ring(0.363, 0.016, orange, base, 0.52);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const bolt = mesh(
      new THREE.CylinderGeometry(0.037, 0.037, 0.025, 6),
      dark,
      base,
      Math.cos(a) * 0.46,
      0.14,
      Math.sin(a) * 0.46,
    );
  }
  const yaw = new THREE.Group();
  yaw.position.y = 0.58;
  base.add(yaw);
  function joint(parent, radius = 0.24) {
    const body = cylinder(radius, radius, 0.48, dark, parent);
    body.rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      const cap = cylinder(radius * 0.92, radius * 0.92, 0.06, ceramic, parent);
      cap.rotation.x = Math.PI / 2;
      cap.position.z = side * 0.255;
      const face = cylinder(radius * 0.63, radius * 0.63, 0.065, metal, parent);
      face.rotation.x = Math.PI / 2;
      face.position.z = side * 0.285;
      const center = cylinder(
        radius * 0.26,
        radius * 0.26,
        0.069,
        dark,
        parent,
      );
      center.rotation.x = Math.PI / 2;
      center.position.z = side * 0.302;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const bolt = mesh(
          new THREE.CylinderGeometry(0.015, 0.015, 0.016, 6),
          dark,
          parent,
          Math.cos(a) * radius * 0.77,
          Math.sin(a) * radius * 0.77,
          side * 0.294,
        );
        bolt.rotation.x = Math.PI / 2;
      }
    }
  }
  function link(parent, length, radius) {
    const profile = [
      new THREE.Vector2(radius * 0.7, 0),
      new THREE.Vector2(radius, 0.09),
      new THREE.Vector2(radius * 1.07, 0.22),
      new THREE.Vector2(radius * 0.83, length - 0.28),
      new THREE.Vector2(radius * 0.7, length - 0.09),
      new THREE.Vector2(radius * 0.45, length),
    ];
    mesh(new THREE.LatheGeometry(profile, 48), ceramic, parent);
    mesh(
      new THREE.BoxGeometry(radius * 0.8, length * 0.58, 0.025),
      metal,
      parent,
      0,
      length * 0.51,
      radius * 0.92,
    );
    mesh(
      new THREE.BoxGeometry(radius * 0.18, length * 0.39, 0.028),
      dark,
      parent,
      0,
      length * 0.5,
      radius * 0.96,
    );
    const cablePath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.06, -radius),
      new THREE.Vector3(0.04, length * 0.3, -radius * 1.5),
      new THREE.Vector3(0.04, length * 0.7, -radius * 1.45),
      new THREE.Vector3(0, length - 0.08, -radius * 0.8),
    ]);
    mesh(
      new THREE.TubeGeometry(cablePath, 20, 0.035, 8, false),
      rubber,
      parent,
    );
  }
  const shoulder = new THREE.Group();
  yaw.add(shoulder);
  joint(shoulder, 0.29);
  link(shoulder, 1.52, 0.235);
  const elbow = new THREE.Group();
  elbow.position.y = 1.52;
  shoulder.add(elbow);
  joint(elbow, 0.245);
  link(elbow, 1.34, 0.19);
  const wrist = new THREE.Group();
  wrist.position.y = 1.34;
  elbow.add(wrist);
  joint(wrist, 0.185);
  cylinder(0.155, 0.19, 0.37, ceramic, wrist, 0.2);
  cylinder(0.16, 0.16, 0.08, dark, wrist, 0.4);
  ring(0.16, 0.012, orange, wrist, 0.405);
  const gripper = new THREE.Group();
  gripper.position.y = 0.5;
  wrist.add(gripper);
  mesh(new THREE.BoxGeometry(0.42, 0.13, 0.25), metal, gripper);
  const fingers = [-1, 1].map((side) => {
    const finger = new THREE.Group();
    finger.position.x = side * 0.17;
    gripper.add(finger);
    mesh(new THREE.BoxGeometry(0.065, 0.28, 0.1), dark, finger, 0, 0.16, 0);
    mesh(
      new THREE.BoxGeometry(0.1, 0.09, 0.12),
      rubber,
      finger,
      -side * 0.02,
      0.32,
      0,
    );
    return finger;
  });
  const target = mesh(
    new THREE.BoxGeometry(0.29, 0.29, 0.29),
    orange,
    world,
    -1.2,
    0.17,
    0.75,
  );
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(target.geometry),
    new THREE.LineBasicMaterial({ color: 0xffd3a5 }),
  );
  target.add(edges);
  const targetRing = ring(0.42, 0.006, orange, world, 0.012);
  targetRing.position.x = -1.2;
  targetRing.position.z = 0.75;
  const obstacle = mesh(
    new THREE.BoxGeometry(0.46, 0.6, 0.46),
    dark,
    world,
    -0.6,
    0.3,
    0.18,
  );
  const obstacleEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(obstacle.geometry),
    new THREE.LineBasicMaterial({
      color: 0x8f9d87,
      transparent: true,
      opacity: 0.3,
    }),
  );
  obstacle.add(obstacleEdges);
  // A dotted task-space path is intentionally schematic.
  const pathPoints = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    pathPoints.push(
      new THREE.Vector3(
        -1.2 + 1.8 * t,
        0.18 + Math.sin(t * Math.PI) * 1.15,
        0.75 - 0.8 * t,
      ),
    );
  }
  const pathGeometry = new THREE.BufferGeometry().setFromPoints(pathPoints);
  const path = new THREE.Line(
    pathGeometry,
    new THREE.LineDashedMaterial({
      color: 0xe48a58,
      dashSize: 0.045,
      gapSize: 0.04,
      transparent: true,
      opacity: 0.65,
    }),
  );
  path.computeLineDistances();
  world.add(path);
  const pointsGeo = new THREE.BufferGeometry();
  const pointPositions = [];
  // Deterministic scene samples, not synthetic research results.
  for (let i = 0; i < 140; i++) {
    const a = i * 2.399963,
      r = 0.55 + ((i % 13) / 13) * 1.45;
    pointPositions.push(
      Math.cos(a) * r,
      0.02 + (i % 7) * 0.018,
      Math.sin(a) * r,
    );
  }
  pointsGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(pointPositions, 3),
  );
  const samples = new THREE.Points(
    pointsGeo,
    new THREE.PointsMaterial({
      color: 0xa0b391,
      size: 0.018,
      transparent: true,
      opacity: 0.5,
    }),
  );
  world.add(samples);
  let paused = initiallyPaused,
    progress = 0,
    current = 0,
    raf = 0,
    visible = true,
    disposed = false,
    dirty = true,
    lastFrame = 0;
  let pointerX = 0,
    pointerY = 0,
    time = 0;
  const poses = [
    { s: -0.38, e: 1.65, w: 0.85, y: -0.2, c: 0 },
    { s: 0.3, e: 1.33, w: 1.2, y: -0.6, c: 0.24 },
    { s: -0.68, e: 1.95, w: 1.25, y: 0.35, c: -0.22 },
    { s: 0.65, e: 1.05, w: 1.25, y: -0.08, c: 0.12 },
  ];
  function resize() {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    dirty = true;
    wake();
  }
  function update(delta) {
    if (!paused) {
      time += delta;
      current += (progress - current) * Math.min(1, delta * 5);
    }
    const p = current;
    const part = Math.min(2, Math.floor(p * 3)),
      t = p * 3 - part,
      smooth = t * t * (3 - 2 * t);
    const a = poses[part],
      b = poses[part + 1],
      lerp = (key) => THREE.MathUtils.lerp(a[key], b[key], smooth);
    shoulder.rotation.z = lerp("s") + Math.sin(time * 0.55) * 0.018;
    elbow.rotation.z = lerp("e");
    wrist.rotation.z = lerp("w");
    yaw.rotation.y = lerp("y");
    world.rotation.y = lerp("c");
    const mobile = innerWidth < 761;
    const cameraAngle = pointerX * 0.06;
    camera.position.set(
      5.1 + cameraAngle - Math.sin(p * Math.PI) * 0.65,
      3.7 + pointerY * 0.1 + Math.sin(p * Math.PI) * 0.35,
      7.6 - Math.sin(p * Math.PI) * 0.45,
    );
    camera.lookAt(mobile ? -0.05 : -0.55, 1.5, 0);
    camera.fov = mobile ? 39 : 34;
    camera.updateProjectionMatrix();
    target.rotation.y =
      0.2 + Math.sin(time * 0.3) * 0.12 * (1 - Math.min(1, p / 0.8));
    target.position.y = 0.17 + Math.max(0, (p - 0.87) / 0.13) * 0.5;
    const rearrange = Math.max(0, (p - 0.5) / 0.5);
    obstacle.position.x = -0.6 + rearrange * 1.9;
    obstacle.position.z = 0.18 + Math.sin(rearrange * Math.PI / 2) * 1.1;
    path.material.opacity = 0.25 + Math.sin(p * Math.PI) * 0.5;
    samples.material.opacity = 0.2 + Math.sin(p * Math.PI) * 0.4;
    // Solve the final planar reach so the gripper actually meets the target.
    const blend = THREE.MathUtils.smoothstep(p, 0.68, 0.86);
    const reachX = -Math.hypot(1.55, 0.75),
      reachY = target.position.y + 0.82 - 0.59;
    const elbowAngle = Math.acos(
      THREE.MathUtils.clamp(
        (reachX * reachX + reachY * reachY - 1.52 ** 2 - 1.34 ** 2) /
          (2 * 1.52 * 1.34),
        -1,
        1,
      ),
    );
    const shoulderAngle =
      Math.atan2(reachY, reachX) -
      Math.atan2(
        1.34 * Math.sin(elbowAngle),
        1.52 + 1.34 * Math.cos(elbowAngle),
      ) -
      Math.PI / 2;
    shoulder.rotation.z = THREE.MathUtils.lerp(
      shoulder.rotation.z,
      shoulderAngle,
      blend,
    );
    elbow.rotation.z = THREE.MathUtils.lerp(
      elbow.rotation.z,
      elbowAngle,
      blend,
    );
    wrist.rotation.z = THREE.MathUtils.lerp(
      wrist.rotation.z,
      Math.PI - shoulderAngle - elbowAngle,
      blend,
    );
    yaw.rotation.y = THREE.MathUtils.lerp(
      yaw.rotation.y,
      Math.atan2(0.75, 1.55),
      blend,
    );
    fingers.forEach((finger, i) => {
      finger.position.x =
        (i === 0 ? -1 : 1) *
        (0.24 - THREE.MathUtils.smoothstep(p, 0.82, 0.87) * 0.06);
    });
    renderer.render(scene, camera);
  }
  function render(now) {
    raf = 0;
    if (disposed || !visible || document.hidden) return;
    const delta = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
    lastFrame = now;
    if (!paused || dirty) {
      update(delta);
      dirty = false;
    }
    if (!paused) raf = requestAnimationFrame(render);
  }
  function wake() {
    if (!raf && !disposed && visible && !document.hidden) {
      lastFrame = performance.now();
      raf = requestAnimationFrame(render);
    }
  }
  const observer = new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      if (visible) wake();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    { threshold: 0 },
  );
  observer.observe(container);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  const onPointer = (event) => {
    if (!paused && event.pointerType === "mouse") {
      pointerX = event.clientX / innerWidth - 0.5;
      pointerY = event.clientY / innerHeight - 0.5;
    }
  };
  addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else wake();
  });
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    disposed = true;
    cancelAnimationFrame(raf);
    container.classList.remove("webgl-ready");
    renderer.domElement.style.display = "none";
  });
  resize();
  update(0);
  container.classList.add("webgl-ready");
  wake();
  return {
    setProgress(value) {
      progress = value;
      if (!paused) wake();
    },
    setPaused(value) {
      paused = value;
      dirty = true;
      cancelAnimationFrame(raf);
      raf = 0;
      wake();
    },
  };
}
