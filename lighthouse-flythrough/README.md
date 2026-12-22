# Lighthouse island: a 12-second dusk flythrough

Three.js scene rendered offline, frame by frame, in headless Chromium and encoded to 1920×1080, 30 fps H.264.

| File | What it is |
|---|---|
| `final/lighthouse_flythrough.mp4` | Finished film with sound |
| `final/lighthouse_flythrough_silent.mp4` | Same picture, no audio (made by `npm run encode`, not stored in the repository) |
| `final/keyframes/` | Stills at 2 s, 6 s and 10 s |

## Explainer page

`site/` holds the web page that shows the film with its prompt and source pictures. It runs as the Cloudflare Worker `lighthouse-flythrough`.

```bash
python3 site/build.py                      # index.src.html + data.json → public/
node site/serve.mjs                        # local preview on http://127.0.0.1:8791
node site/deploy.mjs ACCOUNT_ID --update   # publish changes
```

## Rebuild the film

```bash
npm install
npm run dem      # contour sketch → elevation model (Python: numpy, scipy, pillow)
npm run world    # elevation model → rock mesh, grass, shrubs, boulders (about 15 s)
npm run stills   # the three check frames, into out/keyframes
npm run render   # all 360 frames, into out/frames; skips frames already there
npm run encode   # MP4 without sound
```

To add the sound, put the six library clips in `sfx/`, then:

```bash
python3 tools/mix_audio.py sfx out/mix.wav && bash tools/encode.sh out/mix.wav
```

Every look and motion setting is in the `CONFIG` block at the top of `src/main.js`, with the camera path (`KEYS`) just below it.
Sound timing and levels are in the `CONFIG` block of `tools/mix_audio.py`.

## Layout decisions

- **The terrain comes from the contour sketch, not the grayscale heightmap.** The two show different islands: the heightmap
  has its peak in the north-east and a different coastline, so using it would have broken the contour map's lighthouse, cliff
  and camera positions. The sketch's coastline and contours are traced and solved into a smooth elevation model.
- **The summit is 85 m.** The contour map says 100 m and the cross-section says EL. 85 m, so sketch heights are scaled by 0.85.
- **The key light** follows the sketch's SUN arrow (azimuth 294°), 5.5° above the horizon.

## How a frame is made

Each frame averages 10 jittered sub-frames, which supplies the anti-aliasing, motion blur, soft shadow edges and smooth fog.
The sea is a three-band FFT ocean whose foam follows a distance-to-shore field. The fog bank is ray-marched.
The beam is a soft-edged volume summed along each view ray, and it makes one full turn over the 12 seconds.

## Sound

Six recordings from the Epidemic Sound library in Higgsfield. The raw clips are licensed for use in the film, not for redistribution, so they are not in this repository.

| Name in `sfx/` | Library title |
|---|---|
| `cliff.mp3` | Strong Waves Splashing Against High Rocky Cliff 01 |
| `wind.mp3` | Low Wind Cliff Valley, Gusts, Rocks |
| `gulls.mp3` | Seagulls, Sparse, Distant Boats, Wind in Leaves |
| `whoosh.mp3` | Low Sub Cinematic 02 |
| `horn.mp3` | Distant Big Transatlantic Ship |
| `drone.mp3` | Designed Drone, Dark, Eerie, Ethereal, Haunted, Distant, Hazy |
