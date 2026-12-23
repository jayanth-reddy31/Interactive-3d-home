import * as THREE from "three";
import { LEVELS } from "./planData.js";
import { boxMesh } from "./furniture.js";

function createBadgeTexture(title, lines, bg = "#151a20", border = "#e5b567") {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 152);

  ctx.fillStyle = border;
  ctx.font = "700 22px system-ui, sans-serif";
  ctx.fillText(title, 14, 35);

  ctx.fillStyle = "#e9eef4";
  ctx.font = "600 16px monospace";
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, 14, 66 + idx * 26);
  });

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Helper to draw a continuous 3D Cylindrical Pipe Segment between two 3D points (x1,y1,z1) -> (x2,y2,z2)
function pipeBetween(p1, p2, radius, mat) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  const geom = new THREE.CylinderGeometry(radius, radius, len, 12);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.copy(v1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Builds a Classic Indian Ribbed Cylindrical SINTEX Overhead Water Tank (1,000 Litres)
function createSintexTank(x, y, z, isBlack = true, tankMats) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const bodyMat = isBlack ? tankMats.sintexBlack : tankMats.sintexWhite;
  const r = 1.75; // 3.5' diameter
  const h = 4.25; // 4.25' height (~1,150L gross / 1,000L net)

  // Main cylindrical drum
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), bodyMat);
  drum.position.y = h * 0.5;
  drum.castShadow = true;
  drum.receiveShadow = true;
  g.add(drum);

  // Classic Sintex Horizontal Structural Reinforcement Ribs
  for (const ry of [0.65, 1.35, 2.05, 2.75, 3.45]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r + 0.02, 0.055, 8, 28), bodyMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    g.add(rib);
  }

  // Conical Top Shoulder + Screw-On Inspection Manhole Lid
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.9, r, 0.35, 24), bodyMat);
  shoulder.position.y = h + 0.175;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.78, 0.22, 18), tankMats.sintexBlack);
  lid.position.y = h + 0.42;
  g.add(shoulder, lid);

  // Molded SINTEX Brand Plaques facing both East (Open Terrace) and West (West Road)
  const labelTex = createBadgeTexture(
    "SINTEX 1000L",
    [isBlack ? "BOREWELL / DOMESTIC" : "MUNICIPAL DRINKING", "TRIPLE LAYER UV"],
    isBlack ? "#141618" : "#eae6dc",
    isBlack ? "#f3c567" : "#184e77"
  );
  const plaqueMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.4 });
  const plaqueEast = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), plaqueMat);
  plaqueEast.position.set(r + 0.04, h * 0.58, 0);
  plaqueEast.rotation.y = Math.PI / 2;

  const plaqueWest = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), plaqueMat);
  plaqueWest.position.set(-(r + 0.04), h * 0.58, 0);
  plaqueWest.rotation.y = -Math.PI / 2;
  g.add(plaqueEast, plaqueWest);

  // Gooseneck Air-Vent Pipe on top of tank
  g.add(pipeBetween([0.55, h + 0.3, 0], [0.55, h + 1.45, 0], 0.05, tankMats.cpvcPipe));
  g.add(pipeBetween([0.55, h + 1.45, 0], [0.85, h + 1.45, 0], 0.05, tankMats.cpvcPipe));

  return g;
}

// Builds a 200 LPD Evacuated-Tube Rooftop Solar Water Heater
function createSolarWaterHeater(x, y, z, mepMats, mats) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Insulated Horizontal White Hot-Water Cylinder Tank (5.2' long)
  const tankGeom = new THREE.CylinderGeometry(0.82, 0.82, 5.2, 20);
  tankGeom.rotateZ(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeom, mepMats.sintexWhite);
  tank.position.set(0, 3.85, -1.35);
  tank.castShadow = true;
  g.add(tank);

  // Angled Steel Stand Frame (facing South +Z for Indian latitude solar gain!)
  for (const sx of [-2.1, 2.1]) {
    g.add(pipeBetween([sx, 0, -1.6], [sx, 3.6, -1.4], 0.06, mats.matteBlackMetal));
    g.add(pipeBetween([sx, 3.4, -1.3], [sx, 0.45, 2.2], 0.06, mats.matteBlackMetal));
    g.add(pipeBetween([sx, 0, 2.2], [sx, 0.45, 2.2], 0.06, mats.matteBlackMetal));
  }
  g.add(boxMesh(4.6, 0.14, 0.22, mats.matteBlackMetal, 0, 0.45, 2.2, 1));

  // 14 Dark-Blue Borosilicate Evacuated Solar Collector Glass Tubes
  for (let i = 0; i < 14; i++) {
    const tx = -2.15 + i * 0.33;
    g.add(pipeBetween([tx, 3.35, -1.15], [tx, 0.5, 2.15], 0.095, mepMats.solarTube));
  }

  return g;
}

