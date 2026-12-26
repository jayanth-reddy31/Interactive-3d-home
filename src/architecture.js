import * as THREE from "three";
import { LEVELS } from "./planData.js";
import {
  boxMesh,
  createLinearPlanterBoxEW,
  createGroundFloorInteriors,
  createStudyWorkspaceSet,
  createBedroomSuite,
  createAttachedToiletSet,
  createCommonToiletSet,
  createDiningAndNicheSet,
  createNorthEastKitchenSet,
  createEastPoojaRoomSet,
  createSouthEastLivingRoomSet,
} from "./furniture.js";

function addWindowSecurityRodsEW(group, mats, z, x1, x2, y0, h, barMat = null) {
  const cx = (x1 + x2) * 0.5;
  const w = Math.abs(x2 - x1) - 0.24;
  if (w <= 0.4) return;
  const bars = Math.max(2, Math.floor(h / 1.55));
  for (let i = 1; i <= bars; i++) {
    const py = y0 + (i / (bars + 1)) * h;
    group.add(boxMesh(w, 0.04, 0.04, barMat || mats.charcoalFrame, cx, py, z, 1, false, false));
  }
}

function addWindowSecurityRodsNS(group, mats, x, z1, z2, y0, h, barMat = null) {
  const cz = (z1 + z2) * 0.5;
  const d = Math.abs(z2 - z1) - 0.24;
  if (d <= 0.4) return;
  const bars = Math.max(2, Math.floor(h / 1.55));
  for (let i = 1; i <= bars; i++) {
    const py = y0 + (i / (bars + 1)) * h;
    group.add(boxMesh(0.04, 0.04, d, barMat || mats.charcoalFrame, x, py, cz, 1, false, false));
  }
}

// Soft translucent sheer interior curtains behind front & side windows (matching reference photo!)
function addSheerCurtainsEW(group, mats, z, x1, x2, y0, h) {
  const w = Math.abs(x2 - x1);
  const panelW = Math.min(1.35, w * 0.28);
  for (const px of [Math.min(x1, x2) + panelW * 0.58, Math.max(x1, x2) - panelW * 0.58]) {
    const c = boxMesh(panelW, h - 0.24, 0.08, mats.sheerCurtain, px, y0 + h * 0.5, z, 1, false, false);
    c.userData.noAO = true;
    group.add(c);
  }
}

// Matte-Black Up/Down Exterior Architectural Wall Sconce
function addWallSconce(group, mats, x, y, z, faceAxis = "Z") {
  const bodyW = faceAxis === "Z" ? 0.26 : 0.22;
  const bodyD = faceAxis === "Z" ? 0.22 : 0.26;
  group.add(boxMesh(bodyW, 0.72, bodyD, mats.matteBlackMetal, x, y, z, 1));
  group.add(boxMesh(bodyW * 0.78, 0.06, bodyD * 0.78, mats.warmGlow, x, y + 0.37, z, 1, false));
  group.add(boxMesh(bodyW * 0.78, 0.06, bodyD * 0.78, mats.warmGlow, x, y - 0.37, z, 1, false));
}

// Recessed Warm LED Ceiling Soffit Puck Downlight
function addRecessedDownlight(group, mats, x, ySoffit, z) {
  const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16), mats.charcoalFrame);
  trim.position.set(x, ySoffit - 0.01, z);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16), mats.warmGlow);
  glow.position.set(x, ySoffit - 0.02, z);
  group.add(trim, glow);
}

// Trailing Balcony Corner Foliage Cascade (matching front-right balcony edge in reference photo!)
function addBalconyCornerCascade(group, mats, x1, x2, yTop, z) {
  const minX = Math.min(x1, x2);
  const span = Math.abs(x2 - x1);
  const strands = 9;
  for (let i = 0; i <= strands; i++) {
    const px = minX + (i / strands) * span;
    const seed = Math.sin(i * 17.3 + 2.1) * 0.5 + 0.5;
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.22 + seed * 0.1, 0),
      i % 2 === 0 ? mats.foliageLight : mats.foliage
    );
    bush.position.set(px, yTop + 0.14, z - 0.12);
    bush.castShadow = true;
    group.add(bush);

    const drop = 1.1 + seed * 1.65;
    const beads = Math.max(3, Math.round(drop / 0.36));
    for (let b = 1; b <= beads; b++) {
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(0.06, 0.15 - b * 0.016), 6, 5),
        (i + b) % 2 === 0 ? mats.foliageLight : mats.foliage
      );
      leaf.scale.set(0.8, 1.7, 0.6);
      leaf.position.set(px + Math.sin(b + i) * 0.05, yTop - b * 0.34, z + 0.06);
      leaf.castShadow = true;
      group.add(leaf);
    }
  }
}

function addWallEW(group, mats, z, x1, x2, yBase, height, thick, mat, openings = []) {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const sorted = [...openings].sort((a, b) => a.from - b.from);
  let cursor = minX;

  for (const op of sorted) {
    if (op.from > cursor + 0.02) {
      const segW = op.from - cursor;
      group.add(boxMesh(segW, height, thick, mat, cursor + segW * 0.5, yBase + height * 0.5, z, 4.5));
    }
    const opW = op.to - op.from;
    const opCX = op.from + opW * 0.5;

    if (op.sill > 0.05) {
      group.add(boxMesh(opW, op.sill, thick, mat, opCX, yBase + op.sill * 0.5, z, 4.5));
    }
    if (op.head < height - 0.05) {
      const topH = height - op.head;
      group.add(boxMesh(opW, topH, thick, mat, opCX, yBase + op.head + topH * 0.5, z, 4.5));
    }
    decorateOpeningEW(group, mats, z, op.from, op.to, yBase + op.sill, op.head - op.sill, thick, op);
    cursor = op.to;
  }

  if (maxX > cursor + 0.02) {
    const segW = maxX - cursor;
    group.add(boxMesh(segW, height, thick, mat, cursor + segW * 0.5, yBase + height * 0.5, z, 4.5));
  }
}

function addWallNS(group, mats, x, z1, z2, yBase, height, thick, mat, openings = []) {
  const minZ = Math.min(z1, z2);
  const maxZ = Math.max(z1, z2);
  const sorted = [...openings].sort((a, b) => a.from - b.from);
  let cursor = minZ;

  for (const op of sorted) {
    if (op.from > cursor + 0.02) {
      const segD = op.from - cursor;
      group.add(boxMesh(thick, height, segD, mat, x, yBase + height * 0.5, cursor + segD * 0.5, 4.5));
    }
    const opD = op.to - op.from;
    const opCZ = op.from + opD * 0.5;

    if (op.sill > 0.05) {
      group.add(boxMesh(thick, op.sill, opD, mat, x, yBase + op.sill * 0.5, opCZ, 4.5));
    }
    if (op.head < height - 0.05) {
      const topH = height - op.head;
      group.add(boxMesh(thick, topH, opD, mat, x, yBase + op.head + topH * 0.5, opCZ, 4.5));
    }
    decorateOpeningNS(group, mats, x, op.from, op.to, yBase + op.sill, op.head - op.sill, thick, op);
    cursor = op.to;
  }

  if (maxZ > cursor + 0.02) {
    const segD = maxZ - cursor;
    group.add(boxMesh(thick, height, segD, mat, x, yBase + height * 0.5, cursor + segD * 0.5, 4.5));
  }
}

