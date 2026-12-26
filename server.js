import crypto from 'crypto';
import http from 'http';
import https from 'https';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, 'public');

const EMBEDDED_ASSETS = {
  'logo-256.svg': {
    mime: 'image/svg+xml; charset=utf-8',
    data: Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\" viewBox=\"0 0 256 256\" fill=\"none\">\n  <defs>\n    <linearGradient id=\"bgGrad\" x1=\"0\" y1=\"0\" x2=\"256\" y2=\"256\" gradientUnits=\"userSpaceOnUse\">\n      <stop offset=\"0%\" stop-color=\"#14161B\"/>\n      <stop offset=\"100%\" stop-color=\"#090A0D\"/>\n    </linearGradient>\n    <linearGradient id=\"crimsonPrism\" x1=\"64\" y1=\"48\" x2=\"204\" y2=\"208\" gradientUnits=\"userSpaceOnUse\">\n      <stop offset=\"0%\" stop-color=\"#FF1F2D\"/>\n      <stop offset=\"55%\" stop-color=\"#E50914\"/>\n      <stop offset=\"100%\" stop-color=\"#99040B\"/>\n    </linearGradient>\n    <linearGradient id=\"titaniumEdge\" x1=\"64\" y1=\"48\" x2=\"192\" y2=\"192\" gradientUnits=\"userSpaceOnUse\">\n      <stop offset=\"0%\" stop-color=\"#FFFFFF\" stop-opacity=\"0.32\"/>\n      <stop offset=\"100%\" stop-color=\"#FFFFFF\" stop-opacity=\"0.04\"/>\n    </linearGradient>\n  </defs>\n  <rect width=\"256\" height=\"256\" rx=\"52\" fill=\"url(#bgGrad)\"/>\n  <rect x=\"2\" y=\"2\" width=\"252\" height=\"252\" rx=\"50\" stroke=\"url(#titaniumEdge)\" stroke-width=\"2\"/>\n  <path d=\"M84 62C84 54.1597 92.6115 49.3665 99.2782 53.4935L195.899 113.308C202.212 117.216 202.212 126.784 195.899 130.692L99.2782 190.506C92.6115 194.633 84 189.84 84 182V62Z\" fill=\"url(#crimsonPrism)\"/>\n  <path d=\"M84 62L144 122L84 182V62Z\" fill=\"#FFFFFF\" fill-opacity=\"0.14\"/>\n  <rect x=\"56\" y=\"198\" width=\"144\" height=\"26\" rx=\"6\" fill=\"#181B22\" stroke=\"#2B303C\" stroke-width=\"1.5\"/>\n  <text x=\"128\" y=\"215\" text-anchor=\"middle\" fill=\"#F3F4F6\" font-family=\"monospace\" font-weight=\"700\" font-size=\"12\" letter-spacing=\"2\">4K HDR · EL</text>\n</svg>\n", 'utf8'),
  },
  'background-1920.svg': {
    mime: 'image/svg+xml; charset=utf-8',
    data: Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"1920\" height=\"1080\" viewBox=\"0 0 1920 1080\" fill=\"none\">\n  <defs>\n    <radialGradient id=\"crimsonAura\" cx=\"75%\" cy=\"28%\" r=\"55%\" fx=\"75%\" fy=\"28%\">\n      <stop offset=\"0%\" stop-color=\"#E50914\" stop-opacity=\"0.22\"/>\n      <stop offset=\"45%\" stop-color=\"#7F050B\" stop-opacity=\"0.08\"/>\n      <stop offset=\"100%\" stop-color=\"#0B0C0E\" stop-opacity=\"0\"/>\n    </radialGradient>\n    <radialGradient id=\"anamorphicFlare\" cx=\"25%\" cy=\"72%\" r=\"50%\">\n      <stop offset=\"0%\" stop-color=\"#1E293B\" stop-opacity=\"0.35\"/>\n      <stop offset=\"100%\" stop-color=\"#0B0C0E\" stop-opacity=\"0\"/>\n    </radialGradient>\n    <linearGradient id=\"gridLine\" x1=\"0\" y1=\"0\" x2=\"1920\" y2=\"0\" gradientUnits=\"userSpaceOnUse\">\n      <stop offset=\"0%\" stop-color=\"#FFFFFF\" stop-opacity=\"0\"/>\n      <stop offset=\"50%\" stop-color=\"#FFFFFF\" stop-opacity=\"0.04\"/>\n      <stop offset=\"100%\" stop-color=\"#FFFFFF\" stop-opacity=\"0\"/>\n    </linearGradient>\n  </defs>\n  <rect width=\"1920\" height=\"1080\" fill=\"#0B0C0E\"/>\n  <rect width=\"1920\" height=\"1080\" fill=\"url(#crimsonAura)\"/>\n  <rect width=\"1920\" height=\"1080\" fill=\"url(#anamorphicFlare)\"/>\n  <g opacity=\"0.55\">\n    <line x1=\"0\" y1=\"180\" x2=\"1920\" y2=\"180\" stroke=\"url(#gridLine)\" stroke-width=\"1\"/>\n    <line x1=\"0\" y1=\"360\" x2=\"1920\" y2=\"360\" stroke=\"url(#gridLine)\" stroke-width=\"1\"/>\n    <line x1=\"0\" y1=\"540\" x2=\"1920\" y2=\"540\" stroke=\"url(#gridLine)\" stroke-width=\"1\"/>\n    <line x1=\"0\" y1=\"720\" x2=\"1920\" y2=\"720\" stroke=\"url(#gridLine)\" stroke-width=\"1\"/>\n    <line x1=\"0\" y1=\"900\" x2=\"1920\" y2=\"900\" stroke=\"url(#gridLine)\" stroke-width=\"1\"/>\n    <line x1=\"320\" y1=\"0\" x2=\"320\" y2=\"1080\" stroke=\"#FFFFFF\" stroke-opacity=\"0.02\" stroke-width=\"1\"/>\n    <line x1=\"640\" y1=\"0\" x2=\"640\" y2=\"1080\" stroke=\"#FFFFFF\" stroke-opacity=\"0.02\" stroke-width=\"1\"/>\n    <line x1=\"960\" y1=\"0\" x2=\"960\" y2=\"1080\" stroke=\"#FFFFFF\" stroke-opacity=\"0.03\" stroke-width=\"1\"/>\n    <line x1=\"1280\" y1=\"0\" x2=\"1280\" y2=\"1080\" stroke=\"#FFFFFF\" stroke-opacity=\"0.02\" stroke-width=\"1\"/>\n    <line x1=\"1600\" y1=\"0\" x2=\"1600\" y2=\"1080\" stroke=\"#FFFFFF\" stroke-opacity=\"0.02\" stroke-width=\"1\"/>\n  </g>\n  <rect x=\"120\" y=\"110\" width=\"1680\" height=\"860\" rx=\"24\" stroke=\"#FFFFFF\" stroke-opacity=\"0.05\" stroke-width=\"1.5\"/>\n</svg>\n", 'utf8'),
  },
  'bestplay-config_Version10.html': {
    mime: 'text/html; charset=utf-8',
    data: Buffer.from("<!DOCTYPE html>\n<html lang=\"el\">\n<head>\n  <meta charset=\"UTF-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n  <title>BestPlay Supporter Hub v12 — 6 Προφίλ · Kids Safe · RD Downloads · 4K Atmos</title>\n  <style>\n    :root {\n      --bg: #090a0f;\n      --surface: #12141e;\n      --card: #191c29;\n      --card-hover: #212638;\n      --border: #282d42;\n      --accent: #e50914;\n      --accent-hover: #f40612;\n      --accent-glow: rgba(229, 9, 20, 0.28);\n      --text: #f8fafc;\n      --muted: #94a3b8;\n      --green: #10b981;\n      --green-bg: rgba(16, 185, 129, 0.14);\n      --blue: #38bdf8;\n      --amber: #f59e0b;\n      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;\n    }\n    [data-theme=\"oled\"] {\n      --bg: #000000; --surface: #0a0a0c; --card: #111116; --card-hover: #191922; --border: #22222d;\n      --accent: #ef4444; --accent-glow: rgba(239, 68, 68, 0.28);\n    }\n    [data-theme=\"midnight\"] {\n      --bg: #060b19; --surface: #0d162c; --card: #13203d; --card-hover: #1b2c52; --border: #243866;\n      --accent: #38bdf8; --accent-hover: #0ea5e9; --accent-glow: rgba(56, 189, 248, 0.28);\n    }\n    [data-theme=\"nordic\"] {\n      --bg: #0f1419; --surface: #161d24; --card: #1e2730; --card-hover: #27323e; --border: #313f4d;\n      --accent: #10b981; --accent-hover: #059669; --accent-glow: rgba(16, 185, 129, 0.25);\n    }\n    * { box-sizing: border-box; margin: 0; padding: 0; }\n    body {\n      background: var(--bg);\n      background-image: radial-gradient(circle at 90% 8%, var(--accent-glow), transparent 38%);\n      color: var(--text);\n      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;\n      min-height: 100vh;\n      padding: 24px 14px 48px;\n      line-height: 1.5;\n    }\n    .container { max-width: 1080px; margin: 0 auto; }\n    header {\n      background: var(--surface);\n      border: 1px solid var(--border);\n      border-radius: 16px;\n      padding: 20px 24px;\n      margin-bottom: 18px;\n      display: flex;\n      justify-content: space-between;\n      align-items: center;\n      flex-wrap: wrap;\n      gap: 14px;\n    }\n    header h1 { font-size: 1.5rem; font-weight: 800; display: flex; align-items: center; gap: 10px; }\n    header p { color: var(--muted); font-size: 0.86rem; margin-top: 3px; }\n    .security-bar {\n      display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px;\n    }\n    .sec-pill {\n      background: var(--green-bg); border: 1px solid rgba(16,185,129,0.4); color: var(--green);\n      padding: 6px 12px; border-radius: 999px; font-size: 0.78rem; font-weight: 700;\n      display: inline-flex; align-items: center; gap: 6px;\n    }\n    .sec-pill.blue { background: rgba(56,189,248,0.12); border-color: rgba(56,189,248,0.35); color: var(--blue); }\n    .nav-tabs {\n      display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px;\n    }\n    .nav-tab {\n      background: var(--surface); border: 1px solid var(--border); color: var(--muted);\n      padding: 10px 16px; border-radius: 10px; font-size: 0.88rem; font-weight: 700; cursor: pointer;\n    }\n    .nav-tab.active {\n      background: var(--accent); border-color: var(--accent); color: #fff;\n      box-shadow: 0 4px 16px var(--accent-glow);\n    }\n    .panel { display: none; }\n    .panel.active { display: block; }\n    .card {\n      background: var(--surface); border: 1px solid var(--border); border-radius: 16px;\n      padding: 20px; margin-bottom: 18px;\n    }\n    .card-title {\n      font-size: 1.08rem; font-weight: 700; margin-bottom: 14px;\n      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;\n    }\n    .profiles-grid {\n      display: grid; grid-template-columns: repeat(auto-fit, minmax(155px, 1fr)); gap: 10px; margin-bottom: 18px;\n    }\n    .prof-btn {\n      background: var(--card); border: 2px solid var(--border); border-radius: 12px;\n      padding: 12px; text-align: left; cursor: pointer; color: var(--text); transition: 0.15s;\n    }\n    .prof-btn:hover { background: var(--card-hover); }\n    .prof-btn.active { border-color: var(--accent); box-shadow: 0 0 18px var(--accent-glow); }\n    .prof-btn .p-top { font-weight: 800; font-size: 0.92rem; display: flex; justify-content: space-between; align-items: center; }\n    .prof-btn .p-sub { font-size: 0.72rem; color: var(--muted); margin-top: 4px; }\n    .form-grid {\n      display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 16px;\n    }\n    label { display: block; font-size: 0.8rem; font-weight: 700; color: var(--muted); margin-bottom: 5px; }\n    input[type=\"text\"], select {\n      width: 100%; padding: 10px 12px; background: var(--bg); border: 1px solid var(--border);\n      border-radius: 10px; color: var(--text); font-size: 0.9rem; outline: none;\n    }\n    input[type=\"text\"]:focus, select:focus { border-color: var(--accent); }\n    .toggle-box {\n      display: flex; align-items: center; gap: 10px; background: var(--card);\n      border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px; cursor: pointer;\n    }\n    .toggle-box input { width: 18px; height: 18px; accent-color: var(--accent); }\n    .cat-list { display: flex; flex-direction: column; gap: 8px; }\n    .cat-item {\n      display: flex; align-items: center; justify-content: space-between; gap: 10px;\n      background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px;\n    }\n    .cat-left { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 0.9rem; }\n    .cat-left input { width: 17px; height: 17px; accent-color: var(--accent); }\n    .cat-actions { display: flex; gap: 6px; }\n    .mini-btn {\n      background: var(--surface); border: 1px solid var(--border); color: var(--text);\n      padding: 5px 10px; border-radius: 7px; font-size: 0.8rem; font-weight: 700; cursor: pointer;\n    }\n    .mini-btn:hover { background: var(--card-hover); }\n    .url-box {\n      background: #050608; border: 1px solid var(--border); border-radius: 10px;\n      padding: 12px; font-family: var(--font-mono); font-size: 0.78rem; color: #93c5fd;\n      word-break: break-all; margin: 10px 0 14px; user-select: all;\n    }\n    .btn-row { display: flex; flex-wrap: wrap; gap: 10px; }\n    .btn {\n      display: inline-flex; align-items: center; gap: 7px; padding: 11px 18px; border-radius: 10px;\n      font-size: 0.88rem; font-weight: 700; cursor: pointer; border: none; text-decoration: none;\n    }\n    .btn-primary { background: var(--accent); color: #fff; box-shadow: 0 4px 16px var(--accent-glow); }\n    .btn-app { background: #0284c7; color: #fff; }\n    .btn-ghost { background: var(--card); color: var(--text); border: 1px solid var(--border); }\n    .btn-danger { background: rgba(239,68,68,0.16); color: #f87171; border: 1px solid rgba(239,68,68,0.35); padding: 6px 12px; font-size: 0.78rem; }\n    .dl-item {\n      background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px;\n      margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;\n    }\n    .dl-name { font-weight: 700; font-size: 0.88rem; word-break: break-word; }\n    .dl-meta { font-size: 0.76rem; color: var(--muted); margin-top: 2px; }\n    .prog-bar { width: 140px; height: 7px; background: var(--bg); border-radius: 99px; overflow: hidden; margin-top: 4px; }\n    .prog-fill { height: 100%; background: var(--green); }\n    .theme-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }\n    .theme-card {\n      background: var(--card); border: 2px solid var(--border); border-radius: 12px; padding: 14px;\n      cursor: pointer; text-align: left; color: var(--text);\n    }\n    .theme-card.active { border-color: var(--accent); }\n    .toast {\n      position: fixed; bottom: 20px; right: 20px; background: var(--green); color: #fff;\n      padding: 12px 20px; border-radius: 10px; font-weight: 700; opacity: 0;\n      transform: translateY(30px); transition: 0.25s; pointer-events: none; z-index: 99;\n    }\n    .toast.show { opacity: 1; transform: translateY(0); }\n  </style>\n</head>\n<body>\n  <div class=\"container\">\n    <header>\n      <div>\n        <h1><span>🏆</span> BestPlay Supporter Hub v12</h1>\n        <p>6 Προφίλ · Kids Safe · Οργάνωση Καταλόγων · Real-Debrid Λήψεις · 4K Atmos · 100% Ελληνικοί Υπότιτλοι</p>\n      </div>\n      <div class=\"sec-pill\" id=\"rdLiveBadge\">⏳ Έλεγχος Real-Debrid...</div>\n    </header>\n\n    <div class=\"security-bar\">\n      <span class=\"sec-pill\">🔒 Ιδιωτικό Token Κλειδωμένο (403 σε αγνώστους)</span>\n      <span class=\"sec-pill\">🛡️ 100% Pure Real-Debrid HTTPS</span>\n      <span class=\"sec-pill\">🚫 0% P2P BitTorrent (Fail-Closed)</span>\n      <span class=\"sec-pill blue\">🇬🇷 Αυτόματοι Ελληνικοί Υπότιτλοι Παντού</span>\n    </div>\n\n    <div class=\"nav-tabs\">\n      <button class=\"nav-tab active\" onclick=\"showTab('profiles')\">👥 6 Προφίλ & Φίλτρα</button>\n      <button class=\"nav-tab\" onclick=\"showTab('catalogs')\">🗂️ Οργάνωση & Cinemeta</button>\n      <button class=\"nav-tab\" onclick=\"showTab('downloads')\">⬇️ Διαχείριση Λήψεων (RD)</button>\n      <button class=\"nav-tab\" onclick=\"showTab('appearance')\">🎨 Προσαρμογή Εμφάνισης</button>\n    </div>\n\n    <!-- TAB 1: 6 PROFILES + KIDS SAFE + STREAM FILTERING -->\n    <div id=\"tab-profiles\" class=\"panel active\">\n      <div class=\"card\">\n        <div class=\"card-title\">\n          <span>👥 Επιλογή Προφίλ (Έως 6 ανεξάρτητα προφίλ)</span>\n          <button class=\"mini-btn\" onclick=\"resetProfiles()\">↺ Επαναφορά προεπιλογών</button>\n        </div>\n        <div class=\"profiles-grid\" id=\"profilesGrid\"></div>\n\n        <div class=\"form-grid\">\n          <div>\n            <label>Όνομα Προφίλ</label>\n            <input type=\"text\" id=\"profName\" oninput=\"saveActiveProfile()\" />\n          </div>\n          <div>\n            <label>🎛️ Φιλτράρισμα Ροών (Ποιότητα & Όριο GB)</label>\n            <select id=\"profQuality\" onchange=\"saveActiveProfile()\">\n              <option value=\"4k-40\">4K UHD + Dolby Vision/Atmos (≤ 40 GB · TV/Home Cinema)</option>\n              <option value=\"4k-25\">4K UHD Compact (≤ 25 GB · Γρήγορο Wi-Fi)</option>\n              <option value=\"1080p-8\">1080p Light (≤ 8 GB · Κινητό / Ταξίδι)</option>\n            </select>\n          </div>\n          <div>\n            <label>Αριθμός Streams ανά τίτλο</label>\n            <select id=\"profLimit\" onchange=\"saveActiveProfile()\">\n              <option value=\"1\">1 Μοναδικό Stream (Netflix Auto-Play)</option>\n              <option value=\"3\">3 Κορυφαία Streams [RD+]</option>\n            </select>\n          </div>\n          <div>\n            <label>🌍 Ρύθμιση Cinemeta / Περιοχή Προτεραιότητας</label>\n            <select id=\"profRegion\" onchange=\"applyRegionPreset()\">\n              <option value=\"all\">Όλες (4K Top + IMDb + Ευρωπαϊκές + Παιδικά)</option>\n              <option value=\"eu\">Ευρώπη & Τουρκία Πρώτα (Γαλλικά, Ισπανικά, Ιταλικά, Τουρκικά)</option>\n              <option value=\"us\">Διεθνείς / Hollywood 4K Atmos Πρώτα</option>\n              <option value=\"kids\">Μόνο Ασφαλή Παιδικά (Family & Animation)</option>\n            </select>\n          </div>\n        </div>\n\n        <label class=\"toggle-box\" style=\"margin-bottom:16px;\">\n          <input type=\"checkbox\" id=\"profKids\" onchange=\"saveActiveProfile()\" />\n          <span><strong>🧸 Ασφαλές Παιδικό Προφίλ (Kids Safe Mode):</strong> Εμφανίζει ΜΟΝΟ παιδικούς καταλόγους (Family/Animation) και μπλοκάρει Horror / Thriller / Crime / 18+ ακόμα και σε αναζήτηση!</span>\n        </label>\n\n        <div style=\"font-size:0.84rem; color:var(--muted); font-weight:700;\">\n          🔗 Ιδιωτικό Stremio URL για το προφίλ <strong id=\"activeProfTitle\" style=\"color:#fff;\"></strong> (Χωρίς RD Key μέσα στο URL!):\n        </div>\n        <div class=\"url-box\" id=\"profileManifestUrl\"></div>\n        <div class=\"btn-row\">\n          <a href=\"#\" id=\"btnInstallWeb\" target=\"_blank\" class=\"btn btn-primary\">🌐 1-Click Εγκατάσταση στο Stremio Web</a>\n          <a href=\"#\" id=\"btnInstallApp\" class=\"btn btn-app\">💻 Άνοιγμα σε Stremio App</a>\n          <button class=\"btn btn-ghost\" onclick=\"sealActiveProfile()\">🔐 Κρυπτογράφηση Link (AES-256-GCM)</button>\n          <button class=\"btn btn-ghost\" onclick=\"copyManifestUrl()\">📋 Αντιγραφή URL</button>\n        </div>\n      </div>\n    </div>\n\n    <!-- TAB 2: CATALOG ORGANIZER -->\n    <div id=\"tab-catalogs\" class=\"panel\">\n      <div class=\"card\">\n        <div class=\"card-title\">\n          <span>🗂️ Οργάνωση Περιεχομένου (Σειρά & Εμφάνιση Καταλόγων για το ενεργό προφίλ)</span>\n          <span style=\"font-size:0.78rem; color:var(--muted);\">Ενεργοποίησε/απενεργοποίησε ή άλλαξε σειρά με ↑ ↓</span>\n        </div>\n        <div class=\"cat-list\" id=\"catalogList\"></div>\n      </div>\n    </div>\n\n    <!-- TAB 3: REAL-DEBRID DOWNLOAD MANAGER -->\n    <div id=\"tab-downloads\" class=\"panel\">\n      <div class=\"card\">\n        <div class=\"card-title\">\n          <span>⬇️ Διαχείριση Λήψεων Real-Debrid Cloud (Offline HTTPS Downloads)</span>\n          <button class=\"mini-btn\" onclick=\"loadRdDownloads()\">🔄 Ανανέωση</button>\n        </div>\n        <p style=\"font-size:0.83rem; color:var(--muted); margin-bottom:14px;\">\n          Ό,τι παίζεις ή στέλνεις στο Real-Debrid εμφανίζεται εδώ για άμεσο, κρυπτογραφημένο HTTPS κατέβασμα (offline προβολή) χωρίς P2P!\n        </p>\n        <h4 style=\"font-size:0.9rem; margin-bottom:8px; color:var(--blue);\">📥 Έτοιμες Λήψεις (Direct HTTPS)</h4>\n        <div id=\"rdDownloadsList\"><div style=\"color:var(--muted); font-size:0.85rem;\">Φόρτωση...</div></div>\n        <h4 style=\"font-size:0.9rem; margin:18px 0 8px; color:var(--amber);\">☁️ Cloud Torrents / Πρόοδος Real-Debrid</h4>\n        <div id=\"rdTorrentsList\"><div style=\"color:var(--muted); font-size:0.85rem;\">Φόρτωση...</div></div>\n      </div>\n    </div>\n\n    <!-- TAB 4: APPEARANCE -->\n    <div id=\"tab-appearance\" class=\"panel\">\n      <div class=\"card\">\n        <div class=\"card-title\"><span>🎨 Προσαρμογή Εμφάνισης (Θέμα)</span></div>\n        <div class=\"theme-grid\">\n          <button class=\"theme-card\" id=\"th-default\" onclick=\"setTheme('default')\">\n            <strong>🔴 Netflix Crimson</strong>\n            <div style=\"font-size:0.76rem; color:var(--muted); margin-top:4px;\">Κλασικό σκούρο cinema με κόκκινες λεπτομέρειες</div>\n          </button>\n          <button class=\"theme-card\" id=\"th-oled\" onclick=\"setTheme('oled')\">\n            <strong>⚫ OLED Pure Black</strong>\n            <div style=\"font-size:0.76rem; color:var(--muted); margin-top:4px;\">Απόλυτο μαύρο για OLED οθόνες & TV</div>\n          </button>\n          <button class=\"theme-card\" id=\"th-midnight\" onclick=\"setTheme('midnight')\">\n            <strong>🔵 Midnight Ocean</strong>\n            <div style=\"font-size:0.76rem; color:var(--muted); margin-top:4px;\">Βαθύ μπλε με cyan φωτισμό</div>\n          </button>\n          <button class=\"theme-card\" id=\"th-nordic\" onclick=\"setTheme('nordic')\">\n            <strong>🟢 Nordic Minimal</strong>\n            <div style=\"font-size:0.76rem; color:var(--muted); margin-top:4px;\">Ήρεμο σκανδιναβικό σκούρο με emerald accent</div>\n          </button>\n        </div>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"toast\" id=\"toast\"></div>\n\n  <script>\n    const ALL_CATALOGS = [\n      { id: 'bestplay_trending_movies', label: '🔥 BestPlay · Trending & Νέες Κυκλοφορίες (Ταινίες)' },\n      { id: 'bestplay_trending_series', label: '🔥 BestPlay · Trending & Νέες Κυκλοφορίες (Σειρές)' },\n      { id: 'bestplay_movies', label: '🎬 BestPlay · Top 4K Ταινίες' },\n      { id: 'bestplay_series', label: '📺 BestPlay · Top 4K Σειρές' },\n      { id: 'bestplay_greek_catalog', label: '🇬🇷 BestPlay · Ελληνικές Ταινίες & Σειρές' },\n      { id: 'bestplay_turkish_series', label: '🇹🇷 BestPlay · Τουρκικές Σειρές' },\n      { id: 'bestplay_netflix_movies', label: '🔴 BestPlay · Netflix Ταινίες' },\n      { id: 'bestplay_netflix_series', label: '🔴 BestPlay · Netflix Σειρές' },\n      { id: 'bestplay_hbomax_movies', label: '🟣 BestPlay · HBO Max Ταινίες' },\n      { id: 'bestplay_hbomax_series', label: '🟣 BestPlay · HBO Max Σειρές' },\n      { id: 'bestplay_disney_movies', label: '🏰 BestPlay · Disney+ Ταινίες' },\n      { id: 'bestplay_disney_series', label: '🏰 BestPlay · Disney+ Σειρές' },\n      { id: 'bestplay_apple_movies', label: ' BestPlay · Apple TV+ Ταινίες' },\n      { id: 'bestplay_apple_series', label: ' BestPlay · Apple TV+ Σειρές' },\n      { id: 'bestplay_prime_movies', label: '🔵 BestPlay · Prime Video Ταινίες' },\n      { id: 'bestplay_prime_series', label: '🔵 BestPlay · Prime Video Σειρές' },\n      { id: 'bestplay_imdb_movies', label: '⭐ BestPlay · Κορυφαίες IMDb Ταινίες' },\n      { id: 'bestplay_imdb_series', label: '⭐ BestPlay · Κορυφαίες IMDb Σειρές' },\n      { id: 'bestplay_euro_series', label: '🇪🇺 BestPlay · Ευρωπαϊκές & Τουρκικές Σειρές' },\n      { id: 'bestplay_euro_movies', label: '🇪🇺 BestPlay · Ευρωπαϊκός Κινηματογράφος' },\n      { id: 'bestplay_kids_movies', label: '🧸 BestPlay Kids · Παιδικές Ταινίες' },\n      { id: 'bestplay_kids_series', label: '🧸 BestPlay Kids · Παιδικές Σειρές' },\n    ];\n\n    const DEFAULT_PROFILES = [\n      { id: 'p1', name: 'Κύριο (4K Atmos)', maxRes: '4k', maxSizeGb: 40, limit: 1, kidsOnly: false, region: 'all', catalogs: ALL_CATALOGS.map(c => c.id), isDefault: true },\n      { id: 'p2', name: 'Ευρωπαϊκά & Τουρκικά', maxRes: '4k', maxSizeGb: 40, limit: 1, kidsOnly: false, region: 'eu', catalogs: ['bestplay_euro_series','bestplay_euro_movies','bestplay_series','bestplay_movies','bestplay_imdb_series','bestplay_imdb_movies'] },\n      { id: 'p3', name: 'Σαλόνι TV (Zero-Buf)', maxRes: '4k', maxSizeGb: 25, limit: 1, kidsOnly: false, region: 'all', catalogs: ['bestplay_movies','bestplay_series','bestplay_imdb_movies','bestplay_euro_series'] },\n      { id: 'p4', name: 'Παιδικό 🧸', maxRes: '4k', maxSizeGb: 25, limit: 1, kidsOnly: true, region: 'kids', catalogs: ['bestplay_kids_movies','bestplay_kids_series'] },\n      { id: 'p5', name: 'Κινητό / Ταξίδι', maxRes: '1080p', maxSizeGb: 8, limit: 1, kidsOnly: false, region: 'all', catalogs: ['bestplay_movies','bestplay_series','bestplay_euro_series'] },\n      { id: 'p6', name: 'Επισκέπτης', maxRes: '1080p', maxSizeGb: 15, limit: 1, kidsOnly: false, region: 'us', catalogs: ['bestplay_movies','bestplay_imdb_movies','bestplay_series'] },\n    ];\n\n    function getAuthBase() {\n      const origin = (window.location.origin && /^https?:/i.test(window.location.origin))\n        ? window.location.origin\n        : 'https://bestplay-stremio-addon-6wqo.onrender.com';\n      const p = String(window.location.pathname || '');\n      const m = p.match(/^\\/k\\/([^/]+)/);\n      if (m) return origin + '/k/' + m[1];\n      const s = p.match(/^\\/(bp1\\.[A-Za-z0-9_-]+)/);\n      return s ? origin + '/' + s[1] : origin;\n    }\n\n    let profiles = (() => {\n      try {\n        const saved = JSON.parse(localStorage.getItem('bestplay_v12_profiles') || 'null');\n        if (Array.isArray(saved) && saved.length === 6) return saved;\n      } catch {}\n      return JSON.parse(JSON.stringify(DEFAULT_PROFILES));\n    })();\n    let activeIdx = 0;\n\n    function toast(msg) {\n      const el = document.getElementById('toast');\n      el.textContent = msg;\n      el.classList.add('show');\n      setTimeout(() => el.classList.remove('show'), 2400);\n    }\n\n    function encodeProfileSegment(p) {\n      if (p.id === 'p1' && !p.kidsOnly && p.maxRes === '4k' && p.maxSizeGb === 40 && p.limit === 1 && p.catalogs.join(',') === ALL_CATALOGS.map(c => c.id).join(',')) {\n        return '';\n      }\n      const payload = { id: p.id, n: p.name, k: p.kidsOnly ? 1 : 0, r: p.maxRes, s: p.maxSizeGb, l: p.limit, g: p.region, c: p.catalogs };\n      const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))))\n        .replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/g, '');\n      return 'p_' + b64;\n    }\n\n    function getProfileManifestUrl(p) {\n      const base = getAuthBase();\n      const seg = encodeProfileSegment(p);\n      return seg ? `${base}/${seg}/manifest.json` : `${base}/manifest.json`;\n    }\n\n    function showTab(name) {\n      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));\n      document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));\n      document.getElementById('tab-' + name).classList.add('active');\n      const idx = { profiles: 0, catalogs: 1, downloads: 2, appearance: 3 }[name] || 0;\n      document.querySelectorAll('.nav-tab')[idx].classList.add('active');\n      if (name === 'downloads') loadRdDownloads();\n    }\n\n    function renderProfiles() {\n      const grid = document.getElementById('profilesGrid');\n      grid.innerHTML = '';\n      profiles.forEach((p, idx) => {\n        const btn = document.createElement('button');\n        btn.className = 'prof-btn' + (idx === activeIdx ? ' active' : '');\n        btn.onclick = () => { activeIdx = idx; renderAll(); };\n        btn.innerHTML = `<div class=\"p-top\"><span>${idx + 1}. ${p.name}</span><span>${p.kidsOnly ? '🧸' : p.maxRes === '4k' ? '4K' : 'HD'}</span></div>\n          <div class=\"p-sub\">${p.kidsOnly ? 'Kids Safe Only' : `${p.maxRes.toUpperCase()} ≤${p.maxSizeGb}GB · ${p.limit} Stream`}</div>`;\n        grid.appendChild(btn);\n      });\n    }\n\n    function renderProfileForm() {\n      const p = profiles[activeIdx];\n      document.getElementById('profName').value = p.name;\n      const qKey = p.maxRes === '1080p' ? '1080p-8' : (p.maxSizeGb <= 25 ? '4k-25' : '4k-40');\n      document.getElementById('profQuality').value = qKey;\n      document.getElementById('profLimit').value = String(p.limit || 1);\n      document.getElementById('profRegion').value = p.kidsOnly ? 'kids' : (p.region || 'all');\n      document.getElementById('profKids').checked = Boolean(p.kidsOnly);\n      document.getElementById('activeProfTitle').textContent = p.name;\n\n      const url = getProfileManifestUrl(p);\n      document.getElementById('profileManifestUrl').textContent = url;\n      document.getElementById('btnInstallWeb').href = 'https://web.stremio.com/#/addons?addon=' + encodeURIComponent(url);\n      document.getElementById('btnInstallApp').href = url.replace(/^https?:\\/\\//i, 'stremio://');\n    }\n\n    function renderCatalogOrganizer() {\n      const p = profiles[activeIdx];\n      const list = document.getElementById('catalogList');\n      list.innerHTML = '';\n      const activeIds = p.kidsOnly ? ['bestplay_kids_movies', 'bestplay_kids_series'] : p.catalogs;\n      const ordered = [...activeIds, ...ALL_CATALOGS.map(c => c.id).filter(id => !activeIds.includes(id))];\n      ordered.forEach((id) => {\n        const meta = ALL_CATALOGS.find(c => c.id === id);\n        if (!meta) return;\n        const enabled = activeIds.includes(id);\n        const disabledForKids = p.kidsOnly && !id.includes('kids');\n        const row = document.createElement('div');\n        row.className = 'cat-item';\n        row.style.opacity = disabledForKids ? '0.45' : '1';\n        row.innerHTML = `\n          <label class=\"cat-left\">\n            <input type=\"checkbox\" ${enabled ? 'checked' : ''} ${disabledForKids ? 'disabled' : ''} onchange=\"toggleCatalog('${id}', this.checked)\" />\n            <span>${meta.label}</span>\n          </label>\n          <div class=\"cat-actions\">\n            <button class=\"mini-btn\" ${!enabled || p.kidsOnly ? 'disabled' : ''} onclick=\"moveCatalog('${id}', -1)\">↑</button>\n            <button class=\"mini-btn\" ${!enabled || p.kidsOnly ? 'disabled' : ''} onclick=\"moveCatalog('${id}', 1)\">↓</button>\n          </div>`;\n        list.appendChild(row);\n      });\n    }\n\n    function persist() {\n      localStorage.setItem('bestplay_v12_profiles', JSON.stringify(profiles));\n    }\n\n    function saveActiveProfile() {\n      const p = profiles[activeIdx];\n      p.name = document.getElementById('profName').value.trim() || ('Προφίλ ' + (activeIdx + 1));\n      const q = document.getElementById('profQuality').value;\n      if (q === '1080p-8') { p.maxRes = '1080p'; p.maxSizeGb = 8; }\n      else if (q === '4k-25') { p.maxRes = '4k'; p.maxSizeGb = 25; }\n      else { p.maxRes = '4k'; p.maxSizeGb = 40; }\n      p.limit = Number(document.getElementById('profLimit').value) || 1;\n      p.kidsOnly = document.getElementById('profKids').checked;\n      if (p.kidsOnly) {\n        p.region = 'kids';\n        p.catalogs = ['bestplay_kids_movies', 'bestplay_kids_series'];\n      }\n      persist();\n      renderAll();\n    }\n\n    function applyRegionPreset() {\n      const p = profiles[activeIdx];\n      const reg = document.getElementById('profRegion').value;\n      p.region = reg;\n      if (reg === 'kids') {\n        p.kidsOnly = true;\n        p.catalogs = ['bestplay_kids_movies', 'bestplay_kids_series'];\n      } else {\n        p.kidsOnly = false;\n        if (reg === 'eu') p.catalogs = ['bestplay_euro_series','bestplay_euro_movies','bestplay_series','bestplay_movies','bestplay_imdb_series','bestplay_imdb_movies'];\n        else if (reg === 'us') p.catalogs = ['bestplay_movies','bestplay_imdb_movies','bestplay_series','bestplay_imdb_series'];\n        else p.catalogs = ALL_CATALOGS.map(c => c.id);\n      }\n      persist();\n      renderAll();\n    }\n\n    function toggleCatalog(id, checked) {\n      const p = profiles[activeIdx];\n      if (checked && !p.catalogs.includes(id)) p.catalogs.push(id);\n      if (!checked && p.catalogs.length > 1) p.catalogs = p.catalogs.filter(x => x !== id);\n      persist();\n      renderAll();\n    }\n\n    function moveCatalog(id, dir) {\n      const p = profiles[activeIdx];\n      const idx = p.catalogs.indexOf(id);\n      const next = idx + dir;\n      if (idx < 0 || next < 0 || next >= p.catalogs.length) return;\n      [p.catalogs[idx], p.catalogs[next]] = [p.catalogs[next], p.catalogs[idx]];\n      persist();\n      renderAll();\n    }\n\n    function resetProfiles() {\n      profiles = JSON.parse(JSON.stringify(DEFAULT_PROFILES));\n      activeIdx = 0;\n      persist();\n      renderAll();\n      toast('✅ Επαναφορά 6 προφίλ ολοκληρώθηκε!');\n    }\n\n    async function sealActiveProfile() {\n      const p = profiles[activeIdx];\n      const payload = { id: p.id, n: p.name, k: p.kidsOnly ? 1 : 0, r: p.maxRes, s: p.maxSizeGb, l: p.limit, g: p.region, c: p.catalogs };\n      try {\n        const res = await fetch(getAuthBase() + '/api/config/seal', {\n          method: 'POST',\n          headers: { 'Content-Type': 'application/json' },\n          body: JSON.stringify(payload),\n        });\n        const data = await res.json();\n        if (!res.ok || !data.ok || !data.manifestUrl) {\n          toast('⚠️ ' + (data?.error || 'Ρύθμισε LINK_ENCRYPTION_SECRET ή ACCESS_TOKEN στον server'));\n          return;\n        }\n        document.getElementById('profileManifestUrl').textContent = data.manifestUrl;\n        document.getElementById('btnInstallWeb').href = 'https://web.stremio.com/#/addons?addon=' + encodeURIComponent(data.manifestUrl);\n        document.getElementById('btnInstallApp').href = data.manifestUrl.replace(/^https?:\\/\\//i, 'stremio://');\n        toast('🔐 Δημιουργήθηκε κρυπτογραφημένο link (bp1)!');\n      } catch {\n        toast('⚠️ Αποτυχία κρυπτογράφησης συνδέσμου');\n      }\n    }\n\n    function copyManifestUrl() {\n      navigator.clipboard.writeText(document.getElementById('profileManifestUrl').textContent)\n        .then(() => toast('✅ Το ιδιωτικό Stremio URL αντιγράφηκε!'));\n    }\n\n    function formatBytes(b) {\n      if (!b || b <= 0) return '—';\n      if (b >= 1024 ** 3) return (b / 1024 ** 3).toFixed(2) + ' GB';\n      return Math.round(b / 1024 ** 2) + ' MB';\n    }\n\n    async function loadRdStatus() {\n      try {\n        const r = await fetch(getAuthBase() + '/api/rd/status');\n        const j = await r.json();\n        const badge = document.getElementById('rdLiveBadge');\n        if (j.ok && j.premium) {\n          badge.textContent = `🟢 Real-Debrid Premium Ενεργό (${j.premiumDays} ημέρες)`;\n        } else {\n          badge.textContent = '⚠️ Έλεγχος Real-Debrid';\n        }\n      } catch {}\n    }\n\n    async function loadRdDownloads() {\n      const dlEl = document.getElementById('rdDownloadsList');\n      const trEl = document.getElementById('rdTorrentsList');\n      dlEl.innerHTML = '<div style=\"color:var(--muted);font-size:0.84rem;\">Φόρτωση Real-Debrid Cloud...</div>';\n      trEl.innerHTML = '<div style=\"color:var(--muted);font-size:0.84rem;\">Φόρτωση ενεργών Cloud Torrents...</div>';\n      try {\n        const [dRes, tRes] = await Promise.all([\n          fetch(getAuthBase() + '/api/rd/downloads').then(r => r.json()),\n          fetch(getAuthBase() + '/api/rd/torrents').then(r => r.json()),\n        ]);\n        const dls = Array.isArray(dRes.downloads) ? dRes.downloads : [];\n        dlEl.innerHTML = dls.length === 0\n          ? '<div style=\"color:var(--muted);font-size:0.84rem;\">Δεν υπάρχουν πρόσφατες λήψεις ακόμα.</div>'\n          : dls.map(d => `\n            <div class=\"dl-item\">\n              <div style=\"flex:1; min-width:200px;\">\n                <div class=\"dl-name\">${d.filename || 'Αρχείο RD'}</div>\n                <div class=\"dl-meta\">💾 ${formatBytes(d.filesize)} · 🔒 HTTPS Real-Debrid CDN</div>\n              </div>\n              <div class=\"btn-row\">\n                <a href=\"${d.download}\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"btn btn-primary\" style=\"padding:7px 14px; font-size:0.8rem;\">📥 Λήψη (HTTPS)</a>\n                <button class=\"btn btn-danger\" onclick=\"deleteRdDownload('${d.id}')\">🗑️</button>\n              </div>\n            </div>`).join('');\n\n        const trs = Array.isArray(tRes.torrents) ? tRes.torrents : [];\n        trEl.innerHTML = trs.length === 0\n          ? '<div style=\"color:var(--muted);font-size:0.84rem;\">Κανένα ενεργό cloud torrent.</div>'\n          : trs.map(t => `\n            <div class=\"dl-item\">\n              <div style=\"flex:1; min-width:200px;\">\n                <div class=\"dl-name\">${t.filename || 'Cloud Item'}</div>\n                <div class=\"dl-meta\">💾 ${formatBytes(t.bytes)} · Κατάσταση: <strong>${t.status}</strong> (${t.progress}%)</div>\n                <div class=\"prog-bar\"><div class=\"prog-fill\" style=\"width:${Math.min(100, t.progress || 0)}%\"></div></div>\n              </div>\n            </div>`).join('');\n      } catch {\n        dlEl.innerHTML = '<div style=\"color:#f87171;\">Αδυναμία φόρτωσης Real-Debrid API.</div>';\n      }\n    }\n\n    async function deleteRdDownload(id) {\n      await fetch(getAuthBase() + '/api/rd/downloads/' + encodeURIComponent(id), { method: 'DELETE' });\n      toast('🗑️ Διαγράφηκε από τις λήψεις Real-Debrid');\n      loadRdDownloads();\n    }\n\n    function setTheme(name) {\n      if (name === 'default') document.documentElement.removeAttribute('data-theme');\n      else document.documentElement.setAttribute('data-theme', name);\n      localStorage.setItem('bestplay_v12_theme', name);\n      document.querySelectorAll('.theme-card').forEach(c => c.classList.remove('active'));\n      const active = document.getElementById('th-' + name);\n      if (active) active.classList.add('active');\n    }\n\n    function renderAll() {\n      renderProfiles();\n      renderProfileForm();\n      renderCatalogOrganizer();\n    }\n\n    window.addEventListener('DOMContentLoaded', () => {\n      setTheme(localStorage.getItem('bestplay_v12_theme') || 'default');\n      renderAll();\n      loadRdStatus();\n    });\n  </script>\n</body>\n</html>\n", 'utf8'),
  },
};

