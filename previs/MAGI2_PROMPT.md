# MAGI-2 (Higgsfield) multi-shot prompt

Settings: model `magi_2`, 22 s, 1080p, 16:9, audio on, prompt enhancement off.

References, in upload order:

| Tag | File | Role |
|---|---|---|
| `@video1` | `par4_previs_clean_1080p60.mp4` | Motion, camera, timing and blocking |
| `@image1` | Shot 1 tee frame | Look: persimmon driver, bag beside the tee |
| `@image2` | Shot 2 fairway frame | Look: iron, bag beside the lie, bunkers, creek, bridge |
| `@image3` | Shot 3 green frame | Look: putter, bag on the fringe, ocean behind |

Use the clean pass as `@video1`. The HUD pass has text and tracer lines that the model would copy.

## Prompt

```text
Photoreal live-action golf film on a par 4 coastal links at golden hour. 22 seconds, 5 beats, one golfer, one ball, one vintage leather carry bag.

REFERENCES
@video1 is a gray-box previs. Follow it exactly for camera path, lens, cuts, timing, body motion, ball path and bag handling. Replace every gray-box surface with real materials. Do not copy its low-poly shading.
@image1 sets the look of Shot 1 and the golfer's identity for the whole film.
@image2 sets the look of Shot 2.
@image3 sets the look of Shot 3.

GOLFER, same in every beat: man in his thirties, short dark brown hair, no hat, heather-gray short-sleeve polo, charcoal trousers, dark belt, black leather golf shoes, white glove on the left hand. Right-handed.

SHOT 1, 0:00-0:06, THE DRIVE. Low camera behind the golfer on a clifftop tee, match @image1. The bag lies on the grass to the left. He swings a 1980s persimmon driver: warm brown wood head, black face insert, brass screws, steel shaft. Strike at 0:02.4. He holds a high finish, club over his shoulder. The camera rushes past him, off the cliff edge and out over the ocean chasm, chasing the white ball as it climbs and falls to the fairway on the far headland. Surf breaks on the rocks below.

CARRY A, 0:06-0:08. At the tee he slides the driver into the bag, lifts the bag by its strap onto his left shoulder and walks. Whip pan at 0:07. Side-on walking shot along the coastal path, ocean behind him, bag swinging at his hip with the club heads forward.

SHOT 2, 0:08-0:14, THE APPROACH. Hard cut. Low camera behind him on the fairway, match @image2. He lowers the bag to the turf, draws an iron from it, steps to the ball and strikes at 0:11.1, a puff of turf and soil. The camera cranes up and flies forward along the ball's line, over sand bunkers, a winding tidal creek and an arched stone footbridge, toward the cliffside green. The ball lands by the flag and rolls out to 12 feet.

CARRY B, 0:14-0:16. He shoulders the bag again and walks. Whip pan at 0:15. From behind, he reaches the edge of the green, sets the bag down on the fringe and draws the putter.

SHOT 3, 0:16-0:22, THE SINGLE PUTT. Hard cut. Wide high-angle camera behind the flagstick looking back at him, match @image3. The flagstick is large on the right, he is left of center, the bag rests on the fringe behind him, the ocean horizon is beyond. He walks in, settles and strokes the putt at 0:18.5. The ball rolls toward camera, takes a slight break, slows, and drops into the cup at 0:21.2. He straightens up, calm and satisfied. The camera eases lower and closer to the cup throughout.

LIGHT LOGIC
One sun for the whole film, about 15 degrees above the ocean, always on camera right in the three shots. Warm amber key, cool blue sky fill in the shadows, thin cool rim on the shaded side. Long soft shadows fall to camera left. Carry A looks toward the sun: backlit, warm haze, glitter on the water. Color temperature drifts slightly warmer from Shot 1 to Shot 3. Subtle sun glints on the sea, no lens flare.

BAG CONTINUITY
The same bag in every beat: distressed tan canvas body, dark brown leather base, collar and straps, dual shoulder strap, one canvas side pocket, persimmon woods, irons and putter showing at the mouth.
Tee: lying on the grass. Carry A: on the left shoulder. Fairway: lying behind him. Carry B: on the left shoulder. Green: lying on the fringe, never on the putting surface.
It moves only when his hands move it. Leather creaks as the strap takes the weight, the loose strap swings with each step, the club heads rattle against each other. When it is set down it sags and settles, strap falling last.
Only the club in his hands is missing from the bag.

AUDIO CUES
Bed: steady onshore wind, distant surf, a few gulls. No music, no dialogue, no crowd.
0:00 grass rustle, slow breath. 0:02.4 deep woody persimmon crack, then ball hiss fading. 0:03-0:06 surf swells as the camera crosses the chasm.
0:06 club slides home, irons clack. 0:06.3 leather creak, strap slap. 0:07-0:08 footsteps on dry turf, club rattle on each step.
0:08.4 bag thump and settle. 0:08.9 iron drawn, steel ring. 0:11.1 crisp iron click with a turf thud. 0:11-0:13.6 wind rush rising with the crane. 0:13.6 soft thud on the green.
0:14-0:15 creak, rattle, footsteps. 0:15.4 bag set down softly.
0:16 wind drops, flag flutter close by. 0:18.5 soft putter tap. 0:18.5-0:21.2 faint roll. 0:21.2 ball rattles into the cup. 0:21.5 quiet exhale, surf.

AVOID
Hat or cap, extra people, extra balls, carts, a stand bag, bag changing color or side, clubs changing type mid-shot, on-screen text, HUD, tracer lines, grid lines, low-poly surfaces, a second sun, warped hands, a bent shaft.
```

