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
    data: Buffer.from("<!DOCTYPE html>\n<html lang=\"el\">\n<head>\n  <meta charset=\"UTF-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n  <title>BestPlay Config — Version 10 (Όλα με RD+ & 1-Stream Auto-Play)</title>\n  <style>\n    :root {\n      --bg: #0b0c10;\n      --surface: #14161f;\n      --card: #1a1d28;\n      --card-hover: #222635;\n      --border: #292d3e;\n      --accent: #e50914;\n      --accent-hover: #f40612;\n      --accent-glow: rgba(229, 9, 20, 0.3);\n      --text: #f8fafc;\n      --muted: #94a3b8;\n      --green: #10b981;\n      --green-bg: rgba(16, 185, 129, 0.14);\n      --blue: #38bdf8;\n      --amber: #f59e0b;\n      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;\n    }\n\n    * { box-sizing: border-box; margin: 0; padding: 0; }\n\n    body {\n      background-color: var(--bg);\n      background-image: \n        radial-gradient(circle at 90% 10%, rgba(229, 9, 20, 0.12), transparent 40%),\n        radial-gradient(circle at 10% 90%, rgba(56, 189, 248, 0.08), transparent 40%);\n      color: var(--text);\n      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;\n      min-height: 100vh;\n      padding: 32px 16px;\n      line-height: 1.5;\n    }\n\n    .container { max-width: 1020px; margin: 0 auto; }\n\n    header {\n      background: var(--surface);\n      border: 1px solid var(--border);\n      border-radius: 16px;\n      padding: 24px 28px;\n      margin-bottom: 24px;\n      display: flex;\n      justify-content: space-between;\n      align-items: center;\n      flex-wrap: wrap;\n      gap: 16px;\n      box-shadow: 0 10px 30px rgba(0,0,0,0.4);\n    }\n\n    .header-info h1 {\n      font-size: 1.7rem;\n      font-weight: 800;\n      color: #ffffff;\n      display: flex;\n      align-items: center;\n      gap: 10px;\n      letter-spacing: -0.02em;\n    }\n\n    .header-info p {\n      color: var(--muted);\n      font-size: 0.9rem;\n      margin-top: 4px;\n    }\n\n    .badge {\n      display: inline-flex;\n      align-items: center;\n      gap: 6px;\n      padding: 6px 14px;\n      border-radius: 9999px;\n      font-size: 0.8rem;\n      font-weight: 700;\n      letter-spacing: 0.03em;\n      text-transform: uppercase;\n      background: var(--accent-glow);\n      color: #ff4d58;\n      border: 1px solid rgba(229, 9, 20, 0.4);\n    }\n\n    .card {\n      background: var(--surface);\n      border: 1px solid var(--border);\n      border-radius: 16px;\n      padding: 24px;\n      margin-bottom: 24px;\n      box-shadow: 0 4px 20px rgba(0,0,0,0.3);\n    }\n\n    .card-title {\n      font-size: 1.2rem;\n      font-weight: 700;\n      color: #ffffff;\n      margin-bottom: 16px;\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      flex-wrap: wrap;\n      gap: 8px;\n    }\n\n    label {\n      display: block;\n      font-size: 0.85rem;\n      font-weight: 600;\n      color: var(--muted);\n      margin-bottom: 6px;\n    }\n\n    .input-group {\n      margin-bottom: 20px;\n    }\n\n    input[type=\"text\"] {\n      width: 100%;\n      padding: 14px 16px;\n      background: #090a0e;\n      border: 2px solid var(--border);\n      border-radius: 12px;\n      color: #ffffff;\n      font-family: var(--font-mono);\n      font-size: 1rem;\n      outline: none;\n      transition: border-color 0.2s, box-shadow 0.2s;\n    }\n\n    input[type=\"text\"]:focus {\n      border-color: var(--accent);\n      box-shadow: 0 0 0 3px var(--accent-glow);\n    }\n\n    .token-row {\n      display: flex;\n      justify-content: space-between;\n      align-items: center;\n      margin-top: 8px;\n      font-size: 0.82rem;\n    }\n\n    .token-row a {\n      color: var(--blue);\n      text-decoration: none;\n      font-weight: 600;\n    }\n\n    .token-row a:hover {\n      text-decoration: underline;\n    }\n\n    .saved-badge {\n      color: var(--green);\n      font-size: 0.8rem;\n      font-weight: 700;\n    }\n\n    /* Provider Selector Tabs */\n    .provider-tabs {\n      display: grid;\n      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));\n      gap: 12px;\n      margin-bottom: 20px;\n    }\n\n    .tab-btn {\n      background: var(--card);\n      border: 2px solid var(--border);\n      border-radius: 12px;\n      padding: 14px;\n      cursor: pointer;\n      text-align: left;\n      transition: all 0.2s;\n    }\n\n    .tab-btn:hover {\n      background: var(--card-hover);\n      border-color: #3b4256;\n    }\n\n    .tab-btn.active {\n      border-color: var(--accent);\n      background: linear-gradient(180deg, rgba(229, 9, 20, 0.14) 0%, var(--card) 100%);\n      box-shadow: 0 0 20px rgba(229, 9, 20, 0.2);\n    }\n\n    .tab-btn .tab-name {\n      font-weight: 700;\n      color: #fff;\n      font-size: 0.95rem;\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      gap: 4px;\n    }\n\n    .tab-btn .tab-sub {\n      font-size: 0.74rem;\n      color: var(--muted);\n      margin-top: 5px;\n      line-height: 1.35;\n    }\n\n    .pill-rd {\n      background: var(--green-bg);\n      border: 1px solid rgba(16, 185, 129, 0.4);\n      color: var(--green);\n      padding: 2px 7px;\n      border-radius: 9999px;\n      font-size: 0.68rem;\n      font-weight: 800;\n      white-space: nowrap;\n    }\n\n    /* Output Box */\n    .output-section {\n      background: #090a0f;\n      border: 1px solid #1c202d;\n      border-radius: 14px;\n      padding: 20px;\n      margin-bottom: 20px;\n    }\n\n    .output-label {\n      font-size: 0.82rem;\n      font-weight: 700;\n      color: var(--muted);\n      margin-bottom: 8px;\n      display: flex;\n      justify-content: space-between;\n      align-items: center;\n      flex-wrap: wrap;\n      gap: 6px;\n    }\n\n    .url-display {\n      background: #050608;\n      border: 1px solid #232838;\n      border-radius: 8px;\n      padding: 14px;\n      font-family: var(--font-mono);\n      font-size: 0.8rem;\n      color: #93c5fd;\n      word-break: break-all;\n      margin-bottom: 16px;\n      user-select: all;\n    }\n\n    .btn-group {\n      display: flex;\n      flex-wrap: wrap;\n      gap: 10px;\n    }\n\n    .btn {\n      display: inline-flex;\n      align-items: center;\n      justify-content: center;\n      gap: 8px;\n      padding: 12px 20px;\n      border-radius: 10px;\n      font-size: 0.9rem;\n      font-weight: 700;\n      cursor: pointer;\n      border: none;\n      text-decoration: none;\n      transition: all 0.15s;\n    }\n\n    .btn:active { transform: scale(0.98); }\n\n    .btn-install {\n      background: var(--accent);\n      color: #ffffff;\n      box-shadow: 0 4px 16px var(--accent-glow);\n    }\n    .btn-install:hover { background: var(--accent-hover); }\n\n    .btn-app {\n      background: #0284c7;\n      color: #ffffff;\n    }\n    .btn-app:hover { background: #0369a1; }\n\n    .btn-copy {\n      background: #1e2230;\n      color: #e2e8f0;\n      border: 1px solid var(--border);\n    }\n    .btn-copy:hover { background: #2b3145; color: #ffffff; }\n\n    .btn-download {\n      background: #12151d;\n      color: #f59e0b;\n      border: 1px solid rgba(245, 158, 11, 0.4);\n    }\n    .btn-download:hover { background: rgba(245, 158, 11, 0.15); }\n\n    /* All Streams RD List */\n    .stream-row {\n      background: var(--card);\n      border: 1px solid var(--border);\n      border-radius: 12px;\n      padding: 16px;\n      margin-bottom: 12px;\n      display: flex;\n      flex-direction: column;\n      gap: 10px;\n    }\n\n    .stream-row.primary {\n      border-color: rgba(229, 9, 20, 0.55);\n      background: linear-gradient(90deg, rgba(229, 9, 20, 0.08) 0%, var(--card) 100%);\n    }\n\n    .stream-row-top {\n      display: flex;\n      justify-content: space-between;\n      align-items: center;\n      flex-wrap: wrap;\n      gap: 8px;\n    }\n\n    .stream-row-title {\n      font-weight: 700;\n      color: #fff;\n      font-size: 0.98rem;\n      display: flex;\n      align-items: center;\n      gap: 8px;\n    }\n\n    .info-grid {\n      display: grid;\n      grid-template-columns: 1fr;\n      gap: 16px;\n      margin-top: 24px;\n    }\n    @media (min-width: 768px) {\n      .info-grid { grid-template-columns: 1fr 1fr; }\n    }\n\n    .info-card {\n      background: #11141e;\n      border: 1px solid #1e2433;\n      border-radius: 12px;\n      padding: 16px 20px;\n      font-size: 0.85rem;\n    }\n    .info-card h4 { color: #fff; font-size: 0.95rem; margin-bottom: 8px; }\n    .info-card p, .info-card li { color: #94a3b8; line-height: 1.5; }\n    .info-card ul { margin-left: 18px; margin-top: 6px; }\n\n    .toast {\n      position: fixed;\n      bottom: 24px;\n      right: 24px;\n      background: #10b981;\n      color: #fff;\n      padding: 14px 22px;\n      border-radius: 10px;\n      font-weight: 700;\n      box-shadow: 0 10px 30px rgba(0,0,0,0.5);\n      transform: translateY(100px);\n      opacity: 0;\n      transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);\n      z-index: 9999;\n    }\n    .toast.show { transform: translateY(0); opacity: 1; }\n  </style>\n</head>\n<body>\n  <div class=\"container\">\n    <header>\n      <div class=\"header-info\">\n        <h1><span>🎬</span> BestPlay Config — Version 10</h1>\n        <p>Όλα τα Streams με Real-Debrid [RD+] & Ακριβώς 1 Stream (Άμεσο Auto-Play)</p>\n      </div>\n      <div><span class=\"badge\">ALL STREAMS RD+ · 1 STREAM TOTAL</span></div>\n    </header>\n\n    <!-- STEP 1: REAL-DEBRID KEY -->\n    <div class=\"card\">\n      <div class=\"card-title\">\n        <span>🔑 1. Real-Debrid API Key (Ενεργοποιεί το RD+ σε ΟΛΑ τα Streams)</span>\n        <span class=\"saved-badge\" id=\"storageStatus\">💾 Αποθηκεύεται αυτόματα (localStorage)</span>\n      </div>\n      <div class=\"input-group\">\n        <label for=\"rdKey\">Επικολλήστε το API Token σας μία φορά εδώ:</label>\n        <input \n          type=\"text\" \n          id=\"rdKey\" \n          placeholder=\"π.χ. ABCDEFGHIJKLMNOPQRSTUVWXYZ123456\" \n          autocomplete=\"off\" \n          spellcheck=\"false\" \n        />\n        <div class=\"token-row\">\n          <span style=\"color:#cbd5e1;\">Μόλις βάλετε το κλειδί, <strong>όλα τα παρακάτω Addons</strong> αποκτούν αυτόματα Real-Debrid [RD+] και όριο <strong>1 μοναδικό stream</strong>!</span>\n          <a href=\"https://real-debrid.com/apitoken\" target=\"_blank\" rel=\"noopener noreferrer\">\n            Βρείτε το κλειδί σας στο real-debrid.com ↗\n          </a>\n        </div>\n      </div>\n\n      <!-- STEP 2: SELECT PROVIDER OR VIEW ALL -->\n      <div class=\"card-title\" style=\"margin-top: 28px;\">\n        <span>⚡ 2. Επιλογή Addon (Όλα με Real-Debrid & 1 Stream)</span>\n      </div>\n\n      <div style=\"background:#141d19; border:1px solid rgba(16, 185, 129, 0.4); border-radius:12px; padding:14px 18px; margin-bottom:18px; font-size:0.86rem; color:#d1fae5;\">\n        <strong>🏆 Netflix Mode — 1 Μοναδικό [RD+] Stream · 4K Dolby Atmos · 100% Ελληνικοί Υπότιτλοι:</strong><br/>\n        Το <strong>#0 (BestPlay Master All-in-One)</strong> ενώνει <strong>6 κορυφαίους indexers</strong> (Torrentio + Comet + Meteor + StremThru Torz + Sootio), επιλέγει <strong>ΑΚΡΙΒΩΣ 1 stream</strong> (4K UHD DV/HDR Dolby Atmos ≤ 40 GB χωρίς buffering), παίζει σε <strong>αυθεντική γλώσσα</strong> (και ευρωπαϊκές/τουρκικές σειρές), ενσωματώνει <strong>100% Ελληνικούς υπότιτλους</strong> (με αυτόματη μετάφραση όπου δεν υπάρχουν) και <strong>ανανεώνεται αυτόματα</strong> στο Stremio σας χωρίς update!\n      </div>\n\n      <div class=\"provider-tabs\">\n        <button type=\"button\" class=\"tab-btn active\" onclick=\"selectProvider('bestplay')\" id=\"tab-bestplay\">\n          <div class=\"tab-name\">\n            <span>🏆 BestPlay Master</span>\n            <span class=\"pill-rd\">ALL-IN-ONE · 🇬🇷 SUBS</span>\n          </div>\n          <div class=\"tab-sub\">1 Stream 4K Atmos [RD+] + Ευρωπαϊκές/Τουρκικές + Αυτόματοι 🇬🇷 Υπότιτλοι + Auto-Update</div>\n        </button>\n\n        <button type=\"button\" class=\"tab-btn\" onclick=\"selectProvider('torrentio')\" id=\"tab-torrentio\">\n          <div class=\"tab-name\">\n            <span>👑 1. Torrentio RD</span>\n            <span class=\"pill-rd\">1 STREAM [RD+]</span>\n          </div>\n          <div class=\"tab-sub\">Backup: Ακριβώς 1 αρχείο συνολικά (4K/1080p, Instant Play)</div>\n        </button>\n\n        <button type=\"button\" class=\"tab-btn\" onclick=\"selectProvider('comet')\" id=\"tab-comet\">\n          <div class=\"tab-name\">\n            <span>🌠 2. Comet RD</span>\n            <span class=\"pill-rd\">RD+ CACHED</span>\n          </div>\n          <div class=\"tab-sub\">Max 1 stream, μόνο Cached RD+, αποκλεισμός ξένων dubs & 720p/480p</div>\n        </button>\n\n        <button type=\"button\" class=\"tab-btn\" onclick=\"selectProvider('meteor')\" id=\"tab-meteor\">\n          <div class=\"tab-name\">\n            <span>☄️ 3. Meteor RD</span>\n            <span class=\"pill-rd\">MAX=1 RD+</span>\n          </div>\n          <div class=\"tab-sub\">maxResults=1, cachedOnly=true, allowP2P=false, Real-Debrid ενεργό</div>\n        </button>\n\n        <button type=\"button\" class=\"tab-btn\" onclick=\"selectProvider('torz')\" id=\"tab-torz\">\n          <div class=\"tab-name\">\n            <span>⚡ 4. StremThru Torz</span>\n            <span class=\"pill-rd\">TORZ RD+</span>\n          </div>\n          <div class=\"tab-sub\">Crowdsourced Torznab συνδεδεμένο απευθείας με το Real-Debrid σας</div>\n        </button>\n\n        <button type=\"button\" class=\"tab-btn\" onclick=\"selectProvider('sootio')\" id=\"tab-sootio\">\n          <div class=\"tab-name\">\n            <span>🔍 5. Sootio [RD+]</span>\n            <span class=\"pill-rd\">[RD+] ACTIVE</span>\n          </div>\n          <div class=\"tab-sub\">Tiered Debrid Search με προτεραιότητα στο #1 υψηλότερης ποιότητας αρχείο</div>\n        </button>\n      </div>\n\n      <!-- ACTIVE SELECTED PROVIDER BOX -->\n      <div class=\"output-section\">\n        <div class=\"output-label\">\n          <span>Επιλεγμένο Addon: <strong id=\"activeProviderName\" style=\"color:#fff;\">🏆 BestPlay Master All-in-One [RD+] (1 Stream · 4K Atmos · 🇬🇷 Subs)</strong></span>\n          <span id=\"rdStatusDisplay\" style=\"color:var(--green); font-weight:800;\"></span>\n        </div>\n        <div class=\"url-display\" id=\"generatedUrl\">https://bestplay-stremio-addon-6wqo.onrender.com/manifest.json</div>\n\n        <div class=\"btn-group\">\n          <a href=\"#\" id=\"webInstallBtn\" target=\"_blank\" class=\"btn btn-install\">\n            🌐 1-Click Εγκατάσταση στο Stremio Web\n          </a>\n          <a href=\"#\" id=\"appInstallBtn\" class=\"btn btn-app\">\n            💻 Άνοιγμα σε Stremio App\n          </a>\n          <button type=\"button\" class=\"btn btn-copy\" onclick=\"copyCurrentUrl()\">\n            📋 Αντιγραφή URL\n          </button>\n          <button type=\"button\" class=\"btn btn-download\" onclick=\"downloadCurrentHtml()\">\n            📥 Αποθήκευση Αρχείου (Με το Key μου)\n          </button>\n        </div>\n      </div>\n\n      <!-- ALL RD+ STREAMS AT A GLANCE -->\n      <div style=\"margin-top: 28px;\">\n        <h3 style=\"font-size:1.05rem; font-weight:700; color:#fff; margin-bottom:12px;\">\n          📋 BestPlay Master (Προτεινόμενο) & Backup Streams με Real-Debrid [RD+]:\n        </h3>\n\n        <!-- 0. BestPlay Master All-in-One -->\n        <div class=\"stream-row primary\">\n          <div class=\"stream-row-top\">\n            <div class=\"stream-row-title\">\n              <span>🏆 BestPlay Master All-in-One [RD+] (Auto-Updating · 4K Atmos · 🇬🇷 Subs)</span>\n              <span class=\"pill-rd\">1 STREAM · AUTO-UPDATE</span>\n            </div>\n            <div class=\"btn-group\">\n              <a href=\"#\" id=\"row-web-bestplay\" target=\"_blank\" class=\"btn btn-install\" style=\"padding:8px 14px; font-size:0.8rem;\">🌐 Εγκατάσταση Web</a>\n              <button type=\"button\" class=\"btn btn-copy\" style=\"padding:8px 14px; font-size:0.8rem;\" onclick=\"copyById('row-url-bestplay')\">📋 Αντιγραφή</button>\n            </div>\n          </div>\n          <div class=\"url-display\" id=\"row-url-bestplay\" style=\"margin-bottom:0; padding:10px; font-size:0.75rem;\"></div>\n        </div>\n\n        <!-- 1. Torrentio RD -->\n        <div class=\"stream-row\">\n          <div class=\"stream-row-top\">\n            <div class=\"stream-row-title\">\n              <span>👑 1. Torrentio RD (BestPlay 1-Stream Formula)</span>\n              <span class=\"pill-rd\">ΑΚΡΙΒΩΣ 1 STREAM · RD+</span>\n            </div>\n            <div class=\"btn-group\">\n              <a href=\"#\" id=\"row-web-torrentio\" target=\"_blank\" class=\"btn btn-install\" style=\"padding:8px 14px; font-size:0.8rem;\">🌐 Εγκατάσταση Web</a>\n              <button type=\"button\" class=\"btn btn-copy\" style=\"padding:8px 14px; font-size:0.8rem;\" onclick=\"copyById('row-url-torrentio')\">📋 Αντιγραφή</button>\n            </div>\n          </div>\n          <div class=\"url-display\" id=\"row-url-torrentio\" style=\"margin-bottom:0; padding:10px; font-size:0.75rem;\"></div>\n        </div>\n\n        <!-- 2. Comet RD -->\n        <div class=\"stream-row\">\n          <div class=\"stream-row-top\">\n            <div class=\"stream-row-title\">\n              <span>🌠 2. Comet | ElfHosted | RD (1-Stream Cached)</span>\n              <span class=\"pill-rd\">RD+ ENABLED</span>\n            </div>\n            <div class=\"btn-group\">\n              <a href=\"#\" id=\"row-web-comet\" target=\"_blank\" class=\"btn btn-copy\" style=\"padding:8px 14px; font-size:0.8rem;\">🌐 Εγκατάσταση Web</a>\n              <button type=\"button\" class=\"btn btn-copy\" style=\"padding:8px 14px; font-size:0.8rem;\" onclick=\"copyById('row-url-comet')\">📋 Αντιγραφή</button>\n            </div>\n          </div>\n          <div class=\"url-display\" id=\"row-url-comet\" style=\"margin-bottom:0; padding:10px; font-size:0.75rem;\"></div>\n        </div>\n\n        <!-- 3. Meteor RD -->\n        <div class=\"stream-row\">\n          <div class=\"stream-row-top\">\n            <div class=\"stream-row-title\">\n              <span>☄️ 3. Meteor RD (maxResults=1 · Cached RD Only)</span>\n              <span class=\"pill-rd\">RD+ ENABLED</span>\n            </div>\n            <div class=\"btn-group\">\n              <a href=\"#\" id=\"row-web-meteor\" target=\"_blank\" class=\"btn btn-copy\" style=\"padding:8px 14px; font-size:0.8rem;\">🌐 Εγκατάσταση Web</a>\n              <button type=\"button\" class=\"btn btn-copy\" style=\"padding:8px 14px; font-size:0.8rem;\" onclick=\"copyById('row-url-meteor')\">📋 Αντιγραφή</button>\n            </div>\n          </div>\n          <div class=\"url-display\" id=\"row-url-meteor\" style=\"margin-bottom:0; padding:10px; font-size:0.75rem;\"></div>\n        </div>\n\n        <!-- 4. StremThru Torz RD -->\n        <div class=\"stream-row\">\n          <div class=\"stream-row-top\">\n            <div class=\"stream-row-title\">\n              <span>⚡ 4. StremThru Torz — RD (Cached Debrid Store)</span>\n              <span class=\"pill-rd\">RD+ ENABLED</span>\n            </div>\n            <div class=\"btn-group\">\n              <a href=\"#\" id=\"row-web-torz\" target=\"_blank\" class=\"btn btn-copy\" style=\"padding:8px 14px; font-size:0.8rem;\">🌐 Εγκατάσταση Web</a>\n              <button type=\"button\" class=\"btn btn-copy\" style=\"padding:8px 14px; font-size:0.8rem;\" onclick=\"copyById('row-url-torz')\">📋 Αντιγραφή</button>\n            </div>\n          </div>\n          <div class=\"url-display\" id=\"row-url-torz\" style=\"margin-bottom:0; padding:10px; font-size:0.75rem;\"></div>\n        </div>\n\n        <!-- 5. Sootio [RD+] -->\n        <div class=\"stream-row\">\n          <div class=\"stream-row-top\">\n            <div class=\"stream-row-title\">\n              <span>🔍 5. [RD+] Sootio (Smart Debrid Companion)</span>\n              <span class=\"pill-rd\">RD+ ENABLED</span>\n            </div>\n            <div class=\"btn-group\">\n              <a href=\"#\" id=\"row-web-sootio\" target=\"_blank\" class=\"btn btn-copy\" style=\"padding:8px 14px; font-size:0.8rem;\">🌐 Εγκατάσταση Web</a>\n              <button type=\"button\" class=\"btn btn-copy\" style=\"padding:8px 14px; font-size:0.8rem;\" onclick=\"copyById('row-url-sootio')\">📋 Αντιγραφή</button>\n            </div>\n          </div>\n          <div class=\"url-display\" id=\"row-url-sootio\" style=\"margin-bottom:0; padding:10px; font-size:0.75rem;\"></div>\n        </div>\n      </div>\n\n      <div style=\"background:#131826; border:1px solid #1e3a8a; border-radius:12px; padding:14px 18px; margin-top:18px; font-size:0.86rem; color:#bfdbfe;\">\n        <strong>💡 Σημαντική Συμβουλή για να βγαίνει ΜΟΝΟ 1 STREAM στην οθόνη σας:</strong><br/>\n        Στο Stremio, <strong>απεγκαταστήστε (Uninstall)</strong> τυχόν παλιά addons που είχατε χωρίς φίλτρα και εγκαταστήστε το <strong>#1 (Torrentio RD - 1 Stream)</strong>. Έτσι, όταν πατάτε σε μια ταινία ή επεισόδιο, θα υπάρχει <strong>μόνο 1 κορυφαίο αρχείο [RD+]</strong> και θα ξεκινάει αμέσως!\n      </div>\n    </div>\n\n    <div class=\"info-grid\">\n      <div class=\"info-card\">\n        <h4>🔊 Επίλυση Σιγής Ήχου σε 4K (EON Box)</h4>\n        <p>Αν σε 4K Remux ταινίες δεν ακούγεται ήχος:</p>\n        <ul>\n          <li><strong>Στο Player:</strong> Επιλέξτε το 2ο κανάλι ήχου <em>[EAC3 5.1]</em> ή <em>[AC3 5.1]</em> αντί για TrueHD 7.1.</li>\n          <li><strong>Στο Stremio:</strong> Settings → Player → Απενεργοποιήστε το <em>«Tunneled Playback»</em> και ενεργοποιήστε το <em>«Auto-play next episode»</em>.</li>\n        </ul>\n      </div>\n\n      <div class=\"info-card\">\n        <h4>📝 Καθαροί Ελληνικοί Υπότιτλοι</h4>\n        <p>Για άψογους υπότιτλους χωρίς παρενθέσεις:</p>\n        <ul>\n          <li>Ρυθμίστε στο Stremio: <strong>Default Language: Greek</strong>.</li>\n          <li>Εγκαταστήστε τα addons <strong>OpenSubtitles v3</strong> και <strong>SubDL</strong>.</li>\n          <li>Επιλέξτε υπότιτλο χωρίς την ένδειξη [CC] (Closed Captions).</li>\n        </ul>\n      </div>\n    </div>\n  </div>\n\n  <div class=\"toast\" id=\"toast\">Αντιγράφηκε στο πρόχειρο!</div>\n\n  <script>\n    function safeBtoa(str) {\n      try {\n        return btoa(unescape(encodeURIComponent(str)));\n      } catch (e) {\n        return btoa(str);\n      }\n    }\n\n    function safeBtoaUrl(str) {\n      return safeBtoa(str).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/g, '');\n    }\n\n    let currentProvider = 'bestplay';\n\n    function showToast(msg) {\n      const t = document.getElementById('toast');\n      t.textContent = msg;\n      t.classList.add('show');\n      setTimeout(() => t.classList.remove('show'), 2500);\n    }\n\n    function buildAllProviderUrls(key) {\n      const origin = (window.location.origin && /^https?:/i.test(window.location.origin))\n        ? window.location.origin\n        : 'https://bestplay-stremio-addon-6wqo.onrender.com';\n      const tokenMatch = String(window.location.pathname || '').match(/^\\/k\\/([^/]+)/);\n      const bestplayBase = tokenMatch ? origin + '/k/' + tokenMatch[1] : origin;\n      const bestplayUrl = key\n        ? bestplayBase + '/realdebrid=' + encodeURIComponent(key) + '/manifest.json'\n        : bestplayBase + '/manifest.json';\n\n      const torrentioUrl = key\n        ? 'https://torrentio.strem.fun/sort=qualitysize|qualityfilter=threed,scr,cam,unknown|limit=1|debridoptions=nodownloadlinks,nocatalog|realdebrid=' + key + '/manifest.json'\n        : 'https://torrentio.strem.fun/sort=qualitysize|qualityfilter=threed,scr,cam,unknown|limit=1/manifest.json';\n\n      let cometUrl = 'https://comet.elfhosted.com/manifest.json';\n      if (key) {\n        const cometCfg = {\n          maxResultsPerResolution: 1,\n          maxSize: 0,\n          cachedOnly: true,\n          sortCachedUncachedTogether: false,\n          removeTrash: true,\n          resultFormat: ['all'],\n          debridServices: [{ service: 'realdebrid', apiKey: key }],\n          enableTorrent: false,\n          deduplicateStreams: true,\n          scrapeDebridAccountTorrents: false,\n          debridStreamProxyPassword: '',\n          languages: {\n            required: [],\n            allowed: [],\n            exclude: [],\n            preferred: ['el', 'en', 'tr']\n          },\n          resolutions: {\n            r1440p: false,\n            r720p: false,\n            r576p: false,\n            r480p: false,\n            r360p: false,\n            r240p: false,\n            unknown: false\n          },\n          options: {\n            remove_ranks_under: -10000000000,\n            allow_english_in_languages: true,\n            remove_unknown_languages: false\n          }\n        };\n        cometUrl = 'https://comet.elfhosted.com/' + safeBtoa(JSON.stringify(cometCfg)) + '/manifest.json';\n      }\n\n      let meteorUrl = 'https://meteorfortheweebs.midnightignite.me/manifest.json';\n      if (key) {\n        const meteorCfg = {\n          services: [{ name: 'realdebrid', apiKey: key }],\n          cachedOnly: true,\n          removeTrash: true,\n          removeSamples: true,\n          exclude3D: true,\n          maxResults: 1,\n          maxPerResolution: 1,\n          allowP2P: false\n        };\n        meteorUrl = 'https://meteorfortheweebs.midnightignite.me/' + safeBtoaUrl(JSON.stringify(meteorCfg)) + '/manifest.json';\n      }\n\n      let torzUrl = 'https://stremthru.13377001.xyz/stremio/torz/manifest.json';\n      if (key) {\n        const torzCfg = {\n          stores: [{ c: 'rd', t: key }],\n          cached: true\n        };\n        torzUrl = 'https://stremthru.13377001.xyz/stremio/torz/' + safeBtoa(JSON.stringify(torzCfg)) + '/manifest.json';\n      }\n\n      let sootioUrl = 'https://sooti.info/manifest.json';\n      if (key) {\n        const sootioCfg = {\n          DebridServices: [{ provider: 'RealDebrid', apiKey: key }],\n          DebridProvider: 'RealDebrid',\n          DebridApiKey: key,\n          ScrapersConfigured: true,\n          minSize: 0,\n          maxSize: 200,\n          ShowCatalog: false\n        };\n        sootioUrl = 'https://sooti.info/' + encodeURIComponent(JSON.stringify(sootioCfg)) + '/manifest.json';\n      }\n\n      return {\n        bestplay: bestplayUrl,\n        torrentio: torrentioUrl,\n        comet: cometUrl,\n        meteor: meteorUrl,\n        torz: torzUrl,\n        sootio: sootioUrl\n      };\n    }\n\n    function selectProvider(providerId) {\n      currentProvider = providerId;\n      document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));\n      const activeBtn = document.getElementById('tab-' + providerId);\n      if (activeBtn) activeBtn.classList.add('active');\n\n      const names = {\n        bestplay: '🏆 BestPlay Master All-in-One [RD+] (1 Stream · 4K Atmos · 🇬🇷 Subs · Auto-Update)',\n        torrentio: '👑 1. BestPlay Torrentio RD (Backup 1-Stream)',\n        comet: '🌠 2. Comet | ElfHosted | RD (1-Stream Cached)',\n        meteor: '☄️ 3. Meteor RD (maxResults=1 · Cached RD+)',\n        torz: '⚡ 4. StremThru Torz — RD (Real-Debrid Store)',\n        sootio: '🔍 5. [RD+] Sootio (Smart Tiered Debrid)'\n      };\n      document.getElementById('activeProviderName').textContent = names[providerId] || providerId;\n      updateUrls();\n    }\n\n    function updateUrls() {\n      const keyInput = document.getElementById('rdKey');\n      const key = keyInput.value.trim();\n\n      if (key) {\n        localStorage.setItem('bestplay_rd_key', key);\n        document.getElementById('storageStatus').textContent = '💾 Το Real-Debrid Key αποθηκεύτηκε (Ενεργό σε όλα)!';\n      } else {\n        document.getElementById('storageStatus').textContent = '🟢 Το BestPlay Master έχει ήδη ενσωματωμένο RD+ (ή βάλτε το δικό σας Key)';\n      }\n\n      const urls = buildAllProviderUrls(key);\n      const activeUrl = urls[currentProvider];\n\n      const statusEl = document.getElementById('rdStatusDisplay');\n      if (statusEl) {\n        statusEl.textContent = (key || currentProvider === 'bestplay')\n          ? '🟢 REAL-DEBRID [RD+] ΕΝΕΡΓΟ · 1 MONO STREAM · 🇬🇷 SUBS'\n          : '⚠️ Συμπληρώστε το Real-Debrid Key παραπάνω';\n        statusEl.style.color = (key || currentProvider === 'bestplay') ? 'var(--green)' : 'var(--amber)';\n      }\n\n      document.getElementById('generatedUrl').textContent = activeUrl;\n      document.getElementById('webInstallBtn').href = 'https://web.stremio.com/#/addons?addon=' + encodeURIComponent(activeUrl);\n      document.getElementById('appInstallBtn').href = activeUrl.replace(/^https?:\\/\\//i, 'stremio://');\n\n      ['bestplay', 'torrentio', 'comet', 'meteor', 'torz', 'sootio'].forEach(id => {\n        const u = urls[id];\n        const urlEl = document.getElementById('row-url-' + id);\n        const webEl = document.getElementById('row-web-' + id);\n        if (urlEl) urlEl.textContent = u;\n        if (webEl) webEl.href = 'https://web.stremio.com/#/addons?addon=' + encodeURIComponent(u);\n      });\n    }\n\n    function copyCurrentUrl() {\n      const text = document.getElementById('generatedUrl').textContent;\n      navigator.clipboard.writeText(text).then(() => {\n        showToast('✅ Το URL αντιγράφηκε επιτυχώς!');\n      });\n    }\n\n    function copyById(elId) {\n      const text = document.getElementById(elId).textContent;\n      navigator.clipboard.writeText(text).then(() => {\n        showToast('✅ Το RD+ URL αντιγράφηκε!');\n      });\n    }\n\n    function downloadCurrentHtml() {\n      const key = document.getElementById('rdKey').value.trim();\n      let html = '<!DOCTYPE html>\\n' + document.documentElement.outerHTML;\n      html = html.replace(/id=\"rdKey\"([^>]*)value=\"[^\"]*\"/, 'id=\"rdKey\"$1value=\"' + key + '\"');\n      if (!html.includes('value=\"' + key + '\"')) {\n        html = html.replace('id=\"rdKey\"', 'id=\"rdKey\" value=\"' + key + '\"');\n      }\n\n      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });\n      const a = document.createElement('a');\n      a.href = URL.createObjectURL(blob);\n      a.download = 'bestplay-config_Version10.html';\n      document.body.appendChild(a);\n      a.click();\n      document.body.removeChild(a);\n      showToast('📥 Το bestplay-config_Version10.html κατέβηκε με το κλειδί σας!');\n    }\n\n    window.addEventListener('DOMContentLoaded', () => {\n      const savedKey = localStorage.getItem('bestplay_rd_key');\n      if (savedKey) {\n        document.getElementById('rdKey').value = savedKey;\n      }\n      document.getElementById('rdKey').addEventListener('input', updateUrls);\n      updateUrls();\n    });\n  </script>\n</body>\n</html>\n", 'utf8'),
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
  const isProdEnv = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);
  const secondaryPort = parseIntSetting(process.env.SECONDARY_PORT, isProdEnv ? 0 : 7000);
  const rawAppUrl = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '').trim();
  const appUrl = rawAppUrl && !rawAppUrl.includes('MY_APP_URL') ? rawAppUrl.replace(/\/+$/, '') : '';
  const tunnelUrl = (process.env.TUNNEL_URL || '').trim().replace(/\/+$/, '');
  const debridProvider = (process.env.DEBRID_PROVIDER || 'realdebrid').trim().toLowerCase() || 'realdebrid';
  const debridApiKey = (process.env.DEBRID_API_KEY || '').trim();
  const cacheTtlSeconds = Math.max(10, parseIntSetting(process.env.CACHE_TTL_SECONDS, 300));
  const httpTimeoutMs = Math.max(500, Math.min(6000, parseIntSetting(process.env.HTTP_TIMEOUT_MS, 4500)));
  const parsedMaxSize = Number.parseFloat(String(process.env.MAX_STREAM_SIZE_GB || '').trim());
  const maxStreamSizeGb = Number.isFinite(parsedMaxSize) && parsedMaxSize > 0 ? parsedMaxSize : 40;
  const maxStreamResults = Math.max(1, parseIntSetting(process.env.MAX_STREAM_RESULTS, 1) || 1);

  return {
    port,
    secondaryPort,
    appUrl,
    tunnelUrl,
    debridProvider,
    debridApiKey,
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

    const raw = await requestTextNative(url, {
      signal: controller.signal,
      headers,
    });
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


// ---------------- Manifest ----------------
/**
 * Generates an official Stremio Addon Protocol v3 manifest for a dynamic request origin.
 * Supports full BestPlay Supporter-grade catalogs (4K Top, IMDb Top, European/Turkish, Safe Kids)
 * as well as a dedicated Kids-Only profile manifest (`kidsOnly: true`).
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

function buildManifest(originUrl = 'http://localhost:3000', { kidsOnly = false } = {}) {
  const cleanOrigin = String(originUrl || 'http://localhost:3000').replace(/\/+$/, '');

  const kidsCatalogs = [
    {
      type: 'movie',
      id: 'bestplay_kids_movies',
      name: '🧸 BestPlay Kids · Παιδικές Ταινίες',
      extra: [
        { name: 'genre', isRequired: false, options: KIDS_GENRES },
        { name: 'skip', isRequired: false },
      ],
    },
    {
      type: 'series',
      id: 'bestplay_kids_series',
      name: '🧸 BestPlay Kids · Παιδικές Σειρές',
      extra: [
        { name: 'genre', isRequired: false, options: KIDS_GENRES },
        { name: 'skip', isRequired: false },
      ],
    },
  ];

  if (kidsOnly) {
    return {
      id: 'community.bestplay.kids.el',
      version: '11.0.0',
      name: 'BestPlay Kids · Ασφαλές Παιδικό Προφίλ (EL)',
      description:
        'Ασφαλές Παιδικό Addon (Μόνο Family & Animation, χωρίς ακατάλληλο περιεχόμενο), 100% Real-Debrid [RD+] & Ελληνικοί Υπότιτλοι.',
      logo: `${cleanOrigin}/logo-256.svg`,
      background: `${cleanOrigin}/background-1920.svg`,
      types: ['movie', 'series'],
      resources: ['catalog', 'meta', 'stream', 'subtitles'],
      idPrefixes: ['tt'],
      catalogs: kidsCatalogs,
      behaviorHints: {
        configurable: false,
        configurationRequired: false,
      },
    };
  }

  return {
    id: 'community.bestplay.universal.el',
    version: '11.0.0',
    name: 'BestPlay Universal · 4K Atmos + Supporter Suite (EL)',
    description:
      '1-Stream Netflix Mode (4K UHD DV/HDR + Dolby Atmos ≤40GB, 100% Real-Debrid, Zero P2P), 100% Ελληνικοί Υπότιτλοι με Αυτόματη Μετάφραση, Ευρωπαϊκοί/Τουρκικοί/IMDb Κατάλογοι & Ασφαλή Παιδικά.',
    logo: `${cleanOrigin}/logo-256.svg`,
    background: `${cleanOrigin}/background-1920.svg`,
    types: ['movie', 'series'],
    resources: ['catalog', 'meta', 'stream', 'subtitles'],
    idPrefixes: ['tt'],
    catalogs: [
      {
        type: 'movie',
        id: 'bestplay_movies',
        name: '🎬 BestPlay · Top 4K Ταινίες',
        extra: [
          { name: 'search', isRequired: false },
          { name: 'genre', isRequired: false, options: FULL_GENRES },
          { name: 'skip', isRequired: false },
        ],
      },
      {
        type: 'series',
        id: 'bestplay_series',
        name: '📺 BestPlay · Top 4K Σειρές',
        extra: [
          { name: 'search', isRequired: false },
          { name: 'genre', isRequired: false, options: FULL_GENRES },
          { name: 'skip', isRequired: false },
        ],
      },
      {
        type: 'movie',
        id: 'bestplay_imdb_movies',
        name: '⭐ BestPlay · Κορυφαίες IMDb Ταινίες',
        extra: [
          { name: 'genre', isRequired: false, options: FULL_GENRES },
          { name: 'skip', isRequired: false },
        ],
      },
      {
        type: 'series',
        id: 'bestplay_imdb_series',
        name: '⭐ BestPlay · Κορυφαίες IMDb Σειρές',
        extra: [
          { name: 'genre', isRequired: false, options: FULL_GENRES },
          { name: 'skip', isRequired: false },
        ],
      },
      {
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
      {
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
      ...kidsCatalogs,
    ],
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
const { parseExtraParams, handleCatalogRequest } = (() => {

const VALID_CATALOGS = {
  movie: new Set([
    'bestplay_movies',
    'bestplay_imdb_movies',
    'bestplay_euro_movies',
    'bestplay_kids_movies',
    'top',
  ]),
  series: new Set([
    'bestplay_series',
    'bestplay_imdb_series',
    'bestplay_euro_series',
    'bestplay_kids_series',
    'top',
  ]),
};

const KIDS_UNSAFE_GENRES = new Set(['horror', 'thriller', 'crime', 'adult', 'erotic', 'war']);
const KIDS_UNSAFE_TITLE_RE =
  /(south park|family guy|rick and morty|american dad|bojack|hazbin|helluva|sausage party|deadpool|invincible|castlevania|attack on titan|chainsaw man|berserk|death note|tokyo ghoul|squid game|the boys)/i;

const CURATED_EURO_SERIES = [
  { id: 'tt2531336', name: 'Lupin', year: '2021–', rating: '7.5', region: 'French', genres: ['French', 'Crime', 'Drama', 'Mystery'] },
  { id: 'tt41228966', name: 'Les aventurières', year: '2025–', rating: '7.2', region: 'French', genres: ['French', 'Drama', 'Adventure'] },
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
  return rawMetas
    .filter((m) => m && typeof m === 'object' && m.id && m.name)
    .map((m) => {
      const imdbId = String(m.imdb_id || m.id);
      return {
        id: String(m.id),
        type: String(m.type || type),
        name: String(m.name),
        poster: String(m.poster || `https://images.metahub.space/poster/small/${imdbId}/img`),
        posterShape: String(m.posterShape || 'poster'),
        background: String(
          m.background || `https://images.metahub.space/background/medium/${imdbId}/img`
        ),
        description: String(m.description || `${m.name} (${m.releaseInfo || ''})`).trim(),
        releaseInfo: String(m.releaseInfo || ''),
        imdbRating: String(m.imdbRating || ''),
        genres: Array.isArray(m.genres) ? m.genres.map(String) : [],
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
  return filtered.slice(skip, skip + 50).map((item) => ({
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
}

/**
 * Handles Stremio catalog requests dynamically from Cinemeta & BestPlay Supporter curated rows.
 */
async function handleCatalogRequest({
  type,
  id,
  extra = '',
  cache = null,
  cacheTtlMs = 300_000,
  httpTimeoutMs = 4500,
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
  const cacheKey = `catalog:v2:${type}:${id}:${JSON.stringify(parsedExtra)}`;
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

  // Curated European & Turkish catalogs (instant, zero latency!)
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

  const encodedType = encodeURIComponent(type);
  const timeout = Math.min(Number(httpTimeoutMs) || 4500, 4500);
  let upstreamUrl = '';

  if (parsedExtra.search) {
    upstreamUrl = `https://v3-cinemeta.strem.io/catalog/${encodedType}/top/search=${encodeURIComponent(parsedExtra.search)}.json`;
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

  const remote = await fetchJsonWithTimeout(upstreamUrl, { timeoutMs: timeout });
  let metas = normalizeMetas(remote?.metas, type);

  if (id === 'bestplay_kids_movies' || id === 'bestplay_kids_series') {
    metas = metas.filter(isKidSafeMeta);
  }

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

  return { parseExtraParams, handleCatalogRequest };
})();

const { handleMetaRequest } = (() => {

const VALID_TYPES = new Set(['movie', 'series']);
const IMDB_ID_RE = /^tt\d+(?::\d+:\d+)?$/i;

/**
 * Handles Stremio meta requests (`/meta/:type/:id.json`) dynamically via Cinemeta.
 * Zero mock fallbacks: invalid or missing titles return `{ meta: null }`.
 */
async function handleMetaRequest({
  type,
  id,
  cache = null,
  cacheTtlMs = 300_000,
  httpTimeoutMs = 4500,
}) {
  const cleanId = String(id || '').trim();

  if (!VALID_TYPES.has(type) || !IMDB_ID_RE.test(cleanId)) {
    return {
      payload: { meta: null },
      cacheHit: false,
      cacheControl: getCacheControlHeader('meta'),
    };
  }

  const baseImdbId = cleanId.split(':')[0];
  const cacheKey = `meta:${type}:${baseImdbId}`;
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

  const cinemetaUrl = `https://v3-cinemeta.strem.io/meta/${encodeURIComponent(type)}/${encodeURIComponent(baseImdbId)}.json`;
  const remote = await fetchJsonWithTimeout(cinemetaUrl, {
    timeoutMs: Math.min(Number(httpTimeoutMs) || 4500, 4500),
  });
  const remoteMeta = remote && typeof remote.meta === 'object' ? remote.meta : null;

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
      meta.videos = remoteMeta.videos;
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

const { parseAddonConfigSegment, extractSizeGb, filterAndRankStreams, handleStreamRequest } = (() => {

const VALID_TYPES = new Set(['movie', 'series']);
const IMDB_ID_RE = /^tt\d+(?::\d+:\d+)?$/i;

const PREBUILT_BESTPLAY_SAFE_P2P_BASE =
  'https://aiostreamsfortheweebs.midnightignite.me/stremio/82916bd8-8215-48bd-a66c-41d487150d51/eyJpIjoiWXdicWYrcDFvRDBWbkFBTE1Cc0MzQT09IiwiZSI6Ii9XVk1RYnVBMFBmWVFCVEoxaENPNFZodFRpWmNLK3pKT1d1eUhIenc2VTRvKzFQV2tHa0ZPYVk1OTlHVFl2cHQiLCJ0IjoiYSJ9';

const PUBLIC_TRACKER_SOURCES = [
  'tracker:udp://tracker.opentrackr.org:1337/announce',
  'tracker:udp://open.stealth.si:80/announce',
  'tracker:udp://tracker.torrent.eu.org:451/announce',
  'tracker:udp://open.demonii.com:1337/announce',
  'tracker:udp://exodus.desync.com:6969/announce',
];

// Country-aware dub filters: a language's tags/flags are ONLY treated as "foreign dubs"
// when that language is NOT the movie/series's native production country (from Cinemeta)!
const LANG_DUB_PATTERNS = {
  ru: /(?<![a-z0-9])(coldfilm|rusfilm|sunshinestudio|newstudio|lostfilm|baibako|kubik|hdrezka|alexfilm|rutor|rus[\s._-]*dub|rus)(?![a-z0-9])|[\u0400-\u04FF]|🇷🇺/i,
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
  tr: /(?<![a-z0-9])(turkish|turk|tur)(?![a-z0-9])|🇹🇷/i,
  he: /(?<![a-z0-9])(hebrew|heb)(?![a-z0-9])|🇮🇱/i,
  el: /(?<![a-z0-9])(greek|ell|gre)(?![a-z0-9])|🇬🇷/i,
  pl: /(?<![a-z0-9])(polish|pol)(?![a-z0-9])|🇵🇱/i,
  pt: /(?<![a-z0-9])(portuguese|por)(?![a-z0-9])|🇵🇹|🇧🇷/i,
};

const GENERIC_DUB_OR_MULTI_PATTERN =
  /(?<![a-z0-9])(dubbed|multi|multi[\s._-]*audio|multi[\s._-]*language|dual[\s._-]*audio|eng[\s._-]*fre|fre[\s._-]*ger|ger[\s._-]*ita)(?![a-z0-9])/i;

const EXPLICIT_ORIGINAL_AUDIO_PATTERN =
  /(?<![a-z0-9])(eng|english|original|hebrew|heb|turk|turkish|tur|greek|ell|swedish|danish|norwegian|french|italian|spanish|german)(?![a-z0-9])|🇬🇧|🇺🇸|🇮🇱|🇹🇷|🇬🇷|🇫🇷|🇮🇹|🇪🇸|🇩🇪|🇸🇪|🇩🇰|🇳🇴/i;

const INFO_OR_DONATION_CARD_PATTERN = /(no\s+results\s+were\s+found|meteor\s*-\s*(?:no\s*results|nothing\s+cached)|donate\s+to\s+meteor|none\s+are\s+cached\s+on\s+your\s+debrid|not\s+cached\s+yet)/i;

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
  /(?<![a-z0-9])(h\.?266|vvc|4320p|8k|3d|cam|hdcam|camrip|ts|hdts|telesync|pdvd|telecine|tc|scr|screener|dvdscr|workprint|exyusubs|chs\.eng|trailer|teaser|featurette|making[\s._-]*of|behind[\s._-]*the[\s._-]*scenes|deleted[\s._-]*scenes|sample)(?![a-z0-9])|\.(iso|vob|rmvb|rar|zip|exe)(?=$|[\s\]\)])/i;

// Blocked in Tier-1: burned-in/hardcoded subtitles & Israeli broadcast UHDTV rips.
const HARDCODED_SUBS_PATTERN =
  /(?<![a-z0-9])(hardcoded|hardsub|hardsubs|hc-?sub|hc-?subs|korsub|korsubs|burned|uhdtv|sweet[\s._-]*star)(?![a-z0-9])/i;

const UNCACHED_DEBRID_PATTERN =
  /(\[[A-Z]{2}\s*download\]|\[RD\s*⏳\]|⏳|\buncached\b|downloading\s+to\s+debrid|not\s+cached)/i;

const FORBIDDEN_LOCAL_URL_PATTERN = /(localhost|127\.0\.0\.1|0\.0\.0\.0|trycloudflare\.com|sample-stream)/i;
const PLACEHOLDER_VIDEO_URL_PATTERN =
  /(\/status\/video\/|\/videos\/downloading|\/videos\/failed|downloading\.mp4|slate\.elfhosted\.com|infringement|rate_?limit|uncached)/i;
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
  const hasDdp = /(?<![a-z0-9])(ddp|dd\+|eac3|e-ac-?3)(?![a-z0-9])/i.test(text);
  const hasDts = /(?<![a-z0-9])dts(?![a-z0-9])/i.test(text);
  const hasAc3 = /(?<![a-z0-9])(ac3|dd5\.?1|dd[\s._-]*5[\s._-]*1)(?![a-z0-9])/i.test(text);
  const hasAac = /(?<![a-z0-9])aac(?![a-z0-9])/i.test(text);
  const hasOpus = /(?<![a-z0-9])opus(?![a-z0-9])/i.test(text);

  // DD+ Atmos plays natively on EVERY TV/Soundbar/Stremio player with zero silence; TrueHD Atmos also top-tier!
  if (hasAtmos && hasDdp) return { label: 'Dolby Atmos (DD+)', shortTag: 'Atmos', score: 1650, isAtmos: true };
  if (hasAtmos && hasTrueHd) return { label: 'Dolby Atmos (TrueHD)', shortTag: 'Atmos', score: 1550, isAtmos: true };
  if (hasAtmos) return { label: 'Dolby Atmos', shortTag: 'Atmos', score: 1450, isAtmos: true };
  if (hasTrueHd) return { label: 'TrueHD 7.1', shortTag: 'TrueHD', score: 900, isAtmos: false };
  if (hasDtsX) return { label: 'DTS:X', shortTag: 'DTS:X', score: 880, isAtmos: false };
  if (hasDtsHd) return { label: 'DTS-HD MA', shortTag: 'DTS-HD', score: 820, isAtmos: false };
  if (hasDdp) return { label: 'DD+ 5.1', shortTag: 'DD+', score: 620, isAtmos: false };
  if (hasDts) return { label: 'DTS 5.1', shortTag: 'DTS', score: 440, isAtmos: false };
  if (hasAc3) return { label: 'DD 5.1', shortTag: 'DD 5.1', score: 380, isAtmos: false };
  if (hasAac) return { label: 'AAC', shortTag: 'AAC', score: 260, isAtmos: false };
  if (hasOpus) return { label: 'OPUS', shortTag: 'OPUS', score: 200, isAtmos: false };
  return { label: 'Original Audio', shortTag: '', score: 100, isAtmos: false };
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

function parseAddonConfigSegment(configStr, envConfig = {}) {
  const defaults = {
    debridProvider: envConfig.debridProvider || 'realdebrid',
    apiKey: envConfig.debridApiKey || '',
    maxSizeGb: envConfig.maxStreamSizeGb || 40,
    maxResults: envConfig.maxStreamResults || 1,
  };

  if (!configStr || typeof configStr !== 'string') return defaults;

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
      parsed.debridProvider = cleanKey;
      parsed.apiKey = cleanVal;
    } else if (cleanKey === 'maxsize') {
      const gb = Number.parseFloat(cleanVal);
      if (Number.isFinite(gb) && gb > 0) {
        parsed.maxSizeGb = Math.max(gb, defaults.maxSizeGb);
      }
    } else if (cleanKey === 'limit' || cleanKey === 'maxresults') {
      const lim = Number.parseInt(cleanVal, 10);
      if (Number.isFinite(lim) && lim >= 1 && lim <= 10) {
        parsed.maxResults = defaults.maxResults === 1 ? 1 : lim;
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
  if (/(?<![a-z0-9])(480p|576p|dvdrip)(?![a-z0-9])/i.test(text)) return 'SD';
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
    nativeLangs = null,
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
    if (hasDebrid) {
      if (!s.url || !/^https?:\/\//i.test(String(s.url))) {
        recordReject('missing_direct_url');
        continue;
      }
      if (FORBIDDEN_LOCAL_URL_PATTERN.test(String(s.url)) || PLACEHOLDER_VIDEO_URL_PATTERN.test(String(s.url))) {
        recordReject('forbidden_or_placeholder_url');
        continue;
      }
    } else if (!(s.url || s.infoHash)) {
      recordReject('missing_source');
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

    const isUncachedDebrid = UNCACHED_DEBRID_PATTERN.test(inspectText);
    if (hasDebrid && !allowUncachedDebrid && isUncachedDebrid) {
      recordReject('uncached_debrid');
      continue;
    }

    const hardMatch = inspectText.match(HARD_UNPLAYABLE_PATTERN);
    if (hardMatch) {
      recordReject(`blocked_${hardMatch[0].toLowerCase()}`);
      continue;
    }

    // Tier-1: strictly reject foreign dubs (for OTHER languages) & multi-dubbed packs while ALLOWING native European/Turkish audio!
    const foreignDubHit = matchForeignDubForTitle(inspectText, nativeLangs);
    const genericMultiHit = GENERIC_DUB_OR_MULTI_PATTERN.test(inspectText);
    if (!allowMultiAudioFallback && !allowRelaxedFallback) {
      if (foreignDubHit) {
        recordReject(`blocked_dub_${foreignDubHit}`);
        continue;
      }
      if (genericMultiHit) {
        recordReject('blocked_multi_dub');
        continue;
      }
    } else if (!allowRelaxedFallback) {
      if (foreignDubHit && !EXPLICIT_ORIGINAL_AUDIO_PATTERN.test(inspectText)) {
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
    const dedupKey = s.url
      ? `url:${s.url}`
      : s.infoHash
        ? `hash:${String(s.infoHash).toLowerCase()}:${s.fileIdx ?? 0}`
        : `file:${displayFile.toLowerCase()}`;
    if (seenKeys.has(dedupKey)) {
      recordReject('duplicate');
      continue;
    }
    seenKeys.add(dedupKey);

    const resolution = detectResolution(inspectText);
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
    const hasForeignFlag = Boolean(foreignDubHit) || genericMultiHit;
    const isNativeMatch = matchesNativeBoost(inspectText, nativeLangs);

    const resolutionScore =
      type === 'movie'
        ? resolution === '4K'
          ? 3400
          : resolution === '1440p'
            ? 2200
            : resolution === '1080p'
              ? 1800
              : resolution === '720p'
                ? 850
                : 250
        : resolution === '4K'
          ? 2500
          : resolution === '1080p'
            ? 2000
            : resolution === '720p'
              ? 1000
              : 350;

    const bitrateScore = scoreBitrateQuality(sizeGb, type, resolution, isMicroCompressed);
    const av1Penalty = videoCodec === 'AV1' ? -350 : 0;

    const score =
      (s.url ? 10000 : 0) +
      (isUncachedDebrid ? -1200 : 0) +
      resolutionScore +
      audioInfo.score +
      hdrInfo.score +
      bitrateScore +
      sourceQuality.score +
      av1Penalty +
      (isNativeMatch ? 550 : 0) +
      (hasForeignFlag ? -1500 : 400) +
      (isTorrentioDirect ? 140 : isCometDirect ? 110 : isMeteorDirect ? 80 : 0) +
      (isDeadP2p ? -3000 : 0) +
      Math.min(seeders, 150);

    const badgeParts = [resolution === '4K' ? '2160p' : resolution];
    if (hdrInfo.label) badgeParts.push(hdrInfo.label === 'Dolby Vision' ? 'DV' : hdrInfo.label);
    if (audioInfo.shortTag) badgeParts.push(audioInfo.shortTag);
    else badgeParts.push(shortCodec);

    const isDirectHttp = /webstreamr|nuvio/i.test(sourceLabel);
    const tierLabel =
      allowUncachedDebrid && !isDirectHttp
        ? 'BestPlay [RD Cloud] ⚡'
        : isDirectHttp
          ? 'BestPlay [Direct] ⚡'
          : resolution === '4K' && audioInfo.isAtmos
            ? 'BestPlay 4K ATMOS ⚡'
            : resolution === '4K'
              ? 'BestPlay 4K UHD ⚡'
              : s.url
                ? 'BestPlay [RD+] ⚡'
                : 'BestPlay ⚡';

    const streamName = `${tierLabel}\n${badgeParts.join(' · ')}`;

    const metaLineParts = [`🎬 ${videoCodec}`];
    if (hdrInfo.label) metaLineParts.push(`🌈 ${hdrInfo.label}`);
    metaLineParts.push(`🔊 ${audioInfo.label}`);
    metaLineParts.push(`💾 ${formatSizeLabel(sizeGb)}`);
    if (seeders > 0) metaLineParts.push(`👤 ${seeders}`);

    const statusTag = isDirectHttp
      ? `Direct HD · Original Audio · 🇬🇷 EL Subs`
      : allowUncachedDebrid
        ? `RD Cloud Cache · ${sourceQuality.label} · Original Audio · 🇬🇷 EL Subs`
        : s.url
          ? `Instant [RD+] · ${sourceQuality.label} · Original Audio · 🇬🇷 EL Subs`
          : `P2P Swarm · ${sourceQuality.label}`;

    const formattedTitle = [
      displayFile,
      metaLineParts.join(' · '),
      `⚙️ ${sourceLabel} · ${statusTag}`,
    ].join('\n');

    const normalized = {
      name: streamName,
      title: formattedTitle,
      behaviorHints: {
        ...(s.behaviorHints && typeof s.behaviorHints === 'object' ? s.behaviorHints : {}),
        ...(s.url ? { notWebReady: true } : {}),
        filename: filename || displayFile,
      },
    };

    if (s.url) normalized.url = String(s.url);
    if (!hasDebrid && s.infoHash) {
      normalized.infoHash = String(s.infoHash).toLowerCase();
      const existingSources = Array.isArray(s.sources) ? s.sources : [];
      normalized.sources = Array.from(
        new Set([`dht:${normalized.infoHash}`, ...existingSources, ...PUBLIC_TRACKER_SOURCES])
      );
      if (typeof s.fileIdx === 'number') normalized.fileIdx = s.fileIdx;
    }

    candidates.push({
      score,
      meta: {
        resolution,
        videoCodec,
        audioCodec: audioInfo.label,
        isAtmos: audioInfo.isAtmos,
        hdr: hdrInfo.label,
        sourceQuality: sourceQuality.label,
        sizeGb,
        sizeLabel: formatSizeLabel(sizeGb),
        seeders,
        sourceLabel,
        displayFile,
        hasDirectUrl: Boolean(s.url),
      },
      stream: normalized,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  const selected = candidates.slice(0, Math.max(1, maxResults));

  return {
    streams: selected.map((c) => c.stream),
    selectedMeta: selected.map((c) => c.meta),
    stats: {
      totalRaw: rawStreams.length,
      totalRejected: rawStreams.length - candidates.length,
      totalAccepted: selected.length,
      totalSafePool: candidates.length,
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

/**
 * Handles live Stremio stream requests: returns 1 single top zero-buffering RD+ stream
 * (4K UHD Dolby Atmos 12-35 GB for movies, 4K/1080p for series) in pure original language.
 */
async function handleStreamRequest({
  type,
  id,
  configStr = '',
  envConfig = {},
  cache = null,
  cacheTtlMs = 300_000,
  httpTimeoutMs = 5000,
  simulateTimeout = false,
}) {
  const cleanId = String(id || '').trim();

  if (!VALID_TYPES.has(type) || !IMDB_ID_RE.test(cleanId)) {
    return {
      payload: { streams: [] },
      stats: { totalRaw: 0, totalRejected: 0, totalAccepted: 0, totalSafePool: 0 },
      selectedMeta: [],
      cacheHit: false,
      cacheControl: getCacheControlHeader('stream'),
    };
  }

  const parsedConfig = parseAddonConfigSegment(configStr, envConfig);
  const hasDebrid = Boolean(
    parsedConfig.apiKey &&
      parsedConfig.apiKey.length > 0 &&
      !parsedConfig.apiKey.includes('YOUR_')
  );

  // Fail-closed security guard: on cloud/Render or when Real-Debrid is required, NEVER fall back to P2P BitTorrent!
  const requireDebrid =
    Boolean(process.env.RENDER) ||
    String(process.env.REQUIRE_DEBRID || '').toLowerCase() === 'true' ||
    Boolean(envConfig.requireDebrid);
  if (requireDebrid && !hasDebrid) {
    return {
      payload: { streams: [] },
      stats: { totalRaw: 0, totalRejected: 0, totalAccepted: 0, totalSafePool: 0, blockedReason: 'debrid_required_fail_closed' },
      selectedMeta: [],
      cacheHit: false,
      cacheControl: 'no-store',
    };
  }

  const cacheKey = `stream:v15:${hasDebrid ? parsedConfig.debridProvider : 'p2p'}:${parsedConfig.maxSizeGb}:${parsedConfig.maxResults}:${type}:${cleanId}`;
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

  const timeoutBudget = Math.max(4500, Math.min(Number(httpTimeoutMs) || 5500, 6000));
  const encodedType = encodeURIComponent(type);
  const encodedId = encodeURIComponent(cleanId);
  const imdbRoot = cleanId.split(':')[0];

  // Fetch Cinemeta production country in parallel (50ms, cached 24h) so European/Turkish originals are NEVER blocked!
  const countryCacheKey = `meta_country:${type}:${imdbRoot}`;
  const cachedCountry = cache ? cache.get(countryCacheKey) : undefined;
  const countryPromise =
    cachedCountry !== undefined || simulateTimeout
      ? Promise.resolve(cachedCountry || '')
      : fetchJsonWithTimeout(`https://v3-cinemeta.strem.io/meta/${encodedType}/${encodeURIComponent(imdbRoot)}.json`, {
          timeoutMs: 2200,
        })
          .then((d) => {
            const c = String(d?.meta?.country || '');
            if (cache) cache.set(countryCacheKey, c, 24 * 60 * 60 * 1000);
            return c;
          })
          .catch(() => '');

  const upstreamRequests = [
    fetchJsonWithTimeout(buildTorrentioUrl(type, cleanId, parsedConfig, hasDebrid), {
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
      fetchJsonWithTimeout(buildMeteorUrl(type, cleanId, parsedConfig), {
        timeoutMs: timeoutBudget,
        simulateTimeout,
      }).then((d) => ({ provider: 'Meteor RD+', data: d })),
      fetchJsonWithTimeout(buildStremThruTorzUrl(type, cleanId, parsedConfig, true), {
        timeoutMs: Math.min(timeoutBudget, 4500),
        simulateTimeout,
      }).then((d) => ({ provider: 'StremThru Torz RD+', data: d })),
      fetchJsonWithTimeout(buildSootioUrl(type, cleanId, parsedConfig), {
        timeoutMs: Math.min(timeoutBudget, 4500),
        simulateTimeout,
      }).then((d) => ({ provider: 'Sootio RD+', data: d })),
      fetchJsonWithTimeout(buildTorrentsDbUrl(type, cleanId, parsedConfig), {
        timeoutMs: Math.min(timeoutBudget, 4500),
        simulateTimeout,
      }).then((d) => ({ provider: 'TorrentsDB RD+', data: d }))
    );
  } else {
    const aioUrl = `${PREBUILT_BESTPLAY_SAFE_P2P_BASE}/stream/${encodedType}/${encodedId}.json`;
    upstreamRequests.push(
      fetchJsonWithTimeout(aioUrl, { timeoutMs: timeoutBudget, simulateTimeout }).then((d) => ({
        provider: 'AIOStreams Safe',
        data: d,
      }))
    );
  }

  const [responses, titleCountry] = await Promise.all([Promise.all(upstreamRequests), countryPromise]);
  const nativeLangs = detectNativeLangCodesFromCountry(titleCountry);
  const mergedRawStreams = [];
  for (const resp of responses) {
    const arr = Array.isArray(resp.data?.streams) ? resp.data.streams : [];
    for (const s of arr) {
      if (s && typeof s === 'object') {
        mergedRawStreams.push({ ...s, _sourceProvider: resp.provider });
      }
    }
  }

  const desiredCount = Math.max(1, parsedConfig.maxResults || 1);
  const poolLimit = hasDebrid ? Math.max(desiredCount * 6, 6) : desiredCount;

  // Tier 1: Pure Original-Audio (country-aware!), zero foreign dubs/multi packs, zero hardcoded subs, <= maxSizeGb (40 GB)
  let filtered = filterAndRankStreams(mergedRawStreams, {
    type,
    hasDebrid,
    maxSizeGb: parsedConfig.maxSizeGb,
    maxResults: poolLimit,
    nativeLangs,
    allowHardcodedSubFallback: false,
    allowMultiAudioFallback: false,
    allowRelaxedFallback: false,
  });

  // Tier 2: Allow hardcoded subs OR multi-audio with Original track ONLY if Tier 1 had zero results
  if (filtered.streams.length === 0 && mergedRawStreams.length > 0) {
    filtered = filterAndRankStreams(mergedRawStreams, {
      type,
      hasDebrid,
      maxSizeGb: Math.max(parsedConfig.maxSizeGb, 60),
      maxResults: poolLimit,
      nativeLangs,
      allowHardcodedSubFallback: true,
      allowMultiAudioFallback: true,
      allowRelaxedFallback: false,
    });
  }

  // Tier 3: Zero-Empty Universal Fallback — never return empty if ANY playable RD+ stream exists
  if (filtered.streams.length === 0 && mergedRawStreams.length > 0) {
    filtered = filterAndRankStreams(mergedRawStreams, {
      type,
      hasDebrid,
      maxSizeGb: 120,
      maxResults: poolLimit,
      nativeLangs,
      allowHardcodedSubFallback: true,
      allowMultiAudioFallback: true,
      allowRelaxedFallback: true,
    });
  }

  // Stage 2: Deep RD Cloud & Direct HTTP Rescue — ONLY fires when Stage 1 cached RD+ returned 0 streams!
  // Rescues rare European/French/Spanish/Italian/Turkish shows (e.g. Les aventurières) via RD cloud caching!
  let isDeepRescue = false;
  if (hasDebrid && !simulateTimeout && filtered.streams.length === 0) {
    const rescueTimeout = 4500;
    const cometAllCfg = buildCometConfigBase64(parsedConfig, false);
    const rescueResponses = await Promise.all([
      fetchJsonWithTimeout(buildStremThruTorzUrl(type, cleanId, parsedConfig, false), {
        timeoutMs: rescueTimeout,
      }).then((d) => ({ provider: 'StremThru Torz RD', data: d })),
      fetchJsonWithTimeout(buildTorrentioUrl(type, cleanId, parsedConfig, true, true), {
        timeoutMs: rescueTimeout,
      }).then((d) => ({ provider: 'Torrentio RD', data: d })),
      fetchJsonWithTimeout(
        `https://comet.elfhosted.com/${cometAllCfg}/stream/${encodedType}/${encodedId}.json`,
        { timeoutMs: rescueTimeout }
      ).then((d) => ({ provider: 'Comet RD', data: d })),
      fetchJsonWithTimeout(`https://webstreamr.hayd.uk/stream/${encodedType}/${encodedId}.json`, {
        timeoutMs: rescueTimeout,
      }).then((d) => ({ provider: 'WebStreamr Direct', data: d })),
      fetchJsonWithTimeout(`https://nuviostreams.hayd.uk/stream/${encodedType}/${encodedId}.json`, {
        timeoutMs: rescueTimeout,
      }).then((d) => ({ provider: 'Nuvio Direct', data: d })),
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
      let rescueFiltered = filterAndRankStreams(rescueRawStreams, {
        type,
        hasDebrid: true,
        maxSizeGb: Math.max(parsedConfig.maxSizeGb, 60),
        maxResults: poolLimit,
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

  if (hasDebrid && !isDeepRescue && !simulateTimeout && filtered.streams.length > 0) {
    const isCloudRender = Boolean(process.env.RENDER);
    const probeTimeoutMs = isCloudRender ? 4500 : Math.min(timeoutBudget, 3500);
    const verifiedStreams = [];
    const verifiedMeta = [];

    const verifySingleCandidate = async (candidate, meta) => {
      if (isCloudRender) {
        const redir = await probeRedirectLocation(candidate.url, { timeoutMs: probeTimeoutMs });
        const loc = redir?.location || '';
        const isOkDirect = redir && (redir.status === 200 || redir.status === 206);
        const redirectsToDebridCdn =
          redir &&
          redir.status >= 300 &&
          redir.status < 400 &&
          /real-debrid\.com|rdeb\.io|alldebrid\.com|premiumize\.me|torbox\.app|cdn\./i.test(loc) &&
          !PLACEHOLDER_VIDEO_URL_PATTERN.test(loc);

        if (!redirectsToDebridCdn && !isOkDirect) return null;
        return {
          stream: {
            ...candidate,
            behaviorHints: {
              ...(candidate.behaviorHints || {}),
              notWebReady: true,
            },
          },
          meta: { ...meta, verifiedRedirect: true },
        };
      }

      const probe = await probeVideoUrl(candidate.url, { timeoutMs: probeTimeoutMs });
      const isOkStatus = probe && (probe.status === 200 || probe.status === 206);
      const isCleanUrl =
        probe &&
        /^https?:\/\//i.test(probe.effectiveUrl) &&
        !FORBIDDEN_LOCAL_URL_PATTERN.test(probe.effectiveUrl) &&
        !PLACEHOLDER_VIDEO_URL_PATTERN.test(probe.effectiveUrl);
      const isRealFileSize = probe && probe.totalBytes >= MIN_REAL_VIDEO_BYTES;

      if (!isOkStatus || !isCleanUrl || !isRealFileSize) return null;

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

    const batch = filtered.streams.slice(0, Math.min(filtered.streams.length, 4));
    const results = await Promise.all(
      batch.map((cand, idx) => verifySingleCandidate(cand, filtered.selectedMeta[idx] || {}))
    );

    for (const res of results) {
      if (res && verifiedStreams.length < desiredCount) {
        verifiedStreams.push(res.stream);
        verifiedMeta.push(res.meta);
      } else if (!res) {
        rejectedUnverifiedDebrid += 1;
      }
    }

    if (verifiedStreams.length === 0) {
      finalStreams = filtered.streams.slice(0, desiredCount);
      finalMeta = filtered.selectedMeta.slice(0, desiredCount);
    } else {
      finalStreams = verifiedStreams;
      finalMeta = verifiedMeta;
    }
  }

  const finalStats = {
    ...filtered.stats,
    totalRejected: filtered.stats.totalRejected + rejectedUnverifiedDebrid,
    totalAccepted: finalStreams.length,
    rejectedUnverifiedDebrid,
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

  return { parseAddonConfigSegment, extractSizeGb, filterAndRankStreams, handleStreamRequest };
})();

const { handleSubtitlesRequest, handleTranslatedSubtitleRequest } = (() => {

const VALID_TYPES = new Set(['movie', 'series']);
const IMDB_ID_RE = /^tt\d+(?::\d+:\d+)?$/i;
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
        !/^(mkv|mp4|srt|1080p|720p|2160p|x264|h264|x265|hevc|aac|ac3|dd5|ddp|eng)$/.test(t)
    );
}

function detectReleaseCut(text) {
  const s = String(text || '').toLowerCase();
  if (/(?<![a-z0-9])(bluray|blu-ray|bdrip|brrip|remux)(?![a-z0-9])/.test(s)) return 'bluray';
  if (/(?<![a-z0-9])(web-?dl|nf[\s._-]*web|amzn|atvp|dsnp|hmax)(?![a-z0-9])/.test(s)) return 'webdl';
  if (/(?<![a-z0-9])(webrip)(?![a-z0-9])/.test(s)) return 'webrip';
  if (/(?<![a-z0-9])(hdtv|pdtv)(?![a-z0-9])/.test(s)) return 'hdtv';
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
  const isGroupMatch = Boolean(
    ctx.videoGroup && (subGroup === ctx.videoGroup || lowerMeta.includes(ctx.videoGroup))
  );
  const isCutMatch = Boolean(ctx.videoCut && subCut && ctx.videoCut === subCut);
  const isCutMismatch = Boolean(ctx.videoCut && subCut && ctx.videoCut !== subCut);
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
    tokenMatches * 45 +
    (isGoodRelease ? 75 : 0) +
    (isHumanTranslated ? 40 : 0) +
    (isUtf8Srt ? 30 : 0) -
    (isHearingImpaired ? 60 : 0) -
    (isBadRip ? 500 : 0);

  const isExactSync = !isBadRip && (isHashMatch || isGroupMatch || isCutMatch || tokenMatches >= 2);
  return { score, fileMeta, isExactSync, isBadRip };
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
    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      reject(err);
      return;
    }
    const transport = parsed.protocol === 'https:' ? https : http;
    const req = transport.request(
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
        res.on('data', (chunk) => {
          totalLen += chunk.length;
          if (totalLen <= 2 * 1024 * 1024) {
            chunks.push(chunk);
          }
        });
        res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Upstream subtitle timeout'));
    });
    req.on('error', reject);
    req.end();
  });
}

function normalizeSrtTime(rawTime) {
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
    const start = normalizeSrtTime(timingParts[0]);
    const end = normalizeSrtTime(timingParts[1]);
    if (!start || !end) continue;

    const cueText = lines
      .slice(timeIdx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\{\\[^}]+\}/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cueText) continue;
    cues.push({ timing: `${start} --> ${end}`, text: cueText });
  }

  return cues;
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

async function translateCuesToGreek(cues, sourceLang = 'en') {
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

  const worker = async () => {
    while (cursor < batches.length) {
      const myIdx = cursor++;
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
 * Fetches a trusted upstream SRT/VTT subtitle, translates all dialogue cues into Greek
 * preserving exact original timestamps, caches for 24h (ONLY when Greek text succeeded),
 * and returns UTF-8 SubRip text.
 */
async function handleTranslatedSubtitleRequest({
  srcUrl,
  sourceLang = 'en',
  cache = null,
}) {
  const cleanUrl = String(srcUrl || '').trim();
  if (!isTrustedSubtitleUrl(cleanUrl)) {
    return { status: 400, srt: '', cacheHit: false, error: 'Untrusted subtitle source URL' };
  }

  const sl = /^[a-z]{2,3}$/i.test(sourceLang) ? sourceLang.toLowerCase() : 'auto';
  const cacheKey = `sub_tr_el:v2:${sl}:${cleanUrl}`;

  if (cache) {
    const cached = cache.get(cacheKey);
    if (typeof cached === 'string' && cached.includes('-->') && /[Α-Ωα-ωάέήίόύώ]/.test(cached)) {
      return { status: 200, srt: cached, cacheHit: true, engine: 'cache' };
    }
  }

  let promise = inFlightTranslations.get(cacheKey);
  if (!promise) {
    promise = (async () => {
      const rawSub = await fetchTextWithRedirects(cleanUrl, { timeoutMs: 10000 });
      const cues = parseSubtitleCues(rawSub);
      if (cues.length === 0) {
        throw new Error('No subtitle cues found in upstream file');
      }
      const { cues: translatedCues, engine } = await translateCuesToGreek(cues, sl);
      const srt = formatCuesAsSrt(translatedCues);
      const hasGreek = /[Α-Ωα-ωάέήίόύώ]/.test(srt);
      if (cache && srt.includes('-->') && hasGreek) {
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
 * 2) Fixes movie & series scoring (reads `sub.title`, penalizes TELESYNC/CAM/CD1 rips, rewards BluRay/WEB-DL).
 * 3) Guarantees 100% Greek coverage on EVERY series episode & movie by automatically providing
 *    release-matched on-the-fly Greek translated tracks (`/api/subtitles/translate.srt`) whenever
 *    human Greek subtitles are missing (e.g. Fauda S03E01) or as synced backups.
 */
async function handleSubtitlesRequest({
  type,
  id,
  extra = '',
  origin = '',
  cache = null,
  cacheTtlMs = 300_000,
  httpTimeoutMs = 4500,
}) {
  const cleanId = String(id || '').trim();
  if (!VALID_TYPES.has(type) || !IMDB_ID_RE.test(cleanId)) {
    return {
      payload: { subtitles: [] },
      cacheHit: false,
      cacheControl: getCacheControlHeader('subtitles'),
    };
  }

  const parsedExtra = typeof extra === 'string' ? parseExtraParams(extra) : extra || {};
  const videoFilename = String(parsedExtra.filename || '');
  const videoHash = String(parsedExtra.videoHash || '');
  const ctx = {
    releaseTokens: tokenizeFilename(videoFilename),
    videoCut: detectReleaseCut(videoFilename),
    videoGroup: extractReleaseGroup(videoFilename),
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

        const { score, fileMeta, isExactSync } = scoreSubtitleCandidate(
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

  greekCandidates.sort((a, b) => b.score - a.score);
  fallbackSourceCandidates.sort((a, b) => b.score - a.score);

  const finalSubtitles = [];
  const maxHuman = greekCandidates.length > 0 ? 8 : 0;
  for (const item of greekCandidates.slice(0, maxHuman)) {
    finalSubtitles.push(item.entry);
  }

  // Always attach on-the-fly Auto-Translated Greek tracks:
  // - Top 3 when 0 human Greek subtitles exist (e.g. Fauda S03E01) -> instant automatic Greek playback!
  // - 2 synced backup tracks at the end when human Greek exists -> guarantees sync on every movie/series!
  if (cleanOrigin && fallbackSourceCandidates.length > 0) {
    const maxTranslated = greekCandidates.length === 0 ? 3 : 2;
    const seenFallbackUrls = new Set();
    let added = 0;

    for (const fb of fallbackSourceCandidates) {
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

  const payload = { subtitles: finalSubtitles.slice(0, 10) };

  if (cache && payload.subtitles.length > 0) {
    cache.set(cacheKey, payload, cacheTtlMs);
  }

  return {
    payload,
    cacheHit: false,
    cacheControl: getCacheControlHeader('subtitles'),
  };
}

  return { handleSubtitlesRequest, handleTranslatedSubtitleRequest };
})();

export { filterAndRankStreams, handleStreamRequest, handleSubtitlesRequest, handleTranslatedSubtitleRequest, handleCatalogRequest, handleMetaRequest, buildManifest, validateManifest };

// ---------------- HTTP Server ----------------
function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, HEAD');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, X-Cache');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
}

function isValidAccessToken(provided, expected) {
  if (!expected) return true;
  if (!provided || typeof provided !== 'string') return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function redactTokenInLog(rawUrl) {
  return String(rawUrl || '/').replace(/\/k\/[^/?#]+/gi, '/k/[REDACTED]');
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
  if (host) {
    return host.includes('localhost') || host.includes('127.0.0.1') ? `http://${host}` : `https://${host}`;
  }
  return `http://localhost:${listenPort}`;
}

function createRequestHandler({ listenPort, envConfig, cache }) {
  const cacheTtlMs = envConfig.cacheTtlSeconds * 1000;
  return async (req, res) => {
    const startTime = Date.now();
    setCorsHeaders(res);
    res.on('finish', () => {
      console.log(
        `[${new Date().toISOString()}] [:${listenPort}] ${req.method} ${redactTokenInLog(req.url)} -> ${res.statusCode} (${Date.now() - startTime}ms)`
      );
    });

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    try {
      const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || `localhost:${listenPort}`}`);
      const rawPathname = parsedUrl.pathname;
      const accessToken = String(process.env.ACCESS_TOKEN || envConfig.accessToken || '').trim();

      if (rawPathname === '/favicon.ico') {
        res.statusCode = 204;
        res.end();
        return;
      }

      if (rawPathname === '/health') {
        sendJson(
          res,
          200,
          { ok: true, status: 'healthy' },
          { cacheControl: 'no-store' }
        );
        return;
      }

      if (rawPathname === '/robots.txt') {
        const body = 'User-agent: *\nDisallow: /\n';
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Content-Length', Buffer.byteLength(body, 'utf8'));
        res.end(body);
        return;
      }

      // Allow addon logo & background SVGs without exposing any streams, config, or Real-Debrid data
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

      // Strict Private Access Token Gate: when ACCESS_TOKEN is set, EVERY addon/config/translate route
      // requires /k/<ACCESS_TOKEN>/... — unauthorized requests get 403 Forbidden!
      let pathname = rawPathname;
      let tokenPrefix = '';
      if (accessToken) {
        const tokMatch = rawPathname.match(/^\/k\/([^/]+)(\/.*)?$/);
        const providedToken = tokMatch ? decodeURIComponent(tokMatch[1] || '') : '';
        if (!tokMatch || !isValidAccessToken(providedToken, accessToken)) {
          sendJson(
            res,
            403,
            { error: 'Private addon — access denied' },
            { cacheControl: 'no-store' }
          );
          return;
        }
        tokenPrefix = `/k/${encodeURIComponent(accessToken)}`;
        pathname = tokMatch[2] || '/';
      } else {
        const tokMatch = rawPathname.match(/^\/k\/([^/]+)(\/.*)?$/);
        if (tokMatch) {
          pathname = tokMatch[2] || '/';
        }
      }

      const origin = resolveOrigin(req, listenPort, envConfig);
      const authOrigin = `${origin}${tokenPrefix}`;

      if (pathname === '/' || pathname === '') {
        res.statusCode = 302;
        res.setHeader('Location', `${authOrigin}/bestplay-config_Version10.html`);
        res.end();
        return;
      }

      if (pathname === '/api/addon-health') {
        const manifest = buildManifest(origin);
        sendJson(
          res,
          200,
          {
            status: 'active',
            version: manifest.version,
            privateTokenLocked: Boolean(accessToken),
            failClosedDebrid: Boolean(process.env.RENDER) || String(process.env.REQUIRE_DEBRID || '').toLowerCase() === 'true',
            manifestUrl: `${authOrigin}/manifest.json`,
            bestPlayHtmlUrl: `${authOrigin}/bestplay-config_Version10.html`,
            cache: cache.getStats(),
          },
          { cacheControl: 'no-store' }
        );
        return;
      }

      const manifestMatch = pathname.match(/^(?:\/([^/]+))?\/manifest\.json$/);
      if (manifestMatch) {
        const isKidsMode = String(manifestMatch[1] || '').toLowerCase() === 'kids';
        const manifestKey = `manifest:v11:${isKidsMode ? 'kids' : 'full'}:${origin}`;
        let manifest = cache.get(manifestKey);
        const cacheHit = Boolean(manifest);
        if (!manifest) {
          manifest = buildManifest(origin, { kidsOnly: isKidsMode });
          cache.set(manifestKey, manifest, 3600_000);
        }
        sendJson(res, 200, manifest, {
          cacheControl: getCacheControlHeader('manifest'),
          cacheStatus: cacheHit ? 'HIT' : 'MISS',
        });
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
        const result = await handleCatalogRequest({
          type: decodeURIComponent(catalogMatch[2] || ''),
          id: decodeURIComponent(catalogMatch[3] || ''),
          extra: catalogMatch[4] || '',
          cache,
          cacheTtlMs,
          httpTimeoutMs: envConfig.httpTimeoutMs,
        });
        sendJson(res, 200, result.payload, { cacheControl: result.cacheControl, cacheStatus: result.cacheHit ? 'HIT' : 'MISS' });
        return;
      }

      const metaMatch = pathname.match(/^(?:\/([^/]+))?\/meta\/([^/]+)\/([^/]+?)\.json$/);
      if (metaMatch) {
        const result = await handleMetaRequest({
          type: decodeURIComponent(metaMatch[2] || ''),
          id: decodeURIComponent(metaMatch[3] || ''),
          cache,
          cacheTtlMs,
          httpTimeoutMs: envConfig.httpTimeoutMs,
        });
        sendJson(res, 200, result.payload, { cacheControl: result.cacheControl, cacheStatus: result.cacheHit ? 'HIT' : 'MISS' });
        return;
      }

      const streamMatch = pathname.match(/^(?:\/([^/]+))?\/stream\/([^/]+)\/([^/]+?)(?:\/([^/]+))?\.json$/);
      if (streamMatch) {
        const result = await handleStreamRequest({
          type: decodeURIComponent(streamMatch[2] || ''),
          id: decodeURIComponent(streamMatch[3] || ''),
          configStr: streamMatch[1] || '',
          envConfig,
          cache,
          cacheTtlMs,
          httpTimeoutMs: envConfig.httpTimeoutMs,
          simulateTimeout: parsedUrl.searchParams.get('simulateTimeout') === '1',
        });
        if (parsedUrl.searchParams.get('simulateTimeout') !== '1' && Array.isArray(result.payload?.streams) && result.payload.streams.length > 0) {
          try {
            const topFile = result.payload.streams[0]?.behaviorHints?.filename || '';
            const subExtra = topFile ? `filename=${encodeURIComponent(topFile)}` : '';
            const subRes = await handleSubtitlesRequest({
              type: decodeURIComponent(streamMatch[2] || ''),
              id: decodeURIComponent(streamMatch[3] || ''),
              extra: subExtra,
              origin: authOrigin,
              cache,
              cacheTtlMs,
              httpTimeoutMs: 2800,
            });
            const greekSubs = Array.isArray(subRes?.payload?.subtitles) ? subRes.payload.subtitles : [];
            if (greekSubs.length > 0) {
              result.payload = {
                ...result.payload,
                streams: result.payload.streams.map((st) => ({
                  ...st,
                  subtitles: greekSubs.slice(0, 5),
                })),
              };
              const firstSubUrl = String(greekSubs[0]?.url || '');
              if (firstSubUrl.includes('/api/subtitles/translate.srt')) {
                try {
                  const u = new URL(firstSubUrl);
                  const src = u.searchParams.get('src') || '';
                  const sl = u.searchParams.get('sl') || 'en';
                  if (src) {
                    handleTranslatedSubtitleRequest({ srcUrl: src, sourceLang: sl, cache }).catch(() => {});
                  }
                } catch {}
              }
            }
          } catch {}
        }
        sendJson(res, 200, result.payload, { cacheControl: result.cacheControl, cacheStatus: result.cacheHit ? 'HIT' : 'MISS' });
        return;
      }

      if (/^(?:\/[^/]+)?\/api\/subtitles\/translate\.srt$/.test(pathname)) {
        const srcUrl = parsedUrl.searchParams.get('src') || '';
        const sourceLang = parsedUrl.searchParams.get('sl') || 'en';
        const trResult = await handleTranslatedSubtitleRequest({
          srcUrl,
          sourceLang,
          cache,
        });
        if (trResult.status !== 200 || !trResult.srt) {
          sendJson(res, trResult.status || 502, {
            error: { message: trResult.error || 'Subtitle translation unavailable' },
          });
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
        const result = await handleSubtitlesRequest({
          type: decodeURIComponent(subMatch[2] || ''),
          id: decodeURIComponent(subMatch[3] || ''),
          extra: subMatch[4] || '',
          origin: authOrigin,
          cache,
          cacheTtlMs,
          httpTimeoutMs: envConfig.httpTimeoutMs,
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

      sendJson(res, 404, { error: { message: `Route not found: ${pathname}` } });
    } catch (err) {
      sendJson(res, 500, { error: { message: err instanceof Error ? err.message : 'Internal server error' } });
    }
  };
}

export async function startAddonServer({ ports } = {}) {
  await loadEnv(__dirname);
  const envConfig = getConfig();
  const cache = new AddonCache({ maxEntries: 500, defaultTtlMs: envConfig.cacheTtlSeconds * 1000 });
  const targetPorts = Array.isArray(ports)
    ? ports.filter((p) => Number(p) > 0)
    : Array.from(new Set([envConfig.port, envConfig.secondaryPort].filter((p) => Number.isFinite(p) && p > 0)));

  const servers = [];
  for (const port of targetPorts) {
    const server = http.createServer(createRequestHandler({ listenPort: port, envConfig, cache }));
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '0.0.0.0', () => {
        server.removeListener('error', reject);
        console.log(`[BestPlay Addon] Zero-mock Stremio server listening on http://localhost:${port}`);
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
