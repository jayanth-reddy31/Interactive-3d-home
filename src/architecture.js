import * as THREE from "three";
import { LEVELS } from "./planData.js";
import {
  boxMesh,
  createPlanter,
  createLinearPlanterBoxEW,
  createGroundBigOpenHallAndStore,
  createModernPoojaMandir,
  createModular2BHKKitchen,
  createCompactDiningSet,
  createLivingLoungeSet,
  createBedroomSuite,
  createWashroomFixtures,
  createEntranceFoyerSet,
} from "./furniture.js";

function addWindowSecurityRodsEW(group, mats, z, x1, x2, y0, h, barMat = null) {
  const cx = (x1 + x2) * 0.5;
  const w = Math.abs(x2 - x1) - 0.24;
  if (w <= 0.4) return;
  const bars = Math.max(2, Math.floor(h / 1.35));
  for (let i = 1; i <= bars; i++) {
    const py = y0 + (i / (bars + 1)) * h;
    group.add(boxMesh(w, 0.045, 0.045, barMat || mats.champagneBronze, cx, py, z, 1, false, false));
  }
}

function addWindowSecurityRodsNS(group, mats, x, z1, z2, y0, h, barMat = null) {
  const cz = (z1 + z2) * 0.5;
  const d = Math.abs(z2 - z1) - 0.24;
  if (d <= 0.4) return;
  const bars = Math.max(2, Math.floor(h / 1.35));
  for (let i = 1; i <= bars; i++) {
    const py = y0 + (i / (bars + 1)) * h;
    group.add(boxMesh(0.045, 0.045, d, barMat || mats.champagneBronze, x, py, cz, 1, false, false));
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
  const frameMat = op.whiteFrame ? mats.whiteMetalPicket : mats.champagneBronze;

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
    const panes = op.panes || (w > 4.6 ? 2 : 1);
    for (let p = 1; p < panes; p++) {
      const mx = x1 + (p / panes) * w;
      group.add(boxMesh(0.12, h, ft * 0.9, frameMat, mx, y0 + h * 0.5, z, 2));
    }
    const glassPane = boxMesh(w - 0.22, h - 0.22, 0.06, mats.glass, cx, y0 + h * 0.5, z, 4, false, false);
    glassPane.userData.noAO = true;
    group.add(glassPane);
    addWindowSecurityRodsEW(group, mats, z + (z < 0 ? -0.1 : 0.1), x1, x2, y0, h, frameMat);
  } else if (type === "glassDoor") {
    group.add(boxMesh(w, 0.16, ft, frameMat, cx, y0 + h - 0.08, z, 2));
    group.add(boxMesh(0.16, h, ft, frameMat, x1 + 0.08, y0 + h * 0.5, z, 2));
    group.add(boxMesh(0.16, h, ft, frameMat, x2 - 0.08, y0 + h * 0.5, z, 2));
    group.add(boxMesh(0.12, h - 0.16, 0.12, frameMat, cx, y0 + h * 0.5, z, 2));
    const doorGlass = boxMesh(w - 0.24, h - 0.18, 0.07, mats.glass, cx, y0 + h * 0.5, z, 2, false, false);
    doorGlass.userData.noAO = true;
    group.add(doorGlass);
  } else if (type === "walnutEntranceDoor") {
    // Rich Dark-Walnut Horizontal-Plank Main Entrance Door (matching user's uploaded reference photo!)
    group.add(boxMesh(w, 0.18, ft + 0.06, mats.flutedWalnut, cx, y0 + h - 0.09, z, 2));
    group.add(boxMesh(0.18, h, ft + 0.06, mats.flutedWalnut, x1 + 0.09, y0 + h * 0.5, z, 2));
    group.add(boxMesh(0.18, h, ft + 0.06, mats.flutedWalnut, x2 - 0.09, y0 + h * 0.5, z, 2));
    if (op.closed) {
      group.add(boxMesh(w - 0.28, h - 0.18, 0.18, mats.teak, cx, y0 + (h - 0.18) * 0.5, z, 2));
      group.add(boxMesh(0.06, 1.8, 0.26, mats.antiqueBrass, x2 - 0.45, y0 + 3.6, z, 1));
    } else {
      const leafW = Math.min(3.0, w - 0.28);
      const piv = new THREE.Group();
      piv.position.set(x1 + 0.15, y0, z);
      piv.rotation.y = op.into === "N" ? 1.32 : -1.32;
      piv.add(boxMesh(leafW, h - 0.18, 0.16, mats.teak, leafW * 0.5, (h - 0.18) * 0.5, 0, 2));
      piv.add(boxMesh(0.06, 1.7, 0.26, mats.antiqueBrass, leafW - 0.28, 3.6, 0, 1));
      group.add(piv);
    }
  } else {
    group.add(boxMesh(w, 0.16, ft, mats.goldenOak, cx, y0 + h - 0.08, z, 2));
    group.add(boxMesh(0.16, h, ft, mats.goldenOak, x1 + 0.08, y0 + h * 0.5, z, 2));
    group.add(boxMesh(0.16, h, ft, mats.goldenOak, x2 - 0.08, y0 + h * 0.5, z, 2));

    const leafW = Math.min(2.75, w - 0.28);
    const hingeAtMax = op.hinge === "max";
    const intoNorth = op.into === "N";
    const ang = 1.3;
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
  const frameMat = op.whiteFrame ? mats.whiteMetalPicket : mats.champagneBronze;

  if (type === "open") {
    group.add(boxMesh(ft, 0.14, d, mats.goldenOak, x, y0 + h - 0.07, cz, 2));
    group.add(boxMesh(ft, h, 0.14, mats.goldenOak, x, y0 + h * 0.5, z1 + 0.07, 2));
    group.add(boxMesh(ft, h, 0.14, mats.goldenOak, x, y0 + h * 0.5, z2 - 0.07, 2));
    return;
  }

  if (type === "window") {
    group.add(boxMesh(ft, 0.15, d, frameMat, x, y0 + 0.075, cz, 2));
    group.add(boxMesh(ft, 0.15, d, frameMat, x, y0 + h - 0.075, cz, 2));
    group.add(boxMesh(ft, h, 0.15, frameMat, x, y0 + h * 0.5, z1 + 0.075, 2));
    group.add(boxMesh(ft, h, 0.15, frameMat, x, y0 + h * 0.5, z2 - 0.075, 2));
    if (d > 4.6) {
      group.add(boxMesh(ft * 0.9, h, 0.12, frameMat, x, y0 + h * 0.5, cz, 2));
    }
    const glassPane = boxMesh(0.06, h - 0.22, d - 0.22, mats.glass, x, y0 + h * 0.5, cz, 4, false, false);
    glassPane.userData.noAO = true;
    group.add(glassPane);
    addWindowSecurityRodsNS(group, mats, x + (x < 0 ? -0.1 : 0.1), z1, z2, y0, h, frameMat);
  } else if (type === "glassDoor") {
    group.add(boxMesh(ft, 0.16, d, frameMat, x, y0 + h - 0.08, cz, 2));
    group.add(boxMesh(ft, h, 0.16, frameMat, x, y0 + h * 0.5, z1 + 0.08, 2));
    group.add(boxMesh(ft, h, 0.16, frameMat, x, y0 + h * 0.5, z2 - 0.08, 2));
    group.add(boxMesh(0.12, h - 0.16, 0.12, frameMat, x, y0 + h * 0.5, cz, 2));
    const doorGlass = boxMesh(0.07, h - 0.18, d - 0.24, mats.glass, x, y0 + h * 0.5, cz, 2, false, false);
    doorGlass.userData.noAO = true;
    group.add(doorGlass);
  } else {
    group.add(boxMesh(ft, 0.16, d, mats.goldenOak, x, y0 + h - 0.08, cz, 2));
    group.add(boxMesh(ft, h, 0.16, mats.goldenOak, x, y0 + h * 0.5, z1 + 0.08, 2));
    group.add(boxMesh(ft, h, 0.16, mats.goldenOak, x, y0 + h * 0.5, z2 - 0.08, 2));

    const leafD = Math.min(2.75, d - 0.28);
    const hingeAtMax = op.hinge === "max";
    const intoEast = op.into === "E";
    const ang = 1.3;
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

// Crisp Slender White Vertical-Picket Metal Railing (exact replica of user's uploaded elevation photo!)
function addWhiteVerticalPicketRailingEW(group, mats, z, x1, x2, y0, h = 3.35) {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const w = maxX - minX;
  const cx = (minX + maxX) * 0.5;
  group.add(boxMesh(w, 0.1, 0.12, mats.whiteMetalPicket, cx, y0 + h, z, 1));
  group.add(boxMesh(w, 0.07, 0.09, mats.whiteMetalPicket, cx, y0 + 0.15, z, 1));
  const count = Math.max(4, Math.round(w / 0.42));
  for (let i = 0; i <= count; i++) {
    const px = minX + (i / count) * w;
    group.add(boxMesh(0.055, h - 0.15, 0.055, mats.whiteMetalPicket, px, y0 + 0.15 + (h - 0.15) * 0.5, z, 1));
  }
}

function addWhiteVerticalPicketRailingNS(group, mats, x, z1, z2, y0, h = 3.35) {
  const minZ = Math.min(z1, z2);
  const maxZ = Math.max(z1, z2);
  const d = maxZ - minZ;
  const cz = (minZ + maxZ) * 0.5;
  group.add(boxMesh(0.12, 0.1, d, mats.whiteMetalPicket, x, y0 + h, cz, 1));
  group.add(boxMesh(0.09, 0.07, d, mats.whiteMetalPicket, x, y0 + 0.15, cz, 1));
  const count = Math.max(4, Math.round(d / 0.42));
  for (let i = 0; i <= count; i++) {
    const pz = minZ + (i / count) * d;
    group.add(boxMesh(0.055, h - 0.15, 0.055, mats.whiteMetalPicket, x, y0 + 0.15 + (h - 0.15) * 0.5, pz, 1));
  }
}

// Trailing Curtain-Creeper Vine Strands (Vernonia elaeagnifolia) cascading down over Red Terracotta Box & White Brick!
function addTrailingCurtainVinesEW(group, mats, x1, x2, yTop, z, maxDrop = 6.4) {
  const minX = Math.min(x1, x2);
  const span = Math.abs(x2 - x1);
  const strands = Math.max(10, Math.round(span / 0.44));

  for (let i = 0; i <= strands; i++) {
    const px = minX + (i / strands) * span;
    const seed = Math.sin(i * 19.7 + 3.1) * 0.5 + 0.5;
    // Top crown foliage cluster along parapet/box lip
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24 + seed * 0.12, 0),
      i % 2 === 0 ? mats.foliage : mats.foliageLight
    );
    crown.position.set(px, yTop + 0.08, z);
    crown.castShadow = true;
    group.add(crown);

    // Long slender hanging vine strand with delicate leaflets casting dappled wall shadows!
    const strandLen = (0.32 + seed * 0.68) * maxDrop;
    const beads = Math.max(3, Math.round(strandLen / 0.42));
    for (let b = 1; b <= beads; b++) {
      const t = b / beads;
      const r = (0.14 - t * 0.055) * (0.85 + (b % 2) * 0.25);
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(0.055, r), 6, 5),
        (i + b) % 2 === 0 ? mats.foliageLight : mats.foliage
      );
      leaf.scale.set(0.75, 1.85, 0.55);
      leaf.position.set(px + Math.sin(b * 1.7 + i) * 0.06, yTop - b * 0.4, z);
      leaf.castShadow = true;
      group.add(leaf);
    }
  }
}

