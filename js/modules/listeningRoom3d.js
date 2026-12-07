import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { records, deckPhoto } from '../data/records.js';
import { createWhoosh } from './whoosh.js';

/*
  HOMEPAGE — the listening room, 3D part (Three.js).

  The canvas is transparent and lies exactly over the top-down photograph (css: .room__shot--top).
  The camera is framed so one world unit = 100 photo pixels on the photo plane.

  The turntable is the photograph itself and never changes:
    · the platter and the black record are the photograph; a chosen burgundy record is laid on top
    · the tonearm is the photograph's own arm, cut out (arm.png) and turned about its bearing —
      under it the page shows the same photograph with the arm removed (top-clean.jpg), so at
      rest the two read as the untouched photograph
  The deck is mapped flat onto the photo plane (a squash instead of a true tilt), so anything lying
  on it lines up with the photograph to the pixel; heights still lift towards the camera.

  The collection: each album is its cover (the supplied artwork on the front of a sleeve) with its
  burgundy disc inside it, peeking out of the open side. Album artwork first, the disc second.

  Choosing an album: the sleeve comes forward, the disc slides out, flies onto the platter; the arm
  lifts, swings over the lead-in, cues down; the disc spins at 33⅓ and plays its Deezer preview
  (`sound`, js/modules/turntableAudio.js): needle, crackle, then the clip. When the clip ends the arm
  lifts back onto its rest and the record stops; it stays on the platter until another is chosen.
*/

const TAU = Math.PI * 2;
const R = deckPhoto.r / 100; // record radius, world units (= photo px / 100)
const T = 0.045; // record thickness
const HOLE = R * 0.022;
const SLEEVE = R * 2 * 1.047; // 12" sleeve: a touch larger than the disc
const SLEEVE_T = 0.07;
const SQ = deckPhoto.squash;
const COS_T = Math.sqrt(1 - SQ * SQ);
const FOV = 18;
const OMEGA = (100 / 3 / 60) * TAU; // 33⅓ rpm

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  // a damped cue lever: leaves gently, most of the drop early, settles softly onto the groove
  cue: (t) => {
    const s = t * t * (3 - 2 * t);
    return 1 - (1 - s) * (1 - s);
  },
};

/** photo pixel → deck coordinates (x right, z towards the front of the turntable) */
const toDeck = ([px, py]) => new THREE.Vector3((px - deckPhoto.cx) / 100, 0, (py - deckPhoto.cy) / (100 * SQ));

