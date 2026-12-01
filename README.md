# Shabbir Villa — 3D Garden Studio

An interactive, to-scale 3D model of Shabbir Villa and its garden, built so you can **try landscaping ideas
on screen before touching the real garden**. It runs entirely in the browser (Three.js), with no build step
and no server code, so it deploys as a plain static site (GitHub Pages, Netlify, any web host).

## Run it

**On your Mac:** double-click `start.command` (or run `python3 -m http.server 8765` in this folder and open
<http://localhost:8765>). Opening `index.html` straight from disk won't work, because browsers block ES
modules on `file://`.

**On GitHub Pages:**
1. Create a repo, push this folder (`git init && git add . && git commit -m "3D garden" && git push`).
2. Repo → *Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`*.
3. Open `https://<you>.github.io/<repo>/`. That's it — `vendor/three` is bundled, no CDN needed.

> `.gitignore` already keeps out the raw capture folder (`SHABBIR VILLA/`: a 130 MB video and full-size HEICs),
> `.env`, and `assets/photos/` (the reference photos show people and a car number plate). The 3D model itself
> contains no people and no plate. If your repo is **private**, delete the `assets/photos/` line to enable the
> "compare with photo" overlay on the deployed copy.

## What you can do

| | |
|---|---|
| **Look** | Orbit, pan, zoom · **Walk** at eye height (WASD, drag to look, Shift to run, wall collisions; on-screen joystick on touch) · top-down **Plan** · photo viewpoints |
| **Add** | ~55 things: trees, palms, shrubs, flower patches, pond, swimming pool, fountain, pergola, gazebo, deck, shed, walls, fences, furniture, lamps… Click to place; click an item to select and drag it; `Q`/`E` rotate, `[`/`]` resize, `Del` delete, `Ctrl+D` duplicate, `G` grid-snap, arrow keys nudge |
| **Paint the ground** | 8 surfaces (mown lawn, wild grass, bare earth, gravel, stone slabs, leaf litter, concrete, planting soil) with a brush or by filling an outlined area; grass tufts grow and disappear with the paint |
| **Sun & shadows** | Real solar position for the plot's coordinates (19.99°N 72.73°E, UTC+5:30): any hour, any date, solstice presets, day-cycle animation, evening lights (lamp posts and windows glow) |
| **Before / After** | One click flips between the garden as it is today and your design |
| **Designs** | Save several versions in the browser, export/import `.json`, take a PNG, or **share a link** — the link carries only *your changes* (typically a few hundred characters), so it works on any copy of the site |
| **Accuracy** | Overlay your own photos on the 3D view, edit plot edge lengths (type a tape-measure value) or drag boundary corners, nudge/rotate the villa, measure any distance (m or ft) |

Undo/redo (`Ctrl+Z`, `Ctrl+Shift+Z`) covers everything, including ground paint. Your last session is autosaved in the browser.

## How the model was built (and how exact it is)

Inputs: your annotated Google-Maps screenshot, 15 photos and the walkthrough video.

* **Plot & layout** — traced from the red boundary in the screenshot; scale from its 20 m scale bar (≈10.9 px/m).
  Plot ≈ 47 m (north) × 25 m (road frontage) × 14–20 m (south) × 30 m (west) ≈ **1,000 m²**. The villa's position and
  rotation come from the roof outline in the satellite image (the green trace was larger than the roof).
* **Villa** — dimensioned from the front photos: facade ≈ 19.6 m (13 m house + 6 m carport), ground floor 3.9 m,
  balcony rail ≈ 5.2 m, ridge ≈ 8 m, louvred rear tower ≈ 9.8 m. Door/window positions, awnings, balustrade,
  carport columns, mural, plinth and ivy follow the photos. The **gate, wooden double door, mural, name-plaque wall,
  tin hoarding, bricks, grass, earth, stone and concrete are textured from your own photographs**.
* **Plants** — placed from the photos/video (coconuts leaning over the palm bed, areca clumps, plumeria, rain tree near the
  gate, banana/curry-leaf at the back, thuja, topiary…). Species are procedural look-alikes, not botanical scans.
* **Surroundings** — neighbouring apartment blocks, sheds, road, utility poles and tree belt are approximate context.

**Be realistic about "exact":** a phone-photo set can't give centimetre accuracy, so positions and sizes are good to
roughly **±1 m** until you correct them. When I overlaid your photos on the model, the house front, doors, windows,
driveway, bricks and fence lined up closely — but that confirms the *arrangement*, not tape-measure dimensions.
The first things worth measuring (then type them into **Accuracy**), in order of impact:

1. Plot edge lengths — especially the road frontage and the west boundary.
2. Distance from the gate to the front of the house; house width (south wall → carport column).
3. Height of the boundary walls and tin fence, gate width, balcony height.
4. Positions of the big trees (coconuts, rain tree, back-garden trees).
5. Whether the **west** garden is as shallow as the map suggests (the back-garden photos hint it may be deeper).

Known simplifications: flat ground (no slope), no interiors, tree shapes are generic, the satellite image is dated, and the
neighbour buildings are boxes.

## Project layout

```
index.html           UI shell            css/app.css          styling
js/main.js           app + UI wiring     js/data.js           ← site dimensions, existing items, viewpoints (edit me)
js/house.js          the villa           js/site.js           walls, gate, neighbours, poles
js/plants.js         procedural plants   js/props.js           vehicles, furniture, structures, water
js/ground.js         paintable ground    js/textures.js       procedural + photo textures
js/designer.js       items, undo/redo    js/tools.js          select / place / paint / measure
js/storage.js        save / share        js/walk.js           first-person walk
js/world.js          renderer, sky, sun  js/catalog.js        what the Add panel offers
assets/tex/          swatches cut from your photos      assets/photos/   reference photos (git-ignored)
vendor/three/        Three.js r170 (MIT), bundled for offline / Pages use
```

To change the defaults (a tree's position, a wall's height, a new viewpoint), edit **`js/data.js`** and bump
`DATA_VERSION` so browsers discard old autosaves.

## Credits
Built with [Three.js](https://threejs.org) (MIT). Satellite imagery in your screenshot © Airbus / Maxar / Google — it is
used only as a measuring reference and is not part of the site.