function decorateOpeningEW(group, mats, z, x1, x2, y0, h, thick, op) {
  const type = op.type || "window";
  const cx = (x1 + x2) * 0.5;
  const w = x2 - x1;
  const ft = thick + 0.08;
  const frameMat = mats.charcoalFrame || mats.champagneBronze;

  if (type === "open") {
    group.add(boxMesh(w, 0.14, ft, mats.goldenOak, cx, y0 + h - 0.07, z, 2));
    group.add(boxMesh(0.14, h, ft, mats.goldenOak, x1 + 0.07, y0 + h * 0.5, z, 2));
    group.add(boxMesh(0.14, h, ft, mats.goldenOak, x2 - 0.07, y0 + h * 0.5, z, 2));
    return;
  }

  if (type === "window") {
    group.add(boxMesh(w, 0.15, ft, frameMat, cx, y0 + 0.075, z, 2));
    group.add(boxMesh(w, 0.15, ft, frameMat, cx, y0 + h - 0.075, z, 2));
    group.add(boxMesh(0.15, h, ft, frameMat, x1 + 0.075, y0 + h * 0.5, z, 2));
    group.add(boxMesh(0.15, h, ft, frameMat, x2 - 0.075, y0 + h * 0.5, z, 2));
    const panes = op.panes || (w > 3.8 ? 2 : 1);
    for (let p = 1; p < panes; p++) {
      const mx = x1 + (p / panes) * w;
      group.add(boxMesh(0.11, h, ft * 0.9, frameMat, mx, y0 + h * 0.5, z, 2));
    }
    if (op.transom) {
      group.add(boxMesh(w - 0.2, 0.1, ft * 0.85, frameMat, cx, y0 + 1.35, z, 1));
    }
    const glassPane = boxMesh(w - 0.2, h - 0.2, 0.06, mats.glass, cx, y0 + h * 0.5, z, 4, false, false);
    glassPane.userData.noAO = true;
    group.add(glassPane);
    if (op.curtains) {
      addSheerCurtainsEW(group, mats, z + (z > 0 ? -0.36 : 0.36), x1, x2, y0, h);
    } else {
      addWindowSecurityRodsEW(group, mats, z + (z < 0 ? -0.1 : 0.1), x1, x2, y0, h, frameMat);
    }
  } else if (type === "glassDoor") {
    // 3-Panel Charcoal-Framed Balcony Sliding Glass Door + Sheer Interior Curtains (matching reference photo!)
    group.add(boxMesh(w, 0.16, ft, frameMat, cx, y0 + h - 0.08, z, 2));
    group.add(boxMesh(w, 0.12, ft, frameMat, cx, y0 + 0.06, z, 2));
    group.add(boxMesh(0.16, h, ft, frameMat, x1 + 0.08, y0 + h * 0.5, z, 2));
    group.add(boxMesh(0.16, h, ft, frameMat, x2 - 0.08, y0 + h * 0.5, z, 2));
    const panels = op.panes || 3;
    for (let p = 1; p < panels; p++) {
      const mx = x1 + (p / panels) * w;
      group.add(boxMesh(0.12, h - 0.16, 0.14, frameMat, mx, y0 + h * 0.5, z, 2));
    }
    const doorGlass = boxMesh(w - 0.24, h - 0.18, 0.07, mats.glass, cx, y0 + h * 0.5, z, 2, false, false);
    doorGlass.userData.noAO = true;
    group.add(doorGlass);
    if (op.curtains) {
      addSheerCurtainsEW(group, mats, z - 0.38, x1, x2, y0, h);
    }
  } else if (type === "doubleEntranceDoor") {
    // Warm Teak Glazed Double-Leaf Main Entrance Door inside Charcoal Architectural Frame (matching reference Ground Floor right portal!)
    group.add(boxMesh(w + 0.24, 0.22, ft + 0.24, frameMat, cx, y0 + h + 0.02, z + 0.06, 2));
    group.add(boxMesh(0.2, h + 0.1, ft + 0.22, frameMat, x1 - 0.02, y0 + h * 0.5, z + 0.06, 2));
    group.add(boxMesh(0.2, h + 0.1, ft + 0.22, frameMat, x2 + 0.02, y0 + h * 0.5, z + 0.06, 2));
    // Inner Teak Frame
    group.add(boxMesh(w - 0.08, 0.16, ft + 0.04, mats.teak, cx, y0 + h - 0.08, z, 2));
    group.add(boxMesh(0.16, h, ft + 0.04, mats.teak, x1 + 0.12, y0 + h * 0.5, z, 2));
    group.add(boxMesh(0.16, h, ft + 0.04, mats.teak, x2 - 0.12, y0 + h * 0.5, z, 2));

    const leafW = (w - 0.44) * 0.5;
    const buildGlazedTeakLeaf = (sign) => {
      const lf = new THREE.Group();
      const lx = sign * leafW * 0.5;
      // Teak stiles & rails around vertical clear glass insert
      lf.add(boxMesh(0.32, h - 0.2, 0.16, mats.teak, sign * 0.16, (h - 0.2) * 0.5, 0, 2));
      lf.add(boxMesh(0.32, h - 0.2, 0.16, mats.teak, sign * (leafW - 0.16), (h - 0.2) * 0.5, 0, 2));
      lf.add(boxMesh(leafW, 0.95, 0.16, mats.teak, lx, 0.475, 0, 2));
      lf.add(boxMesh(leafW, 0.55, 0.16, mats.teak, lx, h - 0.48, 0, 2));
      const gPane = boxMesh(Math.max(0.4, leafW - 0.6), h - 1.65, 0.06, mats.glass, lx, (h - 0.1) * 0.52, 0, 2, false, false);
      gPane.userData.noAO = true;
      lf.add(gPane);
      lf.add(boxMesh(0.06, 1.85, 0.24, mats.antiqueBrass, sign * (leafW - 0.24), 3.6, 0, 1));
      return lf;
    };

    // Slightly ajar welcoming teak double doors so you see the rich teak + glass detail from the South Road AND can walk right inside!
    const pivL = new THREE.Group();
    pivL.position.set(x1 + 0.2, y0, z);
    pivL.rotation.y = 0.52;
    pivL.add(buildGlazedTeakLeaf(1));

    const pivR = new THREE.Group();
    pivR.position.set(x2 - 0.2, y0, z);
    pivR.rotation.y = -0.52;
    pivR.add(buildGlazedTeakLeaf(-1));

    group.add(pivL, pivR);
  } else if (type === "walnutEntranceDoor") {
    // Charcoal-Framed Modern Glazed/Walnut 1st-Floor Entrance Door with Transom Lite (matching reference 1F stair arrival door!)
    group.add(boxMesh(w, 0.18, ft + 0.06, frameMat, cx, y0 + h - 0.09, z, 2));
    group.add(boxMesh(0.18, h, ft + 0.06, frameMat, x1 + 0.09, y0 + h * 0.5, z, 2));
    group.add(boxMesh(0.18, h, ft + 0.06, frameMat, x2 - 0.09, y0 + h * 0.5, z, 2));
    group.add(boxMesh(w - 0.24, 0.12, ft + 0.04, frameMat, cx, y0 + h - 1.25, z, 2));
    const transom = boxMesh(w - 0.34, 1.02, 0.06, mats.glass, cx, y0 + h - 0.66, z, 1, false, false);
    transom.userData.noAO = true;
    group.add(transom);

    const leafH = h - 1.32;
    const leafW = Math.min(2.9, w - 0.32);
    const piv = new THREE.Group();
    piv.position.set(x1 + 0.16, y0, z);
    piv.rotation.y = op.into === "N" ? 1.18 : -1.18;
    piv.add(boxMesh(leafW, leafH, 0.16, mats.flutedWalnut, leafW * 0.5, leafH * 0.5, 0, 2));
    piv.add(boxMesh(0.06, 1.75, 0.24, mats.chrome, leafW - 0.26, 3.5, 0, 1));
    group.add(piv);
  } else {
    group.add(boxMesh(w, 0.15, ft, mats.goldenOak, cx, y0 + h - 0.075, z, 2));
    group.add(boxMesh(0.15, h, ft, mats.goldenOak, x1 + 0.075, y0 + h * 0.5, z, 2));
    group.add(boxMesh(0.15, h, ft, mats.goldenOak, x2 - 0.075, y0 + h * 0.5, z, 2));

    const leafW = Math.min(2.7, w - 0.28);
    const hingeAtMax = op.hinge === "max";
    const intoNorth = op.into === "N";
    const ang = 1.28;
    const piv = new THREE.Group();
    piv.position.set(hingeAtMax ? x2 - 0.14 : x1 + 0.14, y0, z);
    if (!hingeAtMax) {
      piv.rotation.y = intoNorth ? ang : -ang;
      piv.add(boxMesh(leafW, h - 0.18, 0.13, mats.goldenOak, leafW * 0.5, (h - 0.18) * 0.5, 0, 2));
    } else {
      piv.rotation.y = intoNorth ? -ang : ang;
      piv.add(boxMesh(leafW, h - 0.18, 0.13, mats.goldenOak, -leafW * 0.5, (h - 0.18) * 0.5, 0, 2));
    }
    group.add(piv);
  }
}

