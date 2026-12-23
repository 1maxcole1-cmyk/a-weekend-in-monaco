# A Weekend in Monaco

A small open world that runs in your browser. Real streets, real harbor, no missions. Get a coffee and go for a swim.

**[Play it here](https://1maxcole1-cmyk.github.io/a-weekend-in-monaco/)** (a laptop or desktop works best)

![The harbor from above the quay](media/harbor.jpg)

| | |
|---|---|
| ![Terraces on the promenade](media/promenade.jpg) | ![The fair after dark](media/night.jpg) |
| ![Boulevard Albert 1er](media/street.jpg) | ![Casino Square at night](media/casino.jpg) |
| ![On the big wheel at sunset](media/wheel.jpg) | ![Swimming in the harbor](media/swim.jpg) |

## What you can do

- Walk, jog or sprint along the promenade, down to the port and up to Casino Square
- Order at Le Petit Quai, carry your drink to a table and finish it
- Jump off any quay and swim around the yachts, or use the big pool
- Ride the big wheel at the fair
- Stay out. It starts on Friday afternoon, the sun sets around 8:40, and then the lights come on

| Key | |
|---|---|
| W A S D | Walk |
| Shift | Run |
| Mouse | Look around |
| Space | Jump |
| E | Do things |
| Hold T | Speed up time |

Red dots on the map show where to go for each thing on your list. There are touch controls too.

## How it works

The city is built from map data when the page loads. There are no 3D models of buildings, cars or boats in this repo. Code makes all of them.

- **The map.** 3,293 building footprints, plus every road, pier, pool and bench around the harbor, come from OpenStreetMap. The hills come from real elevation data.
- **The ground.** Roads, pavements and quays are stored as distance fields, then cut into clean edges with real kerbs. The same fields handle collisions, so there is no physics engine.
- **The buildings.** The blocks around you are built as you walk: windows with rooms behind them, shutters, iron balconies, arches and shop fronts, in three styles that match the part of town. Everything further away gets its windows from a shader.
- **The traffic.** 46 cars, vans, scooters and buses follow the real road network, keep right, slow down for corners, and stop for each other, for people crossing and for you.
- **The sky.** Sunlight is scattered through the air on the graphics card for wherever the sun is, with clouds on top, so sunset colors aren't painted in. The city is lit by that same sky. At night only the nearest 22 street lamps are real lights. The rest are cheap fakes.
- **The sea.** A second camera films the city upside down so it reflects in the water. Ripples and foam follow you when you swim.
- **The people.** A small animation system blends walking, jogging, sitting and drinking, and keeps feet in step when the speed changes. The swimming is done in code. The people and their movements are the only ready-made models.
- **The sound.** Made live with Web Audio. There are no sound files.

It runs on [PlayCanvas](https://playcanvas.com). There is no build step.

```
npx serve .
```

## Next

A car or a boat you can drive, shops you can walk into, and a hotel suite.

## Credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the ODbL
- Elevation: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), by Mapzen and its [sources](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- People and their movements: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT)
- Surface textures: [Poly Haven](https://polyhaven.com) (CC0)
- Engine: [PlayCanvas](https://github.com/playcanvas/engine) (MIT)

Building heights are partly estimates, and the café is made up. Code is MIT licensed. Built by [Maddox Cole](https://github.com/1maxcole1-cmyk) with help from Claude.
