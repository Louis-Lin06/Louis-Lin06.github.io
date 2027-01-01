/* The exoskeleton actuator in 3D. Mounts into every <div data-part="cad-model"></div>.
   Built from plain shapes after the three SolidWorks screenshots on the Projects page, so sizes are approximate.
   The metal keeps its own neutral greys. Background, lines and text follow the site's colours. Units: 1 = motor radius (46 mm). */
(() => {
const base = new URL('.', document.currentScript.src);
const tr = s => (window.I18N ? window.I18N.t(s, s) : s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const CAP = 'Drag to turn it. Redrawn from my SolidWorks CAD, so sizes are approximate.';
// Along the axis, in order. Names confirmed by Louis.
const NAMES = ['Custom cycloidal drive', 'Motor-to-drive coupling shaft', 'Mounting plate', 'Eaglepower 8308 brushless motor', 'Motor cover', 'Motor controller', 'Controller cover'];

// Resting view as fractions of the frame: where each line touches its part, and the box around each part.
// Used to label the still picture before (or without) the live model. Regenerate if the model changes.
const REST = [[[0.183,0.411],[0.238,0.567],[0.359,0.314],[0.444,0.61],[0.557,0.279],[0.75,0.55],[0.878,0.289]],[[0.073,0.411,0.238,0.645],[0.218,0.465,0.277,0.567],[0.306,0.316,0.432,0.684],[0.378,0.363,0.523,0.612],[0.516,0.267,0.695,0.665],[0.723,0.33,0.828,0.556],[0.86,0.281,0.963,0.568]]];

// Each name sits next to its own part, above and below in turn, joined by a short line
function place(el, points, boxes) {
  const tags = [...el.querySelectorAll('.cm-tag')], lines = [...el.querySelectorAll('line')], W = el.clientWidth, H = el.clientHeight;
  const spots = points.map(([x, y], i) => { const w = tags[i].offsetWidth, h = tags[i].offsetHeight, up = i % 2 === 0; return { i, up, w, h, px: x * W, py: y * H, x: x * W, y: y * H + (up ? -1 : 1) * (12 + h / 2) }; });
  [true, false].forEach(u => { // keep names apart and inside the frame
    const list = spots.filter(n => n.up === u).sort((a, b) => a.x - b.x);
    list.forEach((n, k) => { const q = list[k - 1]; n.x = Math.max(n.x, n.w / 2 + 2, q ? q.x + (q.w + n.w) / 2 + 2 : 0); });
    for (let k = list.length - 1, edge = W - 2; k >= 0; k--) { const n = list[k]; n.x = Math.min(n.x, edge - n.w / 2); edge = n.x - n.w / 2 - 2; }
  });
  spots.forEach(n => {
    for (const [l, t, r, b] of boxes) if (l * W < n.x + n.w / 2 && r * W > n.x - n.w / 2) n.y = n.up ? Math.min(n.y, t * H - 6 - n.h / 2) : Math.max(n.y, b * H + 6 + n.h / 2); // never cover a part
    n.y = clamp(n.y, n.h / 2 + 2, H - n.h / 2 - 2);
    tags[n.i].style.transform = `translate(${n.x.toFixed(1)}px,${n.y.toFixed(1)}px) translate(-50%,-50%)`;
    const ends = { x1: n.px, y1: n.py, x2: n.x, y2: n.y + (n.up ? 1 : -1) * n.h / 2 };
    for (const k in ends) lines[n.i].setAttribute(k, ends[k].toFixed(1));
  });
}

const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(`could not load ${src}`)); document.head.append(s); });

