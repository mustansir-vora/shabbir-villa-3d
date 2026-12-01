# Shabbir Villa — 3D Garden Studio

An interactive, to-scale 3D model of Shabbir Villa and its garden, built so you can **look around, walk through it, and try
landscaping ideas on screen before touching the real garden**. It runs entirely in the browser (Three.js) with no build step
and no server code, so it deploys as a plain static site (GitHub Pages, Netlify, any web host).

Only the property is modelled — no neighbouring buildings or trees.

## Run it

**On your Mac:** double-click `start.command` (or run `python3 serve.py`) and open <http://localhost:8765>.
Opening `index.html` straight from disk won't work, because browsers block ES modules on `file://`.

**On GitHub Pages:** push this folder to a repo, then *Settings → Pages → Deploy from a branch → `main` / `(root)`*.
`vendor/three` is bundled, so no CDN is needed.

> `.gitignore` keeps out the raw capture folder (`SHABBIR VILLA/`: a 130 MB video, full-size photos and the measurement
> sketch), `.env`, and `assets/photos/` (the reference photos show people and a number plate). If your repo is **private**,
> delete the `assets/photos/` line to enable the "compare with photo" overlay on the deployed copy.

## Using it

| | |
|---|---|
| **Look** | Drag to orbit, right-drag (or two fingers) to pan, scroll to zoom. The model is **view-only by default** — nothing can be moved by accident. |
| **Tour** | A guided walkthrough that glides round the whole property at walking pace (gate → driveway → house front → carport → raised flower bed → south side → rear platform → back garden → back to the gate). Pause, scrub the progress bar, or press any movement key / drag to take over from that spot. |
| **Walk** | Free first-person walking with collisions (house, walls, trees, parked car). **WASD / arrows** move, **drag** to look, **Shift** to hurry; on a phone use the on-screen stick. |
| **Your height** | The walkthrough camera is placed at the eye height of a person **5 ft 10 in** (1.778 m → eyes at 1.66 m, 12 cm below the crown) so proportions and perspective look real. Change the height in the *Walk* panel; walking pace scales with it. |
| **✏ Edit** | Switch on to **add** (≈58 plants, structures, water features, furniture, lamps), **move / rotate / resize / delete** things, and **paint the ground** (lawn, gravel, stone slabs, concrete, soil…). Clicks no longer need to be careful: drags only move an item once you've dragged ≥ 7 px. |
| **Sun & shadows** | Real solar position for the plot (19.99°N, 72.73°E): any hour and date, day-cycle animation, evening lights. Default is 10:24, when the front of the house is sunlit as in your photos. |
| **Before / After** | One click flips between the garden as it is and your design. Designs can be saved, exported, or shared as a short link containing only your changes. |
| **Accuracy** | Overlay your own photos on the 3D view, edit plot edge lengths, nudge the villa, and measure any distance (m or ft). Tick *Boundary dimensions* in the **Sun** tab to see the measured numbers on the model. |

Undo/redo (`Ctrl+Z` / `Ctrl+Shift+Z`) covers everything, including ground paint. The *Auto* quality setting raises the render
resolution as far as your screen and graphics card keep smooth.

## Measurements used (from the hand-drawn sketch)

| | Sketch | In the model |
|---|---|---|
| Back boundary | 23 m + 18.5 ft | 28.64 m (93′ 11″) |
| North / driveway boundary | 48 m | 48.00 m |
| Road frontage | 21 m | 21.00 m |
| South boundary | 136 ft | 41.46 m (136′ 0″) |
| House front / back width | 37.5 ft / 44 ft | 11.43 m / 13.41 m (trapezoid) |
| House depth | 36.5 ft (north wall), ~11 m (south wall) | 11.13 m / 11.30 m |
| Parking strip (PCC) | 7 m × 14 m | 7.0 m wide, 14 m long |
| Back wall → rear PCC edge | 37.5 ft (south end), 19.5 ft (north end) | 10.9 m / 5.96 m |
| House ↔ south boundary wall | 18.5 ft | 5.9 m at the front corner, 4.4 m mid-wall, 2.9 m at the back corner |
| Concrete (PCC) around the house | house + PCC on the left = 52 ft | 1.2 m front strip + 11.3 m house + 3.7 m rear platform ≈ 53 ft |

The sketch gives lengths but not angles, so the corner angles come from the satellite map. As a cross-check, the house rotation
implied by your PCC distances (−6.7°) matches the roof outline in the satellite image (−4.6°). The model is within ~0.5 m of
every number above; the south-yard width varies along the house because the boundary wall is not parallel to it.

**Still estimates (about ±1 m):** positions of individual plants and small objects, the gate's position along the road
frontage, and heights (wall, balcony, ridge ≈ 7.3 m) scaled from photos. The first things worth measuring on site: gate
position along the 21 m frontage, wall/fence heights, and the big trees' positions.

Known simplifications: flat ground, no interiors, plants are procedural look-alikes (not botanical scans).

## Project layout

```
index.html           UI shell            css/app.css          styling
js/main.js           app + UI wiring     js/data.js           ← site dimensions, items, ground, tour path (edit me)
js/house.js          the villa           js/site.js           boundary walls, gates
js/plants.js         procedural plants   js/props.js           vehicles, furniture, structures, water
js/ground.js         paintable ground    js/textures.js       procedural + photo textures
js/designer.js       items, undo/redo    js/tools.js          select / place / paint / measure
js/storage.js        save / share        js/walk.js           first-person walk + guided tour
js/world.js          renderer, sky, sun  js/catalog.js        what the Add panel offers
assets/tex/          swatches cut from your photos      assets/photos/   reference photos (git-ignored)
vendor/three/        Three.js r170 (MIT), bundled        serve.py         local no-cache server
```

To change the defaults (a plant's position, a wall height, the tour path) edit **`js/data.js`** and bump `DATA_VERSION` so
browsers discard old autosaves. Positions there are written relative to the house (`H(X, Z)`) or to a boundary edge
(`P(edge, metres along, metres inside)`), so they stay consistent when dimensions are corrected.

## Credits
Built with [Three.js](https://threejs.org) (MIT).
