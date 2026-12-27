import * as THREE from '../vendor/three/three.module.min.js';

const { sin, cos, PI, sqrt, abs, exp } = Math;
const V = THREE.Vector3;
const navy = '#1a2341';
const tau = 2 * PI;
const smooth = THREE.MathUtils.smoothstep;

// Pattern coordinates run across and down the cloth. The same functions cut
// the garment, seams and badges, so even the corners follow the sleeve.
function chest(x, y, depth = 0) {
  const shoulder = abs(x) * .25;
  const rise = Math.max(0, (15 - y) / (15 - shoulder));
  const waist = smooth(y, 24, 47) - smooth(y, 48, 68);
  const side = Math.pow(1 - .45 * (x / 20) ** 4, .32);
  const folds = (.32 * sin(x * .84 + y * .12) + .15 * sin(1.64 * x - y * .21))
    * (.25 + smooth(y, 26, 50) + .7 * smooth(abs(x), 13, 20)) * smooth(y, 7, 18)
    + .38 * sin(.75 * y + 1.4 * abs(x)) * smooth(abs(x), 11, 19) * exp(-((y - 24) ** 2) / 55);
  const z = (12.1 - .95 * waist + folds) * side * sqrt(Math.max(0, 1 - rise ** 2));
  return new V(x, -y, z + depth);
}

function sleeve(side, across, down, depth = 0) {
  const a = -side * across / 10;
  const outerX = 20 + 7.6 * (1 - exp(-down / 5.3)) + .25 * down;
  const outerY = 5 + down * .94 - 1.6 * (1 - exp(-down / 2.7));
  const innerX = 20 + .09 * down;
  const innerY = 25 + .4 * down;
  const fold = (.13 * sin(7 * a + down * .19) + .1 * sin(11 * a - down * .29)) * smooth(down, 1, 15);
  const radius = depth + fold;
  const f = (1 + cos(a)) / 2;
  const x = THREE.MathUtils.lerp(innerX, outerX, f) + radius * cos(a);
  const y = THREE.MathUtils.lerp(innerY, outerY, f) - depth * cos(a) * .35;
  return new V(side * x, -y, (10 - .025 * down + radius) * sin(a));
}

export function garmentPoint(surface, x, y, depth = 0) {
  if (surface === 'front') return chest(x, y, depth);
  return sleeve(surface === 'left_sleeve' ? 1 : -1, x, y, depth);
}

// Parametric grid with image UVs running from the upper left.
function grid(cols, rows, point, shade) {
  const geometry = new THREE.PlaneGeometry(1, 1, cols, rows);
  const { position, uv } = geometry.attributes;
  const colours = [];
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), v = 1 - uv.getY(i);
    const p = point(u, v);
    position.setXYZ(i, p.x, p.y, p.z);
    if (shade) {
      const light = shade(u, v, p);
      colours.push(light, light, light);
    }
  }
  if (shade) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function patchGeometry(surface, patch) {
  const { x, y, w, h, roll = 0, depth = .18 } = patch;
  const a = roll * PI / 180;
  return grid(Math.max(6, Math.ceil(w * 2)), Math.max(6, Math.ceil(h * 2)), (u, v) => {
    const dx = w * (u - .5), dy = h * (v - .5);
    const px = x + dx * cos(a) - dy * sin(a);
    const py = y + dy * cos(a) + dx * sin(a);
    if (patch.shoulder) {
      const edge = abs(px) * .25;
      const height = (15 - edge) * (1 - sqrt(1 - (py / chest(px, 15).z) ** 2));
      return new V(px, -edge - height + depth + .08, py);
    }
    return garmentPoint(surface, px, py,
      depth + .035 * sin(PI * u) * sin(PI * v));
  });
}

function weave() {
  const size = 128;
  const pixels = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      pixels[y * size + x] = 128 + 45 * sin(PI * (x + y) / 2) + 21 * cos(PI * y) + 12 * sin(x * 117 + y * 39);
    }
  }
  const map = new THREE.DataTexture(pixels, size, size, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.repeat.set(8, 9);
  map.needsUpdate = true;
  return map;
}

