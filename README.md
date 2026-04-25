# cheefqueef SoundCloud Upload Tracker

A minimal black-themed website for tracking new uploads from **cheefqueef** on SoundCloud.

## Features
- Minimalist black UI with a subtle grid pattern background.
- Displays the latest tracks and highlights newly discovered uploads.
- Polls updates every 5 minutes and supports manual refresh.
- Uses SoundCloud mobile page scraping fallback when RSS user ID is not provided.

## Run locally
```bash
npm start
```
Then open `http://localhost:3000`.

## Railway deploy
1. Push this folder to a GitHub repository.
2. In Railway: **New Project → Deploy from GitHub Repo**.
3. Select the repository.
4. Railway will use `railway.toml` and run `npm start`.
5. Add Variables (or import from `.env.example`):
   - `SOUNDCLOUD_USER=cheefqueef`
   - `SOUND_CLOUD_USER_ID=<numeric-soundcloud-user-id>` (optional but recommended for RSS reliability).
6. Railway injects `PORT` automatically; this app already reads `process.env.PORT`.

### Railway config included
- `railway.toml` sets:
  - Nixpacks builder
  - `npm start` as deploy command
  - `/api/uploads` as healthcheck
  - restart policy for failed boots

## Notes
- If SoundCloud blocks live fetch requests, the app will keep showing cached tracks and surface a warning in the UI.
- Railway ephemeral instances reset memory cache on redeploy/restart.
