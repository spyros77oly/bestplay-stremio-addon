import assert from 'node:assert/strict';
import net from 'node:net';
import {
  buildManifest,
  validateManifest,
  filterAndRankStreams,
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
  assert.ok(manifest.catalogs.length >= 22, 'Expected 22 catalogs');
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

// --- Unit Tests: Quantum (Cached-First, Single Play, .env Secrets Only, Sealed Links) ---
await test('filterAndRankStreams returns 1 stream by default (Netflix-like single play)', () => {
  const res = filterAndRankStreams(
    [
      {
        title: 'Example.Movie.2024.1080p.BluRay.x264.DDP5.1-GROUP.mkv\n👤 120 💾 4.5 GB',
        infoHash: '0123456789abcdef0123456789abcdef01234567',
        url: 'https://real-debrid.com/example.mkv',
      },
      {
        title: 'Example.Movie.2024.1080p.WEB-DL.x264.AAC-GROUP2.mkv\n👤 80 💾 3.8 GB',
        infoHash: 'fedcba9876543210fedcba9876543210fedcba98',
        url: 'https://real-debrid.com/example-2.mkv',
      },
    ],
    { type: 'movie', hasDebrid: true, maxSizeGb: 40 },
  );
  assert.ok(Array.isArray(res.streams), 'Expected res.streams to be an array');
  assert.equal(res.stats.totalRaw, 2);
  assert.equal(res.streams.length, 1, 'Netflix-like single play default returns 1 stream');
});

await test('filterAndRankStreams ranks cached streams before uncached and deduplicates infoHash preserving cached copy', () => {
  const sharedHash = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  const backupHash = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
  const res = filterAndRankStreams(
    [
      {
        name: 'Torrentio [RD download]',
        title: 'Dune.2021.2160p.BluRay.HEVC.TrueHD.7.1.Atmos-GROUPA.mkv\n👤 200 💾 30 GB',
        infoHash: sharedHash,
        url: 'https://real-debrid.com/dune-uncached.mkv',
      },
      {
        name: 'Comet [RD+] ⚡',
        title: 'Dune.2021.1080p.WEB-DL.H264.DDP5.1-GROUPA.mkv\n👤 50 💾 6.5 GB',
        infoHash: sharedHash,
        url: 'https://real-debrid.com/dune-cached.mkv',
      },
      {
        name: 'Meteor [RD+] ⚡',
        title: 'Dune.2021.1080p.WEB-DL.H264.AAC-GROUPB.mkv\n👤 40 💾 5.0 GB',
        infoHash: backupHash,
        url: 'https://real-debrid.com/dune-eon-safe.mkv',
      },
    ],
    { type: 'movie', hasDebrid: true, maxSizeGb: 40, maxResults: 2, allowUncachedDebrid: true },
  );
  assert.equal(res.streams.length, 2);
  assert.equal(res.selectedMeta[0].isCached, true, 'Cached stream must rank before uncached');
  assert.equal(res.streams[0].url, 'https://real-debrid.com/dune-cached.mkv');
  assert.equal(res.selectedMeta[0].infoHash, sharedHash);
  assert.equal(res.selectedMeta[1].infoHash, backupHash);
  assert.match(res.streams[1].name, /EON Safe/);
});

await test('parseAddonConfigSegment enforces server-side .env secrets unless explicitly allowed', () => {
  const locked = parseAddonConfigSegment('realdebrid=URL_LEAKED_KEY|maxsize=50', {
    debridApiKey: 'ENV_OWNED_KEY',
    debridProvider: 'realdebrid',
    allowUrlDebridKeys: false,
  });
  assert.equal(locked.apiKey, 'ENV_OWNED_KEY');
  assert.equal(locked.maxSizeGb, 50);
  assert.equal(locked.maxResults, 1);

  const explicit = parseAddonConfigSegment('realdebrid=USER_KEY', {
    debridApiKey: 'ENV_OWNED_KEY',
    allowUrlDebridKeys: true,
  });
  assert.equal(explicit.apiKey, 'USER_KEY');
});

await test('sealConfigSegment & unsealConfigSegment encrypt, strip secrets, and reject tampering or wrong secrets', () => {
  const envA = { accessToken: 'tok-alpha-1234', linkEncryptionSecret: 'secret-alpha-5678' };
  const envWrongSecret = { accessToken: 'tok-alpha-1234', linkEncryptionSecret: 'secret-other-9999' };
  const envWrongToken = { accessToken: 'tok-beta-1234', linkEncryptionSecret: 'secret-alpha-5678' };

  assert.equal(sealConfigSegment({ id: 'p1' }, {}), null, 'Must never fall back to a hardcoded secret');

  const sealed = sealConfigSegment(
    {
      id: 'p4',
      name: 'Kids Safe',
      kidsOnly: true,
      maxRes: '1080p',
      maxSizeGb: 10,
      maxResults: 1,
      apiKey: 'SHOULD_BE_STRIPPED',
      realdebrid: 'SHOULD_BE_STRIPPED',
      tmdbApiKey: 'SHOULD_BE_STRIPPED',
    },
    envA,
  );
  assert.ok(sealed && sealed.startsWith('bp1.'));
  assert.equal(sealed.includes('SHOULD_BE_STRIPPED'), false);
  assert.equal(sealed.includes('tok-alpha-1234'), false);

  const unsealed = unsealConfigSegment(sealed, envA);
  assert.ok(unsealed);
  assert.equal(unsealed.profile.profileId, 'p4');
  assert.equal(unsealed.profile.kidsOnly, true);
  assert.equal(unsealed.profile.maxRes, '1080p');
  assert.equal(unsealed.profile.maxSizeGb, 10);
  assert.equal(unsealed.profile.apiKey, undefined);

  const viaProfileParser = parseProfileSegment(sealed, envA);
  assert.equal(viaProfileParser?.kidsOnly, true);

  // Tamper one char
  const lastChar = sealed.slice(-1);
  const tampered = sealed.slice(0, -1) + (lastChar === 'A' ? 'B' : 'A');
  assert.equal(unsealConfigSegment(tampered, envA), null);
  assert.equal(unsealConfigSegment(sealed, envWrongSecret), null);
  assert.equal(unsealConfigSegment(sealed, envWrongToken), null);
});

await test('redactTokenInLog redacts sealed links, tokens, debrid keys, and api_key params', () => {
  const redacted = redactTokenInLog(
    '/bp1.abcDEF123_xyz/realdebrid=MYRDKEY99/stream/movie/tt1.json?api_key=TMDBKEY88',
    { linkEncryptionSecret: 'super-secret-xyz' },
  );
  assert.match(redacted, /bp1\.\[REDACTED\]/);
  assert.match(redacted, /realdebrid=\[REDACTED\]/);
  assert.match(redacted, /api_key=\[REDACTED\]/);
  assert.equal(redacted.includes('MYRDKEY99'), false);
  assert.equal(redacted.includes('TMDBKEY88'), false);
});

// --- Unit Tests: Subtitle Sync ---
await test('scoreSubtitleCandidate prioritizes matching cut/edition/FPS and returns subFps/subEdition', () => {
  const ctx = {
    releaseTokens: ['blade', 'runner', '2049'],
    videoCut: 'bluray',
    videoGroup: 'tigole',
    videoEdition: 'extended',
    videoFps: '23.976',
    videoHash: '',
  };
  const exact = scoreSubtitleCandidate(
    {
      subtitleFileName: 'Blade.Runner.2049.2017.Extended.1080p.BluRay.23.976fps-Tigole.srt',
      url: 'https://opensubtitles-v3.strem.io/sub.srt',
      ai_translated: false,
    },
    'OpenSubtitles v3',
    100,
    ctx,
  );
  const mismatch = scoreSubtitleCandidate(
    {
      subtitleFileName: 'Blade.Runner.2049.2017.Theatrical.WEB-DL.25fps-OTHER.srt',
      url: 'https://opensubtitles-v3.strem.io/sub2.srt',
      ai_translated: true,
    },
    'OpenSubtitles v3',
    100,
    ctx,
  );
  assert.equal(exact.isExactSync, true);
  assert.equal(exact.subFps, '23.976');
  assert.equal(exact.subEdition, 'extended');
  assert.equal(mismatch.isExactSync, false);
  assert.equal(mismatch.subFps, '25');
  assert.ok(exact.score > mismatch.score + 400, 'Expected exact edition+FPS match to outscore mismatch');
});

await test('parseSubtitleCues & syncSubtitleCues shift offset, rescale FPS, smooth overlap, and drop inverted cues', () => {
  const rawVtt = [
    'WEBVTT',
    '',
    '01:02.5 --> 01:05.0',
    '<i>Hello &amp; welcome!</i>',
    '',
    '00:01:04,900 --> 00:01:08,000',
    'Line &quot;two&quot;',
    '',
    '00:01:10,000 --> 00:01:09,000',
    'Invalid inverted cue should be dropped',
  ].join('\n');

  const parsed = parseSubtitleCues(rawVtt);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].text, 'Hello & welcome!');
  assert.equal(parsed[1].text, 'Line "two"');
  assert.equal(parsed[0].timing, '00:01:02,500 --> 00:01:04,900');

  const shifted = syncSubtitleCues(parsed, { offsetMs: 1500 });
  assert.equal(shifted[0].timing, '00:01:04,000 --> 00:01:06,400');

  const rescaledDown = syncSubtitleCues(
    [{ startMs: 100_000, endMs: 102_000, text: 'Test 25->23.976' }],
    { fpsFrom: 25, fpsTo: 23.976 },
  );
  assert.ok(rescaledDown[0].startMs > 104_000 && rescaledDown[0].startMs < 104_500);

  const rescaledUp = syncSubtitleCues(
    [{ startMs: 100_000, endMs: 102_000, text: 'Test 23.976->25' }],
    { fpsFrom: 23.976, fpsTo: 25 },
  );
  assert.ok(rescaledUp[0].startMs > 95_800 && rescaledUp[0].startMs < 96_000);

  const srt = formatCuesAsSrt(shifted);
  assert.match(srt, /^1\n00:01:04,000 --> 00:01:06,400\nHello & welcome!/);
});

