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
    new THREE.CylinderGeometry(0.52 * scale, 0.4 * scale, 0.94 * scale, 18),
    potMat
  );
  pot.position.y = 0.47 * scale;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48 * scale, 0.48 * scale, 0.08 * scale, 14),
    mats.flutedWalnut
  );
  soil.position.y = 0.92 * scale;
  g.add(soil);

  const leafCount = 9;
  for (let i = 0; i < leafCount; i++) {
    const ang = (i / leafCount) * Math.PI * 2 + (i % 2) * 0.25;
    const tilt = 0.34 + (i % 3) * 0.2;
    const stemH = (1.05 + (i % 3) * 0.36) * scale;

    const frond = new THREE.Group();
    frond.position.set(0, 0.9 * scale, 0);
    frond.rotation.y = ang;
    frond.rotation.z = tilt;

    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.36 * scale, 10, 8),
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

export function createLinearPlanterBoxEW(mats, x1, x2, yBase, z, boxMat = null) {
  const g = new THREE.Group();
  const cx = (x1 + x2) * 0.5;
  const w = Math.abs(x2 - x1);
  g.add(boxMesh(w, 0.68, 0.66, boxMat || mats.darkBasaltSlate, cx, yBase + 0.34, z, 2));
  g.add(boxMesh(w - 0.14, 0.08, 0.52, mats.flutedWalnut, cx, yBase + 0.66, z, 2));
  const count = Math.max(3, Math.floor(w / 1.3));
  for (let i = 0; i <= count; i++) {
    const px = Math.min(x1, x2) + 0.38 + (i / count) * Math.max(0.2, w - 0.76);
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.3 + (i % 2) * 0.07, 1),
      i % 2 === 0 ? mats.foliage : mats.foliageLight
    );
    bush.position.set(px, yBase + 0.88, z);
    bush.castShadow = true;
    g.add(bush);
  }
  return g;
}

// ============================================================================
// 1. GROUND FLOOR INTERIORS: LARGE OPEN HALL (24'x25'), STORE ROOM & TOILET
// ============================================================================
export function createGroundFloorInteriors(mats, y0) {
  const g = new THREE.Group();

  // Architectural Perimeter LED Cove Uplight around Large Open Hall ceiling
  const ceilY = y0 + 10.32;
  g.add(boxMesh(22.8, 0.08, 0.14, mats.ledCoveStrip, 0.0, ceilY, 16.3, 2, false));
  g.add(boxMesh(0.14, 0.08, 23.4, mats.ledCoveStrip, -11.35, ceilY, 4.5, 2, false));
  g.add(boxMesh(0.14, 0.08, 32.6, mats.ledCoveStrip, 11.35, ceilY, 0.0, 2, false));
  g.add(boxMesh(10.4, 0.08, 0.14, mats.ledCoveStrip, 6.2, ceilY, -16.3, 2, false));

  // Subtle corner indoor planters keeping the 24'-0" x 25'-0" Large Open Hall completely open as drawn
  g.add(createPlanter(mats, -10.8, y0, 15.6, 0.95, true));
  g.add(createPlanter(mats, 10.8, y0, 15.6, 0.95, true));
  g.add(createPlanter(mats, 10.8, y0, -15.6, 0.9, true));

  // NW STORE ROOM (7'-6" x 8'-0": X = -11.9 .. -4.5, Z = -16.9 .. -7.7)
  // Full-width North shelf counter exactly matching the horizontal shelf line drawn on the GF plan!
  for (const sy of [1.8, 3.6, 5.4, 7.2]) {
    g.add(boxMesh(7.1, 0.1, 1.55, mats.goldenOak, -8.25, y0 + sy, -16.05, 2));
    g.add(boxMesh(1.35, 0.1, 6.8, mats.goldenOak, -11.15, y0 + sy, -11.8, 2));
  }
  for (const [rx, rz] of [
    [-11.7, -16.7],
    [-4.8, -16.7],
    [-11.7, -15.35],
    [-4.8, -15.35],
    [-10.55, -8.5],
  ]) {
    g.add(boxMesh(0.08, 7.6, 0.08, mats.champagneBronze, rx, y0 + 3.8, rz, 1));
  }
  for (const [bx, by, bz, mat] of [
    [-9.5, 2.3, -16.0, mats.wicker],
    [-7.6, 2.3, -16.0, mats.extStoneCreme],
    [-5.8, 2.3, -16.0, mats.wicker],
    [-8.6, 4.1, -16.0, mats.extStoneCreme],
    [-6.4, 4.1, -16.0, mats.wicker],
    [-11.1, 2.3, -13.2, mats.wicker],
    [-11.1, 4.1, -10.8, mats.extStoneCreme],
  ]) {
    g.add(boxMesh(1.1, 0.88, 1.05, mat, bx, y0 + by, bz, 1));
  }

  // GF TOILET / WASHROOM (4'-6" x 7'-0": X = -4.1 .. +0.4, Z = -16.9 .. -10.0)
  // Door at South (Z = -10.0, X: -3.8..-1.5). WC & Washbasin on East wall (X = +0.35) matching GF drawing!
  g.add(boxMesh(4.3, 0.04, 6.7, mats.checkerTile, -1.85, y0 + 0.02, -13.45, 2.5, false, true));
  g.add(boxMesh(0.07, 8.4, 6.7, mats.emeraldTile, 0.34, y0 + 4.2, -13.45, 2.4));
  // WC at North-East
  g.add(boxMesh(1.45, 1.28, 1.16, mats.ceramicWhite, -0.42, y0 + 0.65, -15.35, 1));
  g.add(boxMesh(0.52, 1.1, 1.22, mats.ceramicWhite, 0.05, y0 + 1.65, -15.35, 1));
  // Oval Washbasin & Vanity at South-East
  g.add(boxMesh(1.22, 0.76, 1.75, mats.romanTravertine, -0.3, y0 + 2.35, -11.45, 2));
  const sink = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.28, 18), mats.ceramicWhite);
  sink.scale.set(0.88, 1, 1.15);
  sink.position.set(-0.34, y0 + 2.86, -11.45);
  g.add(sink);
  g.add(boxMesh(0.06, 2.3, 1.6, mats.mirror, 0.28, y0 + 4.55, -11.45, 2, false));
  // Overhead rain shower at NW
  const shower = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16), mats.antiqueBrass);
  shower.position.set(-2.9, y0 + 7.4, -15.5);
  g.add(shower);

  return g;
}

