# Copper Creek

An open-world western in the browser, in third person, for a computer with a keyboard and mouse. An original game in
the western genre: its town, people and story are its own.

**Play:** https://tbirdpower3000.github.io/Western-Game/ (from VR Portal: https://tbirdpower3000.github.io/VR-Portal/)

**Status:** version 0.6.0: the first chapter of the story, through a day and a night. You are Wade Callahan; three nights ago a light came down
east of town, and in the morning your wife Eliza was gone. The Brass Lantern saloon, a town street with real buildings,
signs and townsfolk, and a desert with a crashed spacecraft guarded by hostile aliens. A desktop
game, for a keyboard and mouse. Checked in a desktop browser; not yet tried on a phone or a graphics card.

## Play

- Computer: W A S D to move, Shift to run, Space to jump, the mouse to look (click the view to hold it), the wheel to
  come closer. Play goes full screen; Esc leaves it and shows the start card.
- The revolver: right mouse button or Q to draw and aim, left button to fire, R to reload (six rounds).
- E talks to people and picks things up; the line at the top of the screen says what to do next. Five cylinders at
  the top left are Wade's grit: the aliens' blows take it, and it comes back with rest.
- The law: the townsfolk can be shot, and anyone who sees it runs to the sheriff's office across the street. Once a
  witness gets there the sheriff comes after you; stay out of his sight for 45 seconds and he gives up. Shoot a witness
  before they reach him and nobody tells. Black out while wanted and you wake in his cell. The line under the story's
  says what the law is doing. The dead are back in the morning.
- G changes the colour look (Technicolor, Dusty 70s, Off), C turns on the cinematic camera, N moves the clock on three
  hours, M mutes the sound.
- Time of day (on the start card): turning (a whole day in 24 minutes), or held at morning, noon, late afternoon, sunset
  or night.
- Graphics: Auto (the default) starts at Ultra and steps down if pictures come slowly, or up if there is room; Ultra,
  High, Medium and Low by hand. High and Ultra draw at least 1920 pixels across.

## The start area

The Brass Lantern: a tall hall open to the roof beams; the bar with its back bar, mirror and bottles; card tables, a
piano, a stove; a chandelier and lanterns; stairs up to a balcony and a gallery over the bar, with the rooms' doors.
Swinging half-doors open onto a boardwalk porch under the saloon's false front and sign, and the dusty street, with
buildings across it, hitching rails, a trough, a wagon, cacti, and mesas in the haze. Late afternoon: a low sun throws
long shadows across the street and in through the side windows.

Copper Creek's street runs out from the saloon: a church, a general store, the sheriff's office, a bank, a barber, a
hotel, an assay office and a livery stable, with hand-painted signs. The town looks left in a hurry. Beyond it, cliffs,
rocks and desert plants, and a burnt trench that leads to a spacecraft driven nose-first into a crater, guarded by
aliens who attack on sight, and a stranded, injured spaceman.

## How it is drawn

Current three.js (`vendor/`, MIT), physically based materials, film-like tone mapping, soft shadows (up to 4096),
multisampled edges, ground contact shading (GTAO) and a glow round the flames (bloom). Surfaces are made in code
(`js/textures.js`): wood planks, wallpaper, weathered paint, dusty ground, each with colour, bump and roughness, in a
painterly rather than photographic hand. The static scene is merged into one mesh per material, so it costs few draw
calls. Modules: `js/main.js` (renderer, effects, quality), `js/world.js` (the place, as data), `js/player.js` (the
cowboy, controls, camera, collision), `js/textures.js`.

## Next

Chapter two: following the trail into the cliffs. Then a bounty board, salvage from the wreck and a high-noon duel.

## Versions

- **0.6.0** (3 Dec 2026): the law. The sheriff's office across the street can be walked into: a desk, a rifle rack, a
  stove, wanted posters and a jail cell with a barred door. Townsfolk can be killed; witnesses run to the sheriff, and
  only when one reaches him does he come out (after a few seconds to take up his gun), hunt you, and shoot. He loses
  you after 45 seconds out of sight; a blackout while wanted ends in his cell. He can be shot too, and a new sheriff
  comes the next morning, as do the townsfolk who died. The barman cannot be killed while the story still needs him.
  The office is furnished from Kenney's Furniture Kit (desk, chairs, bookcases, a bench), panelled in planks under a
  beamed ceiling and lit by oil lamps; the street gains crates, barrels, a chest, an old cannon, a hoist, plank piles and
  rail fences from Kenney's Pirate and Retro Fantasy kits, all toned to the town's weathered wood. Bodies stay down (they
  used to float back up), the sheriff wears one hat, and the camera stays inside a room you are in.
