import * as THREE from "three";

export const IS_MOBILE_GPU =
  typeof window !== "undefined" &&
  (window.matchMedia("(max-width: 960px)").matches ||
    window.matchMedia("(pointer: coarse)").matches ||
    (typeof navigator !== "undefined" && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4));

// World-space UV BoxGeometry: 1x1x1 segments on mobile (80% fewer triangles), adaptive subdivisions on desktop
export function worldBoxGeometry(w, h, d, scaleU = 4.0, scaleV = scaleU) {
  const sx = IS_MOBILE_GPU ? 1 : Math.min(5, Math.max(1, Math.round(w / 4.0)));
  const sy = IS_MOBILE_GPU ? 1 : Math.min(4, Math.max(1, Math.round(h / 3.5)));
  const sz = IS_MOBILE_GPU ? 1 : Math.min(5, Math.max(1, Math.round(d / 4.0)));
  const geom = new THREE.BoxGeometry(w, h, d, sx, sy, sz);
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    let u = 0;
    let v = 0;
    if (nx > 0.5) {
      u = (z + d * 0.5) / scaleU;
      v = (y + h * 0.5) / scaleV;
    } else if (ny > 0.5) {
      u = (x + w * 0.5) / scaleU;
      v = (z + d * 0.5) / scaleV;
    } else {
      u = (x + w * 0.5) / scaleU;
      v = (y + h * 0.5) / scaleV;
    }
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geom;
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function toTex(canvas, isColor, maxAniso, repeat = true) {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = maxAniso;
  return tex;
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// Converts a grayscale height canvas into a true Tangent-Space RGB Normal Map
// using wrap-around Sobel filtering so grazing light catches tactile 3D surface relief!
function heightToNormalTex(heightCanvas, strength = 2.5, maxAniso = 8) {
  const W = heightCanvas.width;
  const H = heightCanvas.height;
  const src = heightCanvas.getContext("2d").getImageData(0, 0, W, H).data;
  const [nc, nctx] = makeCanvas(W, H);
  const out = nctx.createImageData(W, H);
  const dst = out.data;

  const hAt = (x, y) => {
    const wx = (x + W) % W;
    const wy = (y + H) % H;
    return src[(wy * W + wx) * 4] / 255.0;
  };

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const tl = hAt(x - 1, y - 1);
      const t = hAt(x, y - 1);
      const tr = hAt(x + 1, y - 1);
      const l = hAt(x - 1, y);
      const r = hAt(x + 1, y);
      const bl = hAt(x - 1, y + 1);
      const b = hAt(x, y + 1);
      const br = hAt(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = dY * strength; // Canvas Y goes down, UV V goes up
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * W + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nctx.putImageData(out, 0, 0);
  return toTex(nc, false, maxAniso, true);
}

export function createMaterialLibrary(renderer, { isMobile = IS_MOBILE_GPU } = {}) {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), isMobile ? 2 : 8);
  const TEX_SZ = isMobile ? 256 : 512;

  // 1. TACTILE HAND-MOLDED KILN TERRACOTTA BRICK (Deep mortar grooves + pitted clay pores)
  const brickMaps = (() => {
    const W = TEX_SZ, H = TEX_SZ;
    const [colC, col] = makeCanvas(W, H);
    const [hgtC, hgt] = makeCanvas(W, H);
    const [rghC, rgh] = makeCanvas(W, H);

    // Sandy recessed mortar bed
    col.fillStyle = "#b4a390";
    col.fillRect(0, 0, W, H);
    hgt.fillStyle = "#1a1a1a";
    hgt.fillRect(0, 0, W, H);
    rgh.fillStyle = "#f2f2f2";
    rgh.fillRect(0, 0, W, H);

    // Coarse mortar sand grit
    for (let i = 0; i < 2500; i++) {
      const x = hash(i * 2.3) * W;
      const y = hash(i * 5.7) * H;
      const g = 18 + Math.round(hash(i * 9.1) * 32);
      hgt.fillStyle = `rgb(${g},${g},${g})`;
      hgt.fillRect(x, y, 2, 2);
    }

    const rows = 12;
    const cols = 4;
    const rowH = H / rows;
    const colW = W / cols;
    const mortar = 5;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const seed = r * 31 + c * 17;
        const bx = c * colW + offset + mortar * 0.5;
        const by = r * rowH + mortar * 0.5;
        const bw = colW - mortar;
        const bh = rowH - mortar;

        const hueShift = (hash(seed) - 0.5) * 18;
        const lumShift = (hash(seed + 5) - 0.5) * 20;
        const R = Math.min(228, Math.max(122, Math.round(176 + hueShift + lumShift)));
        const G = Math.min(142, Math.max(54, Math.round(86 + lumShift * 0.6)));
        const B = Math.min(115, Math.max(38, Math.round(61 + lumShift * 0.45)));

        const grad = col.createLinearGradient(bx, by, bx, by + bh);
        grad.addColorStop(0, `rgb(${R + 11},${G + 7},${B + 5})`);
        grad.addColorStop(1, `rgb(${R - 13},${G - 8},${B - 6})`);
        col.fillStyle = grad;
        col.fillRect(bx, by, bw, bh);

        // Beveled brick shoulder + raised clay face in heightmap
        hgt.fillStyle = "#8c8c8c";
        hgt.fillRect(bx, by, bw, bh);
        const baseH = 195 + Math.round(hash(seed + 9) * 38);
        hgt.fillStyle = `rgb(${baseH},${baseH},${baseH})`;
        hgt.fillRect(bx + 2, by + 2, bw - 4, bh - 4);

        // Kiln pits, wire-cut drag lines & mineral flecks
        for (let s = 0; s < 55; s++) {
          const sx = bx + 2 + hash(seed + s * 3.1) * (bw - 4);
          const sy = by + 2 + hash(seed + s * 7.7 + 1) * (bh - 4);
          const pit = hash(seed + s) > 0.45;
          col.fillStyle = pit ? "rgba(38,14,7,0.18)" : "rgba(244,202,172,0.13)";
          col.fillRect(sx, sy, 3 + (s % 3), 2);
          const ph = pit ? baseH - 55 : Math.min(255, baseH + 22);
          hgt.fillStyle = `rgb(${ph},${ph},${ph})`;
          hgt.fillRect(sx, sy, 3, 2);
        }

        const rv = 178 + Math.round(hash(seed + 13) * 48);
        rgh.fillStyle = `rgb(${rv},${rv},${rv})`;
        rgh.fillRect(bx, by, bw, bh);
      }
    }
    return {
      map: toTex(colC, true, maxAniso),
      normalMap: heightToNormalTex(hgtC, 2.8, maxAniso),
      roughnessMap: toTex(rghC, false, maxAniso),
    };
  })();

  // 2. HAND-TROWELED LIME PLASTER / MICRO-CEMENT (Tactile plaster grain & trowel sweeps)
  let sharedPlasterNormal = null;
  let sharedPlasterRough = null;
  let sharedPlasterHeight = null;
  function ensurePlasterRelief() {
    if (sharedPlasterNormal) return;
    const W = TEX_SZ, H = TEX_SZ;
    const [hgtC, hgt] = makeCanvas(W, H);
    const [rghC, rgh] = makeCanvas(W, H);
    hgt.fillStyle = "#808080";
    hgt.fillRect(0, 0, W, H);
    rgh.fillStyle = "#d6d6d6";
    rgh.fillRect(0, 0, W, H);

    // Sweeping artisanal trowel arcs
    const arcCount = isMobile ? 110 : 240;
    for (let i = 0; i < arcCount; i++) {
      const x = hash(i * 4.1) * W;
      const y = hash(i * 8.3) * H;
      const rad = (18 + hash(i * 2.9) * 52) * (W / 512);
      const v = 112 + Math.round((hash(i * 6.7) - 0.5) * 48);
      hgt.strokeStyle = `rgba(${v},${v},${v},0.35)`;
      hgt.lineWidth = (5 + hash(i) * 9) * (W / 512);
      hgt.beginPath();
      hgt.arc(x, y, rad, hash(i * 3) * Math.PI, (hash(i * 3) + 0.85) * Math.PI);
      hgt.stroke();

      const rv = 195 + Math.round((hash(i * 5.3) - 0.5) * 45);
      rgh.fillStyle = `rgba(${rv},${rv},${rv},0.24)`;
      rgh.beginPath();
      rgh.arc(x, y, rad * 0.7, 0, Math.PI * 2);
      rgh.fill();
    }
    // Fine mineral sand grain pores
    const grainCount = isMobile ? 1400 : 4500;
    for (let g = 0; g < grainCount; g++) {
      const gx = hash(g * 1.7) * W;
      const gy = hash(g * 3.9) * H;
      const gv = 105 + Math.round(hash(g * 7.1) * 50);
      hgt.fillStyle = `rgb(${gv},${gv},${gv})`;
      hgt.fillRect(gx, gy, 2, 2);
    }
    sharedPlasterNormal = heightToNormalTex(hgtC, 1.35, maxAniso);
    sharedPlasterRough = toTex(rghC, false, maxAniso);
    sharedPlasterHeight = toTex(hgtC, false, maxAniso);
  }
  ensurePlasterRelief();

  // World-Space 3-Axis Triplanar PBR + Triplanar Vertex Displacement Shader Hook!
  // On mobile GPUs, returns fast native MeshStandardMaterial directly (worldBoxGeometry already provides world-space UVs!),
  // cutting fragment texture fetches 3x (9 -> 3) and eliminating custom vertex texture lookups.
  function enableTriplanarAndDisplacement(mat, keyId, { triScale = 0.22, dispMap = null, dispAmp = 0.035, dispBias = -0.78 } = {}) {
    if (isMobile) return mat;
    mat.customProgramCacheKey = () => `triplanar_disp_${keyId}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTriScale = { value: triScale };
      shader.uniforms.uDispAmp = { value: dispMap ? dispAmp : 0.0 };
      shader.uniforms.uDispBias = { value: dispBias };
      shader.uniforms.uTriDispMap = { value: dispMap || sharedPlasterHeight };

      shader.vertexShader =
        `
        varying vec3 vTriWorldPos;
        varying vec3 vTriWorldNormal;
        uniform float uTriScale;
        uniform float uDispAmp;
        uniform float uDispBias;
        uniform sampler2D uTriDispMap;
        ` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        `
        #include <beginnormal_vertex>
        vec3 triObjN = objectNormal;
        #ifdef USE_INSTANCING
          triObjN = mat3(instanceMatrix) * triObjN;
        #endif
        vTriWorldNormal = normalize(mat3(modelMatrix) * triObjN);
        `
      );

      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
        #include <begin_vertex>
        vec4 triWP0 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          triWP0 = instanceMatrix * triWP0;
        #endif
        triWP0 = modelMatrix * triWP0;
        if (uDispAmp > 0.0001) {
          vec3 wDispB = pow(abs(vTriWorldNormal), vec3(6.0));
          wDispB /= max(wDispB.x + wDispB.y + wDispB.z, 0.0001);
          vec3 dCoord = triWP0.xyz * uTriScale;
          float dhX = texture2D(uTriDispMap, dCoord.zy).r;
          float dhY = texture2D(uTriDispMap, dCoord.xz).r;
          float dhZ = texture2D(uTriDispMap, dCoord.xy).r;
          float dVal = (dhX * wDispB.x + dhY * wDispB.y + dhZ * wDispB.z) + uDispBias;
          transformed += normalize(objectNormal) * (dVal * uDispAmp);
        }
        vec4 triWP1 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          triWP1 = instanceMatrix * triWP1;
        #endif
        vTriWorldPos = (modelMatrix * triWP1).xyz;
        `
      );

      shader.fragmentShader =
        `
        varying vec3 vTriWorldPos;
        varying vec3 vTriWorldNormal;
        uniform float uTriScale;
        ` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        #ifdef USE_MAP
          vec3 triB = pow(abs(normalize(vTriWorldNormal)), vec3(6.0));
          triB /= max(triB.x + triB.y + triB.z, 0.0001);
          vec3 triCoord = vTriWorldPos * uTriScale;
          vec4 cX = texture2D(map, triCoord.zy);
          vec4 cY = texture2D(map, triCoord.xz);
          vec4 cZ = texture2D(map, triCoord.xy);
          vec4 sampledDiffuseColor = cX * triB.x + cY * triB.y + cZ * triB.z;
          diffuseColor *= sampledDiffuseColor;
        #endif
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `
        float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
          vec3 rTriB = pow(abs(normalize(vTriWorldNormal)), vec3(6.0));
          rTriB /= max(rTriB.x + rTriB.y + rTriB.z, 0.0001);
          vec3 rCoord = vTriWorldPos * uTriScale;
          float rgX = texture2D(roughnessMap, rCoord.zy).g;
          float rgY = texture2D(roughnessMap, rCoord.xz).g;
          float rgZ = texture2D(roughnessMap, rCoord.xy).g;
          roughnessFactor *= (rgX * rTriB.x + rgY * rTriB.y + rgZ * rTriB.z);
        #endif
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `
        #if defined(USE_NORMALMAP_TANGENTSPACE)
          vec3 nTriB = pow(abs(normalize(vTriWorldNormal)), vec3(6.0));
          nTriB /= max(nTriB.x + nTriB.y + nTriB.z, 0.0001);
          vec3 nCoord = vTriWorldPos * uTriScale;
          vec3 tnX = texture2D(normalMap, nCoord.zy).xyz * 2.0 - 1.0;
          vec3 tnY = texture2D(normalMap, nCoord.xz).xyz * 2.0 - 1.0;
          vec3 tnZ = texture2D(normalMap, nCoord.xy).xyz * 2.0 - 1.0;
          tnX.xy *= normalScale;
          tnY.xy *= normalScale;
          tnZ.xy *= normalScale;
          vec3 wnBase = normalize(vTriWorldNormal);
          vec3 wnX = vec3(0.0, tnX.y, tnX.x);
          vec3 wnY = vec3(tnY.x, 0.0, tnY.y);
          vec3 wnZ = vec3(tnZ.x, tnZ.y, 0.0);
          vec3 triWorldN = normalize(wnBase + wnX * nTriB.x + wnY * nTriB.y + wnZ * nTriB.z);
          normal = normalize((viewMatrix * vec4(triWorldN, 0.0)).xyz) * faceDirection;
        #endif
        `
      );
    };
    return mat;
  }

  function buildTactilePlasterMat(baseRgb, variance = 13, normalStrength = 0.75, roughness = 0.84) {
    const S = TEX_SZ;
    const [c, ctx] = makeCanvas(S, S);
    ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
    ctx.fillRect(0, 0, S, S);
    const blobs = isMobile ? 350 : 900;
    for (let i = 0; i < blobs; i++) {
      const x = hash(i * 3.3) * S;
      const y = hash(i * 7.7) * S;
      const r = (10 + hash(i * 2.1) * 34) * (S / 512);
      const d = (hash(i * 11.3) - 0.5) * variance;
      ctx.fillStyle = `rgba(${Math.round(baseRgb[0] + d)},${Math.round(baseRgb[1] + d)},${Math.round(baseRgb[2] + d)},0.22)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return new THREE.MeshStandardMaterial({
      map: toTex(c, true, maxAniso),
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(normalStrength, normalStrength),
      roughnessMap: sharedPlasterRough,
      roughness,
      metalness: 0.01,
    });
  }

  // 3. DEEP-PORE BRUSHED BURMESE TEAK & CARVED FLUTED WALNUT
  function buildWoodMaps(baseHex, darkHex, fluted = false) {
    const W = TEX_SZ, H = TEX_SZ;
    const [colC, col] = makeCanvas(W, H);
    const [hgtC, hgt] = makeCanvas(W, H);
    col.fillStyle = baseHex;
    col.fillRect(0, 0, W, H);
    hgt.fillStyle = "#b0b0b0";
    hgt.fillRect(0, 0, W, H);

    // Rich wood fibers & open timber pores
    for (let i = 0; i < 520; i++) {
      const y = hash(i * 3.1) * H;
      const h = 1 + hash(i * 7.3) * 3.5;
      col.fillStyle = i % 2 === 0 ? darkHex : "rgba(255,222,180,0.1)";
      col.globalAlpha = 0.1 + hash(i * 1.9) * 0.18;
      col.fillRect(0, y, W, h);

      const hv = i % 2 === 0 ? 130 : 200;
      hgt.fillStyle = `rgba(${hv},${hv},${hv},0.35)`;
      hgt.fillRect(0, y, W, Math.max(1, h * 0.7));
    }
    col.globalAlpha = 1;

    // Fine open-pore wood vessel ticks
    for (let p = 0; p < 1400; p++) {
      const px = hash(p * 5.1) * W;
      const py = hash(p * 2.7) * H;
      col.fillStyle = "rgba(24,10,3,0.22)";
      col.fillRect(px, py, 9 + (p % 8), 1.3);
      hgt.fillStyle = "#525252";
      hgt.fillRect(px, py, 8, 1.4);
    }

    const planks = fluted ? 16 : 4;
    const pw = W / planks;
    for (let p = 0; p < planks; p++) {
      const x = p * pw;
      if (fluted) {
        const g = col.createLinearGradient(x, 0, x + pw, 0);
        g.addColorStop(0, "rgba(18,8,3,0.46)");
        g.addColorStop(0.38, "rgba(255,224,185,0.12)");
        g.addColorStop(1, "rgba(14,6,2,0.5)");
        col.fillStyle = g;
        col.fillRect(x, 0, pw, H);

        const bg = hgt.createLinearGradient(x, 0, x + pw, 0);
        bg.addColorStop(0, "#1c1c1c");
        bg.addColorStop(0.5, "#f4f4f4");
        bg.addColorStop(1, "#1c1c1c");
        hgt.fillStyle = bg;
        hgt.fillRect(x, 0, pw, H);
      } else {
        col.fillStyle = "rgba(22,10,4,0.38)";
        col.fillRect(x, 0, 2.5, H);
        hgt.fillStyle = "#222222";
        hgt.fillRect(x, 0, 3.5, H);
      }
    }
    return {
      map: toTex(colC, true, maxAniso),
      normalMap: heightToNormalTex(hgtC, fluted ? 3.0 : 1.9, maxAniso),
    };
  }
  const teakMaps = buildWoodMaps("#8d532d", "#47230f", false);
  const goldenOakMaps = buildWoodMaps("#ba8349", "#784c1e", true);
  const flutedWalnutMaps = buildWoodMaps("#5a331b", "#261207", true);
  const danceFloorMaps = buildWoodMaps("#c79762", "#885c2e", false);

  // 3B. VEIN-CUT ROMAN TRAVERTINE ARCHITECTURAL CLADDING (Biophilic Curved Modern Facade!)
  const romanTravertineMaps = (() => {
    const W = 512, H = 512;
    const [colC, col] = makeCanvas(W, H);
    const [hgtC, hgt] = makeCanvas(W, H);
    col.fillStyle = "#dfd3be";
    col.fillRect(0, 0, W, H);
    hgt.fillStyle = "#d0d0d0";
    hgt.fillRect(0, 0, W, H);

    // Horizontal sedimentary limestone striations & porous travertine pits
    for (let i = 0; i < 420; i++) {
      const y = hash(i * 2.9) * H;
      const h = 1.5 + hash(i * 6.1) * 5.5;
      const x = hash(i * 4.7) * W * 0.3;
      const w = W * (0.4 + hash(i * 8.3) * 0.6);
      col.fillStyle = i % 3 === 0 ? "rgba(165,146,118,0.22)" : "rgba(250,245,235,0.24)";
      col.fillRect(x, y, w, h);
      const hv = i % 3 === 0 ? 150 : 225;
      hgt.fillStyle = `rgba(${hv},${hv},${hv},0.35)`;
      hgt.fillRect(x, y, w, h * 0.7);
    }
    // Natural travertine linear pores
    for (let p = 0; p < 900; p++) {
      const px = hash(p * 3.7) * W;
      const py = hash(p * 9.1) * H;
      col.fillStyle = "rgba(120,104,82,0.24)";
      col.fillRect(px, py, 8 + (p % 10), 1.8);
      hgt.fillStyle = "#5a5a5a";
      hgt.fillRect(px, py, 7 + (p % 9), 2);
    }
    // Architectural large-format slab reveal joints (4 rows x 2 cols)
    col.strokeStyle = "#b8aa93";
    col.lineWidth = 3;
    hgt.strokeStyle = "#2b2b2b";
    hgt.lineWidth = 4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        col.strokeRect(c * 256 + 1.5, r * 128 + 1.5, 253, 125);
        hgt.strokeRect(c * 256 + 1.5, r * 128 + 1.5, 253, 125);
      }
    }
    return {
      map: toTex(colC, true, maxAniso),
      normalMap: heightToNormalTex(hgtC, 2.1, maxAniso),
      dispMap: toTex(hgtC, false, maxAniso),
    };
  })();

  // 4. HONED VEINED TRAVERTINE STONE TILES (with chiseled pores & crisp grout bevels)
  const creamStoneMaps = (() => {
    const W = 512, H = 512;
    const [colC, col] = makeCanvas(W, H);
    const [hgtC, hgt] = makeCanvas(W, H);
    col.fillStyle = "#eae1d2";
    col.fillRect(0, 0, W, H);
    hgt.fillStyle = "#dadada";
    hgt.fillRect(0, 0, W, H);

    for (let i = 0; i < 240; i++) {
      const x = hash(i * 5) * W;
      const y = hash(i * 11) * H;
      const w = 28 + hash(i * 13) * 130;
      const h = 2 + hash(i) * 5;
      col.fillStyle = i % 2 === 0 ? "rgba(176,156,128,0.16)" : "rgba(255,252,245,0.2)";
      col.fillRect(x, y, w, h);
      const hv = i % 2 === 0 ? 185 : 232;
      hgt.fillStyle = `rgb(${hv},${hv},${hv})`;
      hgt.fillRect(x, y, w * 0.6, h);
    }
    col.strokeStyle = "#bfb39d";
    col.lineWidth = 3.5;
    hgt.strokeStyle = "#3a3a3a";
    hgt.lineWidth = 4;
    for (const t of [0, 256]) {
      col.strokeRect(t + 2, 2, 252, 252);
      col.strokeRect(t + 2, 258, 252, 252);
      hgt.strokeRect(t + 2, 2, 252, 252);
      hgt.strokeRect(t + 2, 258, 252, 252);
    }
    return {
      map: toTex(colC, true, maxAniso),
      normalMap: heightToNormalTex(hgtC, 1.7, maxAniso),
      dispMap: toTex(hgtC, false, maxAniso),
    };
  })();

  // 5. NATURAL SPLIT-CLEFT BLACK KADAPPA SLATE WITH RAISED BRASS INLAY DOTS
  const kadappaMaps = (() => {
    const W = 512, H = 512;
    const [colC, col] = makeCanvas(W, H);
    const [hgtC, hgt] = makeCanvas(W, H);
    col.fillStyle = "#2b2f32";
    col.fillRect(0, 0, W, H);
    hgt.fillStyle = "#a8a8a8";
    hgt.fillRect(0, 0, W, H);

    // Layered natural slate cleft strata
    for (let i = 0; i < 380; i++) {
      const x = hash(i * 4.3) * W;
      const y = hash(i * 8.7) * H;
      const r = 10 + hash(i * 2.1) * 44;
      col.fillStyle = i % 2 === 0 ? "rgba(66,72,76,0.2)" : "rgba(18,21,23,0.24)";
      col.beginPath();
      col.arc(x, y, r, 0, Math.PI * 2);
      col.fill();

      const hv = i % 2 === 0 ? 195 : 132;
      hgt.fillStyle = `rgba(${hv},${hv},${hv},0.28)`;
      hgt.beginPath();
      hgt.arc(x, y, r * 0.85, 0, Math.PI * 2);
      hgt.fill();
    }
    col.strokeStyle = "#171a1b";
    col.lineWidth = 3.5;
    hgt.strokeStyle = "#282828";
    hgt.lineWidth = 4;
    for (const gx of [0, 256]) {
      for (const gy of [0, 256]) {
        col.strokeRect(gx + 1.5, gy + 1.5, 253, 253);
        hgt.strokeRect(gx + 1.5, gy + 1.5, 253, 253);
      }
    }
    for (const ix of [0, 256, 512]) {
      for (const iy of [0, 256, 512]) {
        col.fillStyle = "#ddb054";
        col.beginPath();
        col.arc(ix, iy, 7.5, 0, Math.PI * 2);
        col.fill();
        hgt.fillStyle = "#ffffff";
        hgt.beginPath();
        hgt.arc(ix, iy, 7.5, 0, Math.PI * 2);
        hgt.fill();
      }
    }
    return {
      map: toTex(colC, true, maxAniso),
      normalMap: heightToNormalTex(hgtC, 2.2, maxAniso),
      dispMap: toTex(hgtC, false, maxAniso),
    };
  })();

  // 6. HANDMADE PILLOW-BEVELED ZELLIGE EMERALD CERAMIC TILES
  const emeraldTileMaps = (() => {
    const W = 512, H = 512;
    const [colC, col] = makeCanvas(W, H);
    const [hgtC, hgt] = makeCanvas(W, H);
    col.fillStyle = "#bac4bc";
    col.fillRect(0, 0, W, H);
    hgt.fillStyle = "#222222";
    hgt.fillRect(0, 0, W, H);

    const cols = 12, rows = 4;
    const cw = W / cols, rh = H / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const s = r * 19 + c * 23;
        const gShift = Math.round((hash(s) - 0.5) * 24);
        const tx = c * cw + 2.5, ty = r * rh + 2.5, tw = cw - 5, th = rh - 5;
        col.fillStyle = `rgb(${32 + Math.round(gShift * 0.4)},${90 + gShift},${69 + Math.round(gShift * 0.6)})`;
        col.fillRect(tx, ty, tw, th);

        // Pillow-domed handmade ceramic tile height gradient for realistic glaze reflection!
        const hg = hgt.createRadialGradient(
          tx + tw * 0.5, ty + th * 0.5, 4,
          tx + tw * 0.5, ty + th * 0.5, Math.max(tw, th) * 0.65
        );
        hg.addColorStop(0, "#f5f5f5");
        hg.addColorStop(0.8, "#c8c8c8");
        hg.addColorStop(1, "#686868");
        hgt.fillStyle = hg;
        hgt.fillRect(tx, ty, tw, th);
      }
    }
    return {
      map: toTex(colC, true, maxAniso),
      normalMap: heightToNormalTex(hgtC, 2.4, maxAniso),
    };
  })();

  // 7. TACTILE WOVEN BOUCLÉ / HANDLOOM LINEN FABRIC & BRAIDED JUTE WEAVE NORMAL MAP
  const fabricWeaveNormal = (() => {
    const W = 256, H = 256;
    const [hgtC, hgt] = makeCanvas(W, H);
    hgt.fillStyle = "#606060";
    hgt.fillRect(0, 0, W, H);
    const step = 8;
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const over = ((x / step + y / step) % 2) === 0;
        const v = 185 + Math.round(hash(x * 3 + y * 7) * 55);
        hgt.fillStyle = `rgb(${v},${v},${v})`;
        if (over) {
          hgt.fillRect(x + 1, y + 2, step - 1, step - 4);
        } else {
          hgt.fillRect(x + 2, y + 1, step - 4, step - 1);
        }
      }
    }
    return heightToNormalTex(hgtC, 2.4, maxAniso);
  })();

  function buildWovenFabricMat(hexColor, sheenHex = 0xfff5e8) {
    return new THREE.MeshPhysicalMaterial({
      color: hexColor,
      normalMap: fabricWeaveNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.86,
      metalness: 0.0,
      sheen: 0.85,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(sheenHex),
    });
  }

  // 8. RED OXIDE FLOOR + KOLAM MANDALA LANDING
  const redOxideKolamTex = (() => {
    const W = 512, H = 512;
    const [c, ctx] = makeCanvas(W, H);
    const g = ctx.createRadialGradient(256, 256, 30, 256, 256, 340);
    g.addColorStop(0, "#8f3529");
    g.addColorStop(1, "#6b231a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(248,242,232,0.9)";
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, W - 44, H - 44);
    ctx.strokeRect(32, 32, W - 64, H - 64);

    ctx.save();
    ctx.translate(256, 256);
    for (let p = 0; p < 8; p++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.quadraticCurveTo(38, 86, 0, 148);
      ctx.quadraticCurveTo(-38, 86, 0, 24);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 92, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(250,244,234,0.92)";
    ctx.fill();
    ctx.restore();
    return toTex(c, true, maxAniso, false);
  })();

  const checkerTileTex = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    const n = 4, s = 256 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#e6dccb" : "#262a2c";
        ctx.fillRect(x * s, y * s, s, s);
      }
    }
    return toTex(c, true, maxAniso);
  })();

  // 9. PERFORATED STEEL SECURITY JALI SCREEN (casts real dappled sunlight shadows!)
  const jaliAlphaTex = (() => {
    const W = 512, H = 512;
    const [c, ctx] = makeCanvas(W, H);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    const cols = 14, rows = 14;
    const cw = W / cols, rh = H / rows;
    ctx.fillStyle = "#000000";
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const s = r * 29 + col * 13;
        const padX = cw * (0.21 + hash(s) * 0.05);
        const padY = rh * (0.19 + hash(s + 3) * 0.05);
        ctx.beginPath();
        ctx.roundRect(col * cw + padX, r * rh + padY, cw - padX * 2, rh - padY * 2, 4);
        ctx.fill();
      }
    }
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 20;
    ctx.strokeRect(0, 0, W, H);
    return toTex(c, false, maxAniso);
  })();

  // 10. TANJORE GOLD-LEAF DEITY PAINTING & MODERN ART
  const tanjoreTex = (() => {
    const [c, ctx] = makeCanvas(256, 340);
    ctx.fillStyle = "#173b2a";
    ctx.fillRect(0, 0, 256, 340);
    ctx.strokeStyle = "#e7b94c";
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, 232, 316);
    ctx.fillStyle = "#8a1c1c";
    ctx.beginPath();
    ctx.arc(128, 130, 78, Math.PI, 0);
    ctx.lineTo(206, 290);
    ctx.lineTo(50, 290);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#f4cd68";
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.fillStyle = "#f3c654";
    ctx.beginPath();
    ctx.ellipse(128, 265, 55, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(128, 125, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(110, 110);
    ctx.lineTo(128, 70);
    ctx.lineTo(146, 110);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d9432e";
    ctx.fillRect(102, 148, 52, 98);
    ctx.strokeStyle = "#ffd978";
    ctx.lineWidth = 5;
    ctx.strokeRect(102, 148, 52, 98);
    return toTex(c, true, maxAniso, false);
  })();

  const abstractArtTex = (() => {
    const [c, ctx] = makeCanvas(256, 320);
    ctx.fillStyle = "#b8391e";
    ctx.fillRect(0, 0, 256, 320);
    for (const [col, x, y, w, h] of [
      ["#e09a2b", 28, 30, 195, 90],
      ["#1b3556", 22, 130, 105, 80],
      ["#c94022", 125, 140, 105, 110],
      ["#e7b944", 35, 220, 120, 72],
      ["#254f46", 150, 42, 65, 65],
    ]) {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w, h);
    }
    return toTex(c, true, maxAniso, false);
  })();

    const dhurrieRugTex = (() => {
    const [c, ctx] = makeCanvas(512, 340);
    ctx.fillStyle = "#9c221c";
    ctx.fillRect(0, 0, 512, 340);
    ctx.strokeStyle = "#1c2d42";
    ctx.lineWidth = 22;
    ctx.strokeRect(18, 18, 476, 304);
    ctx.strokeStyle = "#e3c58f";
    ctx.lineWidth = 5;
    ctx.strokeRect(36, 36, 440, 268);
    ctx.fillStyle = "#20334a";
    ctx.beginPath();
    ctx.moveTo(256, 75);
    ctx.lineTo(390, 170);
    ctx.lineTo(256, 265);
    ctx.lineTo(122, 170);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return toTex(c, true, maxAniso, false);
  })();

  // 11. HORIZONTAL TEAK / CEDAR FACADE PLANK CLADDING (Reference Elevation Wood Box & Balcony Soffit)
  const horizTeakMaps = (() => {
    const W = TEX_SZ, H = TEX_SZ;
    const [colC, col] = makeCanvas(W, H);
    const [hgtC, hgt] = makeCanvas(W, H);
    col.fillStyle = "#9d6338";
    col.fillRect(0, 0, W, H);
    hgt.fillStyle = "#d2d2d2";
    hgt.fillRect(0, 0, W, H);

    const planks = 8;
    const ph = H / planks;
    for (let p = 0; p < planks; p++) {
      const py = p * ph;
      const lum = (hash(p * 19.3) - 0.5) * 20;
      const R = Math.round(162 + lum);
      const G = Math.round(104 + lum * 0.65);
      const B = Math.round(60 + lum * 0.42);
      const grad = col.createLinearGradient(0, py, 0, py + ph);
      grad.addColorStop(0, `rgb(${R + 8},${G + 5},${B + 3})`);
      grad.addColorStop(0.88, `rgb(${R - 8},${G - 5},${B - 3})`);
      grad.addColorStop(1, "#381c0b");
      col.fillStyle = grad;
      col.fillRect(0, py, W, ph);

      // Horizontal wood grain streaks
      for (let s = 0; s < 48; s++) {
        const sy = py + 3 + hash(p * 41 + s * 3.7) * (ph - 7);
        const sx = hash(p * 13 + s * 7.1) * W * 0.3;
        const sw = W * (0.45 + hash(s * 5.3) * 0.55);
        col.fillStyle = s % 2 === 0 ? "rgba(62,28,10,0.16)" : "rgba(242,196,148,0.12)";
        col.fillRect(sx, sy, sw, 1.6);
      }

      // Deep tongue-and-groove shadow reveal joint between planks
      col.fillStyle = "#2b1407";
      col.fillRect(0, py, W, 3.5);
      hgt.fillStyle = "#181818";
      hgt.fillRect(0, py, W, 5);
      hgt.fillStyle = "#dfdfdf";
      hgt.fillRect(0, py + 5, W, ph - 6);
    }
    return {
      map: toTex(colC, true, maxAniso),
      normalMap: heightToNormalTex(hgtC, 2.5, maxAniso),
    };
  })();

  // 12. CHARCOAL SPLIT-FACE SLATE LEDGER STONE & WARM ASHLAR STONE CLADDING (Reference Right Facade)
  function buildAshlarStoneMaps(baseRgb, mortarHex, rows = 10, cols = 3, normalStr = 2.6) {
    const W = TEX_SZ, H = TEX_SZ;
    const [colC, col] = makeCanvas(W, H);
    const [hgtC, hgt] = makeCanvas(W, H);
    col.fillStyle = mortarHex;
    col.fillRect(0, 0, W, H);
    hgt.fillStyle = "#1e1e1e";
    hgt.fillRect(0, 0, W, H);

    const rh = H / rows;
    const cw = W / cols;
    const joint = 3.5;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.48);
      for (let c = -1; c <= cols; c++) {
        const seed = r * 37 + c * 23;
        const x = c * cw + off + joint * 0.5;
        const y = r * rh + joint * 0.5;
        const w = cw - joint;
        const h = rh - joint;
        const d = (hash(seed) - 0.5) * 24;
        const R = Math.min(245, Math.max(24, Math.round(baseRgb[0] + d)));
        const G = Math.min(245, Math.max(24, Math.round(baseRgb[1] + d)));
        const B = Math.min(245, Math.max(26, Math.round(baseRgb[2] + d)));
        col.fillStyle = `rgb(${R},${G},${B})`;
        col.fillRect(x, y, w, h);

        const bh = 175 + Math.round(hash(seed + 7) * 58);
        hgt.fillStyle = `rgb(${bh},${bh},${bh})`;
        hgt.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);

        // Natural cleft stone striations
        for (let k = 0; k < 28; k++) {
          const sx = x + 3 + hash(seed + k * 2.9) * (w - 8);
          const sy = y + 2 + hash(seed + k * 6.1) * (h - 4);
          const len = 10 + hash(seed + k) * 32;
          col.fillStyle = k % 2 === 0 ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.08)";
          col.fillRect(sx, sy, Math.min(len, w - 6), 2);
          const kh = k % 2 === 0 ? bh - 34 : Math.min(255, bh + 24);
          hgt.fillStyle = `rgb(${kh},${kh},${kh})`;
          hgt.fillRect(sx, sy, Math.min(len, w - 6), 2);
        }
      }
    }
    return {
      map: toTex(colC, true, maxAniso),
      normalMap: heightToNormalTex(hgtC, normalStr, maxAniso),
      dispMap: toTex(hgtC, false, maxAniso),
    };
  }
  const charcoalSlateMaps = buildAshlarStoneMaps([78, 82, 87], "#2a2d31", 10, 3, 2.8);
  const warmAshlarMaps = buildAshlarStoneMaps([196, 187, 173], "#9e9485", 9, 3, 2.1);

  // 13. FLAMED SPECKLED GREY GRANITE (External Staircase Treads)
  const flamedGraniteMaps = (() => {
    const W = 256, H = 256;
    const [colC, col] = makeCanvas(W, H);
    const [hgtC, hgt] = makeCanvas(W, H);
    col.fillStyle = "#7c8086";
    col.fillRect(0, 0, W, H);
    hgt.fillStyle = "#888888";
    hgt.fillRect(0, 0, W, H);
    for (let i = 0; i < 3600; i++) {
      const x = hash(i * 1.9) * W;
      const y = hash(i * 4.3) * H;
      const v = i % 3 === 0 ? 58 : i % 3 === 1 ? 156 : 112;
      col.fillStyle = `rgba(${v},${v + 2},${v + 4},0.48)`;
      col.fillRect(x, y, 2, 2);
      hgt.fillStyle = `rgb(${v},${v},${v})`;
      hgt.fillRect(x, y, 2, 2);
    }
    return {
      map: toTex(colC, true, maxAniso),
      normalMap: heightToNormalTex(hgtC, 1.5, maxAniso),
    };
  })();

  return {
    brick: new THREE.MeshStandardMaterial({
      map: brickMaps.map,
      normalMap: brickMaps.normalMap,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: brickMaps.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
    }),
    warmPlaster: enableTriplanarAndDisplacement(
      buildTactilePlasterMat([244, 238, 226], 11, 0.72, 0.84),
      "warm_plaster",
      { triScale: 0.2, dispMap: sharedPlasterHeight, dispAmp: 0.015, dispBias: -0.52 }
    ),
    extStoneCreme: enableTriplanarAndDisplacement(
      buildTactilePlasterMat([232, 223, 208], 13, 0.85, 0.76),
      "ext_stone",
      { triScale: 0.2, dispMap: sharedPlasterHeight, dispAmp: 0.02, dispBias: -0.52 }
    ),
    charcoalPlaster: buildTactilePlasterMat([64, 67, 70], 12, 0.85, 0.8),
    concrete: enableTriplanarAndDisplacement(
      buildTactilePlasterMat([150, 152, 148], 22, 1.15, 0.78),
      "concrete",
      { triScale: 0.24, dispMap: sharedPlasterHeight, dispAmp: 0.022, dispBias: -0.52 }
    ),
    sageWall: buildTactilePlasterMat([74, 98, 72], 14, 0.75, 0.82),
    asphalt: enableTriplanarAndDisplacement(
      buildTactilePlasterMat([52, 55, 60], 18, 1.25, 0.92),
      "asphalt",
      { triScale: 0.14, dispMap: sharedPlasterHeight, dispAmp: 0.025, dispBias: -0.5 }
    ),
    lawn: enableTriplanarAndDisplacement(
      buildTactilePlasterMat([64, 96, 50], 18, 1.35, 0.94),
      "lawn",
      { triScale: 0.12, dispMap: sharedPlasterHeight, dispAmp: 0.085, dispBias: -0.5 }
    ),
    templeBorderRed: new THREE.MeshStandardMaterial({
      color: 0x8b1e16,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.62,
    }),
    teak: new THREE.MeshStandardMaterial({
      map: teakMaps.map,
      normalMap: teakMaps.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.4,
      metalness: 0.04,
    }),
    flutedWalnut: new THREE.MeshStandardMaterial({
      map: flutedWalnutMaps.map,
      normalMap: flutedWalnutMaps.normalMap,
      normalScale: new THREE.Vector2(1.65, 1.65),
      roughness: 0.44,
      metalness: 0.05,
    }),
    danceWoodFloor: new THREE.MeshStandardMaterial({
      map: danceFloorMaps.map,
      normalMap: danceFloorMaps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.28,
      metalness: 0.04,
    }),
    creamStoneFloor: enableTriplanarAndDisplacement(
      new THREE.MeshStandardMaterial({
        map: creamStoneMaps.map,
        normalMap: creamStoneMaps.normalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.25,
        metalness: 0.03,
      }),
      "cream_stone",
      { triScale: 0.22, dispMap: creamStoneMaps.dispMap, dispAmp: 0.014, dispBias: -0.86 }
    ),
    kadappaFloor: enableTriplanarAndDisplacement(
      new THREE.MeshStandardMaterial({
        map: kadappaMaps.map,
        normalMap: kadappaMaps.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughness: 0.34,
        metalness: 0.06,
      }),
      "kadappa_slate",
      { triScale: 0.24, dispMap: kadappaMaps.dispMap, dispAmp: 0.022, dispBias: -0.68 }
    ),
    redOxideKolam: new THREE.MeshStandardMaterial({
      map: redOxideKolamTex,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.24,
      metalness: 0.03,
    }),
    redOxidePlain: new THREE.MeshStandardMaterial({
      color: 0x7b2b20,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.27,
      metalness: 0.03,
    }),
    emeraldTile: new THREE.MeshStandardMaterial({
      map: emeraldTileMaps.map,
      normalMap: emeraldTileMaps.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughness: 0.13,
      metalness: 0.08,
    }),
    checkerTile: new THREE.MeshStandardMaterial({
      map: checkerTileTex,
      normalMap: creamStoneMaps.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.32,
    }),
    blackGranite: new THREE.MeshStandardMaterial({
      color: 0x1b1e20,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.16,
      metalness: 0.08,
    }),
    whiteQuartz: new THREE.MeshStandardMaterial({
      color: 0xf3efe8,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.18,
      metalness: 0.04,
    }),
    jaliScreen: new THREE.MeshStandardMaterial({
      color: 0x262422,
      alphaMap: jaliAlphaTex,
      alphaTest: 0.5,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      side: THREE.DoubleSide,
      roughness: 0.48,
      metalness: 0.72,
    }),
    matteBlackMetal: new THREE.MeshStandardMaterial({
      color: 0x1e2023,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.38,
      metalness: 0.86,
    }),
    antiqueBrass: new THREE.MeshStandardMaterial({
      color: 0xd9a94b,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.25,
      metalness: 0.9,
    }),
    bronzeNataraja: new THREE.MeshStandardMaterial({
      color: 0x8f6230,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.32,
      metalness: 0.86,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe2e6ea,
      roughness: 0.13,
      metalness: 0.95,
    }),
    // Single-pass IBL-reflective architectural glass: avoids MeshPhysicalMaterial transmission's extra full-scene render pass!
    glass: new THREE.MeshStandardMaterial({
      color: 0xd9eef5,
      roughness: 0.07,
      metalness: 0.16,
      envMapIntensity: 1.55,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    }),
    mirror: new THREE.MeshStandardMaterial({
      color: 0xebf2f7,
      roughness: 0.03,
      metalness: 0.96,
    }),
    fabricCream: buildWovenFabricMat(0xeee6d7, 0xffffff),
    fabricIndigo: buildWovenFabricMat(0x233b5d, 0x8ab0e6),
    fabricTerracotta: buildWovenFabricMat(0xa13c2b, 0xf2a594),
    fabricOlive: buildWovenFabricMat(0x4f6347, 0xb8cfad),
    wicker: new THREE.MeshStandardMaterial({
      color: 0xb98a52,
      normalMap: fabricWeaveNormal,
      normalScale: new THREE.Vector2(1.8, 1.8),
      roughness: 0.84,
    }),
    juteRug: new THREE.MeshStandardMaterial({
      color: 0xc7ad82,
      normalMap: fabricWeaveNormal,
      normalScale: new THREE.Vector2(1.6, 1.6),
      roughness: 0.94,
    }),
    dhurrieRug: new THREE.MeshStandardMaterial({
      map: dhurrieRugTex,
      normalMap: fabricWeaveNormal,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughness: 0.9,
    }),
    tanjoreArt: new THREE.MeshStandardMaterial({
      map: tanjoreTex,
      roughness: 0.3,
      metalness: 0.38,
    }),
    abstractArt: new THREE.MeshStandardMaterial({
      map: abstractArtTex,
      normalMap: fabricWeaveNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.65,
    }),
    natarajaBackdrop: new THREE.MeshStandardMaterial({
      color: 0xd96b2b,
      normalMap: fabricWeaveNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.58,
      emissive: 0x4a1d06,
      emissiveIntensity: 0.35,
    }),
    warmGlow: new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: 0xffbc58,
      emissiveIntensity: 3.4,
      roughness: 0.16,
    }),
    foliage: new THREE.MeshStandardMaterial({
      color: 0x355e30,
      roughness: 0.76,
    }),
    foliageLight: new THREE.MeshStandardMaterial({
      color: 0x4f7d3e,
      roughness: 0.74,
    }),
    bougainvillea: new THREE.MeshStandardMaterial({
      color: 0xd12349,
      roughness: 0.68,
      emissive: 0x2b030c,
      emissiveIntensity: 0.2,
    }),
    terracottaPot: new THREE.MeshStandardMaterial({
      color: 0xa65336,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.78,
    }),
    carPaint: new THREE.MeshPhysicalMaterial({
      color: 0x283848,
      roughness: 0.22,
      metalness: 0.65,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    }),
    ceramicWhite: new THREE.MeshStandardMaterial({
      color: 0xf7f7f5,
      roughness: 0.14,
      metalness: 0.02,
    }),
    crispWhiteStucco: enableTriplanarAndDisplacement(
      buildTactilePlasterMat([249, 247, 242], 7, 0.58, 0.76),
      "white_stucco",
      { triScale: 0.22, dispMap: sharedPlasterHeight, dispAmp: 0.018, dispBias: -0.52 }
    ),
    coolTerraceTile: enableTriplanarAndDisplacement(
      buildTactilePlasterMat([226, 228, 224], 10, 0.65, 0.72),
      "cool_terrace",
      { triScale: 0.24, dispMap: creamStoneMaps.dispMap, dispAmp: 0.015, dispBias: -0.84 }
    ),
    romanTravertine: enableTriplanarAndDisplacement(
      new THREE.MeshStandardMaterial({
        map: romanTravertineMaps.map,
        normalMap: romanTravertineMaps.normalMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: sharedPlasterRough,
        roughness: 0.48,
        metalness: 0.02,
      }),
      "roman_travertine",
      { triScale: 0.18, dispMap: romanTravertineMaps.dispMap, dispAmp: 0.038, dispBias: -0.82 }
    ),
    chiseledTravertine: enableTriplanarAndDisplacement(
      new THREE.MeshStandardMaterial({
        map: romanTravertineMaps.map,
        normalMap: romanTravertineMaps.normalMap,
        normalScale: new THREE.Vector2(2.1, 2.1),
        roughnessMap: sharedPlasterRough,
        roughness: 0.64,
        metalness: 0.02,
      }),
      "chiseled_travertine",
      { triScale: 0.28, dispMap: romanTravertineMaps.dispMap, dispAmp: 0.085, dispBias: -0.76 }
    ),
    goldenOak: new THREE.MeshStandardMaterial({
      map: goldenOakMaps.map,
      normalMap: goldenOakMaps.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.36,
      metalness: 0.04,
    }),
    champagneBronze: new THREE.MeshStandardMaterial({
      color: 0x3b322a,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.26,
      metalness: 0.88,
    }),
    ledCoveStrip: new THREE.MeshStandardMaterial({
      color: 0xfff8eb,
      emissive: 0xffcc7a,
      emissiveIntensity: 3.2,
      roughness: 0.15,
    }),
    diyaFlame: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xff9d2e,
      emissiveIntensity: 4.8,
      roughness: 0.1,
    }),
    boardFormedConcrete: enableTriplanarAndDisplacement(
      buildTactilePlasterMat([158, 155, 148], 26, 1.35, 0.82),
      "board_concrete",
      { triScale: 0.22, dispMap: romanTravertineMaps.dispMap, dispAmp: 0.032, dispBias: -0.78 }
    ),
    darkBasaltSlate: enableTriplanarAndDisplacement(
      new THREE.MeshStandardMaterial({
        map: kadappaMaps.map,
        normalMap: kadappaMaps.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: sharedPlasterRough,
        roughness: 0.58,
        metalness: 0.08,
      }),
      "dark_basalt",
      { triScale: 0.22, dispMap: kadappaMaps.dispMap, dispAmp: 0.028, dispBias: -0.7 }
    ),
    cortenSteel: new THREE.MeshStandardMaterial({
      color: 0x9c4926,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: sharedPlasterRough,
      roughness: 0.54,
      metalness: 0.68,
    }),
    cortenJaali: new THREE.MeshStandardMaterial({
      color: 0xa64e28,
      alphaMap: jaliAlphaTex,
      alphaTest: 0.5,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      side: THREE.DoubleSide,
      roughness: 0.48,
      metalness: 0.74,
    }),
    // === ELEVATION 4 (USER REFERENCE PHOTO): TERRACOTTA BOX, WHITE PAINTED BRICK & SAND LINEAR BRICK ===
    terracottaBoxRed: enableTriplanarAndDisplacement(
      buildTactilePlasterMat([178, 52, 28], 7, 0.52, 0.72),
      "terracotta_box_red",
      { triScale: 0.24, dispMap: sharedPlasterHeight, dispAmp: 0.015, dispBias: -0.52 }
    ),
    whitePaintedBrick: enableTriplanarAndDisplacement(
      new THREE.MeshStandardMaterial({
        color: 0xf5f3ee,
        normalMap: brickMaps.normalMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: brickMaps.roughnessMap,
        roughness: 0.78,
        metalness: 0.01,
      }),
      "white_painted_brick",
      { triScale: 0.34, dispMap: sharedPlasterHeight, dispAmp: 0.016, dispBias: -0.52 }
    ),
    beigeLinearBrick: enableTriplanarAndDisplacement(
      new THREE.MeshStandardMaterial({
        color: 0xe3d6c1,
        normalMap: brickMaps.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: brickMaps.roughnessMap,
        roughness: 0.76,
        metalness: 0.01,
      }),
      "beige_linear_brick",
      { triScale: 0.36, dispMap: romanTravertineMaps.dispMap, dispAmp: 0.024, dispBias: -0.78 }
    ),
    whiteMetalPicket: new THREE.MeshStandardMaterial({
      color: 0xf7f6f2,
      roughness: 0.3,
      metalness: 0.32,
    }),
    sheerCurtain: new THREE.MeshStandardMaterial({
      color: 0xf8f5ee,
      roughness: 0.9,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    }),
    horizontalTeakCladding: new THREE.MeshStandardMaterial({
      map: horizTeakMaps.map,
      normalMap: horizTeakMaps.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughness: 0.42,
      metalness: 0.03,
    }),
    charcoalSplitSlate: enableTriplanarAndDisplacement(
      new THREE.MeshStandardMaterial({
        map: charcoalSlateMaps.map,
        normalMap: charcoalSlateMaps.normalMap,
        normalScale: new THREE.Vector2(1.65, 1.65),
        roughnessMap: sharedPlasterRough,
        roughness: 0.74,
        metalness: 0.06,
      }),
      "charcoal_split_slate",
      { triScale: 0.24, dispMap: charcoalSlateMaps.dispMap, dispAmp: 0.026, dispBias: -0.68 }
    ),
    warmAshlarStone: enableTriplanarAndDisplacement(
      new THREE.MeshStandardMaterial({
        map: warmAshlarMaps.map,
        normalMap: warmAshlarMaps.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: sharedPlasterRough,
        roughness: 0.62,
        metalness: 0.02,
      }),
      "warm_ashlar_stone",
      { triScale: 0.22, dispMap: warmAshlarMaps.dispMap, dispAmp: 0.02, dispBias: -0.72 }
    ),
    flamedGreyGranite: new THREE.MeshStandardMaterial({
      map: flamedGraniteMaps.map,
      normalMap: flamedGraniteMaps.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.56,
      metalness: 0.05,
    }),
    charcoalFrame: new THREE.MeshStandardMaterial({
      color: 0x32363c,
      normalMap: sharedPlasterNormal,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.42,
      metalness: 0.46,
    }),
  };
}
