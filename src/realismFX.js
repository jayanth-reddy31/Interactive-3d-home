import * as THREE from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { LEVELS } from "./planData.js";

function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// ============================================================================
// 1. 16-TAP ROTATED VOGEL-DISK SOFT SHADOWS + CONTACT SHADOW DECALS
// ============================================================================
let softShadowChunkInstalled = false;
export function install16TapSoftShadows(enable16Tap = true) {
  if (!enable16Tap || softShadowChunkInstalled) return;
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
  grad.addColorStop(0, "rgba(12, 10, 8, 0.42)");
  grad.addColorStop(0.55, "rgba(12, 10, 8, 0.16)");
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

  for (const [tx, tz, sc] of [
    [-29, 6, 1.18],
    [27, 10, 1.15],
    [-52, 28, 1.28],
    [48, 28, 1.28],
    [-34, -14, 1.2],
    [34, -12, 1.2],
    [0, -38, 1.3],
  ]) {
    addBlob(scene, tx, 0.03, tz, 9.2 * sc, 9.2 * sc);
  }

  addBlob(home.floors[0], -10.8, LEVELS.groundY + 0.03, 15.6, 2.2, 2.2);
  addBlob(home.floors[0], 10.8, LEVELS.groundY + 0.03, 15.6, 2.2, 2.2);
  addBlob(home.floors[2], -2.2, LEVELS.terraceY + 0.06, -13.5, 4.8, 4.8);
}

// ============================================================================
// 2. GPU WIND-ANIMATED INSTANCED FOLIAGE (Aligned to 30' x 40' South-Facing Site)
// ============================================================================
function createSculptedLeafGeometry() {
  const geom = new THREE.PlaneGeometry(0.32, 0.85, 2, 5);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = Math.max(0.0, pos.getY(i) + 0.425);
    const t = THREE.MathUtils.clamp(y / 0.85, 0.0, 1.0);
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

  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  });
  depthMat.customProgramCacheKey = () => "instanced_wind_foliage_depth";
  depthMat.onBeforeCompile = injectWindVertex;

  return { leafMat, depthMat, windUniforms };
}

export function buildInstancedWindFoliage(scene, home, { isMobile = false } = {}) {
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
    if (!specs.length) return null;
    const count = specs.length;
    const geom = leafGeomBase.clone();
    const seeds = new Float32Array(count * 3);
    const mesh = new THREE.InstancedMesh(geom, leafMat, count);
    if (!isMobile) {
      mesh.customDepthMaterial = depthMat;
      mesh.castShadow = true;
    } else {
      mesh.castShadow = false;
    }
    mesh.receiveShadow = !isMobile;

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

  // South front curbside planter bed ornamental grasses (X: -10.0..-3.8 & X: +5.5..+14.1, Z = +22.22)
  const grassStep = isMobile ? 0.95 : 0.58;
  const grassClusterCount = isMobile ? 4 : 7;
  for (let gx = -9.9; gx <= -3.9; gx += grassStep) {
    pushCluster(siteSpecs, gx, 0.92, 22.22, grassClusterCount, 0.24, 0.55, 0.92, 0.38, 1.15);
  }
  for (let gx = 5.6; gx <= 14.0; gx += grassStep) {
    pushCluster(siteSpecs, gx, 0.92, 22.22, grassClusterCount, 0.24, 0.55, 0.92, 0.38, 1.15);
  }
  // Street-tree animated outer canopy leaves
  const treeLeafCount = isMobile ? 36 : 85;
  for (const [tx, tz, sc] of [
    [-29, 6, 1.18],
    [27, 10, 1.15],
    [-52, 28, 1.28],
    [48, 28, 1.28],
    [-34, -14, 1.2],
    [34, -12, 1.2],
    [0, -38, 1.3],
  ]) {
    pushCluster(siteSpecs, tx, 10.0 * sc, tz, treeLeafCount, 4.6 * sc, 1.5 * sc, 2.4 * sc, 0.85, 1.3);
  }
  createInstancedBatch(siteSpecs, scene);

  // Subtle greenery in the Front Balcony planters
  const balconySpecs = [];
  pushCluster(balconySpecs, 4.35, LEVELS.firstY + 1.0, 20.35, isMobile ? 8 : 14, 0.38, 0.62, 0.98, 0.45, 1.1);
  pushCluster(balconySpecs, 11.15, LEVELS.firstY + 1.1, 18.65, isMobile ? 10 : 18, 0.44, 0.68, 1.08, 0.48, 1.1);
  createInstancedBatch(balconySpecs, home.floors[1]);

  return {
    update(elapsed) {
      windUniforms.uWindTime.value = elapsed;
    },
  };
}

