import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

const canvas = document.getElementById("scene");
const sceneWrap = document.getElementById("scene-wrap");
const statusEl = document.getElementById("status");
const loaderEl = document.getElementById("mannequin-loader");
const dancePanels = [...document.querySelectorAll("[data-dance]")];

function setStatus(text, color = "") {
  if (!statusEl) return;
  statusEl.textContent = text;
  statusEl.style.color = color;
}

function setLoaderVisible(isVisible) {
  if (!loaderEl) return;
  loaderEl.classList.toggle("is-hidden", !isVisible);
}

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(sceneWrap.clientWidth, sceneWrap.clientHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060a12);
scene.fog = new THREE.Fog(0x060a12, 14, 36);

const camera = new THREE.PerspectiveCamera(45, sceneWrap.clientWidth / sceneWrap.clientHeight, 0.1, 100);
camera.position.set(3.8, 1.75, 4.6);
camera.lookAt(2.0, 1.2, 0);

scene.add(new THREE.HemisphereLight(0xa9c9ff, 0x2a1c14, 0.75));

const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
keyLight.position.set(4.2, 7, 3.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.7);
rimLight.position.set(-5, 3, -4);
scene.add(rimLight);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(10, 72),
  new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.1 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(2.2, 0.05, 18, 120),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0a3347, roughness: 0.35 })
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.02;
scene.add(ring);

const characterRoot = new THREE.Group();
characterRoot.visible = false;
scene.add(characterRoot);

const loader = new FBXLoader();
const mixer = { current: null };
const actions = new Map();
let activeAction = null;
let modelLoaded = false;
let requestedDance = "idle";
let isRecoverySequence = false;
let mannequinObject = null;
let fallActionRef = null;
let standUpActionRef = null;

let isDragging = false;
let lastPointerX = 0;
let targetRotationY = 0.25;

const danceFiles = {
  idle: "./assets/Standing Idle.fbx",
  hiphop: "./assets/Hip Hop Dancing.fbx",
  rumba: "./assets/Rumba Dancing.fbx",
  salsa: "./assets/Salsa Dancing.fbx",
  twist: "./assets/Twist Dance.fbx",
  fall: "./assets/fall.fbx",
  standup: "./assets/Standing Up.fbx",
};

function loadFbx(path) {
  return new Promise((resolve, reject) => {
    loader.load(path, resolve, undefined, reject);
  });
}

function normalizeCharacter(object3D, targetHeight = 2.2) {
  const box = new THREE.Box3().setFromObject(object3D);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);

  const scale = targetHeight / Math.max(size.y, 0.001);
  object3D.scale.setScalar(scale);

  box.setFromObject(object3D);
  box.getCenter(center);
  object3D.position.set(-center.x, -box.min.y, -center.z);

  object3D.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
}

function createFallbackMannequin() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.55, metalness: 0.15 });
  const g = new THREE.Group();

  const add = (geo, x, y, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };

  add(new THREE.SphereGeometry(0.22, 20, 20), 0, 1.75);
  add(new THREE.CapsuleGeometry(0.25, 0.68, 8, 14), 0, 1.15);
  add(new THREE.CapsuleGeometry(0.08, 0.45, 6, 12), -0.34, 1.24);
  add(new THREE.CapsuleGeometry(0.08, 0.45, 6, 12), 0.34, 1.24);
  add(new THREE.CapsuleGeometry(0.1, 0.62, 6, 12), -0.14, 0.45);
  add(new THREE.CapsuleGeometry(0.1, 0.62, 6, 12), 0.14, 0.45);

  normalizeCharacter(g, 2.2);
  return g;
}

function crossFadeTo(actionName) {
  if (!actions.has(actionName)) return;
  if (isRecoverySequence) return;

  const next = actions.get(actionName);
  if (activeAction === next) return;

  next.setLoop(THREE.LoopRepeat, Infinity);
  next.clampWhenFinished = false;
  next.reset().play();
  if (activeAction) {
    activeAction.crossFadeTo(next, 0.35, true);
  }

  activeAction = next;
  setStatus(`Animacion activa: ${actionName}`);
}