// ============================================================================
// 2. FIRST FLOOR: WORKING SPACE / STUDY (11'-0" x 7'-0")
// ============================================================================
function createStudyChair(mats, x, y, z, rotY = 0) {
  const ch = new THREE.Group();
  ch.position.set(x, y, z);
  ch.rotation.y = rotY;
  // Seat + curved ergonomic backrest + 5-star caster base
  ch.add(boxMesh(1.45, 0.14, 1.4, mats.fabricCream, 0, 1.52, 0, 1));
  ch.add(boxMesh(1.4, 1.45, 0.14, mats.goldenOak, 0, 2.28, 0.65, 1.5));
  ch.add(boxMesh(1.26, 1.15, 0.12, mats.fabricCream, 0, 2.28, 0.56, 1));
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.35, 10), mats.matteBlackMetal);
  post.position.y = 0.8;
  ch.add(post);
  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Group();
    leg.rotation.y = (i / 5) * Math.PI * 2;
    leg.add(boxMesh(0.1, 0.08, 0.9, mats.matteBlackMetal, 0, 0.14, 0.45, 1));
    ch.add(leg);
  }
  return ch;
}

export function createStudyWorkspaceSet(mats, y1) {
  const g = new THREE.Group();

  // L-Shaped Wraparound Study Desk along West wall (X: -11.85..-10.15, Z: -16.85..-12.3) & North wall (X: -10.15..-1.25, Z: -16.85..-15.25)
  g.add(boxMesh(1.7, 0.14, 4.55, mats.goldenOak, -11.0, y1 + 2.45, -14.58, 2.5));
  g.add(boxMesh(8.9, 0.14, 1.65, mats.goldenOak, -5.7, y1 + 2.45, -16.05, 2.5));
  // Supporting drawer pedestals
  g.add(boxMesh(1.55, 2.38, 1.35, mats.crispWhiteStucco, -11.05, y1 + 1.19, -12.98, 2));
  g.add(boxMesh(1.4, 2.38, 1.52, mats.crispWhiteStucco, -1.98, y1 + 1.19, -16.08, 2));
  g.add(boxMesh(0.12, 2.38, 1.5, mats.champagneBronze, -6.5, y1 + 1.19, -16.08, 1));

  // Ultrawide Workstation Monitor + Keyboard on North-East desk (matching drawing!)
  g.add(boxMesh(2.35, 1.18, 0.09, mats.blackGranite, -3.4, y1 + 3.35, -16.45, 1));
  g.add(boxMesh(0.16, 0.45, 0.16, mats.champagneBronze, -3.4, y1 + 2.72, -16.48, 1));
  g.add(boxMesh(0.65, 0.04, 0.42, mats.champagneBronze, -3.4, y1 + 2.54, -16.45, 1));
  g.add(boxMesh(1.15, 0.04, 0.42, mats.matteBlackMetal, -3.4, y1 + 2.54, -15.72, 1));

  // Warm Minimal Desk Lamp & Open Floating Oak Bookshelf on West wall
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.36, 14), mats.warmGlow);
  lampShade.position.set(-11.15, y1 + 3.35, -16.1);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.85, 8), mats.antiqueBrass);
  lampStem.position.set(-11.15, y1 + 2.94, -16.1);
  g.add(lampShade, lampStem);
  g.add(boxMesh(0.85, 0.1, 3.8, mats.goldenOak, -11.42, y1 + 5.6, -14.4, 2));
  g.add(boxMesh(0.8, 0.05, 3.6, mats.ledCoveStrip, -11.42, y1 + 5.53, -14.4, 1, false));

  // Two Ergonomic Swivel Study Chairs (exact match to FF plan: one facing West, one facing North!)
  g.add(createStudyChair(mats, -9.2, y1, -14.6, Math.PI * 0.5)); // faces West (-X)
  g.add(createStudyChair(mats, -3.4, y1, -14.2, 0));             // faces North (-Z)

  return g;
}

