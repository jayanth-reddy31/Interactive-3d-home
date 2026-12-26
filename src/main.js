import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Sky } from "three/addons/objects/Sky.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

import { LEVELS, FLOOR_BLUEPRINTS, CAMERA_PRESETS } from "./planData.js";
import { IS_MOBILE_GPU, createMaterialLibrary } from "./materials.js";
import { buildEntireHome } from "./architecture.js";
import { buildCompleteMEPSystem } from "./mep.js";
import {
  install16TapSoftShadows,
  buildSoftContactShadows,
  buildInstancedWindFoliage,
  buildSoftParticles,
  buildVolumetricGodRays,
  createScreenSpaceGodRaysPass,
} from "./realismFX.js";

const isMobileDevice =
  IS_MOBILE_GPU ||
  window.matchMedia("(max-width: 900px)").matches ||
  ("ontouchstart" in window && window.innerWidth < 1024);

// Desktop uses 16-tap rotated Vogel soft penumbra; mobile uses fast native 5-tap PCF
install16TapSoftShadows(!isMobileDevice);

const container = document.getElementById("canvas-container");

// 1. ADAPTIVE WEBGL RENDERER & POST-PROCESSING PIPELINE
// Note: preserveDrawingBuffer is kept false so mobile tile-based GPUs never stall flushing tile memory each frame
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
  preserveDrawingBuffer: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileDevice ? 1.35 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 0.66;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// Freeze per-frame shadow map re-renders on mobile; refresh only when sun angle or floor slice changes!
renderer.shadowMap.autoUpdate = !isMobileDevice;
renderer.shadowMap.needsUpdate = true;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xd8cfc2, 0.0024);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.25, 380);

// Desktop HDR Post-Processing (GTAO + GodRays + Selective Bloom + SMAA);
// Mobile renders directly via hardware MSAA + AgXToneMapping (skipping 5 full-screen passes & G-buffer prepass!)
let useLightweightRender = isMobileDevice;
let sharedDepthTexture = null;
let gBufferTarget = null;
let composer = null;
let bloomPass = null;
let godRaysPass = { updateSun() {} };

const prepassNormalMat = !isMobileDevice ? new THREE.MeshNormalMaterial({ blending: THREE.NoBlending }) : null;
const hiddenForPrepass = [];
const savedClearColor = new THREE.Color();

if (!isMobileDevice) {
  const initDrawSize = new THREE.Vector2();
  renderer.getDrawingBufferSize(initDrawSize);
  sharedDepthTexture = new THREE.DepthTexture(initDrawSize.x, initDrawSize.y);
  sharedDepthTexture.format = THREE.DepthStencilFormat;
  sharedDepthTexture.type = THREE.UnsignedInt248Type;

  gBufferTarget = new THREE.WebGLRenderTarget(initDrawSize.x, initDrawSize.y, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.HalfFloatType,
    depthTexture: sharedDepthTexture,
  });

  const msaaTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  composer = new EffectComposer(renderer, msaaTarget);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));

  const gtaoPass = new GTAOPass(scene, camera, initDrawSize.x, initDrawSize.y, {
    depthTexture: sharedDepthTexture,
    normalTexture: gBufferTarget.texture,
  });
  gtaoPass.blendIntensity = 0.76;
  gtaoPass.updateGtaoMaterial({
    radius: 1.4,
    scale: 1.05,
    thickness: 1.0,
    samples: 14,
  });
  gtaoPass.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 5,
    rings: 2,
    samples: 12,
  });
  composer.addPass(gtaoPass);

  godRaysPass = createScreenSpaceGodRaysPass(sharedDepthTexture);
  composer.addPass(godRaysPass);

  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.2,
    0.4,
    4.2
  );
  composer.addPass(bloomPass);
  composer.addPass(new SMAAPass());
  composer.addPass(new OutputPass());
}

function renderSharedGBuffer() {
  if (useLightweightRender || !gBufferTarget) return;
  hiddenForPrepass.length = 0;
  scene.traverse((obj) => {
    if (obj.visible && (obj.isPoints || obj.isLine || obj.isSprite || obj.userData?.noAO)) {
      obj.visible = false;
      hiddenForPrepass.push(obj);
    }
  });

  renderer.getClearColor(savedClearColor);
  const savedClearAlpha = renderer.getClearAlpha();
  const savedAutoClear = renderer.autoClear;

  renderer.setRenderTarget(gBufferTarget);
  renderer.autoClear = false;
  renderer.setClearColor(0x7777ff, 1.0);
  renderer.clear();

  scene.overrideMaterial = prepassNormalMat;
  renderer.render(scene, camera);
  scene.overrideMaterial = null;

  renderer.setRenderTarget(null);
  renderer.autoClear = savedAutoClear;
  renderer.setClearColor(savedClearColor, savedClearAlpha);

  for (let i = 0; i < hiddenForPrepass.length; i++) {
    hiddenForPrepass[i].visible = true;
  }
}

// 2. PHYSICAL SUNLIGHT, SKY, TIGHT SHADOW FRUSTUM & REUSABLE IBL SCENE
const sky = new Sky();
sky.scale.setScalar(340);
sky.userData.noAO = true;
sky.material.fragmentShader = sky.material.fragmentShader.replace(
  "gl_FragColor = vec4( texColor, 1.0 );",
  "gl_FragColor = vec4( clamp( texColor, vec3( 0.0 ), vec3( 3.4 ) ), 1.0 );"
);
sky.material.needsUpdate = true;
if (sky.material.uniforms["cloudCoverage"]) {
  sky.material.uniforms["cloudCoverage"].value = 0.24;
  sky.material.uniforms["cloudDensity"].value = 0.34;
  sky.material.uniforms["cloudElevation"].value = 0.45;
}
scene.add(sky);
sky.updateMatrix();
sky.matrixAutoUpdate = false;

const hemiLight = new THREE.HemisphereLight(0xddeeff, 0x8d6e53, 0.54);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1dc, 3.0);
sunLight.castShadow = true;
const shadowRes = isMobileDevice ? 1024 : 2048;
sunLight.shadow.mapSize.set(shadowRes, shadowRes);
// Tight shadow frustum fitted to 30' x 40' plot for crisp texel density at lower shadow map cost
sunLight.shadow.camera.left = -28;
sunLight.shadow.camera.right = 28;
sunLight.shadow.camera.top = 34;
sunLight.shadow.camera.bottom = -28;
sunLight.shadow.camera.near = 40;
sunLight.shadow.camera.far = 165;
sunLight.shadow.camera.updateProjectionMatrix();
sunLight.shadow.radius = isMobileDevice ? 2.4 : 3.4;
sunLight.shadow.intensity = 0.88;
sunLight.shadow.normalBias = 0.03;
sunLight.shadow.bias = -0.00025;
sunLight.target.position.set(0, 11, 2);
scene.add(sunLight, sunLight.target);

const pmremGenerator = new THREE.PMREMGenerator(renderer);
let currentEnvRT = null;

