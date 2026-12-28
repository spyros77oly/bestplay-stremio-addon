import assert from 'node:assert/strict';
import net from 'node:net';
import {
  buildManifest,
  validateManifest,
  filterAndRankStreams,
  startAddonServer,
} from './server.js';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    failed += 1;
  }
}

// --- Unit Tests: Manifest ---
await test('buildManifest produces valid default Stremio v3 manifest', () => {
  const manifest = buildManifest('https://bestplay.example.com');
  const check = validateManifest(manifest);
  assert.equal(check.valid, true, check.errors.join(', '));
  assert.equal(manifest.id, 'community.bestplay.universal.el');
  assert.match(manifest.name, /^PlayFusion Universal/);
  assert.equal(manifest.logo, 'https://bestplay.example.com/logo.jpg');
  assert.ok(manifest.catalogs.length >= 20, 'Expected at least 20 catalogs');
  assert.ok(manifest.resources.includes('catalog'));
  assert.ok(manifest.resources.includes('meta'));
  assert.ok(manifest.resources.includes('stream'));
  assert.ok(manifest.resources.includes('subtitles'));
  assert.equal(manifest.behaviorHints?.configurable, true);
});

await test('buildManifest supports Kids profile with restricted catalogs', () => {
  const manifest = buildManifest('https://bestplay.example.com', {
    kidsOnly: true,
    profileId: 'kids1',
    name: 'Junior',
  });
  const check = validateManifest(manifest);
  assert.equal(check.valid, true, check.errors.join(', '));
  assert.equal(manifest.id, 'community.bestplay.kids.kids1.el');
  assert.match(manifest.name, /^PlayFusion Kids/);
  assert.equal(manifest.logo, 'https://bestplay.example.com/logo.jpg');
  assert.deepEqual(
    manifest.catalogs.map((c) => c.id),
    ['bestplay_kids_movies', 'bestplay_kids_series'],
  );
});

await test('validateManifest rejects invalid manifest objects', () => {
  assert.equal(validateManifest(null).valid, false);
  assert.equal(validateManifest({ id: '' }).valid, false);
});

// --- Unit Tests: Stream Filtering & Ranking ---
await test('filterAndRankStreams returns { streams, selectedMeta, stats }', () => {
  const res = filterAndRankStreams(
    [
      {
        title: 'Example.Movie.2024.1080p.BluRay.x264.DDP5.1-GROUP.mkv\n👤 120 💾 4.5 GB',
        infoHash: '0123456789abcdef0123456789abcdef01234567',
        url: 'https://real-debrid.com/example.mkv',
      },
    ],
    { type: 'movie', hasDebrid: true, maxSizeGb: 40 },
  );
  assert.ok(Array.isArray(res.streams), 'Expected res.streams to be an array');
  assert.equal(res.stats.totalRaw, 1);
});

// --- Integration Tests: Live HTTP Endpoints ---
await test('HTTP server starts on an ephemeral free port and serves core endpoints', async () => {
  const port = await getFreePort();
  const runtime = await startAddonServer({ ports: [port] });
  try {
    const addr = runtime.servers[0].address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // /health
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);

    // /manifest.json
    const manifestRes = await fetch(`${baseUrl}/manifest.json`);
    assert.equal(manifestRes.status, 200);
    const manifest = await manifestRes.json();
    assert.equal(validateManifest(manifest).valid, true);
    assert.match(manifest.name, /^PlayFusion Universal/);
    assert.equal(manifest.logo, `${baseUrl}/logo.jpg`);

    // /logo.jpg
    const logoRes = await fetch(`${baseUrl}/logo.jpg`);
    assert.equal(logoRes.status, 200);
    assert.match(logoRes.headers.get('content-type') || '', /^image\/jpeg/i);
    const logoBuf = await logoRes.arrayBuffer();
    assert.ok(logoBuf.byteLength > 1000, 'Expected non-empty JPEG logo');

    // /catalog (curated instant row)
    const catalogRes = await fetch(`${baseUrl}/catalog/movie/bestplay_euro_movies.json`);
    assert.equal(catalogRes.status, 200);
    const catalog = await catalogRes.json();
    assert.ok(Array.isArray(catalog.metas) && catalog.metas.length > 0, 'Expected curated catalog metas');

    // /meta (invalid IMDb ID safe fallback)
    const metaRes = await fetch(`${baseUrl}/meta/movie/invalid-id.json`);
    assert.equal(metaRes.status, 200);
    const meta = await metaRes.json();
    assert.equal(meta.meta, null);

    // /subtitles (invalid type -> 400; non-IMDb ID -> safe empty fallback)
    const badSubRes = await fetch(`${baseUrl}/subtitles/invalidtype/tt1234567.json`);
    assert.equal(badSubRes.status, 400);
    const fallbackSubRes = await fetch(`${baseUrl}/subtitles/movie/nonimdb123.json`);
    assert.equal(fallbackSubRes.status, 200);
    const fallbackSub = await fallbackSubRes.json();
    assert.deepEqual(fallbackSub.subtitles, []);

    // /bestplay-config_Version10.html (PlayFusion branding + avatar icon)
    const cfgPageRes = await fetch(`${baseUrl}/bestplay-config_Version10.html`);
    assert.equal(cfgPageRes.status, 200);
    const cfgHtml = await cfgPageRes.text();
    assert.match(cfgHtml, /PlayFusion Supporter Hub/);
    assert.match(cfgHtml, /href="\/logo\.jpg"/);
    assert.match(cfgHtml, /src="\/logo\.jpg"/);

    // /api/addon-health
    const addonHealthRes = await fetch(`${baseUrl}/api/addon-health`);
    assert.equal(addonHealthRes.status, 200);
    const addonHealth = await addonHealthRes.json();
    assert.equal(addonHealth.status, 'active');

    // /configure redirects to config HTML
    const cfgRes = await fetch(`${baseUrl}/configure`, { redirect: 'manual' });
    assert.equal(cfgRes.status, 302);
    assert.match(cfgRes.headers.get('location') || '', /bestplay-config_Version10\.html/);

    // 400 on unsafe/invalid Stremio params
    const badParamRes = await fetch(`${baseUrl}/stream/invalidtype/tt1234567.json`);
    assert.equal(badParamRes.status, 400);

    // 404 on unknown route
    const notFoundRes = await fetch(`${baseUrl}/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
  } finally {
    await runtime.closeAll();
  }
});

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