## Rendering in segments

Cut `@video1` at the hard cuts so no segment starts mid-move.

| Segment | Previs time | Length to render | Credits |
|---|---|---|---|
| Shot 1 and bag pickup | 0:00 to 0:06.95 | 7 s | 17.5 |
| Walk, Shot 2 and Carry B | 0:06.95 to 0:16 | 9 s | 22.5 |
| Shot 3 | 0:16 to 0:22 | 6 s | 15 |

Times inside a segment prompt start again from 0:00, and image tags follow that segment's own upload order.

### Shot 1 and bag pickup, as rendered

References: `@video1` previs 0:00 to 0:06.95, `@image1` Shot 1 tee frame, `@image2` close crop of the bag from the Shot 3 frame.

```text
Photoreal live-action golf film on a clifftop coastal links at golden hour. 7 seconds, two shots with one hard cut at 0:06. One golfer, one ball, one vintage leather carry bag.

REFERENCES
@video1 is a gray-box previs. Follow it exactly for camera path, lens, framing, the cut, timing, body motion, club motion, ball path and bag handling. Replace every gray-box surface with real materials. Do not copy its low-poly shading.
@image1 sets the look of the film: the golfer's identity, hair and clothes, the persimmon driver, tee, cliffs, surf and light.
@image2 is a close-up of the bag. Copy its canvas, leather, zipped pocket, arched handle, buckled shoulder strap and clubs.

GOLFER: man in his thirties, short dark brown hair, no hat, heather-gray short-sleeve polo, charcoal trousers, dark belt, black leather golf shoes, white glove on the left hand. Right-handed.

SHOT 1, 0:00-0:06, THE DRIVE
Low camera behind the golfer on a clifftop tee. The bag lies on the grass at left with its strap looped on the turf. Two small wooden tee markers. Far headland and ocean beyond.
0:00-0:01.3 he stands at address, driver behind the ball on a short tee.
0:01.3-0:02.4 full backswing and downswing with a 1980s persimmon driver: warm brown wood head, black face insert, brass screws, steel shaft.
0:02.4 he strikes the ball. It launches high and away over the sea.
0:02.4-0:03 he turns through to a high balanced finish, club over his left shoulder, while the camera rushes forward past him.
0:03-0:06 the camera flies off the cliff edge and out over the ocean chasm in one smooth move, chasing the small white ball as it climbs, arcs and drops onto the mown green fairway on the far headland. Waves break white on dark rocks below tall sandstone cliffs. Dune grass, a sand bunker and pine trees on top.

Hard cut at 0:06.

SHOT 2, 0:06-0:07, THE PICKUP
Back on the tee, facing the ocean and the low sun. The golfer is crouched beside the bag. He slides the driver into the bag, lifts the bag by its leather strap, swings it onto his left shoulder, stands up and turns to walk. The camera whip pans left off him across grass and sea with motion blur.

LIGHT
One low warm sun, about 15 degrees above the ocean, on camera right in Shot 1. Warm amber key, cool blue sky fill in the shadows, long soft shadows to camera left. Shot 2 looks toward the sun: backlit, warm haze, glitter on the water. No lens flare.

BAG
The same bag in both shots: distressed tan waxed canvas body, saddle-brown leather base, collar and handle, wide leather shoulder strap with brass hardware, one large zipped canvas pocket, persimmon woods and steel irons showing at the mouth. It moves only when his hands move it.

AUDIO
Steady onshore wind, distant surf, a few gulls. 0:01.8 swish of the swing. 0:02.4 one deep woody persimmon crack, then the ball hissing away. 0:03-0:06 surf swells as the camera crosses the chasm. 0:06.1 club slides home, irons clack. 0:06.3 leather creak and strap slap. No music, no dialogue, no crowd.

AVOID
Hat or cap, extra people, extra balls, carts, a stand bag, a metal driver head, a second driver, on-screen text, tracer lines, grid lines, low-poly surfaces, warped hands, a bent shaft, the ball vanishing in flight.
```