await test('buildSubtitleTrackList puts Greek first, prepends Auto-FPS Sync with raw fallback, and demotes bad rips', () => {
  const tracks = buildSubtitleTrackList({
    cleanOrigin: 'https://bestplay.example.com',
    videoFps: '23.976',
    greekCandidates: [
      {
        score: 200,
        fileMeta: 'Movie.2024.CAM.srt',
        isExactSync: false,
        isBadRip: true,
        subFps: '',
        entry: { id: 'cam1', url: 'https://opensubtitles-v3.strem.io/cam.srt', lang: 'ell', label: 'CAM Greek' },
      },
      {
        score: 500,
        fileMeta: 'Movie.2024.25fps.srt',
        isExactSync: false,
        isBadRip: false,
        subFps: '25',
        entry: { id: 'el1', url: 'https://opensubtitles-v3.strem.io/el25.srt', lang: 'ell', label: 'Greek 25fps' },
      },
    ],
    fallbackSourceCandidates: [
      {
        score: 400,
        url: 'https://opensubtitles-v3.strem.io/en.srt',
        sourceLang: 'en',
        fileMeta: 'Movie.2024.EN.srt',
        isExactSync: true,
        id: 'en1',
      },
    ],
  });

  assert.equal(tracks.length, 4);
  assert.match(tracks[0].url, /\/api\/subtitles\/sync\.srt\?.*fpsFrom=25&fpsTo=23\.976/);
  assert.match(tracks[0].label, /Auto-FPS Sync 25→23\.976/);
  assert.equal(tracks[1].url, 'https://opensubtitles-v3.strem.io/el25.srt');
  assert.match(tracks[1].label, /\[Fallback Raw\]/);
  assert.match(tracks[2].url, /\/api\/subtitles\/translate\.srt\?/);
  assert.equal(tracks[3].id, 'cam1', 'Bad CAM/TS rip must be demoted after translated backup');
});

