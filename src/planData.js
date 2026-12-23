// Architectural, Vaastu & MEP Master Plan Specification (v7 — Replicated Terracotta Box Elevation + Neat 1F Entrance Foyer + GF Memento Shelves + Mobile Ready)

export const PLOT = {
  widthEW: 40.0,   // X: -20.0 to +20.0 (North Road frontage = 40 ft)
  depthNS: 30.0,   // Z: -15.0 to +15.0 (West Road frontage = 30 ft)
  setback: 2.5,    // 2'-6" all around
  coreWidth: 35.0, // X: -17.5 to +17.5
  coreDepth: 25.0, // Z: -12.5 to +12.5
  roadWidth: 30.0, // Both North & West roads = 30'-0" wide
};

export const LEVELS = {
  roadY: 0.0,
  yardY: 0.5,
  groundY: 1.5,      // Ground floor plinth (+1'-6")
  firstY: 12.5,      // 1st floor 2BHK finished level (+12'-6", 10'-6" grand GF hall clear ceiling)
  terraceY: 23.5,    // Plain Open Terrace finished level (+23'-6", 10'-6" 1F 2BHK clear ceiling)
  mumtyRoofY: 31.8,  // Exterior Stair Headroom roof (+31'-10", supports 2x1000L Sintex tanks)
};

// 4 Live-Switchable Contemporary Corner Exterior Elevations (Default E4 = User's Uploaded Terracotta Box & White Brick Design!)
export const ELEVATION_VARIANTS = {
  E4: {
    key: "E4",
    shortLabel: "Elev 4: Terracotta Box (Your Ref)",
    name: "Terracotta Box Balcony, White Brick & Cascading Vines",
    subtitle: "Protruding Red-Terracotta 3D Box Balcony • White-Painted Brick • Trailing Curtain Vines • Sand-Brick Stair Tower & Arch Portal",
  },
  E1: {
    key: "E1",
    shortLabel: "Elev 1: Cantilever Box",
    name: "Neo-Modern Interlocking Cantilever Box",
    subtitle: "Crisp Alabaster 3D Protruding Portal Frame • Charcoal Basalt • Fluted Walnut Soffit • Glass Railings",
  },
  E2: {
    key: "E2",
    shortLabel: "Elev 2: Concrete & Teak",
    name: "Tropical Brutalist Concrete & Burmese Teak Louvers",
    subtitle: "Board-Formed Architectural Concrete • Full-Height Teak Sun-Fins • Deep Climate Chajjas • Timber Pergola",
  },
  E3: {
    key: "E3",
    shortLabel: "Elev 3: Slate & Corten",
    name: "Contemporary Charcoal-Slate & Backlit Corten CNC Jaali",
    subtitle: "Dark Basalt Upper Mass • Warm Limestone Base • 2-Storey Laser-Cut Corten Stair Screen • Tinted Bronze Glass",
  },
};

