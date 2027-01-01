import crypto from 'node:crypto';
import dns from 'node:dns';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';

const DEFAULT_ARTWORK_ALLOWED_HOSTS = new Set([
  'images.metahub.space',
  'live.metahub.space',
  'episodes.metahub.space',
  'image.tmdb.org',
  'artworks.thetvdb.com',
  'm.media-amazon.com',
  'ia.media-imdb.com',
  'assets.fanart.tv',
]);

const ALLOWED_ARTWORK_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const MAX_ARTWORK_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 2;

const DEFAULT_CATALOG_IDS = [
  'bestplay_movies',
  'bestplay_series',
  'bestplay_imdb_movies',
  'bestplay_imdb_series',
  'bestplay_euro_series',
  'bestplay_euro_movies',
  'bestplay_kids_movies',
  'bestplay_kids_series',
];

const DEFAULT_SHARED_PROFILES = [
  {
    id: 'p1',
    name: 'Κύριο (4K Atmos)',
    maxRes: '4k',
    maxSizeGb: 40,
    limit: 1,
    kidsOnly: false,
    region: 'all',
    catalogs: [...DEFAULT_CATALOG_IDS],
  },
  {
    id: 'p2',
    name: 'Ευρωπαϊκά & Τουρκικά',
    maxRes: '4k',
    maxSizeGb: 40,
    limit: 1,
    kidsOnly: false,
    region: 'eu',
    catalogs: [
      'bestplay_euro_series',
      'bestplay_euro_movies',
      'bestplay_series',
      'bestplay_movies',
      'bestplay_imdb_series',
      'bestplay_imdb_movies',
    ],
  },
  {
    id: 'p3',
    name: 'Σαλόνι TV (Zero-Buf)',
    maxRes: '4k',
    maxSizeGb: 25,
    limit: 1,
    kidsOnly: false,
    region: 'all',
    catalogs: [
      'bestplay_movies',
      'bestplay_series',
      'bestplay_imdb_movies',
      'bestplay_euro_series',
    ],
  },
  {
    id: 'p4',
    name: 'Παιδικό 🧸',
    maxRes: '4k',
    maxSizeGb: 25,
    limit: 1,
    kidsOnly: true,
    region: 'kids',
    catalogs: ['bestplay_kids_movies', 'bestplay_kids_series'],
  },
  {
    id: 'p5',
    name: 'Κινητό / Ταξίδι',
    maxRes: '1080p',
    maxSizeGb: 8,
    limit: 1,
    kidsOnly: false,
    region: 'all',
    catalogs: ['bestplay_movies', 'bestplay_series', 'bestplay_euro_series'],
  },
  {
    id: 'p6',
    name: 'Επισκέπτης',
    maxRes: '1080p',
    maxSizeGb: 15,
    limit: 1,
    kidsOnly: false,
    region: 'us',
    catalogs: ['bestplay_movies', 'bestplay_imdb_movies', 'bestplay_series'],
  },
];

const FORBIDDEN_SECRET_KEYS = new Set([
  'apikey',
  'api_key',
  'debridapikey',
  'real_debrid_api_key',
  'debrid_api_key',
  'accesstoken',
  'access_token',
  'tmdbapikey',
  'tmdb_api_key',
  'token',
  'secret',
  'password',
]);

/**
 * Normalizes an IP address string (stripping IPv6 zone IDs and `::ffff:` IPv4-mapped prefixes).
 */
function normalizeIpAddress(rawIp) {
  let s = String(rawIp || '').trim();
  if (!s) return '';
  const zoneIdx = s.indexOf('%');
  if (zoneIdx !== -1) s = s.slice(0, zoneIdx);
  s = s.toLowerCase();
  if (s.startsWith('::ffff:')) {
    const mapped = s.slice(7);
    if (net.isIPv4(mapped)) return mapped;
  }
  return s;
}

/**
 * Returns true when the IP belongs to loopback (`127.0.0.0/8`, `::1`)
 * or Tailscale (`100.64.0.0/10` CGNAT, `fd7a:115c:a1e0::/48` ULA).
 */
function isTailscaleOrLoopbackIp(rawIp) {
  const ip = normalizeIpAddress(rawIp);
  if (!ip) return false;
  if (ip === '::1') return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return false;
    }
    if (parts[0] === 127) return true;
    // Tailscale CGNAT 100.64.0.0/10 -> 100.64.0.0 - 100.127.255.255
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    return ip.startsWith('fd7a:115c:a1e0:');
  }
  return false;
}

