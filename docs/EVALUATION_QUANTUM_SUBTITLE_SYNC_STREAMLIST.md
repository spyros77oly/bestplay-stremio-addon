# Αξιολόγηση Quantum, Subtitle Sync & StreamList για BestPlay Stremio Addon

Αυτό το έγγραφο καταγράφει την ασφαλή αξιολόγηση ιδεών από τα **Quantum**, **Subtitle Sync** και **StreamList (Stremlist)** με βάση άδειες χρήσης (licenses), όρους API/ToS, ασφάλεια κλειδιών και αρχιτεκτονική μηδενικών εξαρτήσεων (`zero dependencies`, self-hosted).

## 1. Πίνακας Αδειών & Πηγών

| Project | Repository | License | Κατάσταση Χρήσης |
| --- | --- | --- | --- |
| **Quantum** | `amiriteorg/quantum-stremio` | **MIT** | Clean-room υλοποίηση ασφαλών μοτίβων (cached-first, single play, sealed links, `.env` secrets) |
| **Subtitle Sync** | `AleksaB98/subtitle-sync` | **NONE** (docs-only, hosted `subtitlesync.stream`) | **Μηδενική αντιγραφή κώδικα / καμία σύνδεση με το hosted service.** Clean-room deterministic engine μόνο |
| **Stremlist** | `leo-mathurin/stremlist` | **ISC** | Clean-room υλοποίηση νόμιμων catalogs/TMDB v3, dedup και ratings/badges |

---

## 2. Τι Υλοποιήθηκε με Ασφάλεια (Implemented)

### Quantum (MIT)
- **Cached Debrid Πρώτα:** Explicit cached boost (`[RD+]`, `[AD+]`, `[PM+]`, `[TB+]`, `⚡`, `cached`) και αυστηρή ταξινόμηση `isCached` πριν από οποιοδήποτε uncached αποτέλεσμα (ακόμη και σε fallback tiers). Cross-indexer `infoHash` deduplication κρατάει πάντα το cached αντίγραφο.
- **Netflix-like Ένα Play (default `1`):** Το `MAX_STREAM_RESULTS` (default `1`) και το `limit` του προφίλ γίνονται πλέον σεβαστά στο `parseAddonConfigSegment()` και στο `handleStreamRequest()`, χωρίς να επιβάλλεται `Math.max(2, ...)`. Όταν οριστεί `maxResults >= 2`, παραμένει το slot #2 `BestPlay EON Safe 🛡️`.
- **Μόνο Δικά μας Κλειδιά σε Server-side `.env`:** Απενεργοποιήθηκε η ανάγνωση debrid API keys από URL segments (`ALLOW_URL_DEBRID_KEYS=false` by default). Προστέθηκαν `.gitignore` και `.env.example`. Το `redactTokenInLog()` καλύπτει πλέον `bp1.*`, `/k/*`, `realdebrid=...`, `alldebrid=...`, `premiumize=...`, `torbox=...`, `api_key=...` και `LINK_ENCRYPTION_SECRET`.
- **Encrypted Private Install Links (`bp1.<sealed>`):** Clean-room AES-256-GCM authenticated encryption (με Node built-in `crypto`) από server-side `LINK_ENCRYPTION_SECRET` (ή fallback σε `ACCESS_TOKEN`, **ποτέ** hardcoded secret). Αφαιρεί όλα τα secret fields πριν την κρυπτογράφηση, δένει `ACCESS_TOKEN` hash tag όταν το addon είναι κλειδωμένο, και επιτρέπει πρόσβαση σε `/bp1.<sealed>/*` χωρίς να εκτίθεται το raw `ACCESS_TOKEN` ή το profile config στο URL. Προστέθηκε `POST /api/config/seal` (`Cache-Control: no-store`, όριο 8 KB) και κουμπί 1-click κρυπτογράφησης στο ενσωματωμένο Config UI (`/configure`).

### Subtitle Sync (Clean-room, Χωρίς Ξένη Υπηρεσία)
- **Greek Subs First:** Καλοί ανθρώπινοι ελληνικοί υπότιτλοι (`!isBadRip`) προηγούνται πάντα με scoring για hash, release group, cut, edition (`extended`, `directors`, `unrated`, `theatrical`, `imax`) και FPS (`23.976`, `25`, `24`). Ακολουθούν auto-translated ελληνικά backups και τελευταίοι οι χαμηλής ποιότητας CAM/TS rips.
- **Deterministic Timing & Auto-FPS Sync:** `parseSubtitleCues`, `syncSubtitleCues` (clamped offset ±60s, FPS rescale `20–60`, overlap smoothing, HTML entity decoding), `formatCuesAsSrt` και `/api/subtitles/sync.srt`. Όταν εντοπίζεται FPS mismatch (`videoFps !== subFps`) σε trusted URL, το `buildSubtitleTrackList()` τοποθετεί αυτόματα **Auto-FPS Sync** track πρώτο και το raw ελληνικό track αμέσως από κάτω ως fallback.
- **Fallbacks & Timeout/Cache Safety:** Αν αποτύχει το cue parsing σε `sync.srt` αλλά υπάρχει έγκυρο non-empty SRT/VTT payload με `-->`, γίνεται raw passthrough (`engine: 'fallback-raw'`, uncached). Διατηρείται το `budget-fallback` / `fallback-original` στη μετάφραση, προστέθηκε `res.on('error', reject)` στο `fetchTextWithRedirects()`, `Cache-Control: no-store` σε όλα τα `400`/`502` responses, και επίλυση `tmdb:` IDs στο `handleSubtitlesRequest()`.

