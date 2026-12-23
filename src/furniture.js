import * as THREE from "three";
import { worldBoxGeometry } from "./materials.js";

export function boxMesh(w, h, d, mat, x = 0, y = 0, z = 0, uvScale = 4.0, cast = true, receive = true) {
  const m = new THREE.Mesh(worldBoxGeometry(w, h, d, uvScale), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

export function createPlanter(mats, x, y, z, scale = 1.0, useWhitePot = true) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const potMat = useWhitePot ? mats.crispWhiteStucco : mats.romanTravertine;
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54 * scale, 0.42 * scale, 0.96 * scale, 18),
    potMat
  );
  pot.position.y = 0.48 * scale;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5 * scale, 0.5 * scale, 0.08 * scale, 14),
    mats.flutedWalnut
  );
  soil.position.y = 0.94 * scale;
  g.add(soil);

  const leafCount = 9;
  for (let i = 0; i < leafCount; i++) {
    const ang = (i / leafCount) * Math.PI * 2 + (i % 2) * 0.25;
    const tilt = 0.35 + (i % 3) * 0.22;
    const stemH = (1.1 + (i % 3) * 0.38) * scale;

    const frond = new THREE.Group();
    frond.position.set(0, 0.92 * scale, 0);
    frond.rotation.y = ang;
    frond.rotation.z = tilt;

    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.38 * scale, 10, 8),
      i % 2 === 0 ? mats.foliage : mats.foliageLight
    );
    leaf.scale.set(0.55, 1.45, 0.14);
    leaf.position.y = stemH * 0.7;
    leaf.castShadow = true;
    frond.add(leaf);
    g.add(frond);
  }
  return g;
}

// Linear Modern Planter Box for Rectilinear Cantilever Balconies & Parapets
export function createLinearPlanterBoxEW(mats, x1, x2, yBase, z, boxMat = null) {
  const g = new THREE.Group();
  const cx = (x1 + x2) * 0.5;
  const w = Math.abs(x2 - x1);
  g.add(boxMesh(w, 0.75, 0.72, boxMat || mats.darkBasaltSlate || mats.charcoalPlaster, cx, yBase + 0.375, z, 2));
  g.add(boxMesh(w - 0.16, 0.08, 0.56, mats.flutedWalnut, cx, yBase + 0.73, z, 2));
  const count = Math.max(3, Math.floor(w / 1.35));
  for (let i = 0; i <= count; i++) {
    const px = Math.min(x1, x2) + 0.4 + (i / count) * Math.max(0.2, w - 0.8);
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.34 + (i % 2) * 0.08, 1),
      i % 2 === 0 ? mats.foliage : mats.foliageLight
    );
    bush.position.set(px, yBase + 0.96, z);
    bush.castShadow = true;
    g.add(bush);
  }
  return g;
}