// Persistent reusable IBL capture scene (zero geometry/material allocation or GC churn while scrubbing sun slider!)
const iblScene = new THREE.Scene();
const iblSky = new Sky();
iblSky.scale.setScalar(100);
iblScene.add(iblSky);
const iblGroundMat = new THREE.MeshBasicMaterial({ color: 0xa89279 });
const iblGround = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), iblGroundMat);
iblGround.rotation.x = -Math.PI / 2;
iblGround.position.y = -6;
iblScene.add(iblGround);

let lastIblRebuildMs = -1000;
let pendingIblTimer = null;

function rebuildIBLNow(skyUniforms, skySunVec, isNight, isGolden) {
  lastIblRebuildMs = performance.now();
  iblSky.material.uniforms["turbidity"].value = skyUniforms["turbidity"].value;
  iblSky.material.uniforms["rayleigh"].value = skyUniforms["rayleigh"].value;
  iblSky.material.uniforms["mieCoefficient"].value = 0.005;
  iblSky.material.uniforms["mieDirectionalG"].value = 0.82;
  iblSky.material.uniforms["sunPosition"].value.copy(skySunVec);
  iblGroundMat.color.setHex(isNight ? 0x1e1a16 : isGolden ? 0x9c7b5c : 0xa89279);

  const newEnv = pmremGenerator.fromScene(iblScene, 0.035);
  scene.environment = newEnv.texture;
  scene.environmentIntensity = isNight ? 0.28 : 0.44;
  if (currentEnvRT) currentEnvRT.dispose();
  currentEnvRT = newEnv;
}

// 3. BUILD 3D HOME, INTERIORS, REALISM FX & FREEZE STATIC WORLD MATRICES
const mats = createMaterialLibrary(renderer, { isMobile: isMobileDevice });
const home = buildEntireHome(scene, mats);
buildCompleteMEPSystem(scene, home, mats);
buildSoftContactShadows(scene, home);
const windFoliage = buildInstancedWindFoliage(scene, home, { isMobile: isMobileDevice });

// Bake all static world/local matrices once so WebGLRenderer skips ~900 matrix recomputations every frame!
scene.updateMatrixWorld(true);
function freezeStaticSubtree(root) {
  root.traverse((obj) => {
    if (obj !== root) {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    }
  });
}
freezeStaticSubtree(home.siteGroup);
home.floors.forEach(freezeStaticSubtree);

// Dynamic FX added after freezing static architecture
const softParticles = buildSoftParticles(scene, home, sharedDepthTexture, { isMobile: isMobileDevice });
const volumetricBeams = buildVolumetricGodRays(scene, home, sharedDepthTexture, { isMobile: isMobileDevice });

const liveSunDir = new THREE.Vector3(-0.5, 0.55, 0.5).normalize();
const sunAnchorOffset = new THREE.Vector3(0, 11, 2);
const skySunVecTemp = new THREE.Vector3();
let liveIsNight = false;
let liveIsGolden = false;

// 4. DAYLIGHT & INTERIOR LIGHTING CONTROLLER
let lampsEnabled = true;
let currentHour = 15.5;

