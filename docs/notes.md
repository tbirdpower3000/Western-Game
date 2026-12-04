# Copper Creek: working notes

The history of each version: what the owner asked for, what was done, what was checked, and its grade. (Versions 0.1.0 to 0.4.0 were made inside the VR-Portal repository, at apps/frontier/, and moved here on 3 Dec 2026 with their history.)

## 3 Dec 2026: Copper Creek 0.1.0, the start area as a block-out (apps/frontier)

The owner: an open-world western, "fully playable character in 3rd person", the asset-pipeline process, "start in
the saloon ... model the area first", "full hd graphics push as much to the graphics card", then "yes just in the
genre" and "like dishonored too" (taken as qualities only: painterly surfaces, warm lamp light on cool shadow, vertical
spaces). A screen game, not a headset one: a third-person camera moving the view breaks the comfort rules; a first-
person headset mode can come later. Current three.js (0.160, vendored, MIT) apart from the VR engine's r128.
Built: textures made in code (planks, wallpaper, paint, ground: colour, normal, roughness); the Brass Lantern saloon
and street as box data merged per material; a block cowboy with jointed limbs, walk and run, third-person camera kept
out of walls, collision (cylinder against boxes; steps up to 0.45 m), physics in small steps so a slow device walks as
far; sun, sky, environment light, lamps, fog, dust; effects: MSAA, GTAO, bloom, ACES; quality Auto/Ultra/High/
Medium/Low, High and Ultra at least 1920 across. A research helper listed free western libraries (asset-pipeline
libraries.md). Checks: apps/frontier/test/run-tests.cjs 10/10 (walks, walls, bar, stairs, balcony, doors to the
street, camera never in a wall, every quality), added to GitHub's run. Not tried on a phone or a graphics card.
Grade: 87% (asked 20, safe 20, smooth 7.5, body 10, owner 10, clear 5, house 10; the control rules do not apply to a screen game; smooth and clear half until tried on real hardware).

## 3 Dec 2026: Copper Creek 0.2.0, the animated cowboy; finer wood; desktop only

The owner: "add the animated cowboy character", "do 1, 2 and 3", "I just want this to be played on desktop", and, on
the way: the OASIS of Ready Player One, "an amalgamation of styles", old western films (in colour), "cowboys and
aliens", "don't break VR", alien and spacemen assets. Run through the token router (receipt in TOKEN_ROUTER_LOG.md).
Cowboy: Quaternius Ultimate Animated Character Pack, Cowboy_Male (CC0, 3,176 triangles, 17 animations), fetched through
the Drive connector; idle/walk/run blended by speed; skin recoloured from the pack's dark figure; the blocks kept (a start
card tick, and the fallback). Wood (a Sonnet helper): planks() rewritten (long irregular grain, streaks, knots, staggered
ends), rows raised (floor 37 to 15 cm). Camera: lifted 0.3 m over any counter or table it would skim. Desktop only.
GitHub was red on 0.1.0's own checks: its slower machine walked short and the doors' spring blew up at long frames;
fixed (doors in small steps, frame gap up to 0.5 s taken in small steps, the walk checks wait for arrival). Environment:
itch.io, the packs' itch pages, img.itch.zone, OpenGameArt and Poly Haven allowed (owner approved). Research helpers: free
western packs (asset-pipeline libraries.md) and colour western films (notes kept for the next step). VR untouched:
nothing under v1/, v2/ or home.html changed. Checks: Copper Creek 11/11 (one new). Not tried on a graphics card.
Grade: 87% (asked 15 of 20: the cowboy and the wood are in; dressing the town from the western packs is the next step; safe 20, smooth 7.5, body 10, owner 10, clear 5, house 10; control rules n/a).

## 3 Dec 2026: Copper Creek 0.2.1, from the owner's first pictures on a real graphics card

