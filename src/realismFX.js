import * as THREE from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { LEVELS } from "./planData.js";
import { boxMesh } from "./furniture.js";

function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// ============================================================================
// 1. 16-TAP ROTATED VOGEL-DISK SOFT SHADOWS + CONTACT SHADOW DECALS
// ============================================================================
let softShadowChunkInstalled = false;
export function install16TapSoftShadows() {
  if (softShadowChunkInstalled) return;
  softShadowChunkInstalled = true;

  const target5Tap = `shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;`;

  const replacement16Tap = `float sumShadow = 0.0;
				for ( int sIdx = 0; sIdx < 16; sIdx ++ ) {
					sumShadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( sIdx, 16, phi ) * radius, shadowCoord.z ) );
				}
				shadow = sumShadow * 0.0625;`;

  if (THREE.ShaderChunk.shadowmap_pars_fragment.includes("vogelDiskSample( 4, 5, phi )")) {
    THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
      target5Tap,
      replacement16Tap
    );
  }
}

export function buildSoftContactShadows(scene, home) {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(12, 10, 8, 0.44)");
  grad.addColorStop(0.55, "rgba(12, 10, 8, 0.18)");
  grad.addColorStop(1, "rgba(12, 10, 8, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  function addBlob(parent, x, y, z, rx, rz) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rx, rz), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y + 0.02, z);
    m.userData.noAO = true;
    parent.add(m);
  }

  // Soft grounded contact shadows under street trees & NW corner planter
  for (const [tx, tz, sc] of [
    [-55, -50, 1.3],
    [-25, -52, 1.15],
    [5, -52, 1.35],
    [32, -50, 1.2],
    [-56, -12, 1.25],
    [-56, 16, 1.3],
    [32, 8, 1.15],
  ]) {
    addBlob(scene, tx, 0.03, tz, 9.5 * sc, 9.5 * sc);
  }
  addBlob(scene, -18.2, 0.51, -13.2, 2.8, 2.8);

  // Ground Floor Big Hall bench & corner planters
  addBlob(home.floors[0], -4.5, LEVELS.groundY + 0.04, 11.1, 8.8, 2.1);
  addBlob(home.floors[0], -15.6, LEVELS.groundY + 0.04, -10.6, 2.4, 2.4);

  // Terrace Sintex Tanks & Solar Water Heater grounded contact shadows
  addBlob(home.floors[2], -4.2, LEVELS.terraceY + 0.07, 8.8, 5.6, 4.6);
  addBlob(home.floors[2], -14.5, LEVELS.mumtyRoofY + 1.42, 4.5, 4.2, 4.2);
  addBlob(home.floors[2], -14.5, LEVELS.mumtyRoofY + 1.42, 9.5, 4.2, 4.2);
}

// ============================================================================
// 2. GPU WIND-ANIMATED INSTANCED FOLIAGE (2,600+ 3D Botanical Leaves & Grasses)
// ============================================================================
function createSculptedLeafGeometry() {
  // Curved botanical tropical leaf blade (8 segments for supple wind bend)
  const geom = new THREE.PlaneGeometry(0.32, 0.85, 2, 5);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = Math.max(0.0, pos.getY(i) + 0.425); // clamp >= 0 so float32 -1e-8 never produces NaN in Math.pow!
    const t = THREE.MathUtils.clamp(y / 0.85, 0.0, 1.0);
    // Taper leaf profile smoothly like a monstera / tropical ficus leaf
    const widthProfile = Math.sin(Math.pow(t, 0.65) * Math.PI) * 1.15;
    const archZ = Math.sin(t * Math.PI) * 0.14 - t * t * 0.11 + Math.abs(x) * 0.18;
    pos.setXYZ(i, x * widthProfile, y, archZ);
  }
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

function createWindFoliageMaterials() {
  const windUniforms = {
    uWindTime: { value: 0 },
    uWindStrength: { value: 1.0 },
  };

  const injectWindVertex = (shader) => {
    shader.uniforms.uWindTime = windUniforms.uWindTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.vertexShader =
      `
      attribute vec3 aWindSeed;
      uniform float uWindTime;
      uniform float uWindStrength;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
      #include <begin_vertex>
      vec3 instOrigin = vec3(0.0);
      #ifdef USE_INSTANCING
        instOrigin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      #endif
      float tipWeight = clamp(position.y / 0.85, 0.0, 1.35);
      float phase = aWindSeed.x * 6.28318 + instOrigin.x * 0.28 + instOrigin.z * 0.22;
      float gust = sin(uWindTime * (1.35 + aWindSeed.y * 0.55) + phase) * 0.65
                 + sin(uWindTime * 2.9 + phase * 1.7) * 0.35;
      float flutter = sin(uWindTime * (6.2 + aWindSeed.z * 3.0) + phase * 3.1 + position.x * 9.0) * 0.045;
      float amp = aWindSeed.y * uWindStrength * tipWeight * tipWeight;
      transformed.x += gust * 0.22 * amp + flutter * tipWeight;
      transformed.z += cos(uWindTime * 1.15 + phase) * 0.16 * amp + flutter * tipWeight;
      transformed.y -= abs(gust) * 0.05 * amp;
      `
    );
  };

  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  leafMat.customProgramCacheKey = () => "instanced_wind_foliage_pbr";
  leafMat.onBeforeCompile = injectWindVertex;

  // Matching customDepthMaterial so wind-animated leaves cast real moving soft shadows!
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  });
  depthMat.customProgramCacheKey = () => "instanced_wind_foliage_depth";
  depthMat.onBeforeCompile = injectWindVertex;

  return { leafMat, depthMat, windUniforms };
}

