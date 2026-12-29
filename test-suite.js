import assert from 'node:assert/strict';
import net from 'node:net';
import {
  buildManifest,
  validateManifest,
  filterAndRankStreams,
  handleSyncedSubtitleRequest,
  startAddonServer,
} from './server.js';
import {
  parseSrtTimestampMs,
  formatSrtTimestampMs,
  parseSubtitleCuesMs,
  formatCuesMsAsSrt,
  checkAndRepairTiming,
  applyOffsetAndFps,
  detectFpsFromText,
  scoreSubtitleCandidateSync,
  rankSubtitlesGreekFirstGlobal,
} from './subtitle-sync.js';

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

// --- Unit Tests: Clean-Room Subtitle Sync ---
await test('parseSrtTimestampMs and formatSrtTimestampMs round-trip SRT/VTT timestamps', () => {
  assert.equal(parseSrtTimestampMs('01:02:03,456'), 3_723_456);
  assert.equal(parseSrtTimestampMs('00:01:05.250'), 65_250);
  assert.equal(parseSrtTimestampMs('02:10.500'), 130_500);
  assert.equal(parseSrtTimestampMs('-00:00:02,000'), -2_000);
  assert.equal(parseSrtTimestampMs('invalid'), null);
  assert.equal(formatSrtTimestampMs(3_723_456), '01:02:03,456');
  assert.equal(formatSrtTimestampMs(-500), '00:00:00,000');
});

await test('parseSubtitleCuesMs parses WebVTT and checkAndRepairTiming repairs defects', () => {
  const vtt = [
    '\uFEFFWEBVTT',
    '',
    'NOTE ignored metadata',
    '',
    '-00:00:01.000 --> 00:00:01.000',
    '<i>Καλημέρα</i>',
    '',
    '00:00:03.000 --> 00:00:02.000',
    'Inverted cue',
    '',
    '00:00:02.500 --> 00:00:25.000',
    'Overlapping and very long cue',
    '',
  ].join('\n');

  const parsed = parseSubtitleCuesMs(vtt);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].text, 'Καλημέρα');

  const { cues, report } = checkAndRepairTiming(parsed);
  assert.equal(cues.length, 3);
  assert.ok(report.negativeFixed >= 1);
  assert.ok(report.invertedFixed >= 1);
  assert.ok(report.clampedLongFixed >= 1);
  assert.ok(report.overlapsFixed >= 1);
  assert.equal(cues[0].startMs, 0);
  assert.ok(cues[1].startMs >= cues[0].endMs + 10);
  assert.ok(cues[2].startMs >= cues[1].endMs + 10);
  assert.ok(cues[2].endMs - cues[2].startMs <= 10_000);

  const srtOut = formatCuesMsAsSrt(cues);
  assert.match(srtOut, /^1\n00:00:00,000 --> /);
  assert.match(srtOut, /Καλημέρα/);
});

await test('applyOffsetAndFps applies 23.976->25 FPS scaling and +1500ms offset', () => {
  const input = [{ startMs: 100_000, endMs: 102_000, text: 'Sync test' }];
  const { cues, ratio, offsetMs } = applyOffsetAndFps(input, {
    offsetMs: 1500,
    sourceFps: 23.976,
    targetFps: 25,
  });
  assert.equal(offsetMs, 1500);
  assert.ok(Math.abs(ratio - 25 / 23.976) < 0.0001);
  const expectedStart = Math.round(100_000 * (25 / 23.976) + 1500);
  const expectedEnd = Math.round(102_000 * (25 / 23.976) + 1500);
  assert.equal(cues[0].startMs, expectedStart);
  assert.equal(cues[0].endMs, expectedEnd);
});

await test('detectFpsFromText and scoreSubtitleCandidateSync rank hash, size, release, and FPS', () => {
  assert.equal(detectFpsFromText('Movie.2024.1080p.23.976fps.BluRay-GRP.mkv'), 23.976);
  assert.equal(detectFpsFromText('Movie.2024.PAL.DVDRip.mkv'), 25);
  assert.equal(detectFpsFromText('Movie.2024.NTSC.mkv'), 29.97);

  const ctx = {
    releaseTokens: ['example', 'movie', '2024'],
    videoCut: 'bluray',
    videoGroup: 'sparks',
    videoHash: 'deadbeef01020304',
    videoSize: 4_500_000_000,
    videoFps: 23.976,
  };

  const hashSizeMatch = scoreSubtitleCandidateSync(
    {
      id: '1',
      url: 'https://opensubtitles.org/sub1.srt',
      title: 'Example.Movie.2024.1080p.BluRay.23.976fps-SPARKS.srt',
      m: 'hash',
      videoSize: 4_500_000_000,
      ai_translated: false,
    },
    'OpenSubtitles v3',
    100,
    ctx,
  );

  const badCam = scoreSubtitleCandidateSync(
    {
      id: '2',
      url: 'https://opensubtitles.org/sub2.srt',
      title: 'Example.Movie.2024.HDCAM.CD1.25fps.srt',
      videoSize: 1_000_000_000,
    },
    'OpenSubtitles v3',
    100,
    ctx,
  );

  const mismatchSize = scoreSubtitleCandidateSync(
    {
      id: '3',
      url: 'https://opensubtitles.org/sub3.srt',
      title: 'Example.Movie.2024.1080p.WEB-DL.srt',
      videoSize: 4_800_000_000,
    },
    'OpenSubtitles v3',
    100,
    ctx,
  );

  assert.equal(hashSizeMatch.isHashMatch, true);
  assert.equal(hashSizeMatch.isSizeMatch, true);
  assert.equal(hashSizeMatch.isExactSync, true);
  assert.equal(badCam.isBadRip, true);
  assert.ok(hashSizeMatch.score > mismatchSize.score);
  assert.ok(mismatchSize.score > badCam.score);
});