/**
 * Returns true when an IP is private, loopback, link-local, carrier-grade NAT, or multicast (SSRF guard).
 */
function isPrivateOrNonPublicIp(rawIp) {
  const ip = normalizeIpAddress(rawIp);
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map((p) => Number.parseInt(p, 10));
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) return true;
    if (ip.startsWith('ff')) return true;
    return false;
  }
  return true;
}

/**
 * Resolves the direct client IP, ignoring forwarded headers unless `trustProxy` is enabled
 * AND the direct socket peer itself is loopback.
 */
function resolveClientIp(req, { trustProxy = false } = {}) {
  const socketIp = normalizeIpAddress(req?.socket?.remoteAddress || '');
  if (trustProxy && isTailscaleOrLoopbackIp(socketIp) && socketIp.startsWith('127.')) {
    const fwd = req?.headers?.['x-forwarded-for'];
    const first = Array.isArray(fwd) ? fwd[0] : typeof fwd === 'string' ? fwd.split(',')[0] : '';
    const cleanFwd = normalizeIpAddress(first);
    if (cleanFwd && net.isIP(cleanFwd)) return cleanFwd;
  }
  return socketIp;
}

/**
 * Enforces Tailscale-only network access when enabled.
 */
function isRequestAllowedByNetworkPolicy(req, { tailscaleOnly = false, trustProxy = false } = {}) {
  if (!tailscaleOnly) return { allowed: true, clientIp: resolveClientIp(req, { trustProxy }) };
  const clientIp = resolveClientIp(req, { trustProxy });
  return {
    allowed: isTailscaleOrLoopbackIp(clientIp),
    clientIp,
  };
}

/**
 * Builds the Content-Security-Policy header depending on Secure Mode.
 */
function buildContentSecurityPolicy(secureMode = true) {
  if (secureMode) {
    return [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      "connect-src 'self'",
      "media-src 'self' blob:",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "object-src 'none'",
    ].join('; ');
  }
  return "default-src 'self' 'unsafe-inline' https:; frame-ancestors 'none'";
}

function parseExtraArtworkHosts(rawHosts) {
  const set = new Set(DEFAULT_ARTWORK_ALLOWED_HOSTS);
  for (const part of String(rawHosts || '').split(',')) {
    const h = part.trim().toLowerCase();
    if (h && /^[a-z0-9.-]+$/.test(h) && !h.endsWith('.local') && !h.endsWith('.internal')) {
      set.add(h);
    }
  }
  return set;
}

function isAllowedArtworkUrl(rawUrl, allowedHosts = DEFAULT_ARTWORK_ALLOWED_HOSTS) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, reason: 'invalid_url' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'https_required' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'credentials_forbidden' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || net.isIP(host) || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return { ok: false, reason: 'forbidden_host' };
  }
  let hostAllowed = allowedHosts.has(host);
  if (!hostAllowed) {
    for (const allowed of allowedHosts) {
      if (host.endsWith(`.${allowed}`)) {
        hostAllowed = true;
        break;
      }
    }
  }
  if (!hostAllowed) {
    return { ok: false, reason: 'untrusted_artwork_host' };
  }
  return { ok: true, url: parsed.toString(), parsed };
}

function createAtomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

/**
 * Sanitizes profile objects and strips any secret fields before persistence or API output.
 */
function sanitizeProfileRecord(raw, idx = 0, validCatalogSet = null) {
  const fallback = DEFAULT_SHARED_PROFILES[idx] || DEFAULT_SHARED_PROFILES[0];
  const src = raw && typeof raw === 'object' ? raw : {};
  const idClean = String(src.id || fallback.id)
    .replace(/[^a-z0-9_-]/gi, '')
    .toLowerCase()
    .slice(0, 12) || fallback.id;
  const kidsOnly = Boolean(src.kidsOnly);
  const maxRes = src.maxRes === '1080p' ? '1080p' : '4k';
  const parsedGb = Number(src.maxSizeGb);
  const maxSizeGb = Number.isFinite(parsedGb) && parsedGb >= 4 && parsedGb <= 120 ? Math.round(parsedGb) : fallback.maxSizeGb;
  const parsedLimit = Number(src.limit);
  const limit = Number.isFinite(parsedLimit) && parsedLimit >= 1 && parsedLimit <= 5 ? Math.round(parsedLimit) : 1;
  const regionRaw = String(src.region || fallback.region || 'all').toLowerCase();
  const region = ['all', 'eu', 'us', 'kids'].includes(regionRaw) ? regionRaw : 'all';

  let catalogs = kidsOnly
    ? ['bestplay_kids_movies', 'bestplay_kids_series']
    : Array.isArray(src.catalogs)
      ? src.catalogs.map((c) => String(c).trim()).filter(Boolean)
      : [...fallback.catalogs];
  if (validCatalogSet && !kidsOnly) {
    catalogs = catalogs.filter((c) => validCatalogSet.has(c));
  }
  if (catalogs.length === 0) {
    catalogs = kidsOnly ? ['bestplay_kids_movies', 'bestplay_kids_series'] : [...DEFAULT_CATALOG_IDS];
  }

  return {
    id: idClean,
    name: String(src.name || fallback.name).trim().slice(0, 32) || fallback.name,
    maxRes,
    maxSizeGb,
    limit,
    kidsOnly,
    region: kidsOnly ? 'kids' : region,
    catalogs: Array.from(new Set(catalogs)).slice(0, 24),
  };
}

