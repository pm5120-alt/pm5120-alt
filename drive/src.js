import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import letters from "./name.json";
import { init, islandPhysics, step } from "./physics.mjs";
import { remapClamp } from "./maths.mjs";
async function start() {
  await init();
  const host = document.createElement("div"),
    ui = host.attachShadow({ mode: "open" });
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false }),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.12, 195);
  const pi = Math.PI,
    sin = Math.sin,
    cos = Math.cos,
    clamp = T.MathUtils.clamp;
  let seed = 91;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ink = 0x172742,
    white = 0xfff5d9,
    red = 0xff4931,
    gold = 0xffb300,
    wood = 0xb86a41;
  const cube = new T.BoxGeometry(),
    rock = new T.DodecahedronGeometry(1),
    materials = new Map();
  function mat(color) {
    if (typeof color === "object") return color;
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          flatShading: true,
          roughness: 0.86,
        }),
      );
    return materials.get(color);
  }
  function put(parent, obj, x, y, z) {
    parent.add(obj);
    obj.position.set(x, y, z);
    return obj;
  }
  function group(parent = scene, x = 0, y = 0, z = 0) {
    return put(parent, new T.Group(), x, y, z);
  }
  function mesh(p, geo, c, x, y, z) {
    const o = put(p, new T.Mesh(geo, mat(c)), x, y, z);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  function box(p, c, x, y, z, w, h, d, r = 0) {
    const o = mesh(
      p,
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : cube,
      c,
      x,
      y,
      z,
    );
    if (!r) o.scale.set(w, h, d);
    return o;
  }
  function cyl(p, c, x, y, z, r, h, t = r, n = 12) {
    return mesh(p, new T.CylinderGeometry(t, r, h, n), c, x, y, z);
  }
  function gem(p, c, x, y, z, w, h = w, d = w) {
    let a = mesh(p, rock, c, x, y, z);
    a.scale.set(w, h, d);
    a.rotation.y = rand() * 6;
    return a;
  }
  function label(p, text, x, y, z, w, h, bg = ink, fg = "#fff7dc") {
    const a = document.createElement("canvas");
    a.width = 1024;
    a.height = Math.round((1024 * h) / w);
    const ctx = a.getContext("2d");
    ctx.fillStyle = "#" + bg.toString(16).padStart(6, "0");
    ctx.fillRect(0, 0, a.width, a.height);
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 " + Math.floor(a.height * 0.62) + "px Arial";
    ctx.fillText(text, 512, a.height * 0.54, 946);
    const map = new T.CanvasTexture(a);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return mesh(
      p,
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map }),
      x,
      y,
      z,
    );
  }
  // The horizon is visible from the chase camera. Keep the sky centered on it.
  scene.fog = new T.Fog(0xfff3d4, 24, 92);
  const skyDome = new T.Mesh(
    new T.SphereGeometry(165, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: new T.Color(0x53baff) },
        horizon: { value: scene.fog.color },
      },
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 dir;
uniform vec3 zenith,horizon;
void main(){
 vec3 d=normalize(dir);
 gl_FragColor=vec4(mix(horizon,zenith,smoothstep(-.035,.34,d.y)),1.);
 #include <colorspace_fragment>
}`,
    }),
  );
  scene.add(skyDome);
  const clouds = new T.Group();
  scene.add(clouds);
  const cloudMat = new T.MeshBasicMaterial({ color: 0xfffdf4, fog: false });
  const cloudMesh = new T.InstancedMesh(rock, cloudMat, 90);
  const puff = new T.Object3D();
  for (let i = 0; i < 90; i++) {
    const n = Math.floor(i / 5),
      a = 0.35 + n * 2.4 + ((i % 5) - 2) * 0.052;
    puff.position.set(
      100 * cos(a),
      9 + 7 * (1 + sin(n * 7.42)) + 2 * cos((i % 5) - 2),
      100 * sin(a),
    );
    puff.scale.set(7, 2 + 2 * (1 + cos((i % 5) - 2)), 6);
    puff.updateMatrix();
    cloudMesh.setMatrixAt(i, puff.matrix);
  }
  clouds.add(cloudMesh);
  const sky = new T.HemisphereLight(0xfff8ef, 0xb9caff, 1.87);
  scene.add(sky);
  const sun = put(scene, new T.DirectionalLight(0xffefce, 2.24), -16, 28, 12);
  scene.add(sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
    near: 1,
    far: 90,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.022;
  sun.shadow.bias = -0.00017;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  function slab(color, x, y, z, w, d) {
    const o = box(scene, color, x, y - 0.08, z, w, 0.16, d);
    o.castShadow = false;
    return o;
  }
  slab(0x28c6d2, 0, -0.56, 0, 460, 220);
  for (let i = 0; i < 1050; i++) {
    let x = rand() * 110 - 55,
      z = rand() * 90 - 35;
    if (Math.abs(x) < 34 && z > -11 && z < 35) continue;
    slab(
      [0x59dedd, 0x95f6e4, 0x20bcca][i % 3],
      x,
      -0.55,
      z,
      0.25 + rand() * 1.7,
      0.04 + rand() * 0.1,
    );
  }
  function island(w, d, y, c, r) {
    let shape = new T.Shape();
    shape.moveTo(-w + r, -d);
    shape.lineTo(w - r, -d);
    shape.quadraticCurveTo(w, -d, w, -d + r);
    shape.lineTo(w, d - r);
    shape.quadraticCurveTo(w, d, w - r, d);
    shape.lineTo(-w + r, d);
    shape.quadraticCurveTo(-w, d, -w, d - r);
    shape.lineTo(-w, -d + r);
    shape.quadraticCurveTo(-w, -d, -w + r, -d);
    const o = mesh(
      scene,
      new T.ExtrudeGeometry(shape, {
        depth: 0.38,
        bevelThickness: 0.14,
        bevelSize: 0.18,
        bevelSegments: 2,
      }),
      c,
      0,
      y - 0.52,
      11.5,
    );
    o.rotation.x = -pi / 2;
    o.castShadow = false;
  }
  island(37, 25, -0.53, 0x85f2de, 10);
  island(35, 23.7, -0.48, 0xfff7cc, 10);
  island(34.5, 23.25, -0.27, 0xffd286, 10);
  island(32, 20.6, -0.05, 0x88d456, 8);
  const asphalt = 0x69788b;
  for (let z of [0, 23]) {
    slab(0xffdb96, 0, -0.025, z, 51, 7.4);
    slab(asphalt, 0, 0, z, 49, 6.5);
    for (let side of [-1, 1]) slab(white, 0, 0.015, z + side * 2.93, 48, 0.115);
    for (let i = -6; i <= 6; i++) slab(white, i * 2.8, 0.016, z, 1.32, 0.14);
  }
  for (let x of [-21, 21]) {
    slab(0xffdb96, x, -0.02, 11.5, 7.4, 30.4);
    slab(asphalt, x, 0.02, 11.5, 6.5, 29.5);
    for (let s of [-1, 1])
      slab(
        white,
        x + s * 2.93,
        0.034,
        11.5,
        0.115,
        s * Math.sign(x) > 0 ? 29 : 17.2,
      );
    for (let i = 0; i < 7; i++) slab(white, x, 0.036, 3.1 + i * 2.8, 0.14, 1.3);
  }
  const obstacles = [];
  function solid(x, z, w, d) {
    obstacles.push({ x, z, w: w / 2, d: d / 2 });
  }
  const path = new T.ShapePath();
  for (const { type, x, y, x1, y1, x2, y2 } of letters) {
    if (type === "M") path.moveTo(x, -y);
    if (type === "L") path.lineTo(x, -y);
    if (type === "Q") path.quadraticCurveTo(x1, -y1, x, -y);
    if (type === "C") path.bezierCurveTo(x1, -y1, x2, -y2, x, -y);
    if (type === "Z") path.currentPath.closePath();
  }
  let geo = new T.ExtrudeGeometry(path.toShapes(), {
    depth: 30,
    bevelSize: 1,
    bevelThickness: 1,
    bevelSegments: 2,
    curveSegments: 5,
  });
  geo.center();
  geo.computeBoundingBox();
  let name = mesh(scene, geo, white, 0, 1.26, -6.55);
  name.material = [mat(0xfff8e4), mat(0x136064)];
  name.scale.set(
    18 / geo.boundingBox.max.x / 2,
    2.25 / geo.boundingBox.max.y / 2,
    0.034,
  );
  name.rotation.x = -0.22;
  solid(0, -6.5, 18, 1);
  box(scene, ink, 0, 0.64, -4.4, 9.8, 1.1, 0.21, 0.1);
  label(scene, "AI/ML   +   FULL-STACK DEVELOPER", 0, 0.64, -4.28, 9.62, 1.02);
  solid(0, -4.4, 9.8, 0.2);
  function palm(x, z, h) {
    let p = group(scene, x, 0, z),
      a = rand() * 6;
    p.rotation.y = a;
    solid(x, z, 0.65, 0.65);
    for (let i = 0; i < 7; i++) {
      let o = cyl(
        p,
        i % 2 ? 0xac6040 : 0xc77745,
        0.6 * (i / 7) ** 2,
        (h * (i + 0.5)) / 7,
        0,
        0.31 - i * 0.018,
        h / 7 + 0.04,
        0.27 - i * 0.018,
        8,
      );
      o.rotation.z = (-0.16 * i) / 7;
    }
    for (let i = 0; i < 10; i++) {
      let branch = group(p, 0.54, h, 0);
      branch.rotation.y = i * 2.4;
      branch.rotation.z = i % 2 ? 0.36 : -0.19;
      let s = h * 0.48 * (0.78 + rand() * 0.4);
      let g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            0,
            0,
            0,
            s * 0.48,
            0.15,
            -s * 0.24,
            s * 0.53,
            0.46,
            0,
            s * 0.48,
            0.15,
            s * 0.24,
            s,
            -0.52,
            0,
          ],
          3,
        ),
      );
      g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]);
      g.computeVertexNormals();
      const leaf = mesh(
        branch,
        g,
        [0x008e56, 0x57b934, 0x159f40, 0x82ca30][i % 4],
        0,
        0,
        0,
      );
      leaf.material.side = T.DoubleSide;
    }
    for (let i = 0; i < 3; i++)
      gem(
        p,
        0xa45128,
        0.5 + cos(i * 2) * 0.32,
        h - 0.3,
        sin(i * 2) * 0.32,
        0.28,
      );
  }
  for (let [x, z, h] of [
    [-11, -5, 5.8],
    [11, -6, 4.9],
    [13, -5, 3.5],
    [-13, 5.9, 4.6],
    [13, 7, 5],
    [-7, 17, 4],
    [8, 17, 4.8],
    [-16, 27, 6],
    [16, 28, 5],
    [-28, 16, 5],
    [28, 8, 6],
    [3, 30, 5],
  ])
    palm(x, z, h);
  for (let i = 0; i < 440; i++) {
    let x = rand() * 60 - 30,
      z = rand() * 39 - 8;
    if (
      Math.min(Math.abs(z), Math.abs(z - 23)) < 3.95 ||
      Math.abs(Math.abs(x) - 21) < 4 ||
      (Math.abs(x) < 9.6 && z < 0)
    )
      continue;
    let r = 0.1 + rand() * 0.38;
    if (i % 3 === 0) {
      for (let k = 0; k < 3; k++)
        gem(
          scene,
          [0x269960, 0x50b343, 0x9ad82c][k],
          x + k * r * 0.76,
          0.12,
          z,
          r,
          r * (k === 1 ? 1.5 : 1),
          r,
        );
    } else if (i % 3 === 1) {
      for (let k = 0; k < 3; k++)
        gem(
          scene,
          [white, gold, 0xff7955][(i % 5) % 3],
          x + rand() * 0.7,
          0.09,
          z + rand() * 0.55,
          0.11,
        );
    } else gem(scene, 0x6bbd44, x, -0.042, z, r, 0.022, r * 0.6);
  }
  for (let s of [-1, 1]) {
    for (let z of [-4, 4.55]) {
      for (let i = 0; i < 7; i++)
        box(scene, wood, s * (9.3 + i * 1.32), 0.42, z, 0.19, 0.94, 0.2);
      for (let y of [0.3, 0.7])
        box(scene, 0xffe3ad, s * 13.25, y, z, 8.2, 0.15, 0.13);
      solid(s * 13.25, z, 8, 0.2);
    }
  }
  function boat(x, z, s) {
    let b = group(scene, x, -0.53, z);
    b.scale.setScalar(s);
    b.rotation.y = 0.4;
    box(b, red, 0, 0.22, 0, 2.5, 0.49, 0.92, 0.23);
    box(b, white, 0, 0.41, 0, 2.6, 0.17, 1, 0.08);
    cyl(b, wood, 0, 1.61, 0, 0.046, 2.5);
    for (let k of [-1, 1]) {
      let g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            0.075 * k,
            0.7,
            0,
            1.03 * k,
            0.7,
            0,
            0.075 * k,
            k < 0 ? 2.76 : 2.2,
            0,
          ],
          3,
        ),
      );
      g.computeVertexNormals();
      mesh(
        b,
        g,
        new T.MeshBasicMaterial({
          side: T.DoubleSide,
          color: k < 0 ? white : gold,
        }),
        0,
        0,
        0,
      );
    }
    return b;
  }
  const boats = [
    boat(-7, -15, 1),
    boat(8, -17, 1.3),
    boat(26, -14, 1.5),
    boat(-33, -9, 1.3),
    boat(18, 39, 1.5),
  ];

  const stops = [
    { title: "Projects", x: 21, z: 0, c: red, icon: "</>" },
    { title: "About me", x: -21, z: 0, c: 0x0d958c, icon: "PM" },
    { title: "Toolkit", x: 21, z: 23, c: 0x7057cd, icon: "{ }" },
    { title: "Contact", x: -21, z: 23, c: 0xee7334, icon: "@" },
  ];
  for (const { x, z, title, c, icon } of stops) {
    let p = group(scene, x, 0, z - 5.97);
    box(p, white, 0, 1.55, 0, 8, 3.2, 3.6, 0.15);
    solid(x, z - 5.97, 8, 3.6);
    box(p, c, 0, 3.18, 0, 8.55, 0.5, 4.16, 0.13);
    for (let k = -3; k <= 3; k++)
      box(p, 0x23445c, k, 1.45, 1.81, 0.86, 2.62, 0.06);
    for (let j = 0; j < 13; j++) {
      let o = box(
        p,
        j % 2 ? white : c,
        (j - 6) * 0.64,
        2.83,
        2.16,
        0.64,
        0.19,
        1.04,
      );
      o.rotation.x = 0.35;
    }
    box(p, ink, 0, 4, 0, 7, 1.54, 0.22, 0.11);
    label(p, icon + "   " + title.toUpperCase(), 0, 4, 0.12, 6.9, 1.44);
    label(p, title.toUpperCase(), 0, 4, -0.12, 6.9, 1.44).rotation.y = pi;
    for (const side of [-1, 1]) {
      label(
        p,
        title.toUpperCase(),
        side * 4.013,
        1.84,
        0,
        3.26,
        0.91,
        ink,
      ).rotation.y = (side * pi) / 2;
      box(p, 0x23445c, side * 4.007, 0.88, 0, 0.075, 0.68, 3);
    }
    let ring = mesh(
      scene,
      new T.RingGeometry(2.21, 2.37, 48),
      new T.MeshBasicMaterial({ color: 0xffcb47 }),
      x,
      0.052,
      z,
    );
    ring.rotation.x = -pi / 2;
  }
  for (let [x, t] of [
    [-7, "←  ABOUT"],
    [7, "PROJECTS  →"],
  ]) {
    let p = group(scene, x, 0, 4.35);
    for (let k of [-1, 1]) box(p, wood, k, 0.52, 0, 0.13, 1.1, 0.14);
    box(p, ink, 0, 1.22, 0, 4, 1.1, 0.2, 0.1);
    label(p, t, 0, 1.22, 0.105, 3.9, 1, ink, "#ffdb60");
    label(
      p,
      x > 0 ? "PROJECTS ↑" : "ABOUT ↑",
      0,
      1.22,
      -0.108,
      3.9,
      1,
      ink,
      "#ffdb60",
    ).rotation.y = pi;
    p.rotation.y = x > 0 ? 1.02 : -1.02;
    solid(x, 4.35, 1.8, 1.95);
  }
  // A timber pier with a physical exhibit for each portfolio entry.
  const exhibits = [...document.querySelectorAll("#work article")].map(
    (article, i) => ({
      article,
      title: article.querySelector("h3").textContent,
      x: 43 + i * 12,
      z: 0,
    }),
  );
  const destinations = [...stops, ...exhibits];
  const pierEnd = exhibits.at(-1).x + 9;
  slab(wood, (24 + pierEnd) / 2, -0.01, 0, pierEnd - 24, 14);
  for (let x = 24; x < pierEnd; x++) {
    slab(x % 2 ? 0xe89a5a : 0xedab68, x + 0.5, 0.012, 0, 0.968, 13.8);
    if (x % 3 === 0) {
      slab(white, x, 0.03, 0, 1.35, 0.12);
      for (let side of [-1, 1]) {
        box(scene, wood, x, 0.44, side * 6.7, 0.27, 1.8, 0.27);
        box(scene, white, x, 1.37, side * 6.7, 0.35, 0.11, 0.35);
      }
    }
  }
  for (let side of [-1, 1]) {
    box(
      scene,
      wood,
      (24 + pierEnd) / 2,
      0.85,
      6.7 * side,
      pierEnd - 24,
      0.16,
      0.17,
    );
    solid((24 + pierEnd) / 2, 6.7 * side, pierEnd - 24, 0.2);
  }
  solid(pierEnd, 0, 0.3, 14);
  box(scene, red, pierEnd, 0.58, 0, 0.3, 1.15, 14);
  for (let i = 0; i < exhibits.length; i++) {
    const { x, title, article } = exhibits[i],
      c = [0xd75234, 0x007b74, 0x6243ab, 0xba512a][i % 4];
    for (let k of [-1, 1]) box(scene, wood, x + 3.2 * k, 1.9, -5, 0.3, 4, 0.3);
    box(
      scene,
      new T.MeshBasicMaterial({ color: c }),
      x,
      3,
      -5,
      9.7,
      4.6,
      0.38,
      0.18,
    );
    label(scene, String(i + 1).padStart(2, "0") + "    /    " + String(exhibits.length).padStart(2, "0"), x, 4.42, -4.79, 3, 0.74, c);
    label(scene, title, x, 3.04, -4.79, 9.23, 1.65, c);
    label(
      scene,
      article.querySelector(".project-top span")?.textContent ||
        ["Immersive learning", "Campus intelligence"][i] ||
        "Project",
      x,
      1.58,
      -4.79,
      6,
      0.78,
      c,
    );
    solid(x, -5, 9.7, 0.52);
    for (let j = 0; j < 2; j++)
      slab(white, x + 3 * (2 * j - 1), 0.038, -1.7, 0.14, 4);
    boats.push(boat(x + 3, -13 - rand() * 5, 0.8 + rand()));
  }
  label(scene, "PROJECT PIER   →", 30, 2, -4.8, 6.6, 1.25);
  for (let x of [28, 32]) box(scene, wood, x, 0.8, -5, 0.14, 1.6, 0.15);
  for (let k of [-1, 1]) {
    const ramp = group(scene, k * 6, 0.52, 23);
    ramp.rotation.z = -k * 0.25;
    box(ramp, ink, 0, 0, 0, 4.9, 0.2, 5);
    for (let a of [-1, 1]) box(ramp, gold, 0, 0.115, a * 2.35, 4.9, 0.04, 0.22);
    for (let i = -1; i <= 1; i++)
      for (let a of [-1, 1])
        box(ramp, white, i * 1.2, 0.112, a * 0.72, 0.25, 0.04, 1.7).rotation.y =
          k * a * 0.53;
  }
  const cones = [];
  for (let i = 0; i < 8; i++) {
    const p = group(scene, -10 + i * 2.86, 0, 11.6);
    cyl(p, red, 0, 0.42, 0, 0.35, 0.78, 0.08);
    cyl(p, white, 0, 0.47, 0, 0.24, 0.15, 0.18);
    box(p, ink, 0, 0.04, 0, 0.8, 0.1, 0.8);
    cones.push({ p, origin: p.position.clone(), v: new T.Vector3() });
  }
  for (let side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      let x = side * (5.4 + i * 0.3),
        z = -5 + rand() * 0.6,
        r = 0.18 + rand() * 0.34;
      gem(
        scene,
        [0x379d47, 0x6abd36, 0x0a9353][i % 3],
        x,
        0.11,
        z,
        r * 1.5,
        r,
        r,
      );
      if (i % 2) gem(scene, i % 3 ? gold : red, x, 0.21, z + 0.28, 0.12);
    }
  }
  const light = group(scene, 0, 0, 15);
  solid(0, 15, 3, 3);
  for (let i = 0; i < 5; i++)
    cyl(
      light,
      i % 2 ? red : white,
      0,
      0.65 + i * 1.3,
      0,
      1.72 - i * 0.15,
      1.3,
      1.57 - i * 0.15,
    );
  cyl(light, ink, 0, 6.5, 0, 1.54, 0.22);
  cyl(light, gold, 0, 7.1, 0, 0.84, 1.1);
  cyl(light, red, 0, 8, 0, 1.25, 0.85, 0.09);
  for (let i = 0; i < 8; i++)
    cyl(
      light,
      ink,
      cos((i * pi) / 4) * 0.86,
      7.1,
      sin((i * pi) / 4) * 0.86,
      0.064,
      1.1,
    );
  for (let i = 0; i < 10; i++) {
    let x = (i % 2 ? 1 : -1) * (3.2 + rand() * 6),
      z = 7.5 + rand() * 2;
    gem(scene, 0x619494, x, 0.12, z, 1, 0.74, 0.87);
    solid(x, z, 1.4, 1.2);
  }
  // Batch the stationary props by geometry and material.
  scene.updateMatrixWorld();
  let batches = new Map();
  scene.traverse((o) => {
    if (
      !o.isMesh ||
      o.isInstancedMesh ||
      ![cube, rock].includes(o.geometry) ||
      boats.some((b) => o.parent === b) ||
      cones.some((c) => o.parent === c.p)
    )
      return;
    const id = [o.geometry.id, o.material.id, o.castShadow].join();
    if (!batches.has(id)) batches.set(id, []);
    batches.get(id).push(o);
  });
  for (let items of batches.values()) {
    let first = items[0],
      batch = new T.InstancedMesh(first.geometry, first.material, items.length);
    items.forEach((o, i) => {
      batch.setMatrixAt(i, o.matrixWorld);
      o.removeFromParent();
    });
    batch.castShadow = first.castShadow;
    batch.receiveShadow = true;
    scene.add(batch);
  }
  // Cut away tall scenery between the follow camera and the bumper.
  // The angled plane stays above the road even when the car jumps.
  renderer.localClippingEnabled = true;
  const sight = new T.Plane(),
    aboveRoad = new T.Plane(new T.Vector3(0, -1, 0), 0.15);
  scene.traverse((o) => {
    if (!o.isMesh || o === cloudMesh || o === skyDome) return;
    for (const m of [o.material].flat()) {
      m.clippingPlanes = [sight, aboveRoad];
      m.clipIntersection = true;
    }
  });
  const car = group(),
    body = group(car),
    wheels = [];
  const paint = 0xffac00,
    glass = 0x203d56;
  box(body, ink, 0, 0.53, 0, 3.78, 0.45, 1.9, 0.15);
  box(body, paint, 0, 0.88, 0, 3.86, 0.79, 1.97, 0.23);
  box(body, glass, -0.27, 1.44, 0, 2.19, 0.97, 1.78, 0.29);
  box(body, paint, -0.32, 1.94, 0, 2, 0.17, 1.78, 0.084);
  box(body, glass, 0.72, 1.53, 0, 0.37, 0.92, 1.69, 0.1).rotation.z = 0.52;
  for (let s of [-1, 1]) {
    box(body, paint, -0.46, 1.56, s * 0.874, 0.11, 0.78, 0.07);
    box(body, paint, -1.22, 1.56, s * 0.82, 0.18, 0.78, 0.12).rotation.z =
      -0.22;
    box(body, paint, 0.71, 1.54, s * 0.85, 0.115, 0.87, 0.1).rotation.z = 0.52;
    box(body, ink, 0.65, 1.37, s * 1.02, 0.22, 0.2, 0.32, 0.07);
    box(body, ink, -0.22, 1.14, s * 0.985, 0.28, 0.069, 0.05);
    box(body, ink, 0, 0.76, s * 0.99, 3.54, 0.14, 0.02);
    box(body, white, 1.43, 1.279, s * 0.31, 0.78, 0.018, 0.27);
    box(body, white, -0.32, 2.027, s * 0.31, 1.85, 0.018, 0.27);
    box(body, ink, s * 1.9, 0.56, 0, 0.18, 0.27, 1.99, 0.06);
    box(body, ink, 1.926, 0.88, 0, 0.05, 0.35, 1.6);
    box(
      body,
      new T.MeshBasicMaterial({ color: 0xfff5ab }),
      1.96,
      0.93,
      s * 0.62,
      0.06,
      0.27,
      0.38,
    );
    box(body, red, -1.917, 0.99, s * 0.62, 0.07, 0.28, 0.48);
    for (let side of [-1, 1]) {
      const wheel = group(car, side * 1.19, 0.47, s * 0.954);
      wheels.push(wheel);
      cyl(wheel, 0x152033, 0, 0, 0, 0.48, 0.43, 0.48, 20).rotation.x = pi / 2;
      cyl(wheel, white, 0, 0, 0.223 * s, 0.294, 0.03, 0.294, 12).rotation.x =
        pi / 2;
      cyl(wheel, ink, 0, 0, 0.25 * s, 0.165, 0.04, 0.165, 6).rotation.x =
        pi / 2;
      box(wheel, gold, 0, 0, 0.28 * s, 0.17, 0.074, 0.02);
    }
  }
  // Rear details visible from the driver's chase view.
  box(body, ink, -1.946, 1, 0, 0.07, 0.32, 0.83, 0.034);
  label(
    body,
    "PM  5120",
    -1.986,
    1,
    0,
    0.76,
    0.25,
    0xfff7da,
    "#14253d",
  ).rotation.y = -pi / 2;
  box(body, paint, -1.48, 1.97, 0, 0.41, 0.09, 1.87, 0.04);
  const brakeLight = new T.MeshBasicMaterial({ color: 0xcc2419 });
  box(body, brakeLight, -1.642, 1.938, 0, 0.04, 0.08, 0.68);
  for (const sign of [-1, 1]) {
    box(body, ink, -1.939, 0.993, 0.649 * sign, 0.045, 0.34, 0.477, 0.022);
    box(body, brakeLight, -1.97, 1, 0.649 * sign, 0.04, 0.235, 0.407, 0.018);
    box(body, white, -1.995, 0.985, 0.747 * sign, 0.024, 0.062, 0.135);
    box(body, white, -1.62, 1.278, 0.31 * sign, 0.54, 0.015, 0.27);
  }
  const shadow = mesh(
    scene,
    new T.PlaneGeometry(4.8, 2.9),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;void main(){gl_FragColor=vec4(.05,.075,.16,.57*(1.-smoothstep(.24,.5,length(v-.5))));}",
    }),
    0,
    0.065,
    0,
  );
  shadow.rotation.x = -pi / 2;
  shadow.castShadow = false;
  const dust = Array.from({ length: 22 }, () => {
    let o = gem(scene, white, 0, 0, 0, 0.12);
    o.visible = false;
    return o;
  });

  const headlight = put(
    car,
    new T.SpotLight(0xffedac, 0, 16, 0.5, 0.5, 1.25),
    1.85,
    1.15,
    0,
  );
  headlight.target = group(car, 9, 0, 0);
  let night = false;
  function lighting() {
    scene.fog.color.set(night ? 0x444483 : 0xfff3d4);
    skyDome.material.uniforms.zenith.value.set(night ? 0x101332 : 0x53baff);
    cloudMat.color.set(night ? 0x414274 : 0xfffdf4);
    sky.color.set(night ? 0x738edf : 0xfff8ef);
    sky.groundColor.set(night ? 0x765096 : 0xb9caff);
    sky.intensity = night ? 0.95 : 1.87;
    sun.color.set(night ? 0x86aaff : 0xffefce);
    sun.intensity = night ? 0.84 : 2.24;
    mat(0x23445c).emissive.set(night ? 0xffb240 : 0);
    mat(gold).emissive.set(night ? 0xb55e09 : 0);
    mat(white).emissive.set(night ? 0x452f17 : 0);
    headlight.intensity = night ? 46 : 0;
    paused = false;
  }
  const icons = {
    Night: "M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z",
    Day: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0",
    Map: "M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3zM9 2v17m6-14v17",
    Muted: "M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5",
    Sound: "M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 6q6 6 0 12",
    Reset: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
    Menu: "M3 6h18M3 12h18M3 18h18",
    Close: "M5 5l14 14M19 5L5 19",
  };
  const icon = (k) =>
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    icons[k] +
    '"/></svg>';
  ui.innerHTML = `<style>
