import * as THREE from "three";
import { LEVELS } from "./planData.js";
import { boxMesh } from "./furniture.js";

// Modern 3-Blade Architectural Ceiling Fan
export function createCeilingFan(mats, x, yCeiling, z, span = 2.1) {
  const g = new THREE.Group();
  g.position.set(x, yCeiling, z);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.82, 8), mats.champagneBronze);
  rod.position.y = -0.41;
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.36, 0.2, 18), mats.matteBlackMetal);
  motor.position.y = -0.85;
  motor.castShadow = true;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 18), mats.champagneBronze);
  ring.position.y = -0.85;
  g.add(rod, motor, ring);

  for (let b = 0; b < 3; b++) {
    const arm = new THREE.Group();
    arm.position.y = -0.85;
    arm.rotation.y = (b / 3) * Math.PI * 2;
    const blade = boxMesh(span, 0.035, 0.34, mats.goldenOak, span * 0.5 + 0.3, 0, 0, 2, true, false);
    blade.rotation.x = 0.08;
    arm.add(blade);
    g.add(arm);
  }
  return g;
}

// Sleek Wall-Mounted Split AC Indoor Unit
function createIndoorAC(mats, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.add(boxMesh(2.95, 0.86, 0.68, mats.ceramicWhite, 0, 0, 0, 1));
  g.add(boxMesh(2.75, 0.06, 0.05, mats.champagneBronze, 0, -0.32, 0.34, 1));
  return g;
}

// Discreet Rooftop Solar Water Heater & Overhead Water Tank positioned cleanly at North-West rear of Roof Terrace
function buildDiscreetRoofUtilities(roofGroup, mats) {
  const y2 = LEVELS.terraceY + 0.06;
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xeae6de, roughness: 0.35, metalness: 0.05 });
  const solarMat = new THREE.MeshPhysicalMaterial({ color: 0x162c4a, roughness: 0.12, metalness: 0.35, clearcoat: 1.0 });

  // Low concrete pedestal at rear NW above toilet plumbing core (X = -2.2, Z = -13.5)
  roofGroup.add(boxMesh(4.2, 0.45, 4.2, mats.concrete, -2.2, y2 + 0.225, -13.5, 2));
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 3.6, 24), tankMat);
  drum.position.set(-2.2, y2 + 2.25, -13.5);
  drum.castShadow = true;
  drum.receiveShadow = true;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.7, 0.18, 18), mats.matteBlackMetal);
  lid.position.set(-2.2, y2 + 4.12, -13.5);
  roofGroup.add(drum, lid);

  // Sleek South-Facing Solar Collector Panel beside tank (X = +4.2, Z = -13.2)
  const panel = boxMesh(4.8, 0.12, 3.4, solarMat, 4.2, y2 + 1.45, -13.2, 1);
  panel.rotation.x = 0.38;
  roofGroup.add(panel);
  roofGroup.add(boxMesh(4.6, 1.9, 0.14, mats.matteBlackMetal, 4.2, y2 + 0.95, -14.6, 1));
}

export function buildCompleteMEPSystem(_scene, home, mats) {
  const gfCeil = LEVELS.firstY - 0.56;
  const f1Ceil = LEVELS.terraceY - 0.58;
  const y0 = LEVELS.groundY;
  const y1 = LEVELS.firstY;

  // Ground Floor Large Open Hall (24' x 25'): 4 Symmetrical Ceiling Fans + 2 Split ACs
  home.floors[0].add(createCeilingFan(mats, -5.5, gfCeil, -1.5, 2.2));
  home.floors[0].add(createCeilingFan(mats, 5.5, gfCeil, -1.5, 2.2));
  home.floors[0].add(createCeilingFan(mats, -5.5, gfCeil, 9.5, 2.2));
  home.floors[0].add(createCeilingFan(mats, 5.5, gfCeil, 9.5, 2.2));
  home.floors[0].add(createIndoorAC(mats, -11.54, y0 + 8.6, 4.5, Math.PI * 0.5));
  home.floors[0].add(createIndoorAC(mats, 6.2, y0 + 8.6, -16.54, 0));

  // First Floor Rooms: Ceiling Fans & Split ACs centered cleanly in every room
  home.floors[1].add(createCeilingFan(mats, 5.8, f1Ceil, 10.9, 2.15));   // Living Room
  home.floors[1].add(createCeilingFan(mats, 3.1, f1Ceil, -2.4, 2.0));    // Dining Area
  home.floors[1].add(createCeilingFan(mats, -6.4, f1Ceil, -5.2, 2.1));   // Master Bedroom
  home.floors[1].add(createCeilingFan(mats, -6.4, f1Ceil, -13.6, 1.85)); // Working Space / Study
  home.floors[1].add(createCeilingFan(mats, -6.8, f1Ceil, 11.8, 2.05));  // Bedroom 2

  home.floors[1].add(createIndoorAC(mats, -11.54, y1 + 8.6, -5.2, Math.PI * 0.5)); // Master AC
  home.floors[1].add(createIndoorAC(mats, -11.54, y1 + 8.6, 12.1, Math.PI * 0.5)); // Bedroom 2 AC
  home.floors[1].add(createIndoorAC(mats, 11.54, y1 + 8.6, 10.9, -Math.PI * 0.5)); // Living AC

  // Discreet Rear Roof Terrace Tank & Solar Panel
  buildDiscreetRoofUtilities(home.floors[2], mats);

  return {
    setMEPHighlight: () => {},
    isHighlighted: () => false,
  };
}