// --- Unit Tests: StreamList Deduplication & Ratings/Badges ---
await test('normalizeMetas, dedupeMetas, and enrichCatalogMetas prefer canonical IMDb IDs and attach ratings/badges', () => {
  const raw = [
    { id: 'tmdb:999', name: 'Maestro', releaseInfo: '2022', genres: ['Drama'] },
    { id: 'tt16447750', name: 'Maestro', releaseInfo: '2022', imdbRating: '8.3', genres: ['Drama', 'Music'] },
    { id: 'tt16447750', name: 'Maestro Duplicate', releaseInfo: '2022', imdbRating: '8.3' },
    {
      id: 'tt10478048',
      name: 'Έτερος Εγώ',
      releaseInfo: '2019',
      imdbRating: '8.7',
      description: 'Έτερος Εγώ (2019) · Greece · BestPlay Original Audio & 🇬🇷 EL Subs',
      genres: ['Crime', 'Mystery'],
    },
  ];
  const normalized = normalizeMetas(raw, 'series');
  const deduped = dedupeMetas(normalized);
  assert.equal(deduped.length, 2, 'Expected duplicates by ID and title+year to be removed');
  assert.equal(deduped[0].id, 'tt16447750', 'Expected canonical IMDb ID to supersede tmdb: ID');
  assert.equal(deduped[0].imdbRating, '8.3');

  const enriched = enrichCatalogMetas(deduped, { platformBadge: '🔴 Netflix' });
  assert.match(enriched[0].description, /⭐ 8\.3 IMDb/);
  assert.match(enriched[0].description, /🔴 Netflix/);
  assert.match(enriched[0].description, /🇬🇷 EL Subs/);
  assert.match(enriched[1].description, /⭐ 8\.7 IMDb/, 'Curated Greek items must also show IMDb rating badge');
  assert.match(enriched[1].description, /🇬🇷 EL Subs/);
});