// ============================================================================
// 3. DEPTH-BUFFER SOFT PARTICLES (Sunlit Dust Motes & Pooja Incense Shimmer)
// ============================================================================
export function buildSoftParticles(scene, _home, depthTexture, { isMobile = false } = {}) {
  if (isMobile || !depthTexture) {
    return { update() {} };
  }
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
      attribute vec4 aMeta;
      attribute vec3 aColor;
      attribute float aKind;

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
          pos.x += sin(uTime * 0.36 * spd + ph) * 0.75;
          pos.y += sin(uTime * 0.24 * spd + ph * 1.4) * 0.5;
          pos.z += cos(uTime * 0.31 * spd + ph * 0.8) * 0.75;
          vAlpha = 0.28 + 0.18 * sin(uTime * 1.3 + ph);
        } else {
          float life = fract(uTime * 0.26 * spd + aMeta.x);
          pos.y += life * 2.2;
          pos.x += sin(life * 5.0 + ph) * 0.2 * life;
          pos.z += cos(life * 4.2 + ph) * 0.2 * life;
          vAlpha = sin(life * 3.14159) * 0.36;
        }

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vViewZ = mvPosition.z;
        vSoftRange = aMeta.w;
        vColor = aColor;

        gl_PointSize = clamp((aMeta.z * uPixelRatio * 240.0) / max(-mvPosition.z, 0.5), 2.0, 84.0);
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
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        float radial = pow(1.0 - r2, 2.2);

        vec2 screenUV = clamp(gl_FragCoord.xy / uResolution, 0.001, 0.999);
        float rawSceneDepth = texture2D(uDepthTex, screenUV).x;
        float sceneViewZ = perspectiveDepthToViewZ(rawSceneDepth, uCameraNear, uCameraFar);
        float depthDiff = vViewZ - sceneViewZ;
        float softFade = smoothstep(0.0, vSoftRange, depthDiff);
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

  // Ground Floor Large Open Hall (X: -11..+11, Z: -7..+16)
  for (let i = 0; i < 110; i++) {
    addParticle(
      -10.5 + seeded(i * 3.7) * 21.0,
      LEVELS.groundY + 1.5 + seeded(i * 5.3) * 7.5,
      -7.0 + seeded(i * 7.9) * 22.5,
      0.2 + seeded(i * 9.1) * 0.2,
      1.35,
      1.0,
      0.85,
      0.58,
      0,
      0.85
    );
  }

  // First Floor Living, Dining & Bedrooms (X: -11..+11, Z: -15..+16)
  for (let i = 0; i < 120; i++) {
    addParticle(
      -11.0 + seeded((i + 200) * 3.3) * 22.0,
      LEVELS.firstY + 1.5 + seeded((i + 200) * 5.9) * 7.5,
      -15.0 + seeded((i + 200) * 7.1) * 30.5,
      0.2 + seeded((i + 200) * 8.7) * 0.2,
      1.35,
      1.0,
      0.86,
      0.6,
      0,
      0.82
    );
  }

  // Pooja Room warm diya incense wisps (X = +10.8, Z = -4.5)
  for (let i = 0; i < 26; i++) {
    addParticle(
      10.85 + (seeded(i * 4.7) - 0.5) * 0.4,
      LEVELS.firstY + 2.95,
      -4.5 + (seeded(i * 6.3) - 0.5) * 1.4,
      0.65 + seeded(i * 2.9) * 0.45,
      0.85,
      1.0,
      0.76,
      0.46,
      2,
      0.9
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
      particleUniforms.uSunIntensity.value = isNight ? 0.5 : 1.0;
    },
  };
}

// ============================================================================
// 4. VOLUMETRIC GOD RAYS (Aligned to South & East Windows of 25' x 35' Home)
// ============================================================================
export function buildVolumetricGodRays(_scene, home, depthTexture, { isMobile = false } = {}) {
  if (isMobile || !depthTexture) {
    return { update() {} };
  }
  const beamUniforms = {
    uTime: { value: 0 },
    uDepthTex: { value: depthTexture },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uCameraNear: { value: 0.2 },
    uCameraFar: { value: 450.0 },
    uBeamColor: { value: new THREE.Color(0xffd596) },
    uBeamOpacity: { value: 0.12 },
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
        float ndv = abs(dot(normalize(vViewNormal), normalize(vViewDir)));
        float edgeSoft = pow(ndv, 1.85);
        float lengthFade = smoothstep(0.0, 0.25, vUv.y) * (0.35 + 0.65 * vUv.y);
        float dust = 0.78 + 0.22 * sin(vWorldPos.x * 1.9 + vWorldPos.y * 1.3 - uTime * 0.55)
                                 * cos(vWorldPos.z * 2.1 + uTime * 0.42);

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

  const shaftGeom = new THREE.CylinderGeometry(1.0, 1.6, 1.0, 24, 1, true);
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

  // Ground Floor South & East Window Sun Shafts
  addSunShaft(home.floors[0], 7.4, LEVELS.groundY + 7.6, 16.4, 2.0, 1.4, 10.0);
  addSunShaft(home.floors[0], 11.4, LEVELS.groundY + 8.0, -1.5, 1.4, 2.2, 10.0);

  // First Floor South Balcony Glass & Bedroom 2 South Window Sun Shafts
  addSunShaft(home.floors[1], 7.2, LEVELS.firstY + 8.0, 16.4, 2.2, 1.5, 10.0);
  addSunShaft(home.floors[1], -6.4, LEVELS.firstY + 8.0, 16.4, 1.8, 1.4, 10.0);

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
      beamUniforms.uBeamOpacity.value = isGolden ? 0.13 : 0.075;

      rayDir.copy(sunDir).negate();
      rayDir.y = Math.min(-0.45, rayDir.y);
      rayDir.normalize();
      qTemp.setFromUnitVectors(downVec, rayDir);
      for (const s of shafts) {
        s.quaternion.copy(qTemp);
      }
    },
  };
}

export function createScreenSpaceGodRaysPass(depthTexture) {
  const GodRaysShader = {
    uniforms: {
      tDiffuse: { value: null },
      tDepth: { value: depthTexture },
      uSunScreenPos: { value: new THREE.Vector2(0.5, 0.75) },
      uSunColor: { value: new THREE.Color(0xffcf88) },
      uIntensity: { value: 0.26 },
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
    const facing = camDirTemp.dot(sunDir);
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
    pass.uniforms.uIntensity.value = (isGolden ? 0.38 : 0.22) * facingWeight;
  };

  return pass;
}
