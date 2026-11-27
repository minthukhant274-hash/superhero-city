# Superhero City for TikTok LIVE

Top-down GTA-style city. Every viewer gets a hero from their interactions. Heroes fight waves of gangs,
helicopters and a boss. If the city health hits 0 the game restarts from wave 1.

## Run (first time)
1. Install Node.js LTS from nodejs.org.
2. In this folder: `npm install`, then `npm start`
3. Open http://localhost:3000, click "Open the game", use "Add 8 random viewers" and the test buttons.

## Go live
1. Start your TikTok LIVE. 2. Type your username in the dashboard and click "Connect to LIVE".
3. In OBS add a Browser Source: http://localhost:3000/game.html (width 1080, height 1920).

## How viewers get heroes (edit heroes.json, it reloads while running)
- Points: like 1, comment 3, follow 20, share 20, gift coin 10.
- Tiers: STREET (0) -> RARE (30) -> EPIC (150) -> LEGEND (600). Reaching a new tier = a new random hero of that tier (EVOLVED!).
- Viewers can type a hero's keyword in chat (e.g. "thunder") to switch to it, if their tier allows.
- Likes charge the ultimate. Follow/share = full charge + power-up. Gifts: 1+ boost, 10+ airstrike, 100+ all heroes ultimate, 500+ meteor.

## Your own heroes
Heroes in heroes.json are original characters. Add or rename any hero there (colors, power, stats).
Powers: melee, bolt, web, beam, slam, chain, bounce, dash, nova.
Look (per hero, in "look"): body = slim/normal/bulky/armor, head = mask/fullmask/helmet/hair/hairlong/hood/headband/spikes/horns/bald,
gear = fists/bow/speedlines/webline/palm/shield/hammer/orbs/claws/gauntlet/wings, size = 0.9 to 1.6.
Ultimate effect ("ult"): default/lightning/quake/beams/slashes/flame/cosmic.
Only use characters and art you own or have rights to; studios can take streams down.

## Phone
See DEPLOY.md to host it online and run it from your phone with a home-screen shortcut.
