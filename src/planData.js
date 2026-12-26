// Exact Architectural Master Plan Specification
// Site Area: 30'-0" x 40'-0" (1,200 sq.ft.) | Building Footprint: 25'-0" x 35'-0" (875 sq.ft.)
// 2'-6" Setback All Around | South-Facing Site (30'-0" Wide Road at South)
// Coordinate System:
//   +X = East (Right), -X = West (Left)
//   -Z = North (Top),  +Z = South (Bottom — 30'-0" Wide Front Road)

export const PLOT = {
  widthEW: 30.0,     // X: -15.0 to +15.0 (30'-0" Site Width)
  depthNS: 40.0,     // Z: -20.0 to +20.0 (40'-0" Site Depth; front apron extends to +21.5 for 4' balcony overhang)
  setback: 2.5,      // 2'-6" Setback all around
  coreWidth: 25.0,   // X: -12.5 to +12.5 (25'-0" Building Width)
  coreDepth: 35.0,   // Z: -17.5 to +17.5 (35'-0" Building Depth)
  roadWidth: 30.0,   // 30'-0" Wide Road at South (+Z)
};

export const LEVELS = {
  roadY: 0.0,
  yardY: 0.45,
  groundY: 1.5,      // Ground Floor Plinth (+1'-6")
  firstY: 12.5,      // First Floor Finished Level (+12'-6", 10'-6" clear GF ceiling)
  terraceY: 23.5,    // Roof Terrace Slab Level (+23'-6", 10'-6" clear 1F ceiling)
};