export function buildInstancedWindFoliage(scene, home) {
  const leafGeomBase = createSculptedLeafGeometry();
  const { leafMat, depthMat, windUniforms } = createWindFoliageMaterials();

  const palette = [
    new THREE.Color(0x2d5e29),
    new THREE.Color(0x3f7834),
    new THREE.Color(0x558f3e),
    new THREE.Color(0x6ba348),
    new THREE.Color(0x254f23),
    new THREE.Color(0x4b823c),
  ];

  function createInstancedBatch(specs, parent) {
    const count = specs.length;
    const geom = leafGeomBase.clone();
    const seeds = new Float32Array(count * 3);
    const mesh = new THREE.InstancedMesh(geom, leafMat, count);
    mesh.customDepthMaterial = depthMat;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const s = specs[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.rx, s.ry, s.rz);
      dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, palette[s.cIdx % palette.length]);
      seeds[i * 3] = s.phase;
      seeds[i * 3 + 1] = s.flex;
      seeds[i * 3 + 2] = s.flutter;
    }
    geom.setAttribute("aWindSeed", new THREE.InstancedBufferAttribute(seeds, 3));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
    return mesh;
  }

  // Batch A: Site Courtyard Ornamental Grasses, Water-Pond Fronds, NW Planter & Swaying Street-Tree Canopy Leaves
  const siteSpecs = [];
  let k = 1;
  const pushCluster = (arr, cx, cy, cz, count, rad, scaleMin, scaleMax, droop, flex) => {
    for (let i = 0; i < count; i++) {
      k++;
      const ang = seeded(k * 1.7) * Math.PI * 2;
      const dist = Math.sqrt(seeded(k * 2.9)) * rad;
      const sc = scaleMin + seeded(k * 4.3) * (scaleMax - scaleMin);
      arr.push({
        x: cx + Math.cos(ang) * dist,
        y: cy + (seeded(k * 5.1) - 0.3) * rad * 0.45,
        z: cz + Math.sin(ang) * dist,
        rx: droop + (seeded(k * 6.7) - 0.5) * 0.65,
        ry: ang + (seeded(k * 3.3) - 0.5) * 0.7,
        rz: (seeded(k * 7.9) - 0.5) * 0.4,
        sx: sc,
        sy: sc * (0.85 + seeded(k * 8.1) * 0.55),
        sz: sc,
        cIdx: Math.floor(seeded(k * 9.3) * palette.length),
        phase: seeded(k * 10.7),
        flex,
        flutter: seeded(k * 11.9),
      });
    }
  };

  // Street verge & compound perimeter biophilic ornamental grasses + ferns
  for (let gx = -16.5; gx <= 6.8; gx += 0.65) {
    pushCluster(siteSpecs, gx, 0.52, -14.52, 7, 0.28, 0.55, 0.95, 0.35, 1.15);
  }
  for (let gz = -11.2; gz <= 13.8; gz += 0.75) {
    if (gz > 1.2 && gz < 6.5) continue; // keep West Staircase gate clear!
    pushCluster(siteSpecs, -19.42, 0.52, gz, 6, 0.26, 0.55, 0.92, 0.38, 1.15);
  }
  // Lush tropical fronds framing the NE Water Fountain Monolith & NE Entrance
  pushCluster(siteSpecs, -13.1, 0.75, -13.3, 28, 0.9, 0.8, 1.35, 0.55, 1.25);
  pushCluster(siteSpecs, 7.1, 0.65, -13.5, 26, 0.85, 0.75, 1.3, 0.5, 1.25);
  pushCluster(siteSpecs, -18.2, 1.55, -13.2, 34, 0.85, 0.85, 1.45, 0.55, 1.2);

  // Breezy outer foliage leaves around all 7 street trees
  for (const [tx, tz, sc] of [
    [-55, -50, 1.3],
    [-25, -52, 1.15],
    [5, -52, 1.35],
    [32, -50, 1.2],
    [-56, -12, 1.25],
    [-56, 16, 1.3],
    [32, 8, 1.15],
  ]) {
    pushCluster(siteSpecs, tx, 10.2 * sc, tz, 95, 4.9 * sc, 1.6 * sc, 2.5 * sc, 0.85, 1.35);
  }
  createInstancedBatch(siteSpecs, scene);

  // Batch B: 1st-Floor Rectilinear Cantilever Balcony Planter Botanicals (aligned cleanly to X: -16.8..-4.5, Z: -14.7!)
  const balconySpecs = [];
  for (let bx = -16.6; bx <= -4.8; bx += 0.48) {
    pushCluster(balconySpecs, bx, LEVELS.firstY + 0.95, -14.75, 7, 0.24, 0.62, 1.08, 1.75, 1.3);
    pushCluster(balconySpecs, bx, LEVELS.firstY + 0.98, -14.65, 5, 0.22, 0.55, 0.92, 0.42, 1.05);
  }
  createInstancedBatch(balconySpecs, home.ceilings[0]);

  // Batch C: Open Terrace Rectilinear North Parapet Planter Botanicals (aligned to X: -16.4..+4.2, Z: -12.25!)
  const roofSpecs = [];
  for (let rx = -16.2; rx <= 4.0; rx += 0.55) {
    pushCluster(roofSpecs, rx, LEVELS.terraceY + 3.45, -12.3, 7, 0.24, 0.6, 1.05, 1.75, 1.4);
  }
  createInstancedBatch(roofSpecs, home.floors[2]);

  return {
    update(elapsed) {
      windUniforms.uWindTime.value = elapsed;
    },
  };
}