// 1. GROUND FLOOR: 743 SQ.FT. SINGLE BIG OPEN HALL + SE STORE ROOM SHELVING (Zero Door Collisions!)
export function createGroundBigOpenHallAndStore(mats, y0) {
  const g = new THREE.Group();

  // Warm Architectural Cove Uplight Perimeter Moulding around the 743 sq.ft. Big Hall Ceiling
  const ceilY = y0 + 10.32;
  g.add(boxMesh(33.2, 0.1, 0.16, mats.ledCoveStrip, 0.0, ceilY, -11.65, 2, false));
  g.add(boxMesh(0.16, 0.1, 12.6, mats.ledCoveStrip, -16.65, ceilY, -5.3, 2, false));
  g.add(boxMesh(21.6, 0.1, 0.16, mats.ledCoveStrip, 0.0, ceilY, 11.65, 2, false));

  // Flush Presentation / Media Feature Panel mounted ONLY on the solid windowless/doorless West Stair-Backing Wall (X = -11.15, Z = 7.0)
  g.add(boxMesh(0.18, 7.2, 7.8, mats.goldenOak, -11.08, y0 + 4.3, 7.0, 2.5));
  g.add(boxMesh(1.15, 1.35, 7.6, mats.crispWhiteStucco, -10.55, y0 + 0.68, 7.0, 2));
  g.add(boxMesh(0.1, 3.1, 5.4, mats.blackGranite, -10.94, y0 + 4.5, 7.0, 2));

  // Sleek Low Visitor Seating Bench flush along South-East interior wall segment (clear of all windows & doors)
  g.add(boxMesh(6.8, 1.35, 1.35, mats.goldenOak, 6.8, y0 + 0.675, 11.0, 2.5));
  g.add(boxMesh(6.6, 0.18, 1.25, mats.fabricCream, 6.8, y0 + 1.44, 11.0, 1.3));

  // Corner Planters tucked cleanly into NW corner
  g.add(createPlanter(mats, -16.0, y0, -11.0, 1.05, true));

  // ==========================================================================
  // ILLUMINATED MEMENTO & TROPHY DISPLAY SHOWCASE BESIDE WASHROOM (X: 11.7..16.85, Z: -2.4..+1.25)
  // Custom 5-tier architectural oak & backlit LED display gallery utilizing the open alcove right beside the ESE Washroom!
  // ==========================================================================
  // 1) Backing & Base Credenza Cabinet along Washroom North Wall (Z = 1.15, X = 11.8..16.85) + East Return Wall (X = 16.45, Z = -2.35..0.6)
  g.add(boxMesh(5.05, 8.6, 0.12, mats.goldenOak, 14.32, y0 + 4.3, 1.2, 2.5));
  g.add(boxMesh(0.12, 8.6, 3.55, mats.goldenOak, 16.82, y0 + 4.3, -0.58, 2.5));
  g.add(boxMesh(4.95, 1.55, 1.15, mats.crispWhiteStucco, 14.32, y0 + 0.775, 0.7, 2));
  g.add(boxMesh(1.1, 1.55, 2.6, mats.crispWhiteStucco, 16.32, y0 + 0.775, -1.05, 2));

  // 2) 5 Illuminated Floating Oak & Warm-LED Memento Display Shelves + Vertical Side Frames
  g.add(boxMesh(0.14, 8.6, 1.12, mats.goldenOak, 11.85, y0 + 4.3, 0.7, 2));
  g.add(boxMesh(1.1, 8.6, 0.14, mats.goldenOak, 16.32, y0 + 4.3, -2.35, 2));

  const shelfHeights = [2.65, 4.0, 5.35, 6.7, 8.05];
  shelfHeights.forEach((sy, sIdx) => {
    // South-facing shelf backing onto Washroom wall
    g.add(boxMesh(4.9, 0.1, 1.02, mats.goldenOak, 14.35, y0 + sy, 0.74, 2));
    g.add(boxMesh(4.75, 0.05, 0.1, mats.ledCoveStrip, 14.35, y0 + sy - 0.06, 0.35, 1, false));
    // East-wall return shelf
    g.add(boxMesh(0.98, 0.1, 2.55, mats.goldenOak, 16.35, y0 + sy, -1.0, 2));
    g.add(boxMesh(0.1, 0.05, 2.4, mats.ledCoveStrip, 15.95, y0 + sy - 0.06, -1.0, 1, false));

    // Populate shelves with Realistic 3D Mementos: Brass Trophies, Award Shields, Framed Plaques, Crystal Obelisks & Sculptures!
    if (sIdx < 4) {
      const my = y0 + sy + 0.05;
      // Trophy Cup on dark marble plinth
      const tx = 12.65 + (sIdx % 2) * 0.35;
      g.add(boxMesh(0.42, 0.16, 0.42, mats.blackGranite, tx, my + 0.08, 0.72, 1));
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.08, 0.56, 14), mats.antiqueBrass);
      cup.position.set(tx, my + 0.44, 0.72);
      g.add(cup);

      // Wooden & Gold Shield Plaque Memento
      const px = 14.25;
      const plaque = boxMesh(0.62, 0.74, 0.1, mats.flutedWalnut, px, my + 0.38, 0.78, 1);
      plaque.rotation.x = -0.15;
      const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16), mats.antiqueBrass);
      medal.rotation.x = Math.PI / 2 - 0.15;
      medal.position.set(px, my + 0.4, 0.72);
      g.add(plaque, medal);

      // Crystal Glass Star / Obelisk Award
      const cx = 15.55 - (sIdx % 2) * 0.25;
      g.add(boxMesh(0.36, 0.12, 0.36, mats.blackGranite, cx, my + 0.06, 0.72, 1));
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.glass);
      crystal.scale.set(0.75, 1.65, 0.45);
      crystal.position.set(cx, my + 0.48, 0.72);
      crystal.userData.noAO = true;
      g.add(crystal);

      // Return-shelf sculptural memento & framed citation
      g.add(boxMesh(0.36, 0.14, 0.36, mats.romanTravertine, 16.36, my + 0.07, -0.75, 1));
      const orb = new THREE.Mesh(new THREE.TorusKnotGeometry(0.14, 0.045, 32, 8), sIdx % 2 === 0 ? mats.antiqueBrass : mats.bronzeNataraja);
      orb.position.set(16.36, my + 0.38, -0.75);
      g.add(orb);

      const frame = boxMesh(0.1, 0.72, 0.56, mats.tanjoreArt, 16.4, my + 0.37, -1.72, 1);
      frame.rotation.z = 0.14;
      g.add(frame);
    }
  });

  // SE STORE ROOM (X: 11.75..16.75, Z: 6.95..11.75; Door is on X = 11.5 at Z = 7.1..9.7 swinging against Z = 6.7)
  // Heavy-Duty 4-Tier L-Shelving mounted strictly along East (X = 16.15) & South (Z = 11.15) walls — 100% clear of door swing!
  for (const sy of [1.6, 3.4, 5.2, 7.0]) {
    g.add(boxMesh(1.2, 0.1, 4.7, mats.goldenOak, 16.15, y0 + sy, 9.4, 2));
    g.add(boxMesh(3.4, 0.1, 1.2, mats.goldenOak, 13.85, y0 + sy, 11.15, 2));
  }
  for (const [rx, rz] of [
    [15.6, 7.15],
    [15.6, 11.55],
    [12.25, 10.6],
  ]) {
    g.add(boxMesh(0.09, 7.5, 0.09, mats.champagneBronze, rx, y0 + 3.75, rz, 1));
  }
  for (const [bx, by, bz, mat] of [
    [16.15, 2.12, 8.0, mats.wicker],
    [16.15, 2.12, 9.6, mats.wicker],
    [13.7, 2.12, 11.15, mats.extStoneCreme],
    [16.15, 3.92, 8.8, mats.extStoneCreme],
    [14.5, 3.92, 11.15, mats.wicker],
  ]) {
    g.add(boxMesh(0.95, 0.9, 1.05, mat, bx, y0 + by, bz, 1));
  }

  return g;
}

