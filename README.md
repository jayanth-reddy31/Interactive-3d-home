# 30' × 40' South-Facing Residence — Interactive 3D Walkthrough

Interactive 360° WebGL / Three.js r187 architectural model built directly from the **30'-0" × 40'-0" South-facing G+1 floor plan** (`25'-0" × 35'-0"` = 875 sq.ft. building footprint with `2'-6"` setback all around and `30'-0"` wide South road):

- **Ground Floor Plan (`875 sq.ft.`):**
  - **Large Open Hall** (`24'-0" × 25'-0"` + NE bay) with symmetrical South double-leaf entrance door, rear North exit door, 3 East windows, and West window
  - **Store Room** (`7'-6" × 8'-0"`) in the North-West corner with built-in storage shelving
  - **Toilet / Washroom** (`4'-6" × 7'-0"`) with recessed entry vestibule
  - **External L-Shaped Staircase** along the South-West setback climbing up to the First Floor Landing
- **First Floor Plan (`875 sq.ft.` + `36 sq.ft.` Front Balcony):**
  - **Living Room** (`13'-0" × 13'-6"`) with U-shaped sofa lounge, media wall, and direct entry from the **First Floor Landing**
  - **Front Road-Side Balcony** (`9'-0" × 4'-0"`) overlooking the South 30' road
  - **Dining Area** (`8'-6" × 9'-6"`) with 6-seater dining table and built-in crockery sideboard niche
  - **Kitchen** (`8'-0" × 10'-0"`) in the North-East with North window sink, East 4-burner hob, and SE refrigerator
  - **Pooja Room** (`4'-6" × 4'-6"`) on the East wall facing the Dining Area
  - **Master Bedroom** (`11'-0" × 12'-0"`) + **Working Space / Study** (`11'-0" × 7'-0"`) + **Attached Toilet** (`4'-6" × 7'-0"`)
  - **Common Toilet** (`4'-6" × 7'-0"`) & **Bedroom 2** (`10'-0" × 11'-0"`)
- **Contemporary Reference Elevation:** Split-face charcoal slate & warm ashlar cut-stone right facade, crisp white C-framed balcony with horizontal teak wood ceiling soffit and recessed downlights, wraparound charcoal-and-teak corner box window, rooftop open-rafter pergola & vertical timber louvers, flamed-granite stairs, and horizontal-louver charcoal compound gates with pier lanterns.
- **Minimal Modern Studio UI:** Clean frosted-glass navigation header, collapsible room list, and 1:1 scale interactive 2D CAD floor plan with offscreen caching and click-to-teleport.
- **Desktop & Mobile Performance Optimized:** Single-pass reflective architectural glass (zero redundant transmission scene pass), adaptive mobile direct-MSAA pipeline with frozen static world matrices, on-demand static shadow maps, `256px` mobile procedural PBR textures, and full mobile touch + safe-area support.

## Run Locally

```bash
node server.mjs
# Open http://localhost:3030
```