// ============================================================================
// 3. FIRST FLOOR: MASTER BEDROOM (11'-0" x 12'-0") & BEDROOM 2 (10'-0" x 11'-0")
// ============================================================================
export function createBedroomSuite(mats, baseY, cfg) {
  const g = new THREE.Group();
  const { cx, cz, headDir = "W", accentMat = mats.fabricOlive } = cfg;

  const bedGroup = new THREE.Group();
  bedGroup.position.set(cx, baseY, cz);
  if (headDir === "E") bedGroup.rotation.y = Math.PI / 2;
  else if (headDir === "N") bedGroup.rotation.y = Math.PI;
  else if (headDir === "W") bedGroup.rotation.y = -Math.PI / 2;

  bedGroup.add(boxMesh(6.5, 0.035, 6.9, mats.juteRug, 0, 0.02, -0.15, 2.5, false, true));
  bedGroup.add(boxMesh(5.2, 0.68, 6.3, mats.goldenOak, 0, 0.45, 0, 2.8));
  bedGroup.add(boxMesh(4.95, 0.62, 6.0, mats.fabricCream, 0, 1.1, -0.05, 1.4));
  bedGroup.add(boxMesh(5.0, 0.64, 2.15, accentMat, 0, 1.13, -1.72, 1.2));
  bedGroup.add(boxMesh(5.7, 3.35, 0.2, mats.goldenOak, 0, 1.88, 3.05, 2.5));
  bedGroup.add(boxMesh(4.8, 1.9, 0.28, mats.fabricCream, 0, 2.02, 2.96, 1.4));

  for (const px of [-1.25, 1.25]) {
    bedGroup.add(boxMesh(1.85, 0.34, 0.92, mats.fabricCream, px, 1.58, 2.3, 0.9));
    bedGroup.add(boxMesh(1.35, 0.36, 0.68, accentMat, px, 1.63, 1.72, 0.9));
  }
  for (const nx of [-3.25, 3.25]) {
    bedGroup.add(boxMesh(1.12, 1.25, 1.12, mats.goldenOak, nx, 0.625, 2.45, 2));
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.48, 14), mats.warmGlow);
    shade.position.set(nx, 1.76, 2.45);
    bedGroup.add(shade);
  }
  g.add(bedGroup);

  if (cfg.wardrobe) {
    const { wx, wz, ww, wd } = cfg.wardrobe;
    g.add(boxMesh(ww, 8.4, wd, mats.goldenOak, wx, baseY + 4.2, wz, 2.8));
    const handleZ = wz + (wz > cz ? -wd * 0.52 : wd * 0.52);
    for (const hx of [-ww * 0.16, ww * 0.16]) {
      g.add(boxMesh(0.06, 2.6, 0.08, mats.champagneBronze, wx + hx, baseY + 4.2, handleZ, 1));
    }
  }

  if (cfg.tvEastWallX !== undefined) {
    // Wall-mounted TV & sleek floating console on Master Bedroom's East wall (facing West toward bed)
    const tx = cfg.tvEastWallX;
    g.add(boxMesh(0.98, 1.15, 4.8, mats.crispWhiteStucco, tx - 0.52, baseY + 1.45, cz - 0.3, 2));
    g.add(boxMesh(1.04, 0.1, 4.9, mats.goldenOak, tx - 0.54, baseY + 2.06, cz - 0.3, 2));
    g.add(boxMesh(0.1, 2.5, 4.3, mats.blackGranite, tx - 0.09, baseY + 4.2, cz - 0.3, 2));
  }

  return g;
}