// Builds a Realistic 3-Blade Modern Architectural Ceiling Fan
export function createCeilingFan(mats, x, yCeiling, z, span = 2.15) {
  const g = new THREE.Group();
  g.position.set(x, yCeiling, z);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8), mats.champagneBronze);
  rod.position.y = -0.425;
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.22, 18), mats.matteBlackMetal);
  motor.position.y = -0.88;
  motor.castShadow = true;
  const bronzeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 18), mats.champagneBronze);
  bronzeRing.position.y = -0.88;
  g.add(rod, motor, bronzeRing);

  for (let b = 0; b < 3; b++) {
    const arm = new THREE.Group();
    arm.position.y = -0.88;
    arm.rotation.y = (b / 3) * Math.PI * 2;
    const blade = boxMesh(span, 0.035, 0.36, mats.goldenOak, span * 0.5 + 0.32, 0, 0, 2, true, false);
    blade.rotation.x = 0.09;
    arm.add(blade);
    g.add(arm);
  }
  return g;
}

// Builds a Wall-Mounted Split AC Indoor Unit + Exterior Setback Condenser Unit
export function createSplitACPair(mats, mepMats, indoorPos, indoorRotY, outdoorPos, outdoorRotY) {
  const g = new THREE.Group();

  const indoor = new THREE.Group();
  indoor.position.set(...indoorPos);
  indoor.rotation.y = indoorRotY;
  indoor.add(boxMesh(3.1, 0.92, 0.72, mats.ceramicWhite, 0, 0, 0, 1));
  indoor.add(boxMesh(2.9, 0.08, 0.06, mats.champagneBronze, 0, -0.34, 0.35, 1));
  indoor.add(boxMesh(0.22, 0.1, 0.04, mepMats.meterLed, 1.05, 0.1, 0.36, 1, false));
  g.add(indoor);

  if (outdoorPos) {
    const out = new THREE.Group();
    out.position.set(...outdoorPos);
    out.rotation.y = outdoorRotY;
    out.add(boxMesh(2.65, 1.85, 1.05, mepMats.sintexWhite, 0, 0, 0, 1));
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.06, 18), mats.matteBlackMetal);
    grille.rotation.x = Math.PI / 2;
    grille.position.set(-0.35, 0, 0.53);
    out.add(grille);
    out.add(boxMesh(0.12, 0.9, 1.15, mats.matteBlackMetal, -1.0, -0.95, -0.05, 1));
    out.add(boxMesh(0.12, 0.9, 1.15, mats.matteBlackMetal, 1.0, -0.95, -0.05, 1));
    g.add(out);
  }
  return g;
}

// Builds a Modular Indian Wall Switchboard & 6A/16A Power Plug Socket Plate
export function createSwitchboard(mats, x, y, z, rotY = 0, modules = 8) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const w = modules >= 8 ? 0.78 : 0.48;
  const h = 0.46;
  g.add(boxMesh(w, h, 0.06, mats.ceramicWhite, 0, 0, 0, 1, false));
  g.add(boxMesh(w - 0.1, h - 0.12, 0.075, mats.romanTravertine, 0, 0, 0.005, 1, false));
  g.add(boxMesh(0.08, 0.12, 0.085, mats.templeBorderRed, w * 0.26, 0, 0.01, 1, false));
  return g;
}

// Builds a 15-Litre Bathroom Storage Electric Water Geyser + Louvered Exhaust Fan
export function createBathroomMEP(mats, mepMats, geyserPos, exhaustPos, exhaustRotY = 0) {
  const g = new THREE.Group();
  if (geyserPos) {
    const gy = new THREE.Group();
    gy.position.set(...geyserPos);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.45, 16), mats.ceramicWhite);
    body.castShadow = true;
    gy.add(body);
    gy.add(boxMesh(0.28, 0.14, 0.06, mats.templeBorderRed, 0, -0.35, 0.55, 1, false));
    gy.add(pipeBetween([-0.2, -0.72, 0], [-0.2, -1.25, 0], 0.03, mepMats.cpvcPipe));
    gy.add(pipeBetween([0.2, -0.72, 0], [0.2, -1.25, 0], 0.03, mepMats.hotPipe));
    g.add(gy);
  }
  if (exhaustPos) {
    const ex = new THREE.Group();
    ex.position.set(...exhaustPos);
    ex.rotation.y = exhaustRotY;
    ex.add(boxMesh(0.95, 0.95, 0.14, mats.matteBlackMetal, 0, 0, 0, 1));
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 14), mepMats.pvcPipeGrey);
    fanHub.rotation.x = Math.PI / 2;
    ex.add(fanHub);
    g.add(ex);
  }
  return g;
}