// OUTSIDE CLOCKWISE EXTERNAL STAIRCASE (West / SW Exterior Bay: X = -17.3..-11.6, Z = 1.5..12.3)
function buildOutsideWestStaircase(group, mats, yStart, riseTotal = 11.0) {
  const g = new THREE.Group();
  const halfRise = riseTotal * 0.5;
  const steps = 8;
  const zNorth = 4.75; // Leaves full 3'-3" x 6'-0" unobstructed arrival verandah porch in front of Main Door (Z = 1.5..4.75)!
  const zSouth = 9.55;
  const span = zSouth - zNorth;
  const treadD = span / steps;
  const stepRise = halfRise / (steps + 1);
  const slopeAng = Math.atan2(halfRise, span);
  const strLen = Math.hypot(span, halfRise) + 0.4;

  for (const xOff of [-0.85, 0.85]) {
    const s1 = boxMesh(0.14, 0.28, strLen, mats.champagneBronze, -13.0 + xOff, yStart + halfRise * 0.5 - 0.12, (zNorth + zSouth) * 0.5, 2);
    s1.rotation.x = -slopeAng;
    g.add(s1);

    const s2 = boxMesh(0.14, 0.28, strLen, mats.champagneBronze, -15.8 + xOff, yStart + halfRise * 1.5 - 0.12, (zNorth + zSouth) * 0.5, 2);
    s2.rotation.x = slopeAng;
    g.add(s2);
  }

  for (let i = 0; i < steps; i++) {
    const sy = yStart + (i + 1) * stepRise;
    const sz = zNorth + (i + 0.5) * treadD;
    g.add(boxMesh(2.55, 0.16, treadD + 0.12, mats.romanTravertine, -13.0, sy, sz, 2));
    g.add(boxMesh(2.58, 0.05, treadD + 0.14, mats.goldenOak, -13.0, sy + 0.1, sz, 2));
  }

  const midY = yStart + halfRise;
  g.add(boxMesh(5.5, 0.34, 2.65, mats.crispWhiteStucco, -14.45, midY - 0.1, 10.9, 2));
  g.add(boxMesh(5.4, 0.08, 2.55, mats.romanTravertine, -14.45, midY + 0.1, 10.9, 2));

  for (let i = 0; i < steps; i++) {
    const sy = midY + (i + 1) * stepRise;
    const sz = zSouth - (i + 0.5) * treadD;
    g.add(boxMesh(2.55, 0.16, treadD + 0.12, mats.romanTravertine, -15.8, sy, sz, 2));
    g.add(boxMesh(2.58, 0.05, treadD + 0.14, mats.goldenOak, -15.8, sy + 0.1, sz, 2));
  }

  const hr1 = boxMesh(0.1, 0.1, strLen, mats.goldenOak, -14.32, yStart + halfRise * 0.5 + 3.0, (zNorth + zSouth) * 0.5, 2);
  hr1.rotation.x = -slopeAng;
  const hr2 = boxMesh(0.1, 0.1, strLen, mats.goldenOak, -14.48, midY + halfRise * 0.5 + 3.0, (zNorth + zSouth) * 0.5, 2);
  hr2.rotation.x = slopeAng;
  g.add(hr1, hr2);

  group.add(g);
}

function buildStreetGateEW(group, mats, z, x1, x2, y0, h, slatMat, frameMat) {
  const cx = (x1 + x2) * 0.5;
  const w = Math.abs(x2 - x1);
  group.add(boxMesh(0.55, h + 0.35, 0.65, frameMat, Math.min(x1, x2) + 0.25, y0 + (h + 0.35) * 0.5, z, 1.5));
  group.add(boxMesh(0.55, h + 0.35, 0.65, frameMat, Math.max(x1, x2) - 0.25, y0 + (h + 0.35) * 0.5, z, 1.5));
  const innerW = w - 1.15;
  group.add(boxMesh(innerW, 0.14, 0.18, mats.matteBlackMetal, cx, y0 + 0.3, z, 1));
  group.add(boxMesh(innerW, 0.14, 0.18, mats.matteBlackMetal, cx, y0 + h - 0.15, z, 1));
  const slats = 8;
  for (let i = 0; i < slats; i++) {
    const py = y0 + 0.6 + (i / (slats - 1)) * (h - 1.0);
    group.add(boxMesh(innerW - 0.1, 0.24, 0.1, slatMat, cx, py, z, 2));
  }
}

function buildStreetGateNS(group, mats, x, z1, z2, y0, h, slatMat, frameMat) {
  const cz = (z1 + z2) * 0.5;
  const d = Math.abs(z2 - z1);
  group.add(boxMesh(0.65, h + 0.35, 0.55, frameMat, x, y0 + (h + 0.35) * 0.5, Math.min(z1, z2) + 0.25, 1.5));
  group.add(boxMesh(0.65, h + 0.35, 0.55, frameMat, x, y0 + (h + 0.35) * 0.5, Math.max(z1, z2) - 0.25, 1.5));
  const innerD = d - 1.15;
  group.add(boxMesh(0.18, 0.14, innerD, mats.matteBlackMetal, x, y0 + 0.3, cz, 1));
  group.add(boxMesh(0.18, 0.14, innerD, mats.matteBlackMetal, x, y0 + h - 0.15, cz, 1));
  const slats = 8;
  for (let i = 0; i < slats; i++) {
    const py = y0 + 0.6 + (i / (slats - 1)) * (h - 1.0);
    group.add(boxMesh(0.1, 0.24, innerD - 0.1, slatMat, x, py, cz, 2));
  }
}

function createRoadLabelSprite(text, subtext, accent = "#e6c17a") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgba(18, 22, 26, 0.86)";
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 128, 20);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = "700 33px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(text, 256, 62);

  ctx.fillStyle = "#e6dfd3";
  ctx.font = "500 23px system-ui, -apple-system, sans-serif";
  ctx.fillText(subtext, 256, 104);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(13.5, 3.8, 1);
  sp.userData.noAO = true;
  return sp;
}