// ============================================================================
// 4. FIRST FLOOR: ATTACHED TOILET (4'-6" x 7'-0") & COMMON TOILET (4'-6" x 7'-0")
// ============================================================================
export function createAttachedToiletSet(mats, y1) {
  // X: -0.6 .. +3.9 (4'-6"), Z: -16.9 .. -10.0 (7'-0"), Door on West (X = -0.6, Z: -12.5..-10.2)
  const g = new THREE.Group();
  g.add(boxMesh(4.3, 0.04, 6.7, mats.checkerTile, 1.65, y1 + 0.02, -13.45, 2.5, false, true));
  g.add(boxMesh(0.07, 8.4, 6.7, mats.emeraldTile, 3.84, y1 + 4.2, -13.45, 2.4));

  // Shower at NE + frameless glass screen
  const shower = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 16), mats.antiqueBrass);
  shower.position.set(2.85, y1 + 7.45, -15.4);
  g.add(shower);
  const glassScreen = boxMesh(2.1, 6.8, 0.06, mats.glass, 2.75, y1 + 3.4, -13.8, 2, false);
  glassScreen.userData.noAO = true;
  g.add(glassScreen);

  // WC at NW
  g.add(boxMesh(1.18, 1.28, 1.45, mats.ceramicWhite, 0.55, y1 + 0.65, -15.65, 1));
  g.add(boxMesh(1.22, 1.1, 0.5, mats.ceramicWhite, 0.55, y1 + 1.65, -16.35, 1));

  // Vanity & Oval Washbasin at SE (X = +3.25, Z = -11.4, matching FF drawing!)
  g.add(boxMesh(1.22, 0.76, 1.75, mats.romanTravertine, 3.22, y1 + 2.35, -11.45, 2));
  const sink = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.28, 18), mats.ceramicWhite);
  sink.scale.set(0.88, 1, 1.15);
  sink.position.set(3.2, y1 + 2.86, -11.45);
  g.add(sink);
  g.add(boxMesh(0.06, 2.3, 1.6, mats.mirror, 3.8, y1 + 4.55, -11.45, 2, false));

  return g;
}

