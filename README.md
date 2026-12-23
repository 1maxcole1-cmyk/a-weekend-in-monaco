# A Weekend in Monaco

A small open world that runs in your browser. Real streets, real harbor, no missions. Get a coffee and go for a swim.

**[Play it here](https://1maxcole1-cmyk.github.io/a-weekend-in-monaco/)** (a laptop or desktop works best)

![Walking along the harbor](media/harbor.jpg)

| | |
|---|---|
| ![Coffee at Le Petit Quai](media/coffee.jpg) | ![Swimming in the harbor](media/swim.jpg) |

## What you can do

- Walk or run around the port, the jetty and up to Casino Square
- Order at Le Petit Quai, carry your drink to a table and finish it
- Jump off any quay and swim around the yachts, or use the big pool

| Key | |
|---|---|
| W A S D | Walk |
| Shift | Run |
| Mouse | Look around |
| Space | Jump |
| E | Do things |

Red dots on the map show where to go for each thing on your list. There are touch controls too.

## How it works

The city is built from map data when the page loads. There are no 3D models of buildings, cars or boats in this repo.

- **The map.** 3,293 building footprints, plus every road, pier, pool and bench around the harbor, come from OpenStreetMap. The hills come from real elevation data.
- **The ground.** Roads, pavements and quays are stored as distance fields, then cut into clean edges with real kerbs. The same fields handle collisions, so there is no physics engine.
- **The buildings.** Streets you are likely to walk get real windows, shutters, balconies and shop fronts. Everything further away gets its windows from a shader.
- **The sea.** A second camera films the city upside down so it reflects in the water. Ripples and foam follow you when you swim.
- **The people.** A small animation system blends walking, sitting and drinking. The swimming is done in code.
- **The sound.** Made live with Web Audio. There are no sound files.

It runs on [PlayCanvas](https://playcanvas.com). There is no build step.

```
npx serve .
```

## Next

Shops, a hotel suite, something with an engine, and a clock that takes you from Friday night to Sunday.

## Credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the ODbL
- Elevation: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), by Mapzen and its [sources](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- People and their movements: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT)
- Surface textures: [Poly Haven](https://polyhaven.com) (CC0)
- Engine: [PlayCanvas](https://github.com/playcanvas/engine) (MIT)

Building heights are partly estimates, and the café is made up. Code is MIT licensed. Built by [Maddox Cole](https://github.com/1maxcole1-cmyk) with help from Claude.