export function buildEntireHome(scene, mats) {
  const siteGroup = new THREE.Group();
  const floor0 = new THREE.Group(); // Ground Floor (Big Open Hall + Memento Shelves + Bath + Store + Outside Stairs)
  const floor1 = new THREE.Group(); // 1st Floor (3 Zero-Overlap 2BHK Plans with Neat Entrance Foyer!)
  const floor2 = new THREE.Group(); // Plain Open Terrace + Sintex Headroom

  const ceilings = {
    0: new THREE.Group(),
    1: new THREE.Group(),
  };

  // 4 Live-Switchable Elevation Variant Buckets (Default E4 = User's Uploaded Reference Photo!)
  const elevLayers = {
    E4: [],
    E1: [],
    E2: [],
    E3: [],
  };
  function makeElevBucket(key, parent) {
    const grp = new THREE.Group();
    grp.visible = key === "E4";
    parent.add(grp);
    elevLayers[key].push(grp);
    return grp;
  }

  const interiorLights = [];
  function addRoomLight(parent, x, y, z, color = 0xffd8a6, intensity = 165, dist = 28) {
    const light = new THREE.PointLight(color, intensity, dist, 2);
    light.position.set(x, y, z);
    parent.add(light);
    interiorLights.push({ light, baseIntensity: intensity });
  }

  // ============================================================================
  // A. SITE, 40'x30' CORNER PLOT, BOTH 30' ROADS & STREET TREES
  // ============================================================================
  siteGroup.add(boxMesh(240, 0.4, 240, mats.lawn, 0, -0.22, 0, 12, false, true));
  siteGroup.add(boxMesh(170, 0.14, 30.0, mats.asphalt, -10, 0.02, -30.0, 10, false, true));
  siteGroup.add(boxMesh(30.0, 0.14, 170, mats.asphalt, -35.0, 0.025, 10, 10, false, true));

  for (let x = -75; x <= 60; x += 10) {
    siteGroup.add(boxMesh(4.5, 0.03, 0.35, mats.ceramicWhite, x, 0.1, -30.0, 1, false, false));
  }
  for (let z = -65; z <= 75; z += 10) {
    siteGroup.add(boxMesh(0.35, 0.03, 4.5, mats.ceramicWhite, -35.0, 0.1, z, 1, false, false));
  }

  siteGroup.add(boxMesh(40.0, 0.5, 30.0, mats.kadappaFloor, 0, 0.25, 0, 4, false, true));
  siteGroup.add(boxMesh(0.5, 5.2, 30.0, mats.crispWhiteStucco, 19.75, 2.85, 0, 4));
  siteGroup.add(boxMesh(40.0, 5.2, 0.5, mats.crispWhiteStucco, 0, 2.85, 14.75, 4));
  siteGroup.add(createPlanter(mats, -18.4, 0.5, -13.4, 1.35, true));
  siteGroup.add(createPlanter(mats, 18.2, 0.5, -13.6, 1.4, true));

  for (const [tx, tz, sc] of [
    [-55, -50, 1.3],
    [-25, -52, 1.15],
    [5, -52, 1.35],
    [32, -50, 1.2],
    [-56, -12, 1.25],
    [-56, 16, 1.3],
    [32, 8, 1.15],
  ]) {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * sc, 0.68 * sc, 8.5 * sc, 10), mats.flutedWalnut);
    trunk.position.y = 4.25 * sc;
    trunk.castShadow = true;
    tree.add(trunk);
    for (const [cx, cy, cz, r] of [
      [0, 10.5, 0, 4.4],
      [-2.2, 9.2, 1.4, 3.3],
      [2.3, 9.4, -1.2, 3.4],
      [0.4, 12.6, 0.5, 3.1],
    ]) {
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r * sc, 1), mats.foliage);
      crown.position.set(cx * sc, cy * sc, cz * sc);
      crown.castShadow = true;
      tree.add(crown);
    }
    siteGroup.add(tree);
  }

  const northSign = createRoadLabelSprite("NORTH ROAD — 30'-0\" WIDE", "40'-0\" North Frontage • Corner Plot");
  northSign.position.set(0, 3.4, -27.5);
  const westSign = createRoadLabelSprite("WEST ROAD — 30'-0\" WIDE", "30'-0\" West Frontage • Outside Staircase Entry");
  westSign.position.set(-33.0, 3.4, 0);
  siteGroup.add(northSign, westSign);
  scene.add(siteGroup);

  // ============================================================================
  // B. GROUND FLOOR (Y = 1.5' Plinth: Big Open Hall + Memento Shelves + ESE Bath + SE Store)
  // ============================================================================
  const y0 = LEVELS.groundY; // 1.5'
  const h0 = LEVELS.firstY - LEVELS.groundY - 0.5; // 10.5'

  floor0.add(boxMesh(35.0, 1.0, 25.0, mats.creamStoneFloor, 0.0, 1.0, 0.0, 4, true, true));

  // NE Main Entrance Steps & West Outside Staircase Steps
  floor0.add(boxMesh(6.2, 0.35, 2.2, mats.romanTravertine, 10.5, 0.68, -13.2, 3));
  floor0.add(boxMesh(5.6, 0.35, 1.5, mats.romanTravertine, 10.5, 1.05, -12.85, 3));
  floor0.add(boxMesh(2.2, 0.5, 4.2, mats.romanTravertine, -18.0, 0.85, 3.1, 2));

  // Solid Weatherproof Wall separating Ground Hall from Outside West Staircase
  addWallEW(floor0, mats, 1.5, -17.5, -11.25, y0, h0, 0.55, mats.warmPlaster, []);
  addWallNS(floor0, mats, -11.5, 1.5, 12.5, y0, h0, 0.55, mats.warmPlaster, []);

  // ESE Washroom (X: 11.5..17.5, Z: 1.5..6.7) & SE Store Room (X: 11.5..17.5, Z: 6.7..12.5)
  // Note: Space beside Washroom (X: 11.5..17.1, Z: -2.5..+1.5) houses the Illuminated 5-Tier Memento Display Showcase!
  addWallEW(floor0, mats, 1.5, 11.28, 17.15, y0, h0, 0.45, mats.warmPlaster, []);
  addWallEW(floor0, mats, 6.7, 11.5, 17.15, y0, h0, 0.45, mats.warmPlaster, []);
  addWallNS(floor0, mats, 11.5, 1.5, 12.15, y0, h0, 0.45, mats.warmPlaster, [
    { from: 1.85, to: 4.35, sill: 0, head: 7.5, type: "door", hinge: "min", into: "E" },
    { from: 7.05, to: 9.75, sill: 0, head: 7.8, type: "door", hinge: "min", into: "E" },
  ]);

  addWallNS(floor0, mats, 17.2, -12.5, 12.5, y0, h0, 0.6, mats.crispWhiteStucco, [
    { from: -9.2, to: -2.8, sill: 2.0, head: 8.5, type: "window" },
    { from: 2.6, to: 5.2, sill: 5.2, head: 8.0, type: "window" },
  ]);
  addWallEW(floor0, mats, 12.2, -11.5, 17.5, y0, h0, 0.6, mats.crispWhiteStucco, [
    { from: -8.2, to: 2.2, sill: 2.0, head: 8.5, type: "window" },
  ]);

  buildOutsideWestStaircase(floor0, mats, y0, LEVELS.firstY - LEVELS.groundY);
  floor0.add(createGroundBigOpenHallAndStore(mats, y0));
  floor0.add(createWashroomFixtures(mats, y0, 11.75, 1.75, 16.88, 6.48, "W"));

  addRoomLight(floor0, -4.5, y0 + 8.6, -4.5, 0xffe0b2, 195, 32);
  addRoomLight(floor0, 4.0, y0 + 8.6, 4.8, 0xffe0b2, 175, 30);
  addRoomLight(floor0, 14.0, y0 + 8.4, -0.8, 0xffe4b5, 115, 16); // Dedicated warm gallery spotlight on Memento Shelves!

  ceilings[0].add(boxMesh(35.0, 0.6, 17.2, mats.crispWhiteStucco, 0.0, LEVELS.firstY - 0.3, -3.9, 6));
  ceilings[0].add(boxMesh(29.0, 0.6, 7.8, mats.crispWhiteStucco, 3.0, LEVELS.firstY - 0.3, 8.6, 6));
  ceilings[0].add(boxMesh(24.0, 0.6, 2.7, mats.crispWhiteStucco, -5.5, LEVELS.firstY - 0.3, -13.85, 4));
  floor0.add(ceilings[0]);
  scene.add(floor0);

  // ============================================================================
  // C. FIRST FLOOR (Y = 12.5'): NEAT DEDICATED MAIN ENTRANCE FOYER + 3× 2BHK PLANS
  // ============================================================================
  const y1 = LEVELS.firstY; // 12.5'
  const h1 = LEVELS.terraceY - LEVELS.firstY - 0.5; // 10.5'

  floor1.add(boxMesh(34.6, 0.06, 13.8, mats.creamStoneFloor, 0.0, y1 + 0.03, -5.5, 4, false, true));
  floor1.add(boxMesh(28.6, 0.06, 10.8, mats.creamStoneFloor, 3.0, y1 + 0.03, 6.9, 4, false, true));
  floor1.add(boxMesh(23.8, 0.06, 2.6, mats.kadappaFloor, -5.5, y1 + 0.03, -13.85, 4, false, true));

  buildOutsideWestStaircase(floor1, mats, y1, LEVELS.terraceY - LEVELS.firstY);

  // DIGNIFIED 1ST-FLOOR MAIN ENTRANCE DOOR WALL (Z = +1.5, X = -17.5..-11.5):
  // Placed directly straight ahead as you arrive up the stairs onto the covered 6'x3.3' arrival porch!
  addWallEW(floor1, mats, 1.5, -17.2, -11.25, y1, h1, 0.55, mats.romanTravertine, [
    { from: -15.4, to: -12.1, sill: 0, head: 8.1, type: "walnutEntranceDoor", into: "N" }, // GRAND MAIN 2BHK ENTRANCE DOOR!
  ]);
  // Solid interior backing wall between Outside Staircase and SW interior room (zero awkward side door!)
  addWallNS(floor1, mats, -11.5, 1.5, 12.5, y1, h1, 0.55, mats.warmPlaster, []);

  // Shared Rear East & South 1st-Floor Exterior Walls (100% aligned across all 3 options!)
  addWallNS(floor1, mats, 17.2, -12.5, 12.5, y1, h1, 0.6, mats.crispWhiteStucco, [
    { from: -6.6, to: -3.0, sill: 2.2, head: 8.2, type: "window" },
    { from: 4.8, to: 9.2, sill: 3.4, head: 7.8, type: "window" },
  ]);
  addWallEW(floor1, mats, 12.2, -11.5, 17.5, y1, h1, 0.6, mats.crispWhiteStucco, [
    { from: -10.2, to: -7.2, sill: 4.8, head: 8.0, type: "window" },
    { from: -4.5, to: -0.4, sill: 2.2, head: 8.2, type: "window" },
    { from: 2.0, to: 5.0, sill: 5.0, head: 8.0, type: "window" },
  ]);

  const f1VarA = new THREE.Group();
  const f1VarB = new THREE.Group();
  const f1VarC = new THREE.Group();
  f1VarB.visible = false;
  f1VarC.visible = false;

  // --- 2BHK OPTION 1 (A): DEDICATED ENTRANCE FOYER + NW CORNER HALL + SW MASTER + NE BED 2 + SE KITCHEN ---
  f1VarA.add(createEntranceFoyerSet(mats, y1, true));
  // NE Pooja (X: 2.0..6.5, Z: -12.5..-8.5)
  addWallNS(f1VarA, mats, 2.0, -12.0, -8.5, y1, h1, 0.38, mats.goldenOak, []);
  addWallEW(f1VarA, mats, -8.5, 2.0, 6.5, y1, h1, 0.38, mats.goldenOak, [
    { from: 2.65, to: 5.85, sill: 0, head: 7.8, type: "open" },
  ]);
  // NE Bedroom 2 (X: 6.5..17.5, Z: -12.5..-2.0 = 11'-0" x 10'-6") & SE Kitchen (X: 6.5..17.5, Z: -2.0..12.5)
  addWallEW(f1VarA, mats, -2.0, 6.5, 17.0, y1, h1, 0.45, mats.warmPlaster, []);
  addWallNS(f1VarA, mats, 6.5, -12.0, 12.0, y1, h1, 0.45, mats.warmPlaster, [
    { from: -5.2, to: -2.3, sill: 0, head: 7.8, type: "door", hinge: "max", into: "E" }, // NE Bed 2 Door
    { from: -1.7, to: 1.3, sill: 0, head: 8.0, type: "open" },                           // SE Kitchen Archway
  ]);
  // SW Master Bedroom 1 (X: -11.5..+0.5, Z: 1.5..12.5 = 12'-0" x 11'-0") + Common Bath (Z: 1.5..6.5) + Att Bath (Z: 6.5..12.5)
  addWallEW(f1VarA, mats, 1.5, -11.5, 6.5, y1, h1, 0.45, mats.warmPlaster, [
    { from: -10.8, to: -7.9, sill: 0, head: 7.8, type: "door", hinge: "min", into: "S" }, // SW Master Door
    { from: 3.5, to: 6.1, sill: 0, head: 7.5, type: "door", hinge: "max", into: "S" },    // Discreet Common Bath Door
  ]);
  addWallEW(f1VarA, mats, 6.5, 0.5, 6.5, y1, h1, 0.42, mats.warmPlaster, []);
  addWallNS(f1VarA, mats, 0.5, 1.5, 12.0, y1, h1, 0.45, mats.warmPlaster, [
    { from: 7.0, to: 9.5, sill: 0, head: 7.5, type: "door", hinge: "min", into: "E" },    // Private Attached Bath Door
  ]);

  f1VarA.add(createLivingLoungeSet(mats, y1, [-8.2, -10.2], [-8.2, 1.25], "NS"));
  f1VarA.add(createCompactDiningSet(mats, y1, 2.2, -2.6, 0));
  f1VarA.add(createModernPoojaMandir(mats, y1, 2.2, -12.0, 6.3, -8.7, "S"));
  f1VarA.add(createModular2BHKKitchen(mats, y1, 6.75, -1.75, 16.9, 11.9, false));
  f1VarA.add(
    createBedroomSuite(mats, y1, {
      cx: -4.8,
      cz: 8.6,
      headDir: "S",
      accentMat: mats.fabricTerracotta,
      wardrobe: { wx: -3.5, wz: 2.38, ww: 6.2, wd: 1.35 },
    })
  );
  f1VarA.add(
    createBedroomSuite(mats, y1, {
      cx: 13.6,
      cz: -7.6,
      headDir: "E",
      accentMat: mats.fabricIndigo,
      wardrobe: { wx: 13.0, wz: -2.8, ww: 5.8, wd: 1.3 },
    })
  );
  f1VarA.add(createWashroomFixtures(mats, y1, 0.75, 1.75, 6.25, 6.28, "N"));
  f1VarA.add(createWashroomFixtures(mats, y1, 0.75, 6.75, 6.25, 11.9, "W"));

  // --- 2BHK OPTION 2 (B): DEDICATED 12'x4' ENTRANCE FOYER + 25' CENTRAL GREAT HALL + SPLIT SUITES ---
  f1VarB.add(createEntranceFoyerSet(mats, y1, false));
  addWallEW(f1VarB, mats, -2.5, -17.0, -5.5, y1, h1, 0.45, mats.warmPlaster, []);
  addWallEW(f1VarB, mats, 1.5, -11.5, -5.5, y1, h1, 0.45, mats.warmPlaster, []);
  addWallEW(f1VarB, mats, 6.0, -11.5, -5.5, y1, h1, 0.42, mats.warmPlaster, []);
  addWallNS(f1VarB, mats, -5.5, -12.0, 12.0, y1, h1, 0.45, mats.warmPlaster, [
    { from: -5.8, to: -2.9, sill: 0, head: 7.8, type: "door", hinge: "max", into: "W" }, // NW Bed 1 Door
    { from: -2.2, to: 1.2, sill: 0, head: 8.2, type: "open" },                           // Grand Foyer Welcome Portal!
    { from: 2.0, to: 5.4, sill: 0, head: 8.0, type: "open" },                            // Open Study Nook Arch
    { from: 6.4, to: 8.9, sill: 0, head: 7.5, type: "door", hinge: "min", into: "W" },   // Common Bath Door
  ]);
  // Built-in Study Desk inside Study Nook (X: -11.2..-9.8, Z: 2.2..5.4)
  f1VarB.add(boxMesh(1.45, 0.12, 3.2, mats.goldenOak, -10.5, y1 + 2.45, 3.75, 2));
  f1VarB.add(boxMesh(1.2, 0.12, 1.2, mats.fabricCream, -9.2, y1 + 1.5, 3.75, 1));

  addWallNS(f1VarB, mats, 2.0, -12.0, -8.5, y1, h1, 0.38, mats.goldenOak, []);
  addWallEW(f1VarB, mats, -8.5, 2.0, 6.5, y1, h1, 0.38, mats.goldenOak, [
    { from: 2.65, to: 5.85, sill: 0, head: 7.8, type: "open" },
  ]);
  addWallEW(f1VarB, mats, -1.5, 6.5, 17.0, y1, h1, 0.42, mats.warmPlaster, [
    { from: 7.1, to: 9.6, sill: 0, head: 7.5, type: "door", hinge: "min", into: "S" },
  ]);
  addWallEW(f1VarB, mats, 3.0, 6.5, 17.0, y1, h1, 0.45, mats.warmPlaster, []);
  addWallNS(f1VarB, mats, 6.5, -12.0, 12.0, y1, h1, 0.45, mats.warmPlaster, [
    { from: -11.6, to: -8.7, sill: 0, head: 7.8, type: "door", hinge: "min", into: "E" },
    { from: 4.0, to: 8.2, sill: 0, head: 8.0, type: "open" },
  ]);

  f1VarB.add(createLivingLoungeSet(mats, y1, [-3.9, -5.2], [6.25, -5.2], "EW"));
  f1VarB.add(createCompactDiningSet(mats, y1, 0.6, 8.2, 0));
  f1VarB.add(createModernPoojaMandir(mats, y1, 2.2, -12.0, 6.3, -8.7, "S"));
  f1VarB.add(createModular2BHKKitchen(mats, y1, 6.75, 3.25, 16.9, 11.9, false));
  f1VarB.add(
    createBedroomSuite(mats, y1, {
      cx: -13.6,
      cz: -7.5,
      headDir: "W",
      accentMat: mats.fabricOlive,
      wardrobe: { wx: -9.2, wz: -11.3, ww: 5.8, wd: 1.3 },
    })
  );
  f1VarB.add(
    createBedroomSuite(mats, y1, {
      cx: 13.6,
      cz: -6.8,
      headDir: "E",
      accentMat: mats.fabricIndigo,
      wardrobe: { wx: 13.4, wz: -2.35, ww: 5.8, wd: 1.3 },
    })
  );
  f1VarB.add(createWashroomFixtures(mats, y1, -11.25, 6.25, -5.75, 11.9, "E"));
  f1VarB.add(createWashroomFixtures(mats, y1, 6.75, -1.28, 16.9, 2.78, "N"));

  // --- 2BHK OPTION 3 (C): DEDICATED 12'x4' FOYER + OPEN SOCIAL HALL & ISLAND KITCHEN + 2 SUITES ---
  f1VarC.add(createEntranceFoyerSet(mats, y1, false));
  addWallEW(f1VarC, mats, -2.5, -17.0, -5.5, y1, h1, 0.45, mats.warmPlaster, []);
  addWallEW(f1VarC, mats, 1.5, -11.5, -5.5, y1, h1, 0.45, mats.warmPlaster, [
    { from: -8.4, to: -5.9, sill: 0, head: 7.5, type: "door", hinge: "max", into: "S" }, // Common Bath Door
  ]);
  addWallEW(f1VarC, mats, 7.0, -11.5, -5.5, y1, h1, 0.42, mats.warmPlaster, []);
  addWallNS(f1VarC, mats, -5.5, -12.0, 12.0, y1, h1, 0.45, mats.warmPlaster, [
    { from: -5.8, to: -2.9, sill: 0, head: 7.8, type: "door", hinge: "max", into: "W" }, // NW Bed 2 Door
    { from: -2.2, to: 1.2, sill: 0, head: 8.2, type: "open" },                           // Grand Foyer Welcome Portal!
    { from: 7.4, to: 9.9, sill: 0, head: 7.5, type: "door", hinge: "min", into: "W" },   // Private Master Bath Door
  ]);
  addWallEW(f1VarC, mats, 1.5, -5.5, 7.0, y1, h1, 0.45, mats.warmPlaster, [
    { from: -4.8, to: -1.9, sill: 0, head: 7.8, type: "door", hinge: "min", into: "S" }, // South Master Door
  ]);
  addWallNS(f1VarC, mats, 7.0, 1.5, 12.0, y1, h1, 0.45, mats.warmPlaster, []);
  addWallNS(f1VarC, mats, 12.5, -12.0, -7.5, y1, h1, 0.4, mats.goldenOak, [
    { from: -11.5, to: -8.3, sill: 0, head: 7.8, type: "open" },
  ]);
  addWallEW(f1VarC, mats, -7.5, 12.5, 17.0, y1, h1, 0.4, mats.goldenOak, []);

  f1VarC.add(createLivingLoungeSet(mats, y1, [1.5, -10.2], [1.5, 1.28], "NS"));
  f1VarC.add(createCompactDiningSet(mats, y1, 11.2, -3.4, 0));
  f1VarC.add(createModernPoojaMandir(mats, y1, 12.7, -12.0, 16.9, -7.7, "W"));
  f1VarC.add(createModular2BHKKitchen(mats, y1, 7.25, 1.75, 16.9, 11.9, true));
  f1VarC.add(
    createBedroomSuite(mats, y1, {
      cx: 1.5,
      cz: 8.6,
      headDir: "S",
      accentMat: mats.fabricTerracotta,
      wardrobe: { wx: 2.6, wz: 2.38, ww: 6.8, wd: 1.35 },
    })
  );
  f1VarC.add(
    createBedroomSuite(mats, y1, {
      cx: -13.6,
      cz: -7.5,
      headDir: "W",
      accentMat: mats.fabricIndigo,
      wardrobe: { wx: -9.2, wz: -11.3, ww: 5.8, wd: 1.3 },
    })
  );
  f1VarC.add(createWashroomFixtures(mats, y1, -11.25, 1.75, -5.75, 6.78, "N"));
  f1VarC.add(createWashroomFixtures(mats, y1, -11.25, 7.25, -5.75, 11.9, "E"));

  floor1.add(f1VarA, f1VarB, f1VarC);

  addRoomLight(floor1, -14.2, y1 + 8.5, -0.8, 0xffe2b8, 120, 18); // Warm Entrance Foyer Light!
  addRoomLight(floor1, -4.0, y1 + 8.5, -5.5, 0xffdba8, 170, 28);
  addRoomLight(floor1, 9.5, y1 + 8.5, -4.5, 0xffdba8, 150, 26);
  addRoomLight(floor1, 12.0, y1 + 8.4, 6.5, 0xffe2ba, 150, 24);
  addRoomLight(floor1, 0.0, y1 + 8.4, 7.0, 0xffd49e, 145, 22);

  ceilings[1].add(boxMesh(35.0, 0.6, 17.2, mats.crispWhiteStucco, 0.0, LEVELS.terraceY - 0.3, -3.9, 6));
  ceilings[1].add(boxMesh(29.0, 0.6, 7.8, mats.crispWhiteStucco, 3.0, LEVELS.terraceY - 0.3, 8.6, 6));
  floor1.add(ceilings[1]);
  scene.add(floor1);

  // ============================================================================
  // D. PLAIN OPEN TERRACE (Y = 23.5': Waterproof Cool-Tile Deck + SW Sintex Mumty)
  // ============================================================================
  const y2 = LEVELS.terraceY; // 23.5'
  const mumtyH = LEVELS.mumtyRoofY - LEVELS.terraceY; // 8.3'

  floor2.add(boxMesh(34.6, 0.06, 13.8, mats.coolTerraceTile, 0.0, y2 + 0.03, -5.5, 4, false, true));
  floor2.add(boxMesh(28.6, 0.06, 10.8, mats.coolTerraceTile, 3.0, y2 + 0.03, 6.9, 4, false, true));
  floor2.add(boxMesh(0.5, 3.3, 25.0, mats.crispWhiteStucco, 17.25, y2 + 1.65, 0.0, 4));
  floor2.add(boxMesh(29.0, 3.3, 0.5, mats.crispWhiteStucco, 3.0, y2 + 1.65, 12.25, 4));
  addWallNS(floor2, mats, -11.5, 1.5, 12.5, y2, mumtyH, 0.5, mats.crispWhiteStucco, [
    { from: 1.85, to: 4.55, sill: 0, head: 7.8, type: "glassDoor" },
  ]);
  addWallEW(floor2, mats, 1.5, -17.5, -11.5, y2, mumtyH, 0.5, mats.crispWhiteStucco, []);
  addWallEW(floor2, mats, 12.25, -17.5, -11.5, y2, mumtyH, 0.5, mats.crispWhiteStucco, []);
  floor2.add(boxMesh(6.5, 0.55, 11.5, mats.crispWhiteStucco, -14.5, y2 + mumtyH + 0.25, 7.0, 4));
  scene.add(floor2);

  // ============================================================================
  // E. FOUR LIVE-SWITCHABLE CONTEMPORARY CORNER EXTERIOR ELEVATIONS (E4, E1, E2, E3)
  // ============================================================================
  const gfNorthOpeningsStd = [
    { from: -15.4, to: -6.8, sill: 1.6, head: 8.6, type: "window" },
    { from: -4.2, to: 5.2, sill: 1.6, head: 8.6, type: "window" },
    { from: 8.5, to: 12.8, sill: 0, head: 8.4, type: "glassDoor" },
  ];
  const gfWestOpeningsStd = [
    { from: -10.4, to: -1.8, sill: 1.6, head: 8.6, type: "window" },
  ];
  const f1NorthOpeningsStd = [
    { from: -15.2, to: -7.2, sill: 1.8, head: 8.4, type: "window" },
    { from: -4.2, to: 1.2, sill: 0, head: 8.2, type: "glassDoor" },
    { from: 7.6, to: 11.6, sill: 2.2, head: 8.2, type: "window" },
  ];
  const f1WestOpeningsStd = [
    { from: -10.2, to: -4.6, sill: 1.8, head: 8.4, type: "window" },
    { from: -1.8, to: 0.4, sill: 1.8, head: 8.0, type: "window" }, // Frosted Foyer Side-Lite Window!
  ];

  // ----------------------------------------------------------------------------
  // ELEVATION OPTION 4 (E4 — USER'S UPLOADED REFERENCE DESIGN!):
  //   Crisp White Smooth Base w/ 3-Pane Horizontal Ribbon Window + Protruding Red-Terracotta 3D Box Balcony
  //   + White-Painted Brick Cantilever Mass w/ Cascading Green Curtain Vines + Thin L-Framed Porch w/ Dark Walnut Door
  //   & Terracotta Semi-Circular Arch Garden Niche + Sand-Brick Stair Tower + Crimson Roof Feature Wall & White Picket Railings!
  // ----------------------------------------------------------------------------
  {
    const sE4 = makeElevBucket("E4", siteGroup);
    const gE4 = makeElevBucket("E4", floor0);
    const fE4 = makeElevBucket("E4", floor1);
    const c0E4 = makeElevBucket("E4", ceilings[0]);
    const c1E4 = makeElevBucket("E4", ceilings[1]);
    const rE4 = makeElevBucket("E4", floor2);

    // 1) Low Minimalist White Street Planter Curb Wall (exact replica of the clean low white front wall in reference photo!)
    sE4.add(boxMesh(27.5, 1.85, 0.55, mats.crispWhiteStucco, -6.25, 1.2, -14.75, 4));
    sE4.add(boxMesh(6.2, 1.85, 0.55, mats.crispWhiteStucco, 16.7, 1.2, -14.75, 4));
    sE4.add(boxMesh(0.55, 2.6, 16.3, mats.crispWhiteStucco, -19.75, 1.6, -6.85, 4));
    sE4.add(boxMesh(0.55, 2.6, 8.6, mats.crispWhiteStucco, -19.75, 1.6, 10.6, 4));
    addWhiteVerticalPicketRailingNS(sE4, mats, -19.75, -14.5, 1.2, 2.9, 1.8);
    buildStreetGateEW(sE4, mats, -14.75, 7.6, 13.5, 0.5, 4.4, mats.teak, mats.crispWhiteStucco);
    buildStreetGateNS(sE4, mats, -19.75, 1.35, 6.25, 0.5, 4.6, mats.teak, mats.crispWhiteStucco);

    // 2) Ground Floor Crisp White Plaster Base + Horizontal 3-Pane Ribbon Window w/ Micro-Drip Chajja + Walnut Porch Entrance!
    // Note: Standing on North Road looking South (+Z): Screen LEFT is East (+X), Screen RIGHT is West (-X)!
    // So placing Smooth White Base + Horizontal 3-Pane Ribbon Window on East/Left (X: +2.0..+17.5)
    // and Framed White L-Porch + Dark Walnut Door + Terracotta Arch Garden Niche on West-North/NE!
    // Wait: our Ground Floor NE Main Entrance steps are at X = 8.5..12.8! Let's place:
    //   - X: -17.5..+3.5 (21' wide crisp white smooth volume): Signature Horizontal 3-Pane Ribbon Window (X: -12.8..-1.8, sill: 2.3, head: 4.6) + thin white chajja hood!
    //   - X: +3.5..+17.8: Thin White L-Frame Porch Canopy w/ Warm Oak Ceiling Soffit, Side-Lite Window (X: 5.2..7.4),
    //     Dark Walnut Horizontal-Plank Main Entrance Door (X: 8.5..12.5), AND Terracotta Semi-Circular Arch Garden Niche (X: 13.8..17.2)!
    addWallEW(gE4, mats, -12.2, -17.5, 17.5, y0, h0, 0.6, mats.crispWhiteStucco, [
      { from: -12.8, to: -1.8, sill: 2.35, head: 4.55, type: "window", panes: 3, whiteFrame: true }, // 3-Pane Ribbon Window!
      { from: 5.2, to: 7.4, sill: 1.2, head: 7.8, type: "window" },                                  // Porch Side-Lite Window!
      { from: 8.5, to: 12.5, sill: 0, head: 8.2, type: "walnutEntranceDoor", into: "S" },            // Dark Walnut Main Door!
    ]);
    // Crisp White Micro-Drip Chajja Hood over the 3-Pane Horizontal Ribbon Window
    gE4.add(boxMesh(11.8, 0.2, 0.85, mats.crispWhiteStucco, -7.3, y0 + 4.72, -12.65, 2));
    addWallNS(gE4, mats, -17.2, -12.5, 1.5, y0, h0, 0.6, mats.crispWhiteStucco, [
      { from: -10.2, to: -2.2, sill: 2.35, head: 4.55, type: "window", panes: 3, whiteFrame: true },
    ]);
    gE4.add(boxMesh(0.85, 0.2, 8.8, mats.crispWhiteStucco, -17.65, y0 + 4.72, -6.2, 2));

    // Thin White L-Frame Entrance Porch Canopy + Warm Wood Ceiling Soffit (X: +3.8..+19.4, Z: -14.6..-12.0)
    gE4.add(boxMesh(15.6, 0.36, 2.8, mats.crispWhiteStucco, 11.6, y0 + 9.45, -13.35, 3));
    gE4.add(boxMesh(15.0, 0.1, 2.5, mats.goldenOak, 11.7, y0 + 9.22, -13.32, 3)); // Warm Wood Porch Soffit!
    gE4.add(boxMesh(0.36, 9.5, 2.8, mats.crispWhiteStucco, 3.98, y0 + 4.75, -13.35, 2)); // Thin White Left L-Column

    // Terracotta Semi-Circular Arch Garden Niche + 2 Round Terracotta Wall Medallions beside Porch (X: 14.0..17.2, Z = -12.65)
    const archR = 1.45;
    const archRing = new THREE.Mesh(
      new THREE.TorusGeometry(archR, 0.2, 12, 28, Math.PI),
      mats.terracottaBoxRed
    );
    archRing.position.set(15.4, y0 + 5.3, -12.58);
    gE4.add(archRing);
    gE4.add(boxMesh(0.36, 5.3, 0.38, mats.terracottaBoxRed, 15.4 - archR, y0 + 2.65, -12.58, 1));
    gE4.add(boxMesh(0.36, 5.3, 0.38, mats.terracottaBoxRed, 15.4 + archR, y0 + 2.65, -12.58, 1));
    // Two circular terracotta wall discs + lush shrub inside the arch!
    for (const [dx, dy] of [
      [14.85, 5.2],
      [15.95, 4.4],
    ]) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 18), mats.terracottaBoxRed);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(dx, y0 + dy, -12.42);
      gE4.add(disc);
    }
    gE4.add(createPlanter(mats, 15.4, y0, -13.1, 1.05, true));

    // 3) 1st-Floor Composition:
    //    - Crisp White Plaster Frame on NW edge + Deep Protruding Red-Terracotta 3D Box Balcony (X: -14.2..-5.2, Z: -15.3..-12.2)
    //    - Adjacent Cantilevered White-Painted Linear Brick Mass (X: -5.2..+12.5, Z: -13.6..-12.1)
    //    - Cascading Green Curtain Vines hanging 5-7 ft down across the Red Box top & White-Painted Brick Mass!
    addWallEW(fE4, mats, -12.2, -17.5, -5.0, y1, h1, 0.6, mats.crispWhiteStucco, [
      { from: -13.6, to: -5.8, sill: 0, head: 8.1, type: "glassDoor", whiteFrame: true }, // Full-Height Sliding Glass inside Red Box!
    ]);
    addWallEW(fE4, mats, -12.2, -5.0, 17.5, y1, h1, 0.6, mats.whitePaintedBrick, [
      { from: 7.6, to: 11.6, sill: 2.2, head: 8.2, type: "window", whiteFrame: true },
    ]);
    // Projecting White-Painted Brick Relief Facade Plane (X: -5.1..+7.2, Z = -13.25) matching the stepped brick block in the photo!
    fE4.add(boxMesh(12.3, h1 + 0.9, 1.6, mats.whitePaintedBrick, 1.05, y1 + h1 * 0.5 + 0.15, -12.75, 3));
    addWallNS(fE4, mats, -17.2, -12.5, 1.5, y1, h1, 0.6, mats.crispWhiteStucco, f1WestOpeningsStd);

    // SIGNATURE PROTRUDING RED-TERRACOTTA 3D BOX BALCONY (X: -14.2..-5.2, Z: -15.3..-12.1 = 9'-0" wide x 3'-2" deep x 10'-4" tall!)
    const boxX1 = -14.2, boxX2 = -5.2, boxCX = -9.7, boxW = 9.0, boxZ1 = -15.3, boxZ2 = -12.0, boxCZ = -13.65, boxD = 3.3;
    fE4.add(boxMesh(boxW, 0.48, boxD, mats.terracottaBoxRed, boxCX, y1 + 0.1, boxCZ, 2.5));         // Red Box Bottom Slab
    fE4.add(boxMesh(boxW, 0.52, boxD, mats.terracottaBoxRed, boxCX, y1 + 10.15, boxCZ, 2.5));       // Red Box Top Hood
    fE4.add(boxMesh(0.48, 10.55, boxD, mats.terracottaBoxRed, boxX1 + 0.24, y1 + 5.12, boxCZ, 2.5));// Red Box West Jamb
    fE4.add(boxMesh(0.48, 10.55, boxD, mats.terracottaBoxRed, boxX2 - 0.24, y1 + 5.12, boxCZ, 2.5));// Red Box East Jamb
    // Soft Translucent Sheer White Curtains draped behind the sliding glass inside the Red Terracotta Box!
    for (const curX of [-12.5, -6.9]) {
      const curt = boxMesh(1.95, 7.8, 0.08, mats.sheerCurtain, curX, y1 + 4.0, -11.82, 1, false, false);
      curt.userData.noAO = true;
      fE4.add(curt);
    }
    // Crisp White Slender Vertical-Picket Metal Railing set neatly inside the Red Terracotta Box Opening!
    addWhiteVerticalPicketRailingEW(fE4, mats, boxZ1 + 0.22, boxX1 + 0.48, boxX2 - 0.48, y1 + 0.34, 3.25);

    // Also add subtle East-side Red-Terracotta Window Hood Return accent matching right edge of photo
    fE4.add(boxMesh(0.35, 8.2, 1.4, mats.terracottaBoxRed, 17.42, y1 + 5.2, -4.8, 2));

    // LONG CASCADING GREEN CURTAIN VINES draping down over the Red Terracotta Box & White-Painted Brick Block!
    addTrailingCurtainVinesEW(fE4, mats, -9.2, -4.8, y1 + 10.42, -15.32, 6.2); // Hanging over right half of Red Box!
    addTrailingCurtainVinesEW(fE4, mats, -4.9, 6.9, y1 + 10.85, -13.58, 6.8);  // Hanging across White-Painted Brick Volume!

    // 4) Rooftop Composition (Y = 23.5'):
    //    - Tall Monolithic Beige/Sand-Cream Linear-Brick Staircase & Mumty Tower (rising cleanly on West/NW-SW!)
    //    - Recessed Deep Crimson-Terracotta Terrace Feature Band w/ White 3-Pane Clerestory Window & White Coping!
    //    - Continuous Crisp White Slender Vertical-Picket Terrace Railing across the entire North & West Open Terrace!
    // Beige/Sand Linear-Brick Stair Tower Cladding (Ground -> 1st -> Mumty Top!)
    addWallNS(gE4, mats, -17.35, 4.75, 12.5, y0, h0 + 0.5, 0.45, mats.beigeLinearBrick, []);
    addWallEW(gE4, mats, 12.3, -17.5, -11.5, y0, h0 + 0.5, 0.45, mats.beigeLinearBrick, []);
    addWallNS(fE4, mats, -17.35, 1.5, 12.5, y1, h1 + 0.5, 0.45, mats.beigeLinearBrick, [
      { from: 5.8, to: 9.5, sill: 2.0, head: 9.2, type: "window", whiteFrame: true },
    ]);
    addWallEW(fE4, mats, 12.3, -17.5, -11.5, y1, h1 + 0.5, 0.45, mats.beigeLinearBrick, []);
    // Tall Beige Linear-Brick Mumty Tower Crown visible above Terrace Railing!
    rE4.add(boxMesh(6.4, mumtyH + 1.4, 11.2, mats.beigeLinearBrick, -14.45, y2 + (mumtyH + 1.4) * 0.5, 7.0, 3));
    // Also a matching Beige Linear-Brick Architectural Feature Fin Tower at NW Terrace setback (X: -15.6..-7.4, Z: -9.6..-5.8) so from dead-front North Road it recreates the exact stepped beige brick + crimson-red roof composition!
    rE4.add(boxMesh(8.2, 7.8, 3.6, mats.beigeLinearBrick, -11.5, y2 + 3.9, -7.8, 3));
    // Recessed Crimson-Terracotta Terrace Feature Screen beside Beige Brick Block w/ White 3-Pane Window & White Coping!
    addWallEW(rE4, mats, -8.4, -7.3, 4.8, y2, 5.4, 0.55, mats.terracottaBoxRed, [
      { from: -4.2, to: 1.6, sill: 1.8, head: 4.5, type: "window", panes: 3, whiteFrame: true },
    ]);
    rE4.add(boxMesh(12.2, 0.95, 0.62, mats.crispWhiteStucco, -1.25, y2 + 5.88, -8.4, 3)); // Crisp White Top Coping Band!

    // Continuous Crisp White Slender Vertical-Picket Metal Terrace Railing all along North & West Terrace Edge!
    addWhiteVerticalPicketRailingEW(rE4, mats, -12.2, -17.3, 17.2, y2, 3.4);
    addWhiteVerticalPicketRailingNS(rE4, mats, -17.25, -12.2, 1.4, y2, 3.4);
    c0E4.add(boxMesh(11.6, 0.58, 2.7, mats.crispWhiteStucco, 0.7, LEVELS.firstY - 0.3, -13.85, 3));
    c1E4.add(boxMesh(1.0, 0.1, 1.0, mats.crispWhiteStucco, 0, LEVELS.terraceY - 0.3, 0, 1));
  }

  // ----------------------------------------------------------------------------
  // ELEVATION OPTION 1 (E1): NEO-MODERN INTERLOCKING CANTILEVER BOX
  // ----------------------------------------------------------------------------
  {
    const sE1 = makeElevBucket("E1", siteGroup);
    const gE1 = makeElevBucket("E1", floor0);
    const fE1 = makeElevBucket("E1", floor1);
    const c0E1 = makeElevBucket("E1", ceilings[0]);
    const c1E1 = makeElevBucket("E1", ceilings[1]);
    const rE1 = makeElevBucket("E1", floor2);

    sE1.add(boxMesh(27.5, 3.2, 0.5, mats.crispWhiteStucco, -6.25, 1.9, -14.75, 4));
    sE1.add(boxMesh(6.2, 3.2, 0.5, mats.crispWhiteStucco, 16.7, 1.9, -14.75, 4));
    sE1.add(boxMesh(0.5, 3.2, 16.3, mats.crispWhiteStucco, -19.75, 1.9, -6.85, 4));
    sE1.add(boxMesh(0.5, 3.2, 8.6, mats.crispWhiteStucco, -19.75, 1.9, 10.6, 4));
    for (const ly of [3.85, 4.35, 4.85]) {
      sE1.add(boxMesh(27.2, 0.1, 0.14, mats.matteBlackMetal, -6.25, ly, -14.75, 1));
      sE1.add(boxMesh(0.14, 0.1, 16.0, mats.matteBlackMetal, -19.75, ly, -6.85, 1));
    }
    buildStreetGateEW(sE1, mats, -14.75, 7.6, 13.5, 0.5, 5.1, mats.flutedWalnut, mats.darkBasaltSlate);
    buildStreetGateNS(sE1, mats, -19.75, 1.35, 6.25, 0.5, 5.1, mats.flutedWalnut, mats.darkBasaltSlate);

    addWallEW(gE1, mats, -12.2, -17.5, 17.5, y0, h0, 0.6, mats.crispWhiteStucco, gfNorthOpeningsStd);
    addWallNS(gE1, mats, -17.2, -12.5, 1.5, y0, h0, 0.6, mats.crispWhiteStucco, gfWestOpeningsStd);
    gE1.add(boxMesh(1.8, h0 + 0.4, 1.8, mats.darkBasaltSlate, -16.9, y0 + h0 * 0.5, -11.9, 2.5));
    gE1.add(boxMesh(1.6, h0 + 0.4, 0.95, mats.darkBasaltSlate, 7.2, y0 + h0 * 0.5, -12.25, 2.5));
    addWallNS(gE1, mats, -17.35, 4.75, 12.5, y0, h0 + 0.5, 0.45, mats.darkBasaltSlate, [
      { from: 6.8, to: 9.6, sill: 1.5, head: 9.8, type: "window" },
    ]);
    addWallEW(gE1, mats, 12.3, -17.5, -11.5, y0, h0 + 0.5, 0.45, mats.darkBasaltSlate, []);

    addWallEW(fE1, mats, -12.2, -17.5, 17.5, y1, h1, 0.6, mats.crispWhiteStucco, f1NorthOpeningsStd);
    addWallNS(fE1, mats, -17.2, -12.5, 1.5, y1, h1, 0.6, mats.crispWhiteStucco, f1WestOpeningsStd);
    addWallNS(fE1, mats, -17.35, 1.5, 12.5, y1, h1 + 0.5, 0.45, mats.darkBasaltSlate, [
      { from: 5.5, to: 9.8, sill: 1.2, head: 9.8, type: "window" },
    ]);
    addWallEW(fE1, mats, 12.3, -17.5, -11.5, y1, h1 + 0.5, 0.45, mats.darkBasaltSlate, []);
    addWallNS(rE1, mats, -17.35, 1.5, 12.5, y2, mumtyH, 0.45, mats.darkBasaltSlate, [
      { from: 5.5, to: 9.8, sill: 1.5, head: 7.4, type: "window" },
    ]);
    rE1.add(boxMesh(0.08, 26.5, 0.14, mats.ledCoveStrip, -17.62, 16.0, 5.1, 1, false));

    c0E1.add(boxMesh(25.2, 0.72, 3.2, mats.crispWhiteStucco, -5.7, LEVELS.firstY - 0.28, -13.85, 4));
    c0E1.add(boxMesh(24.6, 0.08, 0.14, mats.ledCoveStrip, -5.7, LEVELS.firstY - 0.66, -15.25, 2, false));
    fE1.add(boxMesh(0.85, h1 + 1.1, 3.2, mats.crispWhiteStucco, 6.5, y1 + h1 * 0.5, -13.85, 3));
    fE1.add(boxMesh(1.15, h1 + 1.1, 16.8, mats.crispWhiteStucco, -18.0, y1 + h1 * 0.5, -7.0, 3));
    c1E1.add(boxMesh(25.2, 0.75, 3.2, mats.crispWhiteStucco, -5.7, LEVELS.terraceY - 0.2, -13.85, 4));
    c1E1.add(boxMesh(24.2, 0.12, 2.7, mats.flutedWalnut, -5.7, LEVELS.terraceY - 0.62, -13.8, 3));
    c1E1.add(boxMesh(23.8, 0.08, 0.16, mats.ledCoveStrip, -5.7, LEVELS.terraceY - 0.69, -15.05, 2, false));

    const balGlassN = boxMesh(23.4, 3.3, 0.07, mats.glass, -5.6, y1 + 1.65, -15.1, 4, false, false);
    const balGlassW = boxMesh(0.07, 3.3, 2.6, mats.glass, -17.35, y1 + 1.65, -13.85, 2, false, false);
    balGlassN.userData.noAO = true;
    balGlassW.userData.noAO = true;
    fE1.add(balGlassN, balGlassW);
    fE1.add(boxMesh(23.6, 0.1, 0.14, mats.matteBlackMetal, -5.6, y1 + 3.32, -15.1, 1));
    fE1.add(createLinearPlanterBoxEW(mats, -16.8, -8.5, y1, -14.65, mats.darkBasaltSlate));

    rE1.add(boxMesh(24.2, 3.3, 0.5, mats.crispWhiteStucco, 5.4, y2 + 1.65, -12.25, 4));
    rE1.add(boxMesh(11.0, 1.4, 0.5, mats.darkBasaltSlate, -12.0, y2 + 0.7, -12.25, 3));
    const terrGlass = boxMesh(10.8, 1.9, 0.07, mats.glass, -12.0, y2 + 2.35, -12.25, 2, false, false);
    terrGlass.userData.noAO = true;
    rE1.add(terrGlass);
    rE1.add(boxMesh(0.5, 3.3, 14.0, mats.crispWhiteStucco, -17.25, y2 + 1.65, -5.5, 4));
    rE1.add(boxMesh(0.35, 8.8, 0.35, mats.matteBlackMetal, -17.1, y2 + 4.4, -12.1, 1));
    rE1.add(boxMesh(0.35, 8.8, 0.35, mats.matteBlackMetal, -6.5, y2 + 4.4, -12.1, 1));
    rE1.add(boxMesh(11.2, 0.32, 0.35, mats.matteBlackMetal, -11.8, y2 + 8.7, -12.1, 1));
    rE1.add(boxMesh(11.2, 0.32, 0.35, mats.matteBlackMetal, -11.8, y2 + 8.7, -5.5, 1));
    for (let px = -16.8; px <= -6.8; px += 1.25) {
      rE1.add(boxMesh(0.16, 0.28, 7.0, mats.flutedWalnut, px, y2 + 8.85, -8.8, 2));
    }
  }

  // ----------------------------------------------------------------------------
  // ELEVATION OPTION 2 (E2): TROPICAL BRUTALIST CONCRETE & BURMESE TEAK LOUVERS
  // ----------------------------------------------------------------------------
  {
    const sE2 = makeElevBucket("E2", siteGroup);
    const gE2 = makeElevBucket("E2", floor0);
    const fE2 = makeElevBucket("E2", floor1);
    const c0E2 = makeElevBucket("E2", ceilings[0]);
    const c1E2 = makeElevBucket("E2", ceilings[1]);
    const rE2 = makeElevBucket("E2", floor2);

    sE2.add(boxMesh(27.5, 3.0, 0.55, mats.boardFormedConcrete, -6.25, 1.8, -14.75, 3));
    sE2.add(boxMesh(6.2, 3.0, 0.55, mats.boardFormedConcrete, 16.7, 1.8, -14.75, 3));
    sE2.add(boxMesh(0.55, 3.0, 16.3, mats.boardFormedConcrete, -19.75, 1.8, -6.85, 3));
    sE2.add(boxMesh(0.55, 3.0, 8.6, mats.boardFormedConcrete, -19.75, 1.8, 10.6, 3));
    for (let tx = -19.2; tx <= 7.1; tx += 0.65) {
      sE2.add(boxMesh(0.14, 1.85, 0.22, mats.teak, tx, 4.25, -14.75, 1));
    }
    for (let tz = -14.2; tz <= 1.0; tz += 0.65) {
      sE2.add(boxMesh(0.22, 1.85, 0.14, mats.teak, -19.75, 4.25, tz, 1));
    }
    buildStreetGateEW(sE2, mats, -14.75, 7.6, 13.5, 0.5, 5.1, mats.teak, mats.boardFormedConcrete);
    buildStreetGateNS(sE2, mats, -19.75, 1.35, 6.25, 0.5, 5.1, mats.teak, mats.boardFormedConcrete);

    addWallEW(gE2, mats, -12.2, -17.5, 17.5, y0, h0, 0.6, mats.boardFormedConcrete, gfNorthOpeningsStd);
    addWallNS(gE2, mats, -17.2, -12.5, 1.5, y0, h0, 0.6, mats.extStoneCreme, gfWestOpeningsStd);
    gE2.add(boxMesh(19.8, 0.28, 2.2, mats.boardFormedConcrete, -5.2, y0 + 8.85, -13.2, 3));
    gE2.add(boxMesh(2.2, 0.28, 9.2, mats.boardFormedConcrete, -18.2, y0 + 8.85, -6.1, 3));

    addWallEW(fE2, mats, -12.2, -17.5, 17.5, y1, h1, 0.6, mats.extStoneCreme, f1NorthOpeningsStd);
    addWallNS(fE2, mats, -17.2, -12.5, 1.5, y1, h1, 0.6, mats.boardFormedConcrete, f1WestOpeningsStd);
    fE2.add(boxMesh(2.4, 0.3, 6.6, mats.boardFormedConcrete, -18.3, y1 + 8.65, -7.5, 3));
    fE2.add(boxMesh(4.8, 0.3, 2.1, mats.boardFormedConcrete, 9.6, y1 + 8.45, -13.1, 3));

    for (let sz = 4.9; sz <= 12.2; sz += 0.52) {
      gE2.add(boxMesh(0.34, h0 + 0.6, 0.14, mats.teak, -17.38, y0 + h0 * 0.5, sz, 2));
    }
    for (let sz = 1.7; sz <= 12.2; sz += 0.52) {
      fE2.add(boxMesh(0.34, h1 + 0.6, 0.14, mats.teak, -17.38, y1 + h1 * 0.5, sz, 2));
      rE2.add(boxMesh(0.34, mumtyH, 0.14, mats.teak, -17.38, y2 + mumtyH * 0.5, sz, 2));
    }
    for (let sx = -17.2; sx <= -11.8; sx += 0.55) {
      gE2.add(boxMesh(0.14, h0 + 0.6, 0.34, mats.teak, sx, y0 + h0 * 0.5, 12.35, 2));
      fE2.add(boxMesh(0.14, h1 + 0.6, 0.34, mats.teak, sx, y1 + h1 * 0.5, 12.35, 2));
    }
    for (let bx = 1.8; bx <= 6.2; bx += 0.44) {
      fE2.add(boxMesh(0.12, h1, 0.28, mats.teak, bx, y1 + h1 * 0.5, -15.05, 2));
    }

    c0E2.add(boxMesh(24.4, 0.68, 2.9, mats.boardFormedConcrete, -5.5, LEVELS.firstY - 0.3, -13.9, 3));
    c1E2.add(boxMesh(36.8, 0.55, 27.6, mats.boardFormedConcrete, 0.0, LEVELS.terraceY - 0.15, -0.8, 5));
    c1E2.add(boxMesh(35.6, 0.08, 0.16, mats.ledCoveStrip, 0.0, LEVELS.terraceY - 0.46, -14.35, 2, false));

    fE2.add(boxMesh(19.2, 0.12, 0.18, mats.teak, -7.8, y1 + 3.35, -15.1, 2));
    for (let px = -17.2; px <= 1.5; px += 0.55) {
      fE2.add(boxMesh(0.06, 3.3, 0.06, mats.matteBlackMetal, px, y1 + 1.65, -15.1, 1));
    }
    fE2.add(createLinearPlanterBoxEW(mats, -17.0, -4.5, y1, -14.65, mats.boardFormedConcrete));

    rE2.add(boxMesh(35.0, 3.2, 0.55, mats.boardFormedConcrete, 0.0, y2 + 1.6, -12.25, 4));
    rE2.add(boxMesh(0.55, 3.2, 14.0, mats.boardFormedConcrete, -17.25, y2 + 1.6, -5.5, 4));
    rE2.add(createLinearPlanterBoxEW(mats, -16.5, 4.5, y2 + 3.2, -12.25, mats.boardFormedConcrete));
    for (const [cx, cz] of [
      [-16.8, -11.8],
      [-2.5, -11.8],
      [-16.8, -3.5],
      [-2.5, -3.5],
    ]) {
      rE2.add(boxMesh(0.4, 8.6, 0.4, mats.teak, cx, y2 + 4.3, cz, 2));
    }
    rE2.add(boxMesh(15.2, 0.35, 0.35, mats.teak, -9.65, y2 + 8.6, -11.8, 2));
    rE2.add(boxMesh(15.2, 0.35, 0.35, mats.teak, -9.65, y2 + 8.6, -3.5, 2));
    for (let rx = -16.8; rx <= -2.5; rx += 0.95) {
      rE2.add(boxMesh(0.14, 0.3, 9.2, mats.teak, rx, y2 + 8.9, -7.65, 2));
    }
  }

  // ----------------------------------------------------------------------------
  // ELEVATION OPTION 3 (E3): CHARCOAL-SLATE & BACKLIT CORTEN LASER-CUT JAALI
  // ----------------------------------------------------------------------------
  {
    const sE3 = makeElevBucket("E3", siteGroup);
    const gE3 = makeElevBucket("E3", floor0);
    const fE3 = makeElevBucket("E3", floor1);
    const c0E3 = makeElevBucket("E3", ceilings[0]);
    const c1E3 = makeElevBucket("E3", ceilings[1]);
    const rE3 = makeElevBucket("E3", floor2);

    sE3.add(boxMesh(27.5, 3.3, 0.5, mats.darkBasaltSlate, -6.25, 1.95, -14.75, 3));
    sE3.add(boxMesh(6.2, 3.3, 0.5, mats.darkBasaltSlate, 16.7, 1.95, -14.75, 3));
    sE3.add(boxMesh(0.5, 3.3, 16.3, mats.darkBasaltSlate, -19.75, 1.95, -6.85, 3));
    sE3.add(boxMesh(0.5, 3.3, 8.6, mats.darkBasaltSlate, -19.75, 1.95, 10.6, 3));
    sE3.add(boxMesh(26.8, 1.65, 0.08, mats.cortenJaali, -6.25, 4.45, -14.75, 3));
    sE3.add(boxMesh(0.08, 1.65, 15.8, mats.cortenJaali, -19.75, 4.45, -6.85, 3));
    buildStreetGateEW(sE3, mats, -14.75, 7.6, 13.5, 0.5, 5.2, mats.cortenSteel, mats.romanTravertine);
    buildStreetGateNS(sE3, mats, -19.75, 1.35, 6.25, 0.5, 5.2, mats.cortenSteel, mats.romanTravertine);

    addWallEW(gE3, mats, -12.2, -17.5, 17.5, y0, h0, 0.6, mats.romanTravertine, gfNorthOpeningsStd);
    addWallNS(gE3, mats, -17.2, -12.5, 1.5, y0, h0, 0.6, mats.romanTravertine, gfWestOpeningsStd);
    gE3.add(boxMesh(5.2, 0.25, 1.6, mats.cortenSteel, 10.65, y0 + 8.65, -12.9, 2));

    addWallEW(fE3, mats, -12.2, -17.5, 17.5, y1, h1, 0.6, mats.darkBasaltSlate, f1NorthOpeningsStd);
    addWallNS(fE3, mats, -17.2, -12.5, 1.5, y1, h1, 0.6, mats.darkBasaltSlate, f1WestOpeningsStd);

    fE3.add(boxMesh(4.6, 0.18, 1.5, mats.cortenSteel, 9.6, y1 + 8.35, -12.8, 2));
    fE3.add(boxMesh(4.6, 0.18, 1.5, mats.cortenSteel, 9.6, y1 + 2.05, -12.8, 2));
    fE3.add(boxMesh(0.18, 6.48, 1.5, mats.cortenSteel, 7.38, y1 + 5.2, -12.8, 2));
    fE3.add(boxMesh(0.18, 6.48, 1.5, mats.cortenSteel, 11.82, y1 + 5.2, -12.8, 2));

    fE3.add(boxMesh(1.5, 0.18, 6.4, mats.cortenSteel, -17.8, y1 + 8.55, -7.5, 2));
    fE3.add(boxMesh(1.5, 0.18, 6.4, mats.cortenSteel, -17.8, y1 + 1.65, -7.5, 2));

    gE3.add(boxMesh(0.12, h0 + 0.5, 7.6, mats.cortenJaali, -17.42, y0 + h0 * 0.5, 8.5, 4));
    gE3.add(boxMesh(5.8, h0 + 0.5, 0.12, mats.cortenJaali, -14.5, y0 + h0 * 0.5, 12.35, 4));
    fE3.add(boxMesh(0.12, h1 + 0.5, 10.8, mats.cortenJaali, -17.42, y1 + h1 * 0.5, 6.9, 4));
    fE3.add(boxMesh(5.8, h1 + 0.5, 0.12, mats.cortenJaali, -14.5, y1 + h1 * 0.5, 12.35, 4));
    rE3.add(boxMesh(0.12, mumtyH, 10.8, mats.cortenJaali, -17.42, y2 + mumtyH * 0.5, 6.9, 4));
    for (const fz of [1.55, 6.9, 12.35]) {
      fE3.add(boxMesh(0.38, h1 + 0.6, 0.24, mats.cortenSteel, -17.42, y1 + h1 * 0.5, fz, 2));
      rE3.add(boxMesh(0.38, mumtyH + 0.2, 0.24, mats.cortenSteel, -17.42, y2 + mumtyH * 0.5, fz, 2));
    }
    fE3.add(boxMesh(0.1, 0.1, 10.6, mats.ledCoveStrip, -17.15, y1 + 0.35, 6.9, 1, false));
    gE3.add(boxMesh(0.1, 0.1, 7.4, mats.ledCoveStrip, -17.15, y0 + 0.35, 8.5, 1, false));

    fE3.add(boxMesh(2.6, h1 + 0.4, 0.12, mats.cortenJaali, -16.2, y1 + h1 * 0.5, -15.15, 3));
    fE3.add(boxMesh(0.12, h1 + 0.4, 2.7, mats.cortenJaali, -17.45, y1 + h1 * 0.5, -13.85, 3));

    c0E3.add(boxMesh(24.2, 0.62, 2.8, mats.darkBasaltSlate, -5.5, LEVELS.firstY - 0.3, -13.88, 3));
    c0E3.add(boxMesh(24.3, 0.18, 0.12, mats.cortenSteel, -5.5, LEVELS.firstY - 0.15, -15.26, 2));
    c0E3.add(boxMesh(24.0, 0.08, 0.14, mats.ledCoveStrip, -5.5, LEVELS.firstY - 0.64, -15.12, 2, false));

    c1E3.add(boxMesh(24.4, 0.65, 3.0, mats.darkBasaltSlate, -5.5, LEVELS.terraceY - 0.25, -13.9, 3));
    c1E3.add(boxMesh(24.5, 0.2, 0.12, mats.cortenSteel, -5.5, LEVELS.terraceY - 0.1, -15.38, 2));
    c1E3.add(boxMesh(24.0, 0.08, 0.14, mats.ledCoveStrip, -5.5, LEVELS.terraceY - 0.62, -15.18, 2, false));

    const bGlass3 = boxMesh(21.2, 3.35, 0.07, mats.glass, -4.2, y1 + 1.68, -15.12, 4, false, false);
    bGlass3.userData.noAO = true;
    fE3.add(bGlass3);
    fE3.add(boxMesh(21.4, 0.12, 0.16, mats.cortenSteel, -4.2, y1 + 3.38, -15.12, 2));

    rE3.add(boxMesh(18.0, 4.4, 0.55, mats.darkBasaltSlate, -8.5, y2 + 2.2, -12.25, 3));
    rE3.add(boxMesh(18.2, 0.22, 0.72, mats.cortenSteel, -8.5, y2 + 4.45, -12.25, 2));
    rE3.add(boxMesh(17.6, 0.08, 0.14, mats.ledCoveStrip, -8.5, y2 + 4.28, -12.56, 2, false));
    rE3.add(boxMesh(17.0, 3.1, 0.5, mats.romanTravertine, 9.0, y2 + 1.55, -12.25, 3));
    rE3.add(boxMesh(0.55, 4.4, 14.0, mats.darkBasaltSlate, -17.25, y2 + 2.2, -5.5, 3));
    rE3.add(boxMesh(0.72, 0.22, 14.2, mats.cortenSteel, -17.25, y2 + 4.45, -5.5, 2));
  }

  function setElevation(key) {
    if (!elevLayers[key]) return;
    for (const [k, list] of Object.entries(elevLayers)) {
      const vis = k === key;
      for (const g of list) g.visible = vis;
    }
  }

  return {
    siteGroup,
    floors: [floor0, floor1, floor2],
    floor1Variants: { A: f1VarA, B: f1VarB, C: f1VarC },
    elevLayers,
    setElevation,
    ceilings,
    interiorLights,
  };
}
