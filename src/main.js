import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Sky } from "three/addons/objects/Sky.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

import { LEVELS, ELEVATION_VARIANTS, FLOOR_BLUEPRINTS, FIRST_FLOOR_VARIANTS, CAMERA_PRESETS } from "./planData.js";
import { createMaterialLibrary } from "./materials.js";
import { buildEntireHome } from "./architecture.js";
import { buildCompleteMEPSystem } from "./mep.js";
import {
  install16TapSoftShadows,
  buildSoftContactShadows,
  buildInstancedWindFoliage,
  buildFlowmapWaterPond,
  buildSoftParticles,
  buildVolumetricGodRays,
  createScreenSpaceGodRaysPass,
} from "./realismFX.js";

// Install 16-tap Interleaved-Gradient-Noise Rotated Vogel-Disk Soft Shadow Kernel before compiling materials!
install16TapSoftShadows();

const container = document.getElementById("canvas-container");

const isMobileDevice =
  window.matchMedia("(max-width: 900px)").matches ||
  ("ontouchstart" in window && window.innerWidth < 1024);

// 1. RENDERER, SHARED G-BUFFER PREPASS & HDR POST-PROCESSING PIPELINE (Three.js r187)
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileDevice ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 0.68;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xd9cfc1, 0.0026);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 450);

// Shared Single-Sample Depth + View-Space Normal G-Buffer Pre-Pass:
// Feeds GTAOPass Ambient Occlusion, Depth-Softened Particles, AND Volumetric God Rays with zero duplicate scene passes!
const initDrawSize = new THREE.Vector2();
renderer.getDrawingBufferSize(initDrawSize);
const sharedDepthTexture = new THREE.DepthTexture(initDrawSize.x, initDrawSize.y);
sharedDepthTexture.format = THREE.DepthStencilFormat;
sharedDepthTexture.type = THREE.UnsignedInt248Type;

const gBufferTarget = new THREE.WebGLRenderTarget(initDrawSize.x, initDrawSize.y, {
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  type: THREE.HalfFloatType,
  depthTexture: sharedDepthTexture,
});
const prepassNormalMat = new THREE.MeshNormalMaterial({ blending: THREE.NoBlending });
const hiddenForPrepass = [];
const savedClearColor = new THREE.Color();

function renderSharedGBuffer() {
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

const msaaTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  type: THREE.HalfFloatType,
  samples: 4,
});
const composer = new EffectComposer(renderer, msaaTarget);
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));

// Ground-Truth Ambient Occlusion (GTAO) + Poisson Denoise using shared G-Buffer
const gtaoPass = new GTAOPass(scene, camera, initDrawSize.x, initDrawSize.y, {
  depthTexture: sharedDepthTexture,
  normalTexture: gBufferTarget.texture,
});
gtaoPass.blendIntensity = 0.78;
gtaoPass.updateGtaoMaterial({
  radius: 1.45,
  scale: 1.05,
  thickness: 1.0,
  samples: 16,
});
gtaoPass.updatePdMaterial({
  lumaPhi: 10,
  depthPhi: 2,
  normalPhi: 3,
  radius: 6,
  rings: 2,
  samples: 16,
});
composer.addPass(gtaoPass);

// 44-Tap Screen-Space Radial Volumetric God Rays Pass
const godRaysPass = createScreenSpaceGodRaysPass(sharedDepthTexture);
composer.addPass(godRaysPass);

// Selective HDR Emissive + Bloom (pre-exposure threshold calibrated so only HDR LEDs, Diyas & Lamps glow!)
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.24,
  0.42,
  3.8
);
composer.addPass(bloomPass);

// Linear-Space SMAA Anti-Aliasing + Final AgX Tone-Mapped OutputPass
composer.addPass(new SMAAPass());
composer.addPass(new OutputPass());

// 2. PHYSICAL SUNLIGHT, SKY, SOFT PENUMBRA SHADOWS & MULTI-BOUNCE ARCHITECTURAL IBL
const sky = new Sky();
sky.scale.setScalar(380);
sky.userData.noAO = true;
// Clamp extreme solar-disk HDR values in Sky shader so window views never bleed bloom onto interior white walls!
sky.material.fragmentShader = sky.material.fragmentShader.replace(
  "gl_FragColor = vec4( texColor, 1.0 );",
  "gl_FragColor = vec4( clamp( texColor, vec3( 0.0 ), vec3( 3.4 ) ), 1.0 );"
);
sky.material.needsUpdate = true;
if (sky.material.uniforms["cloudCoverage"]) {
  sky.material.uniforms["cloudCoverage"].value = 0.28;
  sky.material.uniforms["cloudDensity"].value = 0.38;
  sky.material.uniforms["cloudElevation"].value = 0.45;
}
scene.add(sky);

const hemiLight = new THREE.HemisphereLight(0xddeeff, 0x8d6e53, 0.52);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1dc, 3.1);
sunLight.castShadow = true;
const shadowRes = isMobileDevice ? 2048 : 4096;
sunLight.shadow.mapSize.set(shadowRes, shadowRes);
sunLight.shadow.camera.left = -42;
sunLight.shadow.camera.right = 42;
sunLight.shadow.camera.top = 44;
sunLight.shadow.camera.bottom = -38;
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 185;
sunLight.shadow.radius = 3.8; // 16-tap Vogel-disk soft penumbra filter radius!
sunLight.shadow.intensity = 0.88;
sunLight.shadow.normalBias = 0.028;
sunLight.shadow.bias = -0.0002;
sunLight.target.position.set(0, 11, 0);
scene.add(sunLight, sunLight.target);

const pmremGenerator = new THREE.PMREMGenerator(renderer);
let currentEnvRT = null;

