import * as THREE from '../vendor/three/three.module.min.js';
import { buildShirt, patchGeometry } from './uniform-model.js';

const { PI, sin, cos } = Math;
const { clamp, lerp } = THREE.MathUtils;
const V = THREE.Vector3;

export function createScene(root, select, debug) {
  const find = selector => root.querySelector(selector);
  const canvas = find('[data-uniform-canvas]');
  const tooltip = find('[data-tooltip]');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-40, 40, 30, -30, 1, 300);
  const model = buildShirt();
  const badges = new THREE.Group();
  scene.add(model.shirt, badges, new THREE.HemisphereLight(0xffffff, 0xd1d8eb, 1.5));
  for (const [colour, power, x, y, z] of [
    [0xfff7ed, 2.55, -38, 57, 36], [0xc7deff, 1.9, 20, 33, -36], [0xffffff, 1.05, 40, 10, 25]
  ]) {
    const light = new THREE.DirectionalLight(colour, power);
    light.position.set(x, y, z);
    if (x < 0) {
      light.castShadow = true;
      light.shadow.mapSize.set(1536, 1536);
      Object.assign(light.shadow.camera, { left: -45, right: 45, top: 36, bottom: -62, near: 1, far: 160 });
      light.shadow.normalBias = .055;
      light.shadow.bias = -.00012;
    }
    scene.add(light);
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let current, target, frame, drag, zoom = 1;
  const editor = debug ? createEditor(root, requestDraw) : null;

  // Render only on interaction, resize and texture completion.
  function requestDraw() {
    frame ??= requestAnimationFrame(draw);
  }

  function draw() {
    frame = null;
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    if (!aspect || !target) return;
    const progress = reduced.matches ? 1 : clamp((performance.now() - target.start) / 420, 0, 1);
    const t = 1 - (1 - progress) ** 3;
    const from = target.from;
    current = {
      yaw: lerp(from.yaw, target.yaw, t),
      pitch: lerp(from.pitch, target.pitch, t),
      center: from.center.clone().lerp(target.center, t),
      width: lerp(from.width, target.width, t),
      height: lerp(from.height, target.height, t)
    };
    const { center, yaw, pitch, width, height } = current;
    const half = Math.max(height, width / aspect) / (2 * zoom);
    camera.top = half;
    camera.bottom = -half;
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.position.set(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch))
      .multiplyScalar(140).add(center);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (progress < 1) requestDraw();
  }

  function move(pose, animate = true) {
    const from = current && animate ? current : pose;
    target = { ...pose, from, start: performance.now() - (from === pose ? 500 : 0) };
    requestDraw();
  }

  function focus(view, family) {
    tooltip.hidden = true;
    zoom = 1;
    const side = view === 'front' ? 0 : view === 'left_sleeve' ? 1 : -1;
    const pose = side
      ? { yaw: side * 1.51, pitch: .39, center: new V(side * 30, -16.6, 0), width: 32, height: 41 }
      : { yaw: 0, pitch: .105, center: new V(0, -22, 5), width: 75, height: 57 };
    const bounds = new THREE.Box3();
    for (const mesh of badges.children) {
      const active = family === mesh.userData.family;
      mesh.material.color.setScalar(!family || active ? 1 : .48);
      if (active) bounds.expandByObject(mesh);
    }
    if (!bounds.isEmpty()) {
      const size = bounds.getSize(new V());
      bounds.getCenter(pose.center);
      pose.width = Math.max(23, (side ? size.z : size.x) * 1.75);
      pose.height = Math.max(21, size.y * 1.8);
      if (family.patches[0].shoulder) {
        pose.pitch = 1.08;
        pose.height = 35;
        pose.width = 51;
      } else if (side) {
        pose.yaw = side * (PI / 2 + family.patches[0].x / 11);
        pose.pitch = pose.center.y > -11 ? .68 : .31;
      }
    }
    move(pose);
  }

  function dress(section, families) {
    model.fit(section);
    renderer.shadowMap.needsUpdate = true;
    for (const mesh of badges.children) {
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
    badges.clear();
    for (const family of families) {
      for (const patch of family.patches) {
        const material = new THREE.MeshBasicMaterial({ alphaTest: .34, side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(patchGeometry(family.surface, patch), material);
        mesh.visible = false;
        mesh.userData = { family, patch };
        badges.add(mesh);
        patch.image.then(image => {
          if (mesh.parent !== badges) return;
          const texture = new THREE.CanvasTexture(image);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 4;
          material.map = texture;
          material.needsUpdate = true;
          mesh.visible = true;
          requestDraw();
        });
      }
    }
    editor?.refresh(badges.children);
    requestDraw();
  }

  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    ray.setFromCamera(pointer, camera);
    const badge = ray.intersectObjects(badges.children, false).find(item => item.object.visible);
    if (!badge) return null;
    // Reject badges hidden by the shirt or scarf on the far side.
    const surfaces = [];
    model.shirt.traverseVisible(item => { if (item.isMesh) surfaces.push(item); });
    if (ray.intersectObjects(surfaces, false)[0]?.distance < badge.distance - .02) return null;
    return badge.object.userData;
  }

  function rotate(dx, dy) {
    const yaw = current.yaw + dx;
    const pitch = clamp(current.pitch + dy, -.55, 1.3);
    move({ ...current, yaw, pitch }, false);
  }
  function magnify(direction) {
    zoom = clamp(zoom * 1.25 ** direction, .65, 3);
    requestDraw();
  }
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !current) return;
    tooltip.hidden = true;
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, moved: false, pose: current };
  });
  canvas.addEventListener('pointermove', event => {
    if (!event.isPrimary || !current) return;
    if (drag) {
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      const yaw = drag.pose.yaw - dx * PI / canvas.clientWidth;
      const pitch = clamp(drag.pose.pitch + dy * .006, -.55, 1.3);
      move({ ...drag.pose, yaw, pitch }, false);
      return;
    }
    if (event.pointerType === 'touch') return;
    const item = hit(event);
    canvas.style.cursor = item ? 'pointer' : 'grab';
    tooltip.hidden = !item;
    if (!item) return;
    const { patch, family } = item;
    tooltip.textContent = patch.name || (patch.icon?.startsWith('oas-') ? 'OAS · ' + patch.id : family.label);
    tooltip.style.left = clamp(event.offsetX + 12, 0, canvas.clientWidth - tooltip.offsetWidth) + 'px';
    tooltip.style.top = Math.max(0, event.offsetY - tooltip.offsetHeight - 10) + 'px';
  });
  canvas.addEventListener('pointerup', event => {
    if (!drag || !event.isPrimary) return;
    if (!drag.moved) {
      const item = hit(event);
      select(item?.family, item?.patch);
    }
    drag = null;
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('pointerleave', () => { tooltip.hidden = true; });
  canvas.addEventListener('keydown', event => {
    if (!current) return;
    switch (event.key) {
      case 'ArrowLeft': rotate(-.15, 0); break;
      case 'ArrowRight': rotate(.15, 0); break;
      case 'ArrowUp': rotate(0, .12); break;
      case 'ArrowDown': rotate(0, -.12); break;
      case '+': case '=': magnify(1); break;
      case '-': magnify(-1); break;
      case 'Home': case 'Escape': select(null); break;
      default: return;
    }
    event.preventDefault();
  });
  for (const button of root.querySelectorAll('[data-zoom]')) {
    button.addEventListener('click', () => magnify(Number(button.dataset.zoom)));
  }
  find('[data-reset]').addEventListener('click', () => select(null));
  const scarf = find('[data-scarf]');
  model.neckerchief.visible = scarf.checked;
  scarf.addEventListener('change', () => {
    model.neckerchief.visible = scarf.checked;
    renderer.shadowMap.needsUpdate = true;
    requestDraw();
  });
  new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    requestDraw();
  }).observe(canvas);
  return { dress, focus };
}