export const FLOOR_BLUEPRINTS = [
  {
    id: 0,
    shortLabel: "Ground Floor",
    name: "Ground Floor Plan",
    subtitle: "Large Open Hall (24' × 25') · Store Room · Toilet · Staircase",
    builtUp: "875 sq.ft. Footprint (25'-0\" × 35'-0\")",
    // Architectural CAD Door Leaves & Swing Arcs: { hx, hz, lx, lz, closedAng, label, isMain }
    doors: [
      // South Main Double Entrance Door (X: -2.2 .. +2.2 at Z = +17.0, two 2.1' leaves swinging North into Hall)
      { hx: -2.2, hz: 17.0, lx: -2.2, lz: 14.9, closedAng: 0, label: "MAIN ENTRY", lxText: 0.0, lzText: 18.4, isMain: true },
      { hx: 2.2, hz: 17.0, lx: 2.2, lz: 14.9, closedAng: Math.PI, isMain: true },
      // North Rear Exit Door (X: +3.6 .. +6.4 at Z = -17.0, swinging South into Hall)
      { hx: 3.6, hz: -17.0, lx: 3.6, lz: -14.3, closedAng: 0 },
      // Store Room Door (on X = -4.3, Z: -10.1 .. -7.7, hinged at Z = -7.7 swinging West into Store Room)
      { hx: -4.5, hz: -7.7, lx: -6.9, lz: -7.7, closedAng: -Math.PI * 0.5 },
      // Toilet / Washroom Door (on Z = -10.0, X: -3.8 .. -1.5, hinged at X = -3.8 swinging North into Toilet)
      { hx: -3.8, hz: -10.0, lx: -3.8, lz: -12.3, closedAng: 0 },
    ],
    windows: [
      // South Front Windows flanking Main Double Door
      { x1: -9.8, z1: 17.25, x2: -5.2, z2: 17.25 },
      { x1: 5.2, z1: 17.25, x2: 9.8, z2: 17.25 },
      // East Wall — 3 Windows
      { x1: 12.25, z1: -14.2, x2: 12.25, z2: -9.8 },
      { x1: 12.25, z1: -4.2, x2: 12.25, z2: 1.2 },
      { x1: 12.25, z1: 5.8, x2: 12.25, z2: 11.2 },
      // West Wall — 1 Window
      { x1: -12.25, z1: -6.2, x2: -12.25, z2: -1.2 },
      // North Wall — Toilet Ventilator
      { x1: -2.9, z1: -17.25, x2: -0.9, z2: -17.25 },
    ],
    rooms: [
      {
        id: "gf_hall",
        name: "Large Open Hall",
        dims: "24'-0\" × 25'-0\"",
        area: "698 sq.ft.",
        x1: -12.0, z1: -17.0, x2: 12.0, z2: 17.0,
        labelPos: [0.5, 4.0],
        rects: [
          [0.6, -17.0, 12.0, -7.5],
          [-4.1, -10.0, 0.6, -7.5],
          [-12.0, -7.5, 12.0, 17.0],
        ],
        color: "#f3f1ec",
      },
      {
        id: "gf_store",
        name: "Store Room",
        dims: "7'-6\" × 8'-0\"",
        area: "60 sq.ft.",
        x1: -12.0, z1: -17.0, x2: -4.3, z2: -7.5,
        labelPos: [-8.15, -12.3],
        color: "#eae6df",
      },
      {
        id: "gf_toilet",
        name: "Toilet / Washroom",
        shortBpName: "TOILET",
        dims: "4'-6\" × 7'-0\"",
        area: "32 sq.ft.",
        x1: -4.1, z1: -17.0, x2: 0.4, z2: -10.0,
        labelPos: [-1.85, -13.6],
        color: "#e3ece9",
      },
      {
        id: "gf_stairs",
        name: "External Staircase",
        dims: "Up to 1st Floor",
        area: "Exterior",
        x1: -15.0, z1: 5.2, x2: -8.2, z2: 20.0,
        labelPos: [-13.75, 12.5],
        rects: [
          [-15.0, 5.2, -12.5, 20.0],
          [-12.5, 17.5, -8.2, 20.0],
        ],
        color: "#e4e7eb",
        isExterior: true,
      },
    ],
  },
  {
    id: 1,
    shortLabel: "First Floor",
    name: "First Floor Plan",
    subtitle: "2BHK + Study · Pooja · Dining · Living · Front Balcony",
    builtUp: "875 sq.ft. + 36 sq.ft. Front Balcony",
    doors: [
      // First Floor Main Entrance Door off First Floor Landing into Living Room
      { hx: -1.1, hz: 17.0, lx: -1.1, lz: 14.1, closedAng: 0, label: "MAIN ENTRY", lxText: 0.5, lzText: 18.4, isMain: true },
      // Master Bedroom Entry Door (Z = +1.25, X: -4.0 .. -1.3, hinged at -1.3 swinging North)
      { hx: -1.3, hz: 1.25, lx: -1.3, lz: -1.45, closedAng: Math.PI },
      // Attached Toilet Door (X = -0.8, Z: -12.5 .. -10.2, hinged at -10.2 swinging East)
      { hx: -0.6, hz: -10.2, lx: 1.7, lz: -10.2, closedAng: -Math.PI * 0.5 },
      // Common Toilet Door (X = -5.0, Z: +3.6 .. +5.9, hinged at +5.9 swinging West)
      { hx: -5.0, hz: 5.9, lx: -7.3, lz: 5.9, closedAng: -Math.PI * 0.5 },
      // Bedroom 2 Door (Z = +6.55, X: -4.6 .. -1.9, hinged at -1.9 swinging South)
      { hx: -1.9, hz: 6.55, lx: -1.9, lz: 9.25, closedAng: Math.PI },
    ],
    windows: [
      // North Wall — Master Study, Attached Toilet, Kitchen
      { x1: -8.5, z1: -17.25, x2: -4.2, z2: -17.25 },
      { x1: 0.6, z1: -17.25, x2: 2.7, z2: -17.25 },
      { x1: 6.5, z1: -17.25, x2: 9.8, z2: -17.25 },
      // East Wall — Living/Dining Window
      { x1: 12.25, z1: -1.4, x2: 12.25, z2: 3.4 },
      // West Wall — Common Toilet Ventilator
      { x1: -12.25, z1: 2.8, x2: -12.25, z2: 4.9 },
      // South Wall — Bedroom 2 Window & Living Balcony Glass Opening
      { x1: -8.6, z1: 17.25, x2: -4.2, z2: 17.25 },
      { x1: 4.6, z1: 17.25, x2: 9.8, z2: 17.25 },
    ],
    rooms: [
      {
        id: "f1_living",
        name: "Living Room",
        dims: "13'-0\" × 13'-6\"",
        area: "182 sq.ft.",
        x1: -1.4, z1: 2.2, x2: 12.0, z2: 17.0,
        labelPos: [4.2, 10.2],
        color: "#f4f1ea",
      },
      {
        id: "f1_dining",
        name: "Dining Area",
        dims: "8'-6\" × 9'-6\"",
        area: "112 sq.ft.",
        x1: -5.0, z1: -7.2, x2: 12.0, z2: 6.55,
        labelPos: [3.1, -2.5],
        rects: [
          [-0.8, -7.2, 7.2, 2.2],
          [7.2, -2.0, 12.0, 2.2],
          [-5.0, 1.25, -1.4, 6.55],
        ],
        color: "#f0ece3",
      },
      {
        id: "f1_kitchen",
        name: "Kitchen",
        dims: "8'-0\" × 10'-0\"",
        area: "80 sq.ft.",
        x1: 4.1, z1: -17.0, x2: 12.0, z2: -7.0,
        labelPos: [7.6, -12.2],
        color: "#e6efe9",
      },
      {
        id: "f1_pooja",
        name: "Pooja Room",
        dims: "4'-6\" × 4'-6\"",
        area: "21 sq.ft.",
        x1: 7.2, z1: -7.0, x2: 12.0, z2: -2.0,
        labelPos: [9.6, -4.5],
        color: "#f3ead8",
      },
      {
        id: "f1_study",
        name: "Working Space / Study",
        dims: "11'-0\" × 7'-0\"",
        area: "77 sq.ft.",
        x1: -12.0, z1: -17.0, x2: -1.0, z2: -10.2,
        labelPos: [-6.5, -13.3],
        color: "#ebe8e0",
      },
      {
        id: "f1_master",
        name: "Master Bedroom",
        dims: "11'-0\" × 12'-0\"",
        area: "132 sq.ft.",
        x1: -12.0, z1: -10.2, x2: -1.0, z2: 1.25,
        labelPos: [-6.2, -4.6],
        color: "#ede7df",
      },
      {
        id: "f1_att_toilet",
        name: "Attached Toilet",
        shortBpName: "ATT. TOILET",
        dims: "4'-6\" × 7'-0\"",
        area: "32 sq.ft.",
        x1: -0.6, z1: -17.0, x2: 3.9, z2: -10.0,
        labelPos: [1.65, -13.5],
        color: "#e3ece9",
      },
      {
        id: "f1_duct",
        name: "Utility / Crockery Niche",
        dims: "4'-6\" × 2'-6\"",
        area: "11 sq.ft.",
        x1: -0.6, z1: -9.8, x2: 3.9, z2: -7.2,
        labelPos: [1.65, -8.5],
        color: "#e2dfd9",
        isNiche: true,
      },
      {
        id: "f1_com_toilet",
        name: "Common Toilet",
        dims: "4'-6\" × 7'-0\"",
        area: "32 sq.ft.",
        x1: -12.0, z1: 1.65, x2: -5.0, z2: 6.15,
        labelPos: [-8.5, 3.9],
        color: "#e3ece9",
      },
      {
        id: "f1_bed2",
        name: "Bedroom 2",
        dims: "10'-0\" × 11'-0\"",
        area: "110 sq.ft.",
        x1: -12.0, z1: 6.55, x2: -1.8, z2: 17.0,
        labelPos: [-6.9, 11.8],
        color: "#eae6e1",
      },
      {
        id: "f1_landing",
        name: "First Floor Landing",
        dims: "11'-0\" × 2'-6\"",
        area: "Arrival",
        x1: -8.2, z1: 17.5, x2: 3.2, z2: 20.0,
        labelPos: [-2.5, 18.75],
        color: "#e4e7eb",
        isExterior: true,
      },
      {
        id: "f1_balcony",
        name: "Front Balcony",
        dims: "9'-0\" × 4'-0\"",
        area: "36 sq.ft.",
        x1: 3.5, z1: 17.5, x2: 12.5, z2: 21.5,
        labelPos: [8.0, 19.5],
        color: "#e8ece6",
        isExterior: true,
      },
    ],
  },
];

