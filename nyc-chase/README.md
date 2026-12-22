# NYC chase, scene 14B

A 15-second, 1920x1080, 30 fps car chase through a Chinatown / Lower Manhattan street grid.
Everything is procedural: a Blender (`bpy`) scene path-traced with Cycles on the CPU, plus a small C++
volumetric pass for tire smoke, steam, sparks and haze. No downloaded models or textures.

- `nyc_chase_scene14B.mp4`: the finished film (H.264, `yuv420p`, 450 frames, no audio)
- `nyc_chase_scene14B_sound.mp4`: the same picture with stereo sound effects (AAC)
- `site/`: the explainer page (film, prompt, source pictures), live at https://nycchase.david-e1a.workers.dev/. Edit `site/src/template.html`, `site/public/style.css` or `site/public/app.js`, then run `python build.py && python deploy.py` in `site/`
- `sound/`: builds the sound from the animation's own motion and event times; the licensed recordings it needs are listed in `sound/mix.py` and are not in the repo
- `keyframes/`: check frames at t = 2.0, 5.5, 9.0 and 13.5 s

## Re-rendering

Needs `g++` with OpenMP, `ffmpeg`, and a CJK font for the shop signs.

```bash
pip install -r requirements.txt
python chase.py build        # city, cars and choreography -> .cache/chase.blend  (about 1 min)
python check_clipping.py     # overlap test on all 450 frames, exits 0 when clean
python chase.py keyframes    # the four check frames -> .cache/frames
python chase.py render       # EXR colour + depth plates, resumable  (about 15 s a frame on 4 cores)
python chase.py fx           # smoke, sparks, haze, grade -> PNG  (about 2 s a frame)
python chase.py encode       # MP4
```

For a quick look, add `--scale .25 --samples 3 --plates /tmp/p --out /tmp/o` and a `--frames` list.
`render` skips frames whose plate already exists, so empty the plates folder after changing the scene.

## Tuning

All the dials are in `CONFIG` at the top of `chase.py`.

| Dial | Effect | Re-run from |
| --- | --- | --- |
| `CHASE_SPEED`, `DRIFT_ANGLE`, `JUMP_SCALE`, `BODY_ROLL`, `NOSE_DIVE` | vehicle motion | `build` |
| `CAM_CUTS`, `CAM_SHAKE` | shot timing and handheld shake | `build` |
| `SPARK_COUNT` | spark bursts and the light they cast | `build` |
| `SUN_*`, `SKY_STRENGTH` | light | `build` |
| `SMOKE_DENSITY`, `STEAM_DENSITY`, `HAZE`, `EXPOSURE` | atmosphere and grade | `fx` |

The choreography is timed for `CHASE_SPEED` 1.0 and the default cuts. After changing any motion or timing dial,
run `check_clipping.py` before rendering.

## Files

| File | Role |
| --- | --- |
| `chase.py` | `CONFIG`, scene assembly, render settings, command line |
| `choreo.py` | street grid, driving paths, suspension model, traffic, cones, cameras |
| `cars.py`, `city.py`, `textures.py`, `meshkit.py` | procedural models and materials |
| `fx_sim.py` | smoke, steam and spark emission tied to the vehicle motion |
| `fx.cpp`, `fx.py` | volumetric compositor, lens and grade |
| `check_clipping.py` | vehicle, camera and cone overlap test |