function containsForbiddenSecretField(obj) {
  if (!obj || typeof obj !== 'object') return false;
  for (const [key, val] of Object.entries(obj)) {
    if (FORBIDDEN_SECRET_KEYS.has(String(key).toLowerCase())) return true;
    if (val && typeof val === 'object' && containsForbiddenSecretField(val)) return true;
  }
  return false;
}

/**
 * Shared server-side settings store ("one setting everywhere") without secrets.
 */
class SharedSettingsStore {
  constructor({ dataDir = '', defaultSecureMode = true, validCatalogIds = null } = {}) {
    this.dataDir = String(dataDir || '').trim();
    this.settingsFile = this.dataDir ? path.join(this.dataDir, 'settings.json') : '';
    this.validCatalogSet = validCatalogIds ? new Set(validCatalogIds) : null;
    this.state = {
      version: 1,
      secureMode: Boolean(defaultSecureMode),
      activeProfileId: 'p1',
      profiles: DEFAULT_SHARED_PROFILES.map((p, idx) => sanitizeProfileRecord(p, idx, this.validCatalogSet)),
      updatedAt: new Date().toISOString(),
    };
    this.loadFromDisk();
  }

  loadFromDisk() {
    if (!this.settingsFile || !fs.existsSync(this.settingsFile)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.settingsFile, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        this.applyUpdate(parsed, { persist: false });
      }
    } catch {
      // Fall back to sanitized defaults on corrupt file
    }
  }

  applyUpdate(input, { persist = true } = {}) {
    if (!input || typeof input !== 'object') {
      return { ok: false, error: 'Settings payload must be an object' };
    }
    if (containsForbiddenSecretField(input)) {
      return { ok: false, error: 'Secrets must be configured server-side in .env only' };
    }

    const nextSecureMode =
      typeof input.secureMode === 'boolean' ? input.secureMode : this.state.secureMode;

    let nextProfiles = this.state.profiles;
    if (Array.isArray(input.profiles) && input.profiles.length > 0 && input.profiles.length <= 6) {
      nextProfiles = DEFAULT_SHARED_PROFILES.map((fallback, idx) =>
        sanitizeProfileRecord(input.profiles[idx] || fallback, idx, this.validCatalogSet)
      );
    }

    const requestedActive = input.activeProfileId
      ? String(input.activeProfileId).replace(/[^a-z0-9_-]/gi, '').toLowerCase()
      : this.state.activeProfileId;
    const activeExists = nextProfiles.some((p) => p.id === requestedActive);

    this.state = {
      version: 1,
      secureMode: nextSecureMode,
      activeProfileId: activeExists ? requestedActive : nextProfiles[0].id,
      profiles: nextProfiles,
      updatedAt: new Date().toISOString(),
    };

    if (persist && this.settingsFile) {
      createAtomicWriteJson(this.settingsFile, this.state);
    }

    return { ok: true, settings: this.getSnapshot() };
  }

  getSnapshot() {
    return {
      version: this.state.version,
      secureMode: this.state.secureMode,
      activeProfileId: this.state.activeProfileId,
      profiles: this.state.profiles.map((p) => ({ ...p, catalogs: [...p.catalogs] })),
      updatedAt: this.state.updatedAt,
    };
  }

  isSecureMode() {
    return Boolean(this.state.secureMode);
  }

  resolveProfile(profileId = '') {
    const clean = String(profileId || '').replace(/[^a-z0-9_-]/gi, '').toLowerCase();
    const targetId = clean || this.state.activeProfileId || 'p1';
    const found = this.state.profiles.find((p) => p.id === targetId);
    if (!found) return null;
    return {
      profileId: found.id,
      name: found.id === 'p1' ? '' : found.name,
      kidsOnly: found.kidsOnly,
      maxRes: found.maxRes,
      maxSizeGb: found.maxSizeGb,
      maxResults: found.limit,
      catalogs: [...found.catalogs],
      region: found.region,
    };
  }
}

