# World Design — Vale of Eldermere

The **Vale of Eldermere** is a compact, hand-composed alpine fantasy valley (~320m x 320m playable basin ringed by snow-dusted peaks) designed so the player can traverse continuously between every major landmark without loading screens or teleportation.

## Spatial Composition & Sightlines

- **Spawn Point (`Oakhaven Approach`, `x: -24, z: 54`)**:
  - The player spawns on a wildflower-lined cobble overlook facing north-northeast (`yaw: -0.34`) directly through the mossy **Overlook Stone Archway**.
  - On the very first frame, the composition frames three converging visual leads: the cobble trail descending into **Oakhaven Village** (left-midground), **Mirror Tarn** and **Highspire Falls** (center), and **Highspire Keep** silhouetted atop its northern crag (background).

## Regions & Landmarks

| Region | Coordinates (`x, z`) | Description & Gameplay Role |
| :--- | :--- | :--- |
| **Oakhaven Approach** | `(-22, 48)` | Mossy stone archway overlook and cobble trailhead with wildflowers and wooden signpost. |
| **Oakhaven Village** | `(-36, 22)` | Medieval settlement with half-timbered cottages, a blacksmith forge, market stalls, a **fenced village farm** (plowed furrows, hay bales, cart), and **The Golden Antler Tavern**. |
| **The Golden Antler Tavern** | `(-42, 26)` | Features an interactive hinged front door (`E` to open/close) and a **walkable furnished interior** (oak bar counter, hearth fireplace, tables, benches, warm interior lighting). |
| **Old Arch Bridge** | `(7, 26)` | Arched stone bridge spanning Silverbrook River with a curved walkable deck connecting Oakhaven to the eastern Whisperwood trails. |
| **Mirror Tarn & Highspire Falls** | `(0, -18)` / `(2, -45)` | Glacial alpine lake fed by a cascading cliffside waterfall, bounded by shallow walkable stone banks. |
| **Sunken Watch** | `(-36, -26)` | Weathered lakeside watchtower ruins along the western causeway leading toward the northern keep. |
| **Highspire Keep** | `(0, -90)` | Multi-tower hilltop fortress crowning the northern granite bluff, reached by a winding cobble ascent and visible across the entire valley. |
| **Whisperwood & Mossgate Ruins** | `(68, 24)` / `(72, 16)` | Dense emerald pine and ancient oak forest with mossy stone ruins, glowing forest wisps, fallen logs, and dappled shade. |
| **Hollowdeep Cavern** | `(102.5, -18)` | Moss-framed granite cave mouth opening into a **walkable 10m-deep interior rune chamber** illuminated by a glowing arcane altar stone. |

## Navigation & Connectivity

- Continuous **Catmull-Rom road splines** (`ROAD_SPLINES` in `src/config/worldData.ts`) blend cobble and packed-dirt paths directly into the terrain vertex colors and surface-type footstep resolver (`cobble`, `dirt`, `grass`, `stone`, `wood`, `water`).
- All major landmarks register on the top-center horizon compass with live bearing and distance markers.
- Pre-placed `FUTURE_NPC_ANCHORS` (`src/config/worldData.ts`) mark future Milestone 2 NPC locations (tavern keeper, village blacksmith, caravan guard, forest sage, keep sentinel).