async function build(el, canvas, ready) {
  if (!window.CAD_THREE) await load(new URL('three-bundle.min.js?v=20270101b', base).href);
  const T = window.CAD_THREE, { RoomEnvironment } = T;
  const stage = canvas.parentElement;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 200);
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture;
  const key = new T.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 6, 7); scene.add(key);

  const mat = (color, metalness = .9, roughness = .36) => new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });
  const steel = mat(0x8d919c), dark = mat(0x4b4e57), black = mat(0x101114, .2, .7), green = mat(0x1d6b46, .1, .6), blue = mat(0x1a2fb0, .1, .45), brass = mat(0xb98a35);
  const edge = new T.LineBasicMaterial({ color: 0x15161a, transparent: true, opacity: .42 });

  // Everything is modelled along z, then turned so that z runs along the actuator's axis.
  const add = (g, geo, m, z = 0, lines = true) => {
    const mesh = new T.Mesh(geo, m); mesh.position.z = z; g.add(mesh);
    if (lines) { const e = new T.LineSegments(geo.userData.outline || new T.EdgesGeometry(geo, 28), edge); e.position.z = z; g.add(e); }
    return mesh;
  };
  const circle = (r, x = 0, y = 0) => { const p = new T.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
  const ring = (n, r, size, off = 0) => Array.from({ length: n }, (_, i) => { const a = off + i / n * Math.PI * 2; return circle(size, Math.cos(a) * r, Math.sin(a) * r); });
  // Flat faces get exact normals and round walls get radial ones, so metal shades smoothly
  const smooth = (geo, radii) => {
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i += 3) {
      const z = [0, 1, 2].map(j => p.getZ(i + j)), q = [0, 1, 2].map(j => Math.hypot(p.getX(i + j), p.getY(i + j)));
      const flat = Math.max(...z) - Math.min(...z) < 1e-5, wall = radii.find(r => q.every(v => Math.abs(v - r) < .004));
      for (let j = 0; j < 3; j++) {
        if (flat) n.setXYZ(i + j, 0, 0, n.getZ(i) < 0 || z[0] < 1e-5 ? -1 : 1);
        else if (wall) { const d = wall === radii[0] ? 1 : -1; n.setXYZ(i + j, d * p.getX(i + j) / q[j], d * p.getY(i + j) / q[j], 0); }
      }
    }
    return geo;
  };
  const plate = (r, holes, depth, bevel = .012) => {
    const s = new T.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2, false); s.holes.push(...holes);
    const geo = new T.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 96 }).translate(0, 0, bevel);
    const pts = [];
    for (const path of [s, ...holes]) { const c = path.getPoints(path === s ? 96 : 32); for (const z of [0, depth]) c.forEach((a, i) => { const b = c[(i + 1) % c.length]; pts.push(a.x, a.y, z, b.x, b.y, z); }); }
    geo.userData.outline = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    return smooth(geo, [r + bevel]);
  };
  const sector = (r1, r2, a, b, depth) => {
    const s = new T.Shape(); s.absarc(0, 0, r2, a, b, false); s.absarc(0, 0, r1, b, a, true);
    const geo = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 24 }); geo.userData.outline = new T.EdgesGeometry(geo, 28); return smooth(geo, [r2, r1]);
  };
  const bolts = (g, n, r, size, z, off = 0) => ring(n, r, size, off).forEach(p => { const c = p.getPoint(0); const geo = new T.CircleGeometry(size, 18); geo.translate(c.x - size, c.y, 0); add(g, geo, black, z, false); });

  const drive = new T.Group();
  const prof = [[0, 0], [.97, 0], [1, .03], [1, .2], [.975, .21], [.975, .24], [1, .25], [1, .82], [.975, .83], [.975, .86], [1, .87], [1, .97], [.97, 1], [.44, 1], [.44, .95], [.36, .95], [.36, .99], [0, .99]];
  add(drive, new T.LatheGeometry(prof.map(p => new T.Vector2(...p)), 180).rotateX(Math.PI / 2), steel);
  bolts(drive, 8, .87, .035, 1.002); bolts(drive, 8, .25, .028, .993); bolts(drive, 1, 0, .035, .993);

  const coupler = new T.Group(); add(coupler, plate(.43, [], .3), steel); bolts(coupler, 4, .27, .035, .302); bolts(coupler, 1, 0, .035, .302);

  const mount = new T.Group(); add(mount, plate(1.55, [circle(.84), ...ring(8, 1.36, .05), ...ring(8, 1.05, .035, .3), ...ring(16, 1.2, .018, .1)], .1), steel);

  // Eaglepower 8308: 92 x 28.5 mm outside, gold faces with open spokes, black rotor band, thin shaft
  const bldc = new T.Group(), gold = mat(0xc2974f, .55, .45), coil = mat(0x6b4a24, .3, .6);
  const pocket = k => { const c = k / 6 * Math.PI * 2, q = new T.Path(); q.absarc(0, 0, .8, c - .36, c + .36, false); q.absarc(0, 0, .46, c + .24, c - .24, true); q.closePath(); return q; };
  const pockets = Array.from({ length: 6 }, (_, k) => pocket(k));
  add(bldc, plate(.988, [circle(.17), ...pockets, ...ring(6, .33, .028, .52)], .07), gold);
  add(bldc, plate(.97, [], .02), coil, .1, false);
  add(bldc, plate(.97, [], .4), black, .12);
  add(bldc, plate(.988, [], .08), gold, .54);
  add(bldc, new T.CylinderGeometry(.055, .055, .36, 32).rotateX(Math.PI / 2).translate(0, 0, -.1), steel);

  const housing = new T.Group();
  add(housing, plate(1.55, [circle(1.06), ...ring(8, 1.36, .05)], .1), steel);
  add(housing, plate(1.17, [circle(1.06)], .2), steel, .1);
  const n = 16, w = Math.PI * 2 / n;
  for (let i = 0; i < n; i++) add(housing, sector(1.06, 1.17, i * w + .1, (i + 1) * w - .1 + .02, .5), steel, .28);
  add(housing, plate(1.17, [circle(1.06)], .16), steel, .76);
  add(housing, plate(1.13, [circle(.25), ...ring(8, .94, .035), ...ring(6, .55, .03, .2)], .1), steel, .9);

  const board = new T.Group();
  const box = new T.Shape(), a = .56, c = .16; // rounded square shell
  box.moveTo(-a + c, -a).lineTo(a - c, -a).quadraticCurveTo(a, -a, a, -a + c).lineTo(a, a - c).quadraticCurveTo(a, a, a - c, a).lineTo(-a + c, a).quadraticCurveTo(-a, a, -a, a - c).lineTo(-a, -a + c).quadraticCurveTo(-a, -a, -a + c, -a);
  add(board, plate(.8, [], .07), steel);
  add(board, new T.ExtrudeGeometry(box, { depth: .5, bevelEnabled: false, curveSegments: 8 }), dark, .07);
  for (const s of [1, -1]) {
    const side = new T.Group(); side.rotation.x = s > 0 ? 0 : Math.PI; side.position.z = s > 0 ? 0 : .64;
    add(side, new T.BoxGeometry(.78, .03, .42).translate(0, .58, .32), green);
    add(side, new T.BoxGeometry(.52, .09, .13).translate(.06, .62, .42), blue);
    for (let i = 0; i < 9; i++) add(side, new T.BoxGeometry(.022, .02, .05).translate(-.15 + i * .052, .672, .42), brass, 0, false);
    add(side, new T.BoxGeometry(.2, .05, .12).translate(-.2, .61, .22), black); add(side, new T.BoxGeometry(.13, .06, .1).translate(.22, .61, .21), black);
    board.add(side);
  }

  const cover = new T.Group(), gap = .62;
  add(cover, plate(1.06, [circle(.9), ...ring(6, .98, .025)], .1), steel);
  for (const s of [0, Math.PI]) add(cover, sector(.92, 1.0, s + gap, s + Math.PI - gap, .34), steel, .1); // two side windows
  add(cover, plate(1, [circle(.92)], .2), steel, .44); add(cover, plate(1, [], .06), steel, .62);

  // [part, place along the axis]
  const rig = new T.Group(), parts = [[drive, -5.6], [coupler, -4.05], [mount, -2.35], [bldc, -1.5], [housing, 0], [board, 1.95], [cover, 3.35]];
  const turn = new T.Group(); parts.forEach(([p]) => rig.add(p)); rig.rotation.y = Math.PI / 2; turn.add(rig); const pose = new T.Group(); pose.add(turn); scene.add(pose);

  let yaw = 0, pitch = 0, W = 0, H = 0, queued = false, drag = null;
  const extent = [[0, 1, 1], [0, .3, .43], [0, .1, 1.56], [-.28, .62, 1], [0, 1, 1.56], [0, .7, .85], [0, .68, 1.06]];
  const rims = [[0, 1, 1], [0, .3, .43], [0, .1, 1.56], [0, .62, 1], [0, .1, 1.56], [0, .07, .8], [0, .1, 1.06]]; // where each name's line touches its part
  const v = new T.Vector3();
  const aim = (y, p) => {
    pose.rotation.set(0, 0, 0);
    pose.rotateZ(.1); pose.rotateY(-.36 + y); pose.rotateX(.28 + p);
    pose.updateMatrixWorld(true);
  };
  parts.forEach(([p, z]) => { p.position.z = z; });
  // calls back with every point around both ends of a part
  const around = (i, list, n, fn) => { for (const z of list[i].slice(0, 2)) for (let a = 0; a < n; a++) { const t = a / n * Math.PI * 2, r = list[i][2]; fn(v.set(Math.cos(t) * r, Math.sin(t) * r, z).applyMatrix4(parts[i][0].matrixWorld)); } };
  const frame = () => {
    queued = false; if (!W) return;
    aim(0, 0); // fit to the resting angle, so the size stays steady while turning
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    parts.forEach((_, i) => around(i, extent, 16, q => { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }));
    const scale = W * .9 / (x1 - x0);
    aim(yaw, pitch);
    cam.position.set((x0 + x1) / 2, (y0 + y1) / 2 - .02 * H / scale, H / scale / (2 * Math.tan(cam.fov * Math.PI / 360)));
    renderer.render(scene, cam);
    cam.updateMatrixWorld();
    const frac = q => { q.project(cam); return [(q.x + 1) / 2, (1 - q.y) / 2]; };
    const boxes = parts.map((_, i) => {
      const b = [1e9, 1e9, -1e9, -1e9];
      around(i, extent, 16, q => { const [x, y] = frac(q); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); });
      return b;
    });
    const points = parts.map((_, i) => { let best = null; around(i, rims, 32, q => { const p = frac(q); if (!best || (i % 2 ? p[1] > best[1] : p[1] < best[1])) best = p; }); return best; });
    place(el, points, boxes);
    if (ready) { ready(); ready = null; }
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  new ResizeObserver(() => { W = stage.clientWidth; H = stage.clientHeight; if (!W) return; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); frame(); }).observe(stage);
  document.addEventListener('langchange', ask);
  canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; yaw += (e.clientX - drag[0]) * .008; pitch = clamp(pitch + (e.clientY - drag[1]) * .006, -1.2, 1.2); drag = [e.clientX, e.clientY]; ask(); });
  ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => { drag = null; }));
  canvas.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }[e.key];
    if (d) { e.preventDefault(); e.stopPropagation(); // the gallery also listens for arrow keys
      yaw += d[0]; pitch = clamp(pitch + d[1], -1.2, 1.2); ask(); }
  });
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', ask);
}

function mount(el) {
  // a still picture with its names shows straight away; the live model replaces it once it is ready
  el.innerHTML = `<img src="${new URL('actuator.webp', base)}" alt=""><canvas tabindex="0" role="img"></canvas><svg aria-hidden="true">${NAMES.map(() => '<line/>').join('')}</svg>${NAMES.map(n => `<span class="cm-tag" data-t="${n}"></span>`).join('')}`;
  const canvas = el.querySelector('canvas'); let live = false;
  const still = () => { if (!live && REST) place(el, ...REST); };
  const text = () => { el.querySelectorAll('[data-t]').forEach(n => { n.textContent = tr(n.dataset.t); }); canvas.setAttribute('aria-label', tr(CAP)); still(); };
  document.addEventListener('langchange', text); text();
  new ResizeObserver(still).observe(el);
  if (document.fonts) document.fonts.ready.then(still);
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return; io.disconnect();
    build(el, canvas, () => { live = true; el.classList.add('live'); }).catch(err => console.warn('Live 3D model unavailable, keeping the still picture', err));
  }, { rootMargin: '600px' });
  io.observe(el);
}
const start = () => document.querySelectorAll('[data-part="cad-model"]').forEach(mount);
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