/**
 * Bounded memory + optional disk cache and SSRF-safe HMAC-signed proxy for remote artwork.
 */
class ArtworkProxyCache {
  constructor({
    dataDir = '',
    secret = '',
    allowedHosts = null,
    maxMemoryBytes = 32 * 1024 * 1024,
    maxMemoryEntries = 350,
    maxDiskBytes = 128 * 1024 * 1024,
    fetchImageFn = null,
  } = {}) {
    this.dataDir = String(dataDir || '').trim();
    this.artworkDir = this.dataDir ? path.join(this.dataDir, 'artwork') : '';
    this.secret = this.initSecret(secret);
    this.allowedHosts = allowedHosts || DEFAULT_ARTWORK_ALLOWED_HOSTS;
    this.maxMemoryBytes = Math.max(1024 * 1024, Number(maxMemoryBytes) || 32 * 1024 * 1024);
    this.maxMemoryEntries = Math.max(20, Number(maxMemoryEntries) || 350);
    this.maxDiskBytes = Math.max(4 * 1024 * 1024, Number(maxDiskBytes) || 128 * 1024 * 1024);
    this.fetchImageFn = typeof fetchImageFn === 'function' ? fetchImageFn : null;
    this.mem = new Map();
    this.memBytes = 0;
    this.hits = 0;
    this.misses = 0;
  }

  initSecret(providedSecret) {
    const clean = String(providedSecret || '').trim();
    if (clean) return crypto.createHash('sha256').update(`artwork:${clean}`).digest();
    if (this.dataDir) {
      const secretPath = path.join(this.dataDir, '.artwork-secret');
      try {
        if (fs.existsSync(secretPath)) {
          const existing = fs.readFileSync(secretPath, 'utf8').trim();
          if (existing.length >= 32) return Buffer.from(existing, 'hex');
        }
        fs.mkdirSync(this.dataDir, { recursive: true });
        const generated = crypto.randomBytes(32);
        fs.writeFileSync(secretPath, generated.toString('hex'), { encoding: 'utf8', mode: 0o600 });
        return generated;
      } catch {
        // Fall through to ephemeral per-process secret
      }
    }
    return crypto.randomBytes(32);
  }

  signUrl(rawUrl) {
    return crypto
      .createHmac('sha256', this.secret)
      .update(String(rawUrl || ''))
      .digest('base64url')
      .slice(0, 22);
  }