export function createCommonToiletSet(mats, y1) {
  // X: -11.9 .. -5.0 (7'-0"), Z: +1.65 .. +6.15 (4'-6"), Door on East (X = -5.0, Z: +3.6..+5.9)
  const g = new THREE.Group();
  g.add(boxMesh(6.7, 0.04, 4.3, mats.checkerTile, -8.45, y1 + 0.02, 3.9, 2.5, false, true));
  g.add(boxMesh(6.7, 8.4, 0.07, mats.emeraldTile, -8.45, y1 + 4.2, 1.72, 2.4));

  // Shower at West end (X = -10.8, Z = +3.9) + glass screen
  const shower = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 16), mats.antiqueBrass);
  shower.position.set(-10.85, y1 + 7.45, 2.8);
  g.add(shower);
  const glassScreen = boxMesh(0.06, 6.8, 2.4, mats.glass, -9.75, y1 + 3.4, 2.95, 2, false);
  glassScreen.userData.noAO = true;
  g.add(glassScreen);

  // WC in middle along North wall (X = -8.45, Z = +2.55)
  g.add(boxMesh(1.18, 1.28, 1.45, mats.ceramicWhite, -8.45, y1 + 0.65, 2.55, 1));
  g.add(boxMesh(1.22, 1.1, 0.5, mats.ceramicWhite, -8.45, y1 + 1.65, 1.98, 1));

  // Washbasin & Vanity at North-East (X = -6.25, Z = +2.38, exact match to FF drawing!)
  g.add(boxMesh(1.65, 0.76, 1.2, mats.romanTravertine, -6.25, y1 + 2.35, 2.35, 2));
  const sink = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.28, 18), mats.ceramicWhite);
  sink.scale.set(1.15, 1, 0.88);
  sink.position.set(-6.25, y1 + 2.86, 2.38);
  g.add(sink);
  g.add(boxMesh(1.55, 2.3, 0.06, mats.mirror, -6.25, y1 + 4.55, 1.78, 2, false));

  return g;
}

// ============================================================================
// 5. FIRST FLOOR: 6-SEATER DINING AREA (8'-6" x 9'-6") & BUILT-IN CROCKERY NICHE
// ============================================================================
export function createDiningAndNicheSet(mats, y1) {
  const g = new THREE.Group();

  // Built-in Architectural Crockery & Sideboard Unit inside the 4'-6" x 2'-6" Niche (X: -0.55..+3.85, Z: -9.75..-7.25)
  g.add(boxMesh(4.3, 2.85, 2.1, mats.goldenOak, 1.65, y1 + 1.425, -8.35, 2.5));
  g.add(boxMesh(4.35, 0.12, 2.2, mats.whiteQuartz, 1.65, y1 + 2.91, -8.32, 2.5));
  g.add(boxMesh(4.3, 4.4, 1.35, mats.goldenOak, 1.65, y1 + 7.6, -8.75, 2.5));
  g.add(boxMesh(4.1, 0.06, 0.12, mats.ledCoveStrip, 1.65, y1 + 5.36, -7.8, 1, false));

  // 6-Seater Dining Table centered at X = +3.1, Z = -2.4 (oriented North-South matching FF drawing!)
  const dx = 3.1;
  const dz = -2.4;
  const dt = new THREE.Group();
  dt.position.set(dx, y1, dz);

  // Tabletop (3.1' wide x 5.2' long) + sculptural bronze/oak legs
  dt.add(boxMesh(3.1, 0.14, 5.2, mats.goldenOak, 0, 2.46, 0, 2.5));
  dt.add(boxMesh(2.96, 0.06, 5.06, mats.whiteQuartz, 0, 2.55, 0, 2.5));
  for (const [lx, lz] of [
    [-1.18, -2.1],
    [1.18, -2.1],
    [-1.18, 2.1],
    [1.18, 2.1],
  ]) {
    dt.add(boxMesh(0.14, 2.44, 0.14, mats.champagneBronze, lx, 1.22, lz, 1));
  }

  const addDiningChair = (cx, cz, rotY) => {
    const c = new THREE.Group();
    c.position.set(cx, 0, cz);
    c.rotation.y = rotY;
    c.add(boxMesh(1.22, 0.12, 1.2, mats.fabricCream, 0, 1.5, 0, 0.8));
    c.add(boxMesh(1.22, 1.38, 0.1, mats.goldenOak, 0, 2.18, 0.54, 1));
    for (const [fx, fz] of [
      [-0.5, -0.48],
      [0.5, -0.48],
      [-0.5, 0.48],
      [0.5, 0.48],
    ]) {
      c.add(boxMesh(0.09, 1.44, 0.09, mats.champagneBronze, fx, 0.72, fz, 1));
    }
    dt.add(c);
  };

  // 2 West chairs, 2 East chairs, 1 North head chair, 1 South head chair = 6 chairs!
  addDiningChair(-1.72, -1.15, -Math.PI * 0.5);
  addDiningChair(-1.72, 1.15, -Math.PI * 0.5);
  addDiningChair(1.72, -1.15, Math.PI * 0.5);
  addDiningChair(1.72, 1.15, Math.PI * 0.5);
  addDiningChair(0, -2.82, Math.PI);
  addDiningChair(0, 2.82, 0);

  g.add(dt);
  return g;
}

