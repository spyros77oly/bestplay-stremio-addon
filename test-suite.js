import assert from 'node:assert/strict';
import net from 'node:net';
import {
  buildManifest,
  validateManifest,
  filterAndRankStreams,
  resolveSubtitleTimeoutBudget,
  startAddonServer,
} from './server.js';
import {
  isGreekLang,
  computeReleaseMatchBonus,
  rankSubtitlesGreekFirst,
  convertAssToSrt,
  cleanSubtitleText,
} from './lib/subtitle-utils.js';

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
await test('filterAndRankStreams returns { streams, selectedMeta, stats } with bingeGroup and filename', () => {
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
  assert.equal(res.streams.length, 1);
  assert.ok(res.streams[0].behaviorHints?.filename, 'Expected filename hint');
  assert.match(res.streams[0].behaviorHints?.bingeGroup || '', /^bestplay-movie-1080p-/);
});

await test('filterAndRankStreams prioritizes cached RD streams and preserves custom bingeGroup', () => {
  const res = filterAndRankStreams(
    [
      {
        name: '[RD download] 1080p',
        title: 'Drama.Show.S01E01.1080p.WEB-DL.DDP5.1-GRP.mkv\n👤 50 💾 1.8 GB',
        url: 'https://real-debrid.com/uncached.mkv',
      },
      {
        name: '[RD+] 1080p',
        title: 'Drama.Show.S01E01.1080p.WEB-DL.DDP5.1-GRP.mkv\n👤 20 💾 1.8 GB',
        url: 'https://real-debrid.com/cached.mkv',
        behaviorHints: { bingeGroup: 'custom-binge' },
      },
    ],
    { type: 'series', hasDebrid: true, maxSizeGb: 40, maxResults: 1 },
  );
  assert.equal(res.streams.length, 1);
  assert.equal(res.streams[0].url, 'https://real-debrid.com/cached.mkv');
  assert.equal(res.streams[0].behaviorHints.bingeGroup, 'custom-binge');
});

// --- Unit Tests: Greek-First Subtitle Ranking & Cleanup ---
await test('isGreekLang matches common Greek language codes', () => {
  assert.equal(isGreekLang('el'), true);
  assert.equal(isGreekLang('ell'), true);
  assert.equal(isGreekLang('gre'), true);
  assert.equal(isGreekLang('Greek'), true);
  assert.equal(isGreekLang('ελληνικά'), true);
  assert.equal(isGreekLang('en'), false);
  assert.equal(isGreekLang(''), false);
});

await test('rankSubtitlesGreekFirst places Greek first and ranks by hash/size/release', () => {
  const subs = [
    { id: 'en-hash', lang: 'eng', title: 'Movie.2024.1080p.WEB-DL-GRP', m: 'hash', url: 'https://example.com/en.srt' },
    { id: 'el-generic', lang: 'ell', title: 'Movie.2024.HDTV', url: 'https://example.com/el1.srt' },
    { id: 'el-hi', lang: 'gre', title: 'Movie.2024.1080p.WEB-DL-GRP.SDH', url: 'https://example.com/el2.srt' },
    { id: 'el-best', lang: 'el', title: 'Movie.2024.1080p.WEB-DL-GRP', m: 'hash', videoSize: 4500000000, url: 'https://example.com/el3.srt' },
  ];
  const ranked = rankSubtitlesGreekFirst(subs, {
    videoFilename: 'Movie.2024.1080p.WEB-DL-GRP.mkv',
    videoHash: 'abc123',
    videoSize: 4500000000,
  });
  assert.deepEqual(ranked.map((s) => s.id), ['el-best', 'el-hi', 'el-generic', 'en-hash']);
});