  verifySignature(rawUrl, sig) {
    if (!sig || typeof sig !== 'string') return false;
    const expected = this.signUrl(rawUrl);
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  buildProxyUrl(authOrigin, rawUrl) {
    const cleanOrigin = String(authOrigin || '').replace(/\/+$/, '');
    const target = String(rawUrl || '').trim();
    if (!cleanOrigin || !target) return target;
    if (target.startsWith(`${cleanOrigin}/`) || target.startsWith('/')) return target;
    const check = isAllowedArtworkUrl(target, this.allowedHosts);
    if (!check.ok) return '';
    const sig = this.signUrl(check.url);
    return `${cleanOrigin}/api/artwork?u=${encodeURIComponent(check.url)}&sig=${encodeURIComponent(sig)}`;
  }

  rewriteMetaItem(item, { authOrigin, secureMode = true } = {}) {
    if (!secureMode || !item || typeof item !== 'object') return item;
    const out = { ...item };
    for (const field of ['poster', 'background', 'logo']) {
      if (typeof out[field] === 'string' && out[field]) {
        const rewritten = this.buildProxyUrl(authOrigin, out[field]);
        if (rewritten) out[field] = rewritten;
        else delete out[field];
      }
    }
    if (Array.isArray(out.videos)) {
      out.videos = out.videos.map((v) => {
        if (!v || typeof v !== 'object' || typeof v.thumbnail !== 'string' || !v.thumbnail) return v;
        const rewrittenThumb = this.buildProxyUrl(authOrigin, v.thumbnail);
        const copy = { ...v };
        if (rewrittenThumb) copy.thumbnail = rewrittenThumb;
        else delete copy.thumbnail;
        return copy;
      });
    }
    return out;
  }

  rewriteCatalogPayload(payload, { authOrigin, secureMode = true } = {}) {
    if (!secureMode || !payload || !Array.isArray(payload.metas)) return payload;
    return {
      ...payload,
      metas: payload.metas.map((m) => this.rewriteMetaItem(m, { authOrigin, secureMode })),
    };
  }

  rewriteMetaPayload(payload, { authOrigin, secureMode = true } = {}) {
    if (!secureMode || !payload || !payload.meta) return payload;
    return {
      ...payload,
      meta: this.rewriteMetaItem(payload.meta, { authOrigin, secureMode }),
    };
  }

  keyForUrl(url) {
    return crypto.createHash('sha256').update(url).digest('hex');
  }

  getFromMemory(key) {
    const entry = this.mem.get(key);
    if (!entry) return null;
    this.mem.delete(key);
    this.mem.set(key, entry);
    return entry;
  }

  setInMemory(key, entry) {
    const existing = this.mem.get(key);
    if (existing) {
      this.memBytes -= existing.data.length;
      this.mem.delete(key);
    }
    while (
      this.mem.size >= this.maxMemoryEntries ||
      (this.memBytes + entry.data.length > this.maxMemoryBytes && this.mem.size > 0)
    ) {
      const oldestKey = this.mem.keys().next().value;
      const oldest = this.mem.get(oldestKey);
      if (oldest) this.memBytes -= oldest.data.length;
      this.mem.delete(oldestKey);
    }
    this.mem.set(key, entry);
    this.memBytes += entry.data.length;
  }

  readFromDisk(key) {
    if (!this.artworkDir) return null;
    const binPath = path.join(this.artworkDir, `${key}.bin`);
    const metaPath = path.join(this.artworkDir, `${key}.json`);
    if (!fs.existsSync(binPath) || !fs.existsSync(metaPath)) return null;
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const data = fs.readFileSync(binPath);
      if (!meta?.contentType || !ALLOWED_ARTWORK_MIMES.has(meta.contentType) || data.length === 0) {
        return null;
      }
      return { contentType: meta.contentType, data };
    } catch {
      return null;
    }
  }

  writeToDisk(key, entry) {
    if (!this.artworkDir) return;
    try {
      fs.mkdirSync(this.artworkDir, { recursive: true });
      const binPath = path.join(this.artworkDir, `${key}.bin`);
      const metaPath = path.join(this.artworkDir, `${key}.json`);
      const tmpBin = `${binPath}.${process.pid}.tmp`;
      fs.writeFileSync(tmpBin, entry.data, { mode: 0o600 });
      fs.renameSync(tmpBin, binPath);
      createAtomicWriteJson(metaPath, { contentType: entry.contentType, bytes: entry.data.length, at: Date.now() });
      this.evictDiskIfNeeded();
    } catch {
      // Non-fatal if disk cache cannot write
    }
  }

  evictDiskIfNeeded() {
    if (!this.artworkDir || !fs.existsSync(this.artworkDir)) return;
    try {
      const files = fs.readdirSync(this.artworkDir).filter((f) => f.endsWith('.bin'));
      const items = [];
      let total = 0;
      for (const f of files) {
        const st = fs.statSync(path.join(this.artworkDir, f));
        total += st.size;
        items.push({ base: f.slice(0, -4), size: st.size, mtimeMs: st.mtimeMs });
      }
      if (total <= this.maxDiskBytes) return;
      items.sort((a, b) => a.mtimeMs - b.mtimeMs);
      const targetFloor = Math.floor(this.maxDiskBytes * 0.9);
      for (const item of items) {
        if (total <= targetFloor) break;
        try { fs.unlinkSync(path.join(this.artworkDir, `${item.base}.bin`)); } catch {}
        try { fs.unlinkSync(path.join(this.artworkDir, `${item.base}.json`)); } catch {}
        total -= item.size;
      }
    } catch {
      // Ignore eviction error
    }
  }