function formatHour(h) {
  const hr24 = Math.floor(h);
  const mins = Math.round((h - hr24) * 60);
  const suffix = hr24 >= 12 ? "PM" : "AM";
  const hr12 = hr24 % 12 === 0 ? 12 : hr24 % 12;
  return `${hr12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

function updateSunAndLighting(hour, immediateIBL = false) {
  currentHour = hour;
  document.getElementById("time-label").textContent = formatHour(hour);

  const dayProgress = (hour - 6.25) / 12.5;
  const clamped = THREE.MathUtils.clamp(dayProgress, -0.12, 1.15);
  const elevAngle =
    Math.sin(THREE.MathUtils.clamp(dayProgress, 0, 1) * Math.PI) * 1.18 -
    (dayProgress > 1 ? (dayProgress - 1) * 1.4 : dayProgress < 0 ? -dayProgress * 1.4 : 0);

  const eastWestX = Math.cos(clamped * Math.PI);
  const southTiltZ = 0.48 + Math.sin(THREE.MathUtils.clamp(dayProgress, 0, 1) * Math.PI) * 0.36;
  const sunY = Math.max(0.06, Math.sin(Math.max(0.04, elevAngle)));
  const horizScale = Math.cos(Math.max(0.04, elevAngle));

  liveSunDir.set(
    eastWestX * horizScale,
    elevAngle > 0.03 ? sunY : 0.18,
    southTiltZ * horizScale
  ).normalize();

  sunLight.position.copy(liveSunDir).multiplyScalar(95).add(sunAnchorOffset);
  renderer.shadowMap.needsUpdate = true;

  const isNight = hour >= 18.6 || hour <= 6.3;
  const isGolden = !isNight && (hour >= 16.0 || hour <= 8.2);
  liveIsNight = isNight;
  liveIsGolden = isGolden;

  const skyUniforms = sky.material.uniforms;
  skyUniforms["turbidity"].value = isGolden ? 7.2 : 3.4;
  skyUniforms["rayleigh"].value = isNight ? 0.25 : isGolden ? 2.6 : 1.25;
  skyUniforms["mieCoefficient"].value = 0.005;
  skyUniforms["mieDirectionalG"].value = 0.82;
  skySunVecTemp.copy(liveSunDir);
  if (isNight) skySunVecTemp.y = -0.14;
  skyUniforms["sunPosition"].value.copy(skySunVecTemp);

  if (isNight) {
    sunLight.color.setHex(0x6e8bb8);
    sunLight.intensity = 0.45;
    hemiLight.color.setHex(0x3a4d6b);
    hemiLight.groundColor.setHex(0x231c17);
    hemiLight.intensity = 0.35;
    scene.fog.color.setHex(0x131922);
    renderer.toneMappingExposure = 0.92;
    if (bloomPass) {
      bloomPass.threshold = 3.2;
      bloomPass.strength = 0.32;
    }
  } else if (isGolden) {
    sunLight.color.setHex(0xffcb8c);
    sunLight.intensity = 2.65;
    hemiLight.color.setHex(0xffe4c4);
    hemiLight.groundColor.setHex(0x7a5940);
    hemiLight.intensity = 0.48;
    scene.fog.color.setHex(0xcbb39c);
    renderer.toneMappingExposure = 0.65;
    if (bloomPass) {
      bloomPass.threshold = 5.6;
      bloomPass.strength = 0.2;
    }
  } else {
    sunLight.color.setHex(0xfff7ea);
    sunLight.intensity = 2.85;
    hemiLight.color.setHex(0xd6ebff);
    hemiLight.groundColor.setHex(0x7c644d);
    hemiLight.intensity = 0.52;
    scene.fog.color.setHex(0xc8d5e0);
    renderer.toneMappingExposure = 0.61;
    if (bloomPass) {
      bloomPass.threshold = 5.8;
      bloomPass.strength = 0.16;
    }
  }

  // On mobile during bright midday, skip PointLight fragment evaluation unless evening/night or walking indoors
  const lampBoost = !lampsEnabled ? 0.0 : isNight ? 1.05 : isGolden ? 0.45 : isMobileDevice ? 0.18 : 0.25;
  for (const item of home.interiorLights) {
    const nextInt = item.baseIntensity * lampBoost;
    item.light.intensity = nextInt;
    item.light.visible = nextInt > 0.5;
  }
  mats.warmGlow.emissiveIntensity = lampsEnabled ? (isNight ? 5.8 : isMobileDevice ? 2.4 : 7.8) : 0.15;
  if (mats.ledCoveStrip) {
    mats.ledCoveStrip.emissiveIntensity = lampsEnabled ? (isNight ? 5.2 : isMobileDevice ? 2.2 : 7.4) : 0.15;
  }
  if (mats.diyaFlame) {
    mats.diyaFlame.emissiveIntensity = lampsEnabled ? (isNight ? 7.5 : isMobileDevice ? 3.2 : 10.0) : 0.3;
  }

  // Throttle heavy cubemap PMREM rebuilds during continuous touch slider drags
  const nowMs = performance.now();
  if (immediateIBL || nowMs - lastIblRebuildMs > 120) {
    if (pendingIblTimer) {
      clearTimeout(pendingIblTimer);
      pendingIblTimer = null;
    }
    rebuildIBLNow(skyUniforms, skySunVecTemp, isNight, isGolden);
  } else if (!pendingIblTimer) {
    pendingIblTimer = setTimeout(() => {
      pendingIblTimer = null;
      rebuildIBLNow(sky.material.uniforms, skySunVecTemp, liveIsNight, liveIsGolden);
    }, 125);
  }
}

// 5. ORBIT & 360° FIRST-PERSON WALK NAVIGATION
const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.dampingFactor = 0.07;
orbitControls.maxPolarAngle = Math.PI * 0.495;
orbitControls.minDistance = 6;
orbitControls.maxDistance = 140;

let navMode = "orbit";
let activeSlice = -1;
let activeBlueprintFloor = 1;
let walkLensFov = 84;
let targetCameraFov = 55;

const EYE_HEIGHT = 5.35;
const walkState = {
  yaw: 0,
  pitch: 0,
  targetYaw: 0,
  targetPitch: 0,
  floorIndex: 1,
  baseY: LEVELS.firstY,
  isDraggingLook: false,
  lookPtrId: null,
  lastPtrX: 0,
  lastPtrY: 0,
  joyX: 0,
  joyY: 0,
  keys: { fwd: false, back: false, left: false, right: false, turnL: false, turnR: false },
};

let flyTween = null;
const reusableDir = new THREE.Vector3();

function floorBaseElevation(idx) {
  return [LEVELS.groundY, LEVELS.firstY][THREE.MathUtils.clamp(idx, 0, 1)];
}

function detectFloorFromY(y) {
  const footY = y - EYE_HEIGHT;
  return footY >= LEVELS.firstY - 2.5 ? 1 : 0;
}

function setAnglesFromLookTarget(pos, target) {
  const dx = target[0] - pos[0];
  const dy = target[1] - pos[1];
  const dz = target[2] - pos[2];
  const horiz = Math.max(0.001, Math.hypot(dx, dz));
  walkState.yaw = Math.atan2(-dx, -dz);
  walkState.pitch = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -1.3, 1.3);
  walkState.targetYaw = walkState.yaw;
  walkState.targetPitch = walkState.pitch;
}

function setWalkLensFov(fov) {
  walkLensFov = fov;
  document.querySelectorAll("#lens-group .seg-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.fov) === fov);
  });
  if (navMode !== "walk") {
    setNavMode("walk", true);
  }
  targetCameraFov = walkLensFov;
}

function applyCutawaySlice(slice) {
  activeSlice = slice;
  document.querySelectorAll("#cutaway-group .seg-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.slice) === slice);
  });

  if (slice === -1) {
    home.floors.forEach((f) => (f.visible = true));
    Object.values(home.ceilings).forEach((c) => (c.visible = true));
  } else {
    home.floors.forEach((f, idx) => {
      f.visible = idx <= slice;
    });
    for (const [idxStr, ceil] of Object.entries(home.ceilings)) {
      const idx = Number(idxStr);
      ceil.visible = idx < slice;
    }
    setBlueprintTab(slice);
  }
  renderer.shadowMap.needsUpdate = true;
}

function setNavMode(mode, syncAngles = true) {
  navMode = mode;
  document.body.classList.toggle("walk-mode", mode === "walk");
  document.getElementById("btn-mode-walk").classList.toggle("active", mode === "walk");
  document.getElementById("btn-mode-orbit").classList.toggle("active", mode === "orbit");

  if (mode === "walk") {
    orbitControls.enabled = false;
    targetCameraFov = walkLensFov;
    if (activeSlice !== -1) applyCutawaySlice(-1);
    if (syncAngles) {
      camera.getWorldDirection(reusableDir);
      walkState.yaw = Math.atan2(-reusableDir.x, -reusableDir.z);
      walkState.pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(reusableDir.y, -0.98, 0.98)), -1.3, 1.3);
      walkState.targetYaw = walkState.yaw;
      walkState.targetPitch = walkState.pitch;
      if (Math.abs(camera.position.x) > 16 || Math.abs(camera.position.z) > 22 || camera.position.y > 30) {
        goToPreset(CAMERA_PRESETS.find((p) => p.id === "f1_living"));
        return;
      }
      walkState.floorIndex = detectFloorFromY(camera.position.y);
      walkState.baseY = floorBaseElevation(walkState.floorIndex);
      camera.position.y = walkState.baseY + EYE_HEIGHT;
    }
    document.getElementById("fov-badge").textContent = `${FLOOR_BLUEPRINTS[walkState.floorIndex].shortLabel} · ${Math.round(walkLensFov)}°`;
  } else {
    orbitControls.enabled = true;
    targetCameraFov = 55;
    document.getElementById("fov-badge").textContent = "Orbit";
    camera.getWorldDirection(reusableDir);
    orbitControls.target.copy(camera.position).addScaledVector(reusableDir, 14);
    orbitControls.target.y = THREE.MathUtils.clamp(orbitControls.target.y, 2, 24);
  }
}

function goToPreset(preset) {
  if (!preset) return;
  document.querySelectorAll(".preset-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.id === preset.id);
  });

  if (preset.mode === "walk") {
    if (activeSlice !== -1) applyCutawaySlice(-1);
    navMode = "walk";
    document.body.classList.add("walk-mode");
    targetCameraFov = walkLensFov;
    orbitControls.enabled = false;
    document.getElementById("btn-mode-walk").classList.add("active");
    document.getElementById("btn-mode-orbit").classList.remove("active");
    walkState.floorIndex = preset.floor >= 0 ? preset.floor : 1;
    walkState.baseY = floorBaseElevation(walkState.floorIndex);
    setBlueprintTab(walkState.floorIndex);
    document.getElementById("fov-badge").textContent = `${FLOOR_BLUEPRINTS[walkState.floorIndex].shortLabel} · ${Math.round(walkLensFov)}°`;
  } else {
    navMode = "orbit";
    document.body.classList.remove("walk-mode");
    targetCameraFov = 55;
    orbitControls.enabled = true;
    document.getElementById("btn-mode-walk").classList.remove("active");
    document.getElementById("btn-mode-orbit").classList.add("active");
    document.getElementById("fov-badge").textContent = "Orbit";
  }

  const startPos = camera.position.clone();
  const endPos = new THREE.Vector3(...preset.pos);
  const startQuat = camera.quaternion.clone();

  const tempCam = camera.clone();
  tempCam.position.copy(endPos);
  tempCam.lookAt(...preset.target);
  const endQuat = tempCam.quaternion.clone();

  setAnglesFromLookTarget(preset.pos, preset.target);

  flyTween = {
    t: 0,
    duration: 0.72,
    startPos,
    endPos,
    startQuat,
    endQuat,
    target: new THREE.Vector3(...preset.target),
    endMode: preset.mode,
  };
}

// Pointer Drag-to-Look & Pinch-to-Zoom in Walk Mode
const activeCanvasPointers = new Map();
let pinchStartDist = 0;
let pinchStartFov = 84;

renderer.domElement.addEventListener("pointerdown", (e) => {
  if (navMode !== "walk") return;
  activeCanvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try {
    renderer.domElement.setPointerCapture(e.pointerId);
  } catch (_) {}

  if (activeCanvasPointers.size === 1) {
    walkState.isDraggingLook = true;
    walkState.lookPtrId = e.pointerId;
    walkState.lastPtrX = e.clientX;
    walkState.lastPtrY = e.clientY;
  } else if (activeCanvasPointers.size === 2) {
    const pts = [...activeCanvasPointers.values()];
    pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    pinchStartFov = targetCameraFov;
  }
});

renderer.domElement.addEventListener("pointermove", (e) => {
  if (navMode !== "walk" || !activeCanvasPointers.has(e.pointerId)) return;
  activeCanvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activeCanvasPointers.size === 2) {
    const pts = [...activeCanvasPointers.values()];
    const dist = Math.max(12, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
    if (pinchStartDist > 12) {
      const nextFov = THREE.MathUtils.clamp(Math.round(pinchStartFov * (pinchStartDist / dist)), 55, 98);
      targetCameraFov = nextFov;
      walkLensFov = nextFov;
    }
    return;
  }

  if (walkState.isDraggingLook && e.pointerId === walkState.lookPtrId) {
    const dx = e.clientX - walkState.lastPtrX;
    const dy = e.clientY - walkState.lastPtrY;
    walkState.lastPtrX = e.clientX;
    walkState.lastPtrY = e.clientY;
    const sens = e.pointerType === "touch" ? 0.0058 : 0.0044;
    walkState.targetYaw -= dx * sens;
    walkState.targetPitch = THREE.MathUtils.clamp(walkState.targetPitch - dy * sens, -1.32, 1.32);
  }
});

function handleCanvasPointerEnd(e) {
  activeCanvasPointers.delete(e.pointerId);
  try {
    renderer.domElement.releasePointerCapture(e.pointerId);
  } catch (_) {}
  if (activeCanvasPointers.size === 1) {
    const [[remId, remPt]] = [...activeCanvasPointers.entries()];
    walkState.isDraggingLook = true;
    walkState.lookPtrId = remId;
    walkState.lastPtrX = remPt.x;
    walkState.lastPtrY = remPt.y;
  } else if (activeCanvasPointers.size === 0) {
    walkState.isDraggingLook = false;
    walkState.lookPtrId = null;
  }
}
renderer.domElement.addEventListener("pointerup", handleCanvasPointerEnd);
renderer.domElement.addEventListener("pointercancel", handleCanvasPointerEnd);

// Touch Walk Joystick
const joyEl = document.getElementById("mobile-joystick");
const joyKnob = document.getElementById("joystick-knob");
let joyPtrId = null;
let joyCenter = { x: 0, y: 0 };

if (joyEl && joyKnob) {
  const maxR = 24;
  const updateJoy = (clientX, clientY) => {
    let dx = clientX - joyCenter.x;
    let dy = clientY - joyCenter.y;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    walkState.joyX = dx / maxR;
    walkState.joyY = -(dy / maxR);
  };
  const resetJoy = (e) => {
    if (joyPtrId !== null && e.pointerId !== joyPtrId) return;
    joyPtrId = null;
    joyKnob.style.transform = "translate(0px, 0px)";
    walkState.joyX = 0;
    walkState.joyY = 0;
  };

  joyEl.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (navMode !== "walk") setNavMode("walk", true);
    const rect = joyEl.querySelector(".joystick-ring").getBoundingClientRect();
    joyCenter = { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.5 };
    joyPtrId = e.pointerId;
    try {
      joyEl.setPointerCapture(e.pointerId);
    } catch (_) {}
    updateJoy(e.clientX, e.clientY);
  });
  joyEl.addEventListener("pointermove", (e) => {
    if (e.pointerId !== joyPtrId) return;
    e.preventDefault();
    updateJoy(e.clientX, e.clientY);
  });
  joyEl.addEventListener("pointerup", resetJoy);
  joyEl.addEventListener("pointercancel", resetJoy);
}

// Keyboard Controls
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyW" || e.code === "ArrowUp") walkState.keys.fwd = true;
  if (e.code === "KeyS" || e.code === "ArrowDown") walkState.keys.back = true;
  if (e.code === "KeyA") walkState.keys.left = true;
  if (e.code === "KeyD") walkState.keys.right = true;
  if (e.code === "ArrowLeft") walkState.keys.turnL = true;
  if (e.code === "ArrowRight") walkState.keys.turnR = true;
  if (e.code === "KeyE") stepFloor(1);
  if (e.code === "KeyQ") stepFloor(0);
  if (e.code === "KeyV") {
    const cycle = walkLensFov === 60 ? 84 : walkLensFov === 84 ? 98 : 60;
    setWalkLensFov(cycle);
  }
  if (navMode === "orbit" && ["KeyW", "KeyS", "KeyA", "KeyD"].includes(e.code)) {
    setNavMode("walk", true);
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "KeyW" || e.code === "ArrowUp") walkState.keys.fwd = false;
  if (e.code === "KeyS" || e.code === "ArrowDown") walkState.keys.back = false;
  if (e.code === "KeyA") walkState.keys.left = false;
  if (e.code === "KeyD") walkState.keys.right = false;
  if (e.code === "ArrowLeft") walkState.keys.turnL = false;
  if (e.code === "ArrowRight") walkState.keys.turnR = false;
});

function stepFloor(targetIdx) {
  if (navMode !== "walk") setNavMode("walk", true);
  const next = THREE.MathUtils.clamp(targetIdx, 0, 1);
  walkState.floorIndex = next;
  walkState.baseY = floorBaseElevation(next);
  camera.position.y = walkState.baseY + EYE_HEIGHT;
  setBlueprintTab(next);
}

function computeWalkElevation(x, z) {
  if (x >= -15.2 && x <= -12.45 && z >= 4.2 && z <= 17.5) {
    const t = THREE.MathUtils.clamp((z - 4.5) / 13.0, 0, 1);
    if (t < 0.08 && walkState.floorIndex === 1) {
      walkState.floorIndex = 0;
      walkState.baseY = LEVELS.groundY;
      setBlueprintTab(0);
    }
    return LEVELS.yardY + t * (9.75 - LEVELS.yardY);
  }
  if (x >= -15.2 && x <= -12.45 && z > 17.5 && z <= 20.2) {
    return 9.75;
  }
  if (x > -12.45 && x <= -9.05 && z >= 17.5 && z <= 20.2) {
    const t = THREE.MathUtils.clamp((x - -12.5) / 3.4, 0, 1);
    if (t > 0.88 && walkState.floorIndex === 0) {
      walkState.floorIndex = 1;
      walkState.baseY = LEVELS.firstY;
      setBlueprintTab(1);
    }
    return 9.75 + t * (LEVELS.firstY - 9.75);
  }
  if (walkState.floorIndex === 1 && z >= 17.0 && z <= 21.6 && x >= -9.1 && x <= 12.6) {
    return LEVELS.firstY;
  }
  if (walkState.floorIndex === 0 && (x < -12.5 || x > 12.5 || z < -17.5 || z > 17.5)) {
    return LEVELS.yardY;
  }
  return floorBaseElevation(walkState.floorIndex);
}

// 6. UI CONTROLS & OFFSCREEN-CACHED 2D ARCHITECTURAL CAD PLAN RENDERER
const leftPanel = document.getElementById("left-panel");
const rightPanel = document.getElementById("right-panel");
const btnToggleLeft = document.getElementById("toggle-left");
const btnToggleRight = document.getElementById("toggle-right");

function isCompactScreen() {
  return window.innerWidth <= 960;
}

function syncDrawerBodyState() {
  const anyDrawerOpen =
    !leftPanel.classList.contains("collapsed") || !rightPanel.classList.contains("collapsed");
  document.body.classList.toggle("drawer-open", isCompactScreen() && anyDrawerOpen);
}

const presetContainer = document.getElementById("preset-list");
const groups = ["Exterior", "Ground Floor", "First Floor"];
for (const grp of groups) {
  const items = CAMERA_PRESETS.filter((p) => p.group === grp);
  if (!items.length) continue;
  const lbl = document.createElement("div");
  lbl.className = "group-label";
  lbl.textContent = grp;
  presetContainer.appendChild(lbl);

  for (const p of items) {
    const btn = document.createElement("button");
    btn.className = "preset-btn";
    btn.dataset.id = p.id;
    btn.textContent = p.label;
    btn.addEventListener("click", () => {
      goToPreset(p);
      if (isCompactScreen()) {
        leftPanel.classList.add("collapsed");
        btnToggleLeft.classList.remove("active");
        syncDrawerBodyState();
      }
    });
    presetContainer.appendChild(btn);
  }
}

document.getElementById("btn-mode-walk").addEventListener("click", () => setNavMode("walk", true));
document.getElementById("btn-mode-orbit").addEventListener("click", () => setNavMode("orbit", true));

document.querySelectorAll("#lens-group .seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => setWalkLensFov(Number(btn.dataset.fov)));
});

document.querySelectorAll("#cutaway-group .seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const sl = Number(btn.dataset.slice);
    applyCutawaySlice(sl);
    if (sl !== -1) {
      setNavMode("orbit", false);
      const fy = floorBaseElevation(Math.max(0, sl));
      const endPos = new THREE.Vector3(0.0, fy + 38.0, 32.0);
      const endTarget = new THREE.Vector3(0.0, fy + 2.0, 1.0);
      const tempCam = camera.clone();
      tempCam.position.copy(endPos);
      tempCam.lookAt(endTarget);
      flyTween = {
        t: 0,
        duration: 0.55,
        startPos: camera.position.clone(),
        endPos,
        startQuat: camera.quaternion.clone(),
        endQuat: tempCam.quaternion.clone(),
        target: endTarget,
        endMode: "orbit",
      };
    }
  });
});

function syncPanelOffsets() {
  const tb = document.querySelector(".top-bar");
  if (!tb) return;
  const topPx = tb.getBoundingClientRect().bottom + 10;
  leftPanel.style.top = `${topPx}px`;
  rightPanel.style.top = `${topPx}px`;
  syncDrawerBodyState();
}
window.addEventListener("resize", syncPanelOffsets);
setTimeout(syncPanelOffsets, 0);

const sunSlider = document.getElementById("sun-slider");
sunSlider.addEventListener("input", () => updateSunAndLighting(Number(sunSlider.value), false));
sunSlider.addEventListener("change", () => updateSunAndLighting(Number(sunSlider.value), true));

const btnLights = document.getElementById("btn-lights");
btnLights.addEventListener("click", () => {
  lampsEnabled = !lampsEnabled;
  btnLights.classList.toggle("active", lampsEnabled);
  updateSunAndLighting(currentHour, false);
});

document.querySelectorAll("[data-move]").forEach((btn) => {
  const key = btn.dataset.move;
  const start = (e) => {
    e.preventDefault();
    if (navMode !== "walk") setNavMode("walk", true);
    walkState.keys[key] = true;
  };
  const stop = () => {
    walkState.keys[key] = false;
  };
  btn.addEventListener("pointerdown", start);
  btn.addEventListener("pointerup", stop);
  btn.addEventListener("pointerleave", stop);
});

document.getElementById("btn-floor-down").addEventListener("click", () => stepFloor(0));
document.getElementById("btn-floor-up").addEventListener("click", () => stepFloor(1));

if (isCompactScreen()) {
  leftPanel.classList.add("collapsed");
  rightPanel.classList.add("collapsed");
  btnToggleLeft.classList.remove("active");
  btnToggleRight.classList.remove("active");
}

let bpStaticDirty = true;

btnToggleLeft.addEventListener("click", () => {
  const willOpen = leftPanel.classList.contains("collapsed");
  leftPanel.classList.toggle("collapsed", !willOpen);
  btnToggleLeft.classList.toggle("active", willOpen);
  if (willOpen && isCompactScreen()) {
    rightPanel.classList.add("collapsed");
    btnToggleRight.classList.remove("active");
  }
  syncDrawerBodyState();
});

btnToggleRight.addEventListener("click", () => {
  const willOpen = rightPanel.classList.contains("collapsed");
  rightPanel.classList.toggle("collapsed", !willOpen);
  btnToggleRight.classList.toggle("active", willOpen);
  if (willOpen) bpStaticDirty = true;
  if (willOpen && isCompactScreen()) {
    leftPanel.classList.add("collapsed");
    btnToggleLeft.classList.remove("active");
  }
  syncDrawerBodyState();
});

// ============================================================================
// OFFSCREEN-CACHED 2D ARCHITECTURAL CAD FLOOR PLAN
// Static walls, windows, doors & room labels render ONCE per tab switch into bpStaticCanvas;
// Per-frame HUD only blits the cached image when visible & camera actually moved!
// ============================================================================
const bpCanvas = document.getElementById("blueprint-canvas");
const bpCtx = bpCanvas.getContext("2d");

const bpStaticCanvas = document.createElement("canvas");
bpStaticCanvas.width = bpCanvas.width;
bpStaticCanvas.height = bpCanvas.height;
const bpStaticCtx = bpStaticCanvas.getContext("2d");

let lastBpCamX = NaN;
let lastBpCamZ = NaN;
let lastBpAngle = NaN;
let lastReadoutRoomId = "";

function setBlueprintTab(idx) {
  const next = THREE.MathUtils.clamp(idx, 0, 1);
  if (activeBlueprintFloor !== next) {
    activeBlueprintFloor = next;
    bpStaticDirty = true;
  } else {
    bpStaticDirty = true;
  }
  document.querySelectorAll(".plan-tab").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.bp) === activeBlueprintFloor);
  });
  const bp = FLOOR_BLUEPRINTS[activeBlueprintFloor];
  document.getElementById("ro-title").textContent = bp.name;
  document.getElementById("ro-area").textContent = bp.shortLabel;
  document.getElementById("ro-dims").textContent = bp.subtitle;
  lastReadoutRoomId = "";
}

document.querySelectorAll(".plan-tab").forEach((b) => {
  b.addEventListener("click", () => setBlueprintTab(Number(b.dataset.bp)));
});

const BP_BOUNDS = { minX: -18.75, maxX: 18.75, minZ: -22.5, maxZ: 28.125 };
function worldToBP(x, z) {
  const px = ((x - BP_BOUNDS.minX) / (BP_BOUNDS.maxX - BP_BOUNDS.minX)) * bpCanvas.width;
  const py = ((z - BP_BOUNDS.minZ) / (BP_BOUNDS.maxZ - BP_BOUNDS.minZ)) * bpCanvas.height;
  return [px, py];
}
function bpToWorld(px, py) {
  const x = BP_BOUNDS.minX + (px / bpCanvas.width) * (BP_BOUNDS.maxX - BP_BOUNDS.minX);
  const z = BP_BOUNDS.minZ + (py / bpCanvas.height) * (BP_BOUNDS.maxZ - BP_BOUNDS.minZ);
  return [x, z];
}

function pointInRoom(r, wx, wz) {
  if (r.isNiche) return false;
  if (r.rects) {
    return r.rects.some(([x1, z1, x2, z2]) => wx >= x1 && wx <= x2 && wz >= z1 && wz <= z2);
  }
  return wx >= r.x1 && wx <= r.x2 && wz >= r.z1 && wz <= r.z2;
}

function drawRoomPolygonOnCtx(ctx, r) {
  const rects = r.rects || [[r.x1, r.z1, r.x2, r.z2]];

  ctx.fillStyle = r.color;
  for (const [rx1, rz1, rx2, rz2] of rects) {
    const [x1, y1] = worldToBP(rx1, rz1);
    const [x2, y2] = worldToBP(rx2, rz2);
    ctx.fillRect(x1 - 0.3, y1 - 0.3, x2 - x1 + 0.6, y2 - y1 + 0.6);
  }

  if (r.isNiche) {
    const [nx1, ny1] = worldToBP(r.x1, r.z1);
    const [nx2, ny2] = worldToBP(r.x2, r.z2);
    ctx.strokeStyle = "#8c939e";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(nx1, ny1);
    ctx.lineTo(nx2, ny2);
    ctx.moveTo(nx2, ny1);
    ctx.lineTo(nx1, ny2);
    ctx.stroke();
  }

  ctx.strokeStyle = r.isExterior ? "#6c737f" : "#252930";
  ctx.lineWidth = r.isExterior ? 1.4 : 2.4;

  const insideAny = (wx, wz) =>
    rects.some(([ax1, az1, ax2, az2]) => wx > ax1 + 0.03 && wx < ax2 - 0.03 && wz > az1 + 0.03 && wz < az2 - 0.03);

  const strokeFilteredEdge = (wx1, wz1, wx2, wz2, nx, nz) => {
    const steps = 28;
    let segStart = null;
    for (let i = 0; i <= steps; i++) {
      const t0 = i / steps;
      const tMid = (i + 0.5) / steps;
      const mx = wx1 + (wx2 - wx1) * tMid + nx * 0.08;
      const mz = wz1 + (wz2 - wz1) * tMid + nz * 0.08;
      const isOuter = i < steps && !insideAny(mx, mz);
      if (isOuter && segStart === null) {
        segStart = t0;
      } else if (!isOuter && segStart !== null) {
        const [px1, py1] = worldToBP(wx1 + (wx2 - wx1) * segStart, wz1 + (wz2 - wz1) * segStart);
        const [px2, py2] = worldToBP(wx1 + (wx2 - wx1) * t0, wz1 + (wz2 - wz1) * t0);
        ctx.beginPath();
        ctx.moveTo(px1, py1);
        ctx.lineTo(px2, py2);
        ctx.stroke();
        segStart = null;
      }
    }
  };

  for (const [rx1, rz1, rx2, rz2] of rects) {
    strokeFilteredEdge(rx1, rz1, rx2, rz1, 0, -1);
    strokeFilteredEdge(rx1, rz2, rx2, rz2, 0, 1);
    strokeFilteredEdge(rx1, rz1, rx1, rz2, -1, 0);
    strokeFilteredEdge(rx2, rz1, rx2, rz2, 1, 0);
  }

  if (r.isNiche || r.id === "gf_stairs") return;

  const [lx, lz] = r.labelPos || [(r.x1 + r.x2) * 0.5, (r.z1 + r.z2) * 0.5];
  const [cx, cy] = worldToBP(lx, lz);
  const [bx1] = worldToBP(r.x1, r.z1);
  const [bx2] = worldToBP(r.x2, r.z2);
  const maxLabelW = Math.max(38, bx2 - bx1 - 6);

  const titleText = (r.shortBpName || r.name).toUpperCase();
  ctx.textAlign = "center";
  ctx.fillStyle = "#1b1f24";
  ctx.font = "700 11px Inter, system-ui, sans-serif";
  ctx.fillText(titleText, cx, cy - 3, maxLabelW);
  ctx.fillStyle = "#525864";
  ctx.font = "500 10px Inter, system-ui, sans-serif";
  ctx.fillText(r.dims, cx, cy + 10.5, maxLabelW);
}

function drawExternalStairTreadsOnCtx(ctx) {
  ctx.strokeStyle = "#6c737f";
  ctx.lineWidth = 1.1;

  for (let z = 4.5; z <= 17.5; z += 1.0) {
    const [x1, y1] = worldToBP(-15.0, z);
    const [x2, y2] = worldToBP(-12.5, z);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  for (let x = -12.5; x <= -9.1; x += 0.85) {
    const [x1, y1] = worldToBP(x, 17.5);
    const [x2, y2] = worldToBP(x, 20.0);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const [ax1, ay1] = worldToBP(-13.75, 6.2);
  const [ax2, ay2] = worldToBP(-13.75, 18.75);
  const [ax3, ay3] = worldToBP(-9.4, 18.75);
  ctx.strokeStyle = "#3b4250";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(ax1, ay1);
  ctx.lineTo(ax2, ay2);
  ctx.lineTo(ax3, ay3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ax3 - 5, ay3 - 3.5);
  ctx.lineTo(ax3, ay3);
  ctx.lineTo(ax3 - 5, ay3 + 3.5);
  ctx.stroke();
}

function rebuildStaticBlueprintLayer() {
  const ctx = bpStaticCtx;
  const W = bpStaticCanvas.width;
  const H = bpStaticCanvas.height;
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = "#f6f5f1";
  ctx.fillRect(0, 0, W, H);

  const [sNWx, sNWy] = worldToBP(-15.0, -20.0);
  const [sSEx, sSEy] = worldToBP(15.0, 21.5);
  ctx.fillStyle = "#e9eaee";
  ctx.fillRect(0, sSEy, W, H - sSEy);

  ctx.fillStyle = "#525864";
  ctx.font = "600 12px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("30'-0\" WIDE ROAD (SOUTH)", W * 0.5, sSEy + (H - sSEy) * 0.56);

  ctx.fillStyle = "#6c737f";
  ctx.font = "600 10.5px Inter, system-ui, sans-serif";
  ctx.fillText("SITE BOUNDARY: 30'-0\" × 40'-0\"  (2'-6\" SETBACK)", W * 0.5, sNWy - 9);

  ctx.strokeStyle = "#7a828f";
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(sNWx, sNWy, sSEx - sNWx, sSEy - sNWy);
  ctx.setLineDash([]);

  const [bNWx, bNWy] = worldToBP(-12.5, -17.5);
  const [bSEx, bSEy] = worldToBP(12.5, 17.5);
  ctx.fillStyle = "#323740";
  ctx.fillRect(bNWx, bNWy, bSEx - bNWx, bSEy - bNWy);

  const bp = FLOOR_BLUEPRINTS[activeBlueprintFloor];
  for (const r of bp.rooms) {
    drawRoomPolygonOnCtx(ctx, r);
  }

  drawExternalStairTreadsOnCtx(ctx);

  if (bp.windows) {
    for (const w of bp.windows) {
      const [wx1, wy1] = worldToBP(w.x1, w.z1);
      const [wx2, wy2] = worldToBP(w.x2, w.z2);
      const isHoriz = Math.abs(wy2 - wy1) < 1;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#252930";
      ctx.lineWidth = 1.2;
      if (isHoriz) {
        ctx.fillRect(Math.min(wx1, wx2), wy1 - 3.2, Math.abs(wx2 - wx1), 6.4);
        ctx.strokeRect(Math.min(wx1, wx2), wy1 - 3.2, Math.abs(wx2 - wx1), 6.4);
        ctx.beginPath();
        ctx.moveTo(wx1, wy1);
        ctx.lineTo(wx2, wy2);
        ctx.stroke();
      } else {
        ctx.fillRect(wx1 - 3.2, Math.min(wy1, wy2), 6.4, Math.abs(wy2 - wy1));
        ctx.strokeRect(wx1 - 3.2, Math.min(wy1, wy2), 6.4, Math.abs(wy2 - wy1));
        ctx.beginPath();
        ctx.moveTo(wx1, wy1);
        ctx.lineTo(wx2, wy2);
        ctx.stroke();
      }
    }
  }

  if (bp.doors) {
    for (const d of bp.doors) {
      const [hx, hy] = worldToBP(d.hx, d.hz);
      const [lx, ly] = worldToBP(d.lx, d.lz);
      const rad = Math.hypot(lx - hx, ly - hy);
      const openAng = Math.atan2(ly - hy, lx - hx);
      const closedAng = d.closedAng !== undefined ? d.closedAng : 0;

      const gx = hx + Math.cos(closedAng) * rad;
      const gy = hy + Math.sin(closedAng) * rad;
      ctx.strokeStyle = "#f4f1ea";
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(gx, gy);
      ctx.stroke();

      ctx.save();
      ctx.strokeStyle = "#5b6270";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      let diff = closedAng - openAng;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ctx.arc(hx, hy, rad, openAng, openAng + Math.sign(diff || 1) * Math.min(Math.abs(diff), Math.PI * 0.5), diff < 0);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = "#181b20";
      ctx.lineWidth = d.isMain ? 2.6 : 2.0;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      ctx.restore();
    }
  }
}

bpCanvas.addEventListener("click", (e) => {
  const rect = bpCanvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * bpCanvas.width;
  const py = ((e.clientY - rect.top) / rect.height) * bpCanvas.height;
  const [wx, wz] = bpToWorld(px, py);

  if (wx >= -15.5 && wx <= 15.5 && wz >= -20.0 && wz <= 22.0) {
    const bp = FLOOR_BLUEPRINTS[activeBlueprintFloor];
    const hitRoom = bp.rooms.find((r) => pointInRoom(r, wx, wz));
    if (hitRoom) {
      document.getElementById("ro-title").textContent = hitRoom.name;
      document.getElementById("ro-area").textContent = hitRoom.area;
      document.getElementById("ro-dims").textContent = `${bp.shortLabel} · Clear Size: ${hitRoom.dims}`;
      lastReadoutRoomId = hitRoom.id;
    }
    if (activeSlice !== -1) applyCutawaySlice(-1);
    walkState.floorIndex = activeBlueprintFloor;
    walkState.baseY = floorBaseElevation(activeBlueprintFloor);
    setNavMode("walk", false);
    camera.position.set(
      THREE.MathUtils.clamp(wx, -14.2, 11.5),
      walkState.baseY + EYE_HEIGHT,
      THREE.MathUtils.clamp(wz, -16.2, 20.4)
    );
    bpStaticDirty = true;
    if (isCompactScreen()) {
      rightPanel.classList.add("collapsed");
      btnToggleRight.classList.remove("active");
      syncDrawerBodyState();
    }
  }
});

function drawBlueprintHUD() {
  // Zero CPU work when 2D Plan drawer is collapsed!
  if (rightPanel.classList.contains("collapsed")) return;

  camera.getWorldDirection(reusableDir);
  const lookAngle = Math.atan2(reusableDir.z, reusableDir.x);
  const cx = camera.position.x;
  const cz = camera.position.z;

  const camMoved =
    bpStaticDirty ||
    Math.abs(cx - lastBpCamX) > 0.015 ||
    Math.abs(cz - lastBpCamZ) > 0.015 ||
    Math.abs(lookAngle - lastBpAngle) > 0.004;

  if (!camMoved) return;

  if (bpStaticDirty) {
    rebuildStaticBlueprintLayer();
    bpStaticDirty = false;
  }

  lastBpCamX = cx;
  lastBpCamZ = cz;
  lastBpAngle = lookAngle;

  // Update active room readout when walking across room thresholds
  if (navMode === "walk" && walkState.floorIndex === activeBlueprintFloor) {
    const bp = FLOOR_BLUEPRINTS[activeBlueprintFloor];
    const curRoom = bp.rooms.find((r) => pointInRoom(r, cx, cz));
    if (curRoom && curRoom.id !== lastReadoutRoomId) {
      lastReadoutRoomId = curRoom.id;
      document.getElementById("ro-title").textContent = curRoom.name;
      document.getElementById("ro-area").textContent = curRoom.area;
      document.getElementById("ro-dims").textContent = `${bp.shortLabel} · Clear Size: ${curRoom.dims}`;
    }
  }

  // Fast single drawImage blit + lightweight camera viewing cone!
  bpCtx.clearRect(0, 0, bpCanvas.width, bpCanvas.height);
  bpCtx.drawImage(bpStaticCanvas, 0, 0);

  const [camX, camY] = worldToBP(cx, cz);
  bpCtx.save();
  bpCtx.translate(camX, camY);
  bpCtx.fillStyle = "rgba(16, 185, 129, 0.24)";
  bpCtx.beginPath();
  bpCtx.moveTo(0, 0);
  bpCtx.arc(0, 0, 28, lookAngle - 0.5, lookAngle + 0.5);
  bpCtx.closePath();
  bpCtx.fill();

  bpCtx.fillStyle = "#10b981";
  bpCtx.strokeStyle = "#ffffff";
  bpCtx.lineWidth = 2.2;
  bpCtx.beginPath();
  bpCtx.arc(0, 0, 5.5, 0, Math.PI * 2);
  bpCtx.fill();
  bpCtx.stroke();
  bpCtx.restore();
}

// 7. INITIALIZE, PRECOMPILE SHADERS & RUN ANIMATION LOOP
updateSunAndLighting(15.5, true);
setBlueprintTab(1);

const initialPreset = CAMERA_PRESETS[0];
camera.position.set(...initialPreset.pos);
orbitControls.target.set(...initialPreset.target);
orbitControls.update();
document.querySelector('.preset-btn[data-id="ext_front"]')?.classList.add("active");

const timer = new THREE.Timer();
timer.connect(document);
const eulerYXZ = new THREE.Euler(0, 0, 0, "YXZ");

// Automatic low-FPS guard for integrated/low-power laptop or tablet GPUs
let perfWarmupFrames = 0;
let perfAccumDt = 0;
let perfSampleCount = 0;

function animate() {
  timer.update();
  const rawDt = timer.getDelta();
  const dt = Math.min(0.05, rawDt);
  const elapsed = timer.getElapsed();

  // Monitor sustained frame interval after initial 40-frame shader warmup
  if (!useLightweightRender && rawDt < 0.25) {
    if (perfWarmupFrames < 40) {
      perfWarmupFrames++;
    } else {
      perfAccumDt += rawDt;
      perfSampleCount++;
      if (perfSampleCount >= 50) {
        const avgFrameMs = (perfAccumDt / perfSampleCount) * 1000;
        if (avgFrameMs > 34) {
          useLightweightRender = true;
          renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
          renderer.shadowMap.autoUpdate = false;
          renderer.shadowMap.needsUpdate = true;
        }
        perfAccumDt = 0;
        perfSampleCount = 0;
      }
    }
  }

  if (Math.abs(camera.fov - targetCameraFov) > 0.05) {
    camera.fov = THREE.MathUtils.damp(camera.fov, targetCameraFov, 12, dt);
    camera.updateProjectionMatrix();
  }

  if (flyTween) {
    flyTween.t += dt / flyTween.duration;
    const k = THREE.MathUtils.smoothstep(Math.min(1, flyTween.t), 0, 1);
    camera.position.lerpVectors(flyTween.startPos, flyTween.endPos, k);
    camera.quaternion.slerpQuaternions(flyTween.startQuat, flyTween.endQuat, k);
    if (flyTween.t >= 1) {
      if (flyTween.endMode === "orbit") {
        orbitControls.target.copy(flyTween.target);
      }
      flyTween = null;
    }
  } else if (navMode === "walk") {
    const turnSpeed = 1.65;
    if (walkState.keys.turnL) walkState.targetYaw += turnSpeed * dt;
    if (walkState.keys.turnR) walkState.targetYaw -= turnSpeed * dt;

    walkState.yaw = THREE.MathUtils.damp(walkState.yaw, walkState.targetYaw, 14, dt);
    walkState.pitch = THREE.MathUtils.damp(walkState.pitch, walkState.targetPitch, 14, dt);

    eulerYXZ.set(walkState.pitch, walkState.yaw, 0);
    camera.quaternion.setFromEuler(eulerYXZ);

    const moveFwd = THREE.MathUtils.clamp(
      Number(walkState.keys.fwd) - Number(walkState.keys.back) + walkState.joyY,
      -1,
      1
    );
    const moveStrafe = THREE.MathUtils.clamp(
      Number(walkState.keys.right) - Number(walkState.keys.left) + walkState.joyX,
      -1,
      1
    );
    if (moveFwd !== 0 || moveStrafe !== 0) {
      const speed = 11.2 * dt;
      const fwdX = -Math.sin(walkState.yaw);
      const fwdZ = -Math.cos(walkState.yaw);
      const rightX = Math.cos(walkState.yaw);
      const rightZ = -Math.sin(walkState.yaw);

      camera.position.x += (fwdX * moveFwd + rightX * moveStrafe) * speed;
      camera.position.z += (fwdZ * moveFwd + rightZ * moveStrafe) * speed;

      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -18, 18);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, -21, 36);
    }

    const targetFloorY = computeWalkElevation(camera.position.x, camera.position.z) + EYE_HEIGHT;
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetFloorY, 10, dt);
    document.getElementById("fov-badge").textContent = `${FLOOR_BLUEPRINTS[walkState.floorIndex].shortLabel} · ${Math.round(camera.fov)}°`;
  } else {
    orbitControls.update(dt);
  }

  if (sky.material.uniforms["time"]) {
    sky.material.uniforms["time"].value = elapsed * 0.015;
  }
  windFoliage.update(elapsed);

  if (useLightweightRender) {
    drawBlueprintHUD();
    renderer.render(scene, camera);
  } else {
    softParticles.update(elapsed, renderer, camera, liveIsNight);
    volumetricBeams.update(elapsed, renderer, camera, liveSunDir, liveIsNight, liveIsGolden);
    godRaysPass.updateSun(camera, liveSunDir, liveIsNight, liveIsGolden);
    renderSharedGBuffer();
    drawBlueprintHUD();
    composer.render();
  }
}

// Precompile shaders asynchronously via KHR_parallel_shader_compile where supported before starting loop
if (typeof renderer.compileAsync === "function") {
  renderer.compileAsync(scene, camera).catch(() => {}).finally(() => {
    renderer.setAnimationLoop(animate);
  });
} else {
  renderer.compile(scene, camera);
  renderer.setAnimationLoop(animate);
}

const resizeDrawVec = new THREE.Vector2();
window.addEventListener("resize", () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, useLightweightRender ? 1.35 : 2));
  renderer.setSize(w, h);
  if (!useLightweightRender && gBufferTarget && composer) {
    renderer.getDrawingBufferSize(resizeDrawVec);
    gBufferTarget.setSize(resizeDrawVec.x, resizeDrawVec.y);
    composer.setSize(w, h);
  }
  syncPanelOffsets();
});