### Shot 3, as rendered

References: `@video1` previs 0:16 to 0:22, `@image1` Shot 3 green frame, `@image2` Shot 1 tee frame.

```text
Photoreal live-action golf film on a clifftop coastal links green at golden hour. One continuous 6-second shot, no cuts. One golfer, one ball, one vintage leather carry bag.

REFERENCES
@video1 is a gray-box previs. Follow it exactly for camera path, lens, framing, timing, body motion, ball path and bag position. Replace every gray-box surface with real materials. Do not copy its low-poly shading.
@image1 sets the look of this shot: green, fringe, cliffs, ocean, flagstick, putter, bag and light. Ignore the cap in it.
@image2 sets the golfer's identity, hair and clothes.

GOLFER: man in his thirties, short dark brown hair, no hat, heather-gray short-sleeve polo, charcoal trousers, dark belt, black leather golf shoes, white glove on the left hand. Right-handed.

ACTION
Wide high-angle camera close behind the flagstick, looking back across the green at the golfer. The black and white striped flagstick stands large, right of center, in the hole near the camera, with a plain white flag at the top. The golfer is small, left of center, at the far side of the green. The bag lies on the fringe behind him. Grassy cliff edge, ocean and horizon beyond.
0:00-0:02 he steps away from the bag onto the green with the putter and walks to the white ball, about 12 feet from the hole.
0:02-0:02.5 he settles over the ball, both hands on the grip, and takes a short smooth backstroke.
0:02.5 he strokes the putt. The ball rolls across the green toward the camera, takes a slight break, and slows down.
0:05.2 the ball drops into the hole beside the flagstick and stays there.
0:05.2-0:06 he straightens up, calm and quietly satisfied.
The camera eases lower and closer to the hole throughout, in one smooth move.

LIGHT
Low warm sun on camera right, about 15 degrees above the ocean. Warm amber key, cool blue sky fill in the shadows. Long soft shadows of the golfer and flagstick fall to camera left. Subtle glints on the sea, no lens flare.

BAG
Distressed tan canvas body, dark brown leather base, collar and straps, one canvas side pocket, persimmon woods and irons showing at the mouth. It lies still on the fringe for the whole shot, never on the putting surface.

AUDIO
Steady light onshore wind, distant surf, a few gulls, flag flutter close by. 0:00-0:02 soft footsteps on grass. 0:02.5 soft putter tap. 0:02.5-0:05.2 faint ball roll. 0:05.2 ball rattles into the cup. 0:05.6 quiet exhale. No music, no dialogue, no crowd.

AVOID
Hat or cap, extra people, extra balls, carts, a stand bag, a second flagstick, cuts, on-screen text, tracer lines, grid lines, low-poly surfaces, warped hands, a bent putter shaft, the ball missing or jumping out of the hole.
```