  async fetchUpstreamArtwork(targetUrl, { timeoutMs = 4000, redirectsLeft = MAX_REDIRECTS } = {}) {
    if (this.fetchImageFn) {
      return this.fetchImageFn(targetUrl, { timeoutMs, redirectsLeft });
    }
    const urlCheck = isAllowedArtworkUrl(targetUrl, this.allowedHosts);
    if (!urlCheck.ok) return { status: 403, error: urlCheck.reason };

    const addrs = await dns.promises.lookup(urlCheck.parsed.hostname, { all: true }).catch(() => []);
    if (!Array.isArray(addrs) || addrs.length === 0 || addrs.some((a) => isPrivateOrNonPublicIp(a.address))) {
      return { status: 403, error: 'ssrf_blocked' };
    }

    const client = urlCheck.parsed.protocol === 'https:' ? https : http;
    return new Promise((resolve) => {
      const req = client.get(
        urlCheck.url,
        {
          timeout: timeoutMs,
          headers: {
            Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
            'User-Agent': 'Plytherin-Artwork-Proxy/1.0',
          },
        },
        (res) => {
          const status = res.statusCode || 502;
          if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
            res.resume();
            if (redirectsLeft <= 0) return resolve({ status: 502, error: 'too_many_redirects' });
            let nextUrl;
            try {
              nextUrl = new URL(res.headers.location, urlCheck.url).toString();
            } catch {
              return resolve({ status: 502, error: 'invalid_redirect' });
            }
            const redirCheck = isAllowedArtworkUrl(nextUrl, this.allowedHosts);
            if (!redirCheck.ok) return resolve({ status: 403, error: 'untrusted_redirect' });
            return resolve(this.fetchUpstreamArtwork(redirCheck.url, { timeoutMs, redirectsLeft: redirectsLeft - 1 }));
          }
          if (status !== 200) {
            res.resume();
            return resolve({ status: status >= 400 ? status : 502, error: 'upstream_error' });
          }
          const rawCt = String(res.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
          if (!ALLOWED_ARTWORK_MIMES.has(rawCt)) {
            res.resume();
            return resolve({ status: 415, error: 'unsupported_media_type' });
          }
          const chunks = [];
          let totalBytes = 0;
          let aborted = false;
          res.on('data', (chunk) => {
            totalBytes += chunk.length;
            if (totalBytes > MAX_ARTWORK_BYTES) {
              aborted = true;
              res.destroy();
              return resolve({ status: 413, error: 'artwork_too_large' });
            }
            chunks.push(chunk);
          });
          res.on('end', () => {
            if (aborted) return;
            resolve({ status: 200, contentType: rawCt, data: Buffer.concat(chunks) });
          });
          res.on('error', () => {
            if (!aborted) resolve({ status: 502, error: 'stream_error' });
          });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        resolve({ status: 504, error: 'timeout' });
      });
      req.on('error', () => resolve({ status: 502, error: 'network_error' }));
    });
  }

  async resolveArtwork({ rawUrl, sig, timeoutMs = 4000 } = {}) {
    const check = isAllowedArtworkUrl(rawUrl, this.allowedHosts);
    if (!check.ok) {
      return { status: 400, error: check.reason };
    }
    if (!this.verifySignature(check.url, sig)) {
      return { status: 403, error: 'invalid_artwork_signature' };
    }

    const key = this.keyForUrl(check.url);
    const memHit = this.getFromMemory(key);
    if (memHit) {
      this.hits += 1;
      return { status: 200, contentType: memHit.contentType, data: memHit.data, cacheHit: true };
    }

    const diskHit = this.readFromDisk(key);
    if (diskHit) {
      this.hits += 1;
      this.setInMemory(key, diskHit);
      return { status: 200, contentType: diskHit.contentType, data: diskHit.data, cacheHit: true };
    }

    this.misses += 1;
    const fetched = await this.fetchUpstreamArtwork(check.url, { timeoutMs });
    if (fetched.status !== 200 || !fetched.data || !ALLOWED_ARTWORK_MIMES.has(fetched.contentType)) {
      return { status: fetched.status || 502, error: fetched.error || 'artwork_unavailable' };
    }

    const entry = { contentType: fetched.contentType, data: fetched.data };
    this.setInMemory(key, entry);
    this.writeToDisk(key, entry);
    return { status: 200, contentType: entry.contentType, data: entry.data, cacheHit: false };
  }

  getStats() {
    return {
      entries: this.mem.size,
      memoryBytes: this.memBytes,
      hits: this.hits,
      misses: this.misses,
      diskEnabled: Boolean(this.artworkDir),
    };
  }
}

export {
  DEFAULT_ARTWORK_ALLOWED_HOSTS,
  DEFAULT_SHARED_PROFILES,
  SharedSettingsStore,
  ArtworkProxyCache,
  normalizeIpAddress,
  isTailscaleOrLoopbackIp,
  isPrivateOrNonPublicIp,
  resolveClientIp,
  isRequestAllowedByNetworkPolicy,
  buildContentSecurityPolicy,
  parseExtraArtworkHosts,
  isAllowedArtworkUrl,
};