// 2. DEDICATED ARCHITECTURAL POOJA MANDIR ALCOVE / ROOM BUILDER
export function createModernPoojaMandir(mats, yBase, x1, z1, x2, z2, faceDir = "S") {
  const g = new THREE.Group();
  const cx = (x1 + x2) * 0.5;
  const cz = (z1 + z2) * 0.5;
  const w = Math.abs(x2 - x1);
  const d = Math.abs(z2 - z1);

  if (faceDir === "S") {
    // Altar mounted flush against North wall (z1) facing South into Pooja room
    const altarW = Math.min(3.4, w - 0.8);
    g.add(boxMesh(altarW, 1.6, 1.15, mats.goldenOak, cx, yBase + 0.8, z1 + 0.65, 2));
    g.add(boxMesh(altarW + 0.1, 0.12, 1.25, mats.whiteQuartz, cx, yBase + 1.66, z1 + 0.68, 2));
    g.add(boxMesh(1.65, 2.25, 0.12, mats.goldenOak, cx, yBase + 4.2, z1 + 0.12, 1));
    g.add(boxMesh(1.45, 2.05, 0.15, mats.tanjoreArt, cx, yBase + 4.2, z1 + 0.16, 1, false));
    for (const dx of [-0.95, 0.95]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.15, 1.05, 10), mats.antiqueBrass);
      stem.position.set(cx + dx, yBase + 2.24, z1 + 0.85);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mats.diyaFlame || mats.warmGlow);
      fl.scale.set(0.75, 1.45, 0.75);
      fl.position.set(cx + dx, yBase + 2.84, z1 + 0.85);
      g.add(stem, fl);
    }
  } else {
    // Altar mounted flush against East wall (x2) facing West
    const altarD = Math.min(3.4, d - 0.8);
    g.add(boxMesh(1.15, 1.6, altarD, mats.goldenOak, x2 - 0.65, yBase + 0.8, cz, 2));
    g.add(boxMesh(1.25, 0.12, altarD + 0.1, mats.whiteQuartz, x2 - 0.68, yBase + 1.66, cz, 2));
    g.add(boxMesh(0.12, 2.25, 1.65, mats.goldenOak, x2 - 0.12, yBase + 4.2, cz, 1));
    g.add(boxMesh(0.15, 2.05, 1.45, mats.tanjoreArt, x2 - 0.16, yBase + 4.2, cz, 1, false));
    for (const dz of [-0.95, 0.95]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.15, 1.05, 10), mats.antiqueBrass);
      stem.position.set(x2 - 0.85, yBase + 2.24, cz + dz);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mats.diyaFlame || mats.warmGlow);
      fl.scale.set(0.75, 1.45, 0.75);
      fl.position.set(x2 - 0.85, yBase + 2.84, cz + dz);
      g.add(stem, fl);
    }
  }
  return g;
}

