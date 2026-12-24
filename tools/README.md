# How the data was made

You don't need any of this to play. It is here so the files in `data/` and `people/` aren't a mystery.

- `bake_city.py` turns a dump of OpenStreetMap (`raw/ov.json`, from the Overpass API) and elevation tiles (`raw/dem.npy`) into `data/city.json` and `data/city.bin.gz`. Edges are drawn at 25 cm and stored as distance fields, so kerbs and quays stay straight. Street heights are solved together, so roads that touch agree, nothing is steeper than it should be, and every street is flat from side to side. Building heights come from the map where it has them. The rest are estimates.
- `circuit.py` joins the named streets of the race circuit into one closed lap, which `bake_city.py` lays into the map.
- `voices/` holds every spoken line in the game (`lines.py`) and the scripts that turn them into speech with Kokoro, an open source model, and then into small mp3s.
- `bake_people.py` uses Blender's Python module (`pip install bpy`) to turn Microsoft Rocketbox avatars into small `.glb` files.
- `bake_clips.py` samples the Rocketbox animations into one table of bone rotations, `people/anims.bin`.

Run them from the root of the repo with the raw files in `raw/`.
