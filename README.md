# Aamne Saamne

A browser shooter for 1v1 up to 4v4, with bots, leagues and a leaderboard. Live at https://aamne-samne-game.netlify.app
Push to `main` and Netlify publishes it in about a minute. There is no build step for the game itself.

## The game: `public/`
- `js/config.js`: guns, prices, damage, round times, drones, movement speed. Change numbers here first.
- `js/progress.js`: leagues, XP, career stars and match rules. The server uses the same file.
- `js/map.js`: the map and everything breakable. `layout()` places the west half; the east half is a turned copy.
- `js/match.js`: rounds, score, money, damage, breaking things, drones.
- `js/sim.js`, `js/physics.js`: movement, shooting, collisions.
- `js/net.js`: connects the players. Browsers talk directly (WebRTC); the free PeerJS service introduces them. One player hosts.
- `js/voice.js`: voice chat, straight from player to player. The switches for it are in `js/main.js` under "talking".
- `js/layout.js`: where the on-screen buttons sit on phones (table `D`), and the screen for moving them.
- `js/bot.js`: bots. Their skill runs from 0 to 1.
- `js/account.js`: guest progress, Google sign-in, saving.
- `js/audio.js`, `js/haptics.js`: sound and vibration. The recorded sounds are in `sfx/`.
- `js/models.js`, `js/view.js`, `js/fx.js`, `js/textures.js`, `js/ui.js`: guns, fighters, effects, surfaces, menus.

## The server: `netlify/functions/`
- `me.mjs`: a signed-in player's own career (`/api/me`).
- `match.mjs`: adds a finished match (`/api/match`).
- `board.mjs`: the leaderboard (`/api/board`).
Progress is kept in Netlify Blobs, one record per player. Previews use a separate store.

## Google sign-in
Netlify > this project > Identity > Enable, then add Google under external providers. The button appears by itself.

Libraries in `public/lib/`: three.js 0.180 (MIT), PeerJS 1.5.5 (MIT), @netlify/identity (MIT). Fonts: Khand, Mukta, Yatra One (SIL Open Font License).