// ============================================================================
// 6. FIRST FLOOR: KITCHEN (8'-0" x 10'-0") & POOJA ROOM (4'-6" x 4'-6")
// ============================================================================
export function createNorthEastKitchenSet(mats, y1) {
  // X: +4.3 .. +11.9, Z: -16.9 .. -7.0
  const g = new THREE.Group();

  // North Counter (under North Window X: +6.5..+9.8) -> Houses Sink + Drainboard!
  g.add(boxMesh(7.6, 2.85, 1.9, mats.goldenOak, 8.1, y1 + 1.425, -15.95, 2.5));
  g.add(boxMesh(7.68, 0.14, 2.0, mats.whiteQuartz, 8.1, y1 + 2.92, -15.92, 2.5));
  g.add(boxMesh(7.6, 1.6, 0.07, mats.emeraldTile, 8.1, y1 + 3.78, -16.86, 2.4));
  // Stainless Sink & Drainboard at X = 7.9, Z = -15.95
  g.add(boxMesh(2.2, 0.08, 1.25, mats.chrome, 7.9, y1 + 3.0, -15.95, 1));
  g.add(boxMesh(0.1, 0.95, 0.45, mats.chrome, 7.5, y1 + 3.45, -16.45, 1));

  // East Counter (Z: -15.0 .. -9.35) -> Houses 4-Burner Stove / Hob!
  g.add(boxMesh(1.9, 2.85, 5.65, mats.goldenOak, 10.95, y1 + 1.425, -12.18, 2.5));
  g.add(boxMesh(2.0, 0.14, 5.72, mats.whiteQuartz, 10.92, y1 + 2.92, -12.18, 2.5));
  g.add(boxMesh(0.07, 2.4, 7.6, mats.emeraldTile, 11.86, y1 + 4.15, -13.1, 2.4));
  // 4-Burner Hob + Chimney Hood on East Wall (X = 10.95, Z = -12.15)
  g.add(boxMesh(1.35, 0.1, 2.15, mats.matteBlackMetal, 10.92, y1 + 3.02, -12.15, 1));
  for (const [bx, bz] of [
    [10.62, -12.65],
    [11.22, -12.65],
    [10.62, -11.65],
    [11.22, -11.65],
  ]) {
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 14), mats.champagneBronze);
    burner.position.set(bx, y1 + 3.09, bz);
    g.add(burner);
  }
  g.add(boxMesh(1.4, 0.42, 2.3, mats.champagneBronze, 11.15, y1 + 7.5, -12.15, 2));
  g.add(boxMesh(0.75, 2.3, 0.85, mats.champagneBronze, 11.45, y1 + 8.85, -12.15, 2));

  // Overhead Wall Cabinets + Under-Cabinet Warm LED Strip along East Wall flanking Chimney
  for (const cz of [-14.7, -9.95]) {
    g.add(boxMesh(1.15, 2.2, 1.9, mats.crispWhiteStucco, 11.32, y1 + 6.5, cz, 2));
    g.add(boxMesh(1.1, 0.05, 1.8, mats.ledCoveStrip, 11.32, y1 + 5.37, cz, 1, false));
  }

  // Stainless Refrigerator in SE corner of Kitchen (X = +10.85, Z = -8.15) against Pooja North wall!
  g.add(boxMesh(2.05, 6.15, 2.05, mats.champagneBronze, 10.85, y1 + 3.075, -8.15, 2.5));
  g.add(boxMesh(0.06, 2.6, 0.08, mats.chrome, 9.79, y1 + 3.6, -7.45, 1));

  return g;
}

