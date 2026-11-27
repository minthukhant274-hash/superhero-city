# Run it on your phone (online hosting)

How it works: the game server runs online and listens to your TikTok LIVE using your @username.
Your phone only shows the game page. You then go LIVE with screen sharing and open the game shortcut.

## A. Put the server online (once)
1. Create a free GitHub account, make a new repository, and upload this folder's files
   (everything except node_modules). `.gitignore` is included.
2. Create an account on a Node hosting site such as render.com (or railway.app).
3. New > Web Service > connect your GitHub repo.
   - Build command: `npm install`
   - Start command: `npm start`
4. Add environment variables:
   - `ADMIN_PASSWORD` = a password only you know (protects the control panel)
   - `TIKTOK_USERNAME` = your TikTok username without @ (the game then connects by itself when you go LIVE)
5. Deploy. You get a link like `https://your-game.onrender.com`.
   Free plans may "sleep" when unused, so open the link a minute before you go live.
   Menus change, so follow the host's own current instructions if a step differs.

## B. Phone shortcut (once)
- Android Chrome: open `https://your-game.onrender.com/game.html`, then menu (3 dots) > Add to Home screen / Install app.
- iPhone Safari: open the same link, Share > Add to Home Screen.
Open the shortcut once to check it runs full screen.

## C. Every time you stream
1. Turn on Do Not Disturb so notifications do not appear on stream.
2. Start TikTok LIVE on your phone using its game / screen-share mode (your screen is what viewers see).
3. Wait about 20 seconds. The server connects by itself (if you set TIKTOK_USERNAME).
   Not automatic? Open `/` (the dashboard) once, enter the password, type your username and click Connect, then close it.
4. Open the game shortcut. Viewers now see the game. Heroes appear as people like, comment and send gifts.

Tips: keep the phone charging. The game keeps the screen awake. Only use heroes and art you own.
Hosting sites run in data centers, and TikTok may block them more often than a home computer.
If the connection fails, check the dashboard log, or run the game on a PC instead.