function decorateOpeningNS(group, mats, x, z1, z2, y0, h, thick, op) {
  const type = op.type || "window";
  const cz = (z1 + z2) * 0.5;
  const d = z2 - z1;
  const ft = thick + 0.08;
  const frameMat = mats.charcoalFrame || mats.champagneBronze;

  if (type === "open") {
    group.add(boxMesh(ft, 0.14, d, mats.goldenOak, x, y0 + h - 0.07, cz, 2));
    group.add(boxMesh(ft, h, 0.14, mats.goldenOak, x, y0 + h * 0.5, z1 + 0.07, 2));
    group.add(boxMesh(ft, h, 0.14, mats.goldenOak, x, y0 + h * 0.5, z2 - 0.07, 2));
    return;
  }

  if (type === "poojaDoor") {
    group.add(boxMesh(ft, 0.15, d, mats.goldenOak, x, y0 + h - 0.075, cz, 2));
    group.add(boxMesh(ft, h, 0.15, mats.goldenOak, x, y0 + h * 0.5, z1 + 0.075, 2));
    group.add(boxMesh(ft, h, 0.15, mats.goldenOak, x, y0 + h * 0.5, z2 - 0.075, 2));
    for (const sz of [z1 + 0.38, z2 - 0.38]) {
      group.add(boxMesh(0.08, h - 0.2, 0.48, mats.cortenJaali || mats.goldenOak, x, y0 + h * 0.5, sz, 1.5));
    }
    return;
  }

  if (type === "window") {
    group.add(boxMesh(ft, 0.14, d, frameMat, x, y0 + 0.07, cz, 2));
    group.add(boxMesh(ft, 0.14, d, frameMat, x, y0 + h - 0.07, cz, 2));
    group.add(boxMesh(ft, h, 0.14, frameMat, x, y0 + h * 0.5, z1 + 0.07, 2));
    group.add(boxMesh(ft, h, 0.14, frameMat, x, y0 + h * 0.5, z2 - 0.07, 2));
    if (d > 3.8) {
      group.add(boxMesh(ft * 0.88, h, 0.1, frameMat, x, y0 + h * 0.5, cz, 2));
    }
    const glassPane = boxMesh(0.06, h - 0.2, d - 0.2, mats.glass, x, y0 + h * 0.5, cz, 4, false, false);
    glassPane.userData.noAO = true;
    group.add(glassPane);
    addWindowSecurityRodsNS(group, mats, x + (x < 0 ? -0.1 : 0.1), z1, z2, y0, h, frameMat);
  } else {
    group.add(boxMesh(ft, 0.15, d, mats.goldenOak, x, y0 + h - 0.075, cz, 2));
    group.add(boxMesh(ft, h, 0.15, mats.goldenOak, x, y0 + h * 0.5, z1 + 0.075, 2));
    group.add(boxMesh(ft, h, 0.15, mats.goldenOak, x, y0 + h * 0.5, z2 - 0.075, 2));

    const leafD = Math.min(2.6, d - 0.26);
    const hingeAtMax = op.hinge === "max";
    const intoEast = op.into === "E";
    const ang = 1.28;
    const piv = new THREE.Group();
    piv.position.set(x, y0, hingeAtMax ? z2 - 0.14 : z1 + 0.14);
    if (!hingeAtMax) {
      piv.rotation.y = intoEast ? ang : -ang;
      piv.add(boxMesh(0.13, h - 0.18, leafD, mats.goldenOak, 0, (h - 0.18) * 0.5, leafD * 0.5, 2));
    } else {
      piv.rotation.y = intoEast ? -ang : ang;
      piv.add(boxMesh(0.13, h - 0.18, leafD, mats.goldenOak, 0, (h - 0.18) * 0.5, -leafD * 0.5, 2));
    }
    group.add(piv);
  }
}

// ============================================================================
// L-SHAPED FLAMED-GRANITE EXTERNAL STAIRCASE (UP TO 1ST FLOOR)
//   - Adapted to keep Ground Floor SW Window (X: -9.8..-5.2) 100% clear & visible
//   - Flamed Grey Granite Treads, White Waist Slab, Glass & Charcoal Handrail,
//     and Vertical Teak Timber Louvers + Charcoal Entry Canopy on the SW Portal!
// ============================================================================
function buildExternalSouthWestStaircase(floor0, floor1, mats) {
  const g0 = new THREE.Group();
  const yStart = LEVELS.yardY; // 0.45'
  const yMid = 9.75;           // SW Corner Landing clears GF window & chajja completely!
  const yTop = LEVELS.firstY;  // 12.5'
  const granite = mats.flamedGreyGranite || mats.romanTravertine;

  // Flight 1: 14 granite treads climbing Southward along West setback (Z: 4.5 -> 17.5, X: -14.88..-12.52)
  const steps1 = 14;
  const z1Start = 4.5;
  const z1End = 17.5;
  const span1 = z1End - z1Start;
  const tread1 = span1 / steps1;
  const rise1 = (yMid - yStart) / steps1;
  const ang1 = Math.atan2(yMid - yStart, span1);
  const len1 = Math.hypot(span1, yMid - yStart) + 0.35;

  // Solid architectural off-white sloped waist slab under Flight 1 (like reference photo!)
  const waist1 = boxMesh(2.34, 0.44, len1, mats.crispWhiteStucco, -13.72, (yStart + yMid) * 0.5 - 0.28, (z1Start + z1End) * 0.5, 3);
  waist1.rotation.x = -ang1;
  g0.add(waist1);

  for (let i = 0; i < steps1; i++) {
    const sy = yStart + (i + 1) * rise1;
    const sz = z1Start + (i + 0.5) * tread1;
    g0.add(boxMesh(2.36, rise1 + 0.04, tread1 + 0.06, granite, -13.7, sy - rise1 * 0.5, sz, 1.8));
  }

  // Tempered Glass & Charcoal Handrail along Flight 1
  const rail1 = boxMesh(0.1, 0.1, len1, mats.charcoalFrame, -14.84, (yStart + yMid) * 0.5 + 3.08, (z1Start + z1End) * 0.5, 1);
  rail1.rotation.x = -ang1;
  g0.add(rail1);
  const glass1 = boxMesh(0.06, 2.75, len1 - 0.2, mats.glass, -14.84, (yStart + yMid) * 0.5 + 1.62, (z1Start + z1End) * 0.5, 2, false, false);
  glass1.rotation.x = -ang1;
  glass1.userData.noAO = true;
  g0.add(glass1);

  // SW Quarter-Turn Corner Landing (X: -14.95..-12.5, Z: 17.5..20.0 at Y = 9.75')
  g0.add(boxMesh(2.48, 0.46, 2.52, mats.crispWhiteStucco, -13.74, yMid - 0.23, 18.75, 2));
  g0.add(boxMesh(2.44, 0.1, 2.48, granite, -13.74, yMid + 0.03, 18.75, 1.8));
  g0.add(boxMesh(0.45, yMid - yStart, 0.45, mats.crispWhiteStucco, -14.72, (yStart + yMid) * 0.5 - 0.1, 19.76, 2));

  // Flight 2: 4 granite treads turning East onto First Floor Landing (X: -12.5 -> -9.1, Z: 17.55..19.95, Y: 9.75 -> 12.5)
  const steps2 = 4;
  const x2Start = -12.5;
  const x2End = -9.1;
  const span2 = x2End - x2Start;
  const tread2 = span2 / steps2;
  const rise2 = (yTop - yMid) / steps2;
  const ang2 = Math.atan2(yTop - yMid, span2);
  const len2 = Math.hypot(span2, yTop - yMid) + 0.28;

  const waist2 = boxMesh(len2, 0.42, 2.38, mats.crispWhiteStucco, (x2Start + x2End) * 0.5, (yMid + yTop) * 0.5 - 0.26, 18.75, 2);
  waist2.rotation.z = ang2;
  g0.add(waist2);

  for (let i = 0; i < steps2; i++) {
    const sy = yMid + (i + 1) * rise2;
    const sx = x2Start + (i + 0.5) * tread2;
    g0.add(boxMesh(tread2 + 0.06, rise2 + 0.04, 2.4, granite, sx, sy - rise2 * 0.5, 18.75, 1.8));
  }

  const rail2 = boxMesh(len2, 0.1, 0.1, mats.charcoalFrame, (x2Start + x2End) * 0.5, (yMid + yTop) * 0.5 + 3.08, 19.92, 1);
  rail2.rotation.z = ang2;
  g0.add(rail2);
  const glass2 = boxMesh(len2 - 0.2, 2.75, 0.06, mats.glass, (x2Start + x2End) * 0.5, (yMid + yTop) * 0.5 + 1.62, 19.92, 2, false, false);
  glass2.rotation.z = ang2;
  glass2.userData.noAO = true;
  g0.add(glass2);

  floor0.add(g0);

  // ==========================================================================
  // VERTICAL TEAK TIMBER LOUVER SCREEN & CHARCOAL CANOPY AT SW STAIR PORTAL
  // (Recreates the left-side vertical wood slats & dark-edged entry canopy of reference photo!)
  // ==========================================================================
  const g1 = new THREE.Group();
  const screenTopY = LEVELS.terraceY - 0.4; // 23.1'
  const screenH = screenTopY - yMid;        // 13.35'
  const screenCY = yMid + screenH * 0.5;

  // Vertical Teak Timber Fins along SW Stair Turn (West face X = -14.88, Z: 14.2..19.8)
  for (let sz = 14.3; sz <= 19.75; sz += 0.44) {
    g1.add(boxMesh(0.14, screenH, 0.26, mats.teak, -14.86, screenCY, sz, 2));
  }
  // Return 3 vertical teak fins on South corner (Z = 19.88, X: -14.7..-13.8)
  for (let sx = -14.65; sx <= -13.75; sx += 0.44) {
    g1.add(boxMesh(0.24, screenH, 0.14, mats.teak, sx, screenCY, 19.88, 2));
  }
  // Sleek Charcoal-Edged Canopy Hood over SW Stair Portal (X: -15.1..-11.8, Z: 13.9..20.25 at Y = 23.1')
  g1.add(boxMesh(3.4, 0.42, 6.4, mats.charcoalFrame, -13.45, screenTopY + 0.1, 17.05, 2));
  g1.add(boxMesh(3.0, 0.1, 6.0, mats.crispWhiteStucco, -13.4, screenTopY - 0.12, 17.05, 2));
  addRecessedDownlight(g1, mats, -13.6, screenTopY - 0.16, 18.6);
  addRecessedDownlight(g1, mats, -13.6, screenTopY - 0.16, 15.8);

  floor1.add(g1);
}

