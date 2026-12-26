# BestPlay Universal Stremio Addon

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18.0.0-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Stremio Protocol](https://img.shields.io/badge/Stremio-Addon%20v3-7B5BF5?logo=stremio&logoColor=white)](https://www.stremio.com/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-blue)](./package.json)
[![Version](https://img.shields.io/badge/Manifest-v12.4.0-orange)](./server.js)

**BestPlay Universal Stremio Addon** is a zero-dependency Node.js Stremio addon focused on playable 1080p/4K streams via Real-Debrid (zero P2P), synced Greek subtitles with auto-translation fallback, curated streaming-platform & Greek catalogs, and multi-profile configuration.

> **Disclaimer:** This addon does not host or distribute media content. Users are responsible for complying with their local copyright laws and using their own authorized debrid/API accounts.

---

## Quick Install

After deploying or starting the server locally:

| Action | Link |
| --- | --- |
| **One-click Stremio Install** | `stremio://<YOUR_HOST>/manifest.json` |
| **Manifest URL** | `https://<YOUR_HOST>/manifest.json` |
| **Configuration Page** | `https://<YOUR_HOST>/configure` |
| **Health Check** | `https://<YOUR_HOST>/health` |

For a local instance (`npm start` on port `3000`):

- Config UI: `http://localhost:3000/configure`
- Manifest: `http://localhost:3000/manifest.json`

---

## Features

- **100% Pure Real-Debrid Streams (Zero P2P):** Aggregates 8 Real-Debrid indexers with fail-closed debrid mode, smart title/episode matching, and automatic RD Cloud caching & 14-day housekeeping.
- **Rich Stream Metadata & Badges:** Detects resolution (`4K`/`1080p`/`720p`), codec (`AVC`/`HEVC`), HDR/Dolby Vision, Dolby Atmos/audio channels, file size, seeders, and release source.
- **Synced Greek Subtitles:** Scores and ranks subtitle candidates by release group & cut, prioritizes Greek subtitles, and provides on-demand Greek SRT translation (`/api/subtitles/translate.srt`) with caching.
- **22 Live Catalogs:**
  - Trending & New Releases (Movies & Series)
  - Top 4K Movies & Series
  - Top IMDb Movies & Series
  - Greek Movies & Series (`bestplay_greek_catalog`)
  - Turkish & European Series/Movies
  - Streaming rows: **Netflix**, **HBO Max**, **Disney+**, **Apple TV+**, **Prime Video**
  - Safe **Kids Profile** catalogs (Family, Animation, Adventure, Comedy, Fantasy)
- **Multi-Profile Configuration UI:** Built-in one-click config page (`/bestplay-config_Version10.html` / `/configure`) supporting up to 6 customizable profiles, kids-safe filtering, custom catalog ordering, quality/size limits (`1080p Light ≤8GB` or `4K UHD ≤40GB`), and shareable profile manifest links.
- **Security & Hardening:** Strict parameter sanitization, rate limiting (120 req/min per IP), security headers (`CSP`, `HSTS`, `X-Frame-Options`), optional `ACCESS_TOKEN` private lock with timing-safe comparison, and automatic secret redaction in logs.

---

## Environment Variables

Configure secrets **server-side only** via `.env` (never commit `.env` to git):

```env
PORT=3000
HOST=127.0.0.1
REAL_DEBRID_API_KEY=your_real_debrid_api_key
TMDB_API_KEY=your_tmdb_api_key
TMDB_WATCH_REGION=GR
ACCESS_TOKEN=optional_private_access_token
LINK_ENCRYPTION_SECRET=optional_32byte_random_secret_for_encrypted_links
REQUIRE_DEBRID=true
ALLOW_URL_DEBRID_KEYS=false
MAX_STREAM_RESULTS=1
APP_URL=https://your-deployment.example.com
CACHE_TTL_SECONDS=300
HTTP_TIMEOUT_MS=4000
```

See [`.env.example`](./.env.example) for the complete template.

---

## API Endpoints

| Endpoint | Description |
| --- | --- |
| `GET /health` | Basic liveness check |
| `GET /api/addon-health` | Addon version, cache stats, lock status, manifest/config URLs |
| `GET /manifest.json` | Default Stremio v3 manifest |
| `GET /:config/manifest.json` | Profile-customized Stremio v3 manifest |
| `GET /configure` | Redirects to the built-in configuration UI |
| `GET /catalog/:type/:id.json` | Catalog endpoint (supports `extra` like `search`, `genre`, `skip`) |
| `GET /meta/:type/:id.json` | Metadata endpoint |
| `GET /stream/:type/:id.json` | Ranked stream endpoint with attached Greek subtitles |
| `GET /subtitles/:type/:id.json` | Greek subtitles endpoint (auto-FPS sync & `tmdb:` resolution when `TMDB_API_KEY` is set) |
| `GET /api/subtitles/sync.srt?src=...&offset=...&fpsFrom=...&fpsTo=...` | Deterministic SRT timing offset/FPS sync with raw fallback |
| `GET /api/subtitles/translate.srt?src=...&sl=en` | On-demand Greek SRT subtitle translation |
| `POST /api/config/seal` | Creates an AES-256-GCM encrypted private install link (`bp1.*`) without storing secrets |
| `GET /api/rd/status` | Real-Debrid premium status summary (cached 30s) |

---

## Local Development & Testing

```bash
# Requires Node.js >= 18.0.0 (no npm install needed)
npm start

# Run automated test suite
npm test
```

## Project Structure

```text
bestplay-stremio-addon/
├── server.js       # Main ESM server (manifest, catalogs, streams, subtitles, config UI, HTTP server)
├── test-suite.js   # Automated zero-dependency tests (manifest, endpoints, stream ranking)
├── package.json    # Scripts & engine requirements
└── README.md       # Documentation
```

---

## Security & Evaluation Report

See [`docs/EVALUATION_QUANTUM_SUBTITLE_SYNC_STREAMLIST.md`](./docs/EVALUATION_QUANTUM_SUBTITLE_SYNC_STREAMLIST.md) for the full license, API/ToS, and security evaluation of ideas from **Quantum**, **Subtitle Sync**, and **StreamList (Stremlist)** — including what was safely implemented vs what remains strictly report-only.

## Roadmap

- Split `server.js` monolith into focused ES modules (`routes/`, `scrapers/`, `formatters/`, `catalogs/`, `config/`) without behavior changes.
- Add visual screenshots of the Stremio catalog rows and config page.
- Expand automated tests for subtitle scoring and catalog normalization.