:host{position:fixed;inset:0;z-index:2147483647;background:#34c8d1;color:#17283d;font:700 15px 'Space Grotesk',Arial,sans-serif;visibility:visible;touch-action:none;user-select:none;letter-spacing:0}
*{box-sizing:border-box}canvas{display:block;position:absolute;inset:0}
header,footer,nav,button,.pill,.row{display:flex;align-items:center;gap:10px}
header,footer{position:absolute;left:26px;right:26px;justify-content:space-between;pointer-events:none}
header{top:24px}footer{bottom:24px}
button,a{color:inherit;cursor:pointer;font:inherit;text-decoration:none;pointer-events:auto}
button,.pill{border:0;background:#fff9e9;border-radius:40px;min-height:46px;min-width:46px;padding:0 17px;justify-content:center;box-shadow:0 3px 0 #152c4530,0 5px 18px #19284315}
button:active,.pressed{transform:translateY(2px);background:#ffd353}
@media(hover:hover){button:hover,a:hover{background:#ffcf46;color:#15263f}}
.round{padding:0;width:46px}.brand{font-size:17px;letter-spacing:-.6px}.flag{width:24px;height:18px;background:conic-gradient(#17283d 25%,transparent 0 50%,#17283d 0 75%,transparent 0) 0 0/12px 12px;transform:skew(-10deg)}
.dark{background:#17283d;color:#fff9e9}kbd{font:bold 13px Arial;border-radius:6px;background:#fff9e9;color:#192945;padding:5px 7px}
.keys{gap:18px;font-size:13px;position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap}
.speed{font-size:23px;gap:7px;font-variant-numeric:tabular-nums}.speed small{font-size:11px}
#enter{position:absolute;top:18%;left:50%;transform:translateX(-50%);background:#ffd147;white-space:nowrap}
[hidden]{display:none!important}
dialog{padding:24px;width:min(450px,94vw);max-height:84dvh;background:#fffaee;color:inherit;border:0;border-radius:24px;overscroll-behavior:contain;touch-action:pan-y;user-select:text}
dialog::backdrop{background:#10274588;backdrop-filter:blur(5px)}
h2,h3,p{margin:0}h2{font-size:29px;letter-spacing:-1.3px}h3{font-size:20px}p{font:400 15px/1.54 Arial;margin:10px 0}
.row{justify-content:space-between;margin-bottom:17px}article{border-top:1px solid #17283d22;padding:18px 0 8px}
article a,dialog button:not(.round){display:inline-flex;border-radius:24px;background:#17283d;color:white;padding:11px 16px;margin:4px 5px 3px 0;font-size:14px}
dialog button:hover,article a:hover{color:#17283d;background:#ffce4b}
#list>button{width:100%;justify-content:space-between;padding:14px 18px}
#chart{position:relative;height:216px;background:#9cda77;border:8px solid #59d4da;border-radius:32px;display:grid;grid-template-columns:1fr 1fr;gap:65px 22px;padding:16px 8px;margin:12px 0}
#chart:before{content:'';position:absolute;inset:29px 20%;border:17px solid #69788b;border-radius:24px}
#chart button{position:relative;padding:4px;margin:0}#dot{position:absolute;width:17px;height:17px;border:3px solid white;border-radius:50%;background:#ff531f;transform:translate(-50%,-50%);pointer-events:none}
img{width:100%;max-height:215px;object-fit:cover;border-radius:14px}
.touch{display:none}
@media(pointer:coarse),(max-width:760px){
header,footer{left:12px;right:12px}header{top:14px}footer{bottom:max(16px,env(safe-area-inset-bottom))}
.brand{font-size:14px;padding:0 12px;gap:7px}nav{gap:6px}.round,button{min-width:40px;min-height:40px}.round{width:40px}
.keys,.speed,#reset,.maptext{display:none}.touch{display:flex;gap:7px;align-items:end}
.touch button{width:54px;height:54px;font-size:23px;padding:0}.touch .jump{font-size:13px;width:48px;height:44px}
.brand .flag{display:none}.brand{padding:0 9px;font-size:13px}#map{padding:0;width:40px;gap:0}#enter{top:22%}}
@media(max-width:340px){#audio{display:none}}</style>
<header><button class="brand" id="home"><i class="flag"></i>Priyanshu Mishra</button><nav>
<button id="map" aria-label="Map">${icon("Map")}<span class="maptext">Map</span></button>
<button id="light" class="round" aria-label="Toggle night mode" title="Toggle night mode (N)">${icon("Night")}</button><button id="audio" class="round" title="Toggle sound (L)" aria-label="Toggle sound">${icon("Muted")}</button>
<button id="menu" class="round dark" aria-label="Menu">${icon("Menu")}</button></nav></header>
<footer><div class="pill speed"><span id="speed">00</span><small>KM/H</small></div>
<div class="pill dark keys"><span><kbd>W A S D</kbd> &nbsp; Drive</span><span><kbd>Shift</kbd> &nbsp; Boost</span><span><kbd>Space</kbd> &nbsp; Jump</span></div>
<button id="reset" title="Respawn (R)" aria-label="Respawn" class="round">${icon("Reset")}</button>
<div class="touch"><button data-key="KeyA">←</button><button data-key="KeyD">→</button></div>
<div class="touch"><button class="jump" data-key="Space">Jump</button><button data-key="KeyS">↓</button><button class="dark" data-key="KeyW">↑</button></div></footer>
<button hidden id="enter"></button>
<dialog><div class="row"><h2></h2><button class="round" id="close" aria-label="Close">${icon("Close")}</button></div><div id="list"></div></dialog>`;
  const $ = (q) => ui.querySelector(q),
    dialog = $("dialog"),
    list = $("#list"),
    enter = $("#enter");
  ui.prepend(renderer.domElement);
  let keys = {},
    speed = 0,
    heading = 0,
    jump = false,
    near = null,
    chaseYaw = 0,
    chaseHeight = 0,
    time = 0,
    ac,
    osc,
    gain,
    sound = false;
  const sim = islandPhysics(obstacles, cones, wheels, pierEnd);
  function clear() {
    jump = false;
    keys = {};
    ui.querySelectorAll(".pressed").forEach((b) =>
      b.classList.remove("pressed"),
    );
  }
  function reset(x = 0, z = 0) {
    sim.reset(x, z);
    clear();
    speed = 0;
    heading = 0;
    enter.hidden = true;
    near = null;
    chaseYaw = chaseHeight = 0;
    viewScale = 1;
    car.position.set(x, 0, z);
    dialog.close();
  }
  function show(title, html) {
    clear();
    speed = 0;
    sim.chassis.setLinvel({ x: 0, y: 0, z: 0 }, true);
    $("h2").textContent = title;
    list.innerHTML = html;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $("#close").focus();
  }
  function openStop(i) {
    const q = (s) => document.querySelector(s);
    let content = "";
    if (i >= 4) {
      const a = destinations[i].article;
      content =
        "<article>" +
        [...a.querySelectorAll("p")].at(-1).outerHTML +
        [...a.querySelectorAll("a")].map((el) => el.outerHTML).join("") +
        "</article>";
    }
    if (i === 0)
      for (let a of document.querySelectorAll("#work article")) {
        content +=
          "<article>" +
          a.querySelector("h3").outerHTML +
          [...a.querySelectorAll("p")].at(-1).outerHTML +
          [...a.querySelectorAll("a")].map((el) => el.outerHTML).join("") +
          "</article>";
      }
    if (i === 1)
      content =
        '<img alt="Priyanshu" src="assets/portfolio-photos/portrait-campus.webp">' +
        q("#about p").outerHTML +
        [...document.querySelectorAll(".timeline-item")]
          .map(
            (a) =>
              "<article>" +
              a.firstElementChild.textContent +
              "<br>" +
              a.lastElementChild.innerHTML +
              "</article>",
          )
          .join("");
    if (i === 2)
      content = [...document.querySelectorAll(".skill-group")]
        .map(
          (a) =>
            "<article>" +
            a.firstElementChild.outerHTML +
            "<p>" +
            [...a.querySelectorAll("span")]
              .map((s) => s.textContent)
              .join(" · ") +
            "</p></article>",
        )
        .join("");
    if (i === 3)
      content =
        "<article>" +
        q("#contact p").outerHTML +
        [...document.querySelectorAll("#contact a")]
          .map((el) => el.outerHTML)
          .join("") +
        "</article>";
    show(destinations[i].title, content);
  }
  function map() {
    show(
      "Island map",
      '<p>Pick a stop to park there. Open it with Enter or tap the prompt.</p><div id="chart">' +
        [1, 0, 3, 2]
          .map(
            (i) =>
              '<button data-stop="' + i + '">' + stops[i].title + "</button>",
          )
          .join("") +
        '<i id="dot"></i></div><button id="spawn">Return to start ↻</button><h3>Project Pier →</h3><p>Drive east past Projects or park at an exhibit below.</p>' +
        exhibits
          .map(
            (e, i) =>
              '<button data-stop="' +
              (i + 4) +
              '">0' +
              (i + 1) +
              " · " +
              e.title +
              "<span>→</span></button>",
          )
          .join("") +
        "",
    );
    $("#dot").hidden = car.position.x > 32;
    $("#dot").style.left = clamp(50 + car.position.x * 1.33, 3, 97) + "%";
    $("#dot").style.top = clamp(19 + car.position.z * 2.68, 4, 96) + "%";
    $("#spawn").onclick = () => reset();
    ui.querySelectorAll("[data-stop]").forEach(
      (b) =>
        (b.onclick = () => {
          let s = destinations[b.dataset.stop];
          reset(s.x, s.z);
        }),
    );
  }
  function menu() {
    show(
      "Portfolio",
      stops
        .map(
          (s, i) =>
            '<button data-page="' +
            i +
            '">' +
            s.title +
            "<span>↗</span></button>",
        )
        .join("") +
        '<article><a href="?classic">Classic view ↗</a><button id="restart">Respawn</button></article><p>Drive east to Project Pier to visit each exhibit. Find the jump ramps between Contact and Toolkit.</p><p>Use WASD or arrows to drive, Shift to boost, B to brake, H to raise the suspension and Space to jump. Press Enter near a stop, M for the map, N for night mode, L for sound or R to reset.</p><p>On touchscreens, hold ↑ to accelerate and use ← or → to steer. Hold ↓ to reverse.</p>',
    );
    ui.querySelectorAll("[data-page]").forEach(
      (b) => (b.onclick = () => openStop(+b.dataset.page)),
    );
    $("#restart").onclick = () => reset();
  }
  function audio() {
    if (!ac) {
      ac = new AudioContext();
      osc = ac.createOscillator();
      gain = ac.createGain();
      gain.gain.value = 0;
      osc.type = "triangle";
      osc.connect(gain).connect(ac.destination);
      osc.start();
    }
    ac.resume();
    sound = !sound;
    $("#audio").innerHTML = icon(sound ? "Sound" : "Muted");
  }
  $("#light").onclick = () => {
    night = !night;
    lighting();
    $("#light").innerHTML = icon(night ? "Day" : "Night");
    $("#light").setAttribute("aria-pressed", String(night));
  };
  $("#audio").onclick = audio;
  $("#home").onclick = () => reset();
  $("#reset").onclick = () => reset();
  $("#map").onclick = map;
  $("#menu").onclick = menu;
  $("#close").onclick = () => dialog.close();
  enter.onclick = () => {
    if (near) openStop(destinations.indexOf(near));
  };
  dialog.onclick = (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        dialog.close();
    }
  };
  function press(code) {
    keys[code] = true;
    if (code === "Space") jump = true;
  }
  window.addEventListener("keydown", (e) => {
    if (
      dialog.open ||
      e.altKey ||
      e.metaKey ||
      (e.ctrlKey && e.code !== "ControlLeft")
    )
      return;
    if (
      ["Enter", "Space"].includes(e.code) &&
      ui.activeElement?.tagName === "BUTTON" &&
      ui.activeElement.matches(":focus-visible") &&
      !near
    )
      return;
    if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    if (e.repeat) return;
    if (e.code === "KeyM") map();
    else if (e.code === "KeyR") reset();
    else if (e.code === "KeyL") audio();
    else if (e.code === "KeyN") $("#light").click();
    else if (e.code === "Escape") menu();
    else if (e.code === "Enter") {
      e.preventDefault();
      enter.click();
    } else press(e.code);
  });
  window.addEventListener("keyup", (e) => (keys[e.code] = false));
  window.addEventListener("blur", clear);
  ui.querySelectorAll("[data-key]").forEach((b) => {
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      press(b.dataset.key);
      b.classList.add("pressed");
    };
    b.onlostpointercapture = () => {
      keys[b.dataset.key] = false;
      b.classList.remove("pressed");
    };
    b.oncontextmenu = (e) => e.preventDefault();
  });

  function simulate(dt) {
    const pos = car.position,
      throttle =
        Number(!!(keys.KeyW || keys.ArrowUp)) -
        Number(!!(keys.KeyS || keys.ArrowDown));
    const steer =
      Number(!!(keys.KeyA || keys.ArrowLeft)) -
      Number(!!(keys.KeyD || keys.ArrowRight));
    const boost = keys.ShiftLeft || keys.ShiftRight;
    const state = sim.tick(
      throttle,
      steer,
      boost,
      keys.KeyB || keys.ControlLeft,
      jump,
      keys.KeyH,
    );
    jump = false;
    speed = state.speed;
    const q = sim.chassis.rotation();
    heading = Math.atan2(
      2 * (q.w * q.y - q.x * q.z),
      1 - 2 * (q.y * q.y + q.z * q.z),
    );
    car.quaternion.copy(q);
    pos
      .copy(sim.chassis.translation())
      .add(new T.Vector3(0, -0.84, 0).applyQuaternion(car.quaternion));
    shadow.position.set(pos.x, 0.065, pos.z);
    shadow.rotation.set(-pi / 2, heading, 0, "YXZ");
    wheels.forEach((w, i) => {
      w.position.y = 0.96 - sim.drive.wheelSuspensionLength(i);
      w.rotation.order = "YXZ";
      w.rotation.y = sim.drive.wheelSteering(i);
      w.rotation.z -= (speed * dt) / 0.48;
    });
    for (const c of cones) {
      c.p.position.copy(c.rb.translation());
      c.p.quaternion.copy(c.rb.rotation());
    }
    if (Math.abs(speed) > 6 && state.grounded) {
      const d = dust.find((o) => !o.visible);
      if (d) {
        d.visible = true;
        d.position.set(
          pos.x - 1.6 * cos(heading) + rand() - 0.5,
          0.25,
          pos.z + 1.6 * sin(heading) + rand() - 0.5,
        );
        d.scale.setScalar(0.19);
      }
    }
    for (let d of dust)
      if (d.visible) {
        d.position.y += dt;
        d.scale.multiplyScalar(Math.exp(-5 * dt));
        d.visible = d.scale.x > 0.025;
      }
    // Follow the shortest turn across ±pi without copying body roll or pitch.
    const turn = heading - chaseYaw;
    chaseYaw += Math.atan2(sin(turn), cos(turn)) * (1 - Math.exp(-8 * dt));
    chaseHeight = T.MathUtils.damp(chaseHeight, Math.max(0, pos.y), 8, dt);
    brakeLight.color.set(
      keys.KeyB || keys.KeyS || keys.ArrowDown || keys.ControlLeft
        ? 0xff5833
        : 0xc72619,
    );
  }
  let accumulator = step,
    viewScale = 1;
  let paused = false,
    last = performance.now();
  function draw(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += elapsed;
    if (dialog.open && paused) {
      requestAnimationFrame(draw);
      return;
    }
    paused = dialog.open;
    if (!dialog.open) {
      accumulator += elapsed;
      while (accumulator >= step) {
        simulate(step);
        accumulator -= step;
      }
      viewScale = T.MathUtils.damp(
        viewScale,
        remapClamp(Math.abs(speed), 0, 22, 1, 1.11),
        3,
        elapsed,
      );
    }
    if (ac) {
      osc.frequency.setTargetAtTime(
        48 + Math.abs(speed) * 6,
        ac.currentTime,
        0.04,
      );
      gain.gain.setTargetAtTime(
        sound && !dialog.open && !document.hidden ? 0.026 : 0,
        ac.currentTime,
        0.04,
      );
    }
    boats.forEach(
      (b, i) => (b.position.y = -0.52 + 0.08 * sin(time * 1.6 + i)),
    );
    near = destinations.find(
      (s) => Math.hypot(car.position.x - s.x, car.position.z - s.z) < 4.6,
    );
    enter.hidden = !near;
    if (near && enter.dataset.title !== near.title) {
      enter.dataset.title = near.title;
      enter.innerHTML = "Open " + near.title + " &nbsp; ↵";
    }
    $("#speed").textContent = String(
      Math.round(Math.abs(speed) * 3.6),
    ).padStart(2, "0");
    const ratio = innerWidth / innerHeight;
    const portrait = clamp((1.2 - ratio) / 0.8, 0, 1);
    const distance = (8.35 + 0.85 * portrait) * viewScale;
    const height = 3.65 + 0.45 * portrait + chaseHeight * 0.72;
    const { x, z } = car.position,
      dx = cos(chaseYaw),
      dz = -sin(chaseYaw);
    sight.normal.set(dx, -0.68, dz).normalize();
    sight.constant = -sight.normal.dot(car.position) + 3.3;
    camera.aspect = ratio;
    camera.fov = 54 + 17 * portrait + 28 * (viewScale - 1);
    camera.updateProjectionMatrix();
    camera.position.set(x - dx * distance, height, z - dz * distance);
    camera.lookAt(x + dx * 5.5, 1.25 + chaseHeight * 0.52, z + dz * 5.5);
    skyDome.position.copy(camera.position);
    clouds.position.copy(camera.position);
    clouds.rotation.y = time * 0.003;
    sun.position.set(x - 16, 28, z + 12);
    sun.target.position.set(x, 0, z);
    renderer.render(scene, camera);
    requestAnimationFrame(draw);
  }
  function resize() {
    paused = false;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.setSize(innerWidth, innerHeight);
  }
  resize();
  window.addEventListener("resize", resize);
  draw(last);
  document.querySelector("#drive-loading")?.remove();
  document.body.append(host);
  for (let child of document.body.children)
    if (child !== host) child.inert = true;
  document.documentElement.style.overflow = "hidden";
  document.documentElement.style.visibility = "";
  renderer.domElement.addEventListener("webglcontextlost", () =>
    location.replace("?classic"),
  );
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clear();
      ac?.suspend();
    } else if (sound) ac?.resume();
  });
}
start().catch((e) => {
  console.error(e);
  document.querySelector("#drive-loading")?.remove();
  document.documentElement.style.visibility = "";
});