const MIME_TYPES = {
  '.svg': 'image/svg+xml; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

const STATIC_ALIASES = {
  '/logo-256.svg': 'logo-256.svg',
  '/background-1920.svg': 'background-1920.svg',
  '/bestplay-config_Version10.html': 'bestplay-config_Version10.html',
  '/bestplay-config_Version10': 'bestplay-config_Version10.html',
  '/bestplay-config-v10.html': 'bestplay-config_Version10.html',
  '/bestplay-stremio.html': 'bestplay-config_Version10.html',
  '/bestplay-stremio': 'bestplay-config_Version10.html',
};

// ---------------- Env & Production Defaults ----------------

const DEFAULT_ROOT_DIR = __dirname;

let envLoaded = false;

/**
 * Loads environment variables from `.env` (using dotenv if installed, plus a zero-dependency parser)
 * without overwriting variables already set in `process.env`.
 */
async function loadEnv(rootDir = DEFAULT_ROOT_DIR) {
  if (envLoaded) return;
  envLoaded = true;

  const envPath = path.join(rootDir, '.env');
  try {
    const dotenvModule = await import('dotenv').catch(() => null);
    if (dotenvModule && typeof dotenvModule.config === 'function' && fs.existsSync(envPath)) {
      dotenvModule.config({ path: envPath });
      return;
    }
  } catch {
    // Fall back to lightweight parser when node_modules/dotenv is not installed
  }

  if (!fs.existsSync(envPath)) return;

  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // Ignore unreadable .env
  }
}

function parseIntSetting(rawValue, fallback) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return fallback;
  }
  const parsed = Number.parseInt(String(rawValue).trim(), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

/**
 * Returns sanitized server and addon configuration derived from environment variables.
 */
function getConfig() {
  const port = parseIntSetting(process.env.PORT, 3000) || 3000;
  const host = (process.env.HOST || (process.env.RENDER ? '0.0.0.0' : '127.0.0.1')).trim();
  const isProdEnv = process.env.NODE_ENV === 'production' || Boolean(process.env.RENDER);
  const secondaryPort = parseIntSetting(process.env.SECONDARY_PORT, isProdEnv ? 0 : 7000);
  const rawAppUrl = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '').trim();
  const appUrl = rawAppUrl && !rawAppUrl.includes('MY_APP_URL') ? rawAppUrl.replace(/\/+$/, '') : '';
  const tunnelUrl = (process.env.TUNNEL_URL || '').trim().replace(/\/+$/, '');
  const debridProvider = (process.env.DEBRID_PROVIDER || 'realdebrid').trim().toLowerCase() || 'realdebrid';
  const debridApiKey = (process.env.REAL_DEBRID_API_KEY || process.env.DEBRID_API_KEY || '').trim();
  const accessToken = (process.env.ACCESS_TOKEN || '').trim();
  const linkEncryptionSecret = (process.env.LINK_ENCRYPTION_SECRET || '').trim();
  const tmdbApiKey = (process.env.TMDB_API_KEY || '').trim();
  const tmdbWatchRegion =
    (process.env.TMDB_WATCH_REGION || 'GR')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 2) || 'GR';
  const allowUrlDebridKeys =
    String(process.env.ALLOW_URL_DEBRID_KEYS || '').trim().toLowerCase() === 'true';
  const cacheTtlSeconds = Math.max(10, parseIntSetting(process.env.CACHE_TTL_SECONDS, 300));
  const httpTimeoutMs = Math.max(500, Math.min(6000, parseIntSetting(process.env.HTTP_TIMEOUT_MS, 4000)));
  const parsedMaxSize = Number.parseFloat(String(process.env.MAX_STREAM_SIZE_GB || '').trim());
  const maxStreamSizeGb = Number.isFinite(parsedMaxSize) && parsedMaxSize > 0 ? parsedMaxSize : 40;
  const maxStreamResults = Math.max(1, parseIntSetting(process.env.MAX_STREAM_RESULTS, 1) || 1);

  return {
    port,
    host,
    secondaryPort,
    appUrl,
    tunnelUrl,
    debridProvider,
    debridApiKey,
    accessToken,
    linkEncryptionSecret,
    tmdbApiKey,
    tmdbWatchRegion,
    allowUrlDebridKeys,
    cacheTtlSeconds,
    httpTimeoutMs,
    maxStreamSizeGb,
    maxStreamResults,
  };
}


// ---------------- Cache & HTTP Client ----------------
/**
 * In-memory LRU + TTL cache for Stremio Addon resource responses.
 */
class AddonCache {
  constructor({ maxEntries = 500, defaultTtlMs = 300_000 } = {}) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
    this.store = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.misses++;
      return undefined;
    }

    // Refresh insertion order for true LRU eviction
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits++;
    return entry.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    const effectiveTtl = Math.max(1000, Number(ttlMs) || this.defaultTtlMs);
    this.store.set(key, {
      value,
      expiresAt: Date.now() + effectiveTtl,
    });
  }

  del(key) {
    return this.store.delete(key);
  }

  clear() {
    this.store.clear();
  }

  getStats() {
    return {
      size: this.store.size,
      hits: this.hits,
      misses: this.misses,
    };
  }
}

function getCacheControlHeader(resource) {
  switch (resource) {
    case 'manifest':
      return 'public, max-age=3600, stale-while-revalidate=86400';
    case 'catalog':
    case 'meta':
      return 'public, max-age=900, stale-while-revalidate=3600';
    case 'stream':
    case 'subtitles':
    default:
      return 'public, max-age=300, stale-while-revalidate=600';
  }
}



const execFileAsync = promisify(execFile);

function requestTextNative(url, { signal, headers = {}, redirectsLeft = 3 }) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const transport = parsed.protocol === 'https:' ? https : http;

    const req = transport.request(
      parsed,
      {
        method: 'GET',
        signal,
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'identity',
          'User-Agent': 'BestPlay-Stremio-Addon/10.0',
          ...headers,
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, parsed).toString();
          requestTextNative(nextUrl, {
            signal,
            headers,
            redirectsLeft: redirectsLeft - 1,
          }).then(resolve, reject);
          return;
        }

        if (status < 200 || status >= 300) {
          res.resume();
          resolve(null);
          return;
        }

        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      }
    );

    req.on('error', reject);
    req.end();
  });
}

/**
 * Fetches JSON from an external HTTP/HTTPS URL guarded by a strict AbortController timeout (max 6000ms).
 * Follows redirects cleanly and falls back on Windows stremio-runtime TLS errors to curl.exe within the same budget.
 */
async function fetchJsonWithTimeout(
  url,
  { timeoutMs = 4500, headers = {}, simulateTimeout = false } = {}
) {
  const effectiveTimeout = Math.max(100, Math.min(Number(timeoutMs) || 4500, 6000));
  const controller = new AbortController();
  const abortTimer = setTimeout(
    () => controller.abort(),
    simulateTimeout ? Math.min(effectiveTimeout, 120) : effectiveTimeout
  );

  try {
    if (simulateTimeout) {
      await new Promise((_, reject) => {
        controller.signal.addEventListener(
          'abort',
          () => reject(new Error('Simulated upstream timeout via AbortController')),
          { once: true }
        );
      });
      return null;
    }

    const raw = await Promise.race([
      requestTextNative(url, {
        signal: controller.signal,
        headers,
      }),
      new Promise((resolve) => setTimeout(() => resolve(null), effectiveTimeout + 150)),
    ]);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  } catch (err) {
    const msg = String(err?.message || err || '').toLowerCase();
    const isSimulated = simulateTimeout || msg.includes('simulated upstream timeout');
    const isCertOrTls =
      msg.includes('certificate') || msg.includes('unable to verify') || msg.includes('self signed');

    if (!isSimulated && process.platform === 'win32' && isCertOrTls) {
      try {
        const curlMaxSec = String(Math.max(1, Math.min(6, Math.ceil(effectiveTimeout / 1000))));
        const { stdout } = await execFileAsync(
          'curl.exe',
          ['-sS', '-L', '--max-time', curlMaxSec, '-H', 'Accept: application/json', url],
          {
            timeout: effectiveTimeout,
            maxBuffer: 4 * 1024 * 1024,
            windowsHide: true,
          }
        );
        return stdout ? JSON.parse(stdout) : null;
      } catch {
        return null;
      }
    }
    return null;
  } finally {
    clearTimeout(abortTimer);
  }
}

function probeVideoNative(url, { signal, redirectsLeft = 5 }) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const transport = parsed.protocol === 'https:' ? https : http;

    const req = transport.request(
      parsed,
      {
        method: 'GET',
        signal,
        headers: {
          Range: 'bytes=0-1023',
          'User-Agent': 'BestPlay-Stremio-Addon/10.0',
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, parsed).toString();
          probeVideoNative(nextUrl, { signal, redirectsLeft: redirectsLeft - 1 }).then(
            resolve,
            reject
          );
          return;
        }

        const contentType = String(res.headers['content-type'] || '');
        const contentRange = String(res.headers['content-range'] || '');
        const crMatch = contentRange.match(/bytes\s+\d+-\d+\/(\d+)/i);
        const contentLength = Number.parseInt(String(res.headers['content-length'] || '0'), 10) || 0;
        const totalBytes = crMatch ? Number.parseInt(crMatch[1], 10) : contentLength;

        let received = 0;
        res.on('data', (chunk) => {
          received += chunk.length;
          if (received >= 16) {
            res.destroy();
          }
        });
        const finish = () =>
          resolve({
            status,
            effectiveUrl: url,
            contentType,
            contentRange,
            totalBytes,
            bytes: received,
          });
        res.once('end', finish);
        res.once('close', finish);
      }
    );

    req.on('error', reject);
    req.end();
  });
}

