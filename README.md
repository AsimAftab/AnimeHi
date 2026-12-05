# AnimeHi

Daily & all-week anime broadcast schedule tracker with a multi-server streaming player, automatic failover, and official streaming links.

**Live Deployment:** https://ambitious-pebble-015ff0000.4.azurestaticapps.net

## Features

- **Daily Broadcast Radar:** Real-time ticking countdowns (`LOCAL` or `JST` Japan Standard Time) for episodes currently on air, coming later today, and aired earlier today.
- **Full 7-Day Weekly Schedule (`MON`–`SUN`):** Responsive 7-column all-week broadcast matrix alongside single-day timelines, week-to-week navigation (`Prev Week`, `This Week`, `Next Week`), and personal `Tracked` show filtering.
- **Resilient Metadata Relay:** Queries AniList GraphQL with automatic fallback to Jikan v4 REST and a built-in emergency schedule snapshot.
- **Multi-Server Failover Player & Official Links:**
  - Supports redundant official broadcast PV relays, direct links to licensed streaming platforms (`Crunchyroll`, `Netflix`, `Hulu`, `Bilibili TV`, `YouTube`), and custom self-hosted HLS (`.m3u8`), MP4, or iframe servers via `{anilistId}`, `{malId}`, `{slug}`, and `{episode}` URL templates.
  - Automatic health probes and instant failover to the next healthy server node if a stream stalls or goes offline.

## Local Development

```bash
npm install
npm run dev
```

## Testing & Production Build

```bash
npm test
npm run build
```

## CI/CD Deployment (GitHub Actions -> Azure Static Web Apps)

Pushes and pull requests targeting `main` automatically run unit tests, TypeScript/Vite production builds, and deploy `dist/` to Azure Static Web Apps via [`.github/workflows/azure-static-web-apps.yml`](./.github/workflows/azure-static-web-apps.yml) using the `AZURE_STATIC_WEB_APPS_API_TOKEN` repository secret.