await test('convertAssToSrt converts ASS Dialogue events to SRT cleanly', () => {
  const ass = [
    '[Script Info]',
    'Title: Test',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    'Dialogue: 0,0:00:01.25,0:00:03.50,Default,,0,0,0,,{\\an8\\i1}Καλησπέρα\\NΚόσμε!',
  ].join('\n');
  const srt = convertAssToSrt(ass);
  assert.match(srt, /^1\n00:00:01,250 --> 00:00:03,500\nΚαλησπέρα\nΚόσμε!\n$/);
});

await test('cleanSubtitleText removes ads, optionally strips HI, converts ASS, and falls back on bad input', () => {
  const dirtySrt = [
    '\uFEFF1',
    '00:00:01,000 --> 00:00:03,000',
    'Advertise your product or brand here - opensubtitles.org',
    '',
    '2',
    '00:00:04,000 --> 00:00:06,000',
    '[music]',
    '',
    '3',
    '00:00:07,000 --> 00:00:09,000',
    '(laughs) Γεια σου φίλε!',
  ].join('\r\n');

  const adClean = cleanSubtitleText(dirtySrt, { stripAds: true, stripHi: false });
  assert.doesNotMatch(adClean, /opensubtitles\.org/i);
  assert.match(adClean, /\[music\]/);
  assert.match(adClean, /Γεια σου φίλε!/);

  const hiClean = cleanSubtitleText(dirtySrt, { stripAds: true, stripHi: true });
  assert.doesNotMatch(hiClean, /\[music\]/);
  assert.doesNotMatch(hiClean, /\(laughs\)/);
  assert.match(hiClean, /Γεια σου φίλε!/);

  const malformed = 'not a subtitle file at all';
  assert.equal(cleanSubtitleText(malformed), malformed);

  const onlyAds = '1\n00:00:01,000 --> 00:00:02,000\nopensubtitles.org\n';
  assert.equal(cleanSubtitleText(onlyAds), onlyAds);
});

// --- Targeted Hardening Tests (Audit Fixes) ---
await test('convertAssToSrt preserves Greek dialogue containing commas', () => {
  const ass = [
    '[Script Info]',
    'Title: Greek Comma Test',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    'Dialogue: 0,0:00:05.10,0:00:08.25,Default,,0,0,0,,{\\i1}Καλησπέρα, φίλε, πώς είσαι;',
  ].join('\n');
  const srt = convertAssToSrt(ass);
  assert.match(srt, /^1\n00:00:05,100 --> 00:00:08,250\nΚαλησπέρα, φίλε, πώς είσαι;\n$/);
});

await test('computeReleaseMatchBonus validates videoSize edge cases safely', () => {
  const baseSub = { lang: 'el', title: 'Movie', url: 'https://example.com/a' };
  const exact = computeReleaseMatchBonus(
    { ...baseSub, videoSize: 4000000000 },
    { videoSize: 4000000000 },
  );
  const close = computeReleaseMatchBonus(
    { ...baseSub, videoSize: 4030000000 },
    { videoSize: 4000000000 },
  );
  assert.equal(exact, 140);
  assert.equal(close, 70);

  for (const badSize of [NaN, 0, -100, Infinity, -Infinity]) {
    assert.equal(
      computeReleaseMatchBonus({ ...baseSub, videoSize: badSize }, { videoSize: 4000000000 }),
      0,
    );
    assert.equal(
      computeReleaseMatchBonus({ ...baseSub, videoSize: 4000000000 }, { videoSize: badSize }),
      0,
    );
  }
});

await test('cleanSubtitleText converts ASS end-to-end, strips ad cues, and keeps Greek text', () => {
  const ass = [
    '[Script Info]',
    'Title: E2E ASS Test',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    'Dialogue: 0,0:00:01.00,0:00:03.00,Default,,0,0,0,,Advertise your product or brand here - opensubtitles.org',
    'Dialogue: 0,0:00:04.00,0:00:06.50,Default,,0,0,0,,{\\an2}Έλα μαζί μου, γρήγορα!',
  ].join('\n');
  const cleaned = cleanSubtitleText(ass, { stripAds: true, stripHi: false });
  assert.doesNotMatch(cleaned, /opensubtitles\.org/i);
  assert.match(cleaned, /^1\n00:00:04,000 --> 00:00:06,500\nΈλα μαζί μου, γρήγορα!\n$/);
});