export function buildShirt() {
  const shirt = new THREE.Group();
  const pocketGroup = new THREE.Group(), neckerchief = new THREE.Group();
  const polo = new THREE.Group(), buttonUp = new THREE.Group();
  shirt.add(pocketGroup, neckerchief, polo, buttonUp);
  let group = shirt;
  const bumpMap = weave();
  const fabric = (color, vertexColors = false) => new THREE.MeshStandardMaterial({
    color, vertexColors, side: THREE.DoubleSide, roughness: .93, bumpMap, bumpScale: .22
  });
  const body = fabric(navy, true), cloth = fabric(navy), trim = fabric(navy);
  const seam = fabric('#101b32'), thread = fabric('#45516a'), scarf = fabric('#861b3e');
  const leather = fabric('#ad6835'), button = fabric('#10172b');
  button.roughness = .42;

  function mesh(geometry, material) {
    const object = new THREE.Mesh(geometry, material);
    object.castShadow = object.receiveShadow = true;
    group.add(object);
    return object;
  }
  function panel(material, cols, rows, point, shade) {
    return mesh(grid(cols, rows, point, shade), material);
  }
  function cord(material, radius, point, steps = 36) {
    const path = new THREE.CatmullRomCurve3(Array.from({ length: steps + 1 }, (_, i) => point(i / steps)));
    return mesh(new THREE.TubeGeometry(path, steps * 2, radius, 7, false), material);
  }
  function stud(p) {
    const disc = mesh(new THREE.SphereGeometry(.55, 20, 12), button);
    disc.scale.z = .31;
    disc.position.copy(p);
    const lip = mesh(new THREE.TorusGeometry(.45, .058, 6, 24), thread);
    lip.position.copy(p).z += .1;
    for (const dx of [-.1, .1]) {
      cord(thread, .04, t => p.clone().add(new V(dx, (t - .5) * .32, .18)), 3);
    }
  }

  // A single ring per row. The four seams share vertices even where the
  // folds on the wearer's left and right have different depths.
  const faceCols = 100, sideCols = 36, half = faceCols + sideCols;
  const cols = 2 * half;
  function torso(u, v) {
    const column = Math.round(u * cols) % cols;
    const sign = column < half ? 1 : -1;
    const local = column % half;
    const x = sign * (40 * Math.min(local / faceCols, 1) - 20);
    const y0 = abs(x) * .25;
    const y = y0 + (67 + .9 * cos(x * .14) - y0) * v ** 1.65;
    const p = chest(x, y);
    if (local > faceCols) {
      const a = PI * (local - faceCols) / sideCols;
      const width = smooth(y, 6, 19) * (3.2 - 1.12 * sin(v * PI) + .21 * sin(5 * a + v * 7));
      p.x += sign * width * sin(a);
      p.z *= cos(a);
    }
    const distance = Math.hypot(p.x / 7.65, p.z / 7.15);
    p.y -= (1 - smooth(distance, .95, 1.14)) * 8;
    p.z *= sign;
    return p;
  }
  const shell = grid(cols, 94, torso, (u, v, p) => {
    const x = abs(p.x), y = -p.y;
    const arm = smooth(x, 15, 20) * (1 - smooth(y, 24, 40));
    const neck = (1 - smooth(x, 1, 10)) * (1 - smooth(y, 5, 12));
    return (1 - .54 * arm) * (1 - .55 * neck);
  });
  // Weld the first and last column of each ring. Keep the lower hem open.
  const indices = shell.index.array;
  for (let i = 0; i < indices.length; i++) {
    if (indices[i] % (cols + 1) === cols) indices[i] -= cols;
  }
  shell.computeVertexNormals();
  mesh(shell, body).name = 'Shirt body';
  for (const d of [.985, .991, 1]) {
    cord(d === 1 ? seam : thread, d === 1 ? .085 : .03, t => torso(t, d), cols);
  }

  for (const side of [-1, 1]) {
    // Run continuously over the shoulder and meet both edges of the
    // sleeve stripe at the armhole. No split along the shoulder ridge.
    const yoke = (u, v) => {
      const x = side * (7.8 + 12.2 * u);
      const across = 2 * v - 1;
      const a = across * (.56 - .04 * u);
      const y = 15 - (15 - abs(x) * .25) * cos(a);
      const p = chest(x, y);
      p.z *= Math.sign(across);
      p.y += .065;
      return p;
    };
    panel(trim, 50, 36, yoke);
    for (const v of [0, 1]) cord(seam, .036, u => yoke(u, v));

    // Rolled sleeve hem.
    const arm = (u, v, d = 0) => sleeve(side, (u - .5) * 10 * tau, 32 * v, d);
    panel(body, 100, 64, arm, (u, v) => .52 + .48 * smooth(cos(tau * (u - .5)), -.92, .22));
    panel(trim, 20, 64, (u, v) => sleeve(side, (u - .5) * 10.4, 32 * v, .055));
    for (const v of [.953, .969, 1]) cord(v === 1 ? seam : thread, v === 1 ? .085 : .035, t => arm(t, v, .085), 80);
    for (const x of [-5.2, 5.2]) cord(seam, .04, t => sleeve(side, x, 32 * t, .065));
    cord(seam, .052, t => arm(t, 0, .08), 90);
    cord(trim, .075, t => sleeve(side, (t - .5) * 10.4, .05, .085));
  }

  // Folded placket and pocket with a separate, slightly lifted flap.
  for (const style of [polo, buttonUp]) {
    group = style;
    const length = style === polo ? 20 : 63.84;
    panel(cloth, 12, 92, (u, v) => chest(3.4 * (u - .5), 4 + v * length, .2 + .12 * sin(PI * u)));
    for (const x of [-1.7, 1.7]) {
      cord(seam, .09, t => chest(x, 4 + t * length, .17));
      cord(thread, .035, t => chest(x * .83, 4 + t * length, .26));
    }
    for (let y = 9; y < length + 4; y += style === polo ? 7.5 : 9.3) stud(chest(0, y, .42));
  }
  group = polo;
  cord(seam, .1, t => chest(3.4 * (t - .5), 24, .26));
  group = pocketGroup;
  for (const flap of [false, true]) {
    const pocket = (u, v) => {
      const bevel = Math.max(0, abs(u - .5) - .39) * 11;
      const y = 20.25 + v * ((flap ? 4.8 : 14.2) - bevel);
      return chest(11.55 + (u - .5) * 12.5, y, (flap ? .56 + .24 * v : .24) + .08 * sin(u * PI));
    };
    panel(cloth, 38, 24, pocket);
    for (const side of [0, 1]) {
      cord(seam, .075, t => pocket(side, t));
      cord(thread, .036, t => pocket(side ? .967 : .033, t));
    }
    cord(seam, .085, t => pocket(t, 1));
    cord(thread, .044, t => pocket(t, flap ? .92 : .97));
    cord(thread, .045, t => pocket(t, .01));
  }
  stud(chest(11.55, 24, .94));

  // The stand starts inside the neckline. Both halves of the fall share
  // its top edge, then curve down to the actual shoulder and chest.
  group = shirt;
  const lining = new THREE.MeshBasicMaterial({ color: '#10182e', side: THREE.DoubleSide });
  const neck = (side, u) => {
    const a = u * PI;
    return new V(side * 7.65 * sin(a), 2.6 - 5.6 * Math.pow(Math.max(0, cos(a)), 3), 7.15 * cos(a));
  };
  // Solve for the shoulder height at a point in plan view.
  function shoulder(x, z) {
    let low = abs(x) * .25, high = 15;
    for (let i = 0; i < 14; i++) {
      const middle = (high + low) / 2;
      if (chest(x, middle).z < abs(z)) low = middle;
      else high = middle;
    }
    return new V(x, -high, z);
  }
  panel(trim, 16, 14, (u, v) => chest((u - .5) * 4.5, 2.65 + v * 3.45, .38));
  stud(chest(0, 4.75, .56));
  // A continuous dark facing behind the collar, like the inside of a shirt.
  panel(lining, 72, 16, (u, v) => {
    const a = u * tau;
    return new V(7.65 * sin(a) * v, -6.5 + .5 * v, 7.15 * cos(a) * v);
  });
  for (const side of [-1, 1]) {
    group = shirt;
    panel(lining, 60, 12, (u, v) => {
      const p = neck(side, u);
      return p.lerp(new V(p.x * .97, -6, p.z * .97), v);
    });
    const edge = Array.from({ length: 81 }, (_, i) => {
      const a = .43 + (PI - .43) * i / 80;
      const p = shoulder(side * 10.95 * sin(a), (cos(a) > 0 ? 11.92 : 8.1) * cos(a));
      p.y += .16;
      return p;
    });
    const lapel = (u, v) => {
      const p = neck(side, u);
      const i = Math.round(u * 80);
      p.lerp(edge[i], v);
      const bulge = .32 * sin(PI * v);
      p.x += side * bulge * sin(u * PI);
      p.z += bulge * cos(u * PI);
      return p;
    };
    panel(trim, 80, 24, lapel);
    cord(trim, .1, u => lapel(u, 1), 80);
    cord(trim, .105, v => lapel(0, v));
    cord(trim, .115, u => neck(side, u), 80);
  }
  // One continuous roll from tip to tip. The back edge of the triangle
  // follows the same curve as the roll, clear of the neck opening.
  group = neckerchief;
  const halfRoll = side => [
    [5.9, -2.1, -8.95], [10.3, -1.9, -5.7], [11.95, -1.9, .2],
    [10.55, -3.4, 7.1], [8.3, -6.1, 11], [5.5, -10.5, 13.25],
    [1, -18.3, 15.4], [.85, -21.5, 15.8], [1.6, -28, 14.1], [2.4, -36 + side, 13.35]
  ].map(([x, y, z]) => new V(side * x, y, z));
  const path = new THREE.CatmullRomCurve3([...halfRoll(-1).reverse(), new V(0, -2.3, -9.9), ...halfRoll(1)]);
  const tube = new THREE.TubeGeometry(path, 224, 1, 32);
  const { position, normal, uv } = tube.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = abs(2 * uv.getX(i) - 1), a = tau * uv.getY(i);
    const fold = .1 * sin(a * 4 + t * 10) + .055 * cos(7 * a - t * 8);
    const r = 1.42 + fold * smooth(t, .23, .35) - .55 * smooth(t, .52, .67) + .39 * smooth(t, .8, 1);
    const p = new V().fromBufferAttribute(position, i);
    p.addScaledVector(new V().fromBufferAttribute(normal, i), r - 1);
    p.y += abs(p.x) * .44 * smooth(t, .94, 1);
    // Gather the cloth inside the woggle rather than letting a fold
    // protrude between the leather strands.
    const gather = 1 - smooth(abs(p.y + 19.8), 1.1, 2.6);
    const radius = Math.hypot(p.x / 1.78, (p.z - 15.65) / 1.13);
    if (p.z > 0 && radius > 1 && gather > 0) {
      const scale = THREE.MathUtils.lerp(1, 1 / radius, gather);
      p.x *= scale;
      p.z = 15.65 + (p.z - 15.65) * scale;
    }
    position.setXYZ(i, p.x, p.y, p.z);
  }
  tube.computeVertexNormals();
  mesh(tube, scarf).name = 'Scarf roll';
  // The outermost layer wraps over the roll and falls down the back.
  // Sweep from the crown to the rear tangent before narrowing to the point.
  const back = (u, v) => {
    const t = .4 + .2 * u;
    const tangent = path.getTangent(t);
    const outside = new V(tangent.z, 0, -tangent.x).normalize();
    const up = tangent.clone().cross(outside);
    const angle = Math.min(1, v * 5) * PI / 2;
    const start = path.getPoint(t).addScaledVector(up, 1.43 * cos(angle))
      .addScaledVector(outside, 1.48 * sin(angle));
    if (v <= .2) return start;
    const fall = (v - .2) / .8;
    const x = start.x * (1 - fall);
    const y = THREE.MathUtils.lerp(-start.y, 24, fall);
    const folds = .18 * sin(x * .85 + fall) * sin(PI * fall);
    const z = chest(x, y, .75 + folds).z;
    const drape = THREE.MathUtils.lerp(-start.z, Math.max(-start.z, z), smooth(fall, 0, .38));
    return new V(x, -y, -Math.max(drape, z));
  };
  panel(scarf, 72, 60, back).name = 'Scarf back';
  for (const edge of [0, 1]) cord(scarf, .065, t => back(edge, t), 60);
  // Doubled leather Turk's head, with a snug inner wrap behind the braid.
  const woggle = (a, height, depth) =>
    new V((2.18 + depth) * sin(a), -19.8 + height, 15.65 + (1.55 + depth) * cos(a));
  panel(fabric('#754125'), 80, 12, (u, v) => woggle(tau * u, (v - .5) * 1.94, -.36));
  for (const strand of [-1, 1]) {
    const braid = new THREE.CatmullRomCurve3(Array.from({ length: 240 }, (_, i) => {
      const t = tau * i / 240;
      const a = 3 * t - strand * .07 * cos(5 * t);
      return woggle(a, .78 * sin(5 * t) + strand * .19, .28 * sin(10 * t));
    }), true);
    mesh(new THREE.TubeGeometry(braid, 360, .25, 12, true), leather).name = 'Woggle';
  }
  return {
    shirt, neckerchief,
    fit(section) {
      polo.visible = section.uniform_style === 'polo';
      buttonUp.visible = !polo.visible;
      pocketGroup.visible = section.uniform_pocket !== false;
      trim.color.set(section.uniform_colour || navy);
    }
  };
}