// 3. PRECISION SE MODULAR L-KITCHEN BUILDER (Exact wall-flush fit, clear of entry portal!)
export function createModular2BHKKitchen(mats, y1, x1, z1, x2, z2, withIsland = false) {
  const g = new THREE.Group();
  const eastX = x2 - 1.02;
  const southZ = z2 - 0.98;
  const lenNS = Math.abs(z2 - z1) - 0.5;
  const midZ = (z1 + z2) * 0.5;

  // East Cooking & Washing Counter (Vaastu: Cook faces East!)
  g.add(boxMesh(1.9, 2.85, lenNS, mats.goldenOak, eastX, y1 + 1.425, midZ, 2.5));
  g.add(boxMesh(2.02, 0.14, lenNS + 0.08, mats.whiteQuartz, eastX - 0.04, y1 + 2.92, midZ, 2.5));

  // Overhead Wall Cabinets along North/South segments of East wall (leaving window Z = 4.8..9.2 completely clear!)
  g.add(boxMesh(1.15, 2.2, 2.4, mats.crispWhiteStucco, x2 - 0.62, y1 + 6.5, z1 + 1.5, 2));
  g.add(boxMesh(1.1, 0.06, 2.3, mats.ledCoveStrip, x2 - 0.62, y1 + 5.38, z1 + 1.5, 1, false));

  // South Return Counter + Stainless Fridge tucked cleanly in SW corner of Kitchen (clear of North/West archway!)
  const spanEW = Math.abs(x2 - x1);
  const fridgeX = x1 + 1.35;
  const retW = Math.max(2.8, spanEW - 4.5);
  const retCX = fridgeX + 1.2 + retW * 0.5;
  g.add(boxMesh(retW, 2.85, 1.85, mats.goldenOak, retCX, y1 + 1.425, southZ, 2.5));
  g.add(boxMesh(retW + 0.08, 0.14, 1.96, mats.whiteQuartz, retCX, y1 + 2.92, southZ, 2.5));
  g.add(boxMesh(2.1, 6.1, 1.95, mats.champagneBronze, fridgeX, y1 + 3.05, southZ, 2.5));

  // Backsplash below window sill + NE Sink + RO + East 4-Burner Hob & Chimney
  g.add(boxMesh(0.08, 1.8, lenNS, mats.emeraldTile, x2 - 0.08, y1 + 3.85, midZ, 2.4));
  g.add(boxMesh(1.3, 0.08, 1.7, mats.chrome, eastX, y1 + 2.99, z1 + 1.65, 1)); // NE Sink
  g.add(boxMesh(0.65, 1.3, 0.95, mats.ceramicWhite, x2 - 0.45, y1 + 4.7, z1 + 1.65, 1)); // RO Purifier
  const hobZ = Math.min(z2 - 2.6, Math.max(z1 + 3.8, 7.0));
  g.add(boxMesh(1.35, 0.1, 2.15, mats.matteBlackMetal, eastX - 0.05, y1 + 3.02, hobZ, 1)); // Hob
  g.add(boxMesh(1.35, 0.45, 2.25, mats.champagneBronze, eastX + 0.18, y1 + 7.95, hobZ, 2)); // High Chimney Hood

  if (withIsland) {
    // Open Breakfast Island positioned cleanly along North-West edge of SE Kitchen (X = x1 + 1.3, Z = z1 + 2.8)
    const ix = x1 + 2.2;
    const iz = z1 + 0.2;
    g.add(boxMesh(5.2, 2.95, 1.75, mats.goldenOak, ix + 1.2, y1 + 1.475, iz, 2.5));
    g.add(boxMesh(5.4, 0.14, 2.2, mats.whiteQuartz, ix + 1.2, y1 + 3.02, iz - 0.15, 2.5));
    for (const sx of [ix - 0.2, ix + 2.6]) {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.48, 0.14, 16), mats.goldenOak);
      seat.position.set(sx, y1 + 2.15, iz - 1.45);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.1, 10), mats.champagneBronze);
      leg.position.set(sx, y1 + 1.05, iz - 1.45);
      g.add(seat, leg);
    }
  }

  return g;
}