await test('resolveSubtitleTimeoutBudget honors 1800ms inline prefetch and guards invalid values', () => {
  assert.equal(resolveSubtitleTimeoutBudget(1800), 1800);
  assert.equal(resolveSubtitleTimeoutBudget(4000), 4000);
  assert.equal(resolveSubtitleTimeoutBudget(100), 500);
  assert.equal(resolveSubtitleTimeoutBudget(12000), 6000);
  assert.equal(resolveSubtitleTimeoutBudget(undefined), 5000);
  assert.equal(resolveSubtitleTimeoutBudget(0), 5000);
  assert.equal(resolveSubtitleTimeoutBudget(-500), 5000);
  assert.equal(resolveSubtitleTimeoutBudget(NaN), 5000);
  assert.equal(resolveSubtitleTimeoutBudget(Infinity), 5000);
});

await test('filterAndRankStreams produces identical clean bingeGroup across episodes of same release', () => {
  const ep1 = filterAndRankStreams(
    [
      {
        name: '[RD+] 1080p',
        title: 'Drama.Show.S01E01.1080p.WEB-DL.x264.DDP5.1-GRP.mkv\n👤 30 💾 1.6 GB',
        url: 'https://real-debrid.com/s01e01.mkv',
      },
    ],
    { type: 'series', hasDebrid: true, maxSizeGb: 40 },
  );
  const ep2 = filterAndRankStreams(
    [
      {
        name: '[RD+] 1080p',
        title: 'Drama.Show.S01E02.1080p.WEB-DL.x264.DDP5.1-GRP.mkv\n👤 25 💾 1.7 GB',
        url: 'https://real-debrid.com/s01e02.mkv',
      },
    ],
    { type: 'series', hasDebrid: true, maxSizeGb: 40 },
  );
  const bg1 = ep1.streams[0]?.behaviorHints?.bingeGroup || '';
  const bg2 = ep2.streams[0]?.behaviorHints?.bingeGroup || '';
  assert.ok(bg1.length > 0, 'Expected non-empty bingeGroup');
  assert.equal(bg1, bg2);
  assert.doesNotMatch(bg1, /\s|undefined|null/i);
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
    assert.match(manifestRes.headers.get('cache-control') || '', /max-age=/);
    const manifest = await manifestRes.json();
    assert.equal(validateManifest(manifest).valid, true);

    // /catalog (curated instant row, no external call needed)
    const catalogRes = await fetch(`${baseUrl}/catalog/movie/bestplay_euro_movies.json`);
    assert.equal(catalogRes.status, 200);
    assert.match(catalogRes.headers.get('cache-control') || '', /stale-while-revalidate=/);
    const catalog = await catalogRes.json();
    assert.ok(Array.isArray(catalog.metas) && catalog.metas.length > 0, 'Expected curated catalog metas');

    // /meta (invalid IMDb ID returns safe null fallback without crash)
    const metaRes = await fetch(`${baseUrl}/meta/movie/invalid-id.json`);
    assert.equal(metaRes.status, 200);
    const meta = await metaRes.json();
    assert.equal(meta.meta, null);

    // /subtitles (invalid type -> 400; non-IMDb ID -> safe empty subtitles fallback)
    const badSubRes = await fetch(`${baseUrl}/subtitles/invalidtype/tt1234567.json`);
    assert.equal(badSubRes.status, 400);
    const fallbackSubRes = await fetch(`${baseUrl}/subtitles/movie/nonimdb123.json`);
    assert.equal(fallbackSubRes.status, 200);
    assert.match(fallbackSubRes.headers.get('cache-control') || '', /max-age=/);
    const fallbackSub = await fallbackSubRes.json();
    assert.deepEqual(fallbackSub.subtitles, []);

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