export function createEastPoojaRoomSet(mats, y1) {
  // X: +7.4 .. +11.9 (4'-6"), Z: -6.8 .. -2.2 (4'-6"), Opening on West wall facing Dining Area
  const g = new THREE.Group();
  const cz = -4.5;
  const xEast = 11.88;

  g.add(boxMesh(1.15, 1.62, 3.3, mats.goldenOak, xEast - 0.62, y1 + 0.81, cz, 2));
  g.add(boxMesh(1.25, 0.12, 3.45, mats.whiteQuartz, xEast - 0.65, y1 + 1.68, cz, 2));
  g.add(boxMesh(0.12, 2.35, 1.75, mats.goldenOak, xEast - 0.12, y1 + 4.25, cz, 1));
  g.add(boxMesh(0.16, 2.1, 1.5, mats.tanjoreArt, xEast - 0.16, y1 + 4.25, cz, 1, false));
  g.add(boxMesh(0.1, 0.06, 3.2, mats.ledCoveStrip, xEast - 0.25, y1 + 6.2, cz, 1, false));

  for (const dz of [-0.95, 0.95]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.15, 1.05, 10), mats.antiqueBrass);
    stem.position.set(xEast - 0.85, y1 + 2.26, cz + dz);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mats.diyaFlame || mats.warmGlow);
    fl.scale.set(0.75, 1.45, 0.75);
    fl.position.set(xEast - 0.85, y1 + 2.86, cz + dz);
    g.add(stem, fl);
  }

  return g;
}