// 4. COMPACT 4-SEATER MODERN DINING SET (Footprint: 4.4' x 3.8')
export function createCompactDiningSet(mats, y1, dx, dz, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(dx, y1, dz);
  g.rotation.y = rotY;

  g.add(boxMesh(4.3, 0.14, 2.65, mats.goldenOak, 0, 2.45, 0, 2.5));
  for (const [lx, lz] of [
    [-1.8, -1.05],
    [1.8, -1.05],
    [-1.8, 1.05],
    [1.8, 1.05],
  ]) {
    g.add(boxMesh(0.14, 2.4, 0.14, mats.champagneBronze, lx, 1.2, lz, 1));
  }
  for (const ox of [-1.05, 1.05]) {
    for (const [oz, backOff] of [
      [-1.45, -0.5],
      [1.45, 0.5],
    ]) {
      g.add(boxMesh(1.18, 0.12, 1.15, mats.fabricCream, ox, 1.48, oz, 0.8));
      g.add(boxMesh(1.18, 1.32, 0.1, mats.goldenOak, ox, 2.14, oz + backOff, 1));
      g.add(boxMesh(0.1, 1.4, 0.1, mats.champagneBronze, ox - 0.48, 0.72, oz - backOff * 0.75, 1));
      g.add(boxMesh(0.1, 1.4, 0.1, mats.champagneBronze, ox + 0.48, 0.72, oz - backOff * 0.75, 1));
    }
  }
  return g;
}

// 5. WALL-FLUSH LIVING ROOM LOUNGE + TV CREDENZA (Zero floating mid-room divider walls!)
export function createLivingLoungeSet(mats, y1, sofaPos, tvWallPos, orient = "NS") {
  const g = new THREE.Group();
  const [sx, sz] = sofaPos;
  const [tx, tz] = tvWallPos;
  const midX = (sx + tx) * 0.5;
  const midZ = (sz + tz) * 0.5;

  if (orient === "NS") {
    // Sofa faces South (+Z) or North (-Z) toward wall-mounted TV credenza
    const dir = tz > sz ? 1 : -1;
    g.add(boxMesh(8.8, 0.035, Math.min(7.8, Math.abs(tz - sz) + 1.4), mats.juteRug, sx, y1 + 0.02, midZ, 2.5, false, true));
    g.add(boxMesh(7.8, 0.44, 2.4, mats.goldenOak, sx, y1 + 0.38, sz, 2.5));
    g.add(boxMesh(7.5, 0.46, 2.2, mats.fabricCream, sx, y1 + 0.82, sz + dir * 0.06, 1.3));
    g.add(boxMesh(7.6, 1.24, 0.42, mats.fabricCream, sx, y1 + 1.58, sz - dir * 0.96, 1.3));
    for (const [px, mat] of [
      [-2.5, mats.fabricOlive],
      [-0.8, mats.fabricTerracotta],
      [0.9, mats.fabricOlive],
      [2.5, mats.fabricIndigo],
    ]) {
      g.add(boxMesh(0.82, 0.82, 0.38, mat, sx + px, y1 + 1.46, sz - dir * 0.52, 0.9));
    }
    const ct = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.13, 24), mats.goldenOak);
    ct.position.set(sx, y1 + 1.18, midZ);
    ct.castShadow = true;
    const ctBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 1.08, 18), mats.romanTravertine);
    ctBase.position.set(sx, y1 + 0.54, midZ);
    g.add(ct, ctBase);

    // Low Wall-Flush Media Credenza + Wall-Mounted Flat TV (0.15' off actual wall!)
    g.add(boxMesh(6.6, 1.3, 1.1, mats.crispWhiteStucco, tx, y1 + 0.68, tz - dir * 0.58, 2));
    g.add(boxMesh(4.6, 2.6, 0.1, mats.blackGranite, tx, y1 + 4.1, tz - dir * 0.1, 2));
  } else {
    // Sofa faces East (+X) or West (-X) toward wall-mounted TV credenza
    const dir = tx > sx ? 1 : -1;
    g.add(boxMesh(Math.min(8.4, Math.abs(tx - sx) + 1.4), 0.035, 8.6, mats.juteRug, midX, y1 + 0.02, sz, 2.5, false, true));
    g.add(boxMesh(2.4, 0.44, 7.6, mats.goldenOak, sx, y1 + 0.38, sz, 2.5));
    g.add(boxMesh(2.2, 0.46, 7.3, mats.fabricCream, sx + dir * 0.06, y1 + 0.82, sz, 1.3));
    g.add(boxMesh(0.42, 1.24, 7.4, mats.fabricCream, sx - dir * 0.96, y1 + 1.58, sz, 1.3));
    for (const [pz, mat] of [
      [-2.4, mats.fabricOlive],
      [-0.8, mats.fabricTerracotta],
      [0.8, mats.fabricOlive],
      [2.4, mats.fabricIndigo],
    ]) {
      g.add(boxMesh(0.38, 0.82, 0.82, mat, sx - dir * 0.52, y1 + 1.46, sz + pz, 0.9));
    }
    const ct = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.13, 24), mats.goldenOak);
    ct.position.set(midX, y1 + 1.18, sz);
    ct.castShadow = true;
    const ctBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 1.08, 18), mats.romanTravertine);
    ctBase.position.set(midX, y1 + 0.54, sz);
    g.add(ct, ctBase);

    // Wall-Flush Media Credenza + Wall-Mounted TV
    g.add(boxMesh(1.1, 1.3, 6.4, mats.crispWhiteStucco, tx - dir * 0.58, y1 + 0.68, tz, 2));
    g.add(boxMesh(0.1, 2.6, 4.5, mats.blackGranite, tx - dir * 0.1, y1 + 4.1, tz, 2));
  }
  return g;
}