// ============================================================================
// STREET COMPOUND WALL, HORIZONTAL-LOUVER CHARCOAL GATES, PIER LAMPS & PLANTER BED
// (Exact foreground streetscape replica of reference elevation photo!)
// ============================================================================
function buildHorizontalLouverGate(group, mats, z, x1, x2, y0, h, leaves = 1) {
  const minX = Math.min(x1, x2);
  const totalW = Math.abs(x2 - x1);
  const leafW = (totalW - 0.12) / leaves;

  for (let lf = 0; lf < leaves; lf++) {
    const lx1 = minX + 0.04 + lf * (leafW + 0.04);
    const lcx = lx1 + leafW * 0.5;
    // Outer charcoal steel gate frame
    group.add(boxMesh(leafW, 0.14, 0.16, mats.charcoalFrame, lcx, y0 + 0.12, z, 1));
    group.add(boxMesh(leafW, 0.14, 0.16, mats.charcoalFrame, lcx, y0 + h, z, 1));
    group.add(boxMesh(0.14, h, 0.16, mats.charcoalFrame, lx1 + 0.07, y0 + h * 0.5 + 0.06, z, 1));
    group.add(boxMesh(0.14, h, 0.16, mats.charcoalFrame, lx1 + leafW - 0.07, y0 + h * 0.5 + 0.06, z, 1));
    // Dense horizontal charcoal metal slats
    const slats = Math.max(8, Math.round(h / 0.28));
    for (let s = 1; s < slats; s++) {
      const sy = y0 + 0.15 + (s / slats) * (h - 0.18);
      group.add(boxMesh(leafW - 0.2, 0.12, 0.08, mats.charcoalFrame, lcx, sy, z, 1));
    }
  }
}

function addGatePierWithLantern(group, mats, x, z, h = 4.95) {
  // Cream stucco pier + charcoal stone coping cap + glowing warm square lantern!
  group.add(boxMesh(0.92, h, 0.92, mats.crispWhiteStucco, x, 0.22 + h * 0.5, z, 2));
  group.add(boxMesh(1.06, 0.16, 1.06, mats.charcoalFrame, x, 0.22 + h + 0.08, z, 1));
  // Lantern base, warm glass core & top cap
  const ly = 0.22 + h + 0.16;
  group.add(boxMesh(0.36, 0.08, 0.36, mats.matteBlackMetal, x, ly + 0.04, z, 1));
  group.add(boxMesh(0.28, 0.42, 0.28, mats.warmGlow, x, ly + 0.28, z, 1, false));
  group.add(boxMesh(0.38, 0.07, 0.38, mats.matteBlackMetal, x, ly + 0.52, z, 1));
}

function buildReferenceCompoundAndStreetscape(siteGroup, mats) {
  // Perimeter Rear North, East & West Compound Walls (30' x 40' site)
  siteGroup.add(boxMesh(30.4, 5.0, 0.48, mats.crispWhiteStucco, 0.0, 2.7, -19.8, 4));
  siteGroup.add(boxMesh(0.48, 5.0, 41.5, mats.crispWhiteStucco, 14.8, 2.7, 0.85, 4));
  siteGroup.add(boxMesh(0.48, 5.0, 41.5, mats.crispWhiteStucco, -15.05, 2.7, 0.85, 4));

  const gateZ = 21.55;
  // 4 Signature Front Gate Piers with Lantern Pillar Lamps:
  //   Pier 1 (-14.75) .. [Pedestrian Stair Gate] .. Pier 2 (-10.45) .. [Low Wall + Horizontal Slat Fence + Planter] ..
  //   Pier 3 (-3.35)  .. [Double-Leaf Horizontal-Slat Main Gate] .. Pier 4 (+4.85) .. [Right Wall + Fence] .. Pier 5 (+14.75)
  for (const px of [-14.75, -10.45, -3.35, 4.85, 14.75]) {
    addGatePierWithLantern(siteGroup, mats, px, gateZ, 4.85);
  }

  // 1) Left Pedestrian Staircase Gate (X: -14.28..-10.92)
  buildHorizontalLouverGate(siteGroup, mats, gateZ, -14.28, -10.92, 0.42, 4.35, 1);

  // 2) Center Low Stucco Wall + Horizontal Charcoal Slat Fence Grill (X: -9.98..-3.82)
  const midCX = -6.9, midW = 6.16;
  siteGroup.add(boxMesh(midW, 2.35, 0.48, mats.crispWhiteStucco, midCX, 1.4, gateZ, 3));
  for (let sy = 2.82; sy <= 4.65; sy += 0.3) {
    siteGroup.add(boxMesh(midW, 0.11, 0.08, mats.charcoalFrame, midCX, sy, gateZ, 1));
  }
  siteGroup.add(boxMesh(0.12, 2.1, 0.12, mats.charcoalFrame, midCX, 3.68, gateZ, 1));

  // Raised Curbside Street Planter Bed directly in front of Center Wall (X: -10.2..-3.6, Z: 22.25)
  siteGroup.add(createLinearPlanterBoxEW(mats, -10.1, -3.7, 0.22, 22.22, mats.crispWhiteStucco));

  // 3) Main Double-Leaf Horizontal-Louver Charcoal Entrance Gate (X: -2.88..+4.38)
  buildHorizontalLouverGate(siteGroup, mats, gateZ, -2.88, 4.38, 0.42, 4.35, 2);

  // 4) Right Front Compound Wall + Horizontal Slat Fence + Curbside Shrubs (X: +5.32..+14.28)
  const rtCX = 9.8, rtW = 8.96;
  siteGroup.add(boxMesh(rtW, 2.35, 0.48, mats.crispWhiteStucco, rtCX, 1.4, gateZ, 3));
  for (let sy = 2.82; sy <= 4.65; sy += 0.3) {
    siteGroup.add(boxMesh(rtW, 0.11, 0.08, mats.charcoalFrame, rtCX, sy, gateZ, 1));
  }
  siteGroup.add(boxMesh(0.12, 2.1, 0.12, mats.charcoalFrame, rtCX, 3.68, gateZ, 1));
  siteGroup.add(createLinearPlanterBoxEW(mats, 5.4, 14.2, 0.22, 22.22, mats.crispWhiteStucco));

  // Block-Paved Sidewalk & Granite Street Curbs flanking Gate Driveways (Z: 21.8..23.6)
  siteGroup.add(boxMesh(44.0, 0.24, 2.1, mats.extStoneCreme, 0.0, 0.12, 22.65, 3, false, true));
}