// 3. BUILD MATERIALS, G+1 BIOPHILIC VAASTU HOME, MEP & ALL REALISM FX SYSTEMS
const mats = createMaterialLibrary(renderer);
const home = buildEntireHome(scene, mats);
const mep = buildCompleteMEPSystem(scene, home, mats);
buildSoftContactShadows(scene, home);
const windFoliage = buildInstancedWindFoliage(scene, home);
const flowWater = buildFlowmapWaterPond(scene, renderer, mats);
const softParticles = buildSoftParticles(scene, home, sharedDepthTexture);
const volumetricBeams = buildVolumetricGodRays(scene, home, sharedDepthTexture);

// Live solar state shared with Flowmap Water & Volumetric God Rays
const liveSunDir = new THREE.Vector3(-0.6, 0.5, 0.4).normalize();
let liveIsNight = false;
let liveIsGolden = true;

// 4. SUN PATH & INTERIOR LIGHTING CONTROLLER
let lampsEnabled = true;
let currentHour = 16.25; // Golden afternoon Paschima sun streaming through West Jali!

function formatHour(h) {
  const hr24 = Math.floor(h);
  const mins = Math.round((h - hr24) * 60);
  const suffix = hr24 >= 12 ? "PM" : "AM";
  const hr12 = hr24 % 12 === 0 ? 12 : hr24 % 12;
  return `${hr12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

function updateSunAndLighting(hour) {
  currentHour = hour;
  document.getElementById("time-label").textContent = formatHour(hour);

  // Indian Tropical Sun Arc:
  // 6:30 AM -> East (+X), 12:30 PM -> High South (+Z), 6:30 PM -> West (-X), >18.75 -> Twilight/Night
  const dayProgress = (hour - 6.25) / 12.5; // 0 at 6:15 AM, 1 at 6:45 PM
  const clamped = THREE.MathUtils.clamp(dayProgress, -0.12, 1.15);
  const elevAngle = Math.sin(THREE.MathUtils.clamp(dayProgress, 0, 1) * Math.PI) * 1.18 - (dayProgress > 1 ? (dayProgress - 1) * 1.4 : dayProgress < 0 ? -dayProgress * 1.4 : 0);

  // Azimuth: East (+X) through South (+Z) to West (-X)
  const azim = (1.0 - clamped) * Math.PI; // pi -> +X? cos(0)=+1 (East), cos(pi)=-1 (West)
  const eastWestX = Math.cos(clamped * Math.PI); // +1 East at morning, -1 West at sunset!
  const southTiltZ = 0.42 + Math.sin(THREE.MathUtils.clamp(dayProgress, 0, 1) * Math.PI) * 0.35;
  const sunY = Math.max(0.06, Math.sin(Math.max(0.04, elevAngle)));
  const horizScale = Math.cos(Math.max(0.04, elevAngle));

  const sunDir = new THREE.Vector3(
    eastWestX * horizScale,
    elevAngle > 0.03 ? sunY : 0.18,
    southTiltZ * horizScale
  ).normalize();

  sunLight.position.copy(sunDir).multiplyScalar(95).add(new THREE.Vector3(0, 11, 0));

  const isNight = hour >= 18.6 || hour <= 6.3;
  const isGolden = !isNight && (hour >= 16.0 || hour <= 8.2);
  liveSunDir.copy(sunDir);
  liveIsNight = isNight;
  liveIsGolden = isGolden;

  // Sky shader uniforms
  const skyUniforms = sky.material.uniforms;
  skyUniforms["turbidity"].value = isGolden ? 7.5 : 3.5;
  skyUniforms["rayleigh"].value = isNight ? 0.25 : isGolden ? 2.8 : 1.3;
  skyUniforms["mieCoefficient"].value = 0.005;
  skyUniforms["mieDirectionalG"].value = 0.82;
  const skySunVec = sunDir.clone();
  if (isNight) skySunVec.y = -0.14;
  skyUniforms["sunPosition"].value.copy(skySunVec);

  if (isNight) {
    sunLight.color.setHex(0x6e8bb8);
    sunLight.intensity = 0.45;
    hemiLight.color.setHex(0x3a4d6b);
    hemiLight.groundColor.setHex(0x231c17);
    hemiLight.intensity = 0.35;
    scene.fog.color.setHex(0x131922);
    renderer.toneMappingExposure = 0.94;
    bloomPass.enabled = true;
    bloomPass.threshold = 3.2;
    bloomPass.strength = 0.34;
    bloomPass.radius = 0.42;
  } else if (isGolden) {
    sunLight.color.setHex(0xffcb8c);
    sunLight.intensity = 2.65;
    hemiLight.color.setHex(0xffe4c4);
    hemiLight.groundColor.setHex(0x7a5940);
    hemiLight.intensity = 0.46;
    scene.fog.color.setHex(0xcbb39c);
    renderer.toneMappingExposure = 0.66;
    // Active daytime HDR selective bloom: diffuse walls & clamped sky stay below 5.6 while HDR LEDs/diyas (7.8+) glow!
    bloomPass.enabled = true;
    bloomPass.threshold = 5.6;
    bloomPass.strength = 0.22;
    bloomPass.radius = 0.34;
  } else {
    sunLight.color.setHex(0xfff7ea);
    sunLight.intensity = 2.85;
    hemiLight.color.setHex(0xd6ebff);
    hemiLight.groundColor.setHex(0x7c644d);
    hemiLight.intensity = 0.5;
    scene.fog.color.setHex(0xc8d5e0);
    renderer.toneMappingExposure = 0.61;
    bloomPass.enabled = true;
    bloomPass.threshold = 5.8;
    bloomPass.strength = 0.18;
    bloomPass.radius = 0.32;
  }

  // Scale interior warm PointLights & HDR emissives automatically by time of day & toggle
  const lampBoost = !lampsEnabled ? 0.0 : isNight ? 1.05 : isGolden ? 0.48 : 0.28;
  for (const item of home.interiorLights) {
    item.light.intensity = item.baseIntensity * lampBoost;
  }
  mats.warmGlow.emissiveIntensity = lampsEnabled ? (isNight ? 6.2 : 8.2) : 0.15;
  if (mats.ledCoveStrip) {
    mats.ledCoveStrip.emissiveIntensity = lampsEnabled ? (isNight ? 5.6 : 7.8) : 0.15;
  }
  if (mats.diyaFlame) {
    mats.diyaFlame.emissiveIntensity = lampsEnabled ? (isNight ? 8.0 : 10.5) : 0.3;
  }

  // Rebuild Multi-Bounce Architectural IBL Cubemap (Sky + Warm Travertine Ground Bounce + Solar Specular Disk!)
  const iblScene = new THREE.Scene();
  const skyClone = new Sky();
  skyClone.scale.setScalar(100);
  skyClone.material.uniforms["turbidity"].value = skyUniforms["turbidity"].value;
  skyClone.material.uniforms["rayleigh"].value = skyUniforms["rayleigh"].value;
  skyClone.material.uniforms["mieCoefficient"].value = 0.005;
  skyClone.material.uniforms["mieDirectionalG"].value = 0.82;
  skyClone.material.uniforms["sunPosition"].value.copy(skySunVec);
  iblScene.add(skyClone);

  const bounceGround = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshBasicMaterial({ color: isNight ? 0x1e1a16 : isGolden ? 0x9c7b5c : 0xa89279 })
  );
  bounceGround.rotation.x = -Math.PI / 2;
  bounceGround.position.y = -6;
  iblScene.add(bounceGround);

  const warmWallBounce = new THREE.Mesh(
    new THREE.BoxGeometry(18, 8, 12),
    new THREE.MeshBasicMaterial({ color: isNight ? 0x3b2c1a : 0xdccbb4 })
  );
  warmWallBounce.position.set(18, 0, 14);
  iblScene.add(warmWallBounce);

  const newEnv = pmremGenerator.fromScene(iblScene, 0.035);
  scene.environment = newEnv.texture;
  scene.environmentIntensity = isNight ? 0.28 : 0.44;
  if (currentEnvRT) currentEnvRT.dispose();
  currentEnvRT = newEnv;
  skyClone.geometry.dispose();
  skyClone.material.dispose();
  bounceGround.geometry.dispose();
  bounceGround.material.dispose();
  warmWallBounce.geometry.dispose();
  warmWallBounce.material.dispose();
}

// 5. DUAL CAMERA CONTROLLER: 360° FIRST-PERSON WALK-INSIDE + 3D ORBIT DOLLHOUSE
const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.dampingFactor = 0.06;
orbitControls.maxPolarAngle = Math.PI * 0.495;
orbitControls.minDistance = 6;
orbitControls.maxDistance = 140;

let navMode = "orbit"; // "walk" | "orbit"
let activeSlice = -1;  // -1 = all floors, 0..3 = cutaway floor
let activeBlueprintFloor = 1;
let walkLensFov = 84;  // 60 = Normal View, 84 = Wide View (default spacious interior!), 98 = Ultra-Wide
let targetCameraFov = 55;

function setWalkLensFov(fov) {
  walkLensFov = fov;
  document.querySelectorAll("#lens-group .btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.fov) === fov);
  });
  const label = fov <= 62 ? "👁 Normal (60°)" : fov <= 86 ? "🔭 Wide (84°)" : "🌐 Ultra (98°)";
  const quickBtn = document.getElementById("btn-quick-lens");
  if (quickBtn) quickBtn.textContent = label;
  if (navMode !== "walk") {
    setNavMode("walk", true);
  }
  targetCameraFov = walkLensFov;
}

// First-Person 360° Walk State
const EYE_HEIGHT = 5.35;
const walkState = {
  yaw: 0,           // radians around Y (0 = looking North -Z)
  pitch: 0,         // radians up/down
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

// Smooth Camera Flight Tween
let flyTween = null;

function setAnglesFromLookTarget(pos, target) {
  const dx = target[0] - pos[0];
  const dy = target[1] - pos[1];
  const dz = target[2] - pos[2];
  const horiz = Math.max(0.001, Math.hypot(dx, dz));
  // Camera default forward at yaw=0, pitch=0 is (0, 0, -1) -> North!
  // With Euler order "YXZ": forward = (-sin(yaw)*cos(pitch), sin(pitch), -cos(yaw)*cos(pitch))
  walkState.yaw = Math.atan2(-dx, -dz);
  walkState.pitch = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -1.3, 1.3);
  walkState.targetYaw = walkState.yaw;
  walkState.targetPitch = walkState.pitch;
}

function detectFloorFromY(y) {
  const footY = y - EYE_HEIGHT;
  if (footY >= LEVELS.terraceY - 2.5) return 2;
  if (footY >= LEVELS.firstY - 2.5) return 1;
  return 0;
}

function floorBaseElevation(idx) {
  return [LEVELS.groundY, LEVELS.firstY, LEVELS.terraceY][THREE.MathUtils.clamp(idx, 0, 2)];
}

function applyCutawaySlice(slice) {
  activeSlice = slice;
  document.querySelectorAll("#cutaway-group .btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.slice) === slice);
  });

  if (slice === -1) {
    home.floors.forEach((f) => (f.visible = true));
    Object.values(home.ceilings).forEach((c) => (c.visible = true));
  } else {
    home.floors.forEach((f, idx) => {
      f.visible = idx <= slice;
    });
    // Hide the selected floor's ceiling slab so you can peer straight inside from above!
    for (const [idxStr, ceil] of Object.entries(home.ceilings)) {
      const idx = Number(idxStr);
      ceil.visible = idx < slice;
    }
    setBlueprintTab(slice);
  }
}

function setNavMode(mode, syncAngles = true) {
  navMode = mode;
  document.getElementById("btn-mode-walk").classList.toggle("active", mode === "walk");
  document.getElementById("btn-mode-orbit").classList.toggle("active", mode === "orbit");

  if (mode === "walk") {
    orbitControls.enabled = false;
    targetCameraFov = walkLensFov;
    // Restore full ceilings when walking inside in 360° so double-height ceiling & chandeliers show!
    if (activeSlice !== -1) applyCutawaySlice(-1);
    if (syncAngles) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      walkState.yaw = Math.atan2(-dir.x, -dir.z);
      walkState.pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dir.y, -0.98, 0.98)), -1.3, 1.3);
      walkState.targetYaw = walkState.yaw;
      walkState.targetPitch = walkState.pitch;
      // If camera was far outside in orbit aerial view, bring user gently into 1st Floor 2BHK Hall
      if (Math.abs(camera.position.x) > 22 || Math.abs(camera.position.z) > 19 || camera.position.y > 36) {
        goToPreset(CAMERA_PRESETS.find((p) => p.id === "f1_hall"));
        return;
      }
      walkState.floorIndex = detectFloorFromY(camera.position.y);
      walkState.baseY = floorBaseElevation(walkState.floorIndex);
      camera.position.y = walkState.baseY + EYE_HEIGHT;
    }
  } else {
    orbitControls.enabled = true;
    targetCameraFov = 55;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    orbitControls.target.copy(camera.position).addScaledVector(dir, 14);
    orbitControls.target.y = THREE.MathUtils.clamp(orbitControls.target.y, 2, 28);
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
    targetCameraFov = walkLensFov;
    orbitControls.enabled = false;
    document.getElementById("btn-mode-walk").classList.add("active");
    document.getElementById("btn-mode-orbit").classList.remove("active");
    walkState.floorIndex = preset.floor >= 0 ? preset.floor : 1;
    walkState.baseY = floorBaseElevation(walkState.floorIndex);
    setBlueprintTab(walkState.floorIndex);
  } else {
    navMode = "orbit";
    targetCameraFov = 55;
    orbitControls.enabled = true;
    document.getElementById("btn-mode-walk").classList.remove("active");
    document.getElementById("btn-mode-orbit").classList.add("active");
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
    duration: 0.75,
    startPos,
    endPos,
    startQuat,
    endQuat,
    target: new THREE.Vector3(...preset.target),
    endMode: preset.mode,
  };
}

// 360° Multi-Touch & Mouse Drag-to-Look + Pinch-to-Zoom FOV Listeners!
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
    const sens = e.pointerType === "touch" ? 0.0056 : 0.0045;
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

// Mobile Virtual Analog Thumb Joystick (#mobile-joystick) for 360° Smooth Walking & Strafing!
const joyEl = document.getElementById("mobile-joystick");
const joyKnob = document.getElementById("joystick-knob");
let joyPtrId = null;
let joyCenter = { x: 0, y: 0 };

if (joyEl && joyKnob) {
  const maxR = 26;
  const updateJoy = (clientX, clientY) => {
    let dx = clientX - joyCenter.x;
    let dy = clientY - joyCenter.y;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    walkState.joyX = dx / maxR;        // +1 = strafe right, -1 = strafe left
    walkState.joyY = -(dy / maxR);     // +1 = walk forward, -1 = walk back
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

// Keyboard WASD / Arrow Keys + Q/E Floor Step
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyW" || e.code === "ArrowUp") walkState.keys.fwd = true;
  if (e.code === "KeyS" || e.code === "ArrowDown") walkState.keys.back = true;
  if (e.code === "KeyA") walkState.keys.left = true;
  if (e.code === "KeyD") walkState.keys.right = true;
  if (e.code === "ArrowLeft") walkState.keys.turnL = true;
  if (e.code === "ArrowRight") walkState.keys.turnR = true;
  if (e.code === "KeyE") stepFloor(1);
  if (e.code === "KeyQ") stepFloor(-1);
  if (e.code === "KeyV") {
    const cycle = walkLensFov === 60 ? 84 : walkLensFov === 84 ? 98 : 60;
    setWalkLensFov(cycle);
  }
  // Auto-enter 360 walk mode if user presses WASD while in orbit mode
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

function stepFloor(delta) {
  if (navMode !== "walk") setNavMode("walk", true);
  const next = THREE.MathUtils.clamp(walkState.floorIndex + delta, 0, 2);
  walkState.floorIndex = next;
  walkState.baseY = floorBaseElevation(next);
  camera.position.y = walkState.baseY + EYE_HEIGHT;
  setBlueprintTab(next);
}

// Compute realistic floor + Outside West Clockwise Staircase elevation as user walks around!
function computeWalkElevation(x, z) {
  // Outside West Staircase Bay (X: -17.4..-11.5, Z: 1.6..12.3)
  if (x >= -17.4 && x <= -11.5 && z >= 1.6 && z <= 12.3 && walkState.floorIndex < 2) {
    const fBase = floorBaseElevation(walkState.floorIndex);
    const fRise = floorBaseElevation(walkState.floorIndex + 1) - fBase;
    const halfRise = fRise * 0.5;
    if (z > 9.4) {
      // Exterior Travertine Mid-Landing (+halfRise)
      return fBase + halfRise;
    }
    if (z < 4.6) {
      // Arrival / Entry Landing
      return fBase;
    }
    if (x > -14.4) {
      // Flight 1 (East lane): climbing Southward (Z: 4.6 -> 9.4)
      const t = THREE.MathUtils.clamp((z - 4.6) / 4.8, 0, 1);
      return fBase + t * halfRise;
    } else {
      // Flight 2 (West lane): climbing Northward (Z: 9.4 -> 4.6) -> arrives at upper exterior landing!
      const t = THREE.MathUtils.clamp((9.4 - z) / 4.8, 0, 1);
      if (t > 0.94 && walkState.floorIndex < 2) {
        walkState.floorIndex += 1;
        walkState.baseY = floorBaseElevation(walkState.floorIndex);
        setBlueprintTab(walkState.floorIndex);
        return walkState.baseY;
      }
      return fBase + halfRise + t * halfRise;
    }
  }
  // Setback paved courtyard outside Ground Floor plinth
  if (walkState.floorIndex === 0 && (x < -17.5 || x > 17.5 || z < -12.5 || z > 12.5)) {
    return 0.5;
  }
  return floorBaseElevation(walkState.floorIndex);
}

// 6. BUILD UI CONTROLS & INTERACTIVE 2D VAASTU BLUEPRINT CANVAS
const presetContainer = document.getElementById("preset-list");
const groups = ["Modern Elevation & MEP", "Ground Floor", "1st Floor (2BHK)", "Open Terrace"];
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
      if (window.innerWidth <= 960) {
        document.getElementById("left-panel")?.classList.add("collapsed");
      }
    });
    presetContainer.appendChild(btn);
  }
}

document.getElementById("btn-mode-walk").addEventListener("click", () => setNavMode("walk", true));
document.getElementById("btn-mode-orbit").addEventListener("click", () => setNavMode("orbit", true));

document.querySelectorAll("#lens-group .btn").forEach((btn) => {
  btn.addEventListener("click", () => setWalkLensFov(Number(btn.dataset.fov)));
});
document.getElementById("btn-quick-lens")?.addEventListener("click", () => {
  const next = walkLensFov === 60 ? 84 : walkLensFov === 84 ? 98 : 60;
  setWalkLensFov(next);
});

document.querySelectorAll("#cutaway-group .btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const sl = Number(btn.dataset.slice);
    applyCutawaySlice(sl);
    if (sl !== -1) {
      setNavMode("orbit", false);
      const fy = floorBaseElevation(Math.max(0, sl));
      const endPos = new THREE.Vector3(-28, fy + 28, -26);
      const endTarget = new THREE.Vector3(0, fy + 2.5, 0);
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
  document.getElementById("left-panel").style.top = `${topPx}px`;
  document.getElementById("right-panel").style.top = `${topPx}px`;
}
window.addEventListener("resize", syncPanelOffsets);
setTimeout(syncPanelOffsets, 0);

const sunSlider = document.getElementById("sun-slider");
sunSlider.addEventListener("input", () => updateSunAndLighting(Number(sunSlider.value)));

const btnLights = document.getElementById("btn-lights");
btnLights.addEventListener("click", () => {
  lampsEnabled = !lampsEnabled;
  btnLights.classList.toggle("active", lampsEnabled);
  updateSunAndLighting(currentHour);
});

const btnMep = document.getElementById("btn-mep");
btnMep?.addEventListener("click", () => {
  const next = !mep.isHighlighted();
  mep.setMEPHighlight(next);
  btnMep.classList.toggle("active", next);
});

// Live Exterior Elevation Switcher (E1: Cantilever Box | E2: Concrete & Teak | E3: Slate & Corten)
let activeElevation = "E1";
function setElevationVariant(key, flyExterior = true) {
  if (!ELEVATION_VARIANTS[key] || !home.setElevation) return;
  activeElevation = key;
  home.setElevation(key);
  document.querySelectorAll("#elev-variant-group .btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.elev === key);
  });
  const ev = ELEVATION_VARIANTS[key];
  const subEl = document.getElementById("brand-sub");
  if (subEl) {
    subEl.textContent = `${ev.shortLabel} (${ev.name}) • ${ev.subtitle}`;
  }
  syncPanelOffsets();
  if (flyExterior) {
    if (activeSlice !== -1) applyCutawaySlice(-1);
    if (navMode === "walk") {
      const heroP = CAMERA_PRESETS.find((p) => p.id === "ext_nw");
      if (heroP) goToPreset(heroP);
    }
  }
}

document.querySelectorAll("#elev-variant-group .btn").forEach((btn) => {
  btn.addEventListener("click", () => setElevationVariant(btn.dataset.elev, true));
});
setElevationVariant("E4", false);

// Live 1st-Floor Architectural Layout Option Switcher (Option A / B / C)
let activeF1Variant = "A";
function setFirstFloorVariant(key, jumpInside = true) {
  if (!FIRST_FLOOR_VARIANTS[key] || !home.floor1Variants) return;
  activeF1Variant = key;
  for (const [k, grp] of Object.entries(home.floor1Variants)) {
    grp.visible = k === key;
  }
  document.querySelectorAll("#f1-variant-group .btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.f1var === key);
  });

  // Update 2D Vaastu Blueprint & dynamic 1st-floor presets
  const v = FIRST_FLOOR_VARIANTS[key];
  FLOOR_BLUEPRINTS[1] = { id: 1, ...v };
  setBlueprintTab(1);
  document.getElementById("ro-title").textContent = v.name;
  document.getElementById("ro-vaastu").textContent = v.shortLabel;
  document.getElementById("ro-dims").textContent = v.builtUp;

  const foyerP = CAMERA_PRESETS.find((p) => p.id === "f1_foyer");
  if (foyerP && v.foyerPreset) {
    foyerP.pos = [...v.foyerPreset.pos];
    foyerP.target = [...v.foyerPreset.target];
  }
  const hallP = CAMERA_PRESETS.find((p) => p.id === "f1_hall");
  if (hallP && v.hallPreset) {
    hallP.pos = [...v.hallPreset.pos];
    hallP.target = [...v.hallPreset.target];
  }
  const kitP = CAMERA_PRESETS.find((p) => p.id === "f1_kitchen");
  if (kitP && v.kitchenPreset) {
    kitP.pos = [...v.kitchenPreset.pos];
    kitP.target = [...v.kitchenPreset.target];
  }
  const bed1P = CAMERA_PRESETS.find((p) => p.id === "f1_bed1");
  if (bed1P && v.bed1Preset) {
    bed1P.pos = [...v.bed1Preset.pos];
    bed1P.target = [...v.bed1Preset.target];
  }
  const bed2P = CAMERA_PRESETS.find((p) => p.id === "f1_bed2");
  if (bed2P && v.bed2Preset) {
    bed2P.pos = [...v.bed2Preset.pos];
    bed2P.target = [...v.bed2Preset.target];
  }

  if (jumpInside) {
    if (activeSlice === 1) {
      applyCutawaySlice(1);
    } else if (hallP) {
      goToPreset(hallP);
    }
  }
}

document.querySelectorAll("#f1-variant-group .btn").forEach((btn) => {
  btn.addEventListener("click", () => setFirstFloorVariant(btn.dataset.f1var, true));
});

// On-screen 360° Walk & Look D-Pad buttons (hold to move/turn smoothly!)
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

document.getElementById("btn-floor-up").addEventListener("click", () => stepFloor(1));
document.getElementById("btn-floor-down").addEventListener("click", () => stepFloor(-1));

function isCompactScreen() {
  return window.innerWidth <= 960;
}

let wasCompact = isCompactScreen();
if (wasCompact) {
  document.getElementById("left-panel")?.classList.add("collapsed");
  document.getElementById("right-panel")?.classList.add("collapsed");
}
window.addEventListener("resize", () => {
  const nowCompact = isCompactScreen();
  if (nowCompact && !wasCompact) {
    document.getElementById("left-panel")?.classList.add("collapsed");
    document.getElementById("right-panel")?.classList.add("collapsed");
  }
  wasCompact = nowCompact;
});

document.getElementById("toggle-left").addEventListener("click", () => {
  const lp = document.getElementById("left-panel");
  const rp = document.getElementById("right-panel");
  const willOpen = lp.classList.contains("collapsed");
  lp.classList.toggle("collapsed");
  if (willOpen && isCompactScreen()) rp.classList.add("collapsed");
});
document.getElementById("toggle-right").addEventListener("click", () => {
  const lp = document.getElementById("left-panel");
  const rp = document.getElementById("right-panel");
  const willOpen = rp.classList.contains("collapsed");
  rp.classList.toggle("collapsed");
  if (willOpen && isCompactScreen()) lp.classList.add("collapsed");
});

// Interactive 2D Vaastu Blueprint Renderer + Click-to-Teleport!
const bpCanvas = document.getElementById("blueprint-canvas");
const bpCtx = bpCanvas.getContext("2d");

function setBlueprintTab(idx) {
  activeBlueprintFloor = THREE.MathUtils.clamp(idx, 0, 2);
  document.querySelectorAll(".bp-tab").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.bp) === activeBlueprintFloor);
  });
}

document.querySelectorAll(".bp-tab").forEach((b) => {
  b.addEventListener("click", () => setBlueprintTab(Number(b.dataset.bp)));
});

// Blueprint coordinate mapper: maps X [-24..+21] and Z [-19..+16] into 596x464 canvas
const BP_BOUNDS = { minX: -24.5, maxX: 21.5, minZ: -19.5, maxZ: 16.5 };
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
  if (r.isVoid) return false;
  if (r.rects) {
    return r.rects.some(([x1, z1, x2, z2]) => wx >= x1 && wx <= x2 && wz >= z1 && wz <= z2);
  }
  return wx >= r.x1 && wx <= r.x2 && wz >= r.z1 && wz <= r.z2;
}

function drawRoomPolygonOnBP(r) {
  const rects = r.rects || [[r.x1, r.z1, r.x2, r.z2]];

  // 1) Fill unified room polygon seamlessly
  bpCtx.fillStyle = r.color;
  bpCtx.globalAlpha = r.isVoid ? 0.45 : 0.8;
  for (const [rx1, rz1, rx2, rz2] of rects) {
    const [x1, y1] = worldToBP(rx1, rz1);
    const [x2, y2] = worldToBP(rx2, rz2);
    bpCtx.fillRect(x1 - 0.35, y1 - 0.35, x2 - x1 + 0.7, y2 - y1 + 0.7);
  }
  bpCtx.globalAlpha = 1.0;

  // 2) Stroke ONLY true outer partition walls (suppress seams shared between sub-rects of the same room!)
  bpCtx.strokeStyle = r.isVoid ? "#6fb3d2" : "#ece3d5";
  bpCtx.lineWidth = r.isVoid ? 1.5 : 2.1;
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
        bpCtx.beginPath();
        bpCtx.moveTo(px1, py1);
        bpCtx.lineTo(px2, py2);
        bpCtx.stroke();
        segStart = null;
      }
    }
  };

  for (const [rx1, rz1, rx2, rz2] of rects) {
    strokeFilteredEdge(rx1, rz1, rx2, rz1, 0, -1); // Top (North) edge
    strokeFilteredEdge(rx1, rz2, rx2, rz2, 0, 1);  // Bottom (South) edge
    strokeFilteredEdge(rx1, rz1, rx1, rz2, -1, 0); // Left (West) edge
    strokeFilteredEdge(rx2, rz1, rx2, rz2, 1, 0);  // Right (East) edge
  }

  // 3) Single centered room title & exact dimensions label
  const [lx, lz] = r.labelPos || [(r.x1 + r.x2) * 0.5, (r.z1 + r.z2) * 0.5];
  const [cx, cy] = worldToBP(lx, lz);
  const [bx1] = worldToBP(r.x1, r.z1);
  const [bx2] = worldToBP(r.x2, r.z2);
  const maxLabelW = Math.max(32, bx2 - bx1 - 10);

  bpCtx.fillStyle = "#ffffff";
  bpCtx.font = "700 12.5px system-ui, sans-serif";
  bpCtx.fillText(r.name.split(" (")[0], cx, cy - 4, maxLabelW);
  bpCtx.fillStyle = "#f3d18e";
  bpCtx.font = "500 10.5px system-ui, sans-serif";
  bpCtx.fillText(r.dims.split(" (")[0], cx, cy + 11, maxLabelW);
}

bpCanvas.addEventListener("click", (e) => {
  const rect = bpCanvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * bpCanvas.width;
  const py = ((e.clientY - rect.top) / rect.height) * bpCanvas.height;
  const [wx, wz] = bpToWorld(px, py);

  if (wx >= -20.5 && wx <= 20.5 && wz >= -15.5 && wz <= 15.5) {
    const bp = FLOOR_BLUEPRINTS[activeBlueprintFloor];
    const hitRoom = bp.rooms.find((r) => pointInRoom(r, wx, wz));
    if (hitRoom) {
      document.getElementById("ro-title").textContent = `${bp.name} — ${hitRoom.name}`;
      document.getElementById("ro-vaastu").textContent = hitRoom.vaastu;
      document.getElementById("ro-dims").textContent = `Clear Dimension: ${hitRoom.dims}`;
    }
    if (activeSlice !== -1) applyCutawaySlice(-1);
    walkState.floorIndex = activeBlueprintFloor;
    walkState.baseY = floorBaseElevation(activeBlueprintFloor);
    setNavMode("walk", false);
    camera.position.set(
      THREE.MathUtils.clamp(wx, -19.0, 16.5),
      walkState.baseY + EYE_HEIGHT,
      THREE.MathUtils.clamp(wz, -14.8, 11.6)
    );
    if (window.innerWidth <= 960) {
      document.getElementById("right-panel")?.classList.add("collapsed");
    }
  }
});

function drawBlueprintHUD() {
  const W = bpCanvas.width;
  const H = bpCanvas.height;
  bpCtx.clearRect(0, 0, W, H);
  bpCtx.fillStyle = "#10151a";
  bpCtx.fillRect(0, 0, W, H);

  // Draw North & West 30' Roads bands
  const [pNWx, pNWy] = worldToBP(-20, -15);
  const [pSEx, pSEy] = worldToBP(20, 15);
  bpCtx.fillStyle = "#1c2229";
  bpCtx.fillRect(0, 0, W, pNWy); // North Road
  bpCtx.fillRect(0, 0, pNWx, H); // West Road

  bpCtx.fillStyle = "#8a99a8";
  bpCtx.font = "600 16px system-ui, sans-serif";
  bpCtx.textAlign = "center";
  bpCtx.fillText("NORTH ROAD (30' WIDE)  —  40'-0\" NORTH EDGE", (pNWx + pSEx) * 0.5, pNWy * 0.58);

  bpCtx.save();
  bpCtx.translate(pNWx * 0.52, (pNWy + pSEy) * 0.5);
  bpCtx.rotate(-Math.PI / 2);
  bpCtx.fillText("WEST ROAD (30') — 30'-0\"", 0, 0);
  bpCtx.restore();

  // Draw 40' x 30' Plot Boundary (dashed gold) & 2.5' Setback Zone
  bpCtx.strokeStyle = "rgba(229, 181, 103, 0.55)";
  bpCtx.lineWidth = 2;
  bpCtx.setLineDash([7, 5]);
  bpCtx.strokeRect(pNWx, pNWy, pSEx - pNWx, pSEy - pNWy);
  bpCtx.setLineDash([]);

  // Draw Rooms of Active Floor as 100%-tiled CAD Room Polygons (zero overlaps, zero dead voids!)
  const bp = FLOOR_BLUEPRINTS[activeBlueprintFloor];
  for (const r of bp.rooms) {
    drawRoomPolygonOnBP(r);
  }

  // Draw Architectural CAD Door Leaves, Quarter-Circle Door-Swing Arcs & Main Entry Badges!
  if (bp.doors) {
    for (const d of bp.doors) {
      const [hx, hy] = worldToBP(d.hx, d.hz);
      const [lx, ly] = worldToBP(d.lx, d.lz);
      const rad = Math.hypot(lx - hx, ly - hy);
      const openAng = Math.atan2(ly - hy, lx - hx);
      // Closed wall line is 90° clockwise or counter-clockwise along nearest cardinal axis
      const closedAng = Math.abs(d.lx - d.hx) < 0.1 ? (d.hx < 0 ? 0 : Math.PI) : -Math.PI * 0.5;

      // Dotted CAD door-swing arc
      bpCtx.save();
      bpCtx.strokeStyle = d.isMain ? "#ffd369" : "rgba(255, 226, 160, 0.72)";
      bpCtx.lineWidth = d.isMain ? 2.2 : 1.5;
      bpCtx.setLineDash([3, 3]);
      bpCtx.beginPath();
      let diff = closedAng - openAng;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      bpCtx.arc(hx, hy, rad, openAng, openAng + Math.sign(diff || 1) * Math.min(Math.abs(diff), Math.PI * 0.5), diff < 0);
      bpCtx.stroke();
      bpCtx.setLineDash([]);

      // Solid open door leaf
      bpCtx.strokeStyle = d.isMain ? "#ffcf56" : "#fff1cf";
      bpCtx.lineWidth = d.isMain ? 3.2 : 2.3;
      bpCtx.beginPath();
      bpCtx.moveTo(hx, hy);
      bpCtx.lineTo(lx, ly);
      bpCtx.stroke();

      // Hinge dot
      bpCtx.fillStyle = d.isMain ? "#ffcf56" : "#ffffff";
      bpCtx.beginPath();
      bpCtx.arc(hx, hy, d.isMain ? 3.4 : 2.4, 0, Math.PI * 2);
      bpCtx.fill();

      // Glowing Gold "MAIN ENTRY" architectural callout pill
      if (d.label && d.lxText !== undefined) {
        const [tx, ty] = worldToBP(d.lxText, d.lzText);
        bpCtx.font = "700 9.5px system-ui, sans-serif";
        const tw = bpCtx.measureText(d.label).width + 10;
        bpCtx.fillStyle = d.isMain ? "#f3c15a" : "rgba(28, 34, 42, 0.9)";
        bpCtx.fillRect(tx - tw * 0.5, ty - 7, tw, 14);
        bpCtx.fillStyle = d.isMain ? "#141414" : "#f3d18e";
        bpCtx.textAlign = "center";
        bpCtx.fillText(d.label, tx, ty + 3.2);
      }
      bpCtx.restore();
    }
  }

  // Update active room readout automatically when walking inside!
  if (navMode === "walk" && walkState.floorIndex === activeBlueprintFloor) {
    const cx = camera.position.x;
    const cz = camera.position.z;
    const curRoom = bp.rooms.find((r) => pointInRoom(r, cx, cz));
    if (curRoom) {
      document.getElementById("ro-title").textContent = `${bp.name} — ${curRoom.name}`;
      document.getElementById("ro-vaastu").textContent = curRoom.vaastu;
      document.getElementById("ro-dims").textContent = `Dimensions: ${curRoom.dims}`;
    }
  }

  // Draw Live 360° Camera Position & Viewing Cone!
  const [camX, camY] = worldToBP(camera.position.x, camera.position.z);
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const lookAngle = Math.atan2(dir.z, dir.x);

  bpCtx.save();
  bpCtx.translate(camX, camY);
  bpCtx.fillStyle = "rgba(245, 198, 105, 0.32)";
  bpCtx.beginPath();
  bpCtx.moveTo(0, 0);
  bpCtx.arc(0, 0, 34, lookAngle - 0.52, lookAngle + 0.52);
  bpCtx.closePath();
  bpCtx.fill();

  bpCtx.fillStyle = "#ffcf66";
  bpCtx.strokeStyle = "#111";
  bpCtx.lineWidth = 2.5;
  bpCtx.beginPath();
  bpCtx.arc(0, 0, 7, 0, Math.PI * 2);
  bpCtx.fill();
  bpCtx.stroke();
  bpCtx.restore();
}

// 7. ANIMATION LOOP
updateSunAndLighting(16.25);
// Start at the NW Corner Hero View so user sees full 3D facade & both 30' roads immediately
const initialPreset = CAMERA_PRESETS[0];
camera.position.set(...initialPreset.pos);
orbitControls.target.set(...initialPreset.target);
orbitControls.update();
document.querySelector('.preset-btn[data-id="ext_nw"]')?.classList.add("active");
document.getElementById("btn-mode-walk")?.classList.remove("active");
document.getElementById("btn-mode-orbit")?.classList.add("active");

const timer = new THREE.Timer();
timer.connect(document);

const eulerYXZ = new THREE.Euler(0, 0, 0, "YXZ");

function animate() {
  timer.update();
  const dt = Math.min(0.05, timer.getDelta());
  const elapsed = timer.getElapsed();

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
    // Keyboard / D-pad smooth 360° turn
    const turnSpeed = 1.65;
    if (walkState.keys.turnL) walkState.targetYaw += turnSpeed * dt;
    if (walkState.keys.turnR) walkState.targetYaw -= turnSpeed * dt;

    walkState.yaw = THREE.MathUtils.damp(walkState.yaw, walkState.targetYaw, 14, dt);
    walkState.pitch = THREE.MathUtils.damp(walkState.pitch, walkState.targetPitch, 14, dt);

    eulerYXZ.set(walkState.pitch, walkState.yaw, 0);
    camera.quaternion.setFromEuler(eulerYXZ);

    // Horizontal walking movement along gaze direction (Keyboard + D-Pad + Mobile Touch Joystick!)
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
      const speed = 11.5 * dt;
      const fwdX = -Math.sin(walkState.yaw);
      const fwdZ = -Math.cos(walkState.yaw);
      const rightX = Math.cos(walkState.yaw);
      const rightZ = -Math.sin(walkState.yaw);

      camera.position.x += (fwdX * moveFwd + rightX * moveStrafe) * speed;
      camera.position.z += (fwdZ * moveFwd + rightZ * moveStrafe) * speed;

      // Keep inside plot + road promenade bounds so user never gets lost
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -42, 22);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, -38, 16);
    }

    const targetFloorY = computeWalkElevation(camera.position.x, camera.position.z) + EYE_HEIGHT;
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetFloorY, 10, dt);
    document.getElementById("fov-badge").textContent = `${FLOOR_BLUEPRINTS[walkState.floorIndex].name.split(" (")[0]} • ${Math.round(camera.fov)}°`;
  } else {
    orbitControls.update(dt);
  }

  // Update Wind Foliage, Flowmap Water, Soft Particles, Volumetric Beams, Sky Clouds & Shared G-Buffer Pre-Pass!
  if (sky.material.uniforms["time"]) {
    sky.material.uniforms["time"].value = elapsed * 0.015;
  }
  windFoliage.update(elapsed);
  flowWater.update(elapsed, liveSunDir, liveIsNight);
  softParticles.update(elapsed, renderer, camera, liveIsNight);
  volumetricBeams.update(elapsed, renderer, camera, liveSunDir, liveIsNight, liveIsGolden);
  godRaysPass.updateSun(camera, liveSunDir, liveIsNight, liveIsGolden);

  renderSharedGBuffer();
  drawBlueprintHUD();
  composer.render();
}

renderer.setAnimationLoop(animate);

const resizeDrawVec = new THREE.Vector2();
window.addEventListener("resize", () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  renderer.getDrawingBufferSize(resizeDrawVec);
  gBufferTarget.setSize(resizeDrawVec.x, resizeDrawVec.y);
  composer.setSize(w, h);
});
