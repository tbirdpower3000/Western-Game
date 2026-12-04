# The law: how the townsfolk, the sheriff's office and the sheriff talk to each other (0.6.0)

Three parts, each its own file, joined only by these window events and `world.*` objects. Each part must work, and do
nothing, when another is missing (`?only=` loads any subset).

## js/features/npcs.js (the townsfolk) gives

- `world.npcs.list[i]` gains: `alive` (true/false), `protected` (true while the story needs them: the barman while
  `world.story.step <= 1`), `state` ('' | 'flee' | 'report' | 'down'), and `capsule()` -> `{ x, z, y0, y1, r }`.
- A shot (`cc-shot`, detail `{ origin, dir, ... }`) that passes through a living person's capsule hits them; the first
  hit kills (a protected person only flinches). Fires `cc-npc-down` with `{ name, role, at: { x, z }, by: 'player' }`.
- **Witnesses**: at a killing, every living person within 30 m with a clear line between their eyes and the body (no box
  of `world.solid` in the way) becomes a witness: fires `cc-witness` `{ witness, victim, at: { x, z } }`, shouts, and runs
  to `world.office.door` (fallback `{ x: -8.7, z: 20.6 }`) along a route round `world.solid`. On arrival: fires
  `cc-crime-reported` `{ victim, witness, at, seenAt }` and the witness stays, shaken, by the office. A witness shot
  before arriving reports nothing. Others who saw nothing still flinch at shots, as now.
- **Bodies**: stay where they fell. A living person who later passes within 6 m of a body, with a clear line, becomes a
  witness of it (reports it). Each body is reported at most once.
- **Morning**: at dawn (`world.daylight` rising past 0.5) or after 6 minutes, the dead are put back at their places,
  alive, if the player is more than 25 m away.

## js/features/office.js (the sheriff's office) gives

- The sheriff's building across the street (town.js 'sheriff', front at z 22.5, centre x -8.7) made enterable: a door
  gap in its collision and in its front, and a room inside (desk, chairs, gun rack, a jail cell with bars and a door,
  wanted posters, a lamp, a stove), furnished from in-game assets and the Kenney Furniture Kit (CC0).
- `world.office = { ready, door: { x, z }, inside: { x, z }, desk: { x, z }, spawn: { x, z, yaw },
  cell: { x, z, yaw }, cellDoor: { open(bool), isOpen }, room: THREE.Box3 }`. `door` is on the street just outside the
  door; `spawn` is where the sheriff stands at his desk.

## js/features/law.js (the sheriff and being wanted) gives

- The sheriff, a townsperson figure with a badge, at `world.office.spawn` (or by the door if no office).
- On `cc-crime-reported`: after 4 s ("grabs his gun") he comes out hunting. A `cc-shot` within 35 m of him sends him to
  look. He goes to where the player was last seen, chases while he can see him (line round `world.solid`), and at 25 m
  or less stops and shoots: a miss chance by distance, a hit fires `cc-hurt` `{ amount: 1, from: { x, z }, by: 'sheriff' }`.
- Out of his sight for 45 s: he gives up ("The sheriff has lost your trail"), walks back, wanted ends.
- `cc-down` (grit 0) while wanted: the player wakes in `world.office.cell` with the door shut; after 6 s the sheriff lets
  him out with a warning; wanted ends.
- He can be shot (4 hits); his killing is a crime like any other. A new sheriff at dawn or after 6 minutes.
- On screen, top centre under the story's line: what the law is doing ("A witness is running to the sheriff",
  "WANTED", "The sheriff has lost your trail").
- `world.law = { wanted, state, sheriff: { root, hp, alive }, debug }` for checks.
