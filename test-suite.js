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

await test('filterAndRankStreams adds EON TV Box Safe backup in slot #2 when maxResults is 2', () => {
  const res = filterAndRankStreams(
    [
      {
        title: 'Dune.2021.2160p.UHD.BluRay.REMUX.DV.HDR.HEVC.TrueHD.7.1.Atmos-GROUP.mkv\n👤 120 💾 35 GB',
        infoHash: '1111111111111111111111111111111111111111',
        url: 'https://real-debrid.com/dune-4k-truehd.mkv',
      },
      {
        title: 'Dune.2021.1080p.WEB-DL.H264.DDP5.1.Atmos-GROUP.mkv\n👤 90 💾 8.5 GB',
        infoHash: '2222222222222222222222222222222222222222',
        url: 'https://real-debrid.com/dune-1080p-ddp.mkv',
      },
    ],
    { type: 'movie', hasDebrid: true, maxSizeGb: 40, maxResults: 2 },
  );
  assert.equal(res.streams.length, 2, 'Expected 2 streams (primary + EON Safe backup)');
  assert.match(res.streams[1].name, /EON Safe/, 'Expected slot #2 to be labeled EON Safe backup');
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
    assert.ok(healthRes.headers.get('x-request-id'), 'Expected X-Request-Id header on /health');
    const health = await healthRes.json();
    assert.equal(health.ok, true);

    // /manifest.json
    const manifestRes = await fetch(`${baseUrl}/manifest.json`);
    assert.equal(manifestRes.status, 200);
    const manifest = await manifestRes.json();
    assert.equal(validateManifest(manifest).valid, true);

    // /api/addon-health
    const addonHealthRes = await fetch(`${baseUrl}/api/addon-health`);
    assert.equal(addonHealthRes.status, 200);
    const addonHealth = await addonHealthRes.json();
    assert.equal(addonHealth.status, 'active');

    // /configure redirects to config HTML
    const cfgRes = await fetch(`${baseUrl}/configure`, { redirect: 'manual' });
    assert.equal(cfgRes.status, 302);
    assert.match(cfgRes.headers.get('location') || '', /bestplay-config_Version10\.html/);

    // /stream simulated timeout returns clean 200 with streams array
    const streamTimeoutRes = await fetch(`${baseUrl}/stream/movie/tt1234567.json?simulateTimeout=1`);
    assert.equal(streamTimeoutRes.status, 200);
    const streamTimeoutBody = await streamTimeoutRes.json();
    assert.ok(Array.isArray(streamTimeoutBody.streams), 'Expected streams array on simulated timeout');

    // 400 on unsafe/invalid Stremio params across core routes
    const badParamRes = await fetch(`${baseUrl}/stream/invalidtype/tt1234567.json`);
    assert.equal(badParamRes.status, 400);
    const badCatalogRes = await fetch(`${baseUrl}/catalog/invalidtype/bestplay_trending_movies.json`);
    assert.equal(badCatalogRes.status, 400);
    const badMetaRes = await fetch(`${baseUrl}/meta/invalidtype/tt1234567.json`);
    assert.equal(badMetaRes.status, 400);
    const badSubRes = await fetch(`${baseUrl}/subtitles/invalidtype/tt1234567.json`);
    assert.equal(badSubRes.status, 400);

    // /api/subtitles/translate.srt missing src returns clean JSON error without crashing
    const missingSrcRes = await fetch(`${baseUrl}/api/subtitles/translate.srt`);
    assert.ok(missingSrcRes.status >= 400 && missingSrcRes.status < 600, `Expected 4xx/5xx, got ${missingSrcRes.status}`);
    const missingSrcBody = await missingSrcRes.json();
    assert.ok(missingSrcBody?.error, 'Expected error payload on missing src');

    // 404 on unknown route
    const notFoundRes = await fetch(`${baseUrl}/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
  } finally {
    await runtime.closeAll();
  }
});

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
