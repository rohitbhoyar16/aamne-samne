# Aamne Saamne

A browser shooter: arena matches from 1v1 to 4v4, a Battleground on twelve Indian islands, and a twelve-chapter story. Live at https://aamne-samne-game.netlify.app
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
- `js/models.js`, `js/view.js`, `js/fx.js`, `js/textures.js`, `js/ui.js`: guns, fighters, effects, signs, menus.

## How it looks
- `js/post.js`: sunbeams, glow and the film colours. `LOOKS` sets the colours of each place, `GFX` what High, Medium and Low draw.
- `js/surface.js`: plaster, stone, wood, metal, tiles, tarmac and ground, painted by the graphics card at load. `HOT` lists the paints that glow.
- `js/mirror.js`: flat reflections, used by the sea, the pool and the wet stone. `js/sky.js`: one sky for everything.
- `js/dress.js`: petals, weeds, oil lamps and lanterns in the arena. `js/land/scatter.js`: grass, flowers and stones on the islands.
- If the game runs slowly, `ease_()` in `js/main.js` lowers the graphics, unless the player chose a setting.

## The islands: `public/js/land/`
Nothing here is downloaded: the land, roads and buildings are worked out from fixed seeds, so every player gets the same world.
- `land.js`: the twelve islands, their 35 places, roads and bridges. The tables at the top say where everything is.
- `build.js`, `plants.js`: houses, forts, temples, docks, trees. `scene.js` draws them, near ones in detail.
- `field.js`: what is solid. `atlas.js`: the small and big maps.
- `cars.js`: vehicles. Speed, health and seats are in `RIDES`.
- `folk.js`: outfits, characters and animals. `life.js`: villagers, traffic, parked vehicles.
- `roam.js`: walking, swimming, driving, shooting, picking up, cameras. Both modes below use it.
- `battle.js`: Battleground. Circle sizes and times are at the top. The host's browser runs the bots.
- `story.js` runs the story, `tales.js` holds the chapters and dialogue, `steps.js` holds the kinds of mission step.

## The server: `netlify/functions/`
- `me.mjs`: a signed-in player's own career (`/api/me`).
- `match.mjs`: adds a finished match (`/api/match`).
- `board.mjs`: the leaderboard (`/api/board`).
Progress is kept in Netlify Blobs, one record per player. Previews use a separate store.

## Google sign-in
Netlify > this project > Identity > Enable, then add Google under external providers. The button appears by itself.

Libraries in `public/lib/`: three.js 0.180 (MIT), PeerJS 1.5.5 (MIT), @netlify/identity (MIT). Fonts: Khand, Mukta, Yatra One (SIL Open Font License).