// ============================================================================
// 3. FLOWMAP WATER: NORTH / NE BIOPHILIC CASCADING WATER RILL & LOTUS POND
// ============================================================================
function createFlowAndRippleTextures(renderer) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1) 2D RG Vector Flowmap Texture (R = +X flow, G = +Z swirl around stepping stones & fountain splash)
  const FW = 128, FH = 64;
  const flowData = new Uint8Array(FW * FH * 4);
  const stones = [
    [0.34, 0.5],
    [0.64, 0.48],
    [0.86, 0.52],
  ];
  for (let y = 0; y < FH; y++) {
    for (let x = 0; x < FW; x++) {
      const u = x / FW;
      const v = y / FH;
      // Primary current flows Eastward (+U) from West waterfall weir (u=0.05) toward auspicious North-East (u=1.0)!
      let vx = 0.65 + (1.0 - Math.min(1.0, u * 1.4)) * 0.35;
      let vz = Math.sin(u * 12.0) * 0.14;

      // Radial splash outflow near West waterfall drop (u = 0.06, v = 0.5)
      const dx0 = u - 0.06;
      const dv0 = v - 0.5;
      const d0 = Math.hypot(dx0, dv0) + 0.03;
      if (d0 < 0.22) {
        const push = (0.22 - d0) / 0.22;
        vx += (dx0 / d0) * push * 0.65;
        vz += (dv0 / d0) * push * 0.75;
      }

      // Smoothly deflect current around lotus clusters / stepping islands!
      for (const [su, sv] of stones) {
        const du = u - su;
        const dv = (v - sv) * 0.55;
        const dist = Math.hypot(du, dv);
        if (dist < 0.14 && dist > 0.001) {
          const deflect = (0.14 - dist) / 0.14;
          vz += (dv >= 0 ? 1 : -1) * deflect * 0.72;
          vx *= 1.0 - deflect * 0.35;
        }
      }

      // Keep water glancing parallel along North/South basin curbs
      vz -= (v - 0.5) * 0.32;

      const encX = THREE.MathUtils.clamp(Math.round((vx * 0.45 + 0.5) * 255), 0, 255);
      const encZ = THREE.MathUtils.clamp(Math.round((vz * 0.45 + 0.5) * 255), 0, 255);
      const idx = (y * FW + x) * 4;
      flowData[idx] = encX;
      flowData[idx + 1] = encZ;
      flowData[idx + 2] = 128;
      flowData[idx + 3] = 255;
    }
  }
  const flowTex = new THREE.DataTexture(flowData, FW, FH, THREE.RGBAFormat);
  flowTex.wrapS = THREE.ClampToEdgeWrapping;
  flowTex.wrapT = THREE.ClampToEdgeWrapping;
  flowTex.magFilter = THREE.LinearFilter;
  flowTex.minFilter = THREE.LinearFilter;
  flowTex.needsUpdate = true;

  // 2) Tileable Multi-Wave Sobel Ripple Normal + Height Map (RGB = tangent normal, A = wave crest height)
  const NW = 256, NH = 256;
  const hField = new Float32Array(NW * NH);
  for (let y = 0; y < NH; y++) {
    for (let x = 0; x < NW; x++) {
      const u = (x / NW) * Math.PI * 2;
      const v = (y / NH) * Math.PI * 2;
      const h =
        Math.sin(u * 3.0 + v * 1.0) * 0.32 +
        Math.cos(u * 2.0 - v * 4.0) * 0.28 +
        Math.sin(u * 7.0 + v * 5.0) * 0.18 +
        Math.cos(u * 11.0 - v * 9.0) * 0.12 +
        Math.sin(u * 16.0 + v * 13.0) * 0.1;
      hField[y * NW + x] = h * 0.5 + 0.5;
    }
  }
  const ripData = new Uint8Array(NW * NH * 4);
  const sampleH = (x, y) => hField[((y + NH) % NH) * NW + ((x + NW) % NW)];
  for (let y = 0; y < NH; y++) {
    for (let x = 0; x < NW; x++) {
      const dX = sampleH(x + 1, y) - sampleH(x - 1, y);
      const dY = sampleH(x, y + 1) - sampleH(x, y - 1);
      let nx = -dX * 3.6;
      let ny = -dY * 3.6;
      let nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      const idx = (y * NW + x) * 4;
      ripData[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      ripData[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      ripData[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      ripData[idx + 3] = Math.round(THREE.MathUtils.clamp(sampleH(x, y), 0, 1) * 255);
    }
  }
  const rippleTex = new THREE.DataTexture(ripData, NW, NH, THREE.RGBAFormat);
  rippleTex.wrapS = THREE.RepeatWrapping;
  rippleTex.wrapT = THREE.RepeatWrapping;
  rippleTex.magFilter = THREE.LinearFilter;
  rippleTex.minFilter = THREE.LinearMipmapLinearFilter;
  rippleTex.generateMipmaps = true;
  rippleTex.anisotropy = maxAniso;
  rippleTex.needsUpdate = true;

  return { flowTex, rippleTex };
}

export function buildFlowmapWaterPond(scene, renderer, mats) {
  const pondGroup = new THREE.Group();
  const { flowTex, rippleTex } = createFlowAndRippleTextures(renderer);

  // Location: North-to-North-East Biophilic Courtyard Reflecting Water Rill (X: -12.6..+6.8, Z: -14.35..-12.55)
  // Visible immediately in NW Hero Elevation AND through the Ground Floor Panoramic North Windows!
  const cx = -2.9;
  const cz = -13.46;
  const lenX = 19.2;
  const widZ = 1.78;
  const baseY = 0.5;

  // Sculpted Travertine Pond CurbWalls & Submerged Slate Basin Bed
  pondGroup.add(boxMesh(lenX + 0.5, 0.62, 0.24, mats.romanTravertine, cx, baseY + 0.31, cz - widZ * 0.5 - 0.1, 2));
  pondGroup.add(boxMesh(lenX + 0.5, 0.62, 0.24, mats.romanTravertine, cx, baseY + 0.31, cz + widZ * 0.5 + 0.1, 2));
  pondGroup.add(boxMesh(0.26, 0.62, widZ + 0.44, mats.romanTravertine, cx + lenX * 0.5 + 0.12, baseY + 0.31, cz, 2));
  pondGroup.add(boxMesh(lenX, 0.08, widZ, mats.kadappaFloor, cx, baseY + 0.05, cz, 2.5, false, true));

  // Sculpted Chiseled-Travertine Waterfall Spill-Weir Monolith at West End (X = -12.45)
  const weirMat = mats.chiseledTravertine || mats.romanTravertine;
  const weirGeom = new THREE.BoxGeometry(0.95, 2.35, 1.85, 8, 16, 12);
  const weir = new THREE.Mesh(weirGeom, weirMat);
  weir.position.set(cx - lenX * 0.5 + 0.2, baseY + 1.175, cz);
  weir.castShadow = true;
  weir.receiveShadow = true;
  pondGroup.add(weir);
  // Champagne-Bronze Water-Blade Spout Lip
  pondGroup.add(boxMesh(0.55, 0.08, 1.15, mats.champagneBronze, cx - lenX * 0.5 + 0.72, baseY + 1.92, cz, 1));

  // Underwater Warm HDR LED Uplight Bars (bloom softly through the flowing water!)
  for (const lx of [-10.8, -5.2, 0.4, 5.2]) {
    pondGroup.add(boxMesh(0.65, 0.06, 0.18, mats.ledCoveStrip, lx, baseY + 0.1, cz, 1, false));
  }

  // Submerged Smooth River Pebbles + Floating Biophilic Lotus Lily Pads & Pink Lotus Blooms
  for (let i = 0; i < 36; i++) {
    const px = cx - lenX * 0.44 + seeded(i * 3.1) * (lenX * 0.88);
    const pz = cz + (seeded(i * 7.3) - 0.5) * (widZ - 0.34);
    const peb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11 + seeded(i * 5.7) * 0.09, 10, 8),
      i % 2 === 0 ? mats.romanTravertine : mats.concrete
    );
    peb.scale.set(1.3, 0.52, 1.0);
    peb.position.set(px, baseY + 0.11, pz);
    pondGroup.add(peb);
  }
  for (const [lx, lz, sc] of [
    [-6.2, cz - 0.25, 1.0],
    [-5.6, cz + 0.28, 0.82],
    [0.2, cz + 0.2, 1.05],
    [0.85, cz - 0.26, 0.78],
    [4.8, cz - 0.12, 0.95],
  ]) {
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36 * sc, 0.36 * sc, 0.025, 18, 1, false, 0.25, Math.PI * 1.88),
      mats.foliageLight
    );
    pad.position.set(lx, baseY + 0.545, lz);
    pondGroup.add(pad);
    if (sc >= 0.95) {
      const lotus = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 * sc, 0), mats.bougainvillea);
      lotus.scale.set(1.2, 0.8, 1.2);
      lotus.position.set(lx, baseY + 0.61, lz);
      pondGroup.add(lotus);
    }
  }

  // Dual-Phase 2D Vector Flowmap Water ShaderMaterial!
  const waterUniforms = {
    uTime: { value: 0 },
    uFlowMap: { value: flowTex },
    uRippleMap: { value: rippleTex },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.5, 0.5).normalize() },
    uSunColor: { value: new THREE.Color(0xffdfad) },
    uSkyColor: { value: new THREE.Color(0x9ad0f5) },
    uDeepColor: { value: new THREE.Color(0x0b3b3c) },
    uShallowColor: { value: new THREE.Color(0x1f7d75) },
  };

  const flowmapWaterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: waterUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec3 pos = position;
        // Subtle live surface ripple displacement strongest near West waterfall splash (uv.x -> 0)
        float splashAmp = mix(0.032, 0.01, smoothstep(0.0, 0.45, uv.x));
        pos.z += (sin(pos.x * 4.5 - uTime * 3.8) * 0.6 + cos(pos.y * 7.0 + uTime * 3.1) * 0.4) * splashAmp;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uFlowMap;
      uniform sampler2D uRippleMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        // Sample 2D directional current from Flowmap
        vec2 flowVec = (texture2D(uFlowMap, vUv).rg - 0.5) * 2.0;
        float flowSpeed = 0.42;
        float flowDistortion = 0.34;

        // Dual-phase ping-pong advection (never stretches infinitely or pops!)
        float phase0 = fract(uTime * flowSpeed);
        float phase1 = fract(uTime * flowSpeed + 0.5);
        float flowLerp = abs((0.5 - phase0) / 0.5);

        vec2 tiledUv = vec2(vUv.x * 8.5, vUv.y * 1.4);
        vec4 rip0 = texture2D(uRippleMap, tiledUv - flowVec * phase0 * flowDistortion);
        vec4 rip1 = texture2D(uRippleMap, tiledUv - flowVec * phase1 * flowDistortion + vec2(0.37, 0.23));
        vec4 rip = mix(rip0, rip1, flowLerp);

        vec3 nLocal = normalize(vec3((rip.xy * 2.0 - 1.0) * 0.72, 1.0));
        vec3 worldNormal = normalize(vec3(nLocal.x, nLocal.z, nLocal.y));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, worldNormal), 0.0), 3.5);
        fresnel = clamp(0.08 + fresnel * 0.88, 0.0, 1.0);

        // Animated bottom sunlight caustics shimmering through flowing water
        vec2 cUv = tiledUv * 1.8 - flowVec * uTime * 0.28 + worldNormal.xz * 0.35;
        float caust = pow(texture2D(uRippleMap, cUv).a, 3.2) * 1.45;

        // Edge & waterfall splash aerated white foam
        float weirDist = length(vec2((vUv.x - 0.045) * 3.2, vUv.y - 0.5));
        float splashFoam = smoothstep(0.46, 0.06, weirDist) * (0.55 + 0.45 * rip.a);
        float curbFoam = smoothstep(0.07, 0.0, min(vUv.y, 1.0 - vUv.y)) * 0.28 * rip.a;
        float foam = clamp(splashFoam + curbFoam, 0.0, 1.0);

        // Specular sun glint across advected ripples
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(worldNormal, halfVec), 0.0), 96.0) * 2.4;

        vec3 waterBody = mix(uDeepColor, uShallowColor, 0.45 + 0.35 * rip.a) + uSunColor * caust * 0.32;
        vec3 reflCol = mix(uSkyColor * 0.72, uSunColor * 0.9, 0.25);
        vec3 finalCol = mix(waterBody, reflCol, fresnel) + uSunColor * spec;
        finalCol = mix(finalCol, vec3(0.94, 0.97, 0.99), foam * 0.82);

        float alpha = clamp(0.8 + fresnel * 0.16 + foam * 0.2, 0.0, 0.98);
        gl_FragColor = vec4(finalCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const waterSurface = new THREE.Mesh(new THREE.PlaneGeometry(lenX, widZ, 72, 16), flowmapWaterMat);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.set(cx, baseY + 0.53, cz);
  waterSurface.userData.noAO = true;
  pondGroup.add(waterSurface);

  // Shimmering Vertical Waterfall Curtain Sheet pouring from Bronze Blade into Pond!
  const waterfallMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: waterUniforms.uTime,
      uRippleMap: { value: rippleTex },
      uSkyColor: waterUniforms.uSkyColor,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        // Parabolic forward curve of falling water curtain
        float drop = 1.0 - uv.y;
        pos.z += drop * drop * 0.28;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uRippleMap;
      uniform vec3 uSkyColor;
      varying vec2 vUv;
      void main() {
        vec2 fUv = vec2(vUv.x * 2.2, vUv.y * 1.6 + uTime * 2.4);
        float streak = texture2D(uRippleMap, fUv).a;
        float streak2 = texture2D(uRippleMap, fUv * 1.7 + vec2(0.3, uTime * 1.3)).a;
        float foamBottom = smoothstep(0.32, 0.0, vUv.y);
        vec3 col = mix(uSkyColor * 0.85, vec3(0.96, 0.99, 1.0), clamp(streak * 0.65 + foamBottom * 0.75, 0.0, 1.0));
        float edgeFade = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
        float alpha = clamp(0.45 + streak * 0.35 + streak2 * 0.2 + foamBottom * 0.35, 0.0, 0.92) * edgeFade;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const waterfallSheet = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.4, 8, 16), waterfallMat);
  waterfallSheet.rotation.y = Math.PI / 2;
  waterfallSheet.position.set(cx - lenX * 0.5 + 0.92, baseY + 1.22, cz);
  waterfallSheet.userData.noAO = true;
  pondGroup.add(waterfallSheet);

  scene.add(pondGroup);

  return {
    update(elapsed, sunDir, isNight) {
      waterUniforms.uTime.value = elapsed;
      if (sunDir) waterUniforms.uSunDir.value.copy(sunDir);
      waterUniforms.uSkyColor.value.setHex(isNight ? 0x243854 : 0x9cd2f7);
      waterUniforms.uSunColor.value.setHex(isNight ? 0xffc878 : 0xffe4b8);
    },
  };
}