// 6. PRECISION WALL-FLUSH BEDROOM SUITE (Verified Right-Handed Headboard Orientation!)
export function createBedroomSuite(mats, baseY, cfg) {
  const g = new THREE.Group();
  const { cx, cz, headDir = "S", accentMat = mats.fabricOlive } = cfg;

  // Local headboard is at local +Z (+3.06). Right-handed Y rotation maps (0, +Z) to:
  //   ry = 0           -> (0, +Z) = South ("S")
  //   ry = +Math.PI/2  -> (+Z, 0) = East  ("E")
  //   ry = Math.PI     -> (0, -Z) = North ("N")
  //   ry = -Math.PI/2  -> (-Z, 0) = West  ("W")
  const bedGroup = new THREE.Group();
  bedGroup.position.set(cx, baseY, cz);
  if (headDir === "E") bedGroup.rotation.y = Math.PI / 2;
  else if (headDir === "N") bedGroup.rotation.y = Math.PI;
  else if (headDir === "W") bedGroup.rotation.y = -Math.PI / 2;

  bedGroup.add(boxMesh(6.4, 0.035, 6.8, mats.juteRug, 0, 0.02, -0.15, 2.5, false, true));
  bedGroup.add(boxMesh(5.1, 0.7, 6.3, mats.goldenOak, 0, 0.46, 0, 2.8));
  bedGroup.add(boxMesh(4.85, 0.62, 6.0, mats.fabricCream, 0, 1.11, -0.05, 1.4));
  bedGroup.add(boxMesh(4.9, 0.64, 2.2, accentMat, 0, 1.14, -1.7, 1.2));
  bedGroup.add(boxMesh(5.6, 3.4, 0.2, mats.goldenOak, 0, 1.9, 3.05, 2.5));
  bedGroup.add(boxMesh(4.7, 1.95, 0.28, mats.fabricCream, 0, 2.05, 2.96, 1.4));

  for (const px of [-1.2, 1.2]) {
    bedGroup.add(boxMesh(1.8, 0.34, 0.9, mats.fabricCream, px, 1.6, 2.3, 0.9));
    bedGroup.add(boxMesh(1.35, 0.36, 0.68, accentMat, px, 1.65, 1.74, 0.9));
  }
  for (const nx of [-3.18, 3.18]) {
    bedGroup.add(boxMesh(1.1, 1.25, 1.1, mats.goldenOak, nx, 0.625, 2.45, 2));
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.5, 14), mats.warmGlow);
    shade.position.set(nx, 1.78, 2.45);
    bedGroup.add(shade);
  }
  g.add(bedGroup);

  if (cfg.wardrobe) {
    const { wx, wz, ww, wd } = cfg.wardrobe;
    g.add(boxMesh(ww, 8.4, wd, mats.goldenOak, wx, baseY + 4.2, wz, 2.8));
    const handleX = ww >= wd ? wx : wx + (wx > cx ? -ww * 0.52 : ww * 0.52);
    const handleZ = ww >= wd ? wz + (wz > cz ? -wd * 0.52 : wd * 0.52) : wz;
    g.add(boxMesh(0.08, 2.4, 0.08, mats.champagneBronze, handleX, baseY + 4.2, handleZ, 1));
  }

  return g;
}