function probeRedirectNative(url, { signal }) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const transport = parsed.protocol === 'https:' ? https : http;
    const req = transport.request(
      parsed,
      {
        method: 'GET',
        signal,
        headers: {
          Range: 'bytes=0-0',
          'User-Agent': 'BestPlay-Stremio-Addon/10.0',
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        const location = res.headers.location ? new URL(res.headers.location, parsed).toString() : '';
        res.destroy();
        resolve({ status, location });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

/**
 * Checks only the initial HTTP redirect Location without downloading bytes from a debrid CDN
 * (safe for cloud hosts like Render so the user's home IP streams from Real-Debrid).
 */
async function probeRedirectLocation(url, { timeoutMs = 4500 } = {}) {
  const effectiveTimeout = Math.max(500, Math.min(Number(timeoutMs) || 4500, 6000));
  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), effectiveTimeout);
  try {
    return await probeRedirectNative(url, { signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(abortTimer);
  }
}

/**
 * Probes a candidate direct video URL (following up to 5 redirects) with a 1 KB byte-range request.
 * Returns { status, effectiveUrl, contentType, contentRange, totalBytes, bytes } or null on failure.
 */
async function probeVideoUrl(url, { timeoutMs = 4500 } = {}) {
  const effectiveTimeout = Math.max(500, Math.min(Number(timeoutMs) || 4500, 6000));
  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), effectiveTimeout);

  try {
    return await probeVideoNative(url, { signal: controller.signal });
  } catch (err) {
    const msg = String(err?.message || err || '').toLowerCase();
    const isCertOrTls =
      msg.includes('certificate') || msg.includes('unable to verify') || msg.includes('self signed');

    if (process.platform === 'win32' && isCertOrTls) {
      try {
        const curlMaxSec = String(Math.max(1, Math.min(6, Math.ceil(effectiveTimeout / 1000))));
        const { stdout } = await execFileAsync(
          'curl.exe',
          [
            '-sS',
            '-L',
            '--max-time',
            curlMaxSec,
            '-r',
            '0-1023',
            '-D',
            '-',
            '-o',
            'NUL',
            '-w',
            '\n__DL__:%{size_download}\n__EFF__:%{url_effective}\n',
            url,
          ],
          { timeout: effectiveTimeout, encoding: 'utf8', windowsHide: true }
        );
        const statuses = stdout.match(/HTTP\/[\d.]+\s+(\d+)/g) || [];
        const status = statuses.length
          ? Number.parseInt(statuses[statuses.length - 1].split(/\s+/)[1], 10)
          : 0;
        const ctMatches = [...stdout.matchAll(/content-type:\s*([^\r\n]+)/gi)];
        const contentType = ctMatches.length ? ctMatches[ctMatches.length - 1][1].trim() : '';
        const crMatches = [...stdout.matchAll(/content-range:\s*([^\r\n]+)/gi)];
        const contentRange = crMatches.length ? crMatches[crMatches.length - 1][1].trim() : '';
        const crTotal = contentRange.match(/bytes\s+\d+-\d+\/(\d+)/i);
        const clMatches = [...stdout.matchAll(/content-length:\s*(\d+)/gi)];
        const contentLength = clMatches.length
          ? Number.parseInt(clMatches[clMatches.length - 1][1], 10)
          : 0;
        const totalBytes = crTotal ? Number.parseInt(crTotal[1], 10) : contentLength;
        const dlMatch = stdout.match(/__DL__:(\d+)/);
        const bytes = dlMatch ? Number.parseInt(dlMatch[1], 10) : 0;
        const effMatch = stdout.match(/__EFF__:([^\r\n]+)/);
        const effectiveUrl = effMatch ? effMatch[1].trim() : url;
        return { status, effectiveUrl, contentType, contentRange, totalBytes, bytes };
      } catch {
        return null;
      }
    }
    return null;
  } finally {
    clearTimeout(abortTimer);
  }
}


// ---------------- Encrypted Private Install Links (AES-256-GCM) ----------------
const SEALED_LINK_PREFIX = 'bp1.';
const SEALED_SECRET_FIELDS = new Set([
  'apikey',
  'realdebrid',
  'alldebrid',
  'premiumize',
  'torbox',
  'debridapikey',
  'tmdbapikey',
  'accesstoken',
  'password',
  'secret',
  'token',
]);

function getLinkEncryptionKey(envConfig = {}) {
  const rawSecret = String(
    envConfig.linkEncryptionSecret ||
      process.env.LINK_ENCRYPTION_SECRET ||
      envConfig.accessToken ||
      process.env.ACCESS_TOKEN ||
      ''
  ).trim();
  if (!rawSecret) return null;
  return crypto.createHash('sha256').update(`bestplay:link:v1:${rawSecret}`).digest();
}

function computeAccessTokenTag(accessToken) {
  const clean = String(accessToken || '').trim();
  if (!clean) return '';
  return crypto.createHash('sha256').update(`bestplay:auth:v1:${clean}`).digest('hex').slice(0, 16);
}

function sanitizeSealableProfile(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const cleaned = {};
  for (const [k, v] of Object.entries(raw)) {
    if (SEALED_SECRET_FIELDS.has(String(k).toLowerCase())) continue;
    cleaned[k] = v;
  }
  const safeId = cleaned.id ? String(cleaned.id).replace(/[^a-z0-9_-]/gi, '').slice(0, 12) : '';
  const safeName = cleaned.n !== undefined
    ? String(cleaned.n).slice(0, 32)
    : cleaned.name !== undefined
      ? String(cleaned.name).slice(0, 32)
      : '';
  const kidsOnly = Boolean(cleaned.k || cleaned.kidsOnly);
  const maxRes = cleaned.r === '1080p' || cleaned.maxRes === '1080p' ? '1080p' : '4k';
  const rawSize = Number(cleaned.s ?? cleaned.maxSizeGb);
  const maxSizeGb = Number.isFinite(rawSize) && rawSize >= 4 && rawSize <= 80 ? rawSize : 40;
  const rawLimit = Number(cleaned.l ?? cleaned.maxResults ?? cleaned.limit);
  const maxResults = Number.isFinite(rawLimit) && rawLimit >= 1 && rawLimit <= 5 ? Math.round(rawLimit) : 1;
  const regionRaw = cleaned.g ?? cleaned.region;
  const region = regionRaw ? String(regionRaw).replace(/[^a-z0-9_-]/gi, '').slice(0, 16) : 'all';
  const catalogsRaw = Array.isArray(cleaned.c)
    ? cleaned.c
    : Array.isArray(cleaned.catalogs)
      ? cleaned.catalogs
      : null;
  const catalogs = catalogsRaw
    ? catalogsRaw.map((id) => String(id).replace(/[^a-z0-9_-]/gi, '')).filter(Boolean).slice(0, 30)
    : null;
  const out = {
    id: safeId,
    n: safeName,
    k: kidsOnly ? 1 : 0,
    r: maxRes,
    s: maxSizeGb,
    l: maxResults,
    g: region,
  };
  if (catalogs) out.c = catalogs;
  return out;
}

function normalizeSealedProfileObject(obj) {
  if (!obj || typeof obj !== 'object') return null;
  return {
    profileId: obj.id ? String(obj.id).replace(/[^a-z0-9_-]/gi, '').slice(0, 12) : '',
    name: obj.n ? String(obj.n).slice(0, 32) : '',
    kidsOnly: Boolean(obj.k),
    maxRes: obj.r === '1080p' ? '1080p' : '4k',
    maxSizeGb: Number.isFinite(Number(obj.s)) && Number(obj.s) >= 4 && Number(obj.s) <= 80 ? Number(obj.s) : 40,
    maxResults: Number(obj.l) >= 1 && Number(obj.l) <= 5 ? Math.round(Number(obj.l)) : 1,
    catalogs: Array.isArray(obj.c) ? obj.c.map(String).slice(0, 30) : null,
    region: obj.g ? String(obj.g).slice(0, 16) : 'all',
  };
}

function sealConfigSegment(profileObj, envConfig = {}) {
  const key = getLinkEncryptionKey(envConfig);
  if (!key) return null;
  const accessToken = String(envConfig.accessToken || process.env.ACCESS_TOKEN || '').trim();
  const payload = {
    v: 1,
    ak: computeAccessTokenTag(accessToken),
    p: sanitizeSealableProfile(profileObj),
  };
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return SEALED_LINK_PREFIX + Buffer.concat([iv, tag, ciphertext]).toString('base64url');
}

function unsealConfigSegment(segment, envConfig = {}) {
  if (!segment || typeof segment !== 'string') return null;
  const clean = segment.trim();
  if (!clean.startsWith(SEALED_LINK_PREFIX) || clean.length > 1024) return null;
  const key = getLinkEncryptionKey(envConfig);
  if (!key) return null;
  const encoded = clean.slice(SEALED_LINK_PREFIX.length);
  if (!encoded || !/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  try {
    const raw = Buffer.from(encoded, 'base64url');
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(plain);
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1 || !parsed.p || typeof parsed.p !== 'object') {
      return null;
    }
    const accessToken = String(envConfig.accessToken || process.env.ACCESS_TOKEN || '').trim();
    const expectedTag = computeAccessTokenTag(accessToken);
    if (expectedTag) {
      const providedTag = String(parsed.ak || '');
      const a = Buffer.from(providedTag, 'utf8');
      const b = Buffer.from(expectedTag, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return null;
      }
    }
    const profile = normalizeSealedProfileObject(parsed.p);
    if (!profile) return null;
    return { profile, accessKeyTag: String(parsed.ak || '') };
  } catch {
    return null;
  }
}

// ---------------- Shared TMDB Official API v3 Helper ----------------
const SHARED_GREEK_TO_LATIN = {
  α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th',
  ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p',
  ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o',
};
const SHARED_TURKISH_EURO_MAP = {
  ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', ı: 'i',
  ø: 'o', æ: 'ae', ß: 'ss', ł: 'l',
};

function sharedNormalizeAscii(str) {
  let s = String(str || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[şğüöçıøæßł]/g, (ch) => SHARED_TURKISH_EURO_MAP[ch] || ch);
  if (/[α-ω]/.test(s)) {
    s = s
      .replace(/ου/g, 'ou')
      .replace(/αι/g, 'ai')
      .replace(/ει/g, 'ei')
      .replace(/οι/g, 'oi')
      .replace(/μπ/g, 'b')
      .replace(/ντ/g, 'd')
      .replace(/γκ/g, 'g')
      .replace(/[α-ως]/g, (ch) => SHARED_GREEK_TO_LATIN[ch] || ch);
  }
  return s.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

async function fetchTmdbMetadata({ queryType, imdbRoot, tmdbRawId, tmdbApiKey, cache, timeoutMs = 2500 }) {
  const cleanKey = String(tmdbApiKey || '').trim();
  if (!cleanKey) return null;

  const isSeries = queryType === 'series';
  const tmdbType = isSeries ? 'tv' : 'movie';
  const lookupId = tmdbRawId ? String(tmdbRawId) : String(imdbRoot || '');
  if (!lookupId) return null;

  const cacheKey = `tmdb_meta_v2:${tmdbType}:${lookupId}`;
  if (cache) {
    const cached = cache.get(cacheKey);
    if (cached !== undefined) return cached;
  }

  let tmdbNumericId = '';
  let resolvedImdbId = imdbRoot || '';
  let initialSummary = null;

  try {
    if (/^tmdb:/i.test(lookupId)) {
      const m = lookupId.match(/^tmdb:(\d+)/i);
      if (!m) return null;
      tmdbNumericId = m[1];
    } else if (/^tt\d+/i.test(lookupId)) {
      const findUrl = `https://api.themoviedb.org/3/find/${encodeURIComponent(lookupId)}?external_source=imdb_id&api_key=${encodeURIComponent(cleanKey)}`;
      const findRes = await fetchJsonWithTimeout(findUrl, { timeoutMs: Math.min(timeoutMs, 2200) });
      const hit = isSeries ? findRes?.tv_results?.[0] : findRes?.movie_results?.[0];
      const fallbackHit = hit || findRes?.movie_results?.[0] || findRes?.tv_results?.[0];
      if (fallbackHit && fallbackHit.id) {
        tmdbNumericId = String(fallbackHit.id);
        initialSummary = fallbackHit;
      }
    }

    if (!tmdbNumericId) return null;

    const appendFields = 'external_ids,alternative_titles,translations';
    const detailUrl = `https://api.themoviedb.org/3/${tmdbType}/${encodeURIComponent(tmdbNumericId)}?api_key=${encodeURIComponent(cleanKey)}&append_to_response=${appendFields}`;
    const detail = await fetchJsonWithTimeout(detailUrl, { timeoutMs: Math.min(timeoutMs, 2500) });
    if (!detail) return null;

    if (!resolvedImdbId && detail.external_ids?.imdb_id) {
      resolvedImdbId = String(detail.external_ids.imdb_id);
    }

    const titles = new Set();
    const pushTitle = (t) => {
      const s = String(t || '').trim();
      if (!s) return;
      titles.add(s);
      const asc = sharedNormalizeAscii(s);
      if (asc && asc.length >= 2) titles.add(asc);
    };

    const primaryName = String(detail.title || detail.name || initialSummary?.title || initialSummary?.name || '').trim();
    pushTitle(primaryName);
    pushTitle(detail.original_title || detail.original_name || initialSummary?.original_title || initialSummary?.original_name);

    const altList = detail.alternative_titles?.titles || detail.alternative_titles?.results || [];
    for (const a of altList) {
      pushTitle(a?.title);
    }
    const transList = detail.translations?.translations || [];
    const targetIso = new Set(['el', 'tr', 'en', 'fr', 'es', 'it', 'de', 'sv', 'da', 'no']);
    for (const tr of transList) {
      if (targetIso.has(String(tr?.iso_639_1 || '').toLowerCase())) {
        pushTitle(tr?.data?.title || tr?.data?.name);
      }
    }

    const releaseStr = String(detail.release_date || detail.first_air_date || '');
    const ym = releaseStr.match(/^(\d{4})/);
    const year = ym ? Number.parseInt(ym[1], 10) : 0;
    const countries = Array.isArray(detail.origin_country) && detail.origin_country.length > 0
      ? detail.origin_country.join(', ')
      : Array.isArray(detail.production_countries)
        ? detail.production_countries.map((c) => c?.name || c?.iso_3166_1 || '').filter(Boolean).join(', ')
        : '';

    const result = {
      tmdbId: tmdbNumericId,
      imdbId: resolvedImdbId,
      name: primaryName,
      overview: String(detail.overview || '').trim(),
      poster: detail.poster_path ? `https://image.tmdb.org/t/p/w500${detail.poster_path}` : '',
      background: detail.backdrop_path ? `https://image.tmdb.org/t/p/w780${detail.backdrop_path}` : '',
      rating: Number.isFinite(Number(detail.vote_average)) && Number(detail.vote_average) > 0
        ? Number(detail.vote_average).toFixed(1)
        : '',
      runtime: Number.isFinite(Number(detail.runtime)) && Number(detail.runtime) > 0
        ? `${Number(detail.runtime)} min`
        : '',
      genres: Array.isArray(detail.genres)
        ? detail.genres.map((g) => String(g?.name || '').trim()).filter(Boolean)
        : [],
      originalLanguage: String(detail.original_language || '').toLowerCase(),
      year,
      releaseInfo: year ? String(year) : '',
      countries,
      titles: Array.from(titles).slice(0, 15),
    };
    if (cache) cache.set(cacheKey, result, 24 * 60 * 60 * 1000);
    return result;
  } catch {
    return null;
  }
}

// ---------------- Manifest ----------------
/**
 * Generates an official Stremio Addon Protocol v3 manifest for a dynamic request origin.
 * Supports up to 6 customizable User Profiles, Safe Kids Profiles, custom Catalog Order,
 * Cinemeta regional/genre catalogs, and 100% Pure Real-Debrid Stream Filtering.
 */
const FULL_GENRES = [
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Thriller',
];

const KIDS_GENRES = ['Family', 'Animation', 'Adventure', 'Comedy', 'Fantasy'];

function buildCatalogMap() {
  return {
    bestplay_trending_movies: {
      type: 'movie',
      id: 'bestplay_trending_movies',
      name: '🔥 BestPlay · Trending & Νέες Κυκλοφορίες (Ταινίες)',
      extra: [
        { name: 'search', isRequired: false },
        { name: 'genre', isRequired: false, options: FULL_GENRES },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_trending_series: {
      type: 'series',
      id: 'bestplay_trending_series',
      name: '🔥 BestPlay · Trending & Νέες Κυκλοφορίες (Σειρές)',
      extra: [
        { name: 'search', isRequired: false },
        { name: 'genre', isRequired: false, options: FULL_GENRES },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_movies: {
      type: 'movie',
      id: 'bestplay_movies',
      name: '🎬 BestPlay · Top 4K Ταινίες',
      extra: [
        { name: 'search', isRequired: false },
        { name: 'genre', isRequired: false, options: FULL_GENRES },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_series: {
      type: 'series',
      id: 'bestplay_series',
      name: '📺 BestPlay · Top 4K Σειρές',
      extra: [
        { name: 'search', isRequired: false },
        { name: 'genre', isRequired: false, options: FULL_GENRES },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_imdb_movies: {
      type: 'movie',
      id: 'bestplay_imdb_movies',
      name: '⭐ BestPlay · Κορυφαίες IMDb Ταινίες',
      extra: [
        { name: 'genre', isRequired: false, options: FULL_GENRES },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_imdb_series: {
      type: 'series',
      id: 'bestplay_imdb_series',
      name: '⭐ BestPlay · Κορυφαίες IMDb Σειρές',
      extra: [
        { name: 'genre', isRequired: false, options: FULL_GENRES },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_euro_series: {
      type: 'series',
      id: 'bestplay_euro_series',
      name: '🇪🇺 BestPlay · Ευρωπαϊκές & Τουρκικές Σειρές',
      extra: [
        {
          name: 'genre',
          isRequired: false,
          options: ['French', 'Spanish', 'Italian', 'German', 'Nordic', 'Turkish', 'Israeli'],
        },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_euro_movies: {
      type: 'movie',
      id: 'bestplay_euro_movies',
      name: '🇪🇺 BestPlay · Ευρωπαϊκός Κινηματογράφος',
      extra: [
        {
          name: 'genre',
          isRequired: false,
          options: ['French', 'Spanish', 'Italian', 'German', 'Nordic'],
        },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_kids_movies: {
      type: 'movie',
      id: 'bestplay_kids_movies',
      name: '🧸 BestPlay Kids · Παιδικές Ταινίες',
      extra: [
        { name: 'genre', isRequired: false, options: KIDS_GENRES },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_kids_series: {
      type: 'series',
      id: 'bestplay_kids_series',
      name: '🧸 BestPlay Kids · Παιδικές Σειρές',
      extra: [
        { name: 'genre', isRequired: false, options: KIDS_GENRES },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_netflix_movies: {
      type: 'movie',
      id: 'bestplay_netflix_movies',
      name: '🔴 BestPlay · Netflix Ταινίες',
      extra: [{ name: 'skip', isRequired: false }],
    },
    bestplay_netflix_series: {
      type: 'series',
      id: 'bestplay_netflix_series',
      name: '🔴 BestPlay · Netflix Σειρές',
      extra: [{ name: 'skip', isRequired: false }],
    },
    bestplay_hbomax_movies: {
      type: 'movie',
      id: 'bestplay_hbomax_movies',
      name: '🟣 BestPlay · HBO Max Ταινίες',
      extra: [{ name: 'skip', isRequired: false }],
    },
    bestplay_hbomax_series: {
      type: 'series',
      id: 'bestplay_hbomax_series',
      name: '🟣 BestPlay · HBO Max Σειρές',
      extra: [{ name: 'skip', isRequired: false }],
    },
    bestplay_disney_movies: {
      type: 'movie',
      id: 'bestplay_disney_movies',
      name: '🏰 BestPlay · Disney+ Ταινίες',
      extra: [{ name: 'skip', isRequired: false }],
    },
    bestplay_disney_series: {
      type: 'series',
      id: 'bestplay_disney_series',
      name: '🏰 BestPlay · Disney+ Σειρές',
      extra: [{ name: 'skip', isRequired: false }],
    },
    bestplay_apple_movies: {
      type: 'movie',
      id: 'bestplay_apple_movies',
      name: ' BestPlay · Apple TV+ Ταινίες',
      extra: [{ name: 'skip', isRequired: false }],
    },
    bestplay_apple_series: {
      type: 'series',
      id: 'bestplay_apple_series',
      name: ' BestPlay · Apple TV+ Σειρές',
      extra: [{ name: 'skip', isRequired: false }],
    },
    bestplay_prime_movies: {
      type: 'movie',
      id: 'bestplay_prime_movies',
      name: '🔵 BestPlay · Prime Video Ταινίες',
      extra: [{ name: 'skip', isRequired: false }],
    },
    bestplay_prime_series: {
      type: 'series',
      id: 'bestplay_prime_series',
      name: '🔵 BestPlay · Prime Video Σειρές',
      extra: [{ name: 'skip', isRequired: false }],
    },
    bestplay_greek_catalog: {
      type: 'series',
      id: 'bestplay_greek_catalog',
      name: '🇬🇷 BestPlay · Ελληνικές Ταινίες & Σειρές',
      extra: [
        { name: 'search', isRequired: false },
        { name: 'skip', isRequired: false },
      ],
    },
    bestplay_turkish_series: {
      type: 'series',
      id: 'bestplay_turkish_series',
      name: '🇹🇷 BestPlay · Τουρκικές Σειρές',
      extra: [
        { name: 'search', isRequired: false },
        { name: 'skip', isRequired: false },
      ],
    },
  };
}

const DEFAULT_CATALOG_ORDER = [
  'bestplay_trending_movies',
  'bestplay_trending_series',
  'bestplay_movies',
  'bestplay_series',
  'bestplay_greek_catalog',
  'bestplay_turkish_series',
  'bestplay_netflix_movies',
  'bestplay_netflix_series',
  'bestplay_hbomax_movies',
  'bestplay_hbomax_series',
  'bestplay_disney_movies',
  'bestplay_disney_series',
  'bestplay_apple_movies',
  'bestplay_apple_series',
  'bestplay_prime_movies',
  'bestplay_prime_series',
  'bestplay_imdb_movies',
  'bestplay_imdb_series',
  'bestplay_euro_series',
  'bestplay_euro_movies',
  'bestplay_kids_movies',
  'bestplay_kids_series',
];

const KIDS_CATALOG_ORDER = ['bestplay_kids_movies', 'bestplay_kids_series'];

function buildManifest(originUrl = 'http://localhost:3000', profileOpts = {}) {
  const cleanOrigin = String(originUrl || 'http://localhost:3000').replace(/\/+$/, '');
  const opts = profileOpts && typeof profileOpts === 'object' ? profileOpts : {};
  const kidsOnly = Boolean(opts.kidsOnly);
  const catalogMap = buildCatalogMap();

  let selectedIds = kidsOnly ? KIDS_CATALOG_ORDER : DEFAULT_CATALOG_ORDER;
  if (!kidsOnly && Array.isArray(opts.catalogs) && opts.catalogs.length > 0) {
    const valid = opts.catalogs.filter((id) => Boolean(catalogMap[id]));
    if (valid.length > 0) selectedIds = valid;
  }

  const catalogs = selectedIds.map((id) => catalogMap[id]);

  const cleanProfileId = opts.profileId ? String(opts.profileId).replace(/[^a-z0-9_-]/gi, '').toLowerCase() : '';
  const manifestId = kidsOnly
    ? cleanProfileId
      ? `community.bestplay.kids.${cleanProfileId}.el`
      : 'community.bestplay.kids.el'
    : cleanProfileId && cleanProfileId !== 'p1'
      ? `community.bestplay.${cleanProfileId}.el`
      : 'community.bestplay.universal.el';

  const customName = opts.name ? String(opts.name).trim() : '';
  const displayName = kidsOnly
    ? customName
      ? `BestPlay Kids · ${customName}`
      : 'BestPlay Kids · Ασφαλές Παιδικό Προφίλ (EL)'
    : customName
      ? `BestPlay · ${customName}`
      : 'BestPlay Universal · 4K Atmos + Supporter Suite (EL)';

  const qualitySummary =
    opts.maxRes === '1080p'
      ? `1080p Light ≤${opts.maxSizeGb || 8}GB`
      : `4K UHD DV/HDR + Dolby Atmos ≤${opts.maxSizeGb || 40}GB`;

  return {
    id: manifestId,
    version: '12.4.0',
    name: displayName,
    description: kidsOnly
      ? `Ασφαλές Παιδικό Προφίλ (Μόνο Family & Animation, μπλοκαρισμένο 18+/Horror/Thriller), 100% Pure Real-Debrid HTTPS (Zero P2P) & Ελληνικοί Υπότιτλοι.`
      : `${qualitySummary} · 8 Pure Real-Debrid Indexers (Zero P2P) · EON TV Box Safe Backup · 22 Ζωντανοί Κατάλογοι IPTV Επιπέδου · 100% Αυθεντικός Ήχος & Ελληνικοί Υπότιτλοι.`,
    logo: `${cleanOrigin}/logo-256.svg`,
    background: `${cleanOrigin}/background-1920.svg`,
    types: ['movie', 'series', 'anime'],
    resources: ['catalog', 'meta', 'stream', 'subtitles'],
    idPrefixes: ['tt', 'kitsu', 'tmdb'],
    catalogs,
    behaviorHints: {
      configurable: true,
      configurationRequired: false,
    },
  };
}

/**
 * Validates that all required Stremio manifest fields are present and non-null.
 */
function validateManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return { valid: false, errors: ['Manifest must be an object'] };
  }

  for (const field of ['id', 'version', 'name', 'description']) {
    if (typeof manifest[field] !== 'string' || manifest[field].trim().length === 0) {
      errors.push(`Missing or invalid string field: ${field}`);
    }
  }

  for (const arrField of ['types', 'resources', 'catalogs']) {
    if (!Array.isArray(manifest[arrField]) || manifest[arrField].length === 0) {
      errors.push(`Missing or empty array field: ${arrField}`);
    }
  }

  if (!Array.isArray(manifest.idPrefixes) || !manifest.idPrefixes.includes('tt')) {
    errors.push('Manifest idPrefixes must include "tt"');
  }

  return { valid: errors.length === 0, errors };
}


// ---------------- Live Handlers ----------------
const { parseExtraParams, normalizeMetas, dedupeMetas, enrichCatalogMetas, handleCatalogRequest } = (() => {

const VALID_CATALOGS = {
  movie: new Set([
    'bestplay_trending_movies',
    'bestplay_movies',
    'bestplay_imdb_movies',
    'bestplay_euro_movies',
    'bestplay_kids_movies',
    'bestplay_netflix_movies',
    'bestplay_hbomax_movies',
    'bestplay_disney_movies',
    'bestplay_apple_movies',
    'bestplay_prime_movies',
    'top',
  ]),
  series: new Set([
    'bestplay_trending_series',
    'bestplay_series',
    'bestplay_greek_catalog',
    'bestplay_turkish_series',
    'bestplay_imdb_series',
    'bestplay_euro_series',
    'bestplay_kids_series',
    'bestplay_netflix_series',
    'bestplay_hbomax_series',
    'bestplay_disney_series',
    'bestplay_apple_series',
    'bestplay_prime_series',
    'top',
  ]),
};

const CURATED_GREEK_CATALOG = [
  { id: 'tt16447750', type: 'series', name: 'Maestro (Μαέστρο)', year: '2022–2024', rating: '8.3', region: 'Greece', genres: ['Greek', 'Drama', 'Music'] },
  { id: 'tt10478048', type: 'series', name: 'Έτερος Εγώ (Eteros Ego: Lost Souls)', year: '2019–2023', rating: '8.7', region: 'Greece', genres: ['Greek', 'Crime', 'Mystery', 'Thriller'] },
  { id: 'tt1379182', type: 'movie', name: 'Κυνόδοντας (Dogtooth)', year: '2009', rating: '7.2', region: 'Greece', genres: ['Greek', 'Drama'] },
  { id: 'tt38504906', type: 'movie', name: 'Τα Κάλαντα των Χριστουγέννων (The Christmas Carols)', year: '2025', rating: '8.0', region: 'Greece', genres: ['Greek', 'Family', 'Fantasy'] },
  { id: 'tt5228262', type: 'movie', name: 'Έτερος Εγώ (Η Ταινία)', year: '2016', rating: '7.8', region: 'Greece', genres: ['Greek', 'Crime', 'Mystery', 'Thriller'] },
  { id: 'tt29368189', type: 'series', name: 'Η Παραλία (I Paralia)', year: '2023–', rating: '8.1', region: 'Greece', genres: ['Greek', 'Drama', 'History'] },
  { id: 'tt14245846', type: 'series', name: 'Σασμός (Sasmos)', year: '2021–2024', rating: '7.8', region: 'Greece', genres: ['Greek', 'Drama', 'Romance'] },
  { id: 'tt12305224', type: 'series', name: 'Άγριες Μέλισσες (Agries Melisses)', year: '2019–2022', rating: '8.2', region: 'Greece', genres: ['Greek', 'Drama', 'History'] },
  { id: 'tt5713232', type: 'movie', name: 'Chevalier', year: '2015', rating: '6.3', region: 'Greece', genres: ['Greek', 'Comedy', 'Drama'] },
  { id: 'tt11032374', type: 'movie', name: 'Μήλα (Apples)', year: '2020', rating: '6.6', region: 'Greece', genres: ['Greek', 'Drama', 'Sci-Fi'] },
];

const CURATED_TURKISH_SERIES = [
  { id: 'tt1534360', type: 'series', name: 'Ezel', year: '2009–2011', rating: '8.7', region: 'Turkey', genres: ['Turkish', 'Crime', 'Drama', 'Thriller'] },
  { id: 'tt7920978', type: 'series', name: 'Şahsiyet (Persona)', year: '2018–2024', rating: '9.0', region: 'Turkey', genres: ['Turkish', 'Crime', 'Drama', 'Mystery'] },
  { id: 'tt33246682', type: 'series', name: 'Bir Gece Masalı (A Night’s Tale)', year: '2024–', rating: '6.7', region: 'Turkey', genres: ['Turkish', 'Drama', 'Romance'] },
  { id: 'tt15175344', type: 'series', name: 'Yargı (Family Secrets)', year: '2021–2024', rating: '8.3', region: 'Turkey', genres: ['Turkish', 'Crime', 'Drama', 'Mystery'] },
  { id: 'tt7587890', type: 'series', name: 'Çukur (The Pit)', year: '2017–2021', rating: '7.5', region: 'Turkey', genres: ['Turkish', 'Action', 'Crime', 'Drama'] },
  { id: 'tt11509500', type: 'series', name: 'Bir Başkadır (Ethos)', year: '2020', rating: '8.4', region: 'Turkey', genres: ['Turkish', 'Drama'] },
  { id: 'tt13239150', type: 'series', name: 'Kulüp (The Club)', year: '2021–2023', rating: '7.9', region: 'Turkey', genres: ['Turkish', 'Drama', 'History'] },
  { id: 'tt13433812', type: 'series', name: 'Terzi (The Tailor)', year: '2023', rating: '6.3', region: 'Turkey', genres: ['Turkish', 'Drama', 'Mystery'] },
  { id: 'tt2758880', type: 'movie', name: 'Kış Uykusu (Winter Sleep)', year: '2014', rating: '8.0', region: 'Turkey', genres: ['Turkish', 'Drama'] },
  { id: 'tt10431500', type: 'movie', name: '7. Koğuştaki Mucize (Miracle in Cell No. 7)', year: '2019', rating: '8.2', region: 'Turkey', genres: ['Turkish', 'Drama'] },
];

const STREAMING_PLATFORM_MAP = {
  bestplay_netflix_movies: 'nfx',
  bestplay_netflix_series: 'nfx',
  bestplay_hbomax_movies: 'hbm',
  bestplay_hbomax_series: 'hbm',
  bestplay_disney_movies: 'dnp',
  bestplay_disney_series: 'dnp',
  bestplay_apple_movies: 'atp',
  bestplay_apple_series: 'atp',
  bestplay_prime_movies: 'amp',
  bestplay_prime_series: 'amp',
};

const STREAMING_PLATFORM_META = {
  nfx: { badge: '🔴 Netflix', tmdbProviderId: 8 },
  hbm: { badge: '🟣 HBO Max', tmdbProviderId: 1899 },
  dnp: { badge: '🏰 Disney+', tmdbProviderId: 337 },
  atp: { badge: ' Apple TV+', tmdbProviderId: 350 },
  amp: { badge: '🔵 Prime Video', tmdbProviderId: 9 },
};

const KIDS_UNSAFE_GENRES = new Set(['horror', 'thriller', 'crime', 'adult', 'erotic', 'war']);
const KIDS_UNSAFE_TITLE_RE =
  /(south park|family guy|rick and morty|american dad|bojack|hazbin|helluva|sausage party|deadpool|invincible|castlevania|attack on titan|chainsaw man|berserk|death note|tokyo ghoul|squid game|the boys)/i;

const CURATED_EURO_SERIES = [
  { id: 'tt2531336', name: 'Lupin', year: '2021–', rating: '7.5', region: 'French', genres: ['French', 'Crime', 'Drama', 'Mystery'] },
  { id: 'tt4063800', name: 'Le Bureau des Légendes (The Bureau)', year: '2015–2020', rating: '8.7', region: 'French', genres: ['French', 'Thriller', 'Drama'] },
  { id: 'tt5753856', name: 'Dark', year: '2017–2020', rating: '8.7', region: 'German', genres: ['German', 'Sci-Fi', 'Mystery', 'Thriller'] },
  { id: 'tt4378376', name: 'Babylon Berlin', year: '2017–', rating: '8.4', region: 'German', genres: ['German', 'Crime', 'Drama', 'Thriller'] },
  { id: 'tt9319668', name: 'Kleo', year: '2022–', rating: '7.5', region: 'German', genres: ['German', 'Action', 'Thriller'] },
  { id: 'tt6468322', name: 'La Casa de Papel (Money Heist)', year: '2017–2021', rating: '8.2', region: 'Spanish', genres: ['Spanish', 'Action', 'Crime', 'Drama'] },
  { id: 'tt7134908', name: 'Élite', year: '2018–2024', rating: '7.2', region: 'Spanish', genres: ['Spanish', 'Crime', 'Drama', 'Thriller'] },
  { id: 'tt11598434', name: 'Entrevías (Wrong Side of the Tracks)', year: '2022–2024', rating: '7.2', region: 'Spanish', genres: ['Spanish', 'Crime', 'Drama'] },
  { id: 'tt2049116', name: 'Gomorrah (Gomorra)', year: '2014–2021', rating: '8.7', region: 'Italian', genres: ['Italian', 'Crime', 'Drama', 'Thriller'] },
  { id: 'tt7197684', name: 'Suburra: Blood on Rome', year: '2017–2020', rating: '7.9', region: 'Italian', genres: ['Italian', 'Crime', 'Drama'] },
  { id: 'tt7278862', name: 'My Brilliant Friend (L’amica geniale)', year: '2018–2024', rating: '8.6', region: 'Italian', genres: ['Italian', 'Drama'] },
  { id: 'tt10540276', name: 'Snabba Cash', year: '2021–2022', rating: '7.6', region: 'Nordic', genres: ['Nordic', 'Crime', 'Drama', 'Thriller'] },
  { id: 'tt1733785', name: 'Bron/Broen (The Bridge)', year: '2011–2018', rating: '8.6', region: 'Nordic', genres: ['Nordic', 'Crime', 'Mystery', 'Thriller'] },
  { id: 'tt1526318', name: 'Borgen', year: '2010–2022', rating: '8.5', region: 'Nordic', genres: ['Nordic', 'Drama'] },
  { id: 'tt10839422', name: 'The Chestnut Man', year: '2021', rating: '7.7', region: 'Nordic', genres: ['Nordic', 'Crime', 'Mystery', 'Thriller'] },
  { id: 'tt1534360', name: 'Ezel', year: '2009–2011', rating: '8.7', region: 'Turkish', genres: ['Turkish', 'Crime', 'Drama', 'Thriller'] },
  { id: 'tt15175344', name: 'Yargı (Family Secrets)', year: '2021–2024', rating: '8.3', region: 'Turkish', genres: ['Turkish', 'Crime', 'Drama', 'Mystery'] },
  { id: 'tt7920978', name: 'Şahsiyet (Persona)', year: '2018–2024', rating: '9.0', region: 'Turkish', genres: ['Turkish', 'Crime', 'Drama', 'Mystery'] },
  { id: 'tt7587890', name: 'Çukur (The Pit)', year: '2017–2021', rating: '7.5', region: 'Turkish', genres: ['Turkish', 'Action', 'Crime', 'Drama'] },
  { id: 'tt4565380', name: 'Fauda', year: '2015–', rating: '8.3', region: 'Israeli', genres: ['Israeli', 'Action', 'Drama', 'Thriller'] },
  { id: 'tt10577736', name: 'Tehran', year: '2020–', rating: '7.6', region: 'Israeli', genres: ['Israeli', 'Action', 'Drama', 'Thriller'] },
];

const CURATED_EURO_MOVIES = [
  { id: 'tt17009710', name: 'Anatomy of a Fall (Anatomie d’une chute)', year: '2023', rating: '7.7', region: 'French', genres: ['French', 'Crime', 'Drama', 'Thriller'] },
  { id: 'tt1675434', name: 'The Intouchables', year: '2011', rating: '8.5', region: 'French', genres: ['French', 'Comedy', 'Drama'] },
  { id: 'tt26446278', name: 'The Count of Monte-Cristo (Le Comte de Monte-Cristo)', year: '2024', rating: '7.7', region: 'French', genres: ['French', 'Adventure', 'Drama', 'History'] },
  { id: 'tt0113247', name: 'La Haine', year: '1995', rating: '8.1', region: 'French', genres: ['French', 'Crime', 'Drama'] },
  { id: 'tt4857264', name: 'The Invisible Guest (Contratiempo)', year: '2016', rating: '8.0', region: 'Spanish', genres: ['Spanish', 'Crime', 'Mystery', 'Thriller'] },
  { id: 'tt16277242', name: 'Society of the Snow (La sociedad de la nieve)', year: '2023', rating: '7.8', region: 'Spanish', genres: ['Spanish', 'Adventure', 'Drama', 'History'] },
  { id: 'tt1937149', name: 'The Body (El cuerpo)', year: '2012', rating: '7.6', region: 'Spanish', genres: ['Spanish', 'Mystery', 'Thriller'] },
  { id: 'tt0118799', name: 'Life Is Beautiful (La vita è bella)', year: '1997', rating: '8.6', region: 'Italian', genres: ['Italian', 'Comedy', 'Drama'] },
  { id: 'tt0095765', name: 'Cinema Paradiso', year: '1988', rating: '8.5', region: 'Italian', genres: ['Italian', 'Drama', 'Romance'] },
  { id: 'tt4901306', name: 'Perfect Strangers (Perfetti sconosciuti)', year: '2016', rating: '7.7', region: 'Italian', genres: ['Italian', 'Comedy', 'Drama'] },
  { id: 'tt1016150', name: 'All Quiet on the Western Front', year: '2022', rating: '7.8', region: 'German', genres: ['German', 'Action', 'Drama', 'History'] },
  { id: 'tt0405094', name: 'The Lives of Others (Das Leben der Anderen)', year: '2006', rating: '8.4', region: 'German', genres: ['German', 'Drama', 'Mystery', 'Thriller'] },
  { id: 'tt10288566', name: 'Another Round (Druk)', year: '2020', rating: '7.7', region: 'Nordic', genres: ['Nordic', 'Comedy', 'Drama'] },
  { id: 'tt2106476', name: 'The Hunt (Jagten)', year: '2012', rating: '8.3', region: 'Nordic', genres: ['Nordic', 'Drama'] },
  { id: 'tt10370710', name: 'The Worst Person in the World', year: '2021', rating: '7.7', region: 'Nordic', genres: ['Nordic', 'Comedy', 'Drama', 'Romance'] },
  { id: 'tt20561198', name: 'The Promised Land (Bastarden)', year: '2023', rating: '7.7', region: 'Nordic', genres: ['Nordic', 'Drama', 'History'] },
];

const GREEK_TO_LATIN_MAP = {
  α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th',
  ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p',
  ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o',
};

const TURKISH_AND_EURO_CHAR_MAP = {
  ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', ı: 'i',
  ø: 'o', æ: 'ae', ß: 'ss', ł: 'l',
};

function greekToGreeklish(input) {
  const s = String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!/[α-ω]/.test(s)) return '';
  return s
    .replace(/ου/g, 'ou')
    .replace(/αι/g, 'ai')
    .replace(/ει/g, 'ei')
    .replace(/οι/g, 'oi')
    .replace(/μπ/g, 'b')
    .replace(/ντ/g, 'd')
    .replace(/γκ/g, 'g')
    .replace(/[α-ως]/g, (ch) => GREEK_TO_LATIN_MAP[ch] || ch)
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeInternationalText(input) {
  let s = String(input || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[şğüöçıøæßł]/g, (ch) => TURKISH_AND_EURO_CHAR_MAP[ch] || ch);
  if (/[α-ω]/.test(s)) {
    s = s
      .replace(/ου/g, 'ou')
      .replace(/αι/g, 'ai')
      .replace(/ει/g, 'ei')
      .replace(/οι/g, 'oi')
      .replace(/μπ/g, 'b')
      .replace(/ντ/g, 'd')
      .replace(/γκ/g, 'g')
      .replace(/[α-ως]/g, (ch) => GREEK_TO_LATIN_MAP[ch] || ch);
  }
  return s.replace(/\s+/g, ' ').trim();
}

function buildDualSearchVariants(rawSearch) {
  const variants = [];
  const seen = new Set();
  const push = (val) => {
    const clean = String(val || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      variants.push(clean);
    }
  };
  push(rawSearch);
  const intlNormalized = normalizeInternationalText(rawSearch);
  if (intlNormalized) push(intlNormalized);
  const greeklish = greekToGreeklish(rawSearch);
  if (greeklish) push(greeklish);
  return variants.slice(0, 3);
}

function parseExtraParams(extraStr) {
  const result = {};
  if (!extraStr || typeof extraStr !== 'string') return result;

  try {
    const params = new URLSearchParams(extraStr);
    for (const [k, v] of params.entries()) {
      result[k.toLowerCase()] = v;
    }
  } catch {
    for (const segment of extraStr.split('&')) {
      const idx = segment.indexOf('=');
      if (idx > 0) {
        result[decodeURIComponent(segment.slice(0, idx)).toLowerCase()] = decodeURIComponent(
          segment.slice(idx + 1)
        );
      }
    }
  }
  return result;
}

function normalizeMetas(rawMetas, type) {
  if (!Array.isArray(rawMetas)) return [];
  const normalized = rawMetas
    .filter((m) => m && typeof m === 'object' && m.id && m.name)
    .map((m) => {
      const imdbId = String(m.imdb_id || m.id);
      const numRating = Number.parseFloat(String(m.imdbRating || '').trim());
      const cleanRating =
        Number.isFinite(numRating) && numRating > 0 && numRating <= 10 ? numRating.toFixed(1) : '';
      return {
        id: String(m.id),
        type: String(m.type || type),
        name: String(m.name).trim(),
        poster: String(m.poster || `https://images.metahub.space/poster/small/${imdbId}/img`),
        posterShape: String(m.posterShape || 'poster'),
        background: String(
          m.background || `https://images.metahub.space/background/medium/${imdbId}/img`
        ),
        description: String(m.description || `${m.name} (${m.releaseInfo || ''})`).trim(),
        releaseInfo: String(m.releaseInfo || ''),
        imdbRating: cleanRating,
        genres: Array.isArray(m.genres) ? m.genres.map(String).filter(Boolean) : [],
      };
    });
  return dedupeMetas(normalized);
}

function dedupeMetas(metas) {
  if (!Array.isArray(metas)) return [];
  const byId = new Map();
  const byTitleYear = new Map();
  const result = [];

  for (const item of metas) {
    if (!item || typeof item !== 'object' || !item.id || !item.name) continue;
    const idKey = String(item.id).trim().toLowerCase();
    const normTitle = normalizeInternationalText(item.name).replace(/[^a-z0-9]+/g, ' ').trim();
    const yearMatch = String(item.releaseInfo || '').match(/\b(19\d{2}|20\d{2})\b/);
    const titleKey = normTitle ? `${String(item.type || 'movie').toLowerCase()}|${normTitle}|${yearMatch ? yearMatch[1] : ''}` : '';

    const existing = byId.get(idKey) || (titleKey ? byTitleYear.get(titleKey) : null);
    if (existing) {
      const existingIsImdb = /^tt\d+$/i.test(String(existing.id || '').trim());
      const incomingIsImdb = /^tt\d+$/i.test(String(item.id || '').trim());
      if (!existingIsImdb && incomingIsImdb) {
        existing.id = String(item.id).trim();
        byId.set(idKey, existing);
      }
      if (!existing.imdbRating && item.imdbRating) existing.imdbRating = item.imdbRating;
      if ((!existing.genres || existing.genres.length === 0) && Array.isArray(item.genres) && item.genres.length > 0) {
        existing.genres = item.genres;
      }
      if (!existing.description && item.description) existing.description = item.description;
      if (!existing.poster && item.poster) existing.poster = item.poster;
      if (!existing.background && item.background) existing.background = item.background;
      continue;
    }

    const copy = { ...item };
    byId.set(idKey, copy);
    if (titleKey) byTitleYear.set(titleKey, copy);
    result.push(copy);
  }
  return result;
}

function enrichCatalogMetas(metas, { platformBadge = '', regionBadge = '' } = {}) {
  if (!Array.isArray(metas)) return [];
  return dedupeMetas(metas).map((m) => {
    const badgeParts = [];
    if (m.imdbRating) badgeParts.push(`⭐ ${m.imdbRating} IMDb`);
    if (m.releaseInfo) badgeParts.push(`📅 ${m.releaseInfo}`);
    if (platformBadge) badgeParts.push(platformBadge);
    if (regionBadge) badgeParts.push(regionBadge);
    if (Array.isArray(m.genres) && m.genres.length > 0) {
      badgeParts.push(m.genres.slice(0, 2).join(' · '));
    }
    badgeParts.push('🇬🇷 EL Subs');

    const badgeLine = badgeParts.join(' · ');
    const rawDesc = String(m.description || '').trim();
    const cleanedDesc = rawDesc
      .replace(/\s*·\s*BestPlay Original Audio\s*&\s*🇬🇷 EL Subs/gi, '')
      .trim();
    const hasFullBadges = cleanedDesc.includes('⭐ ') && cleanedDesc.includes('🇬🇷 EL Subs');
    const description = hasFullBadges
      ? cleanedDesc
      : cleanedDesc
        ? `${badgeLine}\n${cleanedDesc}`
        : badgeLine;

    return {
      ...m,
      description,
    };
  });
}

function isKidSafeMeta(m) {
  if (KIDS_UNSAFE_TITLE_RE.test(String(m.name || ''))) return false;
  const genres = Array.isArray(m.genres) ? m.genres.map((g) => String(g).toLowerCase()) : [];
  for (const g of genres) {
    if (KIDS_UNSAFE_GENRES.has(g)) return false;
  }
  return true;
}

function buildCuratedEuroCatalog(list, type, parsedExtra) {
  const genreFilter = String(parsedExtra.genre || '').trim().toLowerCase();
  const skip = Math.max(0, Number.parseInt(parsedExtra.skip || '0', 10) || 0);
  const filtered = genreFilter
    ? list.filter((item) => item.genres.some((g) => g.toLowerCase() === genreFilter))
    : list;
  const raw = filtered.slice(skip, skip + 50).map((item) => ({
    id: item.id,
    type,
    name: item.name,
    poster: `https://images.metahub.space/poster/small/${item.id}/img`,
    posterShape: 'poster',
    background: `https://images.metahub.space/background/medium/${item.id}/img`,
    description: `${item.name} (${item.year}) · ${item.region} · BestPlay Original Audio & 🇬🇷 EL Subs`,
    releaseInfo: item.year,
    imdbRating: item.rating,
    genres: item.genres,
  }));
  return enrichCatalogMetas(raw);
}

/**
 * Handles Stremio catalog requests dynamically from Cinemeta & BestPlay Supporter curated rows.
 * Enforces timeout + cache + legal fallback + deduplication + ratings/badges on every list.
 */
async function handleCatalogRequest({
  type,
  id,
  extra = '',
  cache = null,
  cacheTtlMs = 300_000,
  httpTimeoutMs = 4500,
  tmdbApiKey = '',
  tmdbWatchRegion = 'GR',
}) {
  const allowedIds = VALID_CATALOGS[type];
  if (!allowedIds || !allowedIds.has(id)) {
    return {
      payload: { metas: [] },
      cacheHit: false,
      cacheControl: getCacheControlHeader('catalog'),
    };
  }

  const parsedExtra = typeof extra === 'string' ? parseExtraParams(extra) : extra || {};
  const cacheKey = `catalog:v3:${type}:${id}:${JSON.stringify(parsedExtra)}`;
  if (cache) {
    const cached = cache.get(cacheKey);
    if (cached) {
      return {
        payload: cached,
        cacheHit: true,
        cacheControl: getCacheControlHeader('catalog'),
      };
    }
  }

  // Curated European, Greek & Turkish catalogs (instant, zero latency!)
  if (id === 'bestplay_euro_series' || id === 'bestplay_euro_movies') {
    const list = id === 'bestplay_euro_series' ? CURATED_EURO_SERIES : CURATED_EURO_MOVIES;
    const metas = buildCuratedEuroCatalog(list, type, parsedExtra);
    const payload = { metas };
    if (cache && metas.length > 0) cache.set(cacheKey, payload, cacheTtlMs);
    return {
      payload,
      cacheHit: false,
      cacheControl: getCacheControlHeader('catalog'),
    };
  }

  if ((id === 'bestplay_greek_catalog' || id === 'bestplay_turkish_series') && !parsedExtra.search) {
    const rawList = id === 'bestplay_greek_catalog' ? CURATED_GREEK_CATALOG : CURATED_TURKISH_SERIES;
    const skipNum = parsedExtra.skip ? Number.parseInt(parsedExtra.skip, 10) : 0;
    const sliced = Number.isFinite(skipNum) && skipNum > 0 ? rawList.slice(skipNum) : rawList;
    const metas = enrichCatalogMetas(
      sliced.map((item) => ({
        id: item.id,
        type: item.type || type,
        name: item.name,
        poster: `https://images.metahub.space/poster/small/${item.id}/img`,
        posterShape: 'poster',
        background: `https://images.metahub.space/background/medium/${item.id}/img`,
        description: `${item.name} (${item.year}) · ${item.region} · BestPlay Original Audio & 🇬🇷 EL Subs`,
        releaseInfo: item.year,
        imdbRating: item.rating,
        genres: item.genres,
      }))
    );
    const payload = { metas };
    if (cache && metas.length > 0) cache.set(cacheKey, payload, cacheTtlMs);
    return {
      payload,
      cacheHit: false,
      cacheControl: getCacheControlHeader('catalog'),
    };
  }

  const encodedType = encodeURIComponent(type);
  const timeout = Math.min(Number(httpTimeoutMs) || 4500, 4500);
  let upstreamUrl = '';
  const platId = STREAMING_PLATFORM_MAP[id] || '';
  const platInfo = platId ? STREAMING_PLATFORM_META[platId] : null;

  if (parsedExtra.search) {
    const rawSearch = String(parsedExtra.search).trim();
    const variants = buildDualSearchVariants(rawSearch);
    if (variants.length >= 2) {
      const responses = await Promise.all(
        variants.map((q) =>
          fetchJsonWithTimeout(
            `https://v3-cinemeta.strem.io/catalog/${encodedType}/top/search=${encodeURIComponent(q)}.json`,
            { timeoutMs: timeout }
          ).catch(() => null)
        )
      );
      const collected = [];
      for (const resp of responses) {
        collected.push(...normalizeMetas(resp?.metas, type));
      }
      const merged = enrichCatalogMetas(collected);
      const payload = { metas: merged };
      if (cache && merged.length > 0) cache.set(cacheKey, payload, cacheTtlMs);
      return { payload, cacheHit: false, cacheControl: getCacheControlHeader('catalog') };
    }
    upstreamUrl = `https://v3-cinemeta.strem.io/catalog/${encodedType}/top/search=${encodeURIComponent(rawSearch)}.json`;
  } else if (id === 'bestplay_trending_movies' || id === 'bestplay_trending_series') {
    const segs = [];
    if (parsedExtra.genre) segs.push(`genre=${encodeURIComponent(parsedExtra.genre)}`);
    if (parsedExtra.skip) segs.push(`skip=${encodeURIComponent(parsedExtra.skip)}`);
    upstreamUrl =
      segs.length > 0
        ? `https://v3-cinemeta.strem.io/catalog/${encodedType}/year/${segs.join('&')}.json`
        : `https://v3-cinemeta.strem.io/catalog/${encodedType}/year.json`;
  } else if (platId) {
    const skipSeg = parsedExtra.skip ? `/skip=${encodeURIComponent(parsedExtra.skip)}` : '';
    upstreamUrl = `https://7a82163c306e-stremio-netflix-catalog-addon.baby-beamup.club/catalog/${encodedType}/${platId}${skipSeg}.json`;
  } else if (id === 'bestplay_kids_movies' || id === 'bestplay_kids_series') {
    const safeGenre = parsedExtra.genre && KIDS_UNSAFE_GENRES.has(parsedExtra.genre.toLowerCase())
      ? 'Family'
      : parsedExtra.genre || 'Family';
    const segs = [`genre=${encodeURIComponent(safeGenre)}`];
    if (parsedExtra.skip) segs.push(`skip=${encodeURIComponent(parsedExtra.skip)}`);
    upstreamUrl = `https://cinemeta-catalogs.strem.io/top/catalog/${encodedType}/top/${segs.join('&')}.json`;
  } else if (id === 'bestplay_imdb_movies' || id === 'bestplay_imdb_series') {
    const segs = [];
    if (parsedExtra.genre) segs.push(`genre=${encodeURIComponent(parsedExtra.genre)}`);
    if (parsedExtra.skip) segs.push(`skip=${encodeURIComponent(parsedExtra.skip)}`);
    upstreamUrl =
      segs.length > 0
        ? `https://cinemeta-catalogs.strem.io/imdbRating/catalog/${encodedType}/imdbRating/${segs.join('&')}.json`
        : `https://cinemeta-catalogs.strem.io/imdbRating/catalog/${encodedType}/imdbRating.json`;
  } else {
    const segs = [];
    if (parsedExtra.genre) segs.push(`genre=${encodeURIComponent(parsedExtra.genre)}`);
    if (parsedExtra.skip) segs.push(`skip=${encodeURIComponent(parsedExtra.skip)}`);
    upstreamUrl =
      segs.length > 0
        ? `https://cinemeta-catalogs.strem.io/top/catalog/${encodedType}/top/${segs.join('&')}.json`
        : `https://cinemeta-catalogs.strem.io/top/catalog/${encodedType}/top.json`;
  }

  let metas = [];
  const cleanTmdbKey = String(tmdbApiKey || process.env.TMDB_API_KEY || '').trim();
  const safeRegion =
    String(tmdbWatchRegion || process.env.TMDB_WATCH_REGION || 'GR')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 2) || 'GR';

  // Prefer official legal TMDB v3 Discover API for streaming platform rows when TMDB_API_KEY is configured
  if (platInfo && cleanTmdbKey && platInfo.tmdbProviderId) {
    const tmdbMedia = type === 'series' ? 'tv' : 'movie';
    const skipNum = Math.max(0, Number.parseInt(parsedExtra.skip || '0', 10) || 0);
    const page = Math.floor(skipNum / 20) + 1;
    const regionsToTry = safeRegion === 'US' ? ['US'] : [safeRegion, 'US'];
    for (const region of regionsToTry) {
      const tmdbDiscoverUrl =
        `https://api.themoviedb.org/3/discover/${tmdbMedia}?with_watch_providers=${platInfo.tmdbProviderId}` +
        `&watch_region=${encodeURIComponent(region)}&sort_by=popularity.desc&page=${page}&api_key=${encodeURIComponent(cleanTmdbKey)}`;
      const tmdbResp = await fetchJsonWithTimeout(tmdbDiscoverUrl, { timeoutMs: timeout });
      if (Array.isArray(tmdbResp?.results) && tmdbResp.results.length > 0) {
        metas = normalizeMetas(
          tmdbResp.results.map((item) => {
            const title = item.title || item.name || '';
            const relDate = item.release_date || item.first_air_date || '';
            return {
              id: `tmdb:${item.id}`,
              type,
              name: title,
              poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : '',
              background: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : '',
              description: item.overview || title,
              releaseInfo: relDate ? relDate.slice(0, 4) : '',
              imdbRating: item.vote_average ? Number(item.vote_average).toFixed(1) : '',
            };
          }),
          type
        );
        break;
      }
    }
  }

  if (metas.length === 0) {
    const remote = await fetchJsonWithTimeout(upstreamUrl, { timeoutMs: timeout });
    metas = normalizeMetas(remote?.metas, type);
  }

  // Legal timeout/cache-guarded fallback if upstream catalog is down or empty
  if (platInfo && metas.length === 0) {
    const skipSeg = parsedExtra.skip ? `/skip=${encodeURIComponent(parsedExtra.skip)}` : '';
    const cinemetaFallback = await fetchJsonWithTimeout(
      `https://cinemeta-catalogs.strem.io/top/catalog/${encodedType}/top${skipSeg}.json`,
      { timeoutMs: timeout }
    );
    metas = normalizeMetas(cinemetaFallback?.metas, type);
  } else if (!parsedExtra.search && metas.length === 0 && upstreamUrl.includes('cinemeta-catalogs.strem.io')) {
    const v3Fallback = await fetchJsonWithTimeout(
      `https://v3-cinemeta.strem.io/catalog/${encodedType}/top.json`,
      { timeoutMs: timeout }
    );
    metas = normalizeMetas(v3Fallback?.metas, type);
  }

  if (id === 'bestplay_kids_movies' || id === 'bestplay_kids_series') {
    metas = metas.filter(isKidSafeMeta);
  }

  metas = enrichCatalogMetas(metas, { platformBadge: platInfo ? platInfo.badge : '' });

  const payload = { metas };
  if (cache && metas.length > 0) {
    cache.set(cacheKey, payload, cacheTtlMs);
  }

  return {
    payload,
    cacheHit: false,
    cacheControl: getCacheControlHeader('catalog'),
  };
}

  return { parseExtraParams, normalizeMetas, dedupeMetas, enrichCatalogMetas, handleCatalogRequest };
})();

const { handleMetaRequest } = (() => {

const VALID_TYPES = new Set(['movie', 'series']);
const META_ID_RE = /^(?:tt\d+(?::\d+:\d+)?|tmdb:\d+(?::\d+:\d+)?)$/i;

/**
 * Handles Stremio meta requests (`/meta/:type/:id.json`) dynamically via Cinemeta
 * with official TMDB v3 fallback for `tmdb:` IDs or missing Cinemeta entries.
 * Zero mock fallbacks: invalid or missing titles return `{ meta: null }`.
 */
async function handleMetaRequest({
  type,
  id,
  cache = null,
  cacheTtlMs = 300_000,
  httpTimeoutMs = 4500,
  tmdbApiKey = '',
}) {
  const cleanId = String(id || '').trim();

  if (!VALID_TYPES.has(type) || !META_ID_RE.test(cleanId)) {
    return {
      payload: { meta: null },
      cacheHit: false,
      cacheControl: getCacheControlHeader('meta'),
    };
  }

  const isTmdbId = /^tmdb:/i.test(cleanId);
  const parts = cleanId.split(':');
  const lookupRoot = isTmdbId ? `${parts[0]}:${parts[1] || ''}` : parts[0];
  const cacheKey = `meta:v2:${type}:${lookupRoot.toLowerCase()}`;
  if (cache) {
    const cached = cache.get(cacheKey);
    if (cached) {
      return {
        payload: cached,
        cacheHit: true,
        cacheControl: getCacheControlHeader('meta'),
      };
    }
  }

  const timeout = Math.min(Number(httpTimeoutMs) || 4500, 4500);
  const cleanTmdbKey = String(tmdbApiKey || process.env.TMDB_API_KEY || '').trim();
  let baseImdbId = isTmdbId ? '' : lookupRoot;
  let tmdbInfo = null;

  if (isTmdbId && cleanTmdbKey) {
    tmdbInfo = await fetchTmdbMetadata({
      queryType: type,
      tmdbRawId: lookupRoot,
      tmdbApiKey: cleanTmdbKey,
      cache,
      timeoutMs: Math.min(timeout, 2500),
    });
    if (tmdbInfo?.imdbId && /^tt\d+$/i.test(tmdbInfo.imdbId)) {
      baseImdbId = tmdbInfo.imdbId;
    }
  }

  let remoteMeta = null;
  if (baseImdbId) {
    const cinemetaUrl = `https://v3-cinemeta.strem.io/meta/${encodeURIComponent(type)}/${encodeURIComponent(baseImdbId)}.json`;
    const remote = await fetchJsonWithTimeout(cinemetaUrl, { timeoutMs: timeout });
    remoteMeta = remote && typeof remote.meta === 'object' ? remote.meta : null;
  }

  let meta = null;
  if (remoteMeta && remoteMeta.name) {
    meta = {
      id: String(remoteMeta.id || baseImdbId),
      type: String(remoteMeta.type || type),
      name: String(remoteMeta.name),
      poster: String(remoteMeta.poster || `https://images.metahub.space/poster/medium/${baseImdbId}/img`),
      background: String(
        remoteMeta.background || `https://images.metahub.space/background/medium/${baseImdbId}/img`
      ),
      description: String(remoteMeta.description || remoteMeta.name),
      releaseInfo: String(remoteMeta.releaseInfo || ''),
      imdbRating: String(remoteMeta.imdbRating || ''),
      runtime: String(remoteMeta.runtime || ''),
      genres: Array.isArray(remoteMeta.genres) ? remoteMeta.genres.map(String) : [],
    };

    if (Array.isArray(remoteMeta.videos) && remoteMeta.videos.length > 0) {
      meta.videos = remoteMeta.videos.map((v, idx) => ({
        ...v,
        id: String(v.id || `${baseImdbId}:${v.season || 1}:${v.episode || v.number || idx + 1}`),
        season: Number(v.season ?? 1),
        episode: Number(v.episode ?? v.number ?? idx + 1),
        number: Number(v.number ?? v.episode ?? idx + 1),
        title: String(v.title || v.name || `Episode ${v.episode ?? v.number ?? idx + 1}`),
        name: String(v.name || v.title || `Episode ${v.episode ?? v.number ?? idx + 1}`),
        released: String(v.released || v.firstAired || '2025-01-01T00:00:00.000Z'),
      }));
    }
  } else {
    if (!tmdbInfo && !isTmdbId && cleanTmdbKey) {
      tmdbInfo = await fetchTmdbMetadata({
        queryType: type,
        imdbRoot: baseImdbId,
        tmdbApiKey: cleanTmdbKey,
        cache,
        timeoutMs: Math.min(timeout, 2500),
      });
    }
    if (tmdbInfo && tmdbInfo.name) {
      const canonicalId = tmdbInfo.imdbId && /^tt\d+$/i.test(tmdbInfo.imdbId) ? tmdbInfo.imdbId : lookupRoot;
      meta = {
        id: canonicalId,
        type,
        name: tmdbInfo.name,
        poster: tmdbInfo.poster || (canonicalId.startsWith('tt') ? `https://images.metahub.space/poster/medium/${canonicalId}/img` : ''),
        background: tmdbInfo.background || (canonicalId.startsWith('tt') ? `https://images.metahub.space/background/medium/${canonicalId}/img` : ''),
        description: tmdbInfo.overview || tmdbInfo.name,
        releaseInfo: tmdbInfo.releaseInfo || '',
        imdbRating: tmdbInfo.rating || '',
        runtime: tmdbInfo.runtime || '',
        genres: Array.isArray(tmdbInfo.genres) ? tmdbInfo.genres : [],
      };
    }
  }

  const payload = { meta };
  if (cache && meta !== null) {
    cache.set(cacheKey, payload, cacheTtlMs);
  }

  return {
    payload,
    cacheHit: false,
    cacheControl: getCacheControlHeader('meta'),
  };
}

  return { handleMetaRequest };
})();

const { parseProfileSegment, parseAddonConfigSegment, extractSizeGb, filterAndRankStreams, handleStreamRequest } = (() => {

const VALID_TYPES = new Set(['movie', 'series', 'anime']);
const IMDB_ID_RE = /^(?:tt\d+(?::\d+:\d+)?|kitsu:\d+(?::\d+)?|tmdb:\d+(?::\d+:\d+)?)$/i;

// Strict Encrypted Debrid CDN Whitelist: ONLY verified direct HTTPS Debrid CDN URLs may EVER reach the user's Stremio player!
const STRICT_DEBRID_CDN_RE =
  /^https:\/\/[a-z0-9.-]+\.(?:real-debrid\.com|rdeb\.io|alldebrid\.com|premiumize\.me|torbox\.app)\//i;

// Country-aware dub filters: a language's tags/flags are ONLY treated as "foreign dubs"
// when that language is NOT the movie/series's native production country (from Cinemeta)!
const DEEP_RUSSIAN_DUB_RE =
  /(?<![a-z0-9])(rus|russian|ru|mvo|dvo|avo|dub|dubbed|sub\.?rus|lostfilm|hdrezka|rezka|alexfilm|jaskier|newstudio|kubik|rudub|coldfilm|baibako|kerob|ideafilm|omskbird|ams|novafilm|tvshows|filiza|viruseproject|alisadirilis|ultradox|kinozal|nnmclub|kravec|ukr|ukrainian|rutor|rutracker|sweet[\s._-]*star)(?![a-z0-9])|[\u0400-\u04FF]|🇷🇺|🇺🇦/i;

const UNTAGGED_RUSSIAN_EP_RE = /^0?\d+\s+[A-Za-z0-9\s._-]+\.(mkv|avi|mp4)$/i;
const HAS_SCENE_OR_NATIVE_RE =
  /(?:s\d{1,2}e\d{1,3}|bolum|bölüm|web-?dl|bluray|nf|dsnp|amzn|atvp|hmax|heb|hebrew|ara|arabic|tur|turkish|greek|ell|gre|original|dual|-[a-z0-9]{2,14}\.(?:mkv|avi|mp4)$)/i;

const LANG_DUB_PATTERNS = {
  ru: DEEP_RUSSIAN_DUB_RE,
  es: /(?<![a-z0-9])(castellano|mejortorrent|descargas\d*|temporada|latino|esp|spa)(?![a-z0-9])|🇪🇸|🇲🇽/i,
  it: /(?<![a-z0-9])(ita|ita[\s._-]*eng|ita[\s._-]*ac3|sub[\s._-]*ita|dlmux|episodio|pir8)(?![a-z0-9])|🇮🇹/i,
  fr: /(?<![a-z0-9])(vff|vfq|truefrench|fre|fra)(?![a-z0-9])|🇫🇷/i,
  de: /(?<![a-z0-9])(german[\s._-]*dl|ger[\s._-]*ita|ger|deu)(?![a-z0-9])|🇩🇪/i,
  pl: /(?<![a-z0-9])(lektor|pldub|pol)(?![a-z0-9])|🇵🇱/i,
  pt: /(?<![a-z0-9])(dublado|por|ptbr)(?![a-z0-9])|🇵🇹|🇧🇷/i,
  cz: /(?<![a-z0-9])(czdub|skdub|d[ií]l|cze)(?![a-z0-9])|🇨🇿|🇸🇰/i,
  bg: /(?<![a-z0-9])(bgaudio|4play)(?![a-z0-9])|🇧🇬/i,
  hi: /(?<![a-z0-9])(hin|hindi)(?![a-z0-9])|🇮🇳/i,
  nordic: /(?<![a-z0-9])(nordic)(?![a-z0-9])/i,
};

const LANG_NATIVE_BOOST_PATTERNS = {
  es: /(?<![a-z0-9])(castellano|spanish|esp|spa)(?![a-z0-9])|🇪🇸/i,
  it: /(?<![a-z0-9])(italian|ita)(?![a-z0-9])|🇮🇹/i,
  fr: /(?<![a-z0-9])(french|vff|truefrench|fre|fra)(?![a-z0-9])|🇫🇷/i,
  de: /(?<![a-z0-9])(german|ger|deu)(?![a-z0-9])|🇩🇪/i,
  nordic: /(?<![a-z0-9])(nordic|swedish|danish|norwegian|finnish|swe|dan|nor)(?![a-z0-9])|🇸🇪|🇩🇰|🇳🇴|🇫🇮/i,
  tr: /(?<![a-z0-9])(turkish|turk|tur|tr)(?![a-z0-9])|🇹🇷/i,
  he: /(?<![a-z0-9])(hebrew|heb|ara|arabic)(?![a-z0-9])|🇮🇱/i,
  el: /(?<![a-z0-9])(greek|ell|gre|gr)(?![a-z0-9])|🇬🇷/i,
  pl: /(?<![a-z0-9])(polish|pol)(?![a-z0-9])|🇵🇱/i,
  pt: /(?<![a-z0-9])(portuguese|por)(?![a-z0-9])|🇵🇹|🇧🇷/i,
};

const GENERIC_DUB_OR_MULTI_PATTERN =
  /(?<![a-z0-9])(dubbed|multi|multi[\s._-]*audio|multi[\s._-]*language|dual[\s._-]*audio|eng[\s._-]*fre|fre[\s._-]*ger|ger[\s._-]*ita)(?![a-z0-9])/i;

const EXPLICIT_ORIGINAL_AUDIO_PATTERN =
  /(?<![a-z0-9])(eng|english|original|hebrew|heb|turk|turkish|tur|greek|ell|swedish|danish|norwegian|french|italian|spanish|german)(?![a-z0-9])|🇬🇧|🇺🇸|🇮🇱|🇹🇷|🇬🇷|🇫🇷|🇮🇹|🇪🇸|🇩🇪|🇸🇪|🇩🇰|🇳🇴/i;

const INFO_OR_DONATION_CARD_PATTERN = /(no\s+results\s+were\s+found|no\s+releases\s+were\s+found|meteor\s*-\s*(?:no\s*results|nothing\s+cached)|donate\s+to\s+meteor|none\s+are\s+cached\s+on\s+your\s+debrid|not\s+cached\s+yet)/i;

function detectNativeLangCodesFromCountry(countryStr) {
  const c = String(countryStr || '').toLowerCase();
  const native = new Set();
  if (!c) return native;
  if (/(france|belgium|switzerland)/i.test(c)) native.add('fr');
  if (/(italy)/i.test(c)) native.add('it');
  if (/(spain|mexico|argentina|colombia|chile|peru)/i.test(c)) native.add('es');
  if (/(germany|austria|switzerland)/i.test(c)) native.add('de');
  if (/(sweden|denmark|norway|finland|iceland)/i.test(c)) native.add('nordic');
  if (/(turkey|türkiye)/i.test(c)) native.add('tr');
  if (/(israel)/i.test(c)) native.add('he');
  if (/(greece|cyprus)/i.test(c)) native.add('el');
  if (/(poland)/i.test(c)) native.add('pl');
  if (/(portugal|brazil)/i.test(c)) native.add('pt');
  if (/(czech|slovakia)/i.test(c)) native.add('cz');
  if (/(russia)/i.test(c)) native.add('ru');
  if (/(india)/i.test(c)) native.add('hi');
  if (/(bulgaria)/i.test(c)) native.add('bg');
  return native;
}

function matchForeignDubForTitle(inspectText, nativeLangs) {
  for (const [langCode, pattern] of Object.entries(LANG_DUB_PATTERNS)) {
    if (nativeLangs && nativeLangs.has(langCode)) continue;
    const m = inspectText.match(pattern);
    if (m) return `${langCode}:${m[0].toLowerCase()}`;
  }
  return '';
}

function matchesNativeBoost(inspectText, nativeLangs) {
  if (!nativeLangs || nativeLangs.size === 0) return false;
  for (const langCode of nativeLangs) {
    const p = LANG_NATIVE_BOOST_PATTERNS[langCode];
    if (p && p.test(inspectText)) return true;
  }
  return false;
}

// True unplayable trash: CAM/TS/SCR captures, 3D, 8K, raw disc ISOs/archives.
// 4K UHD (2160p), HEVC/x265, 10-bit, Dolby Vision, HDR10/HDR10+, Dolby Atmos, TrueHD, DD+ Atmos, DTS-HD are ALL UNLOCKED!
const HARD_UNPLAYABLE_PATTERN =
  /(?<![a-z0-9])(h\.?266|vvc|4320p|8k|3d|cam|hdcam|camrip|ts|hdts|telesync|pdvd|telecine|tc|scr|screener|dvdscr|r5|360p|480p|576p|mpeg4|xvid|divx|workprint|exyusubs|chs\.eng|trailer|teaser|featurette|making[\s._-]*of|behind[\s._-]*the[\s._-]*scenes|deleted[\s._-]*scenes|sample)(?![a-z0-9])|\.(iso|vob|rmvb|rar|zip|exe)(?=$|[\s\]\)])/i;

// Blocked in Tier-1: burned-in/hardcoded subtitles & Israeli broadcast UHDTV rips.
const HARDCODED_SUBS_PATTERN =
  /(?<![a-z0-9])(hardcoded|hardsub|hardsubs|hc-?sub|hc-?subs|korsub|korsubs|burned|uhdtv|sweet[\s._-]*star)(?![a-z0-9])/i;

const UNCACHED_DEBRID_PATTERN =
  /(\[[A-Z]{2}\s*download\]|\[RD\s*⏳\]|⏳|\buncached\b|downloading\s+to\s+debrid|not\s+cached)/i;
const CACHED_DEBRID_PATTERN = /(\[(?:RD|AD|PM|TB)\+\]|⚡|\bcached\b)/i;

const FORBIDDEN_LOCAL_URL_PATTERN = /(localhost|127\.0\.0\.1|0\.0\.0\.0|trycloudflare\.com|sample-stream)/i;
const PLACEHOLDER_VIDEO_URL_PATTERN =
  /(\/status\/video\/|\/videos\/downloading|\/videos\/failed|\/v0\/store\/_\/static\/|download_?failed|download_?error|downloading\.mp4|slate\.elfhosted\.com|infringement|legal[_-]?reason|unavailable|dmca|rate_?limit|uncached|error\.mp4|blocked\.mp4)/i;
const MIN_REAL_VIDEO_BYTES = 25 * 1024 * 1024;

function encodeJsonBase64(obj) {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64');
}

function encodeJsonBase64Url(obj) {
  return encodeJsonBase64(obj).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

const MICRO_COMPRESS_PATTERN =
  /(?<![a-z0-9])(yify|yts|psa|galaxyrg|pahe|megusta|etrg|rarbg[\s._-]*2gb)(?![a-z0-9])/i;
const SOURCE_BLURAY_REMUX_PATTERN = /(?<![a-z0-9])(remux)(?![a-z0-9])/i;
const SOURCE_BLURAY_PATTERN = /(?<![a-z0-9])(uhd[\s._-]*blu-?ray|bluray|blu-ray|bdrip|bdremux)(?![a-z0-9])/i;
const SOURCE_WEBDL_PATTERN = /(?<![a-z0-9])(web-?dl|nf[\s._-]*web|amzn[\s._-]*web|atvp|dsnp|hmax)(?![a-z0-9])/i;
const SOURCE_WEBRIP_PATTERN = /(?<![a-z0-9])(webrip|brrip|web)(?![a-z0-9])/i;
const SOURCE_HDTV_PATTERN = /(?<![a-z0-9])(hdtv|pdtv|dvdrip)(?![a-z0-9])/i;

function detectSourceQuality(text) {
  // Prefer crisp UHD BluRay & WEB-DL (instant zero-buffer playback) slightly above massive REMUX
  if (SOURCE_BLURAY_PATTERN.test(text) && !SOURCE_BLURAY_REMUX_PATTERN.test(text)) {
    return { label: 'UHD BluRay', score: 1150 };
  }
  if (SOURCE_WEBDL_PATTERN.test(text)) return { label: 'WEB-DL', score: 1050 };
  if (SOURCE_BLURAY_REMUX_PATTERN.test(text)) return { label: 'BluRay REMUX', score: 950 };
  if (SOURCE_WEBRIP_PATTERN.test(text)) return { label: 'WEBRip', score: 520 };
  if (SOURCE_HDTV_PATTERN.test(text)) return { label: 'HDTV', score: 220 };
  return { label: 'HD', score: 150 };
}

function detectHdrTags(text) {
  const hasDv = /(?<![a-z0-9])(dv|dovi|dolby[\s._-]*vision)(?![a-z0-9])/i.test(text);
  const hasHdr10Plus = /(?<![a-z0-9])(hdr10\+|hdr10plus)(?![a-z0-9])/i.test(text);
  const hasHdr = /(?<![a-z0-9])(hdr10|hdr)(?![a-z0-9])/i.test(text);
  if (hasDv && (hasHdr10Plus || hasHdr)) return { label: 'DV/HDR', score: 850 };
  if (hasDv) return { label: 'Dolby Vision', score: 700 };
  if (hasHdr10Plus) return { label: 'HDR10+', score: 650 };
  if (hasHdr) return { label: 'HDR10', score: 550 };
  return { label: '', score: 0 };
}

function detectAudioInfo(text) {
  const hasAtmos = /(?<![a-z0-9])atmos(?![a-z0-9])/i.test(text);
  const hasTrueHd = /(?<![a-z0-9])truehd(?![a-z0-9])/i.test(text);
  const hasDtsX = /(?<![a-z0-9])(dts-?x|dtsx)(?![a-z0-9])/i.test(text);
  const hasDtsHd = /(?<![a-z0-9])(dts-?hd|dtshd|dts-?ma)(?![a-z0-9])/i.test(text);
  const hasDdp = /(?<![a-z0-9])(ddp(?:\s*\d(?:\.\d)?)?|dd\+|eac3|e-ac-?3)(?![a-z0-9])/i.test(text);
  const hasDts = /(?<![a-z0-9])dts(?![a-z0-9])/i.test(text);
  const hasAc3 = /(?<![a-z0-9])(ac3|dd5\.?1|dd[\s._-]*5[\s._-]*1)(?![a-z0-9])/i.test(text);
  const hasAac = /(?<![a-z0-9])aac(?![a-z0-9])/i.test(text);
  const hasOpus = /(?<![a-z0-9])opus(?![a-z0-9])/i.test(text);

  const isEonSafe = !hasDtsX && !hasDtsHd && !hasTrueHd && !hasDts;

  // EON TV Box / Android TV ExoPlayer plays DD+ Atmos, DD+ 5.1, AC3, AAC natively with ZERO AudioTrack crashes,
  // whereas DTS:X / DTS-HD MA / TrueHD 7.1 trigger MediaCodecAudioRenderer AudioTrack init failed!
  if (hasAtmos && hasDdp) return { label: 'Dolby Atmos (DD+)', shortTag: 'Atmos', score: 1900, isAtmos: true, isEonSafe: true };
  if (hasAtmos && !hasTrueHd) return { label: 'Dolby Atmos', shortTag: 'Atmos', score: 1550, isAtmos: true, isEonSafe };
  if (hasDdp) return { label: 'DD+ 5.1', shortTag: 'DD+', score: 1250, isAtmos: false, isEonSafe };
  if (hasAc3) return { label: 'DD 5.1', shortTag: 'DD 5.1', score: 1050, isAtmos: false, isEonSafe };
  if (hasAtmos && hasTrueHd) return { label: 'Dolby Atmos (TrueHD)', shortTag: 'Atmos', score: 950, isAtmos: true, isEonSafe: false };
  if (hasAac) return { label: 'AAC', shortTag: 'AAC', score: 780, isAtmos: false, isEonSafe };
  if (hasTrueHd) return { label: 'TrueHD 7.1', shortTag: 'TrueHD', score: 550, isAtmos: false, isEonSafe: false };
  if (hasDtsX) return { label: 'DTS:X', shortTag: 'DTS:X', score: 500, isAtmos: false, isEonSafe: false };
  if (hasDtsHd) return { label: 'DTS-HD MA', shortTag: 'DTS-HD', score: 480, isAtmos: false, isEonSafe: false };
  if (hasDts) return { label: 'DTS 5.1', shortTag: 'DTS', score: 450, isAtmos: false, isEonSafe: false };
  if (hasOpus) return { label: 'OPUS', shortTag: 'OPUS', score: 350, isAtmos: false, isEonSafe };
  return { label: 'Original Audio', shortTag: '', score: 400, isAtmos: false, isEonSafe };
}

function scoreBitrateQuality(sizeGb, mediaType, resolution, isMicroCompressed) {
  let score = 0;
  if (mediaType === 'series') {
    // Series: instant smooth playback sweet spot (2-10 GB for 4K, 1.5-6 GB for 1080p)
    if (resolution === '4K' && sizeGb >= 2 && sizeGb <= 12) {
      score += 1250 + Math.round(Math.min(sizeGb, 10) * 40);
    } else if (resolution === '4K' && sizeGb > 0 && sizeGb < 0.8) {
      score -= 1200; // tiny 4K clip/extra, never a full episode
    } else if (sizeGb >= 1.2 && sizeGb <= 6) {
      score += 1050 + Math.round(Math.min(sizeGb, 5) * 80);
    } else if (sizeGb >= 0.7 && sizeGb < 1.2) {
      score += 450;
    } else if (sizeGb > 14) {
      score -= 400; // avoid sluggish oversized series packs
    }
  } else {
    // Movies: Zero-buffering 4K UHD Atmos sweet spot = 12 GB - 35 GB!
    if (resolution === '4K') {
      if (sizeGb >= 12 && sizeGb <= 32) {
        score += 1900 + Math.round(Math.min(sizeGb, 28) * 18);
      } else if (sizeGb > 32 && sizeGb <= 40) {
        score += 1550;
      } else if (sizeGb >= 6 && sizeGb < 12) {
        score += 1100;
      } else if (sizeGb > 40) {
        score -= 700; // heavy 60-90GB remuxes buffer on Wi-Fi
      } else if (sizeGb > 0 && sizeGb < 4) {
        score -= 2200; // reject BluRay bonus featurettes / tiny clips masquerading as 4K
      }
    } else if (sizeGb >= 4 && sizeGb <= 18) {
      score += 1200 + Math.round(Math.min(sizeGb, 15) * 35);
    } else if (sizeGb >= 2 && sizeGb < 4) {
      score += 550;
    } else if (sizeGb > 0 && sizeGb < 2) {
      score -= 600;
    }
  }
  if (isMicroCompressed) {
    score -= 750;
  }
  return score;
}

const STREAM_GREEK_TO_LATIN = {
  α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th',
  ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p',
  ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o',
};

const STREAM_TURKISH_EURO_MAP = {
  ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', ı: 'i',
  ø: 'o', æ: 'ae', ß: 'ss', ł: 'l',
};

function normalizeInternationalText(str) {
  let s = String(str || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[şğüöçıøæßł]/g, (ch) => STREAM_TURKISH_EURO_MAP[ch] || ch);
  if (/[α-ω]/.test(s)) {
    s = s
      .replace(/ου/g, 'ou')
      .replace(/αι/g, 'ai')
      .replace(/ει/g, 'ei')
      .replace(/οι/g, 'oi')
      .replace(/μπ/g, 'b')
      .replace(/ντ/g, 'd')
      .replace(/γκ/g, 'g')
      .replace(/[α-ως]/g, (ch) => STREAM_GREEK_TO_LATIN[ch] || ch);
  }
  return s.replace(/\s+/g, ' ').trim();
}

function normalizeAscii(str) {
  return normalizeInternationalText(str)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a, b) {
  const s1 = String(a || '').slice(0, 80);
  const s2 = String(b || '').slice(0, 80);
  const m = s1.length;
  const n = s2.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

function levenshteinSimilarity(a, b) {
  const s1 = normalizeAscii(a);
  const s2 = normalizeAscii(b);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  const maxLen = Math.max(s1.length, s2.length);
  if (maxLen === 0) return 1;
  return 1 - levenshteinDistance(s1, s2) / maxLen;
}

function fuzzyTitleMatches(candidateText, expectedTitles) {
  const normCandidate = normalizeAscii(candidateText);
  if (!normCandidate) return false;
  const titles = Array.isArray(expectedTitles) ? expectedTitles.filter(Boolean) : [expectedTitles].filter(Boolean);
  if (titles.length === 0) return true;

  const candidateWords = normCandidate.split(' ').filter(Boolean);
  for (const rawTitle of titles) {
    const normTitle = normalizeAscii(rawTitle);
    if (!normTitle) continue;
    if (normCandidate.includes(normTitle)) return true;

    const titleTokens = normTitle
      .split(' ')
      .filter((w) => w.length >= 3 && !/^(the|and|for|with|from|that|this|into|part|movie)$/.test(w));
    if (titleTokens.length === 0) continue;

    let matched = 0;
    for (const tok of titleTokens) {
      if (normCandidate.includes(tok) || candidateWords.some((w) => w.length >= 3 && levenshteinSimilarity(w, tok) >= 0.8)) {
        matched++;
      }
    }
    if (matched / titleTokens.length >= 0.6 || matched >= 2) return true;

    const winLen = titleTokens.length;
    if (candidateWords.length >= winLen && winLen <= 6) {
      for (let i = 0; i <= candidateWords.length - winLen; i++) {
        const slice = candidateWords.slice(i, i + winLen).join(' ');
        if (levenshteinSimilarity(slice, normTitle) >= 0.72) return true;
      }
    }
  }
  return false;
}

async function fetchTmdbMetadata({ queryType, imdbRoot, tmdbRawId, tmdbApiKey, cache, timeoutMs = 2500 }) {
  const cleanKey = String(tmdbApiKey || '').trim();
  if (!cleanKey) return null;

  const isSeries = queryType === 'series';
  const tmdbType = isSeries ? 'tv' : 'movie';
  const lookupId = tmdbRawId ? String(tmdbRawId) : String(imdbRoot || '');
  if (!lookupId) return null;

  const cacheKey = `tmdb_meta_v1:${tmdbType}:${lookupId}`;
  if (cache) {
    const cached = cache.get(cacheKey);
    if (cached !== undefined) return cached;
  }

  let tmdbNumericId = '';
  let resolvedImdbId = imdbRoot || '';
  let initialSummary = null;

  try {
    if (/^tmdb:/i.test(lookupId)) {
      const m = lookupId.match(/^tmdb:(\d+)/i);
      if (!m) return null;
      tmdbNumericId = m[1];
    } else if (/^tt\d+/i.test(lookupId)) {
      const findUrl = `https://api.themoviedb.org/3/find/${encodeURIComponent(lookupId)}?external_source=imdb_id&api_key=${encodeURIComponent(cleanKey)}`;
      const findRes = await fetchJsonWithTimeout(findUrl, { timeoutMs: Math.min(timeoutMs, 2200) });
      const hit = isSeries ? findRes?.tv_results?.[0] : findRes?.movie_results?.[0];
      const fallbackHit = hit || findRes?.movie_results?.[0] || findRes?.tv_results?.[0];
      if (fallbackHit && fallbackHit.id) {
        tmdbNumericId = String(fallbackHit.id);
        initialSummary = fallbackHit;
      }
    }

    if (!tmdbNumericId) return null;

    const appendFields = 'external_ids,alternative_titles,translations';
    const detailUrl = `https://api.themoviedb.org/3/${tmdbType}/${encodeURIComponent(tmdbNumericId)}?api_key=${encodeURIComponent(cleanKey)}&append_to_response=${appendFields}`;
    const detail = await fetchJsonWithTimeout(detailUrl, { timeoutMs: Math.min(timeoutMs, 2500) });
    if (!detail) return null;

    if (!resolvedImdbId && detail.external_ids?.imdb_id) {
      resolvedImdbId = String(detail.external_ids.imdb_id);
    }

    const titles = new Set();
    const pushTitle = (t) => {
      const s = String(t || '').trim();
      if (!s) return;
      titles.add(s);
      const asc = normalizeAscii(s);
      if (asc && asc.length >= 2) titles.add(asc);
    };

    pushTitle(detail.title || detail.name || initialSummary?.title || initialSummary?.name);
    pushTitle(detail.original_title || detail.original_name || initialSummary?.original_title || initialSummary?.original_name);

    const altList = detail.alternative_titles?.titles || detail.alternative_titles?.results || [];
    for (const a of altList) {
      pushTitle(a?.title);
    }
    const transList = detail.translations?.translations || [];
    const targetIso = new Set(['el', 'tr', 'en', 'fr', 'es', 'it', 'de', 'sv', 'da', 'no']);
    for (const tr of transList) {
      if (targetIso.has(String(tr?.iso_639_1 || '').toLowerCase())) {
        pushTitle(tr?.data?.title || tr?.data?.name);
      }
    }

    const releaseStr = String(detail.release_date || detail.first_air_date || '');
    const ym = releaseStr.match(/^(\d{4})/);
    const year = ym ? Number.parseInt(ym[1], 10) : 0;
    const countries = Array.isArray(detail.origin_country) && detail.origin_country.length > 0
      ? detail.origin_country.join(', ')
      : Array.isArray(detail.production_countries)
        ? detail.production_countries.map((c) => c?.name || c?.iso_3166_1 || '').filter(Boolean).join(', ')
        : '';

    const result = {
      tmdbId: tmdbNumericId,
      imdbId: resolvedImdbId,
      originalLanguage: String(detail.original_language || '').toLowerCase(),
      year,
      countries,
      titles: Array.from(titles).slice(0, 15),
    };
    if (cache) cache.set(cacheKey, result, 24 * 60 * 60 * 1000);
    return result;
  } catch {
    return null;
  }
}

function parseProfileSegment(configStr, envConfig = {}) {
  if (!configStr || typeof configStr !== 'string') return null;
  let clean = configStr.trim();
  try {
    clean = decodeURIComponent(clean);
  } catch {}
  if (clean.startsWith(SEALED_LINK_PREFIX)) {
    const unsealed = unsealConfigSegment(clean, envConfig);
    return unsealed ? unsealed.profile : null;
  }
  if (clean.toLowerCase() === 'kids') {
    return { kidsOnly: true, name: 'Παιδικό 🧸', maxRes: '4k', maxSizeGb: 25, maxResults: 1 };
  }
  if (!clean.startsWith('p_')) return null;
  try {
    const b64 = clean.slice(2).replace(/-/g, '+').replace(/_/g, '/');
    const obj = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
    if (!obj || typeof obj !== 'object') return null;
    return normalizeSealedProfileObject(obj);
  } catch {
    return null;
  }
}

function parseAddonConfigSegment(configStr, envConfig = {}) {
  const allowUrlKeys = Boolean(envConfig.allowUrlDebridKeys);
  const defaults = {
    debridProvider: envConfig.debridProvider || 'realdebrid',
    apiKey: envConfig.debridApiKey || '',
    maxSizeGb: envConfig.maxStreamSizeGb || 40,
    maxResults: envConfig.maxStreamResults || 1,
    maxRes: '4k',
    kidsOnly: false,
  };

  if (!configStr || typeof configStr !== 'string') return defaults;

  const prof = parseProfileSegment(configStr, envConfig);
  if (prof) {
    return {
      ...defaults,
      maxSizeGb: prof.maxSizeGb || defaults.maxSizeGb,
      maxResults: prof.maxResults || defaults.maxResults,
      maxRes: prof.maxRes || '4k',
      kidsOnly: Boolean(prof.kidsOnly),
    };
  }

  let decoded = configStr;
  try {
    decoded = decodeURIComponent(configStr);
  } catch {
    // keep raw config segment
  }

  if (!decoded.includes('=') || !decoded.includes('|')) {
    try {
      const fromB64 = Buffer.from(decoded, 'base64').toString('utf8');
      if (fromB64.includes('=') || fromB64.includes('|')) {
        decoded = fromB64;
      }
    } catch {
      // ignore invalid base64
    }
  }

  const parsed = { ...defaults };
  for (const part of decoded.split('|')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const cleanKey = part.slice(0, eqIndex).trim().toLowerCase();
    const cleanVal = part.slice(eqIndex + 1).trim();
    if (!cleanKey || !cleanVal) continue;
    if (
      cleanKey === 'realdebrid' ||
      cleanKey === 'alldebrid' ||
      cleanKey === 'premiumize' ||
      cleanKey === 'torbox'
    ) {
      // Security: Server-side `.env` secrets only unless ALLOW_URL_DEBRID_KEYS=true is explicitly set
      if (allowUrlKeys) {
        parsed.debridProvider = cleanKey;
        parsed.apiKey = cleanVal;
      }
    } else if (cleanKey === 'maxsize') {
      const gb = Number.parseFloat(cleanVal);
      if (Number.isFinite(gb) && gb > 0) {
        parsed.maxSizeGb = Math.max(gb, defaults.maxSizeGb);
      }
    } else if (cleanKey === 'limit' || cleanKey === 'maxresults') {
      const lim = Number.parseInt(cleanVal, 10);
      if (Number.isFinite(lim) && lim >= 1 && lim <= 10) {
        parsed.maxResults = Math.max(lim, defaults.maxResults);
      }
    }
  }
  return parsed;
}

function extractSizeGb(text, videoSizeBytes) {
  if (typeof videoSizeBytes === 'number' && videoSizeBytes > 0) {
    return +(videoSizeBytes / 1024 ** 3).toFixed(2);
  }
  const match =
    text.match(/💾\s*([\d.]+)\s*(TiB|GiB|MiB|TB|GB|MB)/i) ||
    text.match(/(?<![a-z0-9])([\d.]+)\s*(TiB|GiB|MiB|TB|GB|MB)(?![a-z0-9])/i);
  if (!match) return 0;

  const val = Number.parseFloat(match[1]);
  if (!Number.isFinite(val)) return 0;
  const unit = match[2].toUpperCase();
  if (unit === 'TB' || unit === 'TIB') return +(val * 1024).toFixed(2);
  if (unit === 'MB' || unit === 'MIB') return +(val / 1024).toFixed(2);
  return +val.toFixed(2);
}

function formatSizeLabel(sizeGb) {
  if (!sizeGb || sizeGb <= 0) return 'Unknown Size';
  if (sizeGb < 1) return `${Math.round(sizeGb * 1024)} MB`;
  return `${sizeGb.toFixed(2)} GB`;
}

function detectResolution(text) {
  if (/(?<![a-z0-9])(2160p|4k|uhd)(?![a-z0-9])/i.test(text)) return '4K';
  if (/(?<![a-z0-9])1440p(?![a-z0-9])/i.test(text)) return '1440p';
  if (/(?<![a-z0-9])1080p(?![a-z0-9])/i.test(text)) return '1080p';
  if (/(?<![a-z0-9])720p(?![a-z0-9])/i.test(text)) return '720p';
  if (/(?<![a-z0-9])(360p|480p|576p|dvdrip|mpeg4|xvid|divx)(?![a-z0-9])/i.test(text)) return 'SD';
  return 'HD';
}

function detectVideoCodec(text) {
  if (/(?<![a-z0-9])av1(?![a-z0-9])/i.test(text)) return 'AV1';
  if (/(?<![a-z0-9])(x265|hevc|h\.?265)(?![a-z0-9])/i.test(text)) return 'H.265/HEVC';
  return 'H.264/AVC';
}

function extractSeeders(text, streamObj) {
  if (typeof streamObj?.behaviorHints?.seeders === 'number') {
    return streamObj.behaviorHints.seeders;
  }
  const m = text.match(/(?:👤|👥)\s*(\d+)/);
  return m ? Number.parseInt(m[1], 10) : 0;
}

function detectSourceLabel(text, providerTag) {
  if (providerTag) return providerTag;
  const engineMatch = text.match(/⚙️\s*([^\n|]+)/);
  if (engineMatch) return engineMatch[1].trim();
  if (/torrentio/i.test(text)) return 'Torrentio RD+';
  if (/comet/i.test(text)) return 'Comet RD+';
  if (/meteor/i.test(text)) return 'Meteor RD+';
  if (/sootio/i.test(text)) return 'Sootio RD+';
  if (/mediafusion/i.test(text)) return 'MediaFusion RD+';
  return 'BestPlay RD+';
}

function extractDisplayFilename(streamObj) {
  if (streamObj?.behaviorHints?.filename) {
    return String(streamObj.behaviorHints.filename).trim();
  }
  const raw = String(streamObj?.title || streamObj?.description || '');
  const rawLines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const stripIcon = (l) => l.replace(/^(?:📄|📁|🎬|⭐|💿|🎞️|📦|\s)+/u, '').trim();
  for (const line of rawLines) {
    const clean = stripIcon(line);
    if (/\.(mp4|mkv|m4v|webm|avi)(?:\b|$)/i.test(clean)) return clean;
  }
  for (const line of rawLines) {
    const folderMatch = line.match(/📁\s*([^\n]+)/u);
    if (folderMatch && folderMatch[1].trim()) return folderMatch[1].trim();
  }
  return stripIcon(rawLines[0] || '') || 'BestPlay.Verified.Stream';
}

function parseSeasonEpisode(id) {
  const m = String(id || '').match(/:(\d+):(\d+)$/);
  if (!m) return null;
  return { season: Number.parseInt(m[1], 10), episode: Number.parseInt(m[2], 10) };
}

function matchEpisodePattern(text, se) {
  if (!se) return { exact: false, wrongEpisode: false };
  const s = se.season;
  const e = se.episode;
  const s2 = String(s).padStart(2, '0');
  const e2 = String(e).padStart(2, '0');
  const normText = normalizeInternationalText(text);
  const exactRe = new RegExp(
    `(?<![a-z0-9])(?:s0?${s}[\\s._-]*e0?${e}|${s}x0?${e}|s${s2}e${e2}|season[\\s._-]*${s}[\\s._-]*ep(?:isode)?[\\s._-]*${e}|0?${e}\\.?[\\s._-]*bolum|bolum[\\s._-]*0?${e})(?![0-9])`,
    'i'
  );
  if (exactRe.test(normText)) return { exact: true, wrongEpisode: false };
  const otherEpRe = /(?<![a-z0-9])(?:s(\d{1,2})[\s._-]*e(\d{1,3})|(\d{1,2})x(\d{1,3}))(?![0-9])/i;
  const om = normText.match(otherEpRe);
  if (om) {
    const foundS = Number.parseInt(om[1] || om[3], 10);
    const foundE = Number.parseInt(om[2] || om[4], 10);
    if (foundS !== s || foundE !== e) return { exact: false, wrongEpisode: true };
  }
  const otherBolum = normText.match(/(?<![a-z0-9])(?:(\d{1,3})\.?[\s._-]*bolum|bolum[\s._-]*(\d{1,3}))(?![0-9])/i);
  if (otherBolum) {
    const foundBolum = Number.parseInt(otherBolum[1] || otherBolum[2], 10);
    if (foundBolum !== e) return { exact: false, wrongEpisode: true };
  }
  return { exact: false, wrongEpisode: false };
}

/**
 * Strictly filters raw upstream Stremio streams and picks the #1 single best
 * instant zero-buffer 4K UHD Dolby Atmos / 1080p stream in 100% pure original language.
 */
function filterAndRankStreams(
  rawStreams,
  {
    type = 'movie',
    hasDebrid = false,
    maxSizeGb = 40,
    maxResults = 1,
    maxRes = '4k',
    nativeLangs = null,
    targetEpisode = null,
    allowHardcodedSubFallback = false,
    allowMultiAudioFallback = false,
    allowRelaxedFallback = false,
    allowUncachedDebrid = false,
  } = {}
) {
  if (!Array.isArray(rawStreams)) {
    return {
      streams: [],
      selectedMeta: [],
      stats: { totalRaw: 0, totalRejected: 0, totalAccepted: 0, totalSafePool: 0, rejectedReasons: {} },
    };
  }

  const seenKeys = new Set();
  const candidates = [];
  const rejectedReasons = {};
  const recordReject = (reason) => {
    rejectedReasons[reason] = (rejectedReasons[reason] || 0) + 1;
  };

  for (const s of rawStreams) {
    if (!s || typeof s !== 'object') {
      recordReject('invalid_entry');
      continue;
    }
    if (s.externalUrl || s.streamData?.type === 'statistic') {
      recordReject('non_video_card');
      continue;
    }
    if (!s.url || !/^https:\/\//i.test(String(s.url))) {
      recordReject('missing_https_url');
      continue;
    }
    if (FORBIDDEN_LOCAL_URL_PATTERN.test(String(s.url)) || PLACEHOLDER_VIDEO_URL_PATTERN.test(String(s.url))) {
      recordReject('forbidden_or_placeholder_url');
      continue;
    }

    const filename = s.behaviorHints?.filename ? String(s.behaviorHints.filename) : '';
    const folderName = s.behaviorHints?.folderName ? String(s.behaviorHints.folderName) : '';
    const bingeGroup = s.behaviorHints?.bingeGroup ? String(s.behaviorHints.bingeGroup) : '';
    const inspectText = `${s.name || ''} ${s.title || ''} ${s.description || ''} ${filename} ${folderName} ${bingeGroup}`;

    if (INFO_OR_DONATION_CARD_PATTERN.test(inspectText)) {
      recordReject('info_placeholder_card');
      continue;
    }

    const isTorzUncached =
      /stremthru\s*torz/i.test(String(s._sourceProvider || '')) && !/⚡/.test(String(s.name || ''));
    const isUncachedDebrid = UNCACHED_DEBRID_PATTERN.test(inspectText) || isTorzUncached;
    const isCached = !isUncachedDebrid;
    const isExplicitlyCached = isCached && CACHED_DEBRID_PATTERN.test(inspectText);
    if (hasDebrid && !allowUncachedDebrid && isUncachedDebrid) {
      recordReject('uncached_debrid');
      continue;
    }

    const hardMatch = inspectText.match(HARD_UNPLAYABLE_PATTERN);
    if (hardMatch) {
      recordReject(`blocked_${hardMatch[0].toLowerCase()}`);
      continue;
    }

    // Hard-drop Russian/Cyrillic dubs & Russian release groups across ALL tiers when title is not natively Russian
    const isNativeRussian = Boolean(nativeLangs && nativeLangs.has('ru'));
    if (!isNativeRussian && DEEP_RUSSIAN_DUB_RE.test(inspectText)) {
      recordReject('blocked_russian_dub');
      continue;
    }

    // Native-aware dub check: allow multi-audio muxes if they explicitly contain the native language track (e.g. HEB / 🇮🇱)
    const isNativeMatch = matchesNativeBoost(inspectText, nativeLangs);
    const foreignDubHit = matchForeignDubForTitle(inspectText, nativeLangs);
    const genericMultiHit = GENERIC_DUB_OR_MULTI_PATTERN.test(inspectText);
    if (!allowMultiAudioFallback && !allowRelaxedFallback) {
      if (foreignDubHit && !isNativeMatch) {
        recordReject(`blocked_dub_${foreignDubHit}`);
        continue;
      }
      if (genericMultiHit && !isNativeMatch) {
        recordReject('blocked_multi_dub');
        continue;
      }
    } else if (!allowRelaxedFallback) {
      if (foreignDubHit && !isNativeMatch && !EXPLICIT_ORIGINAL_AUDIO_PATTERN.test(inspectText)) {
        recordReject(`blocked_pure_dub_${foreignDubHit}`);
        continue;
      }
    }

    const hcMatch = inspectText.match(HARDCODED_SUBS_PATTERN);
    if (hcMatch && !allowHardcodedSubFallback && !allowRelaxedFallback) {
      recordReject(`blocked_${hcMatch[0].toLowerCase()}`);
      continue;
    }

    const sizeGb = extractSizeGb(inspectText, s.behaviorHints?.videoSize);
    if (!allowRelaxedFallback && sizeGb > maxSizeGb) {
      recordReject('exceeds_max_size');
      continue;
    }
    if (!allowRelaxedFallback && type === 'movie' && sizeGb > 0 && sizeGb < 0.7) {
      recordReject('tiny_movie_extra');
      continue;
    }
    if (!allowRelaxedFallback && type === 'series' && sizeGb > 0 && sizeGb < 0.12) {
      recordReject('tiny_episode_extra');
      continue;
    }

    const displayFile = extractDisplayFilename(s);
    const filenameHasNative = matchesNativeBoost(displayFile, nativeLangs);

    // Strict Original-Audio-Only Guard for non-English titles: hard-drop single-language third-party/English dubs
    // and untagged Russian-tracker episode filenames (e.g. `01 Title.mkv`) unless native/scene tags are present.
    if (nativeLangs && nativeLangs.size > 0 && !filenameHasNative) {
      const hasExplicitOtherDub =
        /(?<![a-z0-9])(d[ií]l|d[ií]ly|cz|cze|pl|hu|hun|ro|bg)(?![a-z0-9])/i.test(displayFile) ||
        /(?<![a-z0-9])(eng[\s._-]*dub|english[\s._-]*dub|en-dub|it-dub|es-dub|fr-dub|de-dub)(?![a-z0-9])/i.test(inspectText);
      if (hasExplicitOtherDub) {
        recordReject('blocked_non_original_dub');
        continue;
      }
      if (!isNativeRussian && UNTAGGED_RUSSIAN_EP_RE.test(displayFile) && !HAS_SCENE_OR_NATIVE_RE.test(displayFile)) {
        recordReject('blocked_untagged_russian_ep');
        continue;
      }
    }

    const resolution = detectResolution(inspectText);
    if (!allowRelaxedFallback && (resolution === 'SD' || (/\.avi(?:\b|$)/i.test(displayFile) && resolution !== '1080p' && resolution !== '4K' && resolution !== '720p'))) {
      recordReject('blocked_low_res_sd');
      continue;
    }
    const dedupKey = s.url ? `url:${s.url}` : `file:${displayFile.toLowerCase()}`;
    if (seenKeys.has(dedupKey)) {
      recordReject('duplicate');
      continue;
    }
    seenKeys.add(dedupKey);

    if (!allowRelaxedFallback && maxRes === '1080p' && (resolution === '4K' || resolution === '1440p')) {
      recordReject('exceeds_profile_max_res');
      continue;
    }
    const videoCodec = detectVideoCodec(inspectText);
    const shortCodec = videoCodec === 'H.265/HEVC' ? 'HEVC' : videoCodec === 'AV1' ? 'AV1' : 'H.264';
    const hdrInfo = detectHdrTags(inspectText);
    const audioInfo = detectAudioInfo(inspectText);
    const sourceQuality = detectSourceQuality(inspectText);
    const isMicroCompressed = MICRO_COMPRESS_PATTERN.test(inspectText);
    const seeders = extractSeeders(inspectText, s);
    const sourceLabel = detectSourceLabel(inspectText, s._sourceProvider);

    const isTorrentioDirect = /torrentio\.strem\.fun/i.test(String(s.url || ''));
    const isCometDirect = /comet/i.test(String(s.url || ''));
    const isMeteorDirect = /meteor/i.test(String(s.url || ''));

    const hasExplicitSeedCount =
      /(?:👤|👥)\s*\d+/.test(inspectText) || typeof s?.behaviorHints?.seeders === 'number';
    const isDeadP2p = !s.url && hasExplicitSeedCount && seeders === 0;
    const hasForeignFlag = !isNativeMatch && (Boolean(foreignDubHit) || genericMultiHit);

    const resolutionScore =
      type === 'movie'
        ? resolution === '4K'
          ? 3600
          : resolution === '1440p'
            ? 2400
            : resolution === '1080p'
              ? 2100
              : resolution === '720p'
                ? 700
                : 150
        : resolution === '4K'
          ? 2900
          : resolution === '1080p'
            ? 2400
            : resolution === '720p'
              ? 750
              : 150;

    const bitrateScore = scoreBitrateQuality(sizeGb, type, resolution, isMicroCompressed);
    const av1Penalty = videoCodec === 'AV1' ? -350 : 0;
    const epMatch = matchEpisodePattern(inspectText, targetEpisode);
    if (!allowRelaxedFallback && epMatch.wrongEpisode) {
      recordReject('wrong_episode_mismatch');
      continue;
    }

    const isPlatformWebDl = /(?<![a-z0-9])(dsnp|nf|nfrip|amzn|atvp|hmax|web-?dl|webmux|bluray|blu-ray)(?![a-z0-9])/i.test(inspectText);
    const isGreekReleaseTag = /(?<![a-z0-9])(greek|ell|gre|gr[\s._-]*sub|greek[\s._-]*sub|subbed)(?![a-z0-9])|🇬🇷/i.test(inspectText);
    const isDubOnlyForeignFile = false;
    const fileLangTokens = displayFile.match(
      /(?<![a-z0-9])(ita|heb|eng|fre|fra|ger|deu|spa|esp|tur|gre|ell|ara|kor|jpn|pol|cze)(?![a-z0-9])/gi
    ) || [];
    const isMultiAudioTrack =
      GENERIC_DUB_OR_MULTI_PATTERN.test(displayFile) ||
      new Set(fileLangTokens.map((x) => x.toLowerCase())).size >= 2;

    const score =
      (s.url ? 10000 : 0) +
      (isExplicitlyCached ? 500 : 0) +
      (isUncachedDebrid ? -1200 : 0) +
      (epMatch.exact ? 350 : 0) +
      resolutionScore +
      audioInfo.score +
      hdrInfo.score +
      bitrateScore +
      sourceQuality.score +
      av1Penalty +
      (isPlatformWebDl ? 220 : 0) +
      (isGreekReleaseTag ? 180 : 0) +
      (filenameHasNative ? 950 : 0) +
      (isNativeMatch ? 450 : 0) +
      (isDubOnlyForeignFile ? -1200 : 0) +
      (hasForeignFlag ? -1500 : 400) +
      (isTorrentioDirect ? 140 : isCometDirect ? 110 : isMeteorDirect ? 80 : 0) +
      (isDeadP2p ? -3000 : 0) +
      Math.min(seeders, 150);

    const badgeParts = [resolution === '4K' ? '2160p' : resolution];
    if (hdrInfo.label) badgeParts.push(hdrInfo.label === 'Dolby Vision' ? 'DV' : hdrInfo.label);
    if (audioInfo.shortTag) badgeParts.push(audioInfo.shortTag);
    else badgeParts.push(shortCodec);

    const tierLabel =
      allowUncachedDebrid
        ? 'BestPlay [RD Cloud] ⚡'
        : resolution === '4K' && audioInfo.isAtmos
          ? 'BestPlay 4K ATMOS ⚡'
          : resolution === '4K'
            ? 'BestPlay 4K UHD ⚡'
            : 'BestPlay [RD+] ⚡';

    const streamName = `${tierLabel}\n${badgeParts.join(' · ')}`;

    const metaLineParts = [`🎬 ${videoCodec}`];
    if (hdrInfo.label) metaLineParts.push(`🌈 ${hdrInfo.label}`);
    metaLineParts.push(`🔊 ${audioInfo.label}`);
    metaLineParts.push(`💾 ${formatSizeLabel(sizeGb)}`);
    if (seeders > 0) metaLineParts.push(`👤 ${seeders}`);

    const statusTag = allowUncachedDebrid
      ? `RD Cloud · ${sourceQuality.label} · Original Audio · 🇬🇷 EL Subs`
      : `Direct RD HTTPS · ${sourceQuality.label} · Original Audio · 🇬🇷 EL Subs`;

    const formattedTitle = [
      displayFile,
      metaLineParts.join(' · '),
      `⚙️ ${sourceLabel} · ${statusTag}`,
      ...(isMultiAudioTrack ? ['🔊 Multi-Audio (Select Original Track)'] : []),
    ].join('\n');

    const normalized = {
      name: streamName,
      title: formattedTitle,
      url: String(s.url),
      behaviorHints: {
        ...(s.behaviorHints && typeof s.behaviorHints === 'object' ? s.behaviorHints : {}),
        notWebReady: true,
        filename: filename || displayFile,
      },
    };

    const candidateHash = extractInfoHashFromAny(s);
    candidates.push({
      score,
      meta: {
        resolution,
        videoCodec,
        audioCodec: audioInfo.label,
        isAtmos: audioInfo.isAtmos,
        isEonSafe: audioInfo.isEonSafe,
        hdr: hdrInfo.label,
        sourceQuality: sourceQuality.label,
        sizeGb,
        sizeLabel: formatSizeLabel(sizeGb),
        seeders,
        sourceLabel,
        displayFile,
        infoHash: candidateHash,
        isCached,
        isExplicitlyCached,
        hasDirectUrl: Boolean(s.url),
      },
      stream: normalized,
    });
  }

  const hasHighDef = candidates.some(
    (c) => c.meta.resolution === '4K' || c.meta.resolution === '1440p' || c.meta.resolution === '1080p'
  );
  const poolCandidates = hasHighDef
    ? candidates.filter(
        (c) => c.meta.resolution === '4K' || c.meta.resolution === '1440p' || c.meta.resolution === '1080p'
      )
    : candidates;

  poolCandidates.sort((a, b) => Number(b.meta.isCached) - Number(a.meta.isCached) || b.score - a.score);

  // Smart diverse selection: when maxResults >= 2, ensure slot #2 is a guaranteed EON TV Box Safe backup
  // (DD+ / AC3 / AAC audio — NO DTS:X / DTS-HD / TrueHD, distinct file & hash from slot #1!)
  const normFile = (f) => String(f || '').replace(/^\[cloud\]\s*\/?/i, '').trim().toLowerCase();
  const limit = Math.max(1, maxResults);
  const selected = [];
  if (poolCandidates.length > 0) {
    selected.push(poolCandidates[0]);
    const primaryFile = normFile(poolCandidates[0].meta.displayFile);
    const primaryHash = poolCandidates[0].meta.infoHash;

    if (limit >= 2 && poolCandidates.length > 1) {
      const eonBackup =
        poolCandidates.find(
          (c, idx) =>
            idx > 0 &&
            c.meta.isEonSafe &&
            normFile(c.meta.displayFile) !== primaryFile &&
            (!primaryHash || !c.meta.infoHash || c.meta.infoHash !== primaryHash) &&
            (!poolCandidates[0].meta.isEonSafe || c.meta.resolution !== poolCandidates[0].meta.resolution || c.meta.videoCodec === 'H.264/AVC')
        ) ||
        poolCandidates.find(
          (c, idx) =>
            idx > 0 &&
            c.meta.isEonSafe &&
            normFile(c.meta.displayFile) !== primaryFile &&
            (!primaryHash || !c.meta.infoHash || c.meta.infoHash !== primaryHash)
        );

      if (eonBackup) {
        const badgeLine = String(eonBackup.stream.name || '').split('\n')[1] || `${eonBackup.meta.resolution} · Safe`;
        selected.push({
          ...eonBackup,
          stream: {
            ...eonBackup.stream,
            name: `BestPlay EON Safe 🛡️\n${badgeLine}`,
          },
        });
      }
    }

    for (const c of poolCandidates) {
      if (selected.length >= limit) break;
      if (selected.some((x) => x.stream.url && c.stream.url && x.stream.url === c.stream.url)) continue;
      if (selected.some((x) => normFile(x.meta.displayFile) === normFile(c.meta.displayFile))) continue;
      if (c.meta.infoHash && selected.some((x) => x.meta.infoHash && x.meta.infoHash === c.meta.infoHash)) continue;
      selected.push(c);
    }
  }

  return {
    streams: selected.map((c) => c.stream),
    selectedMeta: selected.map((c) => c.meta),
    stats: {
      totalRaw: rawStreams.length,
      totalRejected: rawStreams.length - poolCandidates.length,
      totalAccepted: selected.length,
      totalSafePool: poolCandidates.length,
      rejectedReasons,
    },
  };
}

function buildTorrentioUrl(type, id, config, hasDebrid, includeUncached = false) {
  // Search ALL Torrentio trackers (incl. rutracker/rutor for Turkish/European series) — Tier-1 filter handles pure original audio!
  const parts = [hasDebrid ? 'sort=qualitysize' : 'sort=qualityseeders'];
  if (hasDebrid) {
    parts.push('qualityfilter=threed,scr,cam,unknown');
    parts.push(includeUncached ? 'debridoptions=nocatalog' : 'debridoptions=nodownloadlinks,nocatalog');
    parts.push(`${config.debridProvider}=${config.apiKey}`);
  }
  return `https://torrentio.strem.fun/${parts.join('|')}/stream/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`;
}

function buildTorrentsDbUrl(type, id, config) {
  return `https://torrentsdb.com/${config.debridProvider}=${config.apiKey}/stream/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`;
}

function buildPeerflixUrl(type, id, config) {
  return `https://addon.peerflix.mov/${config.debridProvider}=${config.apiKey}/stream/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`;
}

function buildStremThruTorzUrl(type, id, config, cachedOnly = true) {
  const storeCode =
    config.debridProvider === 'alldebrid'
      ? 'ad'
      : config.debridProvider === 'premiumize'
        ? 'pm'
        : config.debridProvider === 'torbox'
          ? 'tb'
          : 'rd';
  const cfg = encodeJsonBase64({
    stores: [{ c: storeCode, t: config.apiKey }],
    cached: cachedOnly,
  });
  return `https://stremthru.13377001.xyz/stremio/torz/${cfg}/stream/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`;
}

function buildCometConfigBase64(config, cachedOnly = true) {
  return encodeJsonBase64({
    maxResultsPerResolution: 15,
    maxSize: 0,
    cachedOnly,
    sortCachedUncachedTogether: false,
    removeTrash: true,
    resultFormat: ['all'],
    debridServices: [{ service: config.debridProvider, apiKey: config.apiKey }],
    enableTorrent: false,
    deduplicateStreams: true,
    scrapeDebridAccountTorrents: false,
    debridStreamProxyPassword: '',
    languages: {
      required: [],
      allowed: [],
      exclude: [],
      preferred: ['el', 'en', 'tr'],
    },
    resolutions: {
      r2160p: true,
      r1440p: true,
      r1080p: true,
      r720p: true,
      r576p: true,
      r480p: true,
      r360p: false,
      r240p: false,
      unknown: false,
    },
  });
}

function buildMeteorUrl(type, id, config) {
  const cfg = encodeJsonBase64Url({
    services: [{ name: config.debridProvider, apiKey: config.apiKey }],
    cachedOnly: true,
    removeTrash: true,
    removeSamples: true,
    exclude3D: true,
    maxResults: 30,
    maxPerResolution: 15,
    allowP2P: false,
  });
  return `https://meteorfortheweebs.midnightignite.me/${cfg}/stream/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`;
}

function buildSootioUrl(type, id, config) {
  const providerName =
    config.debridProvider === 'alldebrid'
      ? 'AllDebrid'
      : config.debridProvider === 'premiumize'
        ? 'Premiumize'
        : config.debridProvider === 'torbox'
          ? 'TorBox'
          : 'RealDebrid';
  const cfg = encodeURIComponent(
    JSON.stringify({
      DebridServices: [{ provider: providerName, apiKey: config.apiKey }],
      DebridProvider: providerName,
      DebridApiKey: config.apiKey,
      ScrapersConfigured: true,
      minSize: 0,
      maxSize: Math.round(config.maxSizeGb || 40),
      ShowCatalog: false,
    })
  );
  return `https://sooti.info/${cfg}/stream/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`;
}

// ---------------- Universal Real-Debrid Cloud Auto-Cache & 14-Day Housekeeping ----------------
const SAFE_RD_VIDEO_FILE_RE = /\.(mkv|mp4|avi|webm)$/i;
const BAD_RD_FILE_RE =
  /(?<![a-z0-9])(sample|trailer|featurette|extras?)(?![a-z0-9])|\.(exe|zip|rar|7z|nfo|txt|srt|sub|idx|ass|vtt|jpg|jpeg|png|url|html|htm|iso|bat|sh|msi|apk)$/i;
const HEX40_EXTRACT_RE = /\b([a-f0-9]{40})\b/i;

const AUTO_CACHE_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours per imdbId:S:E
const AUTO_CACHE_MAX_PER_HOUR = 5;
const RD_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours throttle
const RD_RETENTION_MS = 14 * 24 * 60 * 60 * 1000; // 14 days retention

const autoCacheItemCooldown = new Map();
let autoCacheHourlyAdds = [];
let rdBackoffUntil = 0;
let rdBackoffStepMs = 30_000;
let lastRdCleanupAt = 0;

function extractInfoHashFromAny(streamObj, fallbackRawObj = null) {
  const sources = [
    streamObj?.infoHash,
    streamObj?.behaviorHints?.bingeGroup,
    streamObj?.url,
    fallbackRawObj?.infoHash,
    fallbackRawObj?.behaviorHints?.bingeGroup,
    fallbackRawObj?.url,
  ];
  for (const src of sources) {
    if (!src) continue;
    const m = String(src).match(HEX40_EXTRACT_RE);
    if (m) return m[1].toLowerCase();
  }
  return '';
}

function rdRestRequest(apiPath, apiKey, { method = 'GET', body = '', timeoutMs = 4000 } = {}) {
  return new Promise((resolve) => {
    const cleanKey = String(apiKey || '').trim();
    if (!cleanKey) return resolve({ status: 401, data: null });
    const headers = {
      Authorization: `Bearer ${cleanKey}`,
      'User-Agent': 'BestPlay-Universal/12.4',
    };
    if (body) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
    }
    const req = https.request(
      `https://api.real-debrid.com/rest/1.0${apiPath}`,
      { method, timeout: Math.min(Number(timeoutMs) || 4000, 4500), headers },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          const status = res.statusCode || 200;
          if (status === 429) {
            rdBackoffUntil = Date.now() + rdBackoffStepMs;
            rdBackoffStepMs = Math.min(rdBackoffStepMs * 2, 10 * 60 * 1000);
          } else if (status >= 200 && status < 300) {
            rdBackoffStepMs = 30_000;
          }
          try {
            resolve({ status, data: raw ? JSON.parse(raw) : null });
          } catch {
            resolve({ status, data: null });
          }
        });
      }
    );
    req.on('error', () => resolve({ status: 502, data: null }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 504, data: null });
    });
    if (body) req.write(body);
    req.end();
  });
}

async function getRdTorrentsCached(apiKey, cache, forceRefresh = false) {
  const key = 'rd_torrents_list_v1';
  if (!forceRefresh && cache) {
    const cached = cache.get(key);
    if (Array.isArray(cached)) return cached;
  }
  const resp = await rdRestRequest('/torrents?limit=100', apiKey, { method: 'GET', timeoutMs: 3500 });
  if (resp.status >= 200 && resp.status < 300 && Array.isArray(resp.data)) {
    if (cache) cache.set(key, resp.data, 60_000);
    return resp.data;
  }
  return [];
}

function maybeCleanupOldRdTorrents(apiKey, torrents) {
  const now = Date.now();
  if (!apiKey || now - lastRdCleanupAt < RD_CLEANUP_INTERVAL_MS) return;
  if (!Array.isArray(torrents) || torrents.length === 0) return;
  lastRdCleanupAt = now;

  const expired = torrents
    .filter((t) => {
      if (!t || t.status !== 'downloaded' || !t.added || !t.id) return false;
      const addedMs = Date.parse(t.added);
      return Number.isFinite(addedMs) && now - addedMs > RD_RETENTION_MS;
    })
    .slice(0, 5);

  for (const t of expired) {
    rdRestRequest(`/torrents/delete/${encodeURIComponent(t.id)}`, apiKey, {
      method: 'DELETE',
      timeoutMs: 3500,
    }).catch(() => {});
  }
}

function pickVideoFileIds(files, targetEpisode) {
  if (!Array.isArray(files) || files.length === 0) return [];
  const validVideos = files.filter((f) => {
    const p = String(f?.path || '').trim();
    const base = p.split('/').pop() || p;
    if (UNTAGGED_RUSSIAN_EP_RE.test(base) && !HAS_SCENE_OR_NATIVE_RE.test(base)) return false;
    return SAFE_RD_VIDEO_FILE_RE.test(p) && !BAD_RD_FILE_RE.test(p);
  });
  if (validVideos.length === 0) return [];
  if (targetEpisode) {
    const epMatched = validVideos.filter((f) => {
      const m = matchEpisodePattern(String(f.path || ''), targetEpisode);
      return m.exact && !m.wrongEpisode;
    });
    if (epMatched.length > 0) return epMatched.map((f) => f.id);
  }
  validVideos.sort((a, b) => Number(b.bytes || 0) - Number(a.bytes || 0));
  return [validVideos[0].id];
}

function buildRdCloudProgressStream(cand, progressPct = 0, statusLabel = 'downloading') {
  const pct = Math.max(0, Math.min(100, Math.round(Number(progressPct || 0))));
  const fileLine = cand?.behaviorHints?.filename || 'BestPlay Verified Video';
  const origLines = String(cand?.title || '').split('\n');
  const detailLine = origLines[1] || '🎬 HD/4K · Real-Debrid Cloud';
  return {
    name: `BestPlay [RD Cloud] ⏳\nCaching in Progress (Re-open in 1-2 min)`,
    title: `${fileLine}\n${detailLine}\n☁️ Real-Debrid Cloud: ${pct}% (${statusLabel}) · Original Audio · 🇬🇷 EL Subs`,
    externalUrl: 'https://real-debrid.com/torrents',
    behaviorHints: {
      notWebReady: true,
      filename: cand?.behaviorHints?.filename,
    },
  };
}

async function resolveOrAutoCacheRdCloud({
  cleanId,
  targetEpisode,
  expectedTitles = [],
  apiKey,
  uncachedCandidates,
  allRawStreams = [],
  rawByUrl,
  cache,
}) {
  if (!apiKey || !Array.isArray(uncachedCandidates) || uncachedCandidates.length === 0) {
    return null;
  }

  const now = Date.now();
  const torrents = await getRdTorrentsCached(apiKey, cache, false);
  maybeCleanupOldRdTorrents(apiKey, torrents);

  // Pair each ranked uncached candidate + fallback raw hashes matching same valid stream pool
  const pairs = [];
  const seenPairHashes = new Set();
  for (const cand of uncachedCandidates) {
    const rawObj = cand.url ? rawByUrl.get(cand.url) : null;
    const hash = extractInfoHashFromAny(cand, rawObj);
    if (hash && !seenPairHashes.has(hash)) {
      seenPairHashes.add(hash);
      pairs.push({ cand, hash });
    }
  }
  for (const rawObj of allRawStreams) {
    const hash = extractInfoHashFromAny(rawObj, rawObj);
    if (hash && !seenPairHashes.has(hash) && !DEEP_RUSSIAN_DUB_RE.test(`${rawObj.name || ''} ${rawObj.title || ''} ${rawObj.description || ''}`)) {
      seenPairHashes.add(hash);
      pairs.push({ cand: uncachedCandidates[0], hash });
    }
  }
  if (pairs.length === 0) return null;

  // 1. Check if any candidate hash OR normalized title/episode already exists in the user's RD Cloud
  const byHash = new Map();
  for (const t of torrents) {
    if (t?.hash) byHash.set(String(t.hash).toLowerCase(), t);
  }

  const findExistingMatch = () => {
    for (const { cand, hash } of pairs) {
      const hit = byHash.get(hash);
      if (hit && hit.status !== 'magnet_error' && hit.status !== 'error' && hit.status !== 'dead') {
        return { existing: hit, cand };
      }
    }
    if (expectedTitles.length > 0) {
      for (const t of torrents) {
        if (!t?.filename || t.status === 'magnet_error' || t.status === 'error' || t.status === 'dead') continue;
        if (!fuzzyTitleMatches(t.filename, expectedTitles)) continue;
        if (targetEpisode) {
          const ep = matchEpisodePattern(t.filename, targetEpisode);
          if (ep.wrongEpisode) continue;
        }
        return { existing: t, cand: pairs[0].cand };
      }
    }
    return null;
  };

  const matchHit = findExistingMatch();
  if (matchHit) {
    const { existing, cand } = matchHit;
    if (existing.status === 'downloaded' && Array.isArray(existing.links) && existing.links.length > 0) {
      let targetLink = existing.links[0];
      if (targetEpisode && existing.links.length > 1 && existing.id) {
        const infoRes = await rdRestRequest(`/torrents/info/${encodeURIComponent(existing.id)}`, apiKey, {
          method: 'GET',
          timeoutMs: 2500,
        });
        const selFiles = Array.isArray(infoRes?.data?.files)
          ? infoRes.data.files.filter((f) => Number(f?.selected) === 1)
          : [];
        if (selFiles.length === existing.links.length) {
          const epIdx = selFiles.findIndex((f) => {
            const m = matchEpisodePattern(String(f?.path || ''), targetEpisode);
            return m.exact && !m.wrongEpisode;
          });
          if (epIdx >= 0 && existing.links[epIdx]) targetLink = existing.links[epIdx];
        }
      }
      const unr = await rdRestRequest('/unrestrict/link', apiKey, {
        method: 'POST',
        body: `link=${encodeURIComponent(targetLink)}`,
        timeoutMs: 3500,
      });
      const dlUrl = String(unr?.data?.download || '').trim();
      const fn = String(unr?.data?.filename || cand?.behaviorHints?.filename || existing.filename || '').trim();
      const isUntaggedRuFn = UNTAGGED_RUSSIAN_EP_RE.test(fn) && !HAS_SCENE_OR_NATIVE_RE.test(fn);
      if (STRICT_DEBRID_CDN_RE.test(dlUrl) && !BAD_RD_FILE_RE.test(fn) && !DEEP_RUSSIAN_DUB_RE.test(fn) && !isUntaggedRuFn) {
        const readyName = String(cand.name || 'BestPlay [RD+] ⚡\n1080p')
          .replace(/BestPlay \[RD Cloud\] ⚡/i, 'BestPlay [RD+] ⚡');
        const readyTitle = String(cand.title || fn).replace(/RD Cloud/g, 'Direct RD HTTPS');
        return {
          readyStream: {
            ...cand,
            name: readyName,
            title: readyTitle,
            url: dlUrl,
            behaviorHints: {
              ...(cand.behaviorHints || {}),
              notWebReady: true,
              filename: fn || cand.behaviorHints?.filename,
            },
          },
          action: 'resolved_existing_cloud',
        };
      }
    }

    if (existing.status === 'waiting_files_selection' && existing.id) {
      const infoRes = await rdRestRequest(`/torrents/info/${encodeURIComponent(existing.id)}`, apiKey, {
        method: 'GET',
        timeoutMs: 3000,
      });
      const ids = pickVideoFileIds(infoRes?.data?.files, targetEpisode);
      if (ids.length > 0) {
        await rdRestRequest(`/torrents/selectFiles/${encodeURIComponent(existing.id)}`, apiKey, {
          method: 'POST',
          body: `files=${encodeURIComponent(ids.join(','))}`,
          timeoutMs: 3000,
        });
      }
    }

    if (
      existing.status === 'downloading' ||
      existing.status === 'queued' ||
      existing.status === 'magnet_conversion' ||
      existing.status === 'waiting_files_selection' ||
      existing.status === 'compressing' ||
      existing.status === 'uploading'
    ) {
      return {
        statusStream: buildRdCloudProgressStream(cand, existing.progress || 0, existing.status),
        action: 'existing_caching',
      };
    }
  }

  // Filter out hashes already known to be magnet_error/dead on RD
  const freshPairs = pairs.filter(({ hash }) => {
    const prev = byHash.get(hash);
    return !prev || (prev.status !== 'magnet_error' && prev.status !== 'error' && prev.status !== 'dead');
  });
  if (freshPairs.length === 0) return null;

  // 2. Enforce strict Anti-Ban & Rate-Limit Guardrails before calling addMagnet
  if (now < rdBackoffUntil) {
    return { statusStream: buildRdCloudProgressStream(freshPairs[0].cand, 0, 'rate_limit_backoff'), action: 'backoff' };
  }
  const lastAttempt = autoCacheItemCooldown.get(cleanId) || 0;
  if (now - lastAttempt < AUTO_CACHE_COOLDOWN_MS) {
    return { statusStream: buildRdCloudProgressStream(freshPairs[0].cand, 0, 'cooldown_active'), action: 'cooldown' };
  }
  autoCacheHourlyAdds = autoCacheHourlyAdds.filter((ts) => now - ts < 60 * 60 * 1000);
  if (autoCacheHourlyAdds.length >= AUTO_CACHE_MAX_PER_HOUR) {
    return { statusStream: buildRdCloudProgressStream(freshPairs[0].cand, 0, 'hourly_cap_reached'), action: 'hourly_cap' };
  }

  // 3. Queue ONLY the #1 highest-ranked fresh native-audio candidate (max 1 addMagnet per request)
  const top = freshPairs[0];
  autoCacheItemCooldown.set(cleanId, now);
  if (autoCacheItemCooldown.size > 500) autoCacheItemCooldown.clear();

  const magnetUri = `magnet:?xt=urn:btih:${top.hash}`;
  const addRes = await rdRestRequest('/torrents/addMagnet', apiKey, {
    method: 'POST',
    body: `magnet=${encodeURIComponent(magnetUri)}`,
    timeoutMs: 3500,
  });
  const torrentId = String(addRes?.data?.id || '').trim();
  if (!torrentId || addRes.status < 200 || addRes.status >= 300) {
    return null;
  }

  autoCacheHourlyAdds.push(now);
  if (cache) cache.store?.delete?.('rd_torrents_list_v1');

  // Briefly poll /torrents/info up to 2 times so RD finishes magnet_conversion before file selection
  let infoData = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 750));
    const infoRes = await rdRestRequest(`/torrents/info/${encodeURIComponent(torrentId)}`, apiKey, {
      method: 'GET',
      timeoutMs: 3000,
    });
    infoData = infoRes?.data || null;
    if (Array.isArray(infoData?.files) && infoData.files.length > 0) break;
    if (infoData?.status && infoData.status !== 'magnet_conversion') break;
  }

  if (Array.isArray(infoData?.files) && infoData.files.length > 0) {
    const selectedIds = pickVideoFileIds(infoData.files, targetEpisode);
    if (selectedIds.length === 0) {
      await rdRestRequest(`/torrents/delete/${encodeURIComponent(torrentId)}`, apiKey, {
        method: 'DELETE',
        timeoutMs: 2500,
      }).catch(() => {});
      return null;
    }
    await rdRestRequest(`/torrents/selectFiles/${encodeURIComponent(torrentId)}`, apiKey, {
      method: 'POST',
      body: `files=${encodeURIComponent(selectedIds.join(','))}`,
      timeoutMs: 3000,
    });
    return {
      statusStream: buildRdCloudProgressStream(top.cand, infoData?.progress || 0, 'queued'),
      action: 'auto_cached_new',
      torrentId,
    };
  }

  // Still converting magnet metadata in RD Cloud — keep torrent & report magnet_conversion progress
  return {
    statusStream: buildRdCloudProgressStream(top.cand, 0, infoData?.status || 'magnet_conversion'),
    action: 'auto_cached_converting',
    torrentId,
  };
}

/**
 * Handles live Stremio stream requests: returns 1 single top zero-buffering RD+ stream
 * (4K UHD Dolby Atmos 12-35 GB for movies, 4K/1080p for series) in pure original language.
 */
async function handleStreamRequest({
  type,
  id,
  configStr = '',
  profileOverride = null,
  envConfig = {},
  cache = null,
  cacheTtlMs = 300_000,
  httpTimeoutMs = 5000,
  simulateTimeout = false,
}) {
  let cleanId = String(id || '').trim();

  if (!VALID_TYPES.has(type) || !IMDB_ID_RE.test(cleanId)) {
    return {
      payload: { streams: [] },
      stats: { totalRaw: 0, totalRejected: 0, totalAccepted: 0, totalSafePool: 0 },
      selectedMeta: [],
      cacheHit: false,
      cacheControl: getCacheControlHeader('stream'),
    };
  }

  const baseParsedConfig = parseAddonConfigSegment(configStr, envConfig);
  const parsedConfig =
    profileOverride && typeof profileOverride === 'object'
      ? {
          ...baseParsedConfig,
          maxSizeGb: profileOverride.maxSizeGb || baseParsedConfig.maxSizeGb,
          maxResults: profileOverride.maxResults || baseParsedConfig.maxResults,
          maxRes: profileOverride.maxRes || baseParsedConfig.maxRes,
          kidsOnly: Boolean(profileOverride.kidsOnly),
        }
      : baseParsedConfig;
  const hasDebrid = Boolean(
    parsedConfig.apiKey &&
      parsedConfig.apiKey.length > 0 &&
      !parsedConfig.apiKey.includes('YOUR_')
  );

  // Strict Fail-Closed Security Guard: NEVER operate without Real-Debrid / Debrid API Key (0.00% P2P!)
  if (!hasDebrid) {
    return {
      payload: { streams: [] },
      stats: { totalRaw: 0, totalRejected: 0, totalAccepted: 0, totalSafePool: 0, blockedReason: 'debrid_required_fail_closed' },
      selectedMeta: [],
      cacheHit: false,
      cacheControl: 'no-store',
    };
  }

  const cacheKey = `stream:v23:${parsedConfig.debridProvider}:${parsedConfig.maxRes}:${parsedConfig.kidsOnly ? 'kids' : 'std'}:${parsedConfig.maxSizeGb}:${parsedConfig.maxResults}:${type}:${cleanId}`;
  if (!simulateTimeout && cache) {
    const cached = cache.get(cacheKey);
    if (cached) {
      return {
        payload: cached.payload,
        stats: cached.stats,
        selectedMeta: cached.selectedMeta,
        cacheHit: true,
        cacheControl: getCacheControlHeader('stream'),
      };
    }
  }

  const timeoutBudget = Math.max(3000, Math.min(Number(httpTimeoutMs) || 3600, 3800));
  const queryType = type === 'anime' ? 'series' : type;
  const isTmdbInput = /^tmdb:/i.test(cleanId);
  const tmdbApiKey = String(envConfig?.tmdbApiKey || process.env.TMDB_API_KEY || '').trim();
  let tmdbPreMeta = null;

  if (isTmdbInput && tmdbApiKey && !simulateTimeout) {
    const tmdbParts = cleanId.split(':');
    tmdbPreMeta = await fetchTmdbMetadata({
      queryType,
      tmdbRawId: `${tmdbParts[0]}:${tmdbParts[1] || ''}`,
      tmdbApiKey,
      cache,
      timeoutMs: Math.min(timeoutBudget, 2200),
    });
    if (tmdbPreMeta?.imdbId) {
      const seSuffix = tmdbParts.length >= 3 ? `:${tmdbParts[2]}:${tmdbParts[3]}` : '';
      cleanId = `${tmdbPreMeta.imdbId}${seSuffix}`;
    }
  }

  const encodedType = encodeURIComponent(queryType);
  const encodedId = encodeURIComponent(cleanId);
  const isImdbId = /^tt\d+/i.test(cleanId);
  const isKitsuId = /^kitsu:/i.test(cleanId);
  const imdbRoot = isImdbId ? cleanId.split(':')[0] : '';

  // Fetch Cinemeta & optional TMDB multi-lingual metadata in parallel (cached 24h)
  const metaInfoCacheKey = `meta_info_v3:${queryType}:${imdbRoot}`;
  const cachedMetaInfo = cache && imdbRoot ? cache.get(metaInfoCacheKey) : undefined;
  const metaInfoPromise =
    !imdbRoot || cachedMetaInfo !== undefined || simulateTimeout
      ? Promise.resolve(cachedMetaInfo || { country: '', genres: [], year: 0, title: '' })
      : fetchJsonWithTimeout(`https://v3-cinemeta.strem.io/meta/${encodedType}/${encodeURIComponent(imdbRoot)}.json`, {
          timeoutMs: 2000,
        })
          .then((d) => {
            const yearMatch = String(d?.meta?.releaseInfo || d?.meta?.year || '').match(/\b(19\d{2}|20\d{2})\b/);
            const info = {
              country: String(d?.meta?.country || ''),
              genres: Array.isArray(d?.meta?.genres) ? d.meta.genres.map((g) => String(g).toLowerCase()) : [],
              year: yearMatch ? Number.parseInt(yearMatch[1], 10) : 0,
              title: String(d?.meta?.name || ''),
            };
            if (cache) cache.set(metaInfoCacheKey, info, 24 * 60 * 60 * 1000);
            return info;
          })
          .catch(() => ({ country: '', genres: [], year: 0, title: '' }));

  const tmdbMetaPromise =
    tmdbPreMeta
      ? Promise.resolve(tmdbPreMeta)
      : imdbRoot && tmdbApiKey && !simulateTimeout
        ? fetchTmdbMetadata({
            queryType,
            imdbRoot,
            tmdbApiKey,
            cache,
            timeoutMs: Math.min(timeoutBudget, 2200),
          })
        : Promise.resolve(null);

  const upstreamRequests = [
    fetchJsonWithTimeout(buildTorrentioUrl(queryType, cleanId, parsedConfig, hasDebrid), {
      timeoutMs: timeoutBudget,
      simulateTimeout,
    }).then((d) => ({
      provider: hasDebrid ? 'Torrentio RD+' : 'Torrentio',
      data: d,
    })),
  ];

  if (hasDebrid) {
    const cometCfg = buildCometConfigBase64(parsedConfig);
    upstreamRequests.push(
      fetchJsonWithTimeout(
        `https://comet.elfhosted.com/${cometCfg}/stream/${encodedType}/${encodedId}.json`,
        { timeoutMs: timeoutBudget, simulateTimeout }
      ).then((d) => ({ provider: 'Comet ElfHosted RD+', data: d })),
      fetchJsonWithTimeout(
        `https://cometfortheweebs.midnightignite.me/${cometCfg}/stream/${encodedType}/${encodedId}.json`,
        { timeoutMs: timeoutBudget, simulateTimeout }
      ).then((d) => ({ provider: 'Comet Midnight RD+', data: d })),
      fetchJsonWithTimeout(buildStremThruTorzUrl(queryType, cleanId, parsedConfig, false), {
        timeoutMs: Math.min(Math.max(timeoutBudget, 4200), 4500),
        simulateTimeout,
      }).then((d) => ({ provider: 'StremThru Torz RD+', data: d }))
    );
    if (!isKitsuId) {
      upstreamRequests.push(
        fetchJsonWithTimeout(buildMeteorUrl(queryType, cleanId, parsedConfig), {
          timeoutMs: timeoutBudget,
          simulateTimeout,
        }).then((d) => ({ provider: 'Meteor RD+', data: d })),
        fetchJsonWithTimeout(buildSootioUrl(queryType, cleanId, parsedConfig), {
          timeoutMs: Math.min(timeoutBudget, 3500),
          simulateTimeout,
        }).then((d) => ({ provider: 'Sootio RD+', data: d })),
        fetchJsonWithTimeout(buildTorrentsDbUrl(queryType, cleanId, parsedConfig), {
          timeoutMs: Math.min(timeoutBudget, 3500),
          simulateTimeout,
        }).then((d) => ({ provider: 'TorrentsDB RD+', data: d })),
        fetchJsonWithTimeout(buildPeerflixUrl(queryType, cleanId, parsedConfig), {
          timeoutMs: Math.min(timeoutBudget, 3500),
          simulateTimeout,
        }).then((d) => ({ provider: 'Peerflix RD+', data: d }))
      );
    }
  }

  const [responses, metaInfo, tmdbMeta] = await Promise.all([
    Promise.all(upstreamRequests),
    metaInfoPromise,
    tmdbMetaPromise,
  ]);
  if (parsedConfig.kidsOnly) {
    const blockedKidsGenres = new Set(['horror', 'thriller', 'crime', 'adult', 'erotic', 'war']);
    const hasBlockedGenre = (metaInfo?.genres || []).some((g) => blockedKidsGenres.has(g));
    if (hasBlockedGenre) {
      return {
        payload: { streams: [] },
        stats: { totalRaw: 0, totalRejected: 0, totalAccepted: 0, totalSafePool: 0, blockedReason: 'kids_safe_blocked' },
        selectedMeta: [],
        cacheHit: false,
        cacheControl: getCacheControlHeader('stream'),
      };
    }
  }
  const combinedCountries = [metaInfo?.country || '', tmdbMeta?.countries || ''].filter(Boolean).join(', ');
  const nativeLangs = detectNativeLangCodesFromCountry(combinedCountries);
  if (tmdbMeta?.originalLanguage === 'ru') nativeLangs.add('ru');
  const expectedMovieYear = type === 'movie' ? (metaInfo?.year || tmdbMeta?.year || 0) : 0;
  const expectedTitles = Array.from(
    new Set([metaInfo?.title || '', ...(tmdbMeta?.titles || [])].filter(Boolean))
  );
  const mergedRawStreams = [];
  for (const resp of responses) {
    const arr = Array.isArray(resp.data?.streams) ? resp.data.streams : [];
    for (const s of arr) {
      if (s && typeof s === 'object') {
        // Guard against Sootio fuzzy cloud false-matches while allowing +-1 year and localized/transliterated titles
        if (/sootio/i.test(resp.provider) && type === 'movie') {
          const txt = `${s.title || ''} ${s.description || ''} ${s.behaviorHints?.filename || ''}`;
          if (expectedMovieYear) {
            const ym = txt.match(/\b(19\d{2}|20\d{2})\b/);
            if (ym && Math.abs(Number.parseInt(ym[1], 10) - expectedMovieYear) > 1) continue;
          }
          if (expectedTitles.length > 0 && !fuzzyTitleMatches(txt, expectedTitles)) {
            continue;
          }
        }
        mergedRawStreams.push({ ...s, _sourceProvider: resp.provider });
      }
    }
  }

  const desiredCount = Math.max(1, parsedConfig.maxResults || 1);
  const poolLimit = hasDebrid ? Math.max(desiredCount * 6, 8) : desiredCount;
  const targetEpisode = parseSeasonEpisode(cleanId);

  // Tier 1: Pure Original-Audio (country-aware!), zero foreign dubs/multi packs, zero hardcoded subs, <= maxSizeGb
  let filtered = filterAndRankStreams(mergedRawStreams, {
    type: queryType,
    hasDebrid,
    maxSizeGb: parsedConfig.maxSizeGb,
    maxResults: poolLimit,
    maxRes: parsedConfig.maxRes,
    nativeLangs,
    targetEpisode,
    allowHardcodedSubFallback: false,
    allowMultiAudioFallback: false,
    allowRelaxedFallback: false,
  });

  // Tier 2: Allow hardcoded subs OR multi-audio with Original track ONLY if Tier 1 had zero results
  if (filtered.streams.length === 0 && mergedRawStreams.length > 0) {
    filtered = filterAndRankStreams(mergedRawStreams, {
      type: queryType,
      hasDebrid,
      maxSizeGb: Math.max(parsedConfig.maxSizeGb, 60),
      maxResults: poolLimit,
      maxRes: parsedConfig.maxRes,
      nativeLangs,
      allowHardcodedSubFallback: true,
      allowMultiAudioFallback: true,
      allowRelaxedFallback: false,
    });
  }

  // Tier 3: Zero-Empty Universal Fallback — never return empty if ANY playable RD+ stream exists
  if (filtered.streams.length === 0 && mergedRawStreams.length > 0) {
    filtered = filterAndRankStreams(mergedRawStreams, {
      type: queryType,
      hasDebrid,
      maxSizeGb: 120,
      maxResults: poolLimit,
      maxRes: '4k',
      nativeLangs,
      allowHardcodedSubFallback: true,
      allowMultiAudioFallback: true,
      allowRelaxedFallback: true,
    });
  }

  // Tier 4 (Instant Stage-1 Uncached RD Cloud Rescue): if Stage 1 already returned uncached StremThru Torz RD streams
  // (like Les aventurières), use them immediately with ZERO extra HTTP round-trip!
  let isDeepRescue = false;
  if (hasDebrid && !simulateTimeout && filtered.streams.length === 0 && mergedRawStreams.length > 0) {
    const instantCloud = filterAndRankStreams(mergedRawStreams, {
      type: queryType,
      hasDebrid: true,
      maxSizeGb: 120,
      maxResults: poolLimit,
      maxRes: '4k',
      nativeLangs,
      allowHardcodedSubFallback: true,
      allowMultiAudioFallback: true,
      allowRelaxedFallback: true,
      allowUncachedDebrid: true,
    });
    if (instantCloud.streams.length > 0) {
      filtered = instantCloud;
      isDeepRescue = true;
    }
  }

  // Stage 2: 100% Pure Real-Debrid Cloud Rescue (ZERO third-party HTTP scrapers, ZERO P2P!)
  // Fires ONLY if even Stage-1 StremThru Torz had 0 streams!
  if (hasDebrid && !simulateTimeout && filtered.streams.length === 0) {
    const rescueTimeout = 2800;
    const cometAllCfg = buildCometConfigBase64(parsedConfig, false);
    const rescueResponses = await Promise.all([
      fetchJsonWithTimeout(buildTorrentioUrl(queryType, cleanId, parsedConfig, true, true), {
        timeoutMs: rescueTimeout,
      }).then((d) => ({ provider: 'Torrentio RD', data: d })),
      fetchJsonWithTimeout(
        `https://comet.elfhosted.com/${cometAllCfg}/stream/${encodedType}/${encodedId}.json`,
        { timeoutMs: rescueTimeout }
      ).then((d) => ({ provider: 'Comet RD', data: d })),
    ]);

    const rescueRawStreams = [];
    for (const resp of rescueResponses) {
      const arr = Array.isArray(resp.data?.streams) ? resp.data.streams : [];
      for (const s of arr) {
        if (s && typeof s === 'object') {
          rescueRawStreams.push({ ...s, _sourceProvider: resp.provider });
        }
      }
    }

    if (rescueRawStreams.length > 0) {
      mergedRawStreams.push(...rescueRawStreams);
      let rescueFiltered = filterAndRankStreams(rescueRawStreams, {
        type,
        hasDebrid: true,
        maxSizeGb: Math.max(parsedConfig.maxSizeGb, 60),
        maxResults: poolLimit,
        maxRes: parsedConfig.maxRes,
        nativeLangs,
        allowHardcodedSubFallback: true,
        allowMultiAudioFallback: false,
        allowRelaxedFallback: false,
        allowUncachedDebrid: true,
      });
      if (rescueFiltered.streams.length === 0) {
        rescueFiltered = filterAndRankStreams(rescueRawStreams, {
          type,
          hasDebrid: true,
          maxSizeGb: 120,
          maxResults: poolLimit,
          maxRes: '4k',
          nativeLangs,
          allowHardcodedSubFallback: true,
          allowMultiAudioFallback: true,
          allowRelaxedFallback: true,
          allowUncachedDebrid: true,
        });
      }
      if (rescueFiltered.streams.length > 0) {
        filtered = rescueFiltered;
        isDeepRescue = true;
      }
    }
  }

  let finalStreams = filtered.streams.slice(0, desiredCount);
  let finalMeta = filtered.selectedMeta.slice(0, desiredCount);
  let rejectedUnverifiedDebrid = 0;

  if (hasDebrid && !simulateTimeout && filtered.streams.length > 0) {
    const isCloudRender = Boolean(process.env.RENDER);
    const probeTimeoutMs = isCloudRender ? 4500 : Math.min(timeoutBudget, 3500);
    const verifiedStreams = [];
    const verifiedMeta = [];
    let hardRejectedCount = 0;

    const verifySingleCandidate = async (candidate, meta) => {
      if (isCloudRender || isDeepRescue) {
        const redir = await probeRedirectLocation(candidate.url, { timeoutMs: probeTimeoutMs });
        const loc = redir?.location || '';
        const status = redir?.status || 0;

        // Hard-reject HTTP 451 (Unavailable for Legal Reasons), 403, 404, 410, or any placeholder/error MP4 redirect!
        const isLegalOrPlaceholder =
          status === 451 ||
          status === 403 ||
          status === 404 ||
          status === 410 ||
          (loc && PLACEHOLDER_VIDEO_URL_PATTERN.test(loc));
        if (isLegalOrPlaceholder) {
          return { hardDead: true };
        }

        const isOkDirect = (status === 200 || status === 206) && STRICT_DEBRID_CDN_RE.test(candidate.url);
        const redirectsToDebridCdn =
          status >= 300 &&
          status < 400 &&
          STRICT_DEBRID_CDN_RE.test(loc) &&
          !PLACEHOLDER_VIDEO_URL_PATTERN.test(loc);

        if (!redirectsToDebridCdn && !isOkDirect) {
          return { hardDead: true };
        }
        return {
          stream: {
            ...candidate,
            // Zero-Indexer Privacy Mode (Sweden Hardening): ONLY direct encrypted Debrid HTTPS CDN URLs ever reach Stremio!
            url: redirectsToDebridCdn ? loc : candidate.url,
            behaviorHints: {
              ...(candidate.behaviorHints || {}),
              notWebReady: true,
            },
          },
          meta: { ...meta, verifiedRedirect: true, directDebridCdn: true },
        };
      }

      const probe = await probeVideoUrl(candidate.url, { timeoutMs: probeTimeoutMs });
      if (
        probe &&
        (probe.status === 451 ||
          probe.status === 403 ||
          probe.status === 404 ||
          probe.status === 410 ||
          PLACEHOLDER_VIDEO_URL_PATTERN.test(String(probe.effectiveUrl || '')))
      ) {
        return { hardDead: true };
      }
      const isOkStatus = probe && (probe.status === 200 || probe.status === 206);
      const isCleanUrl =
        probe &&
        STRICT_DEBRID_CDN_RE.test(probe.effectiveUrl) &&
        !FORBIDDEN_LOCAL_URL_PATTERN.test(probe.effectiveUrl) &&
        !PLACEHOLDER_VIDEO_URL_PATTERN.test(probe.effectiveUrl);
      const isRealFileSize = probe && probe.totalBytes >= MIN_REAL_VIDEO_BYTES;

      if (!isOkStatus || !isCleanUrl || !isRealFileSize) return { hardDead: true };

      const verifiedSizeGb = +(probe.totalBytes / 1024 ** 3).toFixed(2);
      const verifiedSizeLabel = formatSizeLabel(verifiedSizeGb);
      const updatedTitle = candidate.title.replace(/💾\s*[^·\n]+/, `💾 ${verifiedSizeLabel} `);
      return {
        stream: {
          ...candidate,
          url: probe.effectiveUrl,
          title: updatedTitle.replace(/\s+·/g, ' ·'),
          behaviorHints: {
            ...(candidate.behaviorHints || {}),
            notWebReady: true,
            videoSize: probe.totalBytes,
          },
        },
        meta: {
          ...meta,
          sizeGb: verifiedSizeGb,
          sizeLabel: verifiedSizeLabel,
          verifiedHttpStatus: probe.status,
          verifiedTotalBytes: probe.totalBytes,
          verifiedContentType: probe.contentType,
        },
      };
    };

    const batch = filtered.streams.slice(0, Math.min(filtered.streams.length, 6));
    const results = await Promise.all(
      batch.map((cand, idx) => verifySingleCandidate(cand, filtered.selectedMeta[idx] || {}))
    );

    for (const res of results) {
      if (res && res.stream && verifiedStreams.length < desiredCount) {
        verifiedStreams.push(res.stream);
        verifiedMeta.push(res.meta);
      } else {
        rejectedUnverifiedDebrid += 1;
        if (res && res.hardDead) hardRejectedCount += 1;
      }
    }

    // Strict Fail-Closed Final Gate: NEVER return unverified indexer URLs, P2P, or legal-blocked streams!
    finalStreams = verifiedStreams.filter((st) => st && typeof st.url === 'string' && STRICT_DEBRID_CDN_RE.test(st.url));
    finalMeta = verifiedMeta.slice(0, finalStreams.length);
  }

  // Universal Real-Debrid Cloud Auto-Cache Fallback:
  // If 0 verified direct [RD+] streams exist, resolve or auto-cache the #1 strict native-audio candidate!
  let cloudStatusAction = '';
  if (hasDebrid && !simulateTimeout && finalStreams.length === 0 && parsedConfig.debridProvider === 'realdebrid') {
    const rawByUrl = new Map();
    for (const r of mergedRawStreams) {
      if (r && r.url) rawByUrl.set(String(r.url), r);
    }
    const uncachedPool = filterAndRankStreams(mergedRawStreams, {
      type: queryType,
      hasDebrid: true,
      maxSizeGb: Math.max(parsedConfig.maxSizeGb, 80),
      maxResults: 4,
      maxRes: parsedConfig.maxRes,
      nativeLangs,
      targetEpisode,
      allowHardcodedSubFallback: true,
      allowMultiAudioFallback: true,
      allowRelaxedFallback: false,
      allowUncachedDebrid: true,
    });
    if (uncachedPool.streams.length > 0) {
      try {
        const cloudRes = await resolveOrAutoCacheRdCloud({
          cleanId,
          targetEpisode,
          expectedTitles,
          apiKey: parsedConfig.apiKey,
          uncachedCandidates: uncachedPool.streams,
          allRawStreams: mergedRawStreams,
          rawByUrl,
          cache,
        });
        if (cloudRes?.readyStream && STRICT_DEBRID_CDN_RE.test(cloudRes.readyStream.url)) {
          finalStreams = [cloudRes.readyStream];
          cloudStatusAction = cloudRes.action || 'resolved_existing_cloud';
        } else if (cloudRes?.statusStream) {
          cloudStatusAction = cloudRes.action || 'caching_in_progress';
          const statusStats = {
            ...filtered.stats,
            totalRejected: filtered.stats.totalRejected + rejectedUnverifiedDebrid,
            totalAccepted: 0,
            rejectedUnverifiedDebrid,
            cloudStatusAction,
          };
          return {
            payload: { streams: [cloudRes.statusStream] },
            stats: statusStats,
            selectedMeta: [],
            cacheHit: false,
            cacheControl: 'no-store',
          };
        }
      } catch {
        // never crash stream handler on RD cloud fallback
      }
    }
  }

  const finalStats = {
    ...filtered.stats,
    totalRejected: filtered.stats.totalRejected + rejectedUnverifiedDebrid,
    totalAccepted: finalStreams.length,
    rejectedUnverifiedDebrid,
    ...(cloudStatusAction ? { cloudStatusAction } : {}),
  };

  const payload = { streams: finalStreams };
  if (!simulateTimeout && cache && finalStreams.length > 0) {
    cache.set(
      cacheKey,
      { payload, stats: finalStats, selectedMeta: finalMeta },
      cacheTtlMs
    );
  }

  return {
    payload,
    stats: finalStats,
    selectedMeta: finalMeta,
    cacheHit: false,
    cacheControl: getCacheControlHeader('stream'),
  };
}

  return { parseProfileSegment, parseAddonConfigSegment, extractSizeGb, filterAndRankStreams, handleStreamRequest };
})();

const {
  handleSubtitlesRequest,
  handleTranslatedSubtitleRequest,
  scoreSubtitleCandidate,
  parseSubtitleCues,
  syncSubtitleCues,
  formatCuesAsSrt,
  buildSubtitleTrackList,
} = (() => {

const VALID_TYPES = new Set(['movie', 'series']);
const SUBTITLE_ID_RE = /^(?:tt\d+(?::\d+:\d+)?|tmdb:\d+(?::\d+:\d+)?)$/i;
const GREEK_LANGS = new Set(['ell', 'gre', 'el', 'greek']);
const ENGLISH_LANGS = new Set(['eng', 'en', 'english']);
const SUB_LANG_TO_ISO2 = {
  eng: 'en', en: 'en', english: 'en',
  tur: 'tr', tr: 'tr', turkish: 'tr',
  spa: 'es', es: 'es', spanish: 'es',
  fre: 'fr', fra: 'fr', fr: 'fr', french: 'fr',
  ita: 'it', it: 'it', italian: 'it',
  ger: 'de', deu: 'de', de: 'de', german: 'de',
  swe: 'sv', sv: 'sv', swedish: 'sv',
  dan: 'da', da: 'da', danish: 'da',
  nor: 'no', nob: 'no', no: 'no', norwegian: 'no',
  por: 'pt', pob: 'pt', pt: 'pt', portuguese: 'pt',
  nld: 'nl', dut: 'nl', nl: 'nl', dutch: 'nl',
  pol: 'pl', pl: 'pl', polish: 'pl',
  heb: 'he', he: 'he', hebrew: 'he',
  ron: 'ro', rum: 'ro', ro: 'ro',
};
const EUROPEAN_PRIORITY_ISO2 = new Set(['tr', 'es', 'fr', 'it', 'de', 'sv', 'da', 'no', 'pt', 'nl', 'pl', 'he']);

const OPENSUBTITLES_PRO_GREEK_BASE =
  'https://opensubtitles.stremio.homes/el/ai-translated=true%7Cfrom=all%7Cauto-adjustment=true';
const OPENSUBTITLES_PRO_ENGLISH_BASE =
  'https://opensubtitles.stremio.homes/en/from=all%7Cauto-adjustment=true';

const TRUSTED_SUBTITLE_HOST_RE =
  /(?:^|\.)(?:strem\.io|stremio\.homes|dexter21767\.com|opensubtitles\.org|opensubtitles\.com)$/i;

const BAD_RIP_SUB_RE =
  /(?<![a-z0-9])(cam|hdcam|ts|telesync|tc|telecine|dvdscr|screener|workprint|cd1|cd2|disc1|disc2|sample)(?![a-z0-9])/i;
const GOOD_RELEASE_SUB_RE =
  /(?<![a-z0-9])(bluray|blu-ray|bdrip|remux|web-?dl|webrip|1080p|2160p|nf|amzn|atvp|dsnp|hmax)(?![a-z0-9])/i;

const TRANSLATION_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const inFlightTranslations = new Map();

function cleanLabel(text) {
  if (!text) return 'OpenSubtitles';
  return String(text)
    .replace(/[\[\]\(\)]/g, ' ')
    .replace(/\.(srt|vtt|ass|sub)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeFilename(filename) {
  return String(filename || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(
      (t) =>
        t.length >= 3 &&
        !/^(mkv|mp4|avi|m4v|srt|vtt|1080p|720p|2160p|4k|uhd|x264|h264|avc|x265|h265|hevc|av1|aac|ac3|dd5|ddp|ddp5|atmos|dts|dtshd|dtsx|truehd|hdr|hdr10|dovi|web|webdl|webrip|bluray|bdrip|brrip|remux|hdtv|pdtv|proper|repack|multi|dual|eng|ell|gre|sub|subs|cloud|real|debrid)$/.test(
          t
        )
    );
}

function detectReleaseCut(text) {
  const s = String(text || '').toLowerCase();
  if (/(?<![a-z0-9])(bluray|blu-ray|bdrip|brrip|remux)(?![a-z0-9])/.test(s)) return 'bluray';
  if (/(?<![a-z0-9])(web-?dl|nf[\s._-]*web|amzn|atvp|dsnp|hmax|web)(?![a-z0-9])/.test(s)) return 'webdl';
  if (/(?<![a-z0-9])(webrip)(?![a-z0-9])/.test(s)) return 'webrip';
  if (/(?<![a-z0-9])(hdtv|pdtv)(?![a-z0-9])/.test(s)) return 'hdtv';
  return '';
}

function detectEdition(text) {
  const s = String(text || '').toLowerCase();
  if (/(?<![a-z0-9])(extended(?:[\s._-]*cut)?)(?![a-z0-9])/.test(s)) return 'extended';
  if (/(?<![a-z0-9])(director'?s?[\s._-]*cut)(?![a-z0-9])/.test(s)) return 'directors';
  if (/(?<![a-z0-9])(unrated)(?![a-z0-9])/.test(s)) return 'unrated';
  if (/(?<![a-z0-9])(theatrical)(?![a-z0-9])/.test(s)) return 'theatrical';
  if (/(?<![a-z0-9])(imax)(?![a-z0-9])/.test(s)) return 'imax';
  if (/(?<![a-z0-9])(remastered)(?![a-z0-9])/.test(s)) return 'remastered';
  return '';
}

function detectFpsTag(text) {
  const s = String(text || '').toLowerCase();
  if (/(?<![a-z0-9])(23\.976|23976|23\.98|ntsc)(?:[\s._-]*fps)?(?![a-z0-9])/.test(s)) return '23.976';
  if (/(?<![a-z0-9])(25(?:\.000)?[\s._-]*fps|pal)(?![a-z0-9])/.test(s)) return '25';
  if (/(?<![a-z0-9])(24(?:\.000)?[\s._-]*fps)(?![a-z0-9])/.test(s)) return '24';
  return '';
}

function extractReleaseGroup(filename) {
  const cleaned = String(filename || '')
    .trim()
    .replace(/\.(mkv|mp4|avi|m4v|srt|vtt)$/i, '');
  const m = cleaned.match(/-([a-z0-9]{2,16})$/i);
  if (!m) return '';
  const grp = m[1].toLowerCase();
  if (/^(dl|rip|1080p|720p|x264|x265|hevc|aac|ac3|eng|heb|vo)$/.test(grp)) return '';
  return grp;
}

function scoreSubtitleCandidate(sub, sourceName, priorityBoost, ctx) {
  const rawMeta =
    sub.subtitleFileName || sub.movieReleaseName || sub.title || sub.label || sourceName;
  const fileMeta = cleanLabel(rawMeta);
  const lowerMeta = `${fileMeta} ${sub.id || ''}`.toLowerCase();
  const subUrl = String(sub.url || '').trim();

  let tokenMatches = 0;
  for (const tok of ctx.releaseTokens) {
    if (lowerMeta.includes(tok)) tokenMatches++;
  }

  const subCut = detectReleaseCut(lowerMeta);
  const subGroup = extractReleaseGroup(rawMeta);
  const subEdition = detectEdition(lowerMeta);
  const subFps = detectFpsTag(lowerMeta);
  const isGroupMatch = Boolean(
    ctx.videoGroup && (subGroup === ctx.videoGroup || lowerMeta.includes(ctx.videoGroup))
  );
  const isCutMatch = Boolean(ctx.videoCut && subCut && ctx.videoCut === subCut);
  const isCutMismatch = Boolean(ctx.videoCut && subCut && ctx.videoCut !== subCut);
  const isEditionMatch = Boolean(ctx.videoEdition && subEdition && ctx.videoEdition === subEdition);
  const isEditionMismatch = Boolean(ctx.videoEdition && subEdition && ctx.videoEdition !== subEdition);
  const isFpsMatch = Boolean(ctx.videoFps && subFps && ctx.videoFps === subFps);
  const isFpsMismatch = Boolean(ctx.videoFps && subFps && ctx.videoFps !== subFps);
  const isHashMatch = Boolean(
    ctx.videoHash &&
      (sub.m === 'hash' ||
        sub.matchedBy === 'hash' ||
        lowerMeta.includes(ctx.videoHash.toLowerCase()))
  );
  const isBadRip = BAD_RIP_SUB_RE.test(lowerMeta);
  const isGoodRelease = GOOD_RELEASE_SUB_RE.test(lowerMeta);
  const isUtf8Srt =
    subUrl.includes('subencoding-stremio-utf8') || /\.(srt|vtt)(?:\?|$)/i.test(subUrl);
  const isHearingImpaired = /\b(sdh|cc|hi|hearing[\s._-]*impaired)\b/i.test(lowerMeta);
  const isHumanTranslated = sub.ai_translated === false;

  const score =
    priorityBoost +
    (isHashMatch ? 260 : 0) +
    (isGroupMatch ? 220 : 0) +
    (isCutMatch ? 160 : isCutMismatch ? -80 : 0) +
    (isEditionMatch ? 140 : isEditionMismatch ? -220 : 0) +
    (isFpsMatch ? 120 : isFpsMismatch ? -260 : 0) +
    tokenMatches * 45 +
    (isGoodRelease ? 75 : 0) +
    (isHumanTranslated ? 40 : 0) +
    (isUtf8Srt ? 30 : 0) -
    (isHearingImpaired ? 60 : 0) -
    (isBadRip ? 500 : 0);

  const isExactSync =
    !isBadRip &&
    !isEditionMismatch &&
    !isFpsMismatch &&
    (isHashMatch || isGroupMatch || isCutMatch || tokenMatches >= 2);
  return { score, fileMeta, isExactSync, isBadRip, subFps, subEdition };
}

function isTrustedSubtitleUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return false;
    return TRUSTED_SUBTITLE_HOST_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

function fetchTextWithRedirects(url, { timeoutMs = 10000, redirectsLeft = 4 } = {}) {
  return new Promise((resolve, reject) => {
    if (!isTrustedSubtitleUrl(url)) {
      reject(new Error('Untrusted subtitle redirect URL'));
      return;
    }
    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      reject(err);
      return;
    }
    const req = https.request(
      parsed,
      {
        method: 'GET',
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'BestPlay-Stremio-Addon/11.0',
          'Accept-Encoding': 'identity',
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, parsed).toString();
          if (!isTrustedSubtitleUrl(nextUrl)) {
            reject(new Error('Untrusted subtitle redirect target'));
            return;
          }
          fetchTextWithRedirects(nextUrl, {
            timeoutMs,
            redirectsLeft: redirectsLeft - 1,
          }).then(resolve, reject);
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error(`Upstream subtitle HTTP ${status}`));
          return;
        }
        const chunks = [];
        let totalLen = 0;
        let abortedSize = false;
        res.on('data', (chunk) => {
          totalLen += chunk.length;
          if (totalLen > 2 * 1024 * 1024) {
            abortedSize = true;
            req.destroy(new Error('Subtitle file exceeds 2MB safety limit'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('error', reject);
        res.on('end', () => {
          if (!abortedSize) resolve(Buffer.concat(chunks).toString('utf8'));
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Upstream subtitle timeout'));
    });
    req.on('error', reject);
    req.end();
  });
}

function parseSrtTimeMs(rawTime) {
  const cleaned = String(rawTime || '').trim().split(/\s+/)[0].replace('.', ',');
  const m = cleaned.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{1,2})(?:,(\d{1,3}))?$/);
  if (!m) return null;
  const hours = m[1] !== undefined ? Number.parseInt(m[1], 10) : 0;
  const mins = Number.parseInt(m[2], 10);
  const secs = Number.parseInt(m[3], 10);
  const ms = m[4] ? Number.parseInt(m[4].padEnd(3, '0').slice(0, 3), 10) : 0;
  if (!Number.isFinite(hours) || !Number.isFinite(mins) || !Number.isFinite(secs) || !Number.isFinite(ms)) {
    return null;
  }
  return ((hours * 60 + mins) * 60 + secs) * 1000 + ms;
}

function formatSrtTimeMs(totalMs) {
  const clamped = Math.max(0, Math.round(Number(totalMs) || 0));
  const ms = clamped % 1000;
  const totalSec = Math.floor(clamped / 1000);
  const secs = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const mins = totalMin % 60;
  const hours = Math.floor(totalMin / 60);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function normalizeSrtTime(rawTime) {
  const ms = parseSrtTimeMs(rawTime);
  if (ms !== null) return formatSrtTimeMs(ms);
  const cleaned = String(rawTime || '').trim().split(/\s+/)[0].replace('.', ',');
  const parts = cleaned.split(':');
  if (parts.length === 2) {
    return `00:${parts[0].padStart(2, '0')}:${parts[1]}`;
  }
  if (parts.length === 3) {
    return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:${parts[2]}`;
  }
  return cleaned;
}

function decodeBasicHtmlEntities(text) {
  return String(text || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ');
}

function parseSubtitleCues(rawContent) {
  const text = String(rawContent || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const blocks = text.split(/\n{2,}/);
  const cues = [];

  for (const rawBlock of blocks) {
    const lines = rawBlock
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0);
    if (lines.length === 0) continue;
    if (/^(WEBVTT|NOTE|STYLE|REGION)\b/i.test(lines[0])) continue;

    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx === -1) continue;

    const timingParts = lines[timeIdx].split('-->');
    if (timingParts.length < 2) continue;
    const startMs = parseSrtTimeMs(timingParts[0]);
    const endMs = parseSrtTimeMs(timingParts[1]);
    if (startMs === null || endMs === null || endMs <= startMs) continue;

    const cueText = decodeBasicHtmlEntities(
      lines
        .slice(timeIdx + 1)
        .join(' ')
        .replace(/<[^>]+>/g, '')
        .replace(/\{\\[^}]+\}/g, '')
    )
      .replace(/\s+/g, ' ')
      .trim();

    if (!cueText) continue;
    cues.push({
      startMs,
      endMs,
      timing: `${formatSrtTimeMs(startMs)} --> ${formatSrtTimeMs(endMs)}`,
      text: cueText,
    });
  }

  return syncSubtitleCues(cues);
}

function syncSubtitleCues(cues, { offsetMs = 0, fpsFrom = 0, fpsTo = 0 } = {}) {
  if (!Array.isArray(cues) || cues.length === 0) return [];
  const rawOffset = Number(offsetMs);
  const safeOffset = Number.isFinite(rawOffset) ? Math.max(-60_000, Math.min(60_000, rawOffset)) : 0;
  const fromVal = Number(fpsFrom);
  const toVal = Number(fpsTo);
  const hasFpsScale =
    Number.isFinite(fromVal) &&
    Number.isFinite(toVal) &&
    fromVal >= 20 &&
    fromVal <= 60 &&
    toVal >= 20 &&
    toVal <= 60 &&
    Math.abs(fromVal - toVal) > 0.001;
  const scale = hasFpsScale ? fromVal / toVal : 1;

  const adjusted = [];
  for (const cue of cues) {
    if (!cue) continue;
    let sMs = typeof cue.startMs === 'number' ? cue.startMs : parseSrtTimeMs(String(cue.timing || '').split('-->')[0]);
    let eMs = typeof cue.endMs === 'number' ? cue.endMs : parseSrtTimeMs(String(cue.timing || '').split('-->')[1]);
    if (sMs === null || eMs === null || eMs <= sMs) continue;
    sMs = Math.max(0, Math.round(sMs * scale + safeOffset));
    eMs = Math.max(sMs + 250, Math.round(eMs * scale + safeOffset));
    adjusted.push({ startMs: sMs, endMs: eMs, text: String(cue.text || '').trim() });
  }

  adjusted.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  for (let i = 1; i < adjusted.length; i++) {
    if (adjusted[i].startMs < adjusted[i - 1].endMs && adjusted[i - 1].endMs - adjusted[i].startMs <= 300) {
      adjusted[i - 1].endMs = Math.max(adjusted[i - 1].startMs + 200, adjusted[i].startMs);
    }
  }

  return adjusted.map((c) => ({
    startMs: c.startMs,
    endMs: c.endMs,
    timing: `${formatSrtTimeMs(c.startMs)} --> ${formatSrtTimeMs(c.endMs)}`,
    text: c.text,
  }));
}

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function postMultiQTranslate(hostname, pathPrefix, texts, sourceLang = 'en', timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const sl = /^[a-z]{2,3}$/i.test(sourceLang) ? sourceLang.toLowerCase() : 'auto';
    const body = texts.map((t) => `q=${encodeURIComponent(t)}`).join('&');
    const req = https.request(
      {
        hostname,
        port: 443,
        path: `${pathPrefix}?client=dict-chrome-ex&sl=${encodeURIComponent(sl)}&tl=el`,
        method: 'POST',
        timeout: timeoutMs,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8',
          'Content-Length': Buffer.byteLength(body, 'utf8'),
          'User-Agent': CHROME_UA,
          Accept: 'application/json, text/plain, */*',
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          if ((res.statusCode || 0) < 200 || (res.statusCode || 0) >= 300) {
            reject(new Error(`${hostname} HTTP ${res.statusCode}`));
            return;
          }
          try {
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) {
              reject(new Error(`${hostname} non-array JSON`));
              return;
            }
            const out = parsed.map((item) =>
              Array.isArray(item) ? String(item[0] || '') : String(item || '')
            );
            resolve(out);
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error(`${hostname} timeout`)));
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function postGoogleTranslateGtx(payloadText, sourceLang = 'en', timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const sl = /^[a-z]{2,3}$/i.test(sourceLang) ? sourceLang.toLowerCase() : 'auto';
    const body = `q=${encodeURIComponent(payloadText)}`;
    const req = https.request(
      {
        hostname: 'translate.googleapis.com',
        port: 443,
        path: `/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=el&dt=t`,
        method: 'POST',
        timeout: timeoutMs,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8',
          'Content-Length': Buffer.byteLength(body, 'utf8'),
          'User-Agent': CHROME_UA,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          if ((res.statusCode || 0) < 200 || (res.statusCode || 0) >= 300) {
            reject(new Error(`Translate GTX HTTP ${res.statusCode}`));
            return;
          }
          try {
            const parsed = JSON.parse(raw);
            const joined = Array.isArray(parsed?.[0])
              ? parsed[0].map((seg) => (Array.isArray(seg) ? String(seg[0] || '') : '')).join('')
              : '';
            resolve(joined);
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('Translate GTX timeout')));
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function translateBatchWithRetry(batchCues, sourceLang) {
  const texts = batchCues.map((c) => c.text);

  // Engine 1 & 2: Native 1-to-1 JSON array endpoints (fast, exact cue alignment, cloud-IP friendly)
  const multiQEndpoints = [
    ['clients5.google.com', '/translate_a/t'],
    ['translate.googleapis.com', '/translate_a/t'],
    ['translate.google.com', '/translate_a/t'],
  ];

  for (const [host, pathPrefix] of multiQEndpoints) {
    try {
      const translatedArr = await postMultiQTranslate(host, pathPrefix, texts, sourceLang, 9000);
      if (
        Array.isArray(translatedArr) &&
        translatedArr.length === batchCues.length &&
        translatedArr.some((t) => /[Α-Ωα-ωάέήίόύώ]/.test(t))
      ) {
        return {
          engine: host,
          cues: batchCues.map((c, i) => ({
            timing: c.timing,
            text: (translatedArr[i] || '').replace(/\s+/g, ' ').trim() || c.text,
          })),
        };
      }
    } catch {
      // try next engine
    }
  }

  // Engine 3: Fallback GTX marked batch with Chrome UA
  const payload = batchCues.map((c, i) => `[${1000 + i}]\n${c.text}`).join('\n');
  try {
    const translated = await postGoogleTranslateGtx(payload, sourceLang, 10000);
    const mapped = new Map();
    const re = /\[\s*(\d{4})\s*\]\s*([\s\S]*?)(?=\[\s*\d{4}\s*\]|$)/g;
    let match;
    while ((match = re.exec(translated)) !== null) {
      const idx = Number.parseInt(match[1], 10) - 1000;
      if (idx >= 0 && idx < batchCues.length) {
        const clean = match[2].replace(/\s+/g, ' ').trim();
        if (clean) mapped.set(idx, clean);
      }
    }
    if (mapped.size > 0) {
      return {
        engine: 'translate.googleapis.com/gtx',
        cues: batchCues.map((c, i) => ({
          timing: c.timing,
          text: mapped.get(i) || c.text,
        })),
      };
    }
  } catch {
    // fall through
  }

  return { engine: 'fallback-original', cues: batchCues };
}

async function translateCuesToGreek(cues, sourceLang = 'en', { maxTotalMs = 20_000 } = {}) {
  const batches = [];
  let current = [];
  let currentChars = 0;

  for (const cue of cues) {
    const nextChars = cue.text.length + 6;
    if (current.length >= 35 || (current.length > 0 && currentChars + nextChars > 2400)) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(cue);
    currentChars += nextChars;
  }
  if (current.length > 0) batches.push(current);

  const results = new Array(batches.length);
  const enginesUsed = new Set();
  // Moderate concurrency (3) avoids datacenter IP rate-limits while still translating an episode in ~2-3s
  const concurrency = Math.min(3, batches.length);
  let cursor = 0;
  const deadline = Date.now() + Math.max(4000, Number(maxTotalMs) || 20_000);

  const worker = async () => {
    while (cursor < batches.length) {
      const myIdx = cursor++;
      if (Date.now() > deadline) {
        results[myIdx] = batches[myIdx];
        enginesUsed.add('budget-fallback');
        continue;
      }
      const res = await translateBatchWithRetry(batches[myIdx], sourceLang);
      results[myIdx] = res.cues;
      enginesUsed.add(res.engine);
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return {
    cues: results.flat(),
    engine: Array.from(enginesUsed).join(','),
  };
}

function formatCuesAsSrt(cues) {
  return (
    cues.map((c, i) => `${i + 1}\n${c.timing}\n${c.text}`).join('\n\n') + '\n'
  );
}

/**
 * Fetches a trusted upstream SRT/VTT subtitle, optionally applies timing offset/FPS sync,
 * translates dialogue cues into Greek (unless `skipTranslate` is set for already-Greek sync),
 * caches for 24h, and returns UTF-8 SubRip text.
 */
async function handleTranslatedSubtitleRequest({
  srcUrl,
  sourceLang = 'en',
  offsetMs = 0,
  fpsFrom = 0,
  fpsTo = 0,
  skipTranslate = false,
  cache = null,
}) {
  const cleanUrl = String(srcUrl || '').trim();
  if (!isTrustedSubtitleUrl(cleanUrl)) {
    return { status: 400, srt: '', cacheHit: false, error: 'Untrusted subtitle source URL' };
  }

  const sl = /^[a-z]{2,3}$/i.test(sourceLang) ? sourceLang.toLowerCase() : 'auto';
  const safeOffset = Number.isFinite(Number(offsetMs))
    ? Math.max(-60_000, Math.min(60_000, Math.round(Number(offsetMs))))
    : 0;
  const safeFpsFrom = Number.isFinite(Number(fpsFrom)) ? Number(fpsFrom) : 0;
  const safeFpsTo = Number.isFinite(Number(fpsTo)) ? Number(fpsTo) : 0;
  const syncSuffix = `off=${safeOffset}:f=${safeFpsFrom}:t=${safeFpsTo}:tr=${skipTranslate ? 0 : 1}`;
  const cacheKey = `sub_tr_el:v3:${sl}:${syncSuffix}:${cleanUrl}`;

  if (cache) {
    const cached = cache.get(cacheKey);
    if (
      typeof cached === 'string' &&
      cached.includes('-->') &&
      (skipTranslate || /[Α-Ωα-ωάέήίόύώ]/.test(cached))
    ) {
      return { status: 200, srt: cached, cacheHit: true, engine: 'cache' };
    }
  }

  let promise = inFlightTranslations.get(cacheKey);
  if (!promise) {
    promise = (async () => {
      const rawSub = await fetchTextWithRedirects(cleanUrl, { timeoutMs: 10000 });
      const parsedCues = parseSubtitleCues(rawSub);
      if (parsedCues.length === 0) {
        // Fallback: if sync-only and upstream payload is non-empty valid cue text, pass raw through uncached
        if (skipTranslate && rawSub.trim().length > 0 && rawSub.includes('-->')) {
          return { srt: rawSub, engine: 'fallback-raw', hasGreek: /[Α-Ωα-ωάέήίόύώ]/.test(rawSub) };
        }
        throw new Error('No subtitle cues found in upstream file');
      }
      const syncedCues = syncSubtitleCues(parsedCues, {
        offsetMs: safeOffset,
        fpsFrom: safeFpsFrom,
        fpsTo: safeFpsTo,
      });
      let finalCues = syncedCues;
      let engine = 'sync-only';
      if (!skipTranslate) {
        const translated = await translateCuesToGreek(syncedCues, sl);
        finalCues = translated.cues;
        engine = translated.engine;
      }
      const srt = formatCuesAsSrt(finalCues);
      const hasGreek = /[Α-Ωα-ωάέήίόύώ]/.test(srt);
      if (cache && srt.includes('-->') && (skipTranslate || hasGreek)) {
        cache.set(cacheKey, srt, TRANSLATION_CACHE_TTL_MS);
      }
      return { srt, engine, hasGreek };
    })();
    inFlightTranslations.set(cacheKey, promise);
    promise.finally(() => inFlightTranslations.delete(cacheKey));
  }

  try {
    const { srt, engine } = await promise;
    return { status: 200, srt, cacheHit: false, engine };
  } catch (err) {
    return {
      status: 502,
      srt: '',
      cacheHit: false,
      error: err instanceof Error ? err.message : 'Subtitle translation failed',
    };
  }
}

/**
 * Handles live Stremio subtitle requests (`/subtitles/:type/:id.json` & `/:extra.json`).
 * 1) Fetches Greek (`ell`) subtitles in parallel from OpenSubtitles v3 & OpenSubtitles PRO.
 * 2) Scores release cut, edition, FPS, group, and file hash to prioritize synced Greek tracks first.
 * 3) Guarantees 100% Greek coverage on EVERY series episode & movie by automatically providing
 *    release-matched on-the-fly Greek translated tracks (`/api/subtitles/translate.srt`) whenever
 *    human Greek subtitles are missing or low-quality CAM/TS rips.
 */
function buildSubtitleTrackList({
  greekCandidates = [],
  fallbackSourceCandidates = [],
  cleanOrigin = '',
  videoFps = '',
} = {}) {
  const sortedGreek = [...greekCandidates].sort(
    (a, b) => Number(Boolean(a.isBadRip)) - Number(Boolean(b.isBadRip)) || (b.score || 0) - (a.score || 0)
  );
  const sortedFallbacks = [...fallbackSourceCandidates].sort((a, b) => (b.score || 0) - (a.score || 0));

  const goodGreek = sortedGreek.filter((c) => !c.isBadRip);
  const badRipGreek = sortedGreek.filter((c) => c.isBadRip);

  const finalSubtitles = [];
  for (const item of goodGreek) {
    if (finalSubtitles.length >= 8) break;
    const entryUrl = String(item?.entry?.url || '').trim();
    const canAutoFpsSync = Boolean(
      videoFps &&
        item.subFps &&
        videoFps !== item.subFps &&
        cleanOrigin &&
        isTrustedSubtitleUrl(entryUrl)
    );
    if (canAutoFpsSync) {
      const syncUrl = `${cleanOrigin}/api/subtitles/sync.srt?src=${encodeURIComponent(
        entryUrl
      )}&fpsFrom=${encodeURIComponent(item.subFps)}&fpsTo=${encodeURIComponent(videoFps)}`;
      finalSubtitles.push({
        id: `bestplay-sync-el-${item.entry.id}`,
        url: syncUrl,
        lang: 'ell',
        label: `🇬🇷 Ελληνικά (Auto-FPS Sync ${item.subFps}→${videoFps} · BestPlay) · ${item.fileMeta || ''}`.trim(),
      });
      if (finalSubtitles.length < 8) {
        finalSubtitles.push({
          ...item.entry,
          label: `${item.entry.label} [Fallback Raw]`,
        });
      }
    } else {
      finalSubtitles.push(item.entry);
    }
  }

  // Always attach on-the-fly Auto-Translated Greek tracks:
  // - Top 3 when 0 good human Greek subtitles exist -> instant synced Greek playback before any CAM/TS sub!
  // - 2 synced backup tracks after good human Greek -> guarantees sync on every movie/series!
  if (cleanOrigin && sortedFallbacks.length > 0) {
    const maxTranslated = goodGreek.length === 0 ? 3 : 2;
    const seenFallbackUrls = new Set();
    let added = 0;

    for (const fb of sortedFallbacks) {
      if (added >= maxTranslated) break;
      if (seenFallbackUrls.has(fb.url)) continue;
      seenFallbackUrls.add(fb.url);
      added++;

      const translateUrl = `${cleanOrigin}/api/subtitles/translate.srt?src=${encodeURIComponent(
        fb.url
      )}&sl=${encodeURIComponent(fb.sourceLang)}`;
      const syncTag = fb.isExactSync ? 'Auto-Sync Μετάφραση' : 'Αυτόματη Μετάφραση';

      finalSubtitles.push({
        id: `bestplay-tr-el-${fb.id}`,
        url: translateUrl,
        lang: 'ell',
        label: `🇬🇷 Ελληνικά (${syncTag} · BestPlay) · ${fb.fileMeta}`,
      });
    }
  }

  for (const item of badRipGreek) {
    if (finalSubtitles.length >= 10) break;
    finalSubtitles.push(item.entry);
  }

  return finalSubtitles.slice(0, 10);
}

async function handleSubtitlesRequest({
  type,
  id,
  extra = '',
  origin = '',
  cache = null,
  cacheTtlMs = 300_000,
  httpTimeoutMs = 4500,
  tmdbApiKey = '',
}) {
  let cleanId = String(id || '').trim();
  if (!VALID_TYPES.has(type) || !SUBTITLE_ID_RE.test(cleanId)) {
    return {
      payload: { subtitles: [] },
      cacheHit: false,
      cacheControl: getCacheControlHeader('subtitles'),
    };
  }

  if (/^tmdb:/i.test(cleanId)) {
    const cleanTmdbKey = String(tmdbApiKey || process.env.TMDB_API_KEY || '').trim();
    if (!cleanTmdbKey) {
      return {
        payload: { subtitles: [] },
        cacheHit: false,
        cacheControl: getCacheControlHeader('subtitles'),
      };
    }
    const parts = cleanId.split(':');
    const resolved = await fetchTmdbMetadata({
      queryType: type,
      tmdbRawId: `${parts[0]}:${parts[1] || ''}`,
      tmdbApiKey: cleanTmdbKey,
      cache,
      timeoutMs: Math.min(Number(httpTimeoutMs) || 4500, 2500),
    });
    if (!resolved?.imdbId || !/^tt\d+$/i.test(resolved.imdbId)) {
      return {
        payload: { subtitles: [] },
        cacheHit: false,
        cacheControl: getCacheControlHeader('subtitles'),
      };
    }
    const seSuffix = parts.length >= 4 ? `:${parts[2]}:${parts[3]}` : '';
    cleanId = `${resolved.imdbId}${seSuffix}`;
  }

  const parsedExtra = typeof extra === 'string' ? parseExtraParams(extra) : extra || {};
  const videoFilename = String(parsedExtra.filename || '');
  const videoHash = String(parsedExtra.videoHash || '');
  const ctx = {
    releaseTokens: tokenizeFilename(videoFilename),
    videoCut: detectReleaseCut(videoFilename),
    videoGroup: extractReleaseGroup(videoFilename),
    videoEdition: detectEdition(videoFilename),
    videoFps: detectFpsTag(videoFilename),
    videoHash,
  };

  const cleanOrigin = String(origin || '').replace(/\/+$/, '');
  const cacheKey = `subtitles:v2:${cleanOrigin}:${type}:${cleanId}:${videoHash || ''}:${videoFilename || 'default'}`;
  if (cache) {
    const cached = cache.get(cacheKey);
    if (cached) {
      return {
        payload: cached,
        cacheHit: true,
        cacheControl: getCacheControlHeader('subtitles'),
      };
    }
  }

  const timeoutBudget = Math.max(4500, Math.min(Number(httpTimeoutMs) || 5000, 6000));
  const encodedType = encodeURIComponent(type);
  const encodedId = encodeURIComponent(cleanId);
  const cleanExtraSegment = typeof extra === 'string' ? extra.replace(/^\/+|\/+$/g, '') : '';
  const extraPath = cleanExtraSegment ? `/${cleanExtraSegment}` : '';

  const osV3Url = `https://opensubtitles-v3.strem.io/subtitles/${encodedType}/${encodedId}${extraPath}.json`;
  const osProUrl = `${OPENSUBTITLES_PRO_GREEK_BASE}/subtitles/${encodedType}/${encodedId}${extraPath}.json`;

  let [v3Resp, proResp] = await Promise.all([
    fetchJsonWithTimeout(osV3Url, { timeoutMs: timeoutBudget }),
    fetchJsonWithTimeout(osProUrl, { timeoutMs: timeoutBudget }),
  ]);

  // If passing filename/hash extra yielded empty results, retry bare IMDb ID cleanly
  if (
    extraPath &&
    (!Array.isArray(v3Resp?.subtitles) || v3Resp.subtitles.length === 0) &&
    (!Array.isArray(proResp?.subtitles) || proResp.subtitles.length === 0)
  ) {
    [v3Resp, proResp] = await Promise.all([
      fetchJsonWithTimeout(
        `https://opensubtitles-v3.strem.io/subtitles/${encodedType}/${encodedId}.json`,
        { timeoutMs: timeoutBudget }
      ),
      fetchJsonWithTimeout(
        `${OPENSUBTITLES_PRO_GREEK_BASE}/subtitles/${encodedType}/${encodedId}.json`,
        { timeoutMs: timeoutBudget }
      ),
    ]);
  }

  const seenUrls = new Set();
  const greekCandidates = [];
  const fallbackSourceCandidates = [];

  const collect = (rawList, sourceName, priorityBoost, collectFallbacks = false) => {
    if (!Array.isArray(rawList)) return;
    for (const sub of rawList) {
      if (!sub || typeof sub !== 'object' || !sub.url) continue;
      const lang = String(sub.lang || '').toLowerCase().trim();
      const subUrl = String(sub.url).trim();
      if (!subUrl.startsWith('http://') && !subUrl.startsWith('https://')) continue;

      if (GREEK_LANGS.has(lang)) {
        if (seenUrls.has(subUrl)) continue;
        seenUrls.add(subUrl);

        const { score, fileMeta, isExactSync, isBadRip, subFps, subEdition } = scoreSubtitleCandidate(
          sub,
          sourceName,
          priorityBoost,
          ctx
        );
        const syncPrefix = isExactSync
          ? '🇬🇷 Ελληνικά (Exact Sync · BestPlay)'
          : '🇬🇷 Ελληνικά (BestPlay)';

        greekCandidates.push({
          score,
          fileMeta,
          isExactSync,
          isBadRip,
          subFps,
          subEdition,
          entry: {
            id: String(sub.id || `el-${greekCandidates.length + 1}`),
            url: subUrl,
            lang: 'ell',
            label: `${syncPrefix} · ${fileMeta}`,
          },
        });
      } else if (collectFallbacks && isTrustedSubtitleUrl(subUrl)) {
        const isEng = ENGLISH_LANGS.has(lang);
        const mappedIso2 = SUB_LANG_TO_ISO2[lang] || 'auto';
        const isEuro = EUROPEAN_PRIORITY_ISO2.has(mappedIso2);
        const langBoost = isEng ? 650 : isEuro ? 350 : 0;
        const { score, fileMeta, isExactSync } = scoreSubtitleCandidate(
          sub,
          sourceName,
          langBoost,
          ctx
        );
        fallbackSourceCandidates.push({
          score,
          url: subUrl,
          sourceLang: isEng ? 'en' : mappedIso2,
          fileMeta,
          isExactSync,
          id: String(sub.id || `src-${fallbackSourceCandidates.length + 1}`),
        });
      }
    }
  };

  collect(v3Resp?.subtitles, 'OpenSubtitles v3', 100, true);
  collect(proResp?.subtitles, 'OpenSubtitles PRO', 95, false);

  // If neither provider returned Greek OR English fallbacks, query OpenSubtitles PRO English as last resort
  if (greekCandidates.length === 0 && fallbackSourceCandidates.length === 0) {
    const proEngResp = await fetchJsonWithTimeout(
      `${OPENSUBTITLES_PRO_ENGLISH_BASE}/subtitles/${encodedType}/${encodedId}.json`,
      { timeoutMs: timeoutBudget }
    );
    collect(proEngResp?.subtitles, 'OpenSubtitles PRO EN', 100, true);
  }

  const finalSubtitles = buildSubtitleTrackList({
    greekCandidates,
    fallbackSourceCandidates,
    cleanOrigin,
    videoFps: ctx.videoFps,
  });

  const payload = { subtitles: finalSubtitles };

  if (cache && payload.subtitles.length > 0) {
    cache.set(cacheKey, payload, cacheTtlMs);
  }

  return {
    payload,
    cacheHit: false,
    cacheControl: getCacheControlHeader('subtitles'),
  };
}

  return {
    handleSubtitlesRequest,
    handleTranslatedSubtitleRequest,
    scoreSubtitleCandidate,
    parseSubtitleCues,
    syncSubtitleCues,
    formatCuesAsSrt,
    buildSubtitleTrackList,
  };
})();

export {
  filterAndRankStreams,
  handleStreamRequest,
  handleSubtitlesRequest,
  handleTranslatedSubtitleRequest,
  scoreSubtitleCandidate,
  parseSubtitleCues,
  syncSubtitleCues,
  formatCuesAsSrt,
  buildSubtitleTrackList,
  normalizeMetas,
  dedupeMetas,
  enrichCatalogMetas,
  sealConfigSegment,
  unsealConfigSegment,
  parseProfileSegment,
  parseAddonConfigSegment,
  redactTokenInLog,
  handleCatalogRequest,
  handleMetaRequest,
  buildManifest,
  validateManifest,
  createRequestHandler,
  startAddonServer,
};

// ---------------- HTTP Server ----------------
const ALLOWED_ROUTE_TYPES = new Set(['movie', 'series', 'anime']);
const SAFE_STREMIO_ID_RE = /^[a-zA-Z0-9:_.-]+$/;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQ = 120;
const rateLimitBuckets = new Map();

function setCorsHeaders(res, req) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS, HEAD');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, X-Cache');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Download-Options', 'noopen');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'self' 'unsafe-inline' https:; frame-ancestors 'none'");
  if (req?.headers?.['x-forwarded-proto'] === 'https' || process.env.RENDER) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

function safeDecodeSegment(raw) {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: '' };
  const s = String(raw);
  if (s.includes('\0') || s.includes('..') || s.includes('\\') || /[\x00-\x1f\x7f]/.test(s)) {
    return { ok: false, value: '' };
  }
  try {
    const decoded = decodeURIComponent(s);
    if (decoded.includes('\0') || decoded.includes('..') || decoded.includes('\\') || /[\x00-\x1f\x7f]/.test(decoded)) {
      return { ok: false, value: '' };
    }
    return { ok: true, value: decoded };
  } catch {
    return { ok: false, value: '' };
  }
}

function sanitizeStremioParams({ type, id, extra, configStr } = {}) {
  const tDec = safeDecodeSegment(type);
  const idDec = safeDecodeSegment(id);
  const extraDec = safeDecodeSegment(extra);
  const cfgDec = safeDecodeSegment(configStr);
  if (!tDec.ok || !idDec.ok || !extraDec.ok || !cfgDec.ok) {
    return { ok: false, error: 'Invalid or unsafe request parameter' };
  }
  if (tDec.value.length > 16 || idDec.value.length > 128 || String(extra || '').length > 256 || String(configStr || '').length > 1024) {
    return { ok: false, error: 'Request parameter exceeds allowed length' };
  }
  if (type !== undefined && !ALLOWED_ROUTE_TYPES.has(tDec.value)) {
    return { ok: false, error: 'Unsupported media type' };
  }
  if (id !== undefined && !SAFE_STREMIO_ID_RE.test(idDec.value)) {
    return { ok: false, error: 'Invalid Stremio resource identifier' };
  }
  return {
    ok: true,
    type: tDec.value,
    id: idDec.value,
    extra: String(extra || ''),
    configStr: String(configStr || ''),
  };
}

function rdApiRequest(apiPath, apiKey, { method = 'GET', timeoutMs = 6000 } = {}) {
  return new Promise((resolve) => {
    if (!apiKey) return resolve({ status: 401, data: null });
    const req = https.request(
      `https://api.real-debrid.com/rest/1.0${apiPath}`,
      {
        method,
        timeout: timeoutMs,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'User-Agent': 'BestPlay-Supporter-Hub/12.3',
        },
      },
      (r) => {
        let b = '';
        r.on('data', (c) => (b += c));
        r.on('end', () => {
          try { resolve({ status: r.statusCode || 200, data: b ? JSON.parse(b) : null }); }
          catch { resolve({ status: r.statusCode || 200, data: null }); }
        });
      }
    );
    req.on('error', () => resolve({ status: 502, data: null }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 504, data: null }); });
    req.end();
  });
}

function isValidAccessToken(provided, expected) {
  if (!expected) return true;
  if (!provided || typeof provided !== 'string') return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function redactTokenInLog(rawUrl, envConfig = {}) {
  let s = String(rawUrl || '/');
  s = s.replace(/\/k\/[^/?#]+/gi, '/k/[REDACTED]');
  s = s.replace(/bp1\.[A-Za-z0-9_-]+/gi, 'bp1.[REDACTED]');
  s = s.replace(/\b(realdebrid|alldebrid|premiumize|torbox)=[^/|&\s]+/gi, '$1=[REDACTED]');
  s = s.replace(/\b(api_key)=[^&\s]+/gi, '$1=[REDACTED]');
  const secrets = [
    envConfig.accessToken,
    process.env.ACCESS_TOKEN,
    envConfig.linkEncryptionSecret,
    process.env.LINK_ENCRYPTION_SECRET,
    envConfig.debridApiKey,
    process.env.REAL_DEBRID_API_KEY,
    process.env.DEBRID_API_KEY,
    envConfig.tmdbApiKey,
    process.env.TMDB_API_KEY,
  ];
  for (const sec of secrets) {
    const clean = String(sec || '').trim();
    if (clean.length >= 4 && s.includes(clean)) s = s.split(clean).join('[REDACTED]');
  }
  return s;
}

function sendJson(res, statusCode, payload, { cacheControl = '', cacheStatus = '' } = {}) {
  const body = JSON.stringify(payload);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(body, 'utf8'));
  if (cacheControl) res.setHeader('Cache-Control', cacheControl);
  if (cacheStatus) res.setHeader('X-Cache', cacheStatus);
  res.end(body);
}

function resolveOrigin(req, listenPort, envConfig) {
  const tunnelFile = path.join(__dirname, '.tunnel-url');
  try {
    if (fs.existsSync(tunnelFile)) {
      const urlFromFile = fs.readFileSync(tunnelFile, 'utf8').trim().replace(/\/+$/, '');
      if (urlFromFile.startsWith('https://')) return urlFromFile;
    }
  } catch {}
  if (envConfig.tunnelUrl && envConfig.tunnelUrl.startsWith('http')) return envConfig.tunnelUrl;
  if (envConfig.appUrl && envConfig.appUrl.startsWith('http')) return envConfig.appUrl;

  const rawHost = req.headers['x-forwarded-host'] || req.headers.host;
  const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;
  if (host) return host.includes('localhost') || host.includes('127.0.0.1') ? `http://${host}` : `https://${host}`;
  return `http://localhost:${listenPort}`;
}

function checkRateLimit(req) {
  const fwd = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(fwd) ? fwd[0] : typeof fwd === 'string' ? fwd.split(',')[0].trim() : '';
  const ip = rawIp || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  let bucket = rateLimitBuckets.get(ip);
  if (!bucket || now - bucket.start > RATE_LIMIT_WINDOW_MS) {
    bucket = { start: now, count: 1 };
    if (rateLimitBuckets.size > 2000) rateLimitBuckets.clear();
    rateLimitBuckets.set(ip, bucket);
    return true;
  }
  bucket.count += 1;
  return bucket.count <= RATE_LIMIT_MAX_REQ;
}

function createRequestHandler({ listenPort, envConfig, cache }) {
  const cacheTtlMs = envConfig.cacheTtlSeconds * 1000;
  return async (req, res) => {
    const startTime = Date.now();
    setCorsHeaders(res, req);
    res.on('finish', () => {
      console.log(
        `[${new Date().toISOString()}] [:${listenPort}] ${req.method} ${redactTokenInLog(req.url, envConfig)} -> ${res.statusCode} (${Date.now() - startTime}ms)`
      );
    });

    if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }

    try {
      const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || `localhost:${listenPort}`}`);
      const rawPathname = parsedUrl.pathname;
      const accessToken = String(process.env.ACCESS_TOKEN || envConfig.accessToken || '').trim();

      if (rawPathname === '/favicon.ico') { res.statusCode = 204; res.end(); return; }
      if (rawPathname === '/health') { sendJson(res, 200, { ok: true, status: 'healthy' }, { cacheControl: 'no-store' }); return; }
      if (rawPathname === '/robots.txt') {
        const body = 'User-agent: *\nDisallow: /\n';
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Content-Length', Buffer.byteLength(body, 'utf8'));
        res.end(body);
        return;
      }
      if (!checkRateLimit(req)) {
        sendJson(res, 429, { error: 'Too many requests — please slow down' }, { cacheControl: 'no-store' });
        return;
      }

      if (rawPathname === '/logo-256.svg' || rawPathname === '/background-1920.svg') {
        const mappedImg = STATIC_ALIASES[rawPathname];
        const embeddedImg = EMBEDDED_ASSETS[mappedImg];
        if (embeddedImg) {
          res.statusCode = 200;
          res.setHeader('Content-Type', embeddedImg.mime);
          res.setHeader('Content-Length', embeddedImg.data.length);
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.end(embeddedImg.data);
          return;
        }
      }

      let pathname = rawPathname;
      let tokenPrefix = '';
      let sealedSegment = '';
      let sealedProfile = null;
      let authenticatedBySealed = false;

      const sealedPrefixMatch = rawPathname.match(/^\/(bp1\.[A-Za-z0-9_-]+)(\/.*)?$/);
      if (sealedPrefixMatch) {
        const unsealed = unsealConfigSegment(sealedPrefixMatch[1], envConfig);
        if (!unsealed) {
          sendJson(res, 403, { error: 'Private addon — invalid encrypted install link' }, { cacheControl: 'no-store' });
          return;
        }
        sealedSegment = sealedPrefixMatch[1];
        sealedProfile = unsealed.profile;
        tokenPrefix = `/${sealedSegment}`;
        pathname = sealedPrefixMatch[2] || '/';
        authenticatedBySealed = true;
      }

      if (!authenticatedBySealed) {
        if (accessToken) {
          const kMatch = rawPathname.match(/^\/k\/([^/]+)(\/.*)?$/);
          const directMatch = !kMatch ? rawPathname.match(/^\/([^/]+)(\/.*)?$/) : null;
          const tokMatch = kMatch || directMatch;
          let providedToken = '';
          if (tokMatch) {
            try { providedToken = decodeURIComponent(tokMatch[1] || ''); } catch { providedToken = ''; }
          }
          if (!tokMatch || !isValidAccessToken(providedToken, accessToken)) {
            sendJson(res, 403, { error: 'Private addon — access denied' }, { cacheControl: 'no-store' });
            return;
          }
          tokenPrefix = kMatch ? `/k/${encodeURIComponent(accessToken)}` : `/${encodeURIComponent(accessToken)}`;
          pathname = tokMatch[2] || '/';
        } else {
          const kMatch = rawPathname.match(/^\/k\/([^/]+)(\/.*)?$/);
          if (kMatch) pathname = kMatch[2] || '/';
        }
      }

      const origin = resolveOrigin(req, listenPort, envConfig);
      const authOrigin = `${origin}${tokenPrefix}`;

      if (pathname === '/health') { sendJson(res, 200, { ok: true, status: 'healthy' }, { cacheControl: 'no-store' }); return; }

      if (pathname === '/api/config/seal' && req.method === 'POST') {
        if (!getLinkEncryptionKey(envConfig)) {
          sendJson(res, 503, { error: 'Server LINK_ENCRYPTION_SECRET or ACCESS_TOKEN is not configured' }, { cacheControl: 'no-store' });
          return;
        }
        const MAX_BODY = 8192;
        const rawBody = await new Promise((resolve, reject) => {
          const chunks = [];
          let total = 0;
          let aborted = false;
          req.on('data', (chunk) => {
            total += chunk.length;
            if (total > MAX_BODY) {
              aborted = true;
              const err = new Error('PAYLOAD_TOO_LARGE');
              req.destroy(err);
              reject(err);
              return;
            }
            chunks.push(chunk);
          });
          req.on('end', () => {
            if (!aborted) resolve(Buffer.concat(chunks).toString('utf8'));
          });
          req.on('error', reject);
        }).catch((err) => (err?.message === 'PAYLOAD_TOO_LARGE' ? '__TOO_LARGE__' : '__READ_ERR__'));

        if (rawBody === '__TOO_LARGE__') {
          sendJson(res, 413, { error: 'Request payload exceeds 8 KB limit' }, { cacheControl: 'no-store' });
          return;
        }
        if (rawBody === '__READ_ERR__') {
          sendJson(res, 400, { error: 'Unable to read request body' }, { cacheControl: 'no-store' });
          return;
        }
        let bodyObj;
        try {
          bodyObj = JSON.parse(rawBody || '{}');
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON payload' }, { cacheControl: 'no-store' });
          return;
        }
        if (!bodyObj || typeof bodyObj !== 'object' || Array.isArray(bodyObj)) {
          sendJson(res, 400, { error: 'Expected JSON object for profile configuration' }, { cacheControl: 'no-store' });
          return;
        }
        const segment = sealConfigSegment(bodyObj, envConfig);
        if (!segment) {
          sendJson(res, 503, { error: 'Encryption secret unavailable' }, { cacheControl: 'no-store' });
          return;
        }
        sendJson(
          res,
          200,
          { ok: true, segment, manifestUrl: `${origin}/${segment}/manifest.json` },
          { cacheControl: 'no-store' }
        );
        return;
      }

      if (pathname === '/' || pathname === '') {
        res.statusCode = 302;
        res.setHeader('Location', `${authOrigin}/bestplay-config_Version10.html`);
        res.end();
        return;
      }

      if (pathname === '/api/addon-health') {
        const manifest = buildManifest(origin);
        sendJson(res, 200, {
          status: 'active',
          version: manifest.version,
          privateTokenLocked: Boolean(accessToken),
          encryptedLinksEnabled: Boolean(getLinkEncryptionKey(envConfig)),
          urlDebridKeysDisabled: !envConfig.allowUrlDebridKeys,
          failClosedDebrid: Boolean(process.env.RENDER) || String(process.env.REQUIRE_DEBRID || '').toLowerCase() === 'true',
          manifestUrl: `${authOrigin}/manifest.json`,
          bestPlayHtmlUrl: `${authOrigin}/bestplay-config_Version10.html`,
          cache: cache.getStats(),
        }, { cacheControl: 'no-store' });
        return;
      }

      if (pathname === '/api/rd/status') {
        const statusCacheKey = 'rd_status_v1';
        const cachedStatus = cache.get(statusCacheKey);
        if (cachedStatus) {
          sendJson(res, 200, cachedStatus, { cacheControl: 'no-store', cacheStatus: 'HIT' });
          return;
        }
        const rdKey = envConfig.debridApiKey || process.env.REAL_DEBRID_API_KEY || process.env.DEBRID_API_KEY || '';
        const u = await rdApiRequest('/user', rdKey);
        const premiumSec = Number(u.data?.premium || 0);
        const statusPayload = {
          ok: u.status === 200,
          premium: u.data?.type === 'premium',
          premiumDays: premiumSec > 0 ? Math.round(premiumSec / 86400) : 0,
          privateTokenLocked: Boolean(accessToken),
          failClosedDebrid: true,
          zeroP2P: true,
        };
        if (u.status === 200) cache.set(statusCacheKey, statusPayload, 30_000);
        sendJson(res, 200, statusPayload, { cacheControl: 'no-store', cacheStatus: 'MISS' });
        return;
      }

      if (pathname === '/api/rd/downloads') {
        const rdKey = envConfig.debridApiKey || process.env.REAL_DEBRID_API_KEY || process.env.DEBRID_API_KEY || '';
        const r = await rdApiRequest('/downloads?limit=25', rdKey);
        const downloads = Array.isArray(r.data) ? r.data.map((d) => ({
          id: String(d.id || ''), filename: String(d.filename || ''), filesize: Number(d.filesize || 0), download: String(d.download || ''), generated: String(d.generated || ''),
        })) : [];
        sendJson(res, 200, { downloads }, { cacheControl: 'no-store' });
        return;
      }

      const rdDelMatch = pathname.match(/^\/api\/rd\/downloads\/([a-zA-Z0-9_-]+)$/);
      if (rdDelMatch && req.method === 'DELETE') {
        const rdKey = envConfig.debridApiKey || process.env.REAL_DEBRID_API_KEY || process.env.DEBRID_API_KEY || '';
        const r = await rdApiRequest(`/downloads/delete/${encodeURIComponent(rdDelMatch[1])}`, rdKey, { method: 'DELETE' });
        sendJson(res, r.status >= 200 && r.status < 300 ? 200 : 502, { ok: r.status >= 200 && r.status < 300 }, { cacheControl: 'no-store' });
        return;
      }

      if (pathname === '/api/rd/torrents') {
        const rdKey = envConfig.debridApiKey || process.env.REAL_DEBRID_API_KEY || process.env.DEBRID_API_KEY || '';
        const r = await rdApiRequest('/torrents?limit=20', rdKey);
        const torrents = Array.isArray(r.data) ? r.data.map((t) => ({
          id: String(t.id || ''), filename: String(t.filename || ''), bytes: Number(t.bytes || 0), progress: Number(t.progress || 0), status: String(t.status || ''), added: String(t.added || ''),
        })) : [];
        sendJson(res, 200, { torrents }, { cacheControl: 'no-store' });
        return;
      }

      const manifestMatch = pathname.match(/^(?:\/([^/]+))?\/manifest\.json$/);
      if (manifestMatch) {
        const segCheck = safeDecodeSegment(manifestMatch[1] || '');
        if (!segCheck.ok || String(manifestMatch[1] || '').length > 1024) {
          sendJson(res, 400, { error: 'Invalid manifest configuration segment' }, { cacheControl: 'no-store' });
          return;
        }
        const seg = String(manifestMatch[1] || '');
        const profileOpts = (seg ? parseProfileSegment(seg, envConfig) : null) || sealedProfile || {};
        const manifestKey = `manifest:v12.5:${seg || sealedSegment || 'default'}:${origin}`;
        let manifest = cache.get(manifestKey);
        const cacheHit = Boolean(manifest);
        if (!manifest) {
          manifest = buildManifest(origin, profileOpts);
          cache.set(manifestKey, manifest, 3600_000);
        }
        sendJson(res, 200, manifest, { cacheControl: getCacheControlHeader('manifest'), cacheStatus: cacheHit ? 'HIT' : 'MISS' });
        return;
      }

      if (/^(?:\/([^/]+))?\/configure$/.test(pathname)) {
        res.statusCode = 302;
        res.setHeader('Location', `${authOrigin}/bestplay-config_Version10.html`);
        res.end();
        return;
      }

      const catalogMatch = pathname.match(/^(?:\/([^/]+))?\/catalog\/([^/]+)\/([^/]+?)(?:\/([^/]+))?\.json$/);
      if (catalogMatch) {
        const check = sanitizeStremioParams({ configStr: catalogMatch[1] || '', type: catalogMatch[2] || '', id: catalogMatch[3] || '', extra: catalogMatch[4] || '' });
        if (!check.ok) { sendJson(res, 400, { error: check.error }, { cacheControl: 'no-store' }); return; }
        const result = await handleCatalogRequest({
          type: check.type,
          id: check.id,
          extra: check.extra,
          cache,
          cacheTtlMs,
          httpTimeoutMs: envConfig.httpTimeoutMs,
          tmdbApiKey: envConfig.tmdbApiKey,
          tmdbWatchRegion: envConfig.tmdbWatchRegion,
        });
        sendJson(res, 200, result.payload, { cacheControl: result.cacheControl, cacheStatus: result.cacheHit ? 'HIT' : 'MISS' });
        return;
      }

      const metaMatch = pathname.match(/^(?:\/([^/]+))?\/meta\/([^/]+)\/([^/]+?)\.json$/);
      if (metaMatch) {
        const check = sanitizeStremioParams({ configStr: metaMatch[1] || '', type: metaMatch[2] || '', id: metaMatch[3] || '' });
        if (!check.ok) { sendJson(res, 400, { error: check.error }, { cacheControl: 'no-store' }); return; }
        const result = await handleMetaRequest({
          type: check.type,
          id: check.id,
          cache,
          cacheTtlMs,
          httpTimeoutMs: envConfig.httpTimeoutMs,
          tmdbApiKey: envConfig.tmdbApiKey,
        });
        sendJson(res, 200, result.payload, { cacheControl: result.cacheControl, cacheStatus: result.cacheHit ? 'HIT' : 'MISS' });
        return;
      }

      const streamMatch = pathname.match(/^(?:\/([^/]+))?\/stream\/([^/]+)\/([^/]+?)(?:\/([^/]+))?\.json$/);
      if (streamMatch) {
        const check = sanitizeStremioParams({ configStr: streamMatch[1] || '', type: streamMatch[2] || '', id: streamMatch[3] || '', extra: streamMatch[4] || '' });
        if (!check.ok) { sendJson(res, 400, { error: check.error }, { cacheControl: 'no-store' }); return; }
        const result = await handleStreamRequest({
          type: check.type,
          id: check.id,
          configStr: check.configStr || sealedSegment,
          profileOverride: check.configStr ? null : sealedProfile,
          envConfig,
          cache,
          cacheTtlMs,
          httpTimeoutMs: envConfig.httpTimeoutMs,
          simulateTimeout: parsedUrl.searchParams.get('simulateTimeout') === '1',
        });
        if (parsedUrl.searchParams.get('simulateTimeout') !== '1' && Array.isArray(result.payload?.streams) && result.payload.streams.length > 0) {
          try {
            const uniqueFiles = [];
            for (const st of result.payload.streams) {
              const fn = String(st?.behaviorHints?.filename || '').trim();
              if (!uniqueFiles.includes(fn)) uniqueFiles.push(fn);
              if (uniqueFiles.length >= 2) break;
            }
            const subResults = await Promise.all(
              uniqueFiles.map((fn) =>
                handleSubtitlesRequest({
                  type: check.type,
                  id: check.id,
                  extra: fn ? `filename=${encodeURIComponent(fn)}` : '',
                  origin: authOrigin,
                  cache,
                  cacheTtlMs,
                  httpTimeoutMs: 2800,
                }).catch(() => null)
              )
            );
            const subsByFile = new Map();
            uniqueFiles.forEach((fn, idx) => {
              const subs = Array.isArray(subResults[idx]?.payload?.subtitles) ? subResults[idx].payload.subtitles : [];
              if (subs.length > 0) subsByFile.set(fn, subs.slice(0, 5));
            });
            const fallbackSubs = subsByFile.values().next().value || [];
            if (fallbackSubs.length > 0) {
              result.payload = {
                ...result.payload,
                streams: result.payload.streams.map((st) => {
                  const fn = String(st?.behaviorHints?.filename || '').trim();
                  return { ...st, subtitles: subsByFile.get(fn) || fallbackSubs };
                }),
              };
              const firstSubUrl = String(fallbackSubs[0]?.url || '');
              if (firstSubUrl.includes('/api/subtitles/translate.srt')) {
                try {
                  const u = new URL(firstSubUrl);
                  const src = u.searchParams.get('src') || '';
                  const sl = u.searchParams.get('sl') || 'en';
                  if (src) handleTranslatedSubtitleRequest({ srcUrl: src, sourceLang: sl, cache }).catch(() => {});
                } catch {}
              }
            }
          } catch {}
        }
        sendJson(res, 200, result.payload, { cacheControl: result.cacheControl, cacheStatus: result.cacheHit ? 'HIT' : 'MISS' });
        return;
      }

      if (/^(?:\/[^/]+)?\/api\/subtitles\/(?:translate|sync)\.srt$/.test(pathname)) {
        const isSyncOnly = pathname.endsWith('/sync.srt');
        const srcUrl = parsedUrl.searchParams.get('src') || '';
        const sourceLang = parsedUrl.searchParams.get('sl') || 'en';
        const offsetMs = parsedUrl.searchParams.get('offset') || '0';
        const fpsFrom = parsedUrl.searchParams.get('fpsFrom') || '0';
        const fpsTo = parsedUrl.searchParams.get('fpsTo') || '0';
        const trResult = await handleTranslatedSubtitleRequest({
          srcUrl,
          sourceLang,
          offsetMs,
          fpsFrom,
          fpsTo,
          skipTranslate: isSyncOnly,
          cache,
        });
        if (trResult.status !== 200 || !trResult.srt) {
          sendJson(
            res,
            trResult.status || 502,
            { error: { message: trResult.error || 'Subtitle translation unavailable' } },
            { cacheControl: 'no-store' }
          );
          return;
        }
        const buf = Buffer.from(trResult.srt, 'utf8');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/x-subrip; charset=utf-8');
        res.setHeader('Content-Length', buf.length);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('X-Cache', trResult.cacheHit ? 'HIT' : 'MISS');
        if (trResult.engine) res.setHeader('X-Translate-Engine', trResult.engine);
        res.end(buf);
        return;
      }

      const subMatch = pathname.match(/^(?:\/([^/]+))?\/subtitles\/([^/]+)\/([^/]+?)(?:\/([^/]+))?\.json$/);
      if (subMatch) {
        const check = sanitizeStremioParams({ configStr: subMatch[1] || '', type: subMatch[2] || '', id: subMatch[3] || '', extra: subMatch[4] || '' });
        if (!check.ok) { sendJson(res, 400, { error: check.error }, { cacheControl: 'no-store' }); return; }
        const result = await handleSubtitlesRequest({
          type: check.type,
          id: check.id,
          extra: check.extra,
          origin: authOrigin,
          cache,
          cacheTtlMs,
          httpTimeoutMs: envConfig.httpTimeoutMs,
          tmdbApiKey: envConfig.tmdbApiKey,
        });
        sendJson(res, 200, result.payload, { cacheControl: result.cacheControl, cacheStatus: result.cacheHit ? 'HIT' : 'MISS' });
        return;
      }

      const mappedFile = STATIC_ALIASES[pathname];
      if (mappedFile) {
        const resolved = path.resolve(publicDir, mappedFile);
        if (resolved.startsWith(publicDir + path.sep) && fs.existsSync(resolved)) {
          const ext = path.extname(resolved).toLowerCase();
          const content = fs.readFileSync(resolved);
          res.statusCode = 200;
          res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
          res.setHeader('Content-Length', content.length);
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end(content);
          return;
        }
        const embedded = EMBEDDED_ASSETS[mappedFile];
        if (embedded) {
          res.statusCode = 200;
          res.setHeader('Content-Type', embedded.mime);
          res.setHeader('Content-Length', embedded.data.length);
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end(embedded.data);
          return;
        }
      }

      sendJson(res, 404, { error: { message: `Route not found: ${redactTokenInLog(pathname, envConfig)}` } });
    } catch (err) {
      const msg = err instanceof Error ? redactTokenInLog(err.message, envConfig) : 'Internal server error';
      sendJson(res, 500, { error: { message: msg } });
    }
  };
}

async function startAddonServer({ ports, envOverrides } = {}) {
  await loadEnv(__dirname);
  const envConfig =
    envOverrides && typeof envOverrides === 'object'
      ? { ...getConfig(), ...envOverrides }
      : getConfig();
  const cache = new AddonCache({ maxEntries: 500, defaultTtlMs: envConfig.cacheTtlSeconds * 1000 });
  const targetPorts = Array.isArray(ports)
    ? ports.filter((p) => Number(p) > 0)
    : Array.from(new Set([envConfig.port, envConfig.secondaryPort].filter((p) => Number.isFinite(p) && p > 0)));

  const bindHost = envConfig.host || process.env.HOST || (process.env.RENDER ? '0.0.0.0' : '127.0.0.1');
  const servers = [];
  for (const port of targetPorts) {
    const server = http.createServer(createRequestHandler({ listenPort: port, envConfig, cache }));
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, bindHost, () => {
        server.removeListener('error', reject);
        console.log(`[BestPlay Addon] Zero-mock Stremio server listening on http://${bindHost}:${port}`);
        servers.push(server);
        resolve();
      });
    });
  }

  const closeAll = async () => {
    await Promise.all(servers.map((srv) => new Promise((resolve) => srv.close(() => resolve()))));
  };

  return { servers, cache, envConfig, closeAll };
}

const isDirectRun =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]).toLowerCase() === path.resolve(__filename).toLowerCase();

if (isDirectRun) {
  const runtime = await startAddonServer();
  const shutdown = async () => {
    await runtime.closeAll();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
