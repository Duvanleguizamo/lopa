// LOPA – anillo en 3D (three.js). Se actualiza con: estilo, metal, piedra, forma y quilates.
import * as THREE from './three.module.min.js';
import { OrbitControls } from './OrbitControls.js';
import { RoomEnvironment } from './RoomEnvironment.js';

const SHAPE_PATHS = {
  redondo: 'M12 2 A10 10 0 1 1 11.99 2 Z',
  princesa: 'M3 3 H21 V21 H3Z',
  ovalado: 'M12 1.5 C17 1.5 19 6.5 19 12 C19 17.5 17 22.5 12 22.5 C7 22.5 5 17.5 5 12 C5 6.5 7 1.5 12 1.5Z',
  esmeralda: 'M8 2 H16 L19 5 V19 L16 22 H8 L5 19 V5Z',
  cojin: 'M7 3 H17 Q21 3 21 7 V17 Q21 21 17 21 H7 Q3 21 3 17 V7 Q3 3 7 3Z',
  pera: 'M12 1.5 C16 6 19 10.5 19 15 A7 7 0 0 1 5 15 C5 10.5 8 6 12 1.5Z',
  corazon: 'M12 21.5 L3.5 12.5 A5 5 0 0 1 12 6 A5 5 0 0 1 20.5 12.5Z',
  marquesa: 'M12 1.5 C17 6 18.5 9 18.5 12 C18.5 15 17 18 12 22.5 C7 18 5.5 15 5.5 12 C5.5 9 7 6 12 1.5Z'
};
const METAL_COLORS = { blanco: 0xdfe2e6, platino: 0xcfd4da, amarillo: 0xf0c76a, rosa: 0xf0ae94 };
const STONE_LOOK = {
  natural: { color: 0xffffff, emissive: 0xd8d8d8 },
  lab: { color: 0xffffff, emissive: 0xd8d8d8 },
  esmeralda: { color: 0x2cc276, emissive: 0x0b7a3f },
  zafiro: { color: 0x5b8cff, emissive: 0x1f46b0 }
};

/* ---------- outline sampling from the SVG path (in the browser) ---------- */
const outlineCache = {};
function outline(shape, n = 64) {
  const key = shape + n;
  if (outlineCache[key]) return outlineCache[key];
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden';
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', SHAPE_PATHS[shape] || SHAPE_PATHS.redondo);
  svg.appendChild(p); document.body.appendChild(svg);
  const L = p.getTotalLength(), pts = [];
  for (let i = 0; i < n; i++) { const q = p.getPointAtLength(L * i / n); pts.push([q.x, q.y]); }
  document.body.removeChild(svg);
  let cx = 0, cy = 0; pts.forEach(q => { cx += q[0]; cy += q[1]; }); cx /= n; cy /= n;
  let xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), s = Math.max(w, h);
  // flip vertically so the stone sits the same way as its icon (heart lobes up, pear tip up)
  let out = pts.map(q => [(q[0] - cx) / s, -(q[1] - cy) / s]);
  // keep a consistent winding
  let area = 0; for (let i = 0; i < n; i++) { const a = out[i], b = out[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) out = out.reverse();
  outlineCache[key] = out;
  return out;
}