export function createRoom3D({ canvas, sound, reduced = false, onFocus, onState, onReady, onArmGrab, onHandle, onPick }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  scene.add(camera);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // ---- light: warm, from the lamp on the left of the photograph ----
  scene.add(new THREE.HemisphereLight(0xffe6cc, 0x2a0a10, 0.6));
  const key = new THREE.DirectionalLight(0xffd2a0, 2.3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 60 });
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xfff0e0, 0.7);
  scene.add(fill);

  // ---- the deck: the turntable top, mapped flat onto the photo plane ----
  //   deck (x, y, z) → world (x, cosT·y − squash·z, squash·y): y = height above the record
  const deck = new THREE.Group();
  deck.matrixAutoUpdate = false;
  deck.matrix.set(1, 0, 0, 0, 0, COS_T, -SQ, 0, 0, SQ, 0, 0, 0, 0, 0, 1);
  scene.add(deck);
  deck.updateMatrixWorld(true);
  deck.localToWorld(key.position.set(-7, 11, -3));
  deck.localToWorld(key.target.position.set(0, 0, 0));
  deck.localToWorld(fill.position.set(6, 5, 8));

  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), new THREE.ShadowMaterial({ opacity: 0.34, color: 0x1a0505 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = 0.0005;
  catcher.receiveShadow = true;
  deck.add(catcher);

  // spindle: only visible once a record lies over the photographed one
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.16, 20), new THREE.MeshStandardMaterial({ color: 0xc9c2b8, metalness: 1, roughness: 0.25 }));
  spindle.position.y = T + 0.08;
  spindle.visible = false;
  deck.add(spindle);

  // ---- the tonearm: the photograph's own arm, turned about its bearing ----
  const loader = new THREE.TextureLoader();
  const P = toDeck(deckPhoto.pivot);
  const S0 = toDeck(deckPhoto.stylus);
  const a = deckPhoto.arm;
  const armTex = loader.load(a.src, (t) => {
    paintArmShadow(t.image);
    armReady = true;
    requestRender();
    maybeReady();
  });
  armTex.colorSpace = THREE.SRGBColorSpace;
  // shown at about the photograph's own scale: plain bilinear sampling keeps it as crisp as the
  // photograph around it (mipmaps blended in a softer, smaller copy: a blurred arm)
  armTex.generateMipmaps = false;
  armTex.minFilter = THREE.LinearFilter;
  armTex.magFilter = THREE.LinearFilter;
  let armReady = false;
  const armMat = new THREE.MeshBasicMaterial({ map: armTex, transparent: true, depthWrite: false, toneMapped: false });
  const armPlane = new THREE.Mesh(new THREE.PlaneGeometry(a.w / 100, a.h / (100 * SQ)), armMat);
  armPlane.rotation.x = -Math.PI / 2;
  armPlane.renderOrder = 10;
  // Its shadow: the same cut-out, darkened and softened, lying on the deck under the arm. Shown only
  // while the arm is raised (as photographed it rests on the record, with no shadow of its own),
  // drifting away from the lamp and softening as the arm rises. Soft and faint: never a second arm.
  const SH_PAD = 14;
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = a.w + SH_PAD * 2;
  shadowCanvas.height = a.h + SH_PAD * 2;
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
  const armShadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(shadowCanvas.width / 100, shadowCanvas.height / (100 * SQ)), shadowMat);
  armShadowPlane.rotation.x = -Math.PI / 2;
  armShadowPlane.renderOrder = 9;
  armShadowPlane.visible = false;
  const armCentre = toDeck([a.x + a.w / 2, a.y + a.h / 2]);
  const arm = new THREE.Group(); // at the bearing; rotation.y swings the arm
  arm.position.copy(P);
  deck.add(arm);
  const armLiftG = new THREE.Group();
  arm.add(armLiftG);
  armPlane.position.set(armCentre.x - P.x, 0, armCentre.z - P.z);
  armLiftG.add(armPlane);
  arm.add(armShadowPlane); // turns with the arm, stays on the deck
  function paintArmShadow(img) {
    const g = shadowCanvas.getContext('2d');
    g.clearRect(0, 0, shadowCanvas.width, shadowCanvas.height);
    g.filter = 'brightness(0) blur(5px)';
    g.drawImage(img, SH_PAD, SH_PAD, a.w, a.h);
    g.filter = 'none';
    shadowTex.needsUpdate = true;
  }

  // stylus position for a swing angle (rotation about the deck's vertical axis)
  const v0 = S0.clone().sub(P);
  const stylusAt = (yaw) => new THREE.Vector3(P.x + v0.x * Math.cos(yaw) + v0.z * Math.sin(yaw), 0, P.z - v0.x * Math.sin(yaw) + v0.z * Math.cos(yaw));
  // which way swings the stylus out past the record edge?
  const outward = stylusAt(0.05).length() > stylusAt(-0.05).length() ? 1 : -1;
  // swing angle at which the stylus sits at radius r (searching outwards or inwards from the
  // pose in the photograph, where it rests at ~0.84 R)
  const yawForRadius = (r) => {
    const dir = r > stylusAt(0).length() ? outward : -outward;
    let lo = 0;
    let hi = dir * 0.9;
    const inside = (y) => (dir === outward ? stylusAt(y).length() < r : stylusAt(y).length() > r);
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      if (inside(m)) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  };
  const yawLeadIn = yawForRadius(R * 0.95);
  const yawEnd = yawForRadius(R * 0.4); // the run-out, by the label
  const yawRest = yawForRadius(R * 1.32); // parked outside the record
  const yawMin = Math.min(yawEnd, yawRest);
  const yawMax = Math.max(yawEnd, yawRest);
  const progressForYaw = (y) => clamp((y - yawLeadIn) / (yawEnd - yawLeadIn));
  const yawForProgress = (pr) => lerp(yawLeadIn, yawEnd, clamp(pr));
  const stylusR = (yaw = armState.yaw) => stylusAt(yaw).length();

  // Heights (deck units above the photographed record's surface). The photographed arm rests on the
  // photographed record; a record laid on the platter lies on top of it (its surface at T + 0.002),
  // so over that record the arm — stylus first — rides on the new surface, never inside it.
  const ARM_REST = 0.004;
  const ARM_ON_DISC = T + 0.002 + 0.006;
  const ARM_LIFT = 0.18; // cue height: clearly above the record, still close to it
  const ARM_CRADLE = 0.3; // parked on the arm rest (as a fraction of the cue height)
  const armState = { yaw: 0, lift: 0, base: ARM_REST };
  const baseTarget = () => (placed.disc && stylusR() < R * 1.01 ? ARM_ON_DISC : ARM_REST);
  const applyArm = () => {
    arm.rotation.y = armState.yaw;
    // lifting: the arm rises off the record (towards the camera) and its shadow separates
    armLiftG.position.y = armState.base + armState.lift * ARM_LIFT;
    // the shadow falls away from the lamp (upper left of the photograph) as the arm rises
    const h = armState.lift * ARM_LIFT;
    armShadowPlane.position.set(armCentre.x - P.x + h * 0.55, Math.max(0.0008, armState.base - 0.004), armCentre.z - P.z + h * 0.3);
    shadowMat.opacity = 0.3 * clamp(armState.lift / 0.6);
    armShadowPlane.visible = shadowMat.opacity > 0.004;
  };
  applyArm();

  // ---- records ----
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const collection = new THREE.Group();
  camera.add(collection);
  const discEdgeMat = new THREE.MeshPhysicalMaterial({ color: 0x3d0a15, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x1b1817, roughness: 0.85 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x2a2421, roughness: 0.8 });
  const openMat = new THREE.MeshBasicMaterial({ visible: false });
  let pending = records.length * 2;
  const loaded = () => {
    pending--;
    requestRender();
    maybeReady();
  };

  const items = records.map((rec, i) => {
    const item = new THREE.Group();
    item.userData.index = i;
    const sleeve = makeSleeve(rec);
    item.add(sleeve);
    const disc = makeDisc(rec);
    item.add(disc);
    collection.add(item);
    return { rec, item, sleeve, disc, slide: 0, lift: 0, hover: 0, pv: 0 };
  });

  function makeDisc(rec) {
    const group = new THREE.Group();
    const spinner = new THREE.Group();
    group.add(spinner);
    const tex = loader.load(rec.disc, loaded, undefined, loaded);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const faceMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.46, clearcoat: 0.45, clearcoatRoughness: 0.3, envMapIntensity: 0.42 });
    const top = new THREE.Mesh(new THREE.RingGeometry(HOLE, R, 128, 1), faceMat);
    top.position.z = T / 2;
    const bottom = new THREE.Mesh(new THREE.RingGeometry(HOLE, R, 128, 1), faceMat);
    bottom.rotation.y = Math.PI;
    bottom.position.z = -T / 2;
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(R, R, T, 128, 1, true), discEdgeMat);
    edge.rotation.x = Math.PI / 2;
    [top, bottom, edge].forEach((m) => {
      m.receiveShadow = true;
      spinner.add(m);
    });
    group.userData.spinner = spinner;
    group.userData.castShadow = (v) => [top, bottom, edge].forEach((m) => (m.castShadow = v));
    return group;
  }

  /** The album cover on the front of a sleeve — the artwork exactly as supplied (non-square
      artwork is centred on a square of its own background colour, never stretched). */
  function makeSleeve(rec) {
    const front = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.62,
      envMapIntensity: 0.3,
      emissive: 0xffffff,
      emissiveIntensity: 0.32,
      toneMapped: false,
    });
    const img = new Image();
    img.onload = () => {
      let tex;
      if (img.naturalWidth === img.naturalHeight) {
        tex = new THREE.Texture(img);
      } else {
        const n = Math.max(img.naturalWidth, img.naturalHeight);
        const c = document.createElement('canvas');
        c.width = c.height = n;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const px = g.getImageData(1, 1, 1, 1).data; // the artwork's own background
        g.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`;
        g.fillRect(0, 0, n, n);
        g.drawImage(img, (n - img.naturalWidth) / 2, (n - img.naturalHeight) / 2);
        tex = new THREE.CanvasTexture(c);
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.needsUpdate = true;
      front.map = tex;
      front.emissiveMap = tex;
      front.needsUpdate = true;
      loaded();
    };
    img.onerror = loaded;
    img.src = rec.cover;
    // faces: +x (open side, the disc slides out here), -x, +y, -y, +z (cover), -z (back)
    const box = new THREE.Mesh(new THREE.BoxGeometry(SLEEVE, SLEEVE, SLEEVE_T), [openMat, edgeMat, edgeMat, edgeMat, front, backMat]);
    box.receiveShadow = true;
    return box;
  }

  let readyFired = false;
  function maybeReady() {
    if (!readyFired && armReady && pending <= 0) {
      readyFired = true;
      // compile every shader before the scene is first shown (in the background where the browser
      // allows it): compiling on first sight stalled the page for ~0.3 s as the albums rose
      // ...and upload every texture ahead of time, one per idle moment (uploading the covers on
      // first sight was the rest of that stall)
      const textures = new Set();
      scene.traverse((o) => {
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => ['map', 'roughnessMap', 'normalMap', 'alphaMap'].forEach((k) => m[k] && textures.add(m[k])));
      });
      const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 120 }) : setTimeout(f, 16));
      const upload = () =>
        new Promise((done) => {
          const list = [...textures];
          const next = () => {
            const t = list.shift();
            if (!t) return done();
            try {
              renderer.initTexture(t);
            } catch (e) {
              /* uploaded on first render instead */
            }
            idle(next);
          };
          idle(next);
        });
      const warm = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
      warm
        .catch(() => {})
        .then(upload)
        .then(() => onReady?.());
    }
  }

  // ---- layout / framing ----
  let W = 1;
  let H = 1;
  let rowScale = 1;
  let pxPerUnitRow = 1;
  let mobile = false;

  function setFraming({ width, height, scale, fx, fy }) {
    W = width;
    H = height;
    mobile = W < 700;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const k = 100 * scale; // screen px per world unit on the photo plane
    const tanH = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const D = H / (2 * tanH * k);
    const dx = (W / 2 - fx) / scale / 100;
    const dy = (H / 2 - fy) / scale / 100;
    camera.position.set(dx, -dy, D);
    camera.lookAt(dx, -dy, 0);
    camera.updateProjectionMatrix();

    // the collection: large, in the lower part of the frame, in front of the turntable
    const rowDist = D * 0.6;
    pxPerUnitRow = H / (2 * tanH * rowDist);
    const coverPx = mobile ? Math.min(W * 0.6, H * 0.3) : Math.min(H * 0.34, W * 0.24);
    rowScale = coverPx / (SLEEVE * pxPerUnitRow);
    const rowScreenY = mobile ? H * 0.715 : H * 0.745;
    collection.position.set(0, (H / 2 - rowScreenY) / pxPerUnitRow, -rowDist);
    collection.scale.setScalar(rowScale);
    requestRender();
  }

  // ---- state ----
  let pos = 0; // browse position (float index)
  let posTarget = 0;
  let vel = 0;
  let reveal = 0;
  let focus = -1;
  let playing = -1; // index of the record on its way to / on the platter
  let spinning = false;
  let paused = false;
  let omega = 0;
  let busy = false;
  let ended = false; // the clip has run out; the record waits on the platter, arm on its rest
  let progress = 0;
  const placed = { disc: null, index: -1 };

  // ---- tweens (promises) ----
  const tweens = new Set();
  // Off screen nothing is drawn, so a move there completes at once: the music can be paused or
  // resumed from anywhere on the page (the sticky sound toggle) without the deck waiting for frames.
  const tween = (dur, fn) =>
    new Promise((resolve) => {
      if (!active) {
        fn(1);
        resolve();
        return;
      }
      const d = reduced ? Math.min(dur, 280) : dur;
      tweens.add({ t0: performance.now(), d, fn, resolve });
      requestRender();
    });
  const finishTweens = () => {
    for (const tw of tweens) {
      tw.fn(1);
      tw.resolve();
    }
    tweens.clear();
  };
  const wait = (ms) => tween(ms, () => {});

  const whoosh = createWhoosh();

  // ---- collection layout per frame ----
  const G1 = 1.16; // neighbour offset, in sleeve widths
  const G2 = 0.24; // further albums: tighter, like records in a crate
  // The collection is a loop: past the last record comes the first again. The record furthest from
  // the front (half the collection away) is the one that changes sides as the visitor browses, so
  // it never travels across: from TUCK_FROM on it slides in behind its neighbour at the end of the
  // fan (same place, a little further back and smaller), and it is hidden there while it changes
  // sides, then comes out from behind the neighbour at the other end. No visible jump or reset.
  const HALF = records.length / 2;
  const TUCK_FROM = HALF - 1; // distance from the front at which a record starts to tuck away
  const HIDE_AT = HALF - 0.12; // fully behind its neighbour: hidden while it changes sides
  // a record's place relative to the front, on the loop: always within half the collection either
  // side, however far the visitor has browsed (pos grows without limit in both directions)
  const wrapD = (i) => {
    const n = items.length;
    let d = (((i - pos) % n) + n) % n;
    if (d > n / 2) d -= n;
    return d;
  };
  // At rest every record stays in its sleeve: the focused one only slides its disc out once the
  // visitor has handled the collection (hover, a drag, the arrows) — nothing looks chosen by itself.
  let handled = false;
  // the first touch of the collection is reported (listeningRoom.js shows the record's name and Play,
  // and retires the Browse cue): until then nothing in the room looks chosen
  // the records are being turned by the page's scroll (browseBy): they pass the front quietly
  let byScroll = false;
  let scrollSnap = 0;
  let scrollBase = 0; // browseTo: the row's place when the scroll began turning it
  let scrollOff = 0; // browseTo: the records the scroll has turned so far
  const markHandled = () => {
    byScroll = false;
    if (handled) return;
    handled = true;
    onHandle?.();
  };
  const peekFor = (i, s) => (i === playing ? 0 : (handled ? (1 - Math.abs(s)) * (0.3 + items[i].hover * 0.06) : 0) + items[i].hover * 0.05);
  function layoutCollection(dt) {
    const rise = ease.outQuint(clamp(reveal));
    items.forEach((it, i) => {
      const d = wrapD(i);
      const ad = Math.abs(d);
      const s = clamp(d, -1, 1);
      const far = d - s;
      // the record changing sides: its spread stops at the neighbour's place, it sinks behind it
      const tuck = clamp((ad - TUCK_FROM) / (HIDE_AT - TUCK_FROM));
      const farX = Math.sign(far) * Math.min(Math.abs(far), TUCK_FROM - 1);
      const x = (s * G1 + farX * G2) * SLEEVE * (mobile ? 0.96 : 1);
      // the preview (first click): the album grows where it stands and comes forward over its
      // neighbours, a little raised; it keeps its place and its turn in the row
      const pv = ease.inOut(it.pv);
      const z = -Math.abs(s) * 2.2 - Math.abs(far) * 0.5 - tuck * 0.35 + it.lift * 2.2 + pv * 1.1;
      const y = it.lift * 0.6 - (1 - rise) * 9 + pv * 0.18;
      const ry = -s * 1.02 - farX * 0.04;
      it.item.visible = ad < Math.min(mobile ? 2.6 : 5.2, HIDE_AT);
      it.item.position.set(x, y, z);
      it.item.rotation.set(-0.06, ry, 0);
      it.item.scale.setScalar((1 + it.lift * 0.12) * (1 - tuck * 0.06) * (1 + pv * 0.16));
      it.slide = lerp(it.slide, peekFor(i, s), 1 - Math.pow(0.001, dt));
      if (it.disc.parent === it.item) it.disc.position.set(it.slide * SLEEVE, 0, -SLEEVE_T * 0.05);
    });
  }

  // ---- interaction ----
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function hit(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(items.filter((it) => it.item.visible).map((it) => it.item), true);
    for (const h of hits) {
      let o = h.object;
      while (o && o.userData.index === undefined) o = o.parent;
      if (o) return o.userData.index;
    }
    return -1;
  }

  let drag = null;
  let hovered = -1;
  // Playback is only ever user-initiated. A press counts as a deliberate click on a record only when
  // the page is still (not scrolling, not just scrolled), the collection is fully up, and the press
  // is short and stays in place — so a touch that starts, stops or is part of a scroll never plays.
  let scrolledAt = 0;
  window.addEventListener(
    'scroll',
    () => {
      scrolledAt = performance.now();
      if (drag) drag.scrolled = true;
    },
    { passive: true }
  );
  // A mouse (or pen) press never moves the page, so a click is a click whatever the page is doing
  // (2026-12-07: the scroll's glide could still be settling when the visitor clicked a cover, and the
  // first click was dropped). The scroll checks are for touch only, where a press can be a fling.
  const isDeliberateTap = (d, e) =>
    d.type !== 'touch'
      ? !d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10 && reveal >= 0.98
      : !d.scrolled &&
    !d.moved &&
    d.still &&
    Math.abs(window.scrollY - d.sy) < 1 &&
    Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8 &&
    performance.now() - d.t < 600 &&
    reveal >= 0.98;
  canvas.addEventListener('pointerdown', (e) => {
    if (reveal < 0.9 || hitArm(e)) return; // the tonearm has its own handling (below)
    const now = performance.now();
    drag = {
      x: e.clientX,
      y: e.clientY,
      pos,
      moved: false,
      t: now,
      lt: now,
      id: e.pointerId,
      type: e.pointerType,
      sy: window.scrollY,
      scrolled: false,
      still: now - scrolledAt > 300, // a touch that lands while the page is still moving stops a fling
      // the record under the press, taken now: the row may still be gliding (a browse, the scroll
      // settling), and the album pressed is the one chosen, wherever it has moved by the release
      at: hit(e),
    };
  });
  window.addEventListener('pointermove', (e) => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) {
        drag.moved = true;
        setPreview(-1);
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (err) {
          /* the pointer may already be gone */
        }
      }
      if (drag.moved) {
        const unit = SLEEVE * rowScale * pxPerUnitRow * 0.62;
        const np = drag.pos - dx / unit;
        const now = performance.now();
        vel = (np - pos) / Math.max(1, now - drag.lt);
        drag.lt = now;
        pos = posTarget = np;
        requestRender();
      }
      return;
    }
    if (e.pointerType === 'mouse' && reveal >= 0.9 && !armDrag) {
      armHover = hitArm(e);
      const h = armHover ? -1 : hit(e);
      if (h !== hovered) {
        hovered = h;
        if (h >= 0) markHandled();
        requestRender();
      }
      canvas.style.cursor = armHover ? 'grab' : h >= 0 ? 'pointer' : '';
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.moved) {
      markHandled();
      posTarget = Math.round(pos + clamp(vel * 220, -3, 3));
      requestRender();
      return;
    }
    if (!isDeliberateTap(d, e)) return;
    const i = d.at >= 0 ? d.at : hit(e);
    if (i < 0) return;
    markHandled();
    // One click (2026-12-07, third pass): a click on any album, the sleeve or its disc, chooses it
    // at once: it comes to the front, the disc slides out of its sleeve and is laid on the platter,
    // in one continuous move (place). No preview step, no second click. place() never drops a
    // click: if the turntable is still busy it waits and then runs. The record already on the
    // platter only comes to the front. The music starts only from Play or the needle put on by hand.
    setPreview(-1);
    goTo(i);
    if (i !== placed.index) place(i);
  });
  let previewed = -1; // (the preview growth is no longer used by clicks: one click places)
  function setPreview(i) {
    if (i === previewed) return;
    previewed = i;
    requestRender();
  }
  window.addEventListener('pointercancel', () => (drag = null));
  let wheelTimer = 0;
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (reveal < 0.9) return;
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      // Only sideways gestures browse the records: a two-finger swipe left/right on a trackpad,
      // anywhere over the room. The ordinary (vertical) mouse wheel and vertical trackpad scrolls
      // always scroll the page and never switch records (2026-12-07), so scrolling the page and
      // browsing are never confused. Dragging the records (pointer events above) also browses.
      if (Math.abs(dx) <= Math.abs(dy)) return;
      const step = dx / 140;
      e.preventDefault();
      markHandled();
      // a mouse wheel notch is one record; the soft deltas of a trackpad glide through them
      // (a coalesced burst of notches moves a few, never more than three at once)
      posTarget += Math.abs(step) >= 0.85 ? Math.sign(step) * Math.min(3, Math.max(1, Math.round(Math.abs(step)))) : step;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        posTarget = Math.round(posTarget);
        requestRender();
      }, 160);
      requestRender();
    },
    { passive: false }
  );

  const nearest = () => ((Math.round(pos) % items.length) + items.length) % items.length;
  function goTo(i) {
    const n = items.length;
    let d = i - nearest();
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    posTarget = Math.round(pos) + d;
    requestRender();
  }

  // ---- the arm ----
  async function armTo(yaw, dur) {
    const y0 = armState.yaw;
    await tween(dur, (t) => {
      armState.yaw = lerp(y0, yaw, ease.inOutSine(t));
      applyArm();
    });
  }
  let liftSeq = 0;
  async function armLift(up, dur = up ? 420 : 820) {
    const seq = ++liftSeq; // a newer lift/lower takes over from this one
    const l0 = armState.lift;
    const l1 = up === true ? 1 : up === false ? 0 : up; // or a level in between (the arm rest)
    if (Math.abs(l1 - l0) < 1e-4) return;
    await tween(dur * Math.abs(l1 - l0), (t) => {
      if (seq !== liftSeq) return;
      armState.lift = lerp(l0, l1, l1 > l0 ? ease.inOutSine(t) : ease.cue(t));
      applyArm();
    });
  }
  // the arm casts no shadow-map shadow (a hard, offset silhouette read as a second arm): its soft
  // shadow is armShadowPlane, above
  const armShadow = () => {};

  // ---- playback sequence ----
  async function returnCurrent() {
    if (placed.index < 0) return;
    const it = items[placed.index];
    sound.stop(0.35);
    spinning = false;
    ended = false;
    await armLift(true, 420);
    const swing = armTo(yawRest, 900);
    await wait(380);
    const home = flyDisc(it, 'home');
    await swing;
    armShadow(false);
    await home;
    spindle.visible = false;
    placed.disc = null;
    placed.index = -1;
    playing = -1;
  }

  /*
    Selecting and playing are two separate acts, as with a real turntable:
      place(i)  a click on a cover: the record before it goes back into its sleeve (its music stops),
                then this disc slides out of its sleeve and is laid on the platter; the arm waits on
                its rest. No sound.
      play()    the Play button, or the needle put on the record by hand: the platter starts and the
                arm cues down onto the record on the platter (if there is none yet, the record at the
                front is placed first).
  */
  let fresh = false; // a record has just been laid on the platter and not yet played
  // A click while the turntable is still busy (a record on its way, the arm moving) is never dropped
  // (2026-12-07): it waits for that to finish and then runs; a later click replaces an earlier one.
  let placeReq = 0;
  async function place(i) {
    // inside the click: the audio is unlocked, so that Play can start it at once later
    sound.unlock();
    onPick?.(i); // a record is chosen: reported at once, before any wait for the turntable
    const req = ++placeReq;
    while (busy || armDrag) {
      await wait(50);
      if (req !== placeReq) return false;
    }
    if (i === placed.index) return false;
    busy = true;
    onState?.({ phase: 'placing', index: i });
    // the preview loads now; nothing is heard until Play or the needle
    sound.load(records[i]);
    const hadRecord = placed.index >= 0;
    await returnCurrent();
    const it = items[i];
    goTo(i);
    await wait(240);
    // 1. the album comes forward; 2. the disc slides out of its sleeve
    await tween(480, (t) => (it.lift = ease.out(t)));
    const s0 = it.slide;
    // the arm lifts off the photographed record and swings clear while the disc slides out
    const armClear = hadRecord ? Promise.resolve() : armLift(true, 420).then(() => armTo(yawRest, 1000));
    await tween(640, (t) => {
      it.slide = lerp(s0, 1.06, ease.inOut(t));
      it.disc.position.x = it.slide * SLEEVE;
    });
    playing = i;
    // 3. through space onto the platter
    const flight = flyDisc(it, 'deck');
    await armClear;
    await flight;
    tween(600, (t) => (it.lift = 1 - ease.inOut(t)));
    placed.disc = it.disc;
    placed.index = i;
    spindle.visible = true;
    armShadow(true);
    // 4. the record lies still on the platter; the arm settles on its rest and waits
    fresh = true;
    progress = 0;
    paused = true;
    ended = false;
    spinning = false;
    await armLift(ARM_CRADLE);
    busy = false;
    onState?.({ phase: 'ready', index: i });
    return true;
  }

  /** play the record on the platter (placing the front record first if the platter is empty);
      on a record that is already playing, the same press pauses it */
  async function play() {
    if (busy || armDrag) return;
    sound.unlock(); // inside the click
    if (placed.index < 0 && !(await place(nearest()))) return;
    // the platter starts, the arm swings over the record and cues down: needle, crackle, the clip
    togglePause();
  }

  /** the clip ran out: the arm lifts and goes back to its rest, the platter runs down */
  async function endOfSide() {
    if (placed.index < 0 || ended) return;
    while (busy || armDrag) await wait(150);
    if (placed.index < 0) return;
    busy = true;
    ended = true;
    paused = true;
    await armLift(true);
    spinning = false;
    await armTo(yawRest, 1000);
    await armLift(ARM_CRADLE);
    busy = false;
    emitState();
  }
  sound.on('ended', () => endOfSide());

  /** play the record on the platter again from the start */
  async function replay() {
    busy = true;
    sound.unlock();
    sound.seek(0);
    ended = false;
    paused = false;
    progress = 0;
    spinning = true;
    emitState();
    await armLift(true);
    await armTo(yawLeadIn, 1100);
    await armLift(false);
    sound.drop();
    busy = false;
  }

  const tmpObj = new THREE.Object3D();
  async function flyDisc(it, to) {
    const disc = it.disc;
    disc.userData.castShadow(true);
    scene.attach(disc);
    const p0 = disc.position.clone();
    const q0 = disc.quaternion.clone();
    const s0 = disc.scale.x;
    const p1 = new THREE.Vector3();
    const q1 = new THREE.Quaternion();
    const sc1 = new THREE.Vector3();
    const target = () => {
      tmpObj.position.set(0, 0, 0);
      tmpObj.quaternion.identity();
      tmpObj.scale.setScalar(1);
      if (to === 'deck') {
        tmpObj.position.set(0, T / 2 + 0.002, 0);
        tmpObj.rotation.set(-Math.PI / 2, 0, 0);
        deck.add(tmpObj);
      } else {
        it.item.add(tmpObj);
      }
      tmpObj.updateMatrixWorld(true);
      tmpObj.matrixWorld.decompose(p1, q1, sc1);
      tmpObj.parent.remove(tmpObj);
    };
    target();
    const camFwd = new THREE.Vector3();
    camera.getWorldDirection(camFwd);
    const dur = to === 'deck' ? 1600 : 1200;
    const spin0 = disc.userData.spinner.rotation.z;
    await tween(dur, (t) => {
      target();
      const e = ease.inOut(t);
      const mid = p0.clone().lerp(p1, 0.5).addScaledVector(camFwd, -(to === 'deck' ? 4 : 2.5));
      const A = p0.clone().lerp(mid, e);
      const B = mid.clone().lerp(p1, e);
      disc.position.copy(A.lerp(B, e));
      disc.quaternion.copy(q0).slerp(q1, ease.inOutSine(t));
      disc.userData.spinner.rotation.z = spin0 + (to === 'deck' ? -1 : 1) * Math.PI * 0.5 * ease.inOut(t);
      disc.scale.set(lerp(s0, sc1.x, ease.inOutSine(t)), lerp(s0, sc1.y, ease.inOutSine(t)), lerp(s0, sc1.z, ease.inOutSine(t)));
    });
    if (to === 'deck') {
      deck.attach(disc);
      disc.position.set(0, T / 2 + 0.002, 0);
      disc.rotation.set(-Math.PI / 2, 0, 0);
      disc.scale.setScalar(1);
    } else {
      it.item.attach(disc);
      disc.position.set(0, 0, 0);
      disc.quaternion.identity();
      disc.scale.setScalar(1);
      disc.userData.castShadow(false);
      it.slide = 0;
    }
  }

  const emitState = () => onState?.({ phase: ended ? 'ended' : paused ? 'paused' : 'playing', index: placed.index });

  async function togglePause() {
    if (placed.index < 0 || busy || armDrag) return;
    if (ended) return replay();
    busy = true;
    if (!paused) {
      paused = true;
      sound.pause();
      spinning = false;
      await armLift(true);
    } else {
      sound.unlock(); // still inside the click
      const first = fresh; // the first play of a record just laid on the platter
      fresh = false;
      paused = false;
      spinning = true;
      onState?.({ phase: 'loading', index: placed.index });
      // the arm may be on its rest (a record just placed, or put back by hand): bring it over the record
      if (stylusR() > R * 0.99 || armState.lift < 1) {
        await armLift(true);
        await armTo(first ? yawLeadIn : yawForProgress(progress), first ? 1100 : 1000);
      }
      await armLift(false);
      // the needle is in the groove: needle, crackle, and the clip a moment later
      if (first) sound.drop();
      else sound.drop({ delay: 0.45, fadeIn: 0.5 });
    }
    busy = false;
    emitState();
  }

  // ---- the tonearm by hand ----
  // Grab the arm (tube or headshell) and swing it about its bearing; it lifts off the record while
  // held. Let go over the record and it cues down onto the surface and plays from there; let go
  // off the record and it settles on its rest. A tap without moving works the cue lever.
  const invDeck = new THREE.Matrix4();
  const tmpV = new THREE.Vector3();
  const tmpD = new THREE.Vector3();
  function deckPoint(e, h) {
    // the pointer, on the horizontal plane at height h of the deck
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    invDeck.copy(deck.matrixWorld).invert();
    tmpV.copy(raycaster.ray.origin).applyMatrix4(invDeck);
    tmpD.copy(raycaster.ray.origin).add(raycaster.ray.direction).applyMatrix4(invDeck).sub(tmpV);
    if (Math.abs(tmpD.y) < 1e-9) return null;
    return tmpV.clone().addScaledVector(tmpD, (h - tmpV.y) / tmpD.y);
  }
  const toScreen = (v) => {
    const r = canvas.getBoundingClientRect();
    const w = deck.localToWorld(v.clone()).project(camera);
    return { x: r.left + ((w.x + 1) / 2) * r.width, y: r.top + ((1 - w.y) / 2) * r.height };
  };
  function hitArm(e) {
    if (reveal < 0.9 || busy || !armReady) return false;
    const h = armLiftG.position.y;
    const a = toScreen(new THREE.Vector3(P.x, h, P.z));
    const sv = stylusAt(armState.yaw);
    const b = toScreen(new THREE.Vector3(sv.x, h, sv.z));
    const px = e.clientX;
    const py = e.clientY;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = clamp(((px - a.x) * dx + (py - a.y) * dy) / len2);
    const d = Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
    const len = Math.sqrt(len2);
    const touch = e.pointerType === 'touch' || e.type === 'touchstart';
    // the tube, a little generous; the headshell (the end, where a hand takes it) more so: around the
    // needle and around the body of the headshell, a little back along the tube from it
    const hx = b.x + (a.x - b.x) * 0.12;
    const hy = b.y + (a.y - b.y) * 0.12;
    const head = Math.max(touch ? 36 : 24, len * 0.11);
    return d < Math.max(touch ? 22 : 14, len * 0.055) || Math.hypot(px - b.x, py - b.y) < head || Math.hypot(px - hx, py - hy) < head;
  }
  const angleOf = (pt) => Math.atan2(pt.x - P.x, pt.z - P.z);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let armDrag = null;
  let armHover = false;

  function startArmDrag(e) {
    onArmGrab?.(); // the visitor has found the arm: the page's "Drag" cue retires
    const pt = deckPoint(e, armLiftG.position.y);
    if (!pt) return false;
    armDrag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      phi0: angleOf(pt),
      yaw0: armState.yaw,
      moved: false,
      wasDown: armState.lift < 0.5,
      wasPlaying: spinning && !paused,
    };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      /* the pointer may already be gone */
    }
    canvas.style.cursor = 'grabbing';
    // taking hold of the arm lifts the needle out of the groove
    sound.pause();
    armLift(true, 300);
    requestRender();
    return true;
  }

  function moveArmDrag(e) {
    const d = armDrag;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 3) d.moved = true;
    if (!d.moved) return;
    const pt = deckPoint(e, armLiftG.position.y);
    if (!pt) return;
    armState.yaw = clamp(d.yaw0 + wrap(angleOf(pt) - d.phi0), yawMin, yawMax);
    applyArm();
    requestRender();
  }

  async function endArmDrag() {
    const d = armDrag;
    armDrag = null;
    canvas.style.cursor = armHover ? 'grab' : '';
    const r = stylusR();
    const overRecord = r < R * 1.0;
    // a tap on a lowered arm: the cue lever lifts it, and it stays up (paused)
    if (!d.moved && d.wasDown) {
      if (placed.index >= 0 && d.wasPlaying) {
        paused = true;
        spinning = false;
        emitState();
      }
      return;
    }
    busy = true;
    if (!overRecord) {
      // off the record: it swings onto its rest and settles in the cradle, which holds the tube at
      // about record height — above the deck and its controls, never down on them; the platter stops
      await armTo(yawRest, 260 + 900 * Math.abs(armState.yaw - yawRest));
      if (placed.index >= 0) {
        paused = true;
        spinning = false;
        sound.pause();
      }
      await armLift(ARM_CRADLE);
      busy = false;
      if (placed.index >= 0) emitState();
      return;
    }
    // over the record with nothing of ours on the platter yet: the needle put on the record by hand
    // plays the selected record, exactly as the Play button does
    if (placed.index < 0) {
      busy = false;
      markHandled();
      play();
      return;
    }
    // over the record: cue down onto the surface, where it was put
    if (placed.index >= 0) {
      fresh = false;
      progress = progressForYaw(armState.yaw);
      paused = false;
      ended = false;
      spinning = true;
      sound.seek(progress);
    }
    await armLift(false);
    if (placed.index >= 0) {
      sound.drop({ delay: 0.45, fadeIn: 0.5 });
      emitState();
    }
    busy = false;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button > 0) return;
    if (hitArm(e)) {
      e.stopImmediatePropagation(); // not a browse gesture
      startArmDrag(e);
    }
  });
  // on touch screens, holding the arm must not scroll the page
  canvas.addEventListener(
    'touchstart',
    (e) => {
      const t = e.touches[0];
      if (t && e.touches.length === 1 && hitArm({ clientX: t.clientX, clientY: t.clientY, type: 'touchstart' })) e.preventDefault();
    },
    { passive: false }
  );
  window.addEventListener('pointermove', (e) => {
    if (armDrag && e.pointerId === armDrag.id) moveArmDrag(e);
  });
  window.addEventListener('pointerup', (e) => {
    if (armDrag && e.pointerId === armDrag.id) {
      sound.unlock(); // putting the needle down by hand is a gesture too (it may start the music)
      endArmDrag();
    }
  });
  window.addEventListener('pointercancel', (e) => {
    if (armDrag && e.pointerId === armDrag.id) endArmDrag();
  });

  // ---- render loop ----
  let raf = 0;
  let last = 0;
  let active = false;
  let revealShown = -1;
  function requestRender() {
    if (!raf && active) raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    for (const tw of tweens) {
      const t = clamp((now - tw.t0) / tw.d);
      tw.fn(t);
      if (t >= 1) {
        tweens.delete(tw);
        tw.resolve();
      }
    }
    if (!drag) pos += (posTarget - pos) * (1 - Math.pow(0.0004, dt));
    const nf = nearest();
    if (nf !== focus) {
      // a record passes the front: a soft whoosh (only once the visitor is browsing)
      if (focus >= 0 && handled && !byScroll) {
        const n = items.length;
        const step = ((nf - focus + n + n / 2) % n) - n / 2;
        whoosh.play(step >= 0 ? 1 : -1);
      }
      focus = nf;
      onFocus?.(focus, records[focus]);
      previewed = -1; // browsing on (buttons, a swipe, a drag) puts the preview down
    }
    items.forEach((it, i) => (it.hover = lerp(it.hover, i === hovered ? 1 : 0, 1 - Math.pow(0.002, dt))));
    // the preview grows and shrinks at a steady pace (about 0.35 s), eased in layoutCollection
    items.forEach((it, i) => {
      const to = i === previewed ? 1 : 0;
      it.pv = it.pv < to ? Math.min(to, it.pv + dt / 0.35) : Math.max(to, it.pv - dt / 0.3);
    });
    layoutCollection(dt);
    const target = spinning ? OMEGA : 0;
    omega += (target - omega) * (1 - Math.pow(spinning ? 0.12 : 0.35, dt));
    if (placed.disc) {
      placed.disc.userData.spinner.rotation.z -= omega * dt;
      // the arm tracks the groove (only with the needle down): across the clip while it plays,
      // otherwise very slowly
      if (spinning && !busy && !armDrag && armState.lift < 0.01) {
        const clip = sound.position();
        progress = clip !== null ? clip : Math.min(1, progress + dt / (22 * 60));
        armState.yaw = yawForProgress(progress);
        applyArm();
      }
    }
    // the arm's height follows what lies under the stylus: the record's surface or the bare deck
    const bt = baseTarget();
    const baseMoving = Math.abs(bt - armState.base) > 1e-5;
    if (baseMoving) {
      armState.base += (bt - armState.base) * (1 - Math.pow(0.0005, dt));
      if (Math.abs(bt - armState.base) <= 1e-5) armState.base = bt;
      applyArm();
    }
    renderer.render(scene, camera);
    const settling = items.some((it, i) => Math.abs(it.slide - peekFor(i, clamp(wrapD(i), -1, 1))) > 0.002 || Math.abs(it.hover - (i === hovered ? 1 : 0)) > 0.01 || it.pv !== (i === previewed ? 1 : 0));
    const moving = tweens.size || drag || armDrag || baseMoving || Math.abs(posTarget - pos) > 0.0005 || omega > 0.001 || spinning || Math.abs(reveal - revealShown) > 0.001 || settling;
    revealShown = reveal;
    if (active && moving) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  return {
    setFraming,
    setActive(v) {
      active = v;
      if (v) requestRender();
      else {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
          last = 0;
        }
        finishTweens(); // a move under way lands where it was going
      }
    },
    /** something is on the platter (playing, paused or run out) */
    get loaded() {
      return placed.index >= 0;
    },
    setReveal(v) {
      reveal = v;
      requestRender();
    },
    next() {
      markHandled();
      posTarget = Math.round(pos) + 1;
      requestRender();
    },
    prev() {
      markHandled();
      posTarget = Math.round(pos) - 1;
      requestRender();
    },
    /** the page's scroll turns the collection (listeningRoom.js, 2026-12-07): d records, a fraction
        at a time, gliding; when the scroll rests, the nearest record settles at the front */
    browseBy(d) {
      if (!d || drag) return;
      byScroll = true;
      posTarget += d;
      clearTimeout(scrollSnap);
      scrollSnap = setTimeout(() => {
        posTarget = Math.round(posTarget);
        requestRender();
      }, 180);
      requestRender();
    },
    /** the page's scroll presents the collection (listeningRoom.js, 2026-12-07, third pass): `off`
        is how many records the scroll has turned since the browsing stretch began, an absolute
        amount, so scrolling back returns to exactly the same records. A drag, a click or the
        arrows in between are kept: the next scroll carries on from wherever they left the row.
        When the scroll rests between two records, the nearest settles at the front. */
    browseTo(off) {
      if (drag) {
        scrollOff = off;
        byScroll = false; // re-based on the next call, from where the drag leaves the row
        return;
      }
      if (!byScroll) scrollBase = posTarget - scrollOff;
      byScroll = true;
      scrollOff = off;
      posTarget = scrollBase + off;
      clearTimeout(scrollSnap);
      scrollSnap = setTimeout(() => {
        posTarget = Math.round(posTarget);
        requestRender();
      }, 180);
      requestRender();
    },
    /** the Play button: an explicit click, never called by scrolling. It plays the record on the
        platter; with the platter empty, the record at the front is placed and played. */
    playFocused() {
      markHandled();
      play();
    },
    /** where the needle is on screen (viewport px), for the "Drag" cue */
    stylusScreen() {
      const sv = stylusAt(armState.yaw);
      return toScreen(new THREE.Vector3(sv.x, armLiftG.position.y, sv.z));
    },
    togglePause,
    /** the needle is fully home: parked on its rest beside the record, lowered onto the rest, not
        held (taking hold of it lifts it at once, so the page's "Drag" cue goes the moment it's taken) */
    get armResting() {
      return !armDrag && Math.abs(armState.yaw - yawRest) < 0.01 && Math.abs(armState.lift - ARM_CRADLE) < 0.03;
    },
    /** true once the arm has left the pose it has in the photograph */
    get armMoved() {
      return Math.abs(armState.yaw) > 1e-4 || armState.lift > 1e-4;
    },
    dispose() {
      this.setActive(false);
      sound.stop(0);
      renderer.dispose();
    },
  };
}