// ============================================================================
// 7. FIRST FLOOR: LIVING ROOM (13'-0" x 13'-6") U-SHAPED LOUNGE + TV WALL
// ============================================================================
export function createSouthEastLivingRoomSet(mats, y1) {
  // Exact match to FF drawing:
  //   - 3-Seater Sofa along East wall (X = 10.55, Z = 10.9, facing West) + 2 square corner tables
  //   - 2-Seater Loveseat at North (X = 6.75, Z = 6.45, facing South)
  //   - 2-Seater Loveseat at South (X = 6.75, Z = 15.35, facing North)
  //   - Rectangular Coffee Table in center (X = 6.75, Z = 10.9)
  //   - Media Console & Wall-Mounted TV on West wall (X = -1.2, Z = 10.9, facing East)
  const g = new THREE.Group();

  // Large Handloom Jute Rug anchoring the U-lounge
  g.add(boxMesh(9.4, 0.035, 10.2, mats.juteRug, 6.75, y1 + 0.02, 10.9, 2.5, false, true));

  // 1) East 3-Seater Sofa (facing West -X)
  const ex = 10.55;
  const ez = 10.9;
  g.add(boxMesh(2.35, 0.42, 6.8, mats.goldenOak, ex, y1 + 0.36, ez, 2.5));
  g.add(boxMesh(2.15, 0.46, 6.5, mats.fabricCream, ex - 0.06, y1 + 0.8, ez, 1.3));
  g.add(boxMesh(0.4, 1.24, 6.7, mats.fabricCream, ex + 0.94, y1 + 1.56, ez, 1.3));
  g.add(boxMesh(2.25, 0.95, 0.32, mats.fabricCream, ex - 0.02, y1 + 1.05, ez - 3.24, 1.2));
  g.add(boxMesh(2.25, 0.95, 0.32, mats.fabricCream, ex - 0.02, y1 + 1.05, ez + 3.24, 1.2));
  for (const [pz, mat] of [
    [-2.1, mats.fabricOlive],
    [0.0, mats.fabricTerracotta],
    [2.1, mats.fabricIndigo],
  ]) {
    g.add(boxMesh(0.36, 0.8, 0.85, mat, ex + 0.52, y1 + 1.44, ez + pz, 0.9));
  }

  // Two Square Corner End Tables flanking the East 3-Seater Sofa (Z = 6.45 & Z = 15.35)
  for (const tz of [6.45, 15.35]) {
    g.add(boxMesh(1.55, 1.38, 1.55, mats.goldenOak, 10.65, y1 + 0.69, tz, 2));
    g.add(boxMesh(1.62, 0.08, 1.62, mats.romanTravertine, 10.65, y1 + 1.42, tz, 2));
  }
  const cornerLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 0.55, 16), mats.warmGlow);
  cornerLamp.position.set(10.65, y1 + 1.98, 6.45);
  g.add(cornerLamp);

  // 2) North 2-Seater Loveseat (X = 6.75, Z = 6.45, facing South +Z)
  const buildLoveseat = (lx, lz, dirZ) => {
    g.add(boxMesh(4.5, 0.42, 2.25, mats.goldenOak, lx, y1 + 0.36, lz, 2.5));
    g.add(boxMesh(4.2, 0.46, 2.05, mats.fabricCream, lx, y1 + 0.8, lz + dirZ * 0.05, 1.3));
    g.add(boxMesh(4.4, 1.22, 0.38, mats.fabricCream, lx, y1 + 1.54, lz - dirZ * 0.92, 1.3));
    g.add(boxMesh(0.3, 0.94, 2.15, mats.fabricCream, lx - 2.1, y1 + 1.04, lz, 1.2));
    g.add(boxMesh(0.3, 0.94, 2.15, mats.fabricCream, lx + 2.1, y1 + 1.04, lz, 1.2));
    g.add(boxMesh(0.85, 0.78, 0.35, mats.fabricOlive, lx - 1.1, y1 + 1.42, lz - dirZ * 0.5, 0.9));
    g.add(boxMesh(0.85, 0.78, 0.35, mats.fabricTerracotta, lx + 1.1, y1 + 1.42, lz - dirZ * 0.5, 0.9));
  };
  buildLoveseat(6.75, 6.45, 1);   // North loveseat facing South (+Z)
  buildLoveseat(6.75, 15.35, -1); // South loveseat facing North (-Z)

  // 3) Rectangular Center Coffee Table (X = 6.75, Z = 10.9, matching FF drawing!)
  g.add(boxMesh(2.1, 0.14, 3.7, mats.goldenOak, 6.75, y1 + 1.16, 10.9, 2.5));
  g.add(boxMesh(2.0, 0.06, 3.6, mats.romanTravertine, 6.75, y1 + 1.25, 10.9, 2.5));
  g.add(boxMesh(1.35, 1.08, 2.6, mats.flutedWalnut, 6.75, y1 + 0.54, 10.9, 2));

  // 4) West-Wall Media Console & Large Wall-Mounted Flat TV (X = -1.2, Z = 10.5, facing East +X)
  g.add(boxMesh(0.16, 7.4, 6.2, mats.goldenOak, -1.28, y1 + 4.3, 10.4, 2.5));
  g.add(boxMesh(1.15, 1.3, 6.0, mats.crispWhiteStucco, -0.78, y1 + 0.65, 10.4, 2));
  g.add(boxMesh(0.1, 2.85, 4.95, mats.blackGranite, -1.14, y1 + 4.35, 10.4, 2));

  // 5) Front Road-Side Balcony (9'-0" x 4'-0": X = 3.5..12.2, Z = 17.5..21.5)
  //    Two Mid-Century Teak & Cream Lounge Chairs + Round Bistro Table + Planters (matching reference photo!)
  const buildBalconyChair = (cx, cz, rotY) => {
    const ch = new THREE.Group();
    ch.position.set(cx, y1, cz);
    ch.rotation.y = rotY;
    ch.add(boxMesh(1.65, 0.14, 1.65, mats.teak, 0, 1.25, 0, 1.5));
    ch.add(boxMesh(1.52, 0.24, 1.52, mats.fabricCream, 0, 1.44, 0.02, 1));
    const back = boxMesh(1.52, 1.25, 0.2, mats.fabricCream, 0, 2.08, -0.68, 1);
    back.rotation.x = -0.18;
    ch.add(back);
    for (const sx of [-0.78, 0.78]) {
      ch.add(boxMesh(0.1, 0.1, 1.62, mats.teak, sx, 1.88, -0.02, 1));
      ch.add(boxMesh(0.1, 1.88, 0.1, mats.teak, sx, 0.94, 0.72, 1));
      ch.add(boxMesh(0.1, 1.88, 0.1, mats.teak, sx, 0.94, -0.72, 1));
    }
    return ch;
  };
  g.add(buildBalconyChair(6.0, 19.65, 0.36));
  g.add(buildBalconyChair(8.9, 19.65, -0.36));

  const bistroTop = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.09, 20), mats.teak);
  bistroTop.position.set(7.45, y1 + 1.55, 19.8);
  bistroTop.castShadow = true;
  g.add(bistroTop);
  for (const [lx, lz] of [
    [-0.45, -0.4],
    [0.45, -0.4],
    [0.0, 0.52],
  ]) {
    g.add(boxMesh(0.08, 1.52, 0.08, mats.teak, 7.45 + lx, y1 + 0.76, 19.8 + lz, 1));
  }

  g.add(createPlanter(mats, 4.35, y1, 20.35, 0.92, true));
  g.add(createPlanter(mats, 11.15, y1, 18.65, 1.05, false));

  return g;
}