// Three Complete, Zero-Overlap, 100%-Tiled 1st-Floor 2BHK Plans — ALL featuring a Neat, Dedicated Main Entrance Foyer!
// Main Entrance Door is positioned directly ahead at the top of the Outside Staircase (Z = +1.5, X = -15.4..-12.1)
// with ZERO toilets near the entrance and clear CAD door-swing arcs on the 2D Blueprint.
export const FIRST_FLOOR_VARIANTS = {
  A: {
    key: "A",
    shortLabel: "2BHK Opt 1: Corner Hall",
    name: "1st Floor — 2BHK Option 1 (Neat Entrance Foyer + NW Corner Hall + SW Master)",
    elevation: "+12'-6\" Level (Direct North-Facing Main Door -> Dedicated Entrance Foyer)",
    builtUp: "809 sq.ft. Net Plate + 66 sq.ft. Outside Stairs + North Balcony (100% Grid-Optimized)",
    foyerPreset: {
      pos: [-14.2, LEVELS.firstY + 5.3, 3.4],
      target: [-13.2, LEVELS.firstY + 4.8, -6.5],
    },
    hallPreset: {
      pos: [-13.5, LEVELS.firstY + 5.35, -9.2],
      target: [3.5, LEVELS.firstY + 4.8, -1.5],
    },
    kitchenPreset: {
      pos: [7.6, LEVELS.firstY + 5.35, 0.2],
      target: [15.5, LEVELS.firstY + 4.4, 9.5],
    },
    bed1Preset: {
      pos: [-9.8, LEVELS.firstY + 5.3, 3.0],
      target: [-2.0, LEVELS.firstY + 4.3, 10.2],
    },
    bed2Preset: {
      pos: [7.8, LEVELS.firstY + 5.3, -3.2],
      target: [14.8, LEVELS.firstY + 4.4, -10.2],
    },
    // CAD Door Swing Metadata for 2D Blueprint Visualization: { hx, hz, lx, lz, arcStart, arcEnd, isMain }
    doors: [
      { hx: -15.4, hz: 1.5, lx: -15.4, lz: -1.6, label: "MAIN ENTRY", lxText: -13.8, lzText: 2.6, isMain: true },
      { hx: -10.8, hz: 1.5, lx: -10.8, lz: 4.3 },   // SW Master Bed 1
      { hx: 0.5, hz: 7.0, lx: 3.0, lz: 7.0 },       // Attached Master Bath
      { hx: 6.1, hz: 1.5, lx: 6.1, lz: 4.0 },       // Common Bath
      { hx: 6.5, hz: -2.3, lx: 9.2, lz: -2.3 },     // NE Bedroom 2
    ],
    // Exact Area Sum: 30 (Foyer) + 288 (Hall) + 18 (Pooja) + 115.5 (NE Bed 2) + 159.5 (SE Kitchen) + 132 (SW Master) + 30 (Com Bath) + 36 (Att Bath) + 66 (Stair) = 875.00 sq.ft.!
    rooms: [
      {
        name: "Entrance Foyer",
        dims: "6'-0\" × 5'-0\" (30 sq.ft.)",
        vaastu: "Neat North-Axis Main Entry",
        x1: -17.5, z1: -3.5, x2: -11.5, z2: 1.5,
        color: "#8f7453",
      },
      {
        name: "Corner Living & Dining Hall",
        dims: "24'-0\" × 14'-0\" (288 sq.ft.)",
        vaastu: "NW & North Dual-Road View",
        x1: -17.5, z1: -12.5, x2: 6.5, z2: 1.5,
        labelPos: [-5.2, -5.8],
        rects: [
          [-17.5, -12.5, 2.0, -8.5],
          [-17.5, -8.5, 6.5, -3.5],
          [-11.5, -3.5, 6.5, 1.5],
        ],
        color: "#7e6b54",
      },
      {
        name: "NE Pooja",
        dims: "4'-6\" × 4'-0\" (18 sq.ft.)",
        vaastu: "NE (Ishanya Mandir)",
        x1: 2.0, z1: -12.5, x2: 6.5, z2: -8.5,
        color: "#9c7332",
      },
      {
        name: "Bedroom 2 (NE Suite)",
        dims: "11'-0\" × 10'-6\" (116 sq.ft.)",
        vaastu: "NE Morning-Sun Suite",
        x1: 6.5, z1: -12.5, x2: 17.5, z2: -2.0,
        color: "#575266",
      },
      {
        name: "SE Modular Kitchen",
        dims: "11'-0\" × 14'-6\" (160 sq.ft.)",
        vaastu: "SE (Agneya + Utility)",
        x1: 6.5, z1: -2.0, x2: 17.5, z2: 12.5,
        color: "#2f6150",
      },
      {
        name: "Master Bed 1 (SW Suite)",
        dims: "12'-0\" × 11'-0\" (132 sq.ft.)",
        vaastu: "True SW (Nairutya Master)",
        x1: -11.5, z1: 1.5, x2: 0.5, z2: 12.5,
        color: "#645047",
      },
      {
        name: "Com. Bath",
        dims: "6'-0\" × 5'-0\" (30 sq.ft.)",
        vaastu: "Central Plumbing Core",
        x1: 0.5, z1: 1.5, x2: 6.5, z2: 6.5,
        color: "#2d5a4c",
      },
      {
        name: "Att. Bath",
        dims: "6'-0\" × 6'-0\" (36 sq.ft.)",
        vaastu: "South Master Stack",
        x1: 0.5, z1: 6.5, x2: 6.5, z2: 12.5,
        color: "#264e44",
      },
      {
        name: "Outside Stair Porch",
        dims: "6'-0\" × 11'-0\" Arrival",
        vaastu: "Covered Main Door Landing",
        x1: -17.5, z1: 1.5, x2: -11.5, z2: 12.5,
        color: "#434c54",
      },
      {
        name: "North Balcony",
        dims: "24'-0\" × 2'-8\" Sit-Out",
        vaastu: "North Front Deck",
        x1: -17.5, z1: -15.2, x2: 6.5, z2: -12.5,
        color: "#8f3b28",
      },
    ],
  },

  B: {
    key: "B",
    shortLabel: "2BHK Opt 2: Split Central",
    name: "1st Floor — 2BHK Option 2 (Dedicated Foyer + 25'-0\" Central Hall + Split Suites)",
    elevation: "+12'-6\" Level (Direct Main Door -> 12'×4' Foyer -> Central Great Hall)",
    builtUp: "809 sq.ft. Split-Wing Plan + 66 sq.ft. Outside Stairs + North Balcony",
    foyerPreset: {
      pos: [-14.2, LEVELS.firstY + 5.3, 3.4],
      target: [-3.5, LEVELS.firstY + 4.8, -1.0],
    },
    hallPreset: {
      pos: [0.2, LEVELS.firstY + 5.35, 10.2],
      target: [0.4, LEVELS.firstY + 4.9, -10.5],
    },
    kitchenPreset: {
      pos: [7.6, LEVELS.firstY + 5.35, 5.2],
      target: [15.5, LEVELS.firstY + 4.4, 9.5],
    },
    bed1Preset: {
      pos: [-7.2, LEVELS.firstY + 5.3, -3.5],
      target: [-14.5, LEVELS.firstY + 4.4, -10.2],
    },
    bed2Preset: {
      pos: [7.8, LEVELS.firstY + 5.3, -2.5],
      target: [14.5, LEVELS.firstY + 4.4, -10.2],
    },
    doors: [
      { hx: -15.4, hz: 1.5, lx: -15.4, lz: -1.6, label: "MAIN ENTRY", lxText: -13.8, lzText: 2.6, isMain: true },
      { hx: -5.5, hz: -2.9, lx: -8.2, lz: -2.9 },   // NW Bed 1
      { hx: -5.5, hz: 6.4, lx: -8.0, lz: 6.4 },     // Common Bath
      { hx: 6.5, hz: -11.6, lx: 9.2, lz: -11.6 },   // NE Master Bed 2
      { hx: 7.1, hz: -1.5, lx: 7.1, lz: 1.0 },      // Attached Master Bath
    ],
    // Exact Area Sum: 48 (Foyer) + 120 (NW Bed 1) + 27 (Utility/Study) + 39 (Com Bath) + 282 (Central Hall) + 18 (Pooja) + 121 (NE Master) + 49.5 (Att Bath) + 104.5 (SE Kitchen) + 66 (Stair) = 875.00 sq.ft.!
    rooms: [
      {
        name: "Entrance Foyer",
        dims: "12'-0\" × 4'-0\" (48 sq.ft.)",
        vaastu: "Neat Welcoming Foyer",
        x1: -17.5, z1: -2.5, x2: -5.5, z2: 1.5,
        color: "#8f7453",
      },
      {
        name: "Central Living & Dining Hall",
        dims: "12'-0\" × 25'-0\" (282 sq.ft.)",
        vaastu: "Central Brahmasthan Axis",
        x1: -5.5, z1: -12.5, x2: 6.5, z2: 12.5,
        labelPos: [0.5, 0.8],
        rects: [
          [-5.5, -12.5, 2.0, -8.5],
          [-5.5, -8.5, 6.5, 12.5],
        ],
        color: "#7e6b54",
      },
      {
        name: "NE Pooja",
        dims: "4'-6\" × 4'-0\" (18 sq.ft.)",
        vaastu: "NE of Central Hall",
        x1: 2.0, z1: -12.5, x2: 6.5, z2: -8.5,
        color: "#9c7332",
      },
      {
        name: "Bedroom 1 (NW Suite)",
        dims: "12'-0\" × 10'-0\" (120 sq.ft.)",
        vaastu: "NW Balcony Box Suite",
        x1: -17.5, z1: -12.5, x2: -5.5, z2: -2.5,
        color: "#645047",
      },
      {
        name: "Study / Utility Nook",
        dims: "6'-0\" × 4'-6\" (27 sq.ft.)",
        vaastu: "West Study / Laundry",
        x1: -11.5, z1: 1.5, x2: -5.5, z2: 6.0,
        color: "#5d554a",
      },
      {
        name: "Common Bath",
        dims: "6'-0\" × 6'-6\" (39 sq.ft.)",
        vaastu: "SW Plumbing Stack",
        x1: -11.5, z1: 6.0, x2: -5.5, z2: 12.5,
        color: "#2d5a4c",
      },
      {
        name: "Master Bed 2 (NE Suite)",
        dims: "11'-0\" × 11'-0\" (121 sq.ft.)",
        vaastu: "NE Quiet Suite",
        x1: 6.5, z1: -12.5, x2: 17.5, z2: -1.5,
        color: "#575266",
      },
      {
        name: "Att. Master Bath",
        dims: "11'-0\" × 4'-6\" (50 sq.ft.)",
        vaastu: "East Wet/Dry Suite Bath",
        x1: 6.5, z1: -1.5, x2: 17.5, z2: 3.0,
        color: "#264e44",
      },
      {
        name: "SE Modular Kitchen",
        dims: "11'-0\" × 9'-6\" (105 sq.ft.)",
        vaastu: "SE (Agneya - East Hob)",
        x1: 6.5, z1: 3.0, x2: 17.5, z2: 12.5,
        color: "#2f6150",
      },
      {
        name: "Outside Stair Porch",
        dims: "6'-0\" × 11'-0\" Arrival",
        vaastu: "Covered Main Door Landing",
        x1: -17.5, z1: 1.5, x2: -11.5, z2: 12.5,
        color: "#434c54",
      },
      {
        name: "North Balcony",
        dims: "24'-0\" × 2'-8\" Sit-Out",
        vaastu: "North Front Deck",
        x1: -17.5, z1: -15.2, x2: 6.5, z2: -12.5,
        color: "#8f3b28",
      },
    ],
  },

  C: {
    key: "C",
    shortLabel: "2BHK Opt 3: Island Social",
    name: "1st Floor — 2BHK Option 3 (Dedicated Foyer + Open Island Social + 2 Suites)",
    elevation: "+12'-6\" Level (Direct Main Door -> Foyer -> Open Social Living & Island Kitchen)",
    builtUp: "809 sq.ft. Open-Island Plan + 66 sq.ft. Outside Stairs + North Balcony",
    foyerPreset: {
      pos: [-14.2, LEVELS.firstY + 5.3, 3.4],
      target: [-3.5, LEVELS.firstY + 4.8, -1.0],
    },
    hallPreset: {
      pos: [-3.8, LEVELS.firstY + 5.35, -9.5],
      target: [12.5, LEVELS.firstY + 4.7, 5.5],
    },
    kitchenPreset: {
      pos: [6.8, LEVELS.firstY + 5.35, -1.0],
      target: [14.8, LEVELS.firstY + 4.3, 9.5],
    },
    bed1Preset: {
      pos: [-3.8, LEVELS.firstY + 5.3, 3.0],
      target: [4.2, LEVELS.firstY + 4.3, 10.2],
    },
    bed2Preset: {
      pos: [-7.2, LEVELS.firstY + 5.3, -3.5],
      target: [-14.5, LEVELS.firstY + 4.4, -10.2],
    },
    doors: [
      { hx: -15.4, hz: 1.5, lx: -15.4, lz: -1.6, label: "MAIN ENTRY", lxText: -13.8, lzText: 2.6, isMain: true },
      { hx: -5.5, hz: -2.9, lx: -8.2, lz: -2.9 },   // NW Bed 2
      { hx: -5.9, hz: 1.5, lx: -5.9, lz: 4.0 },     // Common Bath
      { hx: -4.8, hz: 1.5, lx: -4.8, lz: 4.3 },     // South Master Bed 1
      { hx: -5.5, hz: 7.4, lx: -8.0, lz: 7.4 },     // Attached Master Bath
    ],
    // Exact Area Sum: 48 (Foyer) + 120 (NW Bed 2) + 33 (Com Bath) + 33 (Att Bath) + 137.5 (South Master) + 25 (NE Pooja) + 297 (Social Hall) + 115.5 (Island Kitchen) + 66 (Stair) = 875.00 sq.ft.!
    rooms: [
      {
        name: "Entrance Foyer",
        dims: "12'-0\" × 4'-0\" (48 sq.ft.)",
        vaastu: "Neat Welcoming Foyer",
        x1: -17.5, z1: -2.5, x2: -5.5, z2: 1.5,
        color: "#8f7453",
      },
      {
        name: "Open Social Living & Dining",
        dims: "23'-0\" × 14'-0\" (297 sq.ft.)",
        vaastu: "North & East Open Plan",
        x1: -5.5, z1: -12.5, x2: 17.5, z2: 1.5,
        labelPos: [4.5, -5.2],
        rects: [
          [-5.5, -12.5, 12.5, -7.5],
          [-5.5, -7.5, 17.5, 1.5],
        ],
        color: "#7e6b54",
      },
      {
        name: "Walk-In Pooja",
        dims: "5'-0\" × 5'-0\" (25 sq.ft.)",
        vaastu: "Pure NE (Ishanya)",
        x1: 12.5, z1: -12.5, x2: 17.5, z2: -7.5,
        color: "#9c7332",
      },
      {
        name: "Open Island SE Kitchen",
        dims: "10'-6\" × 11'-0\" (116 sq.ft.)",
        vaastu: "SE (Agneya + Quartz Island)",
        x1: 7.0, z1: 1.5, x2: 17.5, z2: 12.5,
        color: "#2f6150",
      },
      {
        name: "South Master Bed 1",
        dims: "12'-6\" × 11'-0\" (138 sq.ft.)",
        vaastu: "South Master Suite",
        x1: -5.5, z1: 1.5, x2: 7.0, z2: 12.5,
        color: "#645047",
      },
      {
        name: "Common Bath",
        dims: "6'-0\" × 5'-6\" (33 sq.ft.)",
        vaastu: "West Plumbing Stack",
        x1: -11.5, z1: 1.5, x2: -5.5, z2: 7.0,
        color: "#2d5a4c",
      },
      {
        name: "Att. Master Bath",
        dims: "6'-0\" × 5'-6\" (33 sq.ft.)",
        vaastu: "SW Master Stack",
        x1: -11.5, z1: 7.0, x2: -5.5, z2: 12.5,
        color: "#264e44",
      },
      {
        name: "Bedroom 2 (NW Suite)",
        dims: "12'-0\" × 10'-0\" (120 sq.ft.)",
        vaastu: "NW Balcony Box Suite",
        x1: -17.5, z1: -12.5, x2: -5.5, z2: -2.5,
        color: "#575266",
      },
      {
        name: "Outside Stair Porch",
        dims: "6'-0\" × 11'-0\" Arrival",
        vaastu: "Covered Main Door Landing",
        x1: -17.5, z1: 1.5, x2: -11.5, z2: 12.5,
        color: "#434c54",
      },
      {
        name: "North Balcony",
        dims: "24'-0\" × 2'-8\" Sit-Out",
        vaastu: "North Front Deck",
        x1: -17.5, z1: -15.2, x2: 6.5, z2: -12.5,
        color: "#8f3b28",
      },
    ],
  },
};