// 7. DOOR-AWARE WASHROOM FIXTURES (Fixtures placed strictly on walls opposite/away from doorSide!)
export function createWashroomFixtures(mats, baseY, x1, z1, x2, z2, doorSide = "E") {
  const g = new THREE.Group();
  const cx = (x1 + x2) * 0.5;
  const cz = (z1 + z2) * 0.5;
  const w = Math.abs(x2 - x1);
  const d = Math.abs(z2 - z1);

  g.add(boxMesh(w - 0.12, 0.04, d - 0.12, mats.checkerTile, cx, baseY + 0.02, cz, 2.5, false, true));

  if (doorSide === "W") {
    // Door is on West wall (x1) -> Place Vanity, Mirror & WC along opposite East wall (x2) & Shower in South-East!
    g.add(boxMesh(0.08, 8.5, d - 0.12, mats.emeraldTile, x2 - 0.06, baseY + 4.25, cz, 2.4));
    g.add(boxMesh(1.25, 0.78, 1.7, mats.romanTravertine, x2 - 0.68, baseY + 2.35, z1 + 1.15, 2));
    const sink = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.3, 16), mats.ceramicWhite);
    sink.position.set(x2 - 0.68, baseY + 2.88, z1 + 1.15);
    g.add(sink);
    g.add(boxMesh(0.06, 2.3, 1.6, mats.mirror, x2 - 0.12, baseY + 4.65, z1 + 1.15, 2, false));
    g.add(boxMesh(1.45, 1.28, 1.18, mats.ceramicWhite, x2 - 0.82, baseY + 0.65, cz + 0.15, 1)); // WC
    const glassPart = boxMesh(2.2, 6.9, 0.06, mats.glass, x2 - 1.2, baseY + 3.45, z2 - 1.8, 2, false);
    glassPart.userData.noAO = true;
    g.add(glassPart);
    const shower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.07, 16), mats.antiqueBrass);
    shower.position.set(x2 - 0.9, baseY + 7.4, z2 - 0.95);
    g.add(shower);
  } else if (doorSide === "E") {
    // Door is on East wall (x2) -> Place Shower at West end (x1) & Vanity/WC along West/South away from East door!
    g.add(boxMesh(0.08, 8.5, d - 0.12, mats.emeraldTile, x1 + 0.06, baseY + 4.25, cz, 2.4));
    const glassPart = boxMesh(0.06, 6.9, Math.min(2.4, d * 0.52), mats.glass, x1 + 2.05, baseY + 3.45, z1 + d * 0.28, 2, false);
    glassPart.userData.noAO = true;
    g.add(glassPart);
    const shower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.07, 16), mats.antiqueBrass);
    shower.position.set(x1 + 1.0, baseY + 7.4, z1 + 1.05);
    g.add(shower);
    g.add(boxMesh(1.65, 0.78, 1.22, mats.romanTravertine, cx + 0.3, baseY + 2.35, z2 - 0.66, 2));
    const sink = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.3, 16), mats.ceramicWhite);
    sink.position.set(cx + 0.3, baseY + 2.88, z2 - 0.66);
    g.add(sink);
    g.add(boxMesh(1.55, 2.3, 0.06, mats.mirror, cx + 0.3, baseY + 4.65, z2 - 0.1, 2, false));
    g.add(boxMesh(1.18, 1.28, 1.45, mats.ceramicWhite, x1 + 1.0, baseY + 0.65, z2 - 0.85, 1)); // WC
  } else {
    // Door is on North wall (z1) -> Place Shower at far end & Vanity + WC along opposite South wall (z2)!
    g.add(boxMesh(w - 0.12, 8.5, 0.08, mats.emeraldTile, cx, baseY + 4.25, z2 - 0.06, 2.4));
    const showerAtEast = w > 7.5;
    const shX = showerAtEast ? x2 - 1.2 : x1 + 1.1;
    const glassPart = boxMesh(0.06, 6.9, d * 0.62, mats.glass, showerAtEast ? x2 - 2.4 : x1 + 2.2, baseY + 3.45, cz + 0.2, 2, false);
    glassPart.userData.noAO = true;
    g.add(glassPart);
    const shower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.07, 16), mats.antiqueBrass);
    shower.position.set(shX, baseY + 7.4, cz);
    g.add(shower);
    g.add(boxMesh(1.8, 0.78, 1.22, mats.romanTravertine, cx - 0.5, baseY + 2.35, z2 - 0.66, 2));
    const sink = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.3, 16), mats.ceramicWhite);
    sink.position.set(cx - 0.5, baseY + 2.88, z2 - 0.66);
    g.add(sink);
    g.add(boxMesh(1.7, 2.3, 0.06, mats.mirror, cx - 0.5, baseY + 4.65, z2 - 0.1, 2, false));
    g.add(boxMesh(1.18, 1.28, 1.45, mats.ceramicWhite, cx + 1.4, baseY + 0.65, z2 - 0.82, 1)); // WC
  }

  return g;
}