- **0.5.2** (3 Dec 2026): day and night, and a town that feels lived in. The sun crosses the sky and sets; at night the
  moon lights the street, stars come out, the lanterns and shop windows glow and crickets sing, with now and then a
  coyote or an owl far off. On screen: the six rounds of the revolver, the time and the way you face, and a mark when a
  shot lands. Tumbleweeds roll down the street, dust rises when you run or land, and boot prints stay in the dirt for a
  while. Play goes full screen. It loads faster: the characters share one copy of their clothing and skin pictures
  (34.9 MB of character files became 12.7 MB plus 4.3 MB shared), shaders are built side by side, and the crash site
  loads after the start area. Measured on a desktop computer only; a phone has not been tried.
- **0.5.1** (3 Dec 2026): the Brass Lantern's outside rebuilt as a weathered building: painted lap siding, trim,
  shutters, a cornice and stepped false front, a braced porch under a shingled roof with a balcony railing, and wall lanterns.
- **0.5.0** (3 Dec 2026): chapter one of the story, "The Light East of Town": talk to the barman, read the missing
  notice, find Eliza's ribbon at the wreck and follow the trail to the cliffs; an objective line, E to talk and pick up,
  subtitles, progress saved, and "Start story over" on the start card. Wade's grit (five hits; blacking out wakes him at
  the edge of town). The wreck driven deep into a real crater with thrown earth and a trench; the flying aliens gone;
  the aliens darker, larger and hostile: they snarl, charge and strike, and take three shots.
- **0.4.0** (3 Dec 2026): the town and the desert. Buildings and street props from two CC0 packs, with painted shop
  signs that take bullet holes; a dressed saloon; townsfolk (a barman, card players, people in the street) who react to
  gunfire; desert scenery and a sky from Poly Haven; a crashed spacecraft with aliens and a spaceman. A revolver (aim,
  fire, reload) and a jump. Characters in modelled western outfits. Sound made in code. Two colour looks on G and a
  cinematic camera on C. Each part is its own module in `js/features/` with its own check.
- **0.3.0** (3 Dec 2026): a cowboy of real proportions: Quaternius's Universal Base Characters figure, dressed in code
  (shirt, vest, jeans, boots, belt, scarf, a hat, a gun belt and holster, beard), moved by the Universal Animation
  Library (idle, walk, sprint; pistol, crouch, sit and more kept for later). The chibi figure is gone.
- **0.2.1** (3 Dec 2026): the game's files are asked for by version, so a browser never keeps showing an older version;
  the cowboy 1.45 m tall (he loomed over the doors at 1.8 m) and his skin a weathered tan (it came out white); the camera
  keeps clear below porch roofs and balconies; the checks steady on slower machines.
- **0.2.0** (3 Dec 2026): the cowboy is an animated figure (Quaternius's Cowboy_Male, CC0) that idles, walks and runs,
  blended by speed; **Block-out figure** on the start card brings back the blocks. Finer wood: planks 12 to 18 cm wide with
  long, irregular grain, darker streaks and knots. The camera rises over a counter instead of skimming it. Desktop only:
  the phone controls are gone and Auto starts at Ultra. The doors' swing and the walking are steady on slower machines.
- **0.1.0** (3 Dec 2026): the start area as a block-out, lit and surfaced; a playable block-out cowboy in third person.

## Checks

```bash
node test/run-tests.cjs                             # add --shots <folder> for pictures
node test/check-<part>.cjs                          # one per part: town, signs, saloon, scenery, crash, npcs, weapon, jump, sound, cinema, grade, health, story
```

Each needs Playwright (`npm install --no-save playwright`). GitHub runs them all after every push.
`node .claude/skills/run-copper-creek/driver.cjs --tour` walks the whole game with pictures. Run in a desktop browser with software graphics: they rank costs; they say nothing of a phone or a graphics card.

## Credits

three.js and its add-ons (MIT, `vendor/LICENSE-three.txt`). The cowboy: Quaternius's Universal Base Characters and
Universal Animation Library (quaternius.com), CC0 1.0, dressed with its Modular Character Outfits - Fantasy pack, CC0 1.0
(`models/CREDITS.txt`). Town: buildings from "CC0 Asset Pack - Old West Town" by NaiveGoblin and street props from "Low
poly CC0: Western Objects Pack" by Lucian Pavel, CC0 1.0 (`models/town/CREDITS.txt`). Scenery: rocks, cliffs, plants and
the sky from Poly Haven, CC0 1.0 (`models/scenery/CREDITS.txt`). The spacecraft and aliens: Quaternius's Ultimate Space
Kit and Ultimate Spaceships, CC0 1.0 (`models/space/CREDITS.txt`). The sheriff's office furniture: Kenney's Furniture
Kit (kenney.nl), CC0 1.0 (`models/office/CREDITS.txt`). The street's crates, barrels, chest, cannon, hoist and fences: Kenney's
Pirate Kit and Retro Fantasy Kit (kenney.nl), CC0 1.0 (`models/dressing/CREDITS.txt`). Sign lettering: Rye, SIL Open Font License
(`fonts/OFL.txt`). Everything else, including all sound, is made in code.