export const FLOOR_BLUEPRINTS = [
  {
    id: 0,
    name: "Ground Floor (Big Open Hall + Memento Shelves + Bath + Store)",
    elevation: "+1'-6\" Plinth (100% Grid-Aligned)",
    builtUp: "743 sq.ft. Hall & Memento Display + Bath + Store + Outside Stairs = 875.00 sq.ft.",
    doors: [
      { hx: 8.5, hz: -12.2, lx: 8.5, lz: -9.2, label: "GF ENTRY", lxText: 10.6, lzText: -13.4, isMain: true },
      { hx: 11.5, hz: 1.85, lx: 14.0, lz: 1.85 }, // ESE Washroom
      { hx: 11.5, hz: 7.05, lx: 14.1, lz: 7.05 }, // SE Store Room
    ],
    rooms: [
      {
        name: "Single Big Open Hall / Studio",
        dims: "35'-0\" × 25'-0\" L-Hall (719 sq.ft.)",
        vaastu: "Full North, Center & West Open Span",
        x1: -17.5, z1: -12.5, x2: 17.5, z2: 12.5,
        labelPos: [-1.0, -2.5],
        rects: [
          [-17.5, -12.5, 17.5, -2.5],
          [-17.5, -2.5, 11.5, 1.5],
          [-11.5, 1.5, 11.5, 12.5],
        ],
        color: "#7a6852",
      },
      {
        name: "Memento Shelves",
        dims: "6'-0\" × 4'-0\" Showcase",
        vaastu: "Illuminated Trophy Alcove",
        x1: 11.5, z1: -2.5, x2: 17.5, z2: 1.5,
        color: "#99733b",
      },
      {
        name: "Washroom + Toilet",
        dims: "6'-0\" × 5'-2\" (31 sq.ft.)",
        vaastu: "ESE Plumbing Stack",
        x1: 11.5, z1: 1.5, x2: 17.5, z2: 6.7,
        color: "#2d5a4c",
      },
      {
        name: "Store Room",
        dims: "6'-0\" × 5'-10\" (35 sq.ft.)",
        vaastu: "SE Heavy Storage",
        x1: 11.5, z1: 6.7, x2: 17.5, z2: 12.5,
        color: "#5f523e",
      },
      {
        name: "Outside Staircase",
        dims: "6'-0\" × 11'-0\" Exterior",
        vaastu: "West Road Independent Access",
        x1: -17.5, z1: 1.5, x2: -11.5, z2: 12.5,
        color: "#434c54",
      },
    ],
  },
  {
    id: 1,
    ...FIRST_FLOOR_VARIANTS.A,
  },
  {
    id: 2,
    name: "Open Terrace (+2x1000L Sintex & Solar Heater)",
    elevation: "+23'-6\" Plain Open Terrace",
    builtUp: "875.00 sq.ft. Waterproof Cool-Tile Open Terrace",
    doors: [
      { hx: -11.5, hz: 1.85, lx: -9.0, lz: 1.85, label: "TERRACE DOOR", lxText: -8.2, lzText: 2.8, isMain: false },
    ],
    rooms: [
      {
        name: "Plain Open Sky Terrace",
        dims: "35'-0\" × 25'-0\" L-Deck (809 sq.ft.)",
        vaastu: "Open Sky Terrace + 200LPD Solar",
        x1: -17.5, z1: -12.5, x2: 17.5, z2: 12.5,
        labelPos: [1.5, -1.5],
        rects: [
          [-17.5, -12.5, 17.5, 1.5],
          [-11.5, 1.5, 17.5, 12.5],
        ],
        color: "#55615c",
      },
      {
        name: "Stair Mumty + 2x1000L Sintex",
        dims: "6'-0\" × 11'-0\" (+Overhead Tanks)",
        vaastu: "SW Highest Vaastu Mass",
        x1: -17.5, z1: 1.5, x2: -11.5, z2: 12.5,
        color: "#434c54",
      },
    ],
  },
];