export const CAMERA_PRESETS = [
  {
    id: "ext_front",
    label: "South Front Elevation",
    group: "Exterior",
    mode: "orbit",
    floor: -1,
    pos: [-22.0, 14.0, 61.0],
    target: [-0.2, 14.8, 4.0],
  },
  {
    id: "ext_stair",
    label: "SW Staircase & Balcony",
    group: "Exterior",
    mode: "orbit",
    floor: -1,
    pos: [-36.0, 21.0, 38.0],
    target: [-2.0, 11.5, 6.0],
  },
  {
    id: "ext_aerial",
    label: "3D Dollhouse Overview",
    group: "Exterior",
    mode: "orbit",
    floor: -1,
    pos: [32.0, 36.0, 42.0],
    target: [0.0, 10.0, 0.0],
  },
  {
    id: "gf_hall",
    label: "Large Open Hall (24' × 25')",
    group: "Ground Floor",
    mode: "walk",
    floor: 0,
    pos: [0.0, LEVELS.groundY + 5.35, 13.8],
    target: [0.5, LEVELS.groundY + 4.9, -8.0],
  },
  {
    id: "gf_store",
    label: "Store Room (7'-6\" × 8'-0\")",
    group: "Ground Floor",
    mode: "walk",
    floor: 0,
    pos: [-2.0, LEVELS.groundY + 5.35, -7.8],
    target: [-9.5, LEVELS.groundY + 4.7, -13.5],
  },
  {
    id: "gf_toilet",
    label: "GF Toilet / Washroom",
    group: "Ground Floor",
    mode: "walk",
    floor: 0,
    pos: [-2.2, LEVELS.groundY + 5.35, -7.8],
    target: [-1.8, LEVELS.groundY + 4.6, -15.5],
  },
  {
    id: "f1_living",
    label: "Living Room (13' × 13'-6\")",
    group: "First Floor",
    mode: "walk",
    floor: 1,
    pos: [0.4, LEVELS.firstY + 5.35, 14.5],
    target: [7.5, LEVELS.firstY + 4.7, 9.5],
  },
  {
    id: "f1_dining",
    label: "Dining Area & Pooja Room",
    group: "First Floor",
    mode: "walk",
    floor: 1,
    pos: [0.2, LEVELS.firstY + 5.35, 1.5],
    target: [5.5, LEVELS.firstY + 4.8, -5.0],
  },
  {
    id: "f1_kitchen",
    label: "Kitchen (8'-0\" × 10'-0\")",
    group: "First Floor",
    mode: "walk",
    floor: 1,
    pos: [5.8, LEVELS.firstY + 5.35, -6.5],
    target: [9.2, LEVELS.firstY + 4.4, -15.5],
  },
  {
    id: "f1_master",
    label: "Master Bedroom (11' × 12')",
    group: "First Floor",
    mode: "walk",
    floor: 1,
    pos: [-2.4, LEVELS.firstY + 5.35, -0.2],
    target: [-9.2, LEVELS.firstY + 4.5, -5.8],
  },
  {
    id: "f1_study",
    label: "Working Space / Study",
    group: "First Floor",
    mode: "walk",
    floor: 1,
    pos: [-3.5, LEVELS.firstY + 5.35, -9.2],
    target: [-8.0, LEVELS.firstY + 4.5, -15.8],
  },
  {
    id: "f1_bed2",
    label: "Bedroom 2 (10' × 11')",
    group: "First Floor",
    mode: "walk",
    floor: 1,
    pos: [-3.0, LEVELS.firstY + 5.35, 7.8],
    target: [-9.2, LEVELS.firstY + 4.5, 13.0],
  },
  {
    id: "f1_balcony",
    label: "Front Road-Side Balcony",
    group: "First Floor",
    mode: "walk",
    floor: 1,
    pos: [8.0, LEVELS.firstY + 5.35, 19.6],
    target: [2.0, LEVELS.firstY + 4.8, 36.0],
  },
];