export function buildCompleteMEPSystem(scene, home, mats) {
  const mepGroup = new THREE.Group();

  const mepMats = {
    sintexBlack: new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.38, metalness: 0.08 }),
    sintexWhite: new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.32, metalness: 0.05 }),
    cpvcPipe: new THREE.MeshStandardMaterial({ color: 0xe6dec8, roughness: 0.35, metalness: 0.05 }),
    hotPipe: new THREE.MeshStandardMaterial({ color: 0xd96b38, roughness: 0.38, metalness: 0.12 }),
    pvcPipeGrey: new THREE.MeshStandardMaterial({ color: 0x7d848a, roughness: 0.42, metalness: 0.08 }),
    rainPipe: new THREE.MeshStandardMaterial({ color: 0x5c6b73, roughness: 0.45, metalness: 0.1 }),
    elecCable: new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.5, metalness: 0.3 }),
    solarTube: new THREE.MeshPhysicalMaterial({ color: 0x152b4a, roughness: 0.1, metalness: 0.35, clearcoat: 1.0 }),
    pumpGreen: new THREE.MeshStandardMaterial({ color: 0x1f6e58, roughness: 0.35, metalness: 0.55 }),
    meterLed: new THREE.MeshStandardMaterial({ color: 0x44ff88, emissive: 0x22ee66, emissiveIntensity: 2.0 }),
  };

  // ============================================================================
  // 1. OVERHEAD SINTEX WATER TANKS (2 x 1000L) + MONKEY LADDER + SOLAR HEATER
  //    Mounted atop the Outside West/SW Stair Headroom Roof (Y = 31.8') above Open Terrace (Y = 23.5')!
  // ============================================================================
  const yMumty = LEVELS.mumtyRoofY + 0.52; // 32.32' (top of Mumty roof slab at X: -17.8..-11.2, Z: 1.2..12.8)
  const roofMEP = new THREE.Group();

  // Raised RCC Pedestal Beams on Mumty Roof so tank outlets clear the roof slab
  roofMEP.add(boxMesh(0.7, 0.55, 9.8, mats.concrete, -15.8, yMumty + 0.275, 7.0, 2));
  roofMEP.add(boxMesh(0.7, 0.55, 9.8, mats.concrete, -13.2, yMumty + 0.275, 7.0, 2));
  roofMEP.add(boxMesh(4.4, 0.22, 10.0, mats.concrete, -14.5, yMumty + 0.66, 7.0, 3));

  // Tank 1 (North-SW): 1,000L Black Sintex (Borewell / Domestic Flush & Washing)
  roofMEP.add(createSintexTank(-14.5, yMumty + 0.77, 4.5, true, mepMats));
  // Tank 2 (South-SW): 1,000L White Triple-Layer Sintex (Municipal Drinking & Kitchen)
  roofMEP.add(createSintexTank(-14.5, yMumty + 0.77, 9.5, false, mepMats));

  // Interconnecting Header Manifold, Brass Ball Valves & Overflow Pipe above Mumty
  roofMEP.add(pipeBetween([-12.5, yMumty + 0.48, 4.5], [-12.5, yMumty + 0.48, 9.5], 0.08, mepMats.cpvcPipe));
  roofMEP.add(pipeBetween([-14.5, yMumty + 1.05, 4.5], [-12.5, yMumty + 0.48, 4.5], 0.075, mepMats.cpvcPipe));
  roofMEP.add(pipeBetween([-14.5, yMumty + 1.05, 9.5], [-12.5, yMumty + 0.48, 9.5], 0.075, mepMats.cpvcPipe));
  for (const vz of [5.4, 8.6]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 14), mats.templeBorderRed);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(-12.38, yMumty + 0.48, vz);
    roofMEP.add(wheel);
  }

  // Steel Monkey Access Ladder bolted to East face of Mumty Wall (from Open Terrace Y=23.5 up to Mumty Roof Y=34.2!)
  const ladderX = -11.18, ladderZ1 = 9.6, ladderZ2 = 10.85;
  roofMEP.add(pipeBetween([ladderX, LEVELS.terraceY, ladderZ1], [ladderX, yMumty + 2.0, ladderZ1], 0.055, mats.matteBlackMetal));
  roofMEP.add(pipeBetween([ladderX, LEVELS.terraceY, ladderZ2], [ladderX, yMumty + 2.0, ladderZ2], 0.055, mats.matteBlackMetal));
  for (let ly = LEVELS.terraceY + 1.0; ly <= yMumty + 1.2; ly += 1.0) {
    roofMEP.add(pipeBetween([ladderX, ly, ladderZ1], [ladderX, ly, ladderZ2], 0.04, mats.matteBlackMetal));
  }

  // 200 LPD Solar Water Heater mounted on Plain Open Terrace South Zone (facing South sun!)
  roofMEP.add(createSolarWaterHeater(-4.2, LEVELS.terraceY, 8.8, mepMats, mats));
  // Cold feed from Sintex -> Solar Heater & Insulated Hot Return -> West Bathroom Stack
  roofMEP.add(pipeBetween([-12.5, yMumty + 0.48, 7.0], [-6.8, LEVELS.terraceY + 3.85, 7.45], 0.065, mepMats.cpvcPipe));
  roofMEP.add(pipeBetween([-6.8, LEVELS.terraceY + 3.85, 7.45], [-17.62, LEVELS.terraceY + 0.45, 0.8], 0.065, mepMats.hotPipe));

  home.floors[2].add(roofMEP);

  // ============================================================================
  // 2. NE UNDERGROUND SUMP (6,000L), 1.5HP PUMP, RISING MAIN & PLUMBING STACKS
  // ============================================================================
  // NE Ishanya Underground Sump Slab & Cast-Iron Manhole Cover (X = 15.8, Z = -13.6, Y = 0.52)
  mepGroup.add(boxMesh(4.4, 0.16, 2.1, mats.concrete, 15.8, 0.54, -13.55, 2));
  const sumpCoverTex = createBadgeTexture("6000L SUMP", ["ISHANYA NE WATER", "MUNICIPAL + BORE"], "#202830", "#63c5da");
  const sumpCover = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 1.45),
    new THREE.MeshStandardMaterial({ map: sumpCoverTex, roughness: 0.5, metalness: 0.4 })
  );
  sumpCover.rotation.x = -Math.PI / 2;
  sumpCover.position.set(15.8, 0.63, -13.55);
  mepGroup.add(sumpCover);

  // 1.5 HP Centrifugal Motor Pump in ventilated NE Setback Enclosure (X = 18.35, Z = -11.4)
  mepGroup.add(boxMesh(2.0, 1.85, 1.8, mats.charcoalPlaster, 18.35, 1.4, -11.4, 2));
  const motorCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.15, 16), mepMats.pumpGreen);
  motorCyl.rotation.x = Math.PI / 2;
  motorCyl.position.set(18.35, 1.15, -11.4);
  mepGroup.add(motorCyl);
  // Suction pipe from NE Sump -> Motor Pump -> CPVC Rising Main along Setback Perimeter up to Sintex Top Inlet!
  mepGroup.add(pipeBetween([16.8, 0.6, -13.2], [18.35, 1.15, -12.0], 0.065, mepMats.cpvcPipe));
  mepGroup.add(pipeBetween([18.35, 1.15, -11.0], [18.35, 1.15, 12.65], 0.065, mepMats.cpvcPipe));
  mepGroup.add(pipeBetween([18.35, 1.15, 12.65], [-16.6, 1.15, 12.65], 0.065, mepMats.cpvcPipe));
  mepGroup.add(pipeBetween([-16.6, 1.15, 12.65], [-16.6, yMumty + 4.8, 12.65], 0.065, mepMats.cpvcPipe));
  mepGroup.add(pipeBetween([-16.6, yMumty + 4.8, 12.65], [-14.5, yMumty + 4.8, 9.5], 0.065, mepMats.cpvcPipe));

  // VERTICAL PLUMBING & DRAINAGE SHAFT #1: WEST 1ST-FLOOR 2BHK BATHROOM STACK (X = -17.62 in West Setback!)
  const stackX = -17.62;
  // 1) 110mm Grey UPVC Soil Pipe (with vent cowl above Terrace parapet at Y = 27.6')
  mepGroup.add(pipeBetween([stackX, 0.5, -1.2], [stackX, LEVELS.terraceY + 4.1, -1.2], 0.18, mepMats.pvcPipeGrey));
  const ventCowl = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.36, 12), mepMats.pvcPipeGrey);
  ventCowl.position.set(stackX, LEVELS.terraceY + 4.25, -1.2);
  mepGroup.add(ventCowl);
  // 2) 75mm Grey UPVC Waste Pipe (Washbasins & Showers)
  mepGroup.add(pipeBetween([stackX, 0.5, -2.0], [stackX, LEVELS.terraceY + 3.0, -2.0], 0.13, mepMats.pvcPipeGrey));
  // 3) 32mm CPVC Cold Water Supply Downcomer from Sintex Header
  mepGroup.add(pipeBetween([-14.5, yMumty + 0.85, 3.2], [stackX, LEVELS.terraceY + 1.4, 1.2], 0.075, mepMats.cpvcPipe));
  mepGroup.add(pipeBetween([stackX, LEVELS.terraceY + 1.4, 1.2], [stackX, LEVELS.terraceY + 1.4, -2.7], 0.075, mepMats.cpvcPipe));
  mepGroup.add(pipeBetween([stackX, LEVELS.firstY + 1.2, -2.7], [stackX, LEVELS.terraceY + 1.4, -2.7], 0.075, mepMats.cpvcPipe));
  // 4) 25mm Solar Hot Water Downcomer
  mepGroup.add(pipeBetween([stackX, LEVELS.terraceY + 0.45, 0.8], [stackX, LEVELS.terraceY + 0.45, -3.2], 0.06, mepMats.hotPipe));
  mepGroup.add(pipeBetween([stackX, LEVELS.firstY + 2.0, -3.2], [stackX, LEVELS.terraceY + 0.45, -3.2], 0.06, mepMats.hotPipe));

  // 1st-Floor Branch Tees & Pipe Clamp on West Stack
  const fy1 = LEVELS.firstY + 1.4;
  mepGroup.add(pipeBetween([stackX, fy1, -1.2], [-17.1, fy1, -1.2], 0.16, mepMats.pvcPipeGrey));
  mepGroup.add(pipeBetween([stackX, fy1 + 1.2, -2.7], [-17.1, fy1 + 1.2, -2.7], 0.06, mepMats.cpvcPipe));
  mepGroup.add(boxMesh(0.22, 0.12, 2.5, mats.matteBlackMetal, stackX + 0.08, fy1 + 2.5, -2.1, 1));

  // VERTICAL PLUMBING & DRAINAGE SHAFT #2: EAST/SE STACK FOR 1F 2BHK KITCHEN & GF WASHROOM (X = +17.62!)
  const seStackX = 17.62;
  // Cold Drinking Water Line from White Municipal Sintex Tank -> East Setback -> 1F SE Kitchen & GF ESE Washroom
  mepGroup.add(pipeBetween([-12.5, yMumty + 0.48, 9.5], [-11.3, LEVELS.terraceY + 0.35, 11.9], 0.07, mepMats.cpvcPipe));
  mepGroup.add(pipeBetween([-11.3, LEVELS.terraceY + 0.35, 11.9], [seStackX, LEVELS.terraceY + 0.35, 11.9], 0.07, mepMats.cpvcPipe));
  mepGroup.add(pipeBetween([seStackX, LEVELS.terraceY + 0.35, 11.9], [seStackX, LEVELS.terraceY + 0.35, 4.2], 0.07, mepMats.cpvcPipe));
  mepGroup.add(pipeBetween([seStackX, 1.5, 4.2], [seStackX, LEVELS.terraceY + 0.35, 4.2], 0.07, mepMats.cpvcPipe));
  // 110mm Soil & 75mm Kitchen Waste Stack in East Setback (serves GF Washroom Z=-0.3..5.6, 1F Opt B Att Bath, & 1F SE Kitchen)
  mepGroup.add(pipeBetween([seStackX, 0.5, 2.6], [seStackX, LEVELS.terraceY + 4.0, 2.6], 0.17, mepMats.pvcPipeGrey));
  mepGroup.add(pipeBetween([seStackX, 0.5, 7.6], [seStackX, LEVELS.firstY + 3.2, 7.6], 0.13, mepMats.pvcPipeGrey));

  // RAINWATER HARVESTING DOWNPIPES (100mm) + NORTH RECHARGE FILTER PIT
  mepGroup.add(pipeBetween([16.8, 0.5, -12.4], [16.8, LEVELS.terraceY + 0.4, -12.4], 0.15, mepMats.rainPipe));
  mepGroup.add(boxMesh(2.2, 0.18, 1.5, mats.concrete, 5.2, 0.54, -13.6, 2)); // Rainwater Recharge Filter Pit

  // GROUND SETBACK SEWER INSPECTION CHAMBERS (IC) -> MUNICIPAL SEWER MANHOLE ON WEST ROAD!
  for (const [icx, icz] of [
    [-18.5, -1.5],
    [-18.5, 11.8],
    [18.5, 2.6],
  ]) {
    mepGroup.add(boxMesh(1.4, 0.18, 1.4, mats.concrete, icx, 0.55, icz, 1));
    mepGroup.add(boxMesh(1.1, 0.2, 1.1, mats.matteBlackMetal, icx, 0.57, icz, 1));
  }
  const manhole = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 20), mats.matteBlackMetal);
  manhole.position.set(-24.5, 0.11, -1.5);
  mepGroup.add(manhole);
  mepGroup.add(pipeBetween([-18.5, 0.42, -1.5], [-24.5, 0.12, -1.5], 0.18, mepMats.pvcPipeGrey));

  // ============================================================================
  // 3. ELECTRICAL SERVICE POLE, ARMORED CABLE, DUAL G+1 EB METER, MCB DB, UPS & EARTHING
  // ============================================================================
  // Street RCC Utility Electric Pole at NW Street Corner (X = -21.8, Z = -16.8, 25.5 ft tall)
  const poleX = -21.8, poleZ = -16.8;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 25.5, 12), mats.concrete);
  pole.position.set(poleX, 12.75, poleZ);
  pole.castShadow = true;
  mepGroup.add(pole);
  mepGroup.add(boxMesh(0.2, 0.22, 4.6, mats.matteBlackMetal, poleX, 24.1, poleZ, 1));
  for (const iz of [-1.8, -0.6, 0.6, 1.8]) {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.35, 10), mats.flutedWalnut);
    ins.position.set(poleX, 24.42, poleZ + iz);
    mepGroup.add(ins);
    mepGroup.add(pipeBetween([poleX, 24.58, -72], [poleX, 24.58, 72], 0.022, mats.chrome));
  }
  // Street LED Arm Lamp on Utility Pole
  mepGroup.add(pipeBetween([poleX, 21.0, poleZ], [poleX + 2.6, 21.8, poleZ - 1.2], 0.06, mats.matteBlackMetal));
  mepGroup.add(boxMesh(1.1, 0.16, 0.5, mats.warmGlow, poleX + 2.8, 21.8, poleZ - 1.2, 1, false));

  // Armored Black 3-Phase Service Drop Cable from Street Pole -> Weatherhead Mast at Outside West Staircase Portal!
  mepGroup.add(pipeBetween([poleX, 23.9, poleZ + 0.6], [-17.3, 15.8, 1.6], 0.045, mepMats.elecCable));
  mepGroup.add(pipeBetween([-17.3, 16.0, 1.6], [-17.3, 11.4, 1.6], 0.055, mepMats.elecCable));
  mepGroup.add(pipeBetween([-17.3, 11.4, 1.6], [-11.9, 11.4, 1.6], 0.05, mepMats.elecCable));

  // MAIN DUAL EB SMART METER BOARD (GF HALL + 1F 2BHK), MCB DB & HOME UPS INVERTER
  // Mounted safely under the dry, sheltered Outside West Staircase Landing Wall (X = -11.83 facing West -X, Z = 2.3..4.1)!
  const mbX = -11.83;
  const mbY = LEVELS.groundY + 4.0;
  mepGroup.add(pipeBetween([-11.9, 11.4, 1.6], [mbX - 0.05, mbY + 1.0, 2.3], 0.045, mepMats.elecCable));

  // 1) Dual Digital Energy Meter Enclosure (GF Hall + 1F 2BHK Independent Meters!)
  const meterTex = createBadgeTexture("DUAL 3-PH METER", ["GF HALL: 0614 kWh", "1F 2BHK: 0868 kWh", "240/415V  ON"], "#101820", "#44ff88");
  mepGroup.add(boxMesh(0.32, 1.45, 1.15, mats.charcoalPlaster, mbX - 0.08, mbY, 2.3, 1));
  const meterFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 1.25),
    new THREE.MeshStandardMaterial({ map: meterTex, roughness: 0.25 })
  );
  meterFace.rotation.y = -Math.PI / 2;
  meterFace.position.set(mbX - 0.25, mbY, 2.3);
  mepGroup.add(meterFace);

  // 2) Main 3-Phase MCB Distribution Board (DB) + RCCB Isolator beside Meter
  const dbTex = createBadgeTexture("MAIN MCB DB", ["RCCB 63A 30mA", "GF HALL | 1F 2BHK", "AC / GEYSER / PUMP"], "#1c2026", "#f3c567");
  mepGroup.add(boxMesh(0.3, 1.4, 1.35, mats.ceramicWhite, mbX - 0.07, mbY, 3.7, 1));
  const dbFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 1.2),
    new THREE.MeshStandardMaterial({ map: dbTex, roughness: 0.3 })
  );
  dbFace.rotation.y = -Math.PI / 2;
  dbFace.position.set(mbX - 0.23, mbY, 3.7);
  mepGroup.add(dbFace);

  // 3) Home UPS / Tubular Battery Backup Inverter Cabinet tucked neatly under Stair Landing
  mepGroup.add(boxMesh(1.15, 1.85, 1.5, mats.charcoalPlaster, mbX - 0.48, LEVELS.groundY + 1.0, 3.6, 1));
  mepGroup.add(boxMesh(0.06, 0.14, 0.4, mepMats.meterLed, mbX - 1.07, LEVELS.groundY + 1.55, 3.6, 1, false));

  // 4) Vertical Riser Conduit taking 3-Phase Circuits up to 1st-Floor 2BHK Sub-DB & Terrace Pump Float Switch
  mepGroup.add(pipeBetween([mbX - 0.05, LEVELS.groundY, 1.85], [mbX - 0.05, LEVELS.terraceY + 3.0, 1.85], 0.04, mepMats.elecCable));

  // 5) Dedicated Copper Earthing Pit in West Setback (X = -18.6, Z = -7.5)
  const earthTex = createBadgeTexture("EARTH PIT #1", ["COPPER PLATE", "< 1.0 OHM SAFE"], "#132a1c", "#4be38a");
  mepGroup.add(boxMesh(1.3, 0.18, 1.3, mats.concrete, -18.6, 0.55, -7.5, 1));
  const earthTop = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.4 })
  );
  earthTop.rotation.x = -Math.PI / 2;
  earthTop.position.set(-18.6, 0.65, -7.5);
  mepGroup.add(earthTop);

  scene.add(mepGroup);

  // ============================================================================
  // 4. INTERIOR ELECTRICALS & HVAC (GF 743 sq.ft. Big Hall + All 3 Zero-Overlap 1st-Floor 2BHK Options!)
  // ============================================================================
  const y0 = LEVELS.groundY;
  const gfCeil = LEVELS.firstY - 0.62;
  // 4 Symmetrical Ceiling Fans across the 743 sq.ft. Ground Floor Single Big Open Hall
  home.floors[0].add(createCeilingFan(mats, -9.2, gfCeil, -5.5, 2.3));
  home.floors[0].add(createCeilingFan(mats, 3.8, gfCeil, -5.5, 2.3));
  home.floors[0].add(createCeilingFan(mats, -4.2, gfCeil, 6.2, 2.3));
  home.floors[0].add(createCeilingFan(mats, 4.8, gfCeil, 6.2, 2.3));

  // 2 Heavy-Duty Split ACs cooling the Ground Big Open Hall
  home.floors[0].add(
    createSplitACPair(mats, mepMats, [16.82, y0 + 8.5, -6.0], -Math.PI / 2, [17.82, y0 + 7.6, -6.0], Math.PI / 2)
  );
  home.floors[0].add(
    createSplitACPair(mats, mepMats, [-3.0, y0 + 8.5, 11.82], Math.PI, [-3.0, y0 + 7.6, 12.82], 0)
  );
  // Ground ESE Washroom (X: 11.5..17.5, Z: 1.5..6.7) Geyser + Exhaust Fan + Hall Switchboards
  home.floors[0].add(createBathroomMEP(mats, mepMats, [16.4, y0 + 7.4, 2.2], [17.15, y0 + 8.2, 3.9], -Math.PI / 2));
  home.floors[0].add(createSwitchboard(mats, 7.8, y0 + 4.2, -11.85, 0, 12));
  home.floors[0].add(createSwitchboard(mats, 11.24, y0 + 4.2, 5.2, -Math.PI / 2, 8));

  // 1st Floor Complete 2BHK: Variant-aligned ceiling fans, split ACs, geysers & switchboards for Options 1, 2 & 3!
  const y1 = LEVELS.firstY;
  const f1Ceil = LEVELS.terraceY - 0.62;
  if (home.floor1Variants) {
    const { A, B, C } = home.floor1Variants;

    // 2BHK Option 1 (A): Neat Foyer + NW Corner Living + Dining + SW Master Bed 1 + NE Bed 2 + SE Kitchen
    A.add(createCeilingFan(mats, -8.2, f1Ceil, -6.2, 2.2)); // Corner Living
    A.add(createCeilingFan(mats, 2.2, f1Ceil, -2.6, 2.0));  // Dining
    A.add(createCeilingFan(mats, -5.2, f1Ceil, 7.0, 2.1));  // SW Master Bed 1
    A.add(createCeilingFan(mats, 12.2, f1Ceil, -7.2, 2.1)); // NE Bedroom 2
    A.add(createSplitACPair(mats, mepMats, [-4.8, y1 + 8.5, 11.82], Math.PI, [-4.8, y1 + 7.7, 12.82], 0));
    A.add(createSplitACPair(mats, mepMats, [16.82, y1 + 8.5, -8.5], -Math.PI / 2, [17.82, y1 + 7.7, -8.5], Math.PI / 2));
    A.add(createBathroomMEP(mats, mepMats, [5.8, y1 + 7.4, 7.3], [3.5, y1 + 8.3, 12.1], Math.PI));
    A.add(createSwitchboard(mats, -11.75, y1 + 4.2, 1.18, Math.PI, 12));
    A.add(createSwitchboard(mats, 16.82, y1 + 4.1, 3.8, -Math.PI / 2, 8));

    // 2BHK Option 2 (B): 25'-0" Central Great Hall + NW Bed 1 + NE Master Bed 2 + SE Kitchen
    B.add(createCeilingFan(mats, 0.5, f1Ceil, -4.5, 2.2));   // Central Living
    B.add(createCeilingFan(mats, 0.5, f1Ceil, 7.8, 2.05));   // Central Dining
    B.add(createCeilingFan(mats, -11.8, f1Ceil, -6.2, 2.1)); // NW Bedroom 1
    B.add(createCeilingFan(mats, 12.2, f1Ceil, -6.8, 2.1));  // NE Master Bedroom 2
    B.add(createSplitACPair(mats, mepMats, [-16.82, y1 + 8.5, -7.5], Math.PI / 2, [-17.82, y1 + 7.7, -7.5], -Math.PI / 2));
    B.add(createSplitACPair(mats, mepMats, [16.82, y1 + 8.5, -8.5], -Math.PI / 2, [17.82, y1 + 7.7, -8.5], Math.PI / 2));
    B.add(createBathroomMEP(mats, mepMats, [16.3, y1 + 7.4, -0.8], [17.15, y1 + 8.3, 0.8], -Math.PI / 2));
    B.add(createSwitchboard(mats, -5.24, y1 + 4.2, 1.2, Math.PI / 2, 12));
    B.add(createSwitchboard(mats, 16.82, y1 + 4.1, 4.2, -Math.PI / 2, 8));

    // 2BHK Option 3 (C): Open Social Living/Island Kitchen + South Master Bed 1 + NW Suite Bed 2
    C.add(createCeilingFan(mats, 1.5, f1Ceil, -5.8, 2.2));   // Open Social Living
    C.add(createCeilingFan(mats, 11.2, f1Ceil, -3.4, 2.05)); // Open Dining
    C.add(createCeilingFan(mats, 1.5, f1Ceil, 7.0, 2.1));    // South Master Bed 1
    C.add(createCeilingFan(mats, -11.8, f1Ceil, -7.6, 2.1)); // NW Bedroom 2
    C.add(createSplitACPair(mats, mepMats, [0.5, y1 + 8.5, 11.82], Math.PI, [0.5, y1 + 7.7, 12.82], 0));
    C.add(createSplitACPair(mats, mepMats, [-16.82, y1 + 8.5, -7.5], Math.PI / 2, [-17.82, y1 + 7.7, -7.5], -Math.PI / 2));
    C.add(createBathroomMEP(mats, mepMats, [-16.3, y1 + 7.4, -2.2], [-17.15, y1 + 8.3, -1.2], Math.PI / 2));
    C.add(createSwitchboard(mats, -5.24, y1 + 4.2, 1.2, Math.PI / 2, 12));
    C.add(createSwitchboard(mats, 16.82, y1 + 4.1, 3.8, -Math.PI / 2, 8));
  }

  let highlightActive = false;
  function setMEPHighlight(enabled) {
    highlightActive = enabled;
    mepMats.cpvcPipe.emissive.setHex(enabled ? 0x0088ff : 0x000000);
    mepMats.cpvcPipe.emissiveIntensity = enabled ? 1.4 : 0;
    mepMats.hotPipe.emissive.setHex(enabled ? 0xff4400 : 0x000000);
    mepMats.hotPipe.emissiveIntensity = enabled ? 1.5 : 0;
    mepMats.pvcPipeGrey.emissive.setHex(enabled ? 0x22ccaa : 0x000000);
    mepMats.pvcPipeGrey.emissiveIntensity = enabled ? 1.1 : 0;
    mepMats.rainPipe.emissive.setHex(enabled ? 0x33bbff : 0x000000);
    mepMats.rainPipe.emissiveIntensity = enabled ? 1.2 : 0;
    mepMats.elecCable.emissive.setHex(enabled ? 0xffbb00 : 0x000000);
    mepMats.elecCable.emissiveIntensity = enabled ? 1.5 : 0;
  }

  return { mepGroup, setMEPHighlight, isHighlighted: () => highlightActive };
}
