import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { position, random } from "./engine.js";

const carColors = [0xffbe58, 0x5ce5ec, 0xeef5ff, 0xeef5ff, 0x95aeff, 0xf48977];
const point = (i) => [((i % 3) - 1) * 96, (Math.floor(i / 3) - 1) * 96];
const lights = (s) => (s.clear > 0 ? -1 : s.phase);
export function city(canvas, onPick) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!gl) return overhead(canvas, onPick);
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-250, 250, 220, -220, 1, 2000);
  const controls = new OrbitControls(camera, canvas);
  controls.minZoom = 0.76;
  controls.maxZoom = 3.4;
  controls.enablePan = false;
  controls.maxPolarAngle = 1.18;
  controls.minPolarAngle = 0.001;
  const sun = new T.DirectionalLight(0xffedd5, 2.3);
  sun.position.set(-200, 350, 220);
  scene.add(sun, new T.HemisphereLight(0xe2f6ff, 0x7791b4, 1.72));
  const rng = random(816),
    blocks = [];
  const box = (x, y, z, w, h, d, color) =>
    blocks.push({ x, y, z, w, h, d, color });
  const pick = (arr) => arr[Math.floor(arr.length * rng())];
  // A diorama on a floating plinth. The 3D geometry uses the simulation's metres.
  box(0, -5, 0, 384, 9, 384, 0x20354c);
  box(0, -0.75, 0, 384, 1, 384, 0x253548);
  for (let i = -1; i <= 1; i++) {
    const r = i * 96;
    for (let p = -188; p <= 188; p += 8) {
      if (Math.abs(p - Math.round(p / 96) * 96) < 9 && Math.abs(p) < 145)
        continue;
      box(r, 0.01, p, 0.33, 0.1, 4, 0x8ba2b3);
      box(p, 0.01, r, 4, 0.1, 0.33, 0x8ba2b3);
    }
    for (const s of [-1, 1]) {
      box(r + s * 7.6, 0.04, 0, 0.36, 0.1, 384, 0x9aafbe);
      box(0, 0.04, r + s * 7.6, 384, 0.1, 0.36, 0x9aafbe);
    }
  }
  for (let n = 0; n < 9; n++) {
    const [x, z] = point(n);
    for (const side of [-1, 1])
      for (let stripe = -3; stripe <= 3; stripe++) {
        box(x + side * 9, 0.1, z + stripe * 1.95, 2.4, 0.1, 0.85, 0xb2c7d1);
        box(x + stripe * 1.95, 0.1, z + side * 9, 0.85, 0.1, 2.4, 0xb2c7d1);
      }
  }
  function tree(x, z) {
    const h = 3 + rng() * 4;
    box(x, 2, z, 1, 3, 1, 0x524a48);
    box(
      x,
      3 + h * 0.4,
      z,
      4,
      h,
      4,
      pick([0x207769, 0x288376, 0x379784, 0x3e8d71]),
    );
    box(x, 3 + h * 0.85, z, 2.8, h * 0.4, 2.8, 0x47a68a);
  }
  function tower(x, z, h, w, d) {
    const wall = pick([0x476581, 0x54718e, 0x435f7a, 0x60798f, 0x375c78]);
    box(x, h / 2 + 1, z, w, h, d, wall);
    box(x, h + 1, z, w + 0.8, 1, d + 0.8, 0x95adbf);
    box(x + 1, h + 2.2, z, w * 0.43, 2.3, d * 0.44, 0x67859a);
    if (h > 32) box(x, h + 6, z, 0.65, 8, 0.65, 0xb6d1de);
    for (let k = 4; k < h; k += 4) {
      const glass = pick([0x29445f, 0x2a4e69, 0x31617c, 0x35627c, 0x81bac7]);
      box(x, k, z, w + 0.22, 1.9, d + 0.22, glass);
      if (rng() > 0.36)
        box(
          x + w * 0.18,
          k,
          z + d / 2 + 0.18,
          w * 0.26,
          1.45,
          0.25,
          pick([0xffc788, 0x8be3de]),
        );
    }
  }
  for (const x of [-144, -48, 48, 144])
    for (const z of [-144, -48, 48, 144]) {
      box(x, 0.14, z, 79, 0.7, 79, 0x7791a0);
      box(x, 0.6, z, 71, 0.6, 71, 0x365e60);
      const park =
        (x === -48 && z === 48) ||
        (x === 144 && z === -48) ||
        (x === -144 && z === -144);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const u = x + i * 22,
            v = z + j * 22;
          if (park || rng() < 0.21) {
            if (!i && !j && park) box(x, 1, z, 23, 0.4, 16, 0x2ca1b1);
            else {
              tree(u - 4, v + 3);
              tree(u + 4, v - 5);
            }
          } else {
            const tall = z < 0 && rng() > 0.57;
            tower(
              u,
              v,
              Math.floor(6 + rng() * 16 + (tall ? 25 : 0)),
              13 + rng() * 6,
              13 + rng() * 6,
            );
          }
        }
      for (let p = -30; p <= 30; p += 15) {
        tree(x + p, z + 34);
        tree(x - 34, z + p);
      }
      if (park) box(x, 1, z - 12, 67, 0.16, 2.8, 0x94b4a4);
    }
  const geom = new T.BoxGeometry(),
    temp = new T.Object3D(),
    color = new T.Color();
  function group(max, lit = true) {
    const g = new T.InstancedMesh(
      geom,
      lit ? new T.MeshLambertMaterial() : new T.MeshBasicMaterial(),
      max,
    );
    g.frustumCulled = false;
    scene.add(g);
    return g;
  }
  function put(g, i, x, y, z, w, h, d, c) {
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    g.setMatrixAt(i, temp.matrix);
    g.setColorAt(i, color.setHex(c));
  }
  const fixed = group(blocks.length);
  blocks.forEach(({ x, y, z, w, h, d, color }, i) =>
    put(fixed, i, x, y, z, w, h, d, color),
  );
  const cars = group(1600),
    lamps = group(36, false),
    beacons = group(10, false);
  const ring = new T.Mesh(
    new T.RingGeometry(12, 12.9, 52),
    new T.MeshBasicMaterial({ color: 0x68fbe1, side: T.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const y = Math.max(187, (253 * h) / w);
    camera.left = (-y * w) / h;
    camera.right = (y * w) / h;
    camera.top = y;
    camera.bottom = -y;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(canvas);
  size();
  function reset(top = false) {
    camera.position.set(...(top ? [0, 600, 1] : [205, 505, 480]));
    camera.zoom = top ? 0.84 : 1;
    camera.updateProjectionMatrix();
    controls.update();
  }
  reset();
  let down;
  canvas.addEventListener(
    "pointerdown",
    (e) => (down = [e.clientX, e.clientY]),
  );
  canvas.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5)
      return;
    const rect = canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    const p = new T.Vector3();
    ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), p);
    for (let i = 0; i < 9; i++) {
      const [x, z] = point(i);
      if (Math.hypot(x - p.x, z - p.z) < 22) onPick(i);
    }
  });
  function render(sim, fraction, id) {
    let count = 0,
      flash = 0;
    for (const road of sim.roads)
      road.cells.forEach((v, i) => {
        if (!v) return;
        const [x, z] = position(
          road.id,
          i - (v.stopped || i === 0 ? 0 : 1 - fraction),
        );
        const a = road.axis;
        put(
          cars,
          count++,
          x,
          1.16,
          z,
          a ? 2.4 : 4.65,
          1.85,
          a ? 4.65 : 2.4,
          v.ambulance ? 0xffffff : carColors[v.id % 6],
        );
        put(
          cars,
          count++,
          x,
          2.24,
          z,
          a ? 2 : 2.7,
          0.63,
          a ? 2.7 : 2,
          v.ambulance ? 0xff405e : 0x345168,
        );
        if (v.ambulance)
          put(
            beacons,
            flash++,
            x,
            3.45,
            z,
            3,
            2.2,
            3,
            sim.t % 2 ? 0xff2441 : 0x309bff,
          );
      });
    let k = 0;
    for (const s of sim.signals) {
      const [x, z] = point(s.id);
      for (const sign of [-1, 1]) {
        put(
          lamps,
          k++,
          x + sign * 11,
          1,
          z - sign * 3.5,
          1.65,
          1.1,
          5.7,
          lights(s) === 0 ? 0x2affae : 0xff5566,
        );
        put(
          lamps,
          k++,
          x + sign * 3.5,
          1,
          z + sign * 11,
          5.7,
          1.1,
          1.65,
          lights(s) === 1 ? 0x2affae : 0xff5566,
        );
      }
    }
    cars.count = count;
    beacons.count = flash;
    for (const g of [lamps, cars, beacons]) {
      g.instanceMatrix.needsUpdate = true;
      if (g.instanceColor) g.instanceColor.needsUpdate = true;
    }
    const [x, z] = point(id);
    ring.position.set(x, 1.1, z);
    controls.update();
    renderer.render(scene, camera);
  }
  return { render, reset, is3d: true };
}