// ============================================================================
// 4. DEPTH-BUFFER SOFT PARTICLES (Waterfall Mist, Sunlit Dust Motes & Pooja Wisps)
// ============================================================================
export function buildSoftParticles(scene, home, depthTexture) {
  const particleUniforms = {
    uTime: { value: 0 },
    uDepthTex: { value: depthTexture },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uCameraNear: { value: 0.2 },
    uCameraFar: { value: 450.0 },
    uPixelRatio: { value: 1.0 },
    uSunIntensity: { value: 1.0 },
  };

  const softParticleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: particleUniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aMeta; // x: phase, y: speed, z: pointSize, w: softFadeRange
      attribute vec3 aColor;
      attribute float aKind; // 0 = sunlit dust mote, 1 = waterfall mist plume, 2 = pooja incense wisp

      uniform float uTime;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vViewZ;
      varying float vSoftRange;

      void main() {
        vec3 pos = position;
        float ph = aMeta.x * 6.28318;
        float spd = aMeta.y;

        if (aKind < 0.5) {
          // Lazy floating golden sunlight dust motes
          pos.x += sin(uTime * 0.38 * spd + ph) * 0.85;
          pos.y += sin(uTime * 0.26 * spd + ph * 1.4) * 0.55;
          pos.z += cos(uTime * 0.33 * spd + ph * 0.8) * 0.85;
          vAlpha = 0.36 + 0.22 * sin(uTime * 1.4 + ph);
        } else if (aKind < 1.5) {
          // NE Waterfall splash mist rising & drifting Eastward along water rill
          float life = fract(uTime * 0.48 * spd + aMeta.x);
          pos.x += life * 1.85;
          pos.y += sin(life * 3.14159) * 0.95 + life * 0.45;
          pos.z += sin(uTime * 1.8 + ph) * 0.35 * life;
          vAlpha = sin(life * 3.14159) * 0.44;
        } else {
          // Pooja Mandir warm sacred incense / diya shimmer wisps rising gently
          float life = fract(uTime * 0.28 * spd + aMeta.x);
          pos.y += life * 2.4;
          pos.x += sin(life * 5.0 + ph) * 0.22 * life;
          pos.z += cos(life * 4.2 + ph) * 0.22 * life;
          vAlpha = sin(life * 3.14159) * 0.4;
        }

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vViewZ = mvPosition.z; // negative in view space in front of camera
        vSoftRange = aMeta.w;
        vColor = aColor;

        gl_PointSize = clamp((aMeta.z * uPixelRatio * 260.0) / max(-mvPosition.z, 0.5), 2.0, 96.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <packing>

      uniform sampler2D uDepthTex;
      uniform vec2 uResolution;
      uniform float uCameraNear;
      uniform float uCameraFar;
      uniform float uSunIntensity;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vViewZ;
      varying float vSoftRange;

      void main() {
        // Soft radial Gaussian particle sprite (zero square quad edges)
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        float radial = pow(1.0 - r2, 2.2);

        // Depth-buffer soft particle intersection fade!
        vec2 screenUV = clamp(gl_FragCoord.xy / uResolution, 0.001, 0.999);
        float rawSceneDepth = texture2D(uDepthTex, screenUV).x;
        float sceneViewZ = perspectiveDepthToViewZ(rawSceneDepth, uCameraNear, uCameraFar);
        // Both vViewZ and sceneViewZ are negative; scene is behind particle when sceneViewZ < vViewZ
        float depthDiff = vViewZ - sceneViewZ;
        float softFade = smoothstep(0.0, vSoftRange, depthDiff);

        // Also gently fade when very close to camera lens
        float nearLensFade = smoothstep(0.4, 2.2, -vViewZ);

        float finalAlpha = radial * vAlpha * softFade * nearLensFade * uSunIntensity;
        if (finalAlpha < 0.003) discard;

        gl_FragColor = vec4(vColor * finalAlpha, finalAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const positions = [];
  const metas = [];
  const colors = [];
  const kinds = [];
  let s = 17;

  const addParticle = (x, y, z, size, softRange, r, g, b, kind, speed = 1.0) => {
    s++;
    positions.push(x, y, z);
    metas.push(seeded(s * 1.9), speed * (0.75 + seeded(s * 3.1) * 0.55), size, softRange);
    colors.push(r, g, b);
    kinds.push(kind);
  };

  // 1) 75 Waterfall Mist & Cool Spray Soft Particles at NE Water Rill Cascade (X = -11.7, Y = 0.95, Z = -13.46)
  for (let i = 0; i < 75; i++) {
    addParticle(
      -11.75 + (seeded(i * 2.1) - 0.5) * 0.45,
      0.92 + seeded(i * 4.3) * 0.35,
      -13.46 + (seeded(i * 6.7) - 0.5) * 1.05,
      1.15 + seeded(i * 8.1) * 0.85,
      1.15,
      0.78,
      0.91,
      0.98,
      1,
      1.05
    );
  }

  // 2) 150 Sunlit Floating Golden Dust Motes in Ground 715 sq.ft. Hall + Curved NW Corner + Outside Stairs
  for (let i = 0; i < 150; i++) {
    addParticle(
      -15.5 + seeded(i * 3.7) * 26.0,
      LEVELS.groundY + 1.4 + seeded(i * 5.3) * 7.8,
      -11.0 + seeded(i * 7.9) * 21.0,
      0.22 + seeded(i * 9.1) * 0.24,
      1.35,
      1.0,
      0.84,
      0.56,
      0,
      0.9
    );
  }

  // 3) 140 Sunlit Floating Golden Dust Motes across 1st-Floor 2BHK Living, Balcony & Bedrooms
  for (let i = 0; i < 140; i++) {
    addParticle(
      -16.0 + seeded((i + 200) * 3.3) * 31.0,
      LEVELS.firstY + 1.5 + seeded((i + 200) * 5.9) * 7.6,
      -13.5 + seeded((i + 200) * 7.1) * 24.0,
      0.22 + seeded((i + 200) * 8.7) * 0.22,
      1.35,
      1.0,
      0.85,
      0.58,
      0,
      0.85
    );
  }

  // 4) 35 Warm Sacred Incense / Diya Shimmer Soft Particles in 1st-Floor NE Pooja Zone
  for (let i = 0; i < 35; i++) {
    addParticle(
      5.05 + (seeded(i * 4.7) - 0.5) * 0.45,
      LEVELS.firstY + 2.95,
      -10.3 + (seeded(i * 6.3) - 0.5) * 1.6,
      0.72 + seeded(i * 2.9) * 0.48,
      0.85,
      1.0,
      0.76,
      0.46,
      2,
      0.95
    );
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("aMeta", new THREE.Float32BufferAttribute(metas, 4));
  geom.setAttribute("aColor", new THREE.Float32BufferAttribute(colors, 3));
  geom.setAttribute("aKind", new THREE.Float32BufferAttribute(kinds, 1));

  const points = new THREE.Points(geom, softParticleMat);
  points.frustumCulled = false;
  points.userData.noAO = true;
  scene.add(points);

  const drawSize = new THREE.Vector2();
  return {
    points,
    update(elapsed, renderer, camera, isNight) {
      particleUniforms.uTime.value = elapsed;
      renderer.getDrawingBufferSize(drawSize);
      particleUniforms.uResolution.value.copy(drawSize);
      particleUniforms.uPixelRatio.value = renderer.getPixelRatio();
      particleUniforms.uCameraNear.value = camera.near;
      particleUniforms.uCameraFar.value = camera.far;
      particleUniforms.uSunIntensity.value = isNight ? 0.55 : 1.0;
    },
  };
}

// ============================================================================
// 5. VOLUMETRIC GOD RAYS (3D Interior Sunbeam Shafts + Screen-Space Radial Pass)
// ============================================================================
export function buildVolumetricGodRays(scene, home, depthTexture) {
  const beamUniforms = {
    uTime: { value: 0 },
    uDepthTex: { value: depthTexture },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uCameraNear: { value: 0.2 },
    uCameraFar: { value: 450.0 },
    uBeamColor: { value: new THREE.Color(0xffd596) },
    uBeamOpacity: { value: 0.13 },
  };

  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    uniforms: beamUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying float vViewZ;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewZ = mv.z;
        vViewDir = -mv.xyz;
        vViewNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <packing>

      uniform float uTime;
      uniform sampler2D uDepthTex;
      uniform vec2 uResolution;
      uniform float uCameraNear;
      uniform float uCameraFar;
      uniform vec3 uBeamColor;
      uniform float uBeamOpacity;

      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying float vViewZ;
      varying vec3 vWorldPos;

      void main() {
        // View-space Fresnel silhouette softening so light shafts have zero hard polygon edges!
        float ndv = abs(dot(normalize(vViewNormal), normalize(vViewDir)));
        float edgeSoft = pow(ndv, 1.85);

        // Axial fade from bright window aperture (vUv.y = 1) down to floor scatter (vUv.y = 0)
        float lengthFade = smoothstep(0.0, 0.25, vUv.y) * (0.35 + 0.65 * vUv.y);

        // Subtle drifting atmospheric dust streaks inside the volumetric shaft
        float dust = 0.78 + 0.22 * sin(vWorldPos.x * 1.9 + vWorldPos.y * 1.3 - uTime * 0.55)
                                 * cos(vWorldPos.z * 2.1 + uTime * 0.42);

        // Depth-buffer soft intersection fade against floors, walls & furniture!
        vec2 screenUV = clamp(gl_FragCoord.xy / uResolution, 0.001, 0.999);
        float rawDepth = texture2D(uDepthTex, screenUV).x;
        float sceneViewZ = perspectiveDepthToViewZ(rawDepth, uCameraNear, uCameraFar);
        float softHit = smoothstep(0.0, 1.8, vViewZ - sceneViewZ);
        float camDistFade = smoothstep(0.8, 3.6, -vViewZ);

        float alpha = edgeSoft * lengthFade * dust * softHit * camDistFade * uBeamOpacity;
        if (alpha < 0.0015) discard;

        gl_FragColor = vec4(uBeamColor * alpha, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  // Open-ended tapered volumetric shaft cylinder anchored at top aperture (y = 0 -> -1 along local -Y)
  const shaftGeom = new THREE.CylinderGeometry(1.0, 1.65, 1.0, 24, 1, true);
  shaftGeom.translate(0, -0.5, 0);

  const shafts = [];
  function addSunShaft(parent, anchorX, anchorY, anchorZ, radX, radZ, length) {
    const holder = new THREE.Group();
    holder.position.set(anchorX, anchorY, anchorZ);
    const mesh = new THREE.Mesh(shaftGeom, beamMat);
    mesh.scale.set(radX, length, radZ);
    mesh.userData.noAO = true;
    holder.userData.noAO = true;
    holder.add(mesh);
    parent.add(holder);
    shafts.push(holder);
  }

  // Ground Floor Volumetric Shafts (Curved NW Corner Glass, North Panoramic Window & Outside Slatted Stairs)
  addSunShaft(home.floors[0], -14.8, LEVELS.groundY + 8.2, -9.8, 2.2, 1.8, 10.5);
  addSunShaft(home.floors[0], -6.2, LEVELS.groundY + 8.4, -11.6, 2.8, 1.5, 10.5);
  addSunShaft(home.floors[0], -16.8, LEVELS.groundY + 8.4, 7.6, 1.1, 2.4, 9.5);

  // 1st-Floor 2BHK Volumetric Shafts (Curved NW Corner Window & North Panoramic Window)
  addSunShaft(home.floors[1], -14.8, LEVELS.firstY + 8.4, -9.8, 2.3, 1.8, 10.5);
  addSunShaft(home.floors[1], -3.2, LEVELS.firstY + 8.4, -11.6, 2.6, 1.5, 10.5);
  addSunShaft(home.floors[1], -16.8, LEVELS.firstY + 8.4, 6.8, 1.1, 2.4, 9.5);

  const downVec = new THREE.Vector3(0, -1, 0);
  const rayDir = new THREE.Vector3();
  const qTemp = new THREE.Quaternion();
  const drawSize = new THREE.Vector2();

  return {
    update(elapsed, renderer, camera, sunDir, isNight, isGolden) {
      beamUniforms.uTime.value = elapsed;
      renderer.getDrawingBufferSize(drawSize);
      beamUniforms.uResolution.value.copy(drawSize);
      beamUniforms.uCameraNear.value = camera.near;
      beamUniforms.uCameraFar.value = camera.far;

      if (isNight) {
        beamUniforms.uBeamOpacity.value = 0.0;
        return;
      }

      beamUniforms.uBeamColor.value.setHex(isGolden ? 0xffc97d : 0xfff0d4);
      beamUniforms.uBeamOpacity.value = isGolden ? 0.145 : 0.085;

      // Aim every 3D volumetric shaft dynamically along the live incoming solar ray direction!
      rayDir.copy(sunDir).negate();
      // Keep beams slanting inward/downward realistically inside rooms
      rayDir.y = Math.min(-0.42, rayDir.y);
      rayDir.normalize();
      qTemp.setFromUnitVectors(downVec, rayDir);
      for (const s of shafts) {
        s.quaternion.copy(qTemp);
      }
    },
  };
}

// Post-Processing 44-Tap Screen-Space Radial Volumetric God-Rays Pass!
export function createScreenSpaceGodRaysPass(depthTexture) {
  const GodRaysShader = {
    uniforms: {
      tDiffuse: { value: null },
      tDepth: { value: depthTexture },
      uSunScreenPos: { value: new THREE.Vector2(0.5, 0.75) },
      uSunColor: { value: new THREE.Color(0xffcf88) },
      uIntensity: { value: 0.28 },
      uAspect: { value: 1.77 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform sampler2D tDepth;
      uniform vec2 uSunScreenPos;
      uniform vec3 uSunColor;
      uniform float uIntensity;
      uniform float uAspect;

      varying vec2 vUv;

      void main() {
        vec4 baseCol = texture2D(tDiffuse, vUv);
        if (uIntensity <= 0.001) {
          gl_FragColor = baseCol;
          return;
        }

        vec2 delta = (vUv - uSunScreenPos) * (0.92 / 44.0);
        vec2 sampleUv = vUv;
        float illuminationDecay = 1.0;
        vec3 accumRays = vec3(0.0);

        for (int i = 0; i < 44; i++) {
          sampleUv -= delta;
          vec2 clampedUv = clamp(sampleUv, 0.002, 0.998);
          float d = texture2D(tDepth, clampedUv).x;
          // Sky background pixels (d >= 0.9992) act as primary volumetric sun-shaft emitters!
          float isSky = smoothstep(0.9988, 0.9998, d);
          vec2 sunOff = (clampedUv - uSunScreenPos) * vec2(uAspect, 1.0);
          float sunCorona = exp(-dot(sunOff, sunOff) * 3.2);

          vec3 srcCol = texture2D(tDiffuse, clampedUv).rgb;
          float lum = min(2.2, dot(srcCol, vec3(0.2126, 0.7152, 0.0722)));
          float occlusionSample = isSky * (0.35 + 0.65 * sunCorona) * lum;

          accumRays += uSunColor * occlusionSample * illuminationDecay * 0.032;
          illuminationDecay *= 0.962;
        }

        gl_FragColor = vec4(baseCol.rgb + accumRays * uIntensity, baseCol.a);
      }
    `,
  };

  const pass = new ShaderPass(GodRaysShader);
  const sunWorldTemp = new THREE.Vector3();
  const camDirTemp = new THREE.Vector3();

  pass.updateSun = (camera, sunDir, isNight, isGolden) => {
    if (isNight) {
      pass.uniforms.uIntensity.value = 0.0;
      return;
    }
    camera.getWorldDirection(camDirTemp);
    const facing = camDirTemp.dot(sunDir); // -1..+1
    const facingWeight = THREE.MathUtils.smoothstep(facing, -0.15, 0.65);
    if (facingWeight <= 0.002) {
      pass.uniforms.uIntensity.value = 0.0;
      return;
    }

    sunWorldTemp.copy(camera.position).addScaledVector(sunDir, 220.0);
    sunWorldTemp.project(camera);
    pass.uniforms.uSunScreenPos.value.set(sunWorldTemp.x * 0.5 + 0.5, sunWorldTemp.y * 0.5 + 0.5);
    pass.uniforms.uAspect.value = camera.aspect;
    pass.uniforms.uSunColor.value.setHex(isGolden ? 0xffc67a : 0xfff1d6);
    pass.uniforms.uIntensity.value = (isGolden ? 0.42 : 0.24) * facingWeight;
  };

  return pass;
}