export const CAMERA_PRESETS = [
  {
    id: "ext_nw",
    label: "North & NW Hero Elevation",
    group: "Modern Elevation & MEP",
    mode: "orbit",
    floor: -1,
    pos: [-15.5, 15.8, -47.5],
    target: [-0.5, 17.8, -2.0],
  },
  {
    id: "ext_water",
    label: "Flowmap Water Cascade & Porch",
    group: "Modern Elevation & MEP",
    mode: "orbit",
    floor: -1,
    pos: [-14.2, 9.2, -19.8],
    target: [-3.5, 1.0, -13.4],
  },
  {
    id: "ext_stair",
    label: "Outside West Staircase & Sintex",
    group: "Modern Elevation & MEP",
    mode: "orbit",
    floor: -1,
    pos: [-46, 24, 22],
    target: [-8, 14, 3],
  },
  {
    id: "gf_hall",
    label: "Ground Big Open Hall (743 sq.ft.)",
    group: "Ground Floor",
    mode: "walk",
    floor: 0,
    pos: [-14.2, LEVELS.groundY + 5.35, -9.8],
    target: [12.5, LEVELS.groundY + 4.9, 2.5],
  },
  {
    id: "gf_mementos",
    label: "GF Memento Display Shelves & Bath",
    group: "Ground Floor",
    mode: "walk",
    floor: 0,
    pos: [5.8, LEVELS.groundY + 5.3, -2.2],
    target: [15.8, LEVELS.groundY + 4.8, 0.8],
  },
  {
    id: "gf_store_bath",
    label: "Ground Store Room & Washroom",
    group: "Ground Floor",
    mode: "walk",
    floor: 0,
    pos: [5.5, LEVELS.groundY + 5.35, 6.8],
    target: [15.5, LEVELS.groundY + 4.6, 7.2],
  },
  {
    id: "f1_foyer",
    label: "1st Floor Main Door & Entrance Foyer",
    group: "1st Floor (2BHK)",
    mode: "walk",
    floor: 1,
    pos: [-14.2, LEVELS.firstY + 5.3, 3.4],
    target: [-13.2, LEVELS.firstY + 4.8, -6.5],
  },
  {
    id: "f1_hall",
    label: "1st Floor 2BHK Living & Dining",
    group: "1st Floor (2BHK)",
    mode: "walk",
    floor: 1,
    pos: [-13.5, LEVELS.firstY + 5.35, -9.2],
    target: [3.5, LEVELS.firstY + 4.8, -1.5],
  },
  {
    id: "f1_kitchen",
    label: "1st Floor 2BHK Modular Kitchen",
    group: "1st Floor (2BHK)",
    mode: "walk",
    floor: 1,
    pos: [7.6, LEVELS.firstY + 5.35, 0.2],
    target: [15.5, LEVELS.firstY + 4.4, 9.5],
  },
  {
    id: "f1_bed1",
    label: "1st Floor Master Bedroom 1",
    group: "1st Floor (2BHK)",
    mode: "walk",
    floor: 1,
    pos: [-9.8, LEVELS.firstY + 5.3, 3.0],
    target: [-2.0, LEVELS.firstY + 4.3, 10.2],
  },
  {
    id: "f1_bed2",
    label: "1st Floor Bedroom 2 Suite",
    group: "1st Floor (2BHK)",
    mode: "walk",
    floor: 1,
    pos: [7.8, LEVELS.firstY + 5.3, -3.2],
    target: [14.8, LEVELS.firstY + 4.4, -10.2],
  },
  {
    id: "f2_terrace",
    label: "Plain Open Terrace & Sintex Tanks",
    group: "Open Terrace",
    mode: "walk",
    floor: 2,
    pos: [10.5, LEVELS.terraceY + 5.35, -8.0],
    target: [-12.5, LEVELS.terraceY + 7.5, 7.5],
  },
];