// Hardware without WebGL2 gets an interactive plan view of the same live model.
function overhead(canvas, onPick) {
  const ctx = canvas.getContext("2d");
  const scale = () =>
    Math.min(canvas.clientWidth, canvas.clientHeight - 86) / 402;
  canvas.onclick = (e) => {
    const x = (e.offsetX - canvas.clientWidth / 2) / scale(),
      z = (e.offsetY - canvas.clientHeight / 2 - 13.5) / scale();
    for (let i = 0; i < 9; i++) {
      const [u, v] = point(i);
      if (Math.hypot(u - x, v - z) < 24) onPick(i);
    }
  };
  function render(sim, f, id) {
    canvas.width = canvas.clientWidth * 2;
    canvas.height = canvas.clientHeight * 2;
    ctx.translate(canvas.width / 2, canvas.height / 2 + 27);
    ctx.scale(scale() * 2, scale() * 2);
    function rect(x, z, w, h, c) {
      ctx.fillStyle = c;
      ctx.fillRect(x - w / 2, z - h / 2, w, h);
    }
    rect(0, 0, 384, 384, "#26364b");
    for (const x of [-144, -48, 48, 144])
      for (const z of [-144, -48, 48, 144]) {
        rect(x, z, 79, 79, "#406464");
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++)
            rect(
              x + 22 * i,
              z + 22 * j,
              17,
              17,
              (i + j) % 2 ? "#738da4" : "#506f89",
            );
      }
    for (const s of sim.signals) {
      const [x, z] = point(s.id);
      if (id === s.id) {
        ctx.strokeStyle = "#84fce0";
        ctx.strokeRect(x - 14, z - 14, 28, 28);
      }
      for (const n of [-1, 1]) {
        rect(
          x + n * 10,
          z - n * 3,
          2,
          6,
          lights(s) === 0 ? "#35fca1" : "#fe5566",
        );
        rect(
          x + n * 3,
          z + n * 10,
          6,
          2,
          lights(s) === 1 ? "#35fca1" : "#fe5566",
        );
      }
    }
    for (const r of sim.roads)
      r.cells.forEach((v, i) => {
        if (!v) return;
        const [x, z] = position(r.id, i);
        rect(
          x,
          z,
          r.axis ? 2.7 : 4.8,
          r.axis ? 4.8 : 2.7,
          v.ambulance
            ? "#ff3355"
            : "#" + carColors[v.id % 6].toString(16).padStart(6, "0"),
        );
      });
  }
  return { render, reset() {}, is3d: false };
}
