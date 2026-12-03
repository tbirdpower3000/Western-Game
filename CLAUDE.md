# Working in Copper Creek (Western-Game)

Copper Creek is one of tbirdpower3000's games: an original third-person western in the browser, for a computer with a
keyboard and mouse. It came from the VR-Portal repository (apps/frontier) on 3 Dec 2026 and follows its house rules.
The ones that matter most here:

- The owner is not a programmer: plain words, few questions, working results. Nothing is "tested on a phone" or "on a
  graphics card" unless the owner did it; the checks run in a desktop browser with software graphics.
- Every change bumps `VERSION` in `js/main.js` and the `?v=` in the addresses, and adds to the README's version list and
  `docs/notes.md` (with its grade).
- Before a push: grade the change (85% or more, no hard stop: push to main without asking), run the checks of the parts
  changed and `node test/run-tests.cjs`, and walk it with `node .claude/skills/run-copper-creek/driver.cjs --tour`.
  The push is a command of its own; read GitHub's result after (every check runs there, side by side).
- Build in modules: each part is its own file in `js/features/` with its own `test/check-<part>.cjs`; a part that has
  grown two jobs is split. `?only=a,b` loads only the named parts.
- Browsers are heavy (a full-game page can take 6 GB in software graphics): run one or two at a time.
- Original work only: no copying a specific existing game's or film's names, characters, art, levels or story.
- The owner's private details never go in anything public.