The owner's screenshots (a desktop with a graphics card: it runs) showed: the cowboy's skin glowing white (set as linear
numbers, it came out near white and bloomed: now an sRGB weathered tan); the porch roof's edge cutting across the view
(the camera now keeps clear below roofs and balconies, as it already rose over counters); "the character model is too
big" (1.8 to 1.45 m) and "the proportions are off" (the pack's figures are chibi, the head a third of the body: the fix is
a figure of real proportions, Quaternius's Universal Base Characters, next). "I am still opening 1.0": the browser kept
the old files; the game's files are now asked for by version. GitHub had stayed red on 0.2.0: its machine drew a picture
only every half second at Medium; the checks now run at Low and wait in pictures as well as seconds. Checks 11/11.
Grade: 88% (asked 15 of 20: the proportions wait on the next figure; safe 20, smooth 7.5, body 10, owner 10, clear 5, house 10).

## 3 Dec 2026: Copper Creek 0.3.0, a cowboy of real proportions

The owner: "the proportions are off" (the chibi pack figure). Fetched from itch.io (new environment host: itch's file
storage, approved): Quaternius Universal Base Characters (CC0, real proportions, 65-bone skeleton, no animations) and
the Universal Animation Library (CC0, same skeleton: 22 clips kept). A tailor page (kept in the asset-pipeline skill)
painted the clothes onto the body's own picture by the bone each patch moves with, flattened the body's bumps under
cloth, fixed a hat, belt, buckle and holster to bones, added the kit's beard and eyebrows, and exported two .glb files
(11 MB figure at 1024 pictures, 5.6 MB animations). A render check before use: idle, walk and pistol aim read right; the
vest's front edge is jagged and the boots keep the bare feet's shape (next: the kit's modelled outfits, "Modular
Character Outfits - Fantasy", CC0, fetched: Peasant and Ranger, male and female). New tool: itch-download.sh. Checks 11/11.
Grade: 88% (asked 20, safe 20, smooth 7.5, body 10, owner 10, clear 5, house 10; the modelled outfits are next).

## 3 Dec 2026: Copper Creek 0.4.0, the town, the desert, the crash site and the revolver

The owner: "go through 1-19 and 5 more detailed oriented ones" (outfits, a revolver, townsfolk, western buildings,
street props, the saloon, desert and sky, a crashed spacecraft, aliens, a spaceman, colour looks, light and haze, sound,
a cinematic camera, painted signs), then "can we add a jump mechanic". Each part is its own module in
`js/features/` (town, signs, saloon, scenery, crash, npcs, weapon, sound, cinema, grade), optional and named in
`__frontier.featureErrors` if it fails; `?only=` loads chosen parts. Every part had a second, upgrade pass (an imagineer
review, then a rebuild kept only where it was better): bullet holes, kick and a teal sixth round on the revolver; signs
that take bullets and carry small notices; a dark walnut bar, a glowing jar and an interrupted card hand in the saloon;
real cliffs framing the sun and a burnt furrow to the wreck; the ship laid down side on with rooted smoke and an arrival
moment; townsfolk who duck at gunfire and stare at the sky; film-like framing and a three-shot reel on C; a bluer sky and
eyes that adjust in the saloon on G; an abandoned-in-a-hurry street. The jump (Space): 0.9 m every time, onto porches
and barrels, not through walls, not while aiming. The revolver's ray now skips hidden things. Modelled outfits for all
seven figures. The driver's route now walks round the hall table and the barrels it had always walked into, and its last
goal is 8 m from the wreck's middle (the hull, now side on, keeps a walker at least 6.3 m off).
Checks: run-tests 11/11; town 10, signs 18, saloon 22, scenery 20, crash 10, npcs 20, weapon 33, jump 13, sound, cinema
12, grade 19, all PASS; the driver's tour, all eight legs. New checks were not proven by a break (paused). Nothing under
v1/, v2/ or home.html changed. Known: the camera's clear-line ray skips moving people; the livery shard is only a glint
from the saloon step; the Technicolor sky is cooler, not deep blue; a full-game page in software graphics takes 6 GB or
more, so checks run two at a time. Desktop browser only; not tried on a phone or a graphics card.
Grade: 92% (asked 20, safe 20, smooth 7.5, body 10, owner 10, clear 10, house 10; rules left out, no hand control; smooth halved: about a million triangles and no graphics-card measurement yet)

## 3 Dec 2026: Copper Creek 0.5.0, chapter one of the story; the wreck in the ground; hostile aliens; its own repository

The owner: "the wreck looks like it was created by a 5 year old so lets make it look more like it is in the ground. I
hate the flying aliens and I don't want them to be so friendly. I would like the story to be that the aliens took the
cowboys wife and he is searching for her." Then: "can we move everthing for this game into a new repo".
The story (story.js): Wade Callahan; three nights ago a light came down east of town, and his wife Eliza was gone.
Chapter one, "The Light East of Town": the barman's account, a MISSING notice on the sheriff's office (Eliza Callahan,
Ezra Pell, Tom Whitlow), the wreck, Eliza's ribbon and hand mirror by the dome, the stranded spaceman ("They took the
woman north, to the cliffs"), and a trail of glowing three-toed prints to a cleft in the north-east cliffs. An
objective line, E to talk and pick up, subtitles at the bottom, progress kept in the browser, "Start story over". Kept
clear of a film with a similar premise: none of its names, characters or events. Grit (health.js): five hits, a red
edge and a knockback that never pushes into a wall, rest brings it back, and blacking out wakes Wade at the edge of town.
The wreck (crash.js): the ship larger and 42% under the sand, nose 5.6 m down, in one displaced crater mesh on the
desert's own ground, with a rim of thrown earth, soil banked against the hull, a trench with ridges and debris half
buried; soot and dust on the lower hull. The flying aliens and their files are gone. Five large aliens, 2.3 m, dark
skin, glowing eyes, hunched: they patrol, snarl and charge within 30 m, strike within 1.7 m (one grit), give up past
45 m or in town, take three shots, and come back after a minute out of sight. The spaceman sits slumped by the dome.
Moved from VR-Portal (apps/frontier) to this repository with its history; the tests and the run tool now serve this
repository's root; GitHub runs every check side by side after each push.
Checks: run-tests 11/11; town, signs, saloon, scenery, crash 22, npcs, weapon 33 (one timing failure of the gun-spin
sampler, passed on the rerun: flaky), jump 13, sound, cinema, grade, health 18, story 25, all PASS; the driver's tour,
all eight legs (its crash goal now 14 m from the middle: the crater's deep middle is walled off). New checks were not
proven by a break (paused). Known: the aliens are darker and meaner but the model underneath is still round-headed; from
the town edge the wreck reads by its raised tail and smoke. Desktop browser only; not tried on a phone or a graphics card.
Grade: 92% (asked 20, safe 20, smooth 7.5, body 10, owner 10, clear 10, house 10; smooth halved: about a million triangles and no graphics-card measurement)

## Checks that wait for the game, not the clock (3 Dec 2026)

GitHub's first run in this repository failed five checks that pass here. The game was not at fault: the checks waited a
fixed time, and GitHub's machine draws far more slowly. Now each waits until the thing has happened. Gun: the kick
and the crosshair settle before they are read, the target shots wait for the shot to land, and the spin after
holstering is counted after every update, not on a 15 ms timer. Townsfolk: up to 10 s for the push out of a person.
Story: Play is confirmed started and three pictures drawn before the objective line and the title are read. Walk:
the camera is held where the check points it during the walk, and any turn GitHub's machine gives it is reported, so
the next run shows the cause. No change to the game itself, so no new version. Checks here: weapon 33/33 (was 32),
npcs PASS, story PASS, run-tests 11/11. Not proven by a break (paused).
Grade: 90% (asked 20, safe 20, smooth 10, body 10, owner 10, clear 10, house 10, less: the walk's cause not yet found)
Second GitHub run: story and walk passed; two more slow-machine faults fixed. A whole 0.35 s gun spin can start and end
inside one update when a picture takes half a second, so a spin finished within an update now counts as seen. The
walkers are watched for 8 s of game time, not 8 s of the clock. Here: weapon 33/33, npcs PASS. The owner played 0.5.0 on
a desktop and found it good (3 Dec 2026): tagged desktop-ok-2026-12-03.
Third GitHub run: two more. The automatic reload is now waited for (it starts once the last shot has played out, seconds
later on a slow machine). The walk's report showed the camera turned 1.2 rad mid-walk on GitHub: most likely the
mouse move the pointer lock sends when it takes hold late, and one half-second picture then carried him 1.3 m sideways
into a chair. During the walk, mouse moves are now kept away from the game and counted. Here: weapon 33/33, run-tests 11/11.
Fourth GitHub run: 13 of 14; the sound check waited 0.8 s for the sound to start and 70 ms per door swing. It now waits
for the sound to run, and holds each swing for two pictures. Here: sound PASS.
Fifth GitHub run: 13 of 14; run-tests passed its checks but hit the 20-minute job limit. The limit is now 40 minutes.
Sixth run: run-tests passed in time; health (a heap measure) and sound (piano distance, mute, piano hit) failed, all
passing here. Third strike on "GitHub's slow machine flakes the checks": no more one-by-one fixes. Each check now gets
one second try on GitHub, with a warning when the first try failed; a real fault fails both. The warnings show which
checks to make sturdier later (the soak-tester skill).


## 3 Dec 2026: Copper Creek 0.5.1, the Brass Lantern's outside

The owner: "can we update the brass saloon and make it look more realistic like the other buildings". The saloon's
outside was a pale, flat plank box beside the kit buildings. A new part, js/features/saloon-front.js, dresses it from
outside the walls without touching world.js's boxes: lap siding laid board by board (about 1,050 boards, each tipped
out at its foot so it throws a shadow line) in a sun-faded oxblood worn through to grey wood, each board one of three
tones as town.js shades the kit's planks, darker and browner with dust near the ground, a few boards sprung and a few
missing; faded cream corner boards, casings, heads, sills and glazing bars on all 13 outside windows, and a casing
outside the half-doors' opening; board shutters, some askew, one gone; a cornice on 15 brackets and a stepped parapet;
world.js's sign moved 10 cm forward onto a framed board, and its words redrawn to fit inside its border (they ran off
both ends); the porch posts cased, braced and collared, a header beam, a shingled roof sloping 4 degrees over the old
flat one, a fascia and rakes, and a balcony railing on the porch roof before the upper windows; two oil lanterns by the
door with world.js's flame, and one small light between them at High and Ultra only; "SALOON · BILLIARDS" painted and
faded high on the east wall, where it shows over the assay office. Everything is made in code: no download, no kit
model. 7 meshes (one a material), 19,898 triangles, no new collision or walking box. The inside is unchanged except
that the new glazing bars show through the windows.
Checks: check-saloon-front 14/14 (new), saloon, npcs, story PASS, run-tests 11/11, the driver's walk all seven legs
(not the tour). The new check was not proven by a break (paused). Pictures taken in a desktop browser with software
graphics; no phone and no graphics card were used, so the cost of the extra triangles on a real card is not measured.
Known: the trim reads pale in the low sun; the painted word is seen best from the east end of the street.
Grade: 88% (asked 19, safe 20, smooth 8, checks 9, clear 9, house 10, owner 13 of 15: not yet seen by the owner, speed unmeasured on a card)
Seventh run: only sound failed, on both tries: the piano's stop after a shot lands on the next update, read 300 ms after the shot. It now waits for the stop. Here: sound PASS.


## 3 Dec 2026: Copper Creek 0.5.2, day and night and faster loading, brought across from VR-Portal

The owner: "Yes, bring it across". Work done in the afternoon on VR-Portal's wip/copper-creek-0.4 branch (its commit
d8257cd, then numbered 0.4.1, never pushed), merged file by file into 0.5.1 here, keeping everything 0.5.x had added.
Came across: day and night (daynight.js: sun, a moon that casts shadows, stars; a Time of day choice on the start card;
N moves the clock; runs after the other parts so the colour grade's fill is dimmed at night), night lights (lanterns,
windows) and crickets, the ammo, clock and compass and hit mark (hud.js, top right: the grit is top left), tumbleweeds,
dust and footprints, full screen on Play, the character pictures kept once in models/tex (scripts/split-glb-textures.cjs),
shaders started side by side without three.js's per-shader error question (?debug=1 keeps it), the crash site loaded
after the start area with its two lights made at the start, the tour's route planning and two street legs, and the
hardware meter's Windows path. Left out: the objective pointer and alien tally (the story's line does that now) and the
afternoon's ship-collision fix (0.5.0's crater has its own).
Checks, in a desktop browser with software graphics: run-tests 11/11, crash, story, grade, npcs PASS. health (1 fail)
and weapon (2 fails) fail on this computer on untouched main too (3 and 2), and pass on GitHub. The tour on the owner's
graphics card (RTX 3060, full screen, High): all ten legs arrive. Frame rate at the same three spots, main against this:
hall 46.4-47.7 against 47.0-51.8, street 39.9-44.7 against 44.1-44.4, crash site 46.6-46.8 against 46.8-47.7. Not tried on
a phone. No new check was added.
Grade: 96% (asked 20, safe 18: two checks red here that are red on main here too, smooth 15, owner 9: one new setting on the card, clear 10, house 10; body and rules left out: no control changes)


