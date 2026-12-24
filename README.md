# A Weekend in Monaco

An open world that runs in your browser. You're a race driver, it's Friday, and the race is on Sunday. Until then the town is yours.

**[Play it here](https://1maxcole1-cmyk.github.io/a-weekend-in-monaco/)** (a laptop or desktop works best)

![The harbor from above the quay](media/harbor.jpg)

| | |
|---|---|
| ![Racing down to the harbor](media/race.jpg) | ![The run to the hairpin exit](media/hairpin.jpg) |
| ![Le Grand Salon](media/salon.jpg) | ![A wooden speedboat in the harbor](media/boat.jpg) |
| ![The grid](media/grid.jpg) | ![The fair after dark](media/night.jpg) |
| ![Terraces on the promenade](media/promenade.jpg) | ![On the big wheel at sunset](media/wheel.jpg) |

## What you can do

- **Drive.** Your own red GT, a row of supercars outside the casino, bikes to rent, a wooden speedboat, or a big white yacht
- **Shop.** Five shops you can walk into: clothes, watches, bags and two car showrooms. What you buy, you wear or drive
- **Eat.** Get a table at Le Grand Salon, or take a coffee outside at Le Petit Quai
- **Talk.** 199 recorded lines. Fans, tourists, your engineer, the doorman, and a rival who still has your front wing
- **Get hurt.** Step in front of a car or hit a wall hard enough and you'll limp. Bad enough, and the medics come
- **Race.** Three laps of the real circuit against nineteen others, with a commentator. Talk to your engineer at the first garage, or sleep until race day at Hotel Aurelia
- Swim, ride the big wheel, or stay out until the lights come on

| Key | |
|---|---|
| W A S D | Walk, drive |
| Shift | Run |
| Mouse | Look around |
| Space | Jump, handbrake |
| E | Talk, buy, get in |
| Hold T | Speed up time |
| H, C, R | In the race: driving help, camera, back on the road |

There are touch controls too.

## How it works

The city is built from map data when the page loads. There are no 3D models of buildings, cars, boats or shops in this repo. Code makes all of them.

- **The map.** 3,293 building footprints, plus every road, pier, pool and bench around the harbor, come from OpenStreetMap. The hills come from real elevation data.
- **The ground.** Roads, pavements and quays are stored as distance fields, then cut into clean edges with real kerbs. The same fields handle collisions, so there is no physics engine.
- **The buildings.** The blocks around you are built as you walk: windows with rooms behind them, shutters, iron balconies, arches and shop fronts, in three styles that match the part of town. Everything further away gets its windows from a shader.
- **The circuit.** The 3.3 km lap is joined up from the real streets, then barriers, kerbs, grandstands, pits and the tunnel are built along it. The other drivers follow a racing line that is worked out when the page loads, along with how fast each metre of it can be taken.
- **The traffic.** 46 cars, vans, scooters and buses follow the real road network, keep right, slow down for corners, and stop for each other, for people crossing and for you.
- **The sky.** Sunlight is scattered through the air on the graphics card for wherever the sun is, with clouds on top, so sunset colors aren't painted in. The city is lit by that same sky. At night only the nearest 22 street lamps are real lights. The rest are cheap fakes.
- **The sea.** A second camera films the city upside down so it reflects in the water. Ripples and foam follow you when you swim.
- **The people.** A small animation system blends walking, jogging, sitting and drinking, and keeps feet in step when the speed changes. The swimming is done in code. The people and their movements are the only ready-made models.
- **The sound.** Engines, sea, footsteps and the pianist are made live with Web Audio. The voices are recordings of an open source speech model. The commentator is an original voice, not a copy of anyone.
- **The clothes.** Buying a dinner jacket repaints the cloth in your character's texture, so the folds stay.

It runs on [PlayCanvas](https://playcanvas.com). There is no build step.

```
npx serve .
```

## Next

A yacht you can walk around on, tables to play at in the casino, and more places to eat.

## Credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the ODbL
- Elevation: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), by Mapzen and its [sources](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- People and their movements: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT)
- Voices: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), run with [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)
- Surface textures: [Poly Haven](https://polyhaven.com) (CC0)
- Engine: [PlayCanvas](https://github.com/playcanvas/engine) (MIT)

Building heights are partly estimates, and every shop, brand, team and driver is made up. This is a fan project with no link to any racing series. Code is MIT licensed. Built by [Maddox Cole](https://github.com/1maxcole1-cmyk) with help from Claude.