export function buildEntireHome(scene, mats) {
  const siteGroup = new THREE.Group();
  const floor0 = new THREE.Group(); // Ground Floor (875 sq.ft.)
  const floor1 = new THREE.Group(); // First Floor (875 sq.ft. + 9'x4' Balcony)
  const floor2 = new THREE.Group(); // Roof Terrace + Reference Pergola & Vertical Timber Louver Crown

  const ceilings = {
    0: new THREE.Group(),
    1: new THREE.Group(),
  };

  const interiorLights = [];
  function addRoomLight(parent, x, y, z, color = 0xffd8a6, intensity = 165, dist = 28) {
    const light = new THREE.PointLight(color, intensity, dist, 2);
    light.position.set(x, y, z);
    parent.add(light);
    interiorLights.push({ light, baseIntensity: intensity });
  }

  // ============================================================================
  // A. SITE (30' x 40'), SOUTH 30'-0" WIDE ROAD & NEIGHBORHOOD CONTEXT
  // ============================================================================
  siteGroup.add(boxMesh(240, 0.4, 240, mats.lawn, 0, -0.22, 0, 12, false, true));
  // 30'-0" Wide Asphalt Road at South (Z: +23.7 to +53.7) with crisp white lane markings
  siteGroup.add(boxMesh(220, 0.14, 30.0, mats.asphalt, 0, 0.02, 38.7, 10, false, true));
  for (let x = -80; x <= 80; x += 11) {
    siteGroup.add(boxMesh(4.6, 0.03, 0.32, mats.ceramicWhite, x, 0.1, 38.7, 1, false, false));
  }

  // Paved 30' x 40' Site Courtyard
  siteGroup.add(boxMesh(30.2, 0.45, 41.6, mats.extStoneCreme, 0, 0.225, 0.8, 4, false, true));
  buildReferenceCompoundAndStreetscape(siteGroup, mats);

  // Lush Avenue Trees framing left & right edges (exact framing of reference render!)
  for (const [tx, tz, sc] of [
    [-29, 6, 1.18],
    [27, 10, 1.15],
    [-52, 28, 1.28],
    [48, 28, 1.28],
    [-34, -14, 1.2],
    [34, -12, 1.2],
    [0, -38, 1.3],
  ]) {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * sc, 0.65 * sc, 8.2 * sc, 10), mats.flutedWalnut);
    trunk.position.y = 4.1 * sc;
    trunk.castShadow = true;
    tree.add(trunk);
    for (const [cx, cy, cz, r] of [
      [0, 10.2, 0, 4.2],
      [-2.1, 9.0, 1.3, 3.2],
      [2.2, 9.2, -1.1, 3.3],
      [0.3, 12.2, 0.4, 3.0],
    ]) {
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r * sc, 1), mats.foliage);
      crown.position.set(cx * sc, cy * sc, cz * sc);
      crown.castShadow = true;
      tree.add(crown);
    }
    siteGroup.add(tree);
  }
  scene.add(siteGroup);

  // ============================================================================
  // B. GROUND FLOOR PLAN (25'-0" x 35'-0" = 875 SQ.FT.)
  //    - Left South Facade (X: -12.5..-3.0): Crisp Warm White Stucco + SW Window w/ White Chajja
  //    - Right South Facade (X: -3.0..+12.5): Warm Beige Ashlar Cut-Stone + Glazed Teak Double Entrance Door
  //      in Charcoal Portal + SE Window + Matte-Black Up/Down Wall Sconces!
  // ============================================================================
  const y0 = LEVELS.groundY; // 1.5'
  const h0 = LEVELS.firstY - LEVELS.groundY - 0.5; // 10.5'

  floor0.add(boxMesh(25.0, 1.05, 35.0, mats.creamStoneFloor, 0.0, 0.975, 0.0, 4, true, true));

  // South Main Entrance Steps (Flamed Grey Granite & Travertine) + North Rear Step
  floor0.add(boxMesh(6.6, 0.35, 2.5, mats.flamedGreyGranite, 0.0, 0.62, 18.75, 2));
  floor0.add(boxMesh(6.0, 0.35, 1.7, mats.flamedGreyGranite, 0.0, 0.98, 18.35, 2));
  floor0.add(boxMesh(5.4, 0.34, 0.9, mats.flamedGreyGranite, 0.0, 1.33, 17.95, 2));
  floor0.add(boxMesh(4.6, 0.52, 1.3, mats.romanTravertine, 5.0, 0.85, -18.15, 2));

  // 1a) Ground Floor South Facade — LEFT WHITE VOLUME (X: -12.5..-3.0)
  addWallEW(floor0, mats, 17.2, -12.5, -3.0, y0, h0, 0.6, mats.crispWhiteStucco, [
    { from: -9.8, to: -5.2, sill: 2.0, head: 7.4, type: "window", panes: 2, curtains: true },
  ]);
  // Crisp Flat Concrete Chajja Sunshade Hood above GF SW Window (matching lower-left window in reference photo!)
  floor0.add(boxMesh(5.6, 0.24, 1.05, mats.crispWhiteStucco, -7.5, y0 + 7.55, 17.85, 2));

  // 1b) Ground Floor South Facade — RIGHT WARM ASHLAR STONE VOLUME (X: -3.0..+12.5)
  addWallEW(floor0, mats, 17.2, -3.0, 12.5, y0, h0, 0.6, mats.warmAshlarStone, [
    { from: -2.2, to: 2.2, sill: 0.0, head: 8.2, type: "doubleEntranceDoor", into: "N" },
    { from: 5.2, to: 9.8, sill: 2.0, head: 7.8, type: "window", panes: 2, curtains: true },
  ]);
  // Charcoal Architectural Header Box above GF Main Double Door + Black Up/Down Wall Sconces on Stone Piers!
  floor0.add(boxMesh(5.2, 0.95, 0.85, mats.charcoalFrame, 0.0, y0 + 8.85, 17.65, 2));
  addWallSconce(floor0, mats, -2.65, y0 + 5.8, 17.58, "Z");
  addWallSconce(floor0, mats, 3.35, y0 + 5.8, 17.58, "Z");
  addWallSconce(floor0, mats, 11.2, y0 + 5.8, 17.58, "Z");

  // 2) North Rear Wall (Z = -17.2): Toilet Ventilator + Rear Single Exit Door
  addWallEW(floor0, mats, -17.2, -12.5, 12.5, y0, h0, 0.6, mats.crispWhiteStucco, [
    { from: -2.9, to: -0.9, sill: 5.4, head: 8.0, type: "window", panes: 1 },
    { from: 3.6, to: 6.4, sill: 0.0, head: 7.9, type: "door", hinge: "min", into: "S" },
  ]);
  // 3) East Side Wall (X = +12.2): 3 Evenly Spaced Windows
  addWallNS(floor0, mats, 12.2, -17.5, 17.5, y0, h0, 0.6, mats.crispWhiteStucco, [
    { from: -14.2, to: -9.8, sill: 2.2, head: 8.2, type: "window" },
    { from: -4.2, to: 1.2, sill: 2.2, head: 8.2, type: "window" },
    { from: 5.8, to: 11.2, sill: 2.2, head: 8.2, type: "window" },
  ]);
  // 4) West Side Wall (X = -12.2): Center-North Window + Flat Concrete Chajja Hood (matching West wall in reference photo!)
  addWallNS(floor0, mats, -12.2, -17.5, 17.5, y0, h0, 0.6, mats.crispWhiteStucco, [
    { from: -6.2, to: -1.2, sill: 2.2, head: 7.8, type: "window" },
  ]);
  floor0.add(boxMesh(0.95, 0.22, 5.8, mats.crispWhiteStucco, -12.75, y0 + 7.95, -3.7, 2));

  // Ground Floor Interior Partitions: Store Room (7'-6" x 8'-0") & Toilet / Washroom (4'-6" x 7'-0") + Vestibule Nib
  addWallEW(floor0, mats, -7.5, -11.9, -4.1, y0, h0, 0.44, mats.warmPlaster, []);
  addWallNS(floor0, mats, -4.3, -16.9, -7.5, y0, h0, 0.44, mats.warmPlaster, [
    { from: -10.1, to: -7.7, sill: 0, head: 7.6, type: "door", hinge: "max", into: "W" },
  ]);
  addWallEW(floor0, mats, -10.0, -4.1, 0.6, y0, h0, 0.42, mats.warmPlaster, [
    { from: -3.8, to: -1.5, sill: 0, head: 7.5, type: "door", hinge: "min", into: "N" },
  ]);
  addWallNS(floor0, mats, 0.5, -16.9, -7.5, y0, h0, 0.44, mats.warmPlaster, []);
  addWallEW(floor0, mats, -7.5, -0.55, 0.72, y0, h0, 0.44, mats.warmPlaster, []);

  // External SW L-Shaped Granite Staircase + Vertical Timber Louver Portal
  buildExternalSouthWestStaircase(floor0, floor1, mats);

  // Ground Floor Interiors & Lighting
  floor0.add(createGroundFloorInteriors(mats, y0));
  addRoomLight(floor0, 0.0, y0 + 8.6, 5.5, 0xffe0b2, 185, 32);
  addRoomLight(floor0, 4.5, y0 + 8.6, -9.5, 0xffe0b2, 150, 28);
  addRoomLight(floor0, -8.2, y0 + 8.4, -12.5, 0xffe2b8, 85, 14);

  // Ground Floor Ceiling / First Floor Structural Slab + Balcony Bottom C-Frame Slab w/ 3 Recessed Downlights!
  ceilings[0].add(boxMesh(25.0, 0.54, 35.0, mats.crispWhiteStucco, 0.0, LEVELS.firstY - 0.27, 0.0, 6));
  // First Floor Landing Slab (X: -9.1..+3.1, Z: 17.5..20.0)
  ceilings[0].add(boxMesh(12.2, 0.52, 2.5, mats.crispWhiteStucco, -3.0, LEVELS.firstY - 0.26, 18.75, 3));
  addRecessedDownlight(ceilings[0], mats, -0.2, LEVELS.firstY - 0.52, 18.75);
  // Crisp White C-Frame Bottom Slab for 9'-0" x 4'-0" Front Road-Side Balcony (X: +3.3..+12.65, Z: 17.5..21.55)
  ceilings[0].add(boxMesh(9.35, 0.72, 4.05, mats.crispWhiteStucco, 7.98, LEVELS.firstY - 0.26, 19.52, 3));
  for (const lx of [5.2, 8.0, 10.8]) {
    addRecessedDownlight(ceilings[0], mats, lx, LEVELS.firstY - 0.62, 19.5);
  }
  floor0.add(ceilings[0]);
  scene.add(floor0);

  // ============================================================================
  // C. FIRST FLOOR PLAN (25'-0" x 35'-0" + 9'-0" x 4'-0" WHITE C-FRAME BALCONY)
  //    - Left Volume (X: -12.5..-1.6): Crisp White Mass w/ Corner Charcoal 3D Box + Horizontal Teak Wood & Window
  //    - Right Volume (X: -1.6..+12.5): Dark Charcoal Split-Face Slate + Top-Right Teak Panel + White C-Frame Balcony
  //      lined inside ceiling & right wall with Horizontal Teak Planks & Recessed Warm Spotlights!
  // ============================================================================
  const y1 = LEVELS.firstY; // 12.5'
  const h1 = LEVELS.terraceY - LEVELS.firstY - 0.5; // 10.5'

  floor1.add(boxMesh(24.6, 0.06, 34.6, mats.creamStoneFloor, 0.0, y1 + 0.03, 0.0, 4, false, true));
  floor1.add(boxMesh(12.1, 0.06, 2.45, mats.flamedGreyGranite, -3.0, y1 + 0.03, 18.72, 2, false, true));
  floor1.add(boxMesh(8.9, 0.12, 3.92, mats.romanTravertine, 7.9, y1 + 0.06, 19.48, 3, false, true));

  // 1) North Wall (Z = -17.2): Study Window + Attached Toilet Ventilator + Kitchen Sink Window
  addWallEW(floor1, mats, -17.2, -12.5, 12.5, y1, h1, 0.6, mats.crispWhiteStucco, [
    { from: -8.5, to: -4.2, sill: 2.2, head: 8.2, type: "window", panes: 2 },
    { from: 0.6, to: 2.7, sill: 5.4, head: 8.0, type: "window", panes: 1 },
    { from: 6.5, to: 9.8, sill: 3.3, head: 7.9, type: "window", panes: 2 },
  ]);
  // 2) East Wall (X = +12.2): Dining/Living Window
  addWallNS(floor1, mats, 12.2, -17.5, 17.5, y1, h1, 0.6, mats.crispWhiteStucco, [
    { from: -1.4, to: 3.4, sill: 2.0, head: 8.2, type: "window", panes: 2 },
  ]);
  // 3) West Wall (X = -12.2): Common Toilet Ventilator w/ Concrete Chajja Hood
  addWallNS(floor1, mats, -12.2, -17.5, 17.5, y1, h1, 0.6, mats.crispWhiteStucco, [
    { from: 2.8, to: 4.9, sill: 5.0, head: 8.0, type: "window", panes: 1 },
  ]);
  floor1.add(boxMesh(0.95, 0.22, 3.0, mats.crispWhiteStucco, -12.75, y1 + 8.15, 3.85, 2));

  // 4a) First Floor South Facade — LEFT PROUD WHITE VOLUME (X: -12.5..-1.8)
  addWallEW(floor1, mats, 17.25, -12.5, -1.8, y1, h1, 0.66, mats.crispWhiteStucco, [
    { from: -8.6, to: -4.0, sill: 1.9, head: 8.0, type: "window", panes: 2, transom: true, curtains: true },
  ]);
  // SIGNATURE CHARCOAL 3D FLOATING CORNER BOX + HORIZONTAL TEAK CLADDING (X: -12.65..-3.55, wrapping West Z: 13.8..17.65)
  // Horizontal Teak Wood Plank Panel beside Bedroom 2 Window & returning around SW Corner!
  floor1.add(boxMesh(3.9, 6.1, 0.36, mats.horizontalTeakCladding, -10.58, y1 + 4.95, 17.68, 2.2));
  floor1.add(boxMesh(0.36, 6.1, 3.6, mats.horizontalTeakCladding, -12.58, y1 + 4.95, 15.85, 2.2));
  // Projecting Charcoal-Grey 3D Box Hood, Sill & Jambs framing BOTH the Teak Panel & Bedroom 2 Window!
  floor1.add(boxMesh(9.35, 0.34, 1.05, mats.charcoalFrame, -8.12, y1 + 8.17, 17.85, 2)); // Top Charcoal Hood
  floor1.add(boxMesh(9.35, 0.34, 1.05, mats.charcoalFrame, -8.12, y1 + 1.73, 17.85, 2)); // Bottom Charcoal Sill
  floor1.add(boxMesh(0.34, 6.78, 1.05, mats.charcoalFrame, -3.62, y1 + 4.95, 17.85, 2)); // Right Charcoal Jamb
  // West Corner Return of Charcoal Box Hood & Sill
  floor1.add(boxMesh(0.95, 0.34, 4.15, mats.charcoalFrame, -12.75, y1 + 8.17, 15.95, 2));
  floor1.add(boxMesh(0.95, 0.34, 4.15, mats.charcoalFrame, -12.75, y1 + 1.73, 15.95, 2));

  // 4b) First Floor South Facade — RIGHT CHARCOAL SPLIT-SLATE & WOOD VOLUME (X: -1.8..+12.5)
  addWallEW(floor1, mats, 17.15, -1.8, 12.5, y1, h1, 0.6, mats.charcoalSplitSlate, [
    { from: -1.1, to: 1.9, sill: 0.0, head: 8.2, type: "walnutEntranceDoor", into: "N" },
    { from: 3.9, to: 9.6, sill: 0.1, head: 8.1, type: "glassDoor", panes: 3, curtains: true },
  ]);
  // Horizontal Teak Wood Accent Cladding on Rear Balcony Right Wall (X: 9.65..12.1) & Black Up/Down Wall Sconces!
  floor1.add(boxMesh(2.45, 8.6, 0.14, mats.horizontalTeakCladding, 10.88, y1 + 4.4, 17.5, 2.2));
  addWallSconce(floor1, mats, 2.85, y1 + 5.7, 17.52, "Z");
  addWallSconce(floor1, mats, 10.85, y1 + 5.7, 17.62, "Z");
  addWallSconce(floor1, mats, -1.48, y1 + 5.7, 17.54, "Z");

  // SIGNATURE CRISP WHITE C-SHAPED BALCONY RIGHT CHEEK WALL + INNER HORIZONTAL TEAK LINING (X = +12.3, Z: 17.5..21.55)
  floor1.add(boxMesh(0.72, h1 + 0.35, 4.05, mats.crispWhiteStucco, 12.3, y1 + (h1 + 0.35) * 0.5, 19.52, 3));
  floor1.add(boxMesh(0.14, h1 - 0.55, 3.85, mats.horizontalTeakCladding, 11.9, y1 + (h1 - 0.55) * 0.5 + 0.1, 19.45, 2.2));

  // Trailing Green Balcony Corner Cascade spilling gently over Front-Right Balcony Slab (matching reference photo!)
  addBalconyCornerCascade(floor1, mats, 9.7, 11.8, y1 + 0.12, 21.48);

  // Frameless Tempered Glass Railings with Slim Charcoal Top Rail & Chrome Standoff Clamps
  // First Floor Landing Railing (X: -9.1..+3.25, Z = 19.92)
  floor1.add(boxMesh(12.35, 0.09, 0.11, mats.charcoalFrame, -2.92, y1 + 3.25, 19.92, 1));
  const landGlassS = boxMesh(12.2, 3.1, 0.06, mats.glass, -2.92, y1 + 1.62, 19.92, 3, false, false);
  landGlassS.userData.noAO = true;
  floor1.add(landGlassS);

  // Front Road-Side Balcony (9'-0" x 4'-0") Glass Railing (X: +3.35..+11.9, Z = 21.42; Left return X = +3.38)
  floor1.add(boxMesh(8.55, 0.1, 0.12, mats.charcoalFrame, 7.62, y1 + 3.35, 21.42, 1));
  floor1.add(boxMesh(0.12, 0.1, 3.9, mats.charcoalFrame, 3.38, y1 + 3.35, 19.48, 1));
  const balGlassS = boxMesh(8.45, 3.18, 0.07, mats.glass, 7.62, y1 + 1.68, 21.42, 3, false, false);
  const balGlassW = boxMesh(0.07, 3.18, 3.8, mats.glass, 3.38, y1 + 1.68, 19.48, 2, false, false);
  balGlassS.userData.noAO = true;
  balGlassW.userData.noAO = true;
  floor1.add(balGlassS, balGlassW);

  // ============================================================================
  // FIRST FLOOR INTERIOR PARTITIONS (100% Exact Match to Uploaded Plan)
  // ============================================================================
  addWallNS(floor1, mats, -0.8, -16.9, 1.45, y1, h1, 0.42, mats.warmPlaster, [
    { from: -12.5, to: -10.1, sill: 0, head: 7.5, type: "door", hinge: "max", into: "E" },
  ]);
  addWallEW(floor1, mats, 1.45, -11.9, -0.8, y1, h1, 0.42, mats.warmPlaster, [
    { from: -4.0, to: -1.3, sill: 0, head: 7.8, type: "door", hinge: "max", into: "N" },
  ]);
  addWallNS(floor1, mats, 4.1, -16.9, -7.2, y1, h1, 0.42, mats.warmPlaster, []);
  addWallEW(floor1, mats, -9.9, -0.8, 4.1, y1, h1, 0.4, mats.warmPlaster, []);
  addWallNS(floor1, mats, -0.8, -9.9, -7.2, y1, h1, 0.42, mats.warmPlaster, []);

  addWallEW(floor1, mats, -7.0, 7.2, 11.9, y1, h1, 0.42, mats.warmPlaster, []);
  addWallEW(floor1, mats, -2.0, 7.2, 11.9, y1, h1, 0.42, mats.warmPlaster, []);
  addWallNS(floor1, mats, 7.2, -7.0, -2.0, y1, h1, 0.4, mats.goldenOak, [
    { from: -5.9, to: -3.1, sill: 0, head: 7.8, type: "poojaDoor" },
  ]);

  addWallNS(floor1, mats, -4.9, 1.45, 6.35, y1, h1, 0.42, mats.warmPlaster, [
    { from: 3.6, to: 5.9, sill: 0, head: 7.5, type: "door", hinge: "max", into: "W" },
  ]);
  addWallEW(floor1, mats, 6.35, -11.9, -4.9, y1, h1, 0.42, mats.warmPlaster, []);

  addWallEW(floor1, mats, 6.35, -4.9, -1.6, y1, h1, 0.42, mats.warmPlaster, [
    { from: -4.5, to: -1.9, sill: 0, head: 7.8, type: "door", hinge: "max", into: "S" },
  ]);
  addWallNS(floor1, mats, -1.6, 6.35, 16.9, y1, h1, 0.44, mats.warmPlaster, []);

  // ============================================================================
  // FIRST FLOOR FURNITURE & FIXTURES
  // ============================================================================
  floor1.add(createStudyWorkspaceSet(mats, y1));
  floor1.add(
    createBedroomSuite(mats, y1, {
      cx: -8.7,
      cz: -5.2,
      headDir: "W",
      accentMat: mats.fabricOlive,
      wardrobe: { wx: -8.9, wz: 0.56, ww: 5.3, wd: 1.32 },
      tvEastWallX: -1.02,
    })
  );
  floor1.add(createAttachedToiletSet(mats, y1));
  floor1.add(createCommonToiletSet(mats, y1));
  floor1.add(
    createBedroomSuite(mats, y1, {
      cx: -8.7,
      cz: 12.1,
      headDir: "W",
      accentMat: mats.fabricIndigo,
      wardrobe: { wx: -8.9, wz: 7.25, ww: 5.2, wd: 1.32 },
    })
  );
  floor1.add(createDiningAndNicheSet(mats, y1));
  floor1.add(createNorthEastKitchenSet(mats, y1));
  floor1.add(createEastPoojaRoomSet(mats, y1));
  floor1.add(createSouthEastLivingRoomSet(mats, y1));

  addRoomLight(floor1, 5.5, y1 + 8.6, 10.5, 0xffdba8, 175, 26);
  addRoomLight(floor1, 7.8, y1 + 8.8, 19.3, 0xffd699, 95, 16);   // Warm Front Balcony Soffit Ambience!
  addRoomLight(floor1, 3.1, y1 + 8.6, -2.4, 0xffdba8, 145, 22);
  addRoomLight(floor1, 8.2, y1 + 8.4, -12.0, 0xffe4bc, 130, 18);
  addRoomLight(floor1, -6.2, y1 + 8.5, -5.2, 0xffd6a0, 145, 22);
  addRoomLight(floor1, -6.2, y1 + 8.5, -14.0, 0xffe2ba, 115, 16);
  addRoomLight(floor1, -6.8, y1 + 8.5, 11.8, 0xffd6a0, 135, 20);

  // First Floor Ceiling Slab + SIGNATURE WHITE C-FRAME TOP BALCONY HOOD & HORIZONTAL TEAK SOFFIT W/ 4 DOWNLIGHTS!
  ceilings[1].add(boxMesh(25.0, 0.56, 35.0, mats.crispWhiteStucco, 0.0, LEVELS.terraceY - 0.28, 0.0, 6));
  // White C-Frame Top Roof Slab (X: +3.3..+12.66, Z: 17.45..21.55)
  ceilings[1].add(boxMesh(9.36, 0.68, 4.1, mats.crispWhiteStucco, 7.98, LEVELS.terraceY - 0.42, 19.5, 3));
  // Warm Horizontal Teak Plank Balcony Ceiling Soffit + 4 Recessed Warm LED Puck Spotlights!
  ceilings[1].add(boxMesh(8.6, 0.1, 3.85, mats.horizontalTeakCladding, 7.62, LEVELS.terraceY - 0.78, 19.48, 2.2));
  for (const lx of [4.6, 6.6, 8.6, 10.6]) {
    addRecessedDownlight(ceilings[1], mats, lx, LEVELS.terraceY - 0.83, 19.55);
  }
  // Sleek Charcoal-Edged Canopy Hood over 1st-Floor Main Entrance Door (X: -1.8..+2.8, Z: 17.4..19.95)
  ceilings[1].add(boxMesh(4.6, 0.36, 2.55, mats.charcoalFrame, 0.5, LEVELS.terraceY - 0.9, 18.7, 2));
  ceilings[1].add(boxMesh(4.2, 0.08, 2.25, mats.crispWhiteStucco, 0.5, LEVELS.terraceY - 1.09, 18.65, 2));
  addRecessedDownlight(ceilings[1], mats, 0.5, LEVELS.terraceY - 1.13, 18.65);

  floor1.add(ceilings[1]);
  scene.add(floor1);

  // ============================================================================
  // D. ROOF TERRACE & REFERENCE ELEVATION CROWN (Y = 23.5')
  //    - Left Volume: Proud Crisp White Parapet w/ Groove Reveal + Recessed Charcoal Pergola
  //      & Vertical Teak Timber Louver Screen + Stepped White Rear Crown!
  //    - Right Volume: Charcoal Split-Face Slate Upper Fascia + Top-Right Horizontal Teak Accent Band!
  // ============================================================================
  const y2 = LEVELS.terraceY; // 23.5'
  floor2.add(boxMesh(24.6, 0.06, 34.6, mats.coolTerraceTile, 0.0, y2 + 0.03, 0.0, 4, false, true));

  // Rear & Side Parapet Walls
  floor2.add(boxMesh(25.0, 3.2, 0.48, mats.crispWhiteStucco, 0.0, y2 + 1.6, -17.26, 4));
  floor2.add(boxMesh(0.48, 3.2, 23.0, mats.crispWhiteStucco, -12.26, y2 + 1.6, -5.75, 4));
  floor2.add(boxMesh(0.48, 3.4, 35.0, mats.crispWhiteStucco, 12.26, y2 + 1.7, 0.0, 4));

  // 1) Left Front Proud Off-White Parapet Wall (X: -12.5..-1.8, Z = 17.28, height 4.1') + Horizontal Shadow Groove!
  floor2.add(boxMesh(10.7, 4.15, 0.62, mats.crispWhiteStucco, -7.15, y2 + 2.075, 17.26, 3));
  floor2.add(boxMesh(0.62, 4.15, 4.6, mats.crispWhiteStucco, -12.25, y2 + 2.075, 15.25, 3));
  floor2.add(boxMesh(10.82, 0.08, 0.68, mats.charcoalFrame, -7.15, y2 + 2.95, 17.28, 1)); // Crisp reveal groove!

  // 2) Right Front Charcoal Split-Face Slate Fascia + Top-Right Horizontal Teak Wood Accent Band (exact match to photo!)
  floor2.add(boxMesh(10.1, 3.25, 0.56, mats.charcoalSplitSlate, 3.25, y2 + 1.625, 17.15, 2.5));
  floor2.add(boxMesh(10.2, 0.16, 0.68, mats.charcoalFrame, 3.25, y2 + 3.3, 17.15, 1)); // Charcoal slate coping trim
  // Top-Right Horizontal Teak Wood Cladding Panel (X: +8.3..+12.5, Z = 17.18) + Warm Uplight Sconce!
  floor2.add(boxMesh(4.2, 3.05, 0.58, mats.horizontalTeakCladding, 10.4, y2 + 1.525, 17.18, 2.2));
  floor2.add(boxMesh(1.4, 0.07, 0.12, mats.ledCoveStrip, 10.4, y2 + 0.18, 17.52, 1, false));

  // 3) Rooftop Architectural Pergola & Vertical Teak Timber Louver Crown on Left Terrace (X: -12.45..-2.1, Z: 5.5..15.8)
  const pergH = 7.4;
  // Stepped Crisp White Backdrop Crown behind Pergola (X: -12.5..-5.2, Z: 4.5..10.5, rising to Y + 8.8')
  floor2.add(boxMesh(7.3, 8.8, 6.0, mats.crispWhiteStucco, -8.85, y2 + 4.4, 7.5, 3));
  // Covered Canopy Portion on West Half (X: -12.45..-7.6, Z: 10.5..15.6) w/ Warm Recessed Ceiling Downlight
  floor2.add(boxMesh(4.9, 0.34, 5.2, mats.crispWhiteStucco, -10.0, y2 + pergH - 0.15, 13.05, 2));
  addRecessedDownlight(floor2, mats, -9.8, y2 + pergH - 0.32, 13.2);
  // Vertical Teak Timber Louver Screen wrapping Front-Left & West of Rooftop Pergola!
  for (let sx = -12.35; sx <= -8.45; sx += 0.38) {
    floor2.add(boxMesh(0.14, pergH - 0.2, 0.24, mats.teak, sx, y2 + (pergH - 0.2) * 0.5, 15.65, 2));
  }
  for (let sz = 10.6; sz <= 15.5; sz += 0.42) {
    floor2.add(boxMesh(0.24, pergH - 0.2, 0.14, mats.teak, -12.38, y2 + (pergH - 0.2) * 0.5, sz, 2));
  }
  // Charcoal-Steel Perimeter Pergola Beam & Open Slatted Sun Rafters extending East (X: -8.4..-2.1, Z: 10.5..15.7)
  floor2.add(boxMesh(10.45, 0.36, 0.32, mats.charcoalFrame, -7.28, y2 + pergH, 15.65, 1)); // Front beam
  floor2.add(boxMesh(6.4, 0.36, 0.32, mats.charcoalFrame, -5.25, y2 + pergH, 10.65, 1));  // Rear beam
  floor2.add(boxMesh(0.32, 0.36, 5.3, mats.charcoalFrame, -2.2, y2 + pergH, 13.15, 1));   // Right end beam
  floor2.add(boxMesh(0.32, 0.36, 5.3, mats.charcoalFrame, -12.35, y2 + pergH, 13.15, 1)); // Left end beam
  floor2.add(boxMesh(0.3, pergH, 0.3, mats.charcoalFrame, -2.2, y2 + pergH * 0.5, 15.65, 1)); // Right front steel post
  floor2.add(boxMesh(0.3, pergH, 0.3, mats.charcoalFrame, -2.2, y2 + pergH * 0.5, 10.65, 1)); // Right rear steel post
  for (let rx = -8.0; rx <= -2.6; rx += 0.68) {
    floor2.add(boxMesh(0.16, 0.24, 5.0, mats.charcoalFrame, rx, y2 + pergH, 13.15, 1));
  }

  scene.add(floor2);

  return {
    siteGroup,
    floors: [floor0, floor1, floor2],
    ceilings,
    interiorLights,
  };
}