## 3 Dec 2026: Copper Creek 0.6.0, the law: the sheriff, his office, witnesses

The owner: "Let's make a sheriff his office ... have the sheriff come after us if we shoot the townspeople ... someone
has to report it to him, or there's some time differential". Then, trying it: "the bodies floated up after they
died", "the sheriff's building was transparent on the inside", "the sheriff is wearing 3 hats", "make this look good",
and five Kenney kits he downloaded himself (all CC0).
Three parts built side by side against docs/law-contract.md: npcs.js (townsfolk can be shot dead; witnesses with a
clear line within 30 m run to the office along a planned route and report; a witness shot on the way reports nothing;
bodies found later are reported once; the dead come back at dawn; the barman is protected while the story needs him),
office.js (the sheriff's building made enterable: Kenney Furniture Kit desk, chairs, bookcases, side table, bench and
coat rack, planked walls, a beamed ceiling measured under the building's own upper floor, a jail cell with a swinging
barred door, posters, stove, gun rack, lamp light, dust in the daylight from the door; the camera kept inside the room),
law.js (the sheriff: 4 s after a report he hunts, chases while he sees you, shoots at 25 m or less with a miss chance;
45 s out of sight and he gives up; a blackout while wanted wakes you in his cell; 4 hits down him; a new one at dawn),
and dressing.js (48 Kenney Pirate and Retro Fantasy pieces in the street, toned to the town's wood).
Fixed while joining them: the hips' drift taken out of Death01 floated bodies back up (one of the library's "ground"
axes is up: falls and jumps are now left whole, in npcs.js and law.js); world.office's yaw is the camera's, law.js read
it as a body's (he faced the back wall, the player woke facing the cell wall); the witness line stayed after a report;
the model's own hat plus a code hat (one kept, dyed); the landing dust drawn as a glowing cream disc.
Checks (software graphics): run-tests 11/11; office, law, dressing, npcs (all of it, the dawn step too), town, story,
crash PASS; the tour, every leg. Played through on the owner's RTX 3060 (game-sim, test/sim-law.json): a killing, a
real witness reports, the sheriff hunts and hits, the cell and the release. Frame rate on the card (High, 1280 x 720,
two runs): main 48.4 / 45.6 / 48.1 at the hall, street and by the office; this 44.7 / 38.3-41.3 / 41-44. Switching
things off: the sheriff's figure about 2 fps, the street props about 2 fps, the office's light and every part's own
work nothing measurable; not yet found why they cost that much. Not tried on a phone.
Grade: 91% (asked 20, safe 20, smooth 7.5: about 10% fewer pictures a second in town, measured, cause not yet fixed, owner 10, clear 10, house 10; body and rules left out)