// --- Integration Tests: Default Open HTTP Server ---
await test('HTTP server serves manifest, catalog, meta, stream, subtitles, and health endpoints safely', async () => {
  const port = await getFreePort();
  const runtime = await startAddonServer({ ports: [port], envOverrides: { allowUrlDebridKeys: false } });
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

    // /api/addon-health
    const addonHealthRes = await fetch(`${baseUrl}/api/addon-health`);
    assert.equal(addonHealthRes.status, 200);
    const addonHealth = await addonHealthRes.json();
    assert.equal(addonHealth.status, 'active');
    assert.equal(addonHealth.urlDebridKeysDisabled, true);

    // /configure redirects to config HTML
    const cfgRes = await fetch(`${baseUrl}/configure`, { redirect: 'manual' });
    assert.equal(cfgRes.status, 302);
    assert.match(cfgRes.headers.get('location') || '', /bestplay-config_Version10\.html/);

    // /catalog curated Greek list returns deduped metas with IMDb ratings & EL sub badges + caches on 2nd call
    const greekCatRes = await fetch(`${baseUrl}/catalog/series/bestplay_greek_catalog.json`);
    assert.equal(greekCatRes.status, 200);
    const greekCatBody = await greekCatRes.json();
    assert.ok(Array.isArray(greekCatBody.metas) && greekCatBody.metas.length >= 5);
    assert.ok(greekCatBody.metas[0].imdbRating, 'Expected imdbRating on curated catalog item');
    assert.match(greekCatBody.metas[0].description, /⭐ /);
    assert.match(greekCatBody.metas[0].description, /🇬🇷 EL Subs/);

    const greekCatRes2 = await fetch(`${baseUrl}/catalog/series/bestplay_greek_catalog.json`);
    assert.equal(greekCatRes2.headers.get('x-cache'), 'HIT');

    // /meta with unresolved tmdb: ID without TMDB key returns clean { meta: null }
    const metaRes = await fetch(`${baseUrl}/meta/movie/tmdb:999999.json`);
    assert.equal(metaRes.status, 200);
    assert.deepEqual(await metaRes.json(), { meta: null });

    // /stream simulated timeout returns clean 200 with streams array
    const streamTimeoutRes = await fetch(`${baseUrl}/stream/movie/tt1234567.json?simulateTimeout=1`);
    assert.equal(streamTimeoutRes.status, 200);
    const streamTimeoutBody = await streamTimeoutRes.json();
    assert.ok(Array.isArray(streamTimeoutBody.streams), 'Expected streams array on simulated timeout');

    // /subtitles with unresolved tmdb: ID without TMDB key returns clean { subtitles: [] }
    const subTmdbRes = await fetch(`${baseUrl}/subtitles/movie/tmdb:999999.json`);
    assert.equal(subTmdbRes.status, 200);
    assert.deepEqual(await subTmdbRes.json(), { subtitles: [] });

    // /api/subtitles/sync.srt & translate.srt reject untrusted URLs cleanly with no-store
    const badSyncRes = await fetch(`${baseUrl}/api/subtitles/sync.srt?src=https://evil.example.com/a.srt&offset=500`);
    assert.equal(badSyncRes.status, 400);
    assert.equal(badSyncRes.headers.get('cache-control'), 'no-store');
    assert.ok((await badSyncRes.json())?.error);

    const badTrRes = await fetch(`${baseUrl}/api/subtitles/translate.srt?src=https://evil.example.com/a.srt`);
    assert.equal(badTrRes.status, 400);
    assert.equal(badTrRes.headers.get('cache-control'), 'no-store');

    // 400 on unsafe/invalid Stremio params across all core routes
    assert.equal((await fetch(`${baseUrl}/stream/invalidtype/tt1234567.json`)).status, 400);
    assert.equal((await fetch(`${baseUrl}/catalog/invalidtype/bestplay_trending_movies.json`)).status, 400);
    assert.equal((await fetch(`${baseUrl}/meta/invalidtype/tt1234567.json`)).status, 400);
    assert.equal((await fetch(`${baseUrl}/subtitles/invalidtype/tt1234567.json`)).status, 400);

    // 404 on unknown route
    assert.equal((await fetch(`${baseUrl}/does-not-exist`)).status, 404);
  } finally {
    await runtime.closeAll();
  }
});