/* ---------- faceted gem geometry from an outline ---------- */
function gemGeometry(shape, size) {
  const o = outline(shape, shape === 'princesa' || shape === 'esmeralda' ? 48 : 64);
  const n = o.length;
  const D = size;
  const ring = (scale, y) => o.map(([x, z]) => new THREE.Vector3(z * D * scale, y, x * D * scale));
  const gTop = ring(1, 0.025 * D), gBot = ring(1, -0.025 * D);
  const crownMid = ring(0.8, 0.10 * D), table = ring(0.5, 0.16 * D);
  const pavMid = ring(0.55, -0.24 * D);
  const apex = new THREE.Vector3(0, -0.43 * D, 0), tc = new THREE.Vector3(0, 0.185 * D, 0);
  const pos = [];
  const tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    quad(gTop[i], gTop[j], crownMid[j], crownMid[i]);
    if (i % 2 === 0) { const k = (i + 2) % n; tri(crownMid[i], crownMid[k], table[(i + 1) % n]); }
    quad(crownMid[i], crownMid[j], table[j], table[i]);
    tri(table[i], table[j], tc);
    quad(gBot[j], gBot[i], gTop[i], gTop[j]);
    quad(gBot[i], gBot[j], pavMid[j], pavMid[i]);
    tri(pavMid[i], pavMid[j], apex);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  let mx = 0, mz = 0;
  for (let i = 0; i < pos.length; i += 3) { mx = Math.max(mx, Math.abs(pos[i])); mz = Math.max(mz, Math.abs(pos[i + 2])); }
  const uv = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(0.5 + pos[i] / (2 * mx), 0.5 - pos[i + 2] / (2 * mz));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function createRing3D(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y';

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;

  // high-contrast "studio" for the stones: dark room with bright softboxes -> sparkle
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: 0x4a4a52, side: THREE.BackSide })));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const th = rnd() * Math.PI * 2, ph = Math.acos(1 - 2 * rnd()), r = 40;
    const w = 6 + rnd() * 16, h = 4 + rnd() * 12;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: i % 4 === 0 ? 0xfff0d8 : (i % 5 === 0 ? 0xdde8ff : 0xffffff) }));
    m.position.set(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)); m.lookAt(0, 0, 0); studio.add(m);
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  top.position.set(0, 42, 0); top.lookAt(0, 0, 0); studio.add(top);
  const studioEnv = pmrem.fromScene(studio, 0.0).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 300);
  camera.position.set(0, 40, 38);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0);
  controls.enableDamping = true; controls.enablePan = false; controls.enableZoom = false;
  controls.autoRotate = true; controls.autoRotateSpeed = 1.1;
  controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.35;

  let resumeT;
  controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(resumeT); });
  controls.addEventListener('end', () => { resumeT = setTimeout(() => { controls.autoRotate = true; }, 4000); });

  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(10, 25, 15); scene.add(key);
  const rim = new THREE.DirectionalLight(0xfff2e0, 1.2); rim.position.set(-15, 10, -10); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));

  // soft contact shadow
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sx = sc.getContext('2d'); const gr = sx.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(60,45,30,.35)'); gr.addColorStop(1, 'rgba(60,45,30,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(34, 30), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -4.02; scene.add(shadow);

  const group = new THREE.Group(); scene.add(group);
  const FLOOR = -4;
  const metalMat = new THREE.MeshPhysicalMaterial({ color: METAL_COLORS.blanco, metalness: 1, roughness: 0.13, clearcoat: 0.4, clearcoatRoughness: 0.08, envMapIntensity: 1.25 });
  const accentMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xd0d0d0, emissiveIntensity: 0.6, metalness: 0.1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.0, flatShading: true });
  const stoneMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xd8d8d8, emissiveIntensity: 0.62, metalness: 0.1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.0, iridescence: 0.3, flatShading: true });

  // band: rounded profile lathed around Y, then turned so the finger axis is X
  const R_IN = 8.6, THICK = 1.55, WIDTH = 2.1;
  function bandGeometry() {
    const prof = [], rr = 0.45;
    const pts = [[R_IN, -WIDTH / 2], [R_IN + THICK, -WIDTH / 2], [R_IN + THICK, WIDTH / 2], [R_IN, WIDTH / 2]];
    for (let k = 0; k < 4; k++) {
      const [x, y] = pts[k];
      const sxn = k === 0 || k === 3 ? 1 : -1, syn = k < 2 ? 1 : -1;
      const cx = x + sxn * rr, cy = y + syn * rr;
      const a0 = [Math.PI, 1.5 * Math.PI, 0, 0.5 * Math.PI][k];
      for (let s = 0; s <= 6; s++) { const a = a0 + (s / 6) * Math.PI / 2; prof.push(new THREE.Vector2(cx + rr * Math.cos(a), cy + rr * Math.sin(a))); }
    }
    prof.push(prof[0].clone());
    const g = new THREE.LatheGeometry(prof, 160);
    g.rotateZ(Math.PI / 2);
    return g;
  }
  const band = new THREE.Mesh(bandGeometry(), metalMat);

  // ---- engraving on the inner surface of the band (opposite the stone) ----
  const engCanvas = document.createElement('canvas'); engCanvas.width = 2048; engCanvas.height = 200;
  const engTex = new THREE.CanvasTexture(engCanvas); engTex.colorSpace = THREE.SRGBColorSpace; engTex.anisotropy = 8;
  const ARC = 1.55;
  const engGeo = new THREE.CylinderGeometry(R_IN - 0.03, R_IN - 0.03, WIDTH * 0.72, 64, 1, true, 1.5 * Math.PI - ARC / 2, ARC);
  engGeo.rotateZ(Math.PI / 2);
  const engMat = new THREE.MeshStandardMaterial({ map: engTex, transparent: true, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const engMesh = new THREE.Mesh(engGeo, engMat);
  let engText = '';
  function drawEngraving() {
    const c = engCanvas.getContext('2d');
    c.clearRect(0, 0, engCanvas.width, engCanvas.height);
    if (!engText) { engTex.needsUpdate = true; return; }
    c.save();
    c.translate(0, engCanvas.height); c.scale(1, -1);   // read correctly from inside the ring
    c.font = 'italic 600 150px "Cormorant Garamond", Georgia, serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const x = engCanvas.width / 2, y = engCanvas.height / 2 + 8;
    let fs = 150; while (fs > 60 && c.measureText(engText).width > engCanvas.width * 0.92) { fs -= 6; c.font = 'italic 600 ' + fs + 'px "Cormorant Garamond", Georgia, serif'; }
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillText(engText, x + 2, y + 2);   // light edge of the cut
    c.fillStyle = 'rgba(30,22,14,0.85)'; c.fillText(engText, x, y);              // the cut itself
    c.restore();
    engTex.needsUpdate = true;
  }

  let current = {};
  function clearGroup() {
    while (group.children.length) {
      const c = group.children.pop();
      if (c.geometry && c !== band) c.geometry.dispose();
    }
  }
  const sph = new THREE.SphereGeometry(1, 20, 14);
  function addProng(x1, y1, z1, x2, y2, z2, r) {
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2);
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, len, 14), metalMat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    group.add(m);
    const tip = new THREE.Mesh(sph, metalMat); tip.scale.setScalar(r * 1.05); tip.position.copy(b); group.add(tip);
  }
  function addSmallGem(x, y, z, d, normal) {
    const m = new THREE.Mesh(smallGemGeo, accentMat);
    m.position.set(x, y, z); m.scale.setScalar(d);
    if (normal) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    group.add(m);
    const seat = new THREE.Mesh(sph, metalMat); seat.scale.set(d * 0.52, d * 0.18, d * 0.52); seat.position.set(x, y - 0.05, z);
    if (normal) { seat.quaternion.copy(m.quaternion); seat.position.copy(m.position).addScaledVector(normal, -d * 0.12); }
    group.add(seat);
  }
  const smallGemGeo = gemGeometry('redondo', 1);
  const tex = new THREE.TextureLoader().load(new URL('../img/piedras/diamante-textura.jpg', import.meta.url).href, () => {});
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  stoneMat.map = tex; stoneMat.emissiveMap = tex; accentMat.map = tex; accentMat.emissiveMap = tex;
  stoneMat.envMap = studioEnv; accentMat.envMap = studioEnv;

  function build(o) {
    clearGroup();
    group.add(band);
    group.add(engMesh);
    metalMat.color.setHex(METAL_COLORS[o.metal] || METAL_COLORS.blanco);
    const look = STONE_LOOK[o.stone] || STONE_LOOK.natural;
    stoneMat.color.setHex(look.color); stoneMat.emissive.setHex(look.emissive); stoneMat.needsUpdate = true;

    const D = 6.5 * Math.cbrt(o.carat || 1);           // stone width in mm
    const topY = R_IN + THICK;                           // outer top of band
    const gy = topY + 2.6 + D * 0.12;                    // girdle height
    const ol = outline(o.shape);
    const gem = new THREE.Mesh(gemGeometry(o.shape, D), stoneMat);
    gem.position.y = gy; group.add(gem);
    const pt = (i, scale, y) => { const [x, z] = ol[i]; return [z * D * scale, y, x * D * scale]; };

    // gallery / basket under the stone
    const gal = new THREE.Mesh(new THREE.TorusGeometry(D * 0.3, 0.28, 12, 48), metalMat);
    gal.rotation.x = Math.PI / 2; gal.position.y = topY + 1.0; group.add(gal);

    if (o.style === 'bisel') {
      const shp = new THREE.Shape(), hole = new THREE.Path();
      const outer = ol.map(([x, z]) => [z * (D + 1.0), x * (D + 1.0)]), inner = ol.map(([x, z]) => [z * (D - 0.35), x * (D - 0.35)]);
      outer.forEach(([a, b], i) => i ? shp.lineTo(a, b) : shp.moveTo(a, b));
      inner.forEach(([a, b], i) => i ? hole.lineTo(a, b) : hole.moveTo(a, b));
      shp.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(shp, { depth: 1.1, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.16, bevelSegments: 3, curveSegments: 4 });
      g.rotateX(-Math.PI / 2);
      const rimm = new THREE.Mesh(g, metalMat); rimm.position.y = gy - 0.95; group.add(rimm);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(D * 0.42, D * 0.25, gy - topY - 0.6, 32), metalMat);
      cup.position.y = (gy + topY) / 2 - 0.6; group.add(cup);
    } else {
      // prongs: 4 at the diagonals of the outline (pear/heart/marquise get a tip prong)
      const n = ol.length;
      let idx;
      if (o.shape === 'pera' || o.shape === 'marquesa' || o.shape === 'corazon') idx = [0, Math.round(n * 0.3), Math.round(n * 0.5), Math.round(n * 0.7)];
      else idx = [Math.round(n * 0.125), Math.round(n * 0.375), Math.round(n * 0.625), Math.round(n * 0.875)];
      const pr = 0.42 + D * 0.02;
      idx.forEach(i => {
        const [x, , z] = pt(i % n, 1.04, 0);
        const [bx, , bz] = pt(i % n, 0.32, 0);
        addProng(bx, topY + 0.2, bz, x, gy + 0.55, z, pr);
      });
    }

    if (o.style === 'halo' || o.style === 'vintage') {
      const off = o.style === 'halo' ? 1.05 : 0.95;
      // frame under the halo
      const curve = new THREE.CatmullRomCurve3(ol.map(([x, z]) => new THREE.Vector3(z * D * off + Math.sign(z) * 0.55, gy - 0.35, x * D * off + Math.sign(x) * 0.55)), true);
      const frame = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, o.style === 'halo' ? 0.55 : 0.42, 10, true), metalMat);
      group.add(frame);
      const len = curve.getLength();
      if (o.style === 'halo') {
        const cnt = Math.max(14, Math.round(len / 1.05));
        for (let i = 0; i < cnt; i++) { const p = curve.getPointAt(i / cnt); addSmallGem(p.x, p.y + 0.3, p.z, 0.95); }
      } else {
        const cnt = Math.round(len / 0.5);
        for (let i = 0; i < cnt; i++) { const p = curve.getPointAt(i / cnt); const b = new THREE.Mesh(sph, metalMat); b.scale.setScalar(0.24); b.position.set(p.x, p.y + 0.42, p.z); group.add(b); }
      }
    }
    if (o.style === 'vintage') {
      // milgrain on both edges of the band
      const cnt = 180;
      for (const side of [-1, 1]) for (let i = 0; i < cnt; i++) {
        const t = (i / cnt) * Math.PI * 2;
        const r = R_IN + THICK - 0.05;
        const b = new THREE.Mesh(sph, metalMat); b.scale.setScalar(0.13);
        b.position.set(side * (WIDTH / 2 + 0.02), Math.cos(t) * r, Math.sin(t) * r); group.add(b);
      }
    }
    if (o.style === 'pave') {
      for (const side of [-1, 1]) for (let k = 0; k < 11; k++) {
        const t = side * (0.32 + k * 0.105);
        const r = R_IN + THICK + 0.05;
        const nrm = new THREE.Vector3(0, Math.cos(t), Math.sin(t));
        addSmallGem(0, Math.cos(t) * r, Math.sin(t) * r, 0.95 - k * 0.02, nrm);
      }
    }
    if (o.style === 'trilogia') {
      const sd = D * 0.62;
      for (const side of [-1, 1]) {
        const t = side * 0.34, r = topY + 1.4;
        const nrm = new THREE.Vector3(0, Math.cos(t), Math.sin(t)).lerp(new THREE.Vector3(0, 1, 0), 0.55).normalize();
        const g = new THREE.Mesh(gemGeometry('redondo', sd), stoneMat.clone());
        g.material.color.setHex(0xffffff); g.material.emissive.setHex(0xd8d8d8);
        g.position.set(0, Math.cos(t) * (r + 1.2), Math.sin(t) * (r + 1.2));
        g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm); group.add(g);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(sd * 0.36, sd * 0.2, 1.4, 24), metalMat);
        base.position.set(0, Math.cos(t) * r, Math.sin(t) * r); base.quaternion.copy(g.quaternion); group.add(base);
        for (let q = 0; q < 4; q++) {
          const a = q * Math.PI / 2 + Math.PI / 4;
          const tipP = new THREE.Vector3(Math.cos(a) * sd * 0.52, 0.35, Math.sin(a) * sd * 0.52).applyQuaternion(g.quaternion).add(g.position);
          const baseP = new THREE.Vector3(Math.cos(a) * sd * 0.22, -1.6, Math.sin(a) * sd * 0.22).applyQuaternion(g.quaternion).add(g.position);
          addProng(baseP.x, baseP.y, baseP.z, tipP.x, tipP.y, tipP.z, 0.26);
        }
      }
    }
    // lay the ring down: band almost flat on the table, stone tilted up towards the viewer
    const S = new THREE.Vector3(0, 0.31, 0.95).normalize();          // where the stone points
    const A = new THREE.Vector3(0, 0.95, -0.31).normalize();         // finger axis (perpendicular to S)
    const Z = new THREE.Vector3().crossVectors(A, S);
    group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(A, S, Z));
    group.position.set(0, 0, 0);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    group.position.y = FLOOR - box.min.y;
    group.position.z = -(box.min.z + box.max.z) / 2;
    group.position.x = -(box.min.x + box.max.x) / 2;
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container); resize();

  let running = true;
  const io = new IntersectionObserver(es => { running = es[0].isIntersecting; }, { threshold: 0.01 });
  io.observe(container);
  renderer.setAnimationLoop(() => { if (!running) return; controls.update(); renderer.render(scene, camera); });

  const homePos = camera.position.clone();
  let anim = null;
  function goHome() {
    controls.autoRotate = false; clearTimeout(resumeT);
    const from = camera.position.clone(), t0 = performance.now();
    cancelAnimationFrame(anim);
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(from, homePos, e); camera.lookAt(controls.target);
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }

  return {
    setEngraving(text) {
      engText = (text || '').slice(0, 20);
      const draw = () => drawEngraving();
      if (document.fonts && document.fonts.load) document.fonts.load('italic 600 150px "Cormorant Garamond"').then(draw, draw); else draw();
      goHome();
    },
    showInside() { goHome(); },
    resume() { resumeT = setTimeout(() => { controls.autoRotate = true; }, 2500); },
    update(o) {
      const k = JSON.stringify(o);
      if (k === JSON.stringify(current)) return;
      current = o; build(o);
    }
  };
}