async function bootstrap() {
  setLoaderVisible(true);
  setStatus("Cargando personaje base...");

  let baseModel;
  try {
    baseModel = await loadFbx(danceFiles.idle);
  } catch (error) {
    const fallback = createFallbackMannequin();
    characterRoot.add(fallback);
    characterRoot.visible = true;
    setLoaderVisible(false);
    setStatus("No se pudieron cargar FBX. Mostrando maniqui estatico.", "#fca5a5");
    return;
  }

  normalizeCharacter(baseModel, 2.2);
  characterRoot.add(baseModel);
  mannequinObject = baseModel;

  mixer.current = new THREE.AnimationMixer(baseModel);
  mixer.current.addEventListener("finished", (event) => {
    if (!isRecoverySequence) return;

    if (event.action === fallActionRef && standUpActionRef) {
      standUpActionRef.reset().play();
      event.action.crossFadeTo(standUpActionRef, 0.2, true);
      activeAction = standUpActionRef;
      setStatus("Animacion activa: standing up");
      return;
    }

    if (event.action === standUpActionRef) {
      isRecoverySequence = false;
      fallActionRef = null;
      standUpActionRef = null;
      applyRequestedDance();
    }
  });

  const baseClip = baseModel.animations?.[0];
  if (baseClip) {
    actions.set("idle", mixer.current.clipAction(baseClip));
  }

  setStatus("Cargando animaciones de baile...");

  const animationEntries = Object.entries(danceFiles).filter(([name]) => name !== "idle");
  await Promise.all(
    animationEntries.map(async ([name, path]) => {
      try {
        const animSource = await loadFbx(path);
        const clip = animSource.animations?.[0];
        if (clip) {
          actions.set(name, mixer.current.clipAction(clip));
        }
      } catch (error) {
        console.warn(`No se pudo cargar ${name}:`, error);
      }
    })
  );

  if (!actions.has("idle")) {
    setStatus("No hay animacion idle valida.", "#fca5a5");
    return;
  }

  modelLoaded = true;
  crossFadeTo("idle");
  characterRoot.visible = true;
  setLoaderVisible(false);
  applyRequestedDance();
}

function applyRequestedDance() {
  if (isRecoverySequence) return;
  if (!modelLoaded) return;
  if (actions.has(requestedDance)) {
    crossFadeTo(requestedDance);
    return;
  }
  crossFadeTo("idle");
}

function setupScrollAnimationSwitch() {
  let visibleDance = null;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          visibleDance = {
            key: entry.target.dataset.dance,
            ratio: entry.intersectionRatio,
          };
        } else if (visibleDance && visibleDance.key === entry.target.dataset.dance) {
          visibleDance = null;
        }
      });

      if (!visibleDance) {
        requestedDance = "idle";
        applyRequestedDance();
        return;
      }

      let best = visibleDance;
      dancePanels.forEach((panel) => {
        const rect = panel.getBoundingClientRect();
        const vh = window.innerHeight;
        const visiblePx = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
        const ratio = Math.max(0, visiblePx / Math.max(1, rect.height));
        if (ratio > best.ratio) {
          best = { key: panel.dataset.dance, ratio };
        }
      });

      requestedDance = best.ratio > 0.3 ? best.key : "idle";
      applyRequestedDance();
    },
    {
      threshold: [0, 0.2, 0.35, 0.6, 0.85],
    }
  );

  dancePanels.forEach((panel) => observer.observe(panel));

  window.addEventListener("scroll", () => {
    const anyVisible = dancePanels.some((panel) => {
      const rect = panel.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight;
    });

    if (!anyVisible) {
      requestedDance = "idle";
      applyRequestedDance();
    }
  });
}

setupScrollAnimationSwitch();
bootstrap();

function playRecoverySequence() {
  if (!modelLoaded || isRecoverySequence) return;
  if (!actions.has("fall") || !actions.has("standup")) return;

  const fall = actions.get("fall");
  const standUp = actions.get("standup");

  isRecoverySequence = true;
  fallActionRef = fall;
  standUpActionRef = standUp;

  fall.setLoop(THREE.LoopOnce, 1);
  fall.clampWhenFinished = true;
  standUp.setLoop(THREE.LoopOnce, 1);
  standUp.clampWhenFinished = true;

  fall.reset().play();
  if (activeAction) {
    activeAction.crossFadeTo(fall, 0.2, true);
  }
  activeAction = fall;
  setStatus("Animacion activa: fall");
}

function clickHitsMannequin(event) {
  if (!mannequinObject || !characterRoot.visible) return false;

  const rect = canvas.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  );

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(mannequinObject, true);
  return hits.length > 0;
}

canvas.addEventListener("pointerdown", (event) => {
  if (event.button === 2) {
    isDragging = true;
    lastPointerX = event.clientX;
    canvas.style.cursor = "grabbing";
    return;
  }

  if (event.button === 0 && clickHitsMannequin(event)) {
    playRecoverySequence();
  }
});

window.addEventListener("pointermove", (event) => {
  if (!isDragging) return;
  const dx = event.clientX - lastPointerX;
  lastPointerX = event.clientX;
  targetRotationY += dx * 0.008;
});

window.addEventListener("pointerup", () => {
  isDragging = false;
  canvas.style.cursor = "grab";
});

canvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

canvas.style.cursor = "grab";

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (mixer.current) mixer.current.update(dt);

  characterRoot.rotation.y += (targetRotationY - characterRoot.rotation.y) * Math.min(1, dt * 12);
  ring.rotation.z += dt * 0.45;
  renderer.render(scene, camera);
}
animate();

window.addEventListener("resize", () => {
  const width = sceneWrap.clientWidth;
  const height = sceneWrap.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});