// Local ?badgeDebug editor. Change the pattern coordinates, then copy the
// edited patch back to the placement file. No independent projection planes.
function createEditor(root, redraw) {
  const form = document.createElement('div');
  form.className = 'uniform-debug';
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Edit badge');
  const output = document.createElement('textarea');
  output.readOnly = true;
  output.setAttribute('aria-label', 'Patch YAML');
  form.append(select);
  let meshes;
  const fields = ['x', 'y', 'w', 'h', 'depth', 'roll'];
  for (const field of fields) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'number';
    input.name = field;
    input.step = field === 'roll' ? '1' : '0.05';
    input.addEventListener('input', () => {
      if (!Number.isFinite(input.valueAsNumber)) return;
      const mesh = meshes[select.selectedIndex];
      const { family, patch } = mesh.userData;
      patch[field] = clamp(input.valueAsNumber, ['w', 'h'].includes(field) ? .1 : -180, 180);
      mesh.geometry.dispose();
      mesh.geometry = patchGeometry(family.surface, patch);
      update();
      redraw();
    });
    label.append(field, input);
    form.append(label);
  }
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copy YAML';
  copy.onclick = () => navigator.clipboard.writeText(output.value);
  form.append(output, copy);
  root.querySelector('.uniform-shell').append(form);
  function update() {
    const { image, ...patch } = meshes[select.selectedIndex].userData.patch;
    for (const input of form.querySelectorAll('input')) {
      if (document.activeElement !== input) input.value = patch[input.name] ?? (input.name === 'depth' ? .18 : 0);
    }
    output.value = JSON.stringify(patch);
  }
  select.onchange = update;
  return { refresh(items) {
    meshes = items;
    select.replaceChildren(...items.map(mesh => new Option(mesh.userData.patch.id)));
    update();
  } };
}
