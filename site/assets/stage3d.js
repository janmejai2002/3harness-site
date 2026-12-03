// stage3d.js — scroll-choreographed Three.js stage for the Blender 5.2 modular rig (3harness-rig.glb).
// Rig coordinates are glTF Y-up (Blender Z-up -> glTF: x, z, -y). Desks sit on the XZ plane at radius 2.4
// (Agy 90deg -> -Z, Claude 210deg -> (-2.08,+1.2), Codex 330deg -> (+2.08,+1.2)); Core_Anchor is at the origin.
import { THREE, GLTFLoader, RoomEnvironment } from './vendor/three-bundle.mjs';

const ROOT = document.documentElement;
const ACT_COLORS = ['#f59e0b', '#38bdf8', '#60a5fa', '#10b981'];
const ACT_CENTERS = [0.06, 0.37, 0.63, 0.9];
const DESKS = ['Agy', 'Claude', 'Codex'];
const PICKABLE = ['Core_Anchor', 'Desk_Agy', 'Desk_Claude', 'Desk_Codex', 'Isolation_Glass'];
const NODE_META = {
  Core_Anchor: { id: 'Core_Anchor', title: 'Core Anchor', layer: 'Orchestrator (any provider)', boundary: 'Trusted host account; holds the single login/API key', metric: '3harness dispatch --workers 3' },
  Desk_Agy: { id: 'Desk_Agy', title: 'Desk · desk-1', layer: 'Worker: Antigravity agy', boundary: 'Local standard OS user, DPAPI password, hidden from sign-in', metric: 'desk-1 · isolated clone · branch 3h/*' },
  Desk_Claude: { id: 'Desk_Claude', title: 'Desk · claude-1', layer: 'Worker: Claude Code', boundary: 'Local standard OS user, no shared credentials', metric: 'claude-1 · isolated clone · branch 3h/*' },
  Desk_Codex: { id: 'Desk_Codex', title: 'Desk · codex-1', layer: 'Worker: Codex CLI', boundary: 'Local standard OS user, no network broker', metric: 'codex-1 · isolated clone · branch 3h/*' },
  Isolation_Glass: { id: 'Isolation_Glass', title: 'Isolation Glass', layer: 'Trust boundary', boundary: 'No 3harness-hosted service; model calls go direct to your providers; workers never see the orchestrator account', metric: 'verify_cmd + pool_review gate every merge' },
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const cubicOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
// mechanical settle: cubic out with a tiny overshoot that relaxes
const settle = (t) => { t = clamp(t); return cubicOut(t) + Math.sin(t * Math.PI) * 0.025 * (1 - t); };
const lerp = (a, b, t) => a + (b - a) * t;

function fallback() { ROOT.classList.add('stage3d-fallback'); }

function init() {
  const canvas = document.getElementById('stage3d-canvas');
  if (!canvas) { fallback(); return; }
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) { fallback(); return; }
  if (!renderer || !renderer.getContext()) { fallback(); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x07090d, 0.042);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

  // --- lighting -------------------------------------------------------------
  const key = new THREE.DirectionalLight(0xdbe8ff, 2.4); key.position.set(3, 9, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbdf3ff, 2.2); rim.position.set(-5, 3, -6); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffc592, 0.55); fill.position.set(6, 1, 5); scene.add(fill);
  const coreLight = new THREE.PointLight(new THREE.Color(ACT_COLORS[0]), 18, 14, 1.6);
  scene.add(coreLight);

  // --- floor rings + dust ---------------------------------------------------
  const floorPts = [];
  for (const r of [4, 5.6, 7.4, 9.5]) {
    for (let i = 0; i < 96; i++) {
      const a0 = (i / 96) * Math.PI * 2, a1 = ((i + 1) / 96) * Math.PI * 2;
      floorPts.push(Math.cos(a0) * r, 0, Math.sin(a0) * r, Math.cos(a1) * r, 0, Math.sin(a1) * r);
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    floorPts.push(Math.cos(a) * 4, 0, Math.sin(a) * 4, Math.cos(a) * 9.5, 0, Math.sin(a) * 9.5);
  }
  const floorGeo = new THREE.BufferGeometry();
  floorGeo.setAttribute('position', new THREE.Float32BufferAttribute(floorPts, 3));
  const floor = new THREE.LineSegments(floorGeo, new THREE.LineBasicMaterial({ color: 0x6b7280, transparent: true, opacity: 0.16 }));
  floor.position.y = -2.2;
  scene.add(floor);

  const DUST = 160;
  const dustPos = new Float32Array(DUST * 3);
  const dustSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 16;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 8;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 16;
    dustSeed[i] = Math.random() * 6.28;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xcfd6df, size: 0.035, transparent: true, opacity: 0.55, sizeAttenuation: true, depthWrite: false }));
  scene.add(dust);

  // --- state ----------------------------------------------------------------
  const S = {
    ready: false, act: 0, targetP: 0, p: 0, override: null, explodeOverride: null,
    selected: null, hover: null,
    px: 0, py: 0, tpx: 0, tpy: 0, intro: 0, introStart: 0, ringSpin: 0,
    camPos: new THREE.Vector3(0, 2.2, 9), camLook: new THREE.Vector3(),
    time: 0, last: 0, nodeCount: 0, w: 1, h: 1,
  };
  const nodes = {};   // name -> { obj, restPos, restQuat, restScale, hl, meshes }
  const pickMeshes = [];
  const ledMats = [];
  const meshToId = new Map();
  const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), tmpC = new THREE.Color();

  // Blender-authored shots (Blender Z-up -> glTF Y-up: x, z, -y); fallbacks mirror build-scene-glb.py
  const yUp = (x, y, z) => new THREE.Vector3(x, z, -y);
  const FB_POS = [yUp(-3.6, -5.6, 2.6), yUp(-1.5, -9.0, 5.8), yUp(8.0, -6.5, 1.5), yUp(3.4, -6.4, 3.6)];
  const FB_TGT = [yUp(0, 0, 0), yUp(1.4, 0, -0.3), yUp(0, 0, -0.5), yUp(0, 0, -0.1)];
  const SHOT_POS = FB_POS.map((v) => v.clone()), SHOT_TGT = FB_TGT.map((v) => v.clone());
  const ANCHOR_IDS = ['core', 'agy', 'claude', 'codex', 'barrier', 'gate'];
  const ANCHOR_FB = { core: yUp(0, 0, 0.7), agy: yUp(2.65 * Math.cos(-2.356), 2.65 * Math.sin(-2.356), 0.55), claude: yUp(2.65 * Math.cos(-0.785), 2.65 * Math.sin(-0.785), 0.55), codex: yUp(0, 2.65, 0.55), barrier: yUp(2.9, -2.3, -0.4), gate: yUp(2.65 * Math.cos(-0.785), 2.65 * Math.sin(-0.785), -0.8) };
  const ANCHOR_FOLLOW = { core: 'Core_Anchor', agy: 'Desk_Agy', claude: 'Desk_Claude', codex: 'Desk_Codex', barrier: 'Isolation_Glass', gate: 'Desk_Claude' };
  const anchors = {};   // id -> { pos, el }
  const PIN_ACTS = [['core'], ['core', 'agy', 'claude', 'codex'], ['core', 'barrier', 'gate'], ['core', 'gate']];
  const camAt = (p, outPos, outLook) => {
    outPos.copy(SHOT_POS[0]); outLook.copy(SHOT_TGT[0]);
    [0.24, 0.5, 0.76].forEach((bd, i) => {
      const t = smooth(bd - 0.07, bd + 0.07, p);
      outPos.lerp(SHOT_POS[i + 1], t); outLook.lerp(SHOT_TGT[i + 1], t);
    });
  };

  const actOf = (p) => (p < 0.24 ? 0 : p < 0.5 ? 1 : p < 0.76 ? 2 : 3);
  const progressFromScroll = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return clamp(window.scrollY / max);
  };
  const explodeAmount = (p) => {
    const scrollE = smooth(0.46, 0.56, p) * (1 - smooth(0.72, 0.8, p));
    return S.explodeOverride === null ? scrollE : S.explodeOverride;
  };

  // --- node plumbing ----------------------------------------------------------
  function register(root, name) {
    const obj = root.getObjectByName(name);
    if (!obj) return null;
    const meshes = [];
    obj.traverse((m) => {
      if (m.isMesh) {
        m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mt of mats) {
          mt.userData.baseEI = mt.emissiveIntensity !== undefined ? mt.emissiveIntensity : 0;
          mt.userData.baseEmissive = mt.emissive ? mt.emissive.clone() : null;
          mt.userData.lit = mt.emissive ? mt.emissive.r + mt.emissive.g + mt.emissive.b > 0.01 : false;
        }
        meshes.push(m);
      }
    });
    nodes[name] = { obj, restPos: obj.position.clone(), restQuat: obj.quaternion.clone(), restScale: obj.scale.clone(), hl: 0, meshes };
    return nodes[name];
  }

  function glow(node, amount, accent) {
    for (const m of node.meshes) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mt of mats) {
        if (!mt.emissive) continue;
        if (mt.userData.lit) mt.emissiveIntensity = mt.userData.baseEI * (1 + 0.9 * amount);
        else { mt.emissive.copy(accent); mt.emissiveIntensity = 0.45 * amount; }
      }
    }
  }

  function place(name, pos, scale, quatExtra) {
    const n = nodes[name]; if (!n) return;
    n.obj.position.copy(pos);
    n.obj.scale.copy(n.restScale).multiplyScalar(Math.max(scale, 0.001));
    n.obj.quaternion.copy(n.restQuat);
    if (quatExtra) n.obj.quaternion.premultiply(quatExtra);
    n.obj.visible = scale > 0.004;
  }

  const radial = (rest) => { tmpV.set(rest.x, 0, rest.z); return tmpV.length() > 1e-4 ? tmpV.normalize().clone() : new THREE.Vector3(0, 0, 1); };

  function animateRig(p, e, dt) {
    const asm = settle(smooth(0.24, 0.34, p));         // Act 1 magnetic assembly (stays 1 afterwards)
    const disp = 1 - asm;
    const lock = smooth(0.76, 0.84, p);               // Act 3 monolith
    const t = S.time;
    const v = new THREE.Vector3();

    // Core + ring always present
    const core = nodes.Core_Anchor, ring = nodes.Orbital_Ring;
    if (core) {
      v.copy(core.restPos); v.y += 1.25 * e;
      place('Core_Anchor', v, 1);
    }
    if (ring) {
      v.copy(ring.restPos); v.y += 1.25 * e;
      S.ringSpin += dt * (0.25 + 0.5 * e);
      tmpQ.setFromEuler(tmpE.set(0.5 * (1 - S.intro), S.ringSpin, 0.35 * (1 - S.intro)));
      place('Orbital_Ring', v, 1 + 0.28 * e, tmpQ);
    }
    coreLight.position.copy(core ? core.obj.position : v.set(0, 0, 0));
    coreLight.position.y += 0.5;

    // Desks, buses, packets
    DESKS.forEach((n, i) => {
      const desk = nodes['Desk_' + n], bus = nodes['Bus_' + n], pk = nodes['Packet_' + i];
      if (!desk) return;
      const dir = radial(desk.restPos);
      const dispOffset = dir.clone().multiplyScalar(7 * disp);
      v.copy(desk.restPos).multiplyScalar(1); v.x *= 1 + 0.32 * e; v.z *= 1 + 0.32 * e; v.y -= 0.65 * e;
      v.add(dispOffset);
      place('Desk_' + n, v, asm);
      if (bus) {
        v.copy(bus.restPos); v.x *= 1 + 0.32 * e; v.z *= 1 + 0.32 * e; v.y -= 0.65 * e;
        v.add(dispOffset);
        place('Bus_' + n, v, asm);
      }
      if (pk) {
        const ph = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.5 + i * 2.1);
        const r = lerp(0.65, 1.8, ph);
        v.set(dir.x * r, pk.restPos.y, dir.z * r);
        v.x *= 1 + 0.32 * e; v.z *= 1 + 0.32 * e; v.y -= 0.65 * e;
        v.add(dispOffset);
        place('Packet_' + i, v, asm * (1 - e));
      }
    });

    // Chassis + glass
    const base = nodes.Chassis_Base;
    if (base) {
      v.copy(base.restPos); v.y -= 1.45 * e; v.y -= 4 * disp;
      place('Chassis_Base', v, asm);
    }
    const hide = smooth(0.0, 1.0, asm);
    [['Chassis_Shell_Left', -1], ['Chassis_Shell_Right', 1]].forEach(([nm, s]) => {
      const n = nodes[nm]; if (!n) return;
      v.copy(n.restPos); v.x += s * 1.65 * e + s * 6 * disp;
      tmpQ.setFromEuler(tmpE.set(0, 0, -s * 0.08 * e));
      place(nm, v, hide, tmpQ);
    });
    const glass = nodes.Isolation_Glass;
    if (glass) {
      v.copy(glass.restPos); v.y += 0.15 * e - 3 * disp;
      place('Isolation_Glass', v, asm);
    }

    // Conduits + gate rings: revealed by the cutaway and the locked monolith
    const vis = Math.max(e, lock);
    for (let i = 0; i < 3; i++) {
      const c = nodes['Conduit_' + i], g = nodes['GateRing_' + i];
      if (c) { v.copy(c.restPos); v.y += 0.35 * e; place('Conduit_' + i, v, vis); }
      if (g) {
        v.copy(g.restPos); v.y += 0.35 * e + 0.55 * e * Math.sin(i);
        place('GateRing_' + i, v, vis);
        // sequential emerald pulse once merges lock in
        const pulse = lock > 0.01 ? Math.max(0, Math.sin(t * 3.0 - i * 1.15)) * lock : 0;
        tmpC.set('#10b981');
        glow(g, pulse + 0.15 * e, tmpC);
      }
    }
  }

  // --- interaction ------------------------------------------------------------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2(2, 2);
  let pointerInside = false, downId = null, downX = 0, downY = 0;

  function pick() {
    if (!pointerInside) return null;
    ray.setFromCamera(ndc, camera);
    const live = pickMeshes.filter((m) => m.visible && nodes[meshToId.get(m)] && nodes[meshToId.get(m)].obj.visible && nodes[meshToId.get(m)].obj.scale.x > 0.3 * nodes[meshToId.get(m)].restScale.x);
    const hit = ray.intersectObjects(live, false)[0];
    return hit ? meshToId.get(hit.object) : null;
  }

  function setPointer(ev) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    S.tpx = ndc.x; S.tpy = ndc.y;
  }
  canvas.addEventListener('pointermove', (ev) => { pointerInside = true; setPointer(ev); });
  canvas.addEventListener('pointerleave', () => { pointerInside = false; S.tpx = 0; S.tpy = 0; });
  canvas.addEventListener('pointerdown', (ev) => { setPointer(ev); downId = S.hover; downX = ev.clientX; downY = ev.clientY; });
  canvas.addEventListener('pointerup', (ev) => {
    if (Math.abs(ev.clientX - downX) + Math.abs(ev.clientY - downY) >= 6) return;
    const id = downId && downId === S.hover ? downId : S.hover;
    api.selectNode(id ? (S.selected === id ? null : id) : S.selected);
  });

  window.addEventListener('scroll', () => {
    S.override = null;
    if (S.explodeOverride !== null && actOf(progressFromScroll()) !== S.overrideAct) S.explodeOverride = null;
  }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { S.last = performance.now(); schedule(); } });

  function resize() {
    const w = Math.max(1, canvas.clientWidth || window.innerWidth), h = Math.max(1, canvas.clientHeight || window.innerHeight);
    S.w = w; S.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  // --- public API -------------------------------------------------------------
  const api = {
    setExplode(b) {
      if (b === null || b === undefined) { S.explodeOverride = null; return; }
      S.explodeOverride = b ? 1 : 0;
      S.overrideAct = actOf(progressFromScroll());
    },
    toggleExplode() { api.setExplode(explodeAmount(S.targetP) < 0.5); },
    selectNode(id) {
      const next = id && nodes[id] ? id : null;
      S.selected = next;
      window.dispatchEvent(new CustomEvent('stage3d:select', { detail: next ? NODE_META[next] || { id: next, title: next } : null }));
    },
    jumpToAct(i) {
      const idx = clamp(Math.round(Number(i) || 0), 0, 3);
      S.override = ACT_CENTERS[idx];
      S.explodeOverride = null;
      if (reduced) S.p = S.override;
    },
    getState() {
      return { ready: S.ready, act: S.act, progress: S.p, exploded: explodeAmount(S.targetP) >= 0.5, selected: S.selected, nodeCount: S.nodeCount };
    },
  };
  window.HARNESS_STAGE = api;

  // --- frame loop ---------------------------------------------------------------
  let raf = 0;
  function schedule() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }

  function frame(now) {
    raf = 0;
    if (document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - (S.last || now)) / 1000));
    S.last = now;
    S.time += dt;
    const k = reduced ? 1 : 1 - Math.exp(-7.5 * dt);

    S.targetP = S.override !== null ? S.override : progressFromScroll();
    S.p += (S.targetP - S.p) * k;
    S.px += (S.tpx - S.px) * k; S.py += (S.tpy - S.py) * k;
    S.intro = reduced ? 1 : clamp((now - S.introStart) / 950);
    const ig = cubicOut(S.intro);

    const act = actOf(S.targetP);
    if (act !== S.act) {
      S.act = act;
      ROOT.dataset.act = String(act);
      window.dispatchEvent(new CustomEvent('stage3d:act', { detail: { act, progress: S.targetP } }));
    }

    // act-reactive core light colour (blend around the boundaries)
    const c0 = new THREE.Color(ACT_COLORS[0]);
    const mixC = tmpC.copy(c0);
    const bounds = [0.24, 0.5, 0.76];
    for (let i = 0; i < 3; i++) mixC.lerp(new THREE.Color(ACT_COLORS[i + 1]), smooth(bounds[i] - 0.04, bounds[i] + 0.04, S.p));
    coreLight.color.copy(mixC);
    coreLight.intensity = 14 + 10 * Math.max(smooth(0.76, 0.85, S.p), 0) + (S.selected === 'Core_Anchor' ? 6 : 0);

    const e = explodeAmount(S.targetP);
    S.exp = S.exp === undefined ? e : S.exp + (e - S.exp) * k;
    animateRig(S.p, S.exp, reduced ? 0 : dt);
    for (const mt of ledMats) mt.userData.baseEI = 3.5 * ig;

    // hover + highlight
    S.hover = pick();
    if (canvas.dataset.hover !== (S.hover || '')) { if (S.hover) canvas.dataset.hover = S.hover; else delete canvas.dataset.hover; }
    const accent = new THREE.Color(ACT_COLORS[S.act]);
    for (const id of PICKABLE) {
      const n = nodes[id]; if (!n) continue;
      const target = Math.max(S.hover === id ? 0.7 : 0, S.selected === id ? 1 : 0, id === 'Isolation_Glass' ? S.exp * 0.9 : 0);
      n.hl += (target - n.hl) * k;
      glow(n, n.hl, accent);
    }

    // camera: Blender-authored shots only; intro starts closer + higher, parallax capped at +-0.12
    camAt(S.p, S.camPos, S.camLook);
    S.camPos.lerp(S.camLook, 0.22 * (1 - ig)); S.camPos.y += 1.1 * (1 - ig);
    camera.position.copy(S.camPos);
    camera.lookAt(S.camLook);
    camera.translateX(S.px * 0.12); camera.translateY(S.py * 0.12);
    camera.updateMatrixWorld();

    // diegetic callout pins: project Blender anchors to 2D
    const showIds = S.p >= 0.96 || !S.ready ? [] : PIN_ACTS[S.act];
    for (const id of ANCHOR_IDS) {
      const an = anchors[id]; if (!an) continue;
      const f = nodes[ANCHOR_FOLLOW[id]];
      tmpV.copy(an.pos);
      if (f) tmpV.add(f.obj.position).sub(f.restPos);
      tmpV.project(camera);
      const vis = showIds.includes(id) && tmpV.z < 1;
      an.vis = vis;
      if (!an.el) continue;
      const cl = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
      const sx = cl((tmpV.x * 0.5 + 0.5) * S.w, 80, S.w - 220), sy = cl((-tmpV.y * 0.5 + 0.5) * S.h, 84, S.h - 110);
      an.el.style.left = '0px'; an.el.style.top = '0px';
      an.el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0)`;
      an.el.style.setProperty('--px', sx.toFixed(1) + 'px');
      an.el.style.setProperty('--py', sy.toFixed(1) + 'px');
      const flag = vis ? 'true' : 'false';
      an.el.dataset.visible = flag;
    }

    if (!reduced) {
      const pa = dustGeo.attributes.position.array;
      for (let i = 0; i < DUST; i++) {
        pa[i * 3 + 1] += Math.sin(S.time * 0.3 + dustSeed[i]) * 0.0015;
        pa[i * 3] += Math.cos(S.time * 0.2 + dustSeed[i]) * 0.001;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
    schedule();
  }

  // --- load ---------------------------------------------------------------------
  resize();
  new GLTFLoader().loadAsync(new URL('./3harness-rig.glb', import.meta.url).href).then((gltf) => {
    const rig = gltf.scene;
    scene.add(rig);
    const names = ['Core_Anchor', 'Orbital_Ring', 'Chassis_Base', 'Chassis_Shell_Left', 'Chassis_Shell_Right', 'Isolation_Glass'];
    DESKS.forEach((n, i) => names.push('Desk_' + n, 'Bus_' + n, 'Packet_' + i, 'Conduit_' + i, 'GateRing_' + i));
    names.forEach((n) => register(rig, n));
    S.nodeCount = Object.keys(nodes).length;
    for (const id of PICKABLE) {
      if (!nodes[id]) continue;
      nodes[id].meshes.forEach((m) => { pickMeshes.push(m); meshToId.set(m, id); });
    }
    if (!S.nodeCount) throw new Error('rig has no expected nodes');
    rig.updateMatrixWorld(true);
    const wp = (name, fb) => { const o = rig.getObjectByName(name); return o ? o.getWorldPosition(new THREE.Vector3()) : fb.clone(); };
    for (let i = 0; i < 4; i++) { SHOT_POS[i].copy(wp('CamPos_' + i, FB_POS[i])); SHOT_TGT[i].copy(wp('CamTarget_' + i, FB_TGT[i])); }
    for (const id of ANCHOR_IDS) {
      const o = rig.getObjectByName('Anchor_' + id[0].toUpperCase() + id.slice(1));
      anchors[id] = { pos: o ? o.getWorldPosition(new THREE.Vector3()) : ANCHOR_FB[id].clone(), el: document.getElementById('pin-' + id), vis: false };
    }
    if (nodes.Core_Anchor) nodes.Core_Anchor.meshes.forEach((m) => {
      if (m.name !== 'Core_LED') return;
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => { if (mt.emissive) ledMats.push(mt); });
    });
    S.ready = true;
    ROOT.dataset.act = '0';
    S.p = progressFromScroll();
    S.last = performance.now();
    S.introStart = S.last;
    ROOT.classList.add('stage3d-ready');
    window.dispatchEvent(new CustomEvent('stage3d:ready'));
    schedule();
  }).catch(() => { fallback(); });
}

try { init(); } catch (err) { fallback(); }