### StreamList / Stremlist (ISC)
- **Νόμιμα Catalogs & Official TMDB v3:** Χρήση επίσημου Cinemeta v3, curated ελληνικών/τουρκικών/ευρωπαϊκών λιστών, και επίσημου TMDB v3 `/3/discover/{movie|tv}` (με `TMDB_API_KEY` στον server και `TMDB_WATCH_REGION`, default `GR`, με fallback σε `US` και μετά upstream/Cinemeta).
- **Πλήρης Υποστήριξη `tmdb:` σε Meta & Subtitles:** Το `handleMetaRequest()` υποστηρίζει πλέον `tmdb:` IDs και TMDB v3 fallback όταν λείπει/αποτυγχάνει το Cinemeta, ενώ το `handleSubtitlesRequest()` επιλύει `tmdb:` → IMDb `tt...` μέσω cached `fetchTmdbMetadata()`.
- **Deduplication με Προτεραιότητα IMDb:** Το `dedupeMetas()` προωθεί canonical IMDb `tt...` IDs έναντι `tmdb:...` διπλότυπων για τον ίδιο τίτλο/έτος και συγχωνεύει ratings, genres, description, poster και background.
- **Ratings / Badges & Resilience:** Διορθώθηκε το `enrichCatalogMetas()` ώστε και οι curated ελληνικοί/τουρκικοί κατάλογοι να εμφανίζουν `⭐ X.X IMDb` + έτος + region/platform + genres + `🇬🇷 EL Subs`. Το embedded Config UI ενημερώθηκε με όλους τους 22 καταλόγους. Προστέθηκε 30s in-memory cache στο `GET /api/rd/status`.

---

## 3. Μόνο Αναφορά — ΔΕΝ Υλοποιήθηκε (Report-Only)

| Κατηγορία | Ιδέα / Component | Λόγος Απόρριψης / Ασάφειας |
| --- | --- | --- |
| **Quantum** | Public torrent site scrapers (TPB/apibay, Knaben, BitSearch, YTS, EZTV, Nyaa) | Ασαφές νομικό πλαίσιο πνευματικών δικαιωμάτων / scraping ToS ανά χώρα |
| **Quantum** | File-host indexers (K2S, FileJoker, Pixeldrain, Bunkr), Adult module, P2P fallback | Αντίκειται στο strict fail-closed Zero-P2P, kids-safety και νομική σαφήνεια |
| **Quantum Audit (Υπάρχον BestPlay)** | 8 third-party hosted Stremio indexers (Torrentio, Comet, StremThru, Meteor, Sootio, TorrentsDB, Peerflix) | Αυτή τη στιγμή λαμβάνουν το `REAL_DEBRID_API_KEY` στα upstream requests τους. **Σύσταση:** Για απόλυτη απομόνωση κλειδιών ("κλειδιά μόνο δικά μας"), να στηθούν self-hosted Comet/StremThru/Prowlarr instances |
| **Subtitle Sync** | `AleksaB98/subtitle-sync` κώδικας ή σύνδεση με `subtitlesync.stream` | **Δεν υπάρχει license (`NONE`)** και είναι κλειστή ξένη hosted υπηρεσία |
| **Subtitle Sync** | Server-side audio waveform sync (`ffsubsync` / VAD / Python) | Παραβιάζει τους όρους single-IP/server-streaming του Real-Debrid (κίνδυνος ban) και σπάει το zero-dependency Node.js design |
| **Subtitle Sync** | Paid/unofficial subtitle scrapers (Titlovi, SubDL, SubSource, Subs.ro, AltyaziDB) | Απαιτούν τρίτους λογαριασμούς/κλειδιά ή ανεπίσημο scraping |
| **Subtitle Sync Audit (Υπάρχον BestPlay)** | Google Translate endpoints (`clients5.google.com` / `translate.googleapis.com/gtx`) | Ανεπίσημα/μη τεκμηριωμένα endpoints. Παραμένουν μόνο με αυστηρό timeout/budget/fallback και προαιρετική μελλοντική αντικατάσταση από επίσημο key-based translator |
| **StreamList** | IMDb / JustWatch / SensCritique unofficial GraphQL & Letterboxd HTML scraping | Ρητά ανεπίσημα/scraping paths (αναφέρονται στο `docs/architecture.md` του Stremlist) |
| **StreamList** | Multi-tenant OAuth + Supabase/R2 sync (Trakt/Simkl/Bingers/Plex Actions) & RPDB poster proxy | Απαιτεί database/external cloud storage, OAuth apps τρίτων και paid API key (RPDB) |

---

## 4. Ρύθμιση & Ασφάλεια (.env)

Δείτε το [`.env.example`](../.env.example). Βασικές μεταβλητές:
- `ALLOW_URL_DEBRID_KEYS=false` (default): αγνοεί οποιοδήποτε debrid key μέσα σε URL segment.
- `LINK_ENCRYPTION_SECRET=<random-32-byte-secret>`: ενεργοποιεί τα encrypted `bp1.` links (αν λείπει, χρησιμοποιεί το `ACCESS_TOKEN` αν είναι ορισμένο· αν λείπουν και τα δύο, το `POST /api/config/seal` επιστρέφει `503` χωρίς fallback secret).
- `ACCESS_TOKEN=<private-token>`: κλειδώνει όλα τα endpoints με `403`, επιτρέποντας είτε `/k/<token>/*` είτε `/bp1.<sealed>/*` (που δεν εκθέτει το raw token).
- `TMDB_API_KEY` + `TMDB_WATCH_REGION=GR`: ενεργοποιεί επίσημους TMDB v3 streaming-platform καταλόγους, `tmdb:` metadata και subtitle ID resolution.
- `MAX_STREAM_RESULTS=1`: Netflix-like default (ένα play). Αλλάξτε σε `2` αν θέλετε πάντα και το `BestPlay EON Safe 🛡️` backup.
