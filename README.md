# Aamne Saamne

A 1v1 round-based shooter that runs in the browser. Plain HTML, CSS and JavaScript, no build step.
Put this folder on any static host (Netlify, Hostinger, GitHub Pages) over https and it works.

- `js/config.js`: guns, prices, damage, round times, movement speed. Change numbers here first.
- `js/map.js`: the map. `layout()` places every wall, crate and prop for the west half; the east half is a turned copy.
- `js/match.js`: rounds, score, money, damage.
- `js/sim.js`, `js/physics.js`: movement, shooting, collisions.
- `js/net.js`: connects the two players. Browsers talk directly (WebRTC); the free PeerJS service introduces them.
- `js/bot.js`: the practice opponent and its difficulty levels.
- `js/models.js`, `js/view.js`, `js/fx.js`, `js/textures.js`, `js/audio.js`: guns, fighters, effects, surfaces, sound.

Libraries in `lib/`: three.js 0.180 (MIT), PeerJS 1.5.5 (MIT). Fonts: Khand, Mukta, Yatra One (SIL Open Font License).