// 8. DEDICATED 1ST-FLOOR 2BHK WELCOMING ENTRANCE FOYER SET (Shoe Console, Key Tray, Framed Mirror, Slatted Screen & Welcome Mat)
export function createEntranceFoyerSet(mats, y1, isCompactWest = true) {
  const g = new THREE.Group();

  // Coir Welcome Mat just outside & inside Main Entrance Door (Z = +1.5, X = -13.75)
  g.add(boxMesh(2.8, 0.04, 1.65, mats.juteRug, -13.75, y1 + 0.025, 2.45, 1.5, false, true));

  // Shoe & Key Console Bench along West Foyer Wall (X = -16.35, Z = -2.1) — clear of inward-swinging Main Door leaf!
  g.add(boxMesh(1.05, 1.65, 2.4, mats.goldenOak, -16.35, y1 + 0.825, -2.15, 2));
  g.add(boxMesh(1.12, 0.1, 2.5, mats.whiteQuartz, -16.32, y1 + 1.7, -2.15, 2));
  // Circular Brass-Rim Entry Mirror & Warm Backlight on West Wall above Console
  const mirRim = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 24), mats.antiqueBrass);
  mirRim.rotation.z = Math.PI / 2;
  mirRim.position.set(-16.82, y1 + 4.5, -2.15);
  const mirFace = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.1, 24), mats.mirror);
  mirFace.rotation.z = Math.PI / 2;
  mirFace.position.set(-16.8, y1 + 4.5, -2.15);
  g.add(mirRim, mirFace);

  if (isCompactWest) {
    // Architectural Vertical Oak Slatted Privacy Divider at X = -11.5 (Z = -0.6..+1.35) giving foyer definition while keeping airy sightlines!
    for (let sz = -0.5; sz <= 1.25; sz += 0.35) {
      g.add(boxMesh(0.16, 9.8, 0.14, mats.goldenOak, -11.5, y1 + 4.9, sz, 2));
    }
  } else {
    // In Opt 2 & Opt 3 (12' x 4' Foyer): Upholstered Shoe Bench along North Foyer Wall (X = -9.6, Z = -1.85) leaving Z = +1.5 completely clear!
    g.add(boxMesh(4.2, 1.35, 1.05, mats.goldenOak, -9.6, y1 + 0.675, -1.82, 2));
    g.add(boxMesh(4.0, 0.18, 0.98, mats.fabricCream, -9.6, y1 + 1.44, -1.82, 1.2));
    g.add(boxMesh(2.6, 2.1, 0.1, mats.abstractArt, -9.6, y1 + 4.6, -2.22, 1, false));
  }

  // Warm Illuminated Nameplate & Brass Sconce outside the Main Door on Exterior Porch Wall (Z = 1.82, X = -11.9)
  g.add(boxMesh(0.85, 0.55, 0.08, mats.darkBasaltSlate || mats.charcoalPlaster, -11.75, y1 + 4.8, 1.8, 1));
  g.add(boxMesh(0.75, 0.08, 0.1, mats.ledCoveStrip, -11.75, y1 + 5.1, 1.82, 1, false));

  return g;
}