// --- Integration Tests: Private Locked Server + Encrypted Install Link (bp1.*) ---
await test('Locked server enforces ACCESS_TOKEN and accepts AES-256-GCM encrypted bp1.* install links', async () => {
  const port = await getFreePort();
  const runtime = await startAddonServer({
    ports: [port],
    envOverrides: {
      accessToken: 'test-private-token-1234',
      linkEncryptionSecret: 'test-enc-secret-5678',
      tmdbApiKey: '',
    },
  });
  try {
    const addr = runtime.servers[0].address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // Unauthenticated access denied
    assert.equal((await fetch(`${baseUrl}/manifest.json`)).status, 403);
    assert.equal((await fetch(`${baseUrl}/bp1.invalid_tampered/manifest.json`)).status, 403);

    // Unauthenticated /health stays reachable for liveness probes
    assert.equal((await fetch(`${baseUrl}/health`)).status, 200);

    // Seal profile via authenticated /k/<token>/api/config/seal
    const sealRes = await fetch(`${baseUrl}/k/test-private-token-1234/api/config/seal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'p4',
        name: 'Private Kids',
        kidsOnly: true,
        maxRes: '1080p',
        maxSizeGb: 8,
        limit: 1,
        apiKey: 'SHOULD_STRIP',
      }),
    });
    assert.equal(sealRes.status, 200);
    assert.equal(sealRes.headers.get('cache-control'), 'no-store');
    const sealBody = await sealRes.json();
    assert.equal(sealBody.ok, true);
    assert.ok(sealBody.segment.startsWith('bp1.'));
    assert.equal(sealBody.manifestUrl.includes('test-private-token-1234'), false);

    // All core endpoints work through /bp1.<sealed>/ without raw ACCESS_TOKEN in URL
    const sBase = `${baseUrl}/${sealBody.segment}`;
    const mRes = await fetch(`${sBase}/manifest.json`);
    assert.equal(mRes.status, 200);
    const mJson = await mRes.json();
    assert.equal(validateManifest(mJson).valid, true);
    assert.equal(mJson.id, 'community.bestplay.kids.p4.el');
    assert.match(mJson.name, /Private Kids/);

    assert.equal((await fetch(`${sBase}/health`)).status, 200);
    assert.equal((await fetch(`${sBase}/catalog/series/bestplay_greek_catalog.json`)).status, 200);
    assert.equal((await fetch(`${sBase}/meta/movie/tmdb:1.json`)).status, 200);
    assert.equal((await fetch(`${sBase}/stream/movie/tt1234567.json?simulateTimeout=1`)).status, 200);
    assert.equal((await fetch(`${sBase}/subtitles/movie/tmdb:1.json`)).status, 200);
  } finally {
    await runtime.closeAll();
  }
});

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