await test('rankSubtitlesGreekFirstGlobal puts Greek first, then translated backups, then diverse global tracks', () => {
  const ranked = rankSubtitlesGreekFirstGlobal({
    greekCandidates: [
      { score: 200, entry: { id: 'el-2', lang: 'ell', url: 'https://a.example/el2.srt' } },
      { score: 500, entry: { id: 'el-1', lang: 'ell', url: 'https://a.example/el1.srt' } },
      // Duplicate URL should be dropped
      { score: 100, entry: { id: 'el-dup', lang: 'ell', url: 'https://a.example/el1.srt' } },
    ],
    translatedGreekCandidates: [
      { score: 300, entry: { id: 'tr-1', lang: 'ell', url: 'https://a.example/tr1.srt' } },
    ],
    globalCandidates: [
      { score: 800, entry: { id: 'en-1', lang: 'eng', url: 'https://a.example/en1.srt' } },
      { score: 700, entry: { id: 'en-2', lang: 'eng', url: 'https://a.example/en2.srt' } },
      { score: 600, entry: { id: 'en-3', lang: 'eng', url: 'https://a.example/en3.srt' } },
      { score: 500, entry: { id: 'es-1', lang: 'spa', url: 'https://a.example/es1.srt' } },
      { score: 450, entry: { id: 'fr-1', lang: 'fra', url: 'https://a.example/fr1.srt' } },
    ],
    maxGreek: 6,
    maxGlobal: 4,
    maxTotal: 10,
  });

  assert.deepEqual(
    ranked.map((r) => r.id),
    ['el-1', 'el-2', 'tr-1', 'en-1', 'en-2', 'es-1', 'fr-1'],
  );
});

await test('handleSyncedSubtitleRequest repairs timing, applies offset/FPS, and handles untrusted/error fallback', async () => {
  // 1) Untrusted host -> immediate 400
  const badRes = await handleSyncedSubtitleRequest({
    srcUrl: 'https://evil.example.com/sub.srt',
  });
  assert.equal(badRes.status, 400);

  // 2) Valid trusted host with injected mock fetchText
  const mockSrt = [
    '1',
    '00:00:01,000 --> 00:00:00,500',
    'Hello Greek Sync',
    '',
    '2',
    '00:00:10,000 --> 00:00:12,000',
    'Second line',
    '',
  ].join('\n');

  const okRes = await handleSyncedSubtitleRequest({
    srcUrl: 'https://opensubtitles-v3.strem.io/sample.srt',
    offsetMs: 500,
    sourceFps: 23.976,
    targetFps: 25,
    fetchText: async () => mockSrt,
  });
  assert.equal(okRes.status, 200);
  assert.ok(okRes.report.repaired >= 1);
  assert.match(okRes.srt, /Hello Greek Sync/);
  assert.match(okRes.srt, /-->/);

  // 3) Upstream error -> immediate 502 fallback
  const errRes = await handleSyncedSubtitleRequest({
    srcUrl: 'https://opensubtitles-v3.strem.io/fail.srt',
    fetchText: async () => {
      throw new Error('Upstream unavailable');
    },
  });
  assert.equal(errRes.status, 502);
  assert.equal(errRes.srt, '');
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

    // /api/addon-health
    const addonHealthRes = await fetch(`${baseUrl}/api/addon-health`);
    assert.equal(addonHealthRes.status, 200);
    const addonHealth = await addonHealthRes.json();
    assert.equal(addonHealth.status, 'active');

    // /subtitles (invalid type -> 400; non-IMDb ID -> safe empty fallback)
    const badSubRes = await fetch(`${baseUrl}/subtitles/invalidtype/tt1234567.json`);
    assert.equal(badSubRes.status, 400);
    const fallbackSubRes = await fetch(`${baseUrl}/subtitles/movie/nonimdb123.json`);
    assert.equal(fallbackSubRes.status, 200);
    const fallbackSub = await fallbackSubRes.json();
    assert.deepEqual(fallbackSub.subtitles, []);

    // /api/subtitles/sync.srt (untrusted URL -> 400)
    const badSyncRes = await fetch(
      `${baseUrl}/api/subtitles/sync.srt?src=${encodeURIComponent('https://evil.example.com/a.srt')}`,
    );
    assert.equal(badSyncRes.status, 400);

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
