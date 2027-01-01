import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SharedSettingsStore,
  ArtworkProxyCache,
  isTailscaleOrLoopbackIp,
  isRequestAllowedByNetworkPolicy,
  buildContentSecurityPolicy,
  isAllowedArtworkUrl,
} from './secure-hub.js';
import {
  buildManifest,
  validateManifest,
  filterAndRankStreams,
  handleSyncedSubtitleRequest,
  fetchTextWithRedirects,
  startAddonServer,
  getConfig,
  detectVideoCodec,
  parseSeasonEpisode,
  matchEpisodePattern,
  pickVideoFileIds,
  buildStreamCacheKey,
  verifySingleCandidate,
} from './server.js';
import {
  normalizePlaybackProfile,
  parseReferenceQualityMeta,
  scoreReferenceQuality,
} from './quality-engine.js';
import {
  decodeSubtitleBuffer,
  parseSrtTimestampMs,
  formatSrtTimestampMs,
  parseSubtitleCuesMs,
  formatCuesMsAsSrt,
  checkAndRepairTiming,
  applyOffsetAndFps,
  alignCuesToReference,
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
  assert.equal(manifest.name, 'Plytherin');
  assert.equal(manifest.version, '12.6.0');
  assert.match(manifest.logo, /^https:\/\/bestplay\.example\.com\/(plytherin-logo\.(png|jpg|jpeg|webp|svg)|logo-256\.svg)$/);
  assert.match(manifest.background, /^https:\/\/bestplay\.example\.com\/(plytherin-background\.(png|jpg|jpeg|webp|svg)|background-1920\.svg)$/);
  assert.equal(manifest.logo.includes('/k/'), false);
  assert.equal(manifest.background.includes('/k/'), false);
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

// --- Unit Tests: Reference OLED Quality Engine ---
await test('normalizePlaybackProfile validates allowlist and defaults to tv_safe', () => {
  assert.equal(normalizePlaybackProfile('cinema_full'), 'cinema_full');
  assert.equal(normalizePlaybackProfile('CINEMA_FULL'), 'cinema_full');
  assert.equal(normalizePlaybackProfile('tv_safe'), 'tv_safe');
  assert.equal(normalizePlaybackProfile('invalid_profile'), 'tv_safe');
  assert.equal(normalizePlaybackProfile(''), 'tv_safe');
});

await test('Reference OLED Quality Engine: 4K Remux decisively beats fake 8K/AI Upscale under both profiles', () => {
  const mkStream = (id, title, sizeGb) => ({
    title: `${title}\n👤 80 💾 ${sizeGb} GB`,
    url: `https://real-debrid.com/${id}.mkv`,
    behaviorHints: { filename: title, videoSize: Math.round(sizeGb * 1024 ** 3) },
  });
  const inputs = [
    mkStream('fake8k', 'Dune.Part.Two.2024.8K.4320p.AI.Upscale.Topaz.HEVC.DDP5.1-FAKE.mkv', 45),
    mkStream('ai4k', 'Dune.Part.Two.2024.2160p.AI.Upscale.Topaz.HEVC.DDP5.1-FAKE.mkv', 45),
    mkStream('remux', 'Dune.Part.Two.2024.2160p.UHD.BluRay.REMUX.DV.P7.TrueHD.Atmos-GRP.mkv', 70),
  ];

  for (const profile of ['cinema_full', 'tv_safe']) {
    const res = filterAndRankStreams(inputs, {
      type: 'movie',
      hasDebrid: true,
      maxSizeGb: 100,
      maxResults: 5,
      playbackProfile: profile,
      durationSec: 9960,
    });
    // 8K/4320p is hard-rejected by HARD_UNPLAYABLE_PATTERN; AI Upscale 4K is demoted with warning badge
    assert.equal(res.streams.length, 2);
    assert.ok(res.stats.rejectedReasons.blocked_8k === 1 || res.stats.rejectedReasons.blocked_4320p === 1);
    assert.match(res.selectedMeta[0].displayFile, /REMUX/i, `Expected REMUX #1 under ${profile}`);
    assert.ok(
      res.selectedMeta[1].warningBadges.includes('⚠ AI/8K Upscale'),
      `Expected AI/8K warning badge under ${profile}`,
    );
  }
});

await test('Reference OLED Quality Engine: 4K REMUX > 4K WEB-DL > starved 4K x265', () => {
  const mkStream = (id, title, sizeGb) => ({
    title: `${title}\n👤 50 💾 ${sizeGb} GB`,
    url: `https://real-debrid.com/${id}.mkv`,
    behaviorHints: { filename: title, videoSize: Math.round(sizeGb * 1024 ** 3) },
  });
  const inputs = [
    mkStream('starved', 'Dune.Part.Two.2024.2160p.x265.10bit.AAC-YTS.mkv', 6),
    mkStream('webdl', 'Dune.Part.Two.2024.2160p.WEB-DL.HDR10.DDP.Atmos-NTb.mkv', 20),
    mkStream('remux', 'Dune.Part.Two.2024.2160p.UHD.BluRay.REMUX.HDR10.DDP.Atmos-GRP.mkv', 68),
  ];
  const res = filterAndRankStreams(inputs, {
    type: 'movie',
    hasDebrid: true,
    maxSizeGb: 100,
    maxResults: 5,
    playbackProfile: 'tv_safe',
    durationSec: 9960,
  });
  assert.match(res.selectedMeta[0].displayFile, /REMUX/i);
  assert.match(res.selectedMeta[1].displayFile, /WEB-DL/i);
  assert.match(res.selectedMeta[2].displayFile, /YTS/i);
});

await test('Reference OLED Quality Engine: DV P7 + TrueHD vs DV P8 Hybrid + HDR10 + DD+ Atmos flips between cinema_full and tv_safe', () => {
  const p7Meta = parseReferenceQualityMeta(
    'Dune.Part.Two.2024.2160p.UHD.BluRay.REMUX.DV.P7.TrueHD.Atmos-GRP.mkv',
    { sizeGb: 70, durationSec: 9960, type: 'movie', resolution: '4K' },
  );
  const p8Meta = parseReferenceQualityMeta(
    'Dune.Part.Two.2024.2160p.UHD.BluRay.REMUX.HYBRID.DV.P8.HDR10.DDP.Atmos-GRP.mkv',
    { sizeGb: 70, durationSec: 9960, type: 'movie', resolution: '4K' },
  );

  const p7Cinema = scoreReferenceQuality(p7Meta, { profile: 'cinema_full' });
  const p8Cinema = scoreReferenceQuality(p8Meta, { profile: 'cinema_full' });
  assert.ok(p7Cinema.scoreDelta > p8Cinema.scoreDelta, 'Expected DV P7 + TrueHD Atmos to beat DD+ Atmos in cinema_full');

  const p7Tv = scoreReferenceQuality(p7Meta, { profile: 'tv_safe' });
  const p8Tv = scoreReferenceQuality(p8Meta, { profile: 'tv_safe' });
  assert.ok(p8Tv.scoreDelta > p7Tv.scoreDelta, 'Expected DV P8 Hybrid + HDR10 + DD+ Atmos to beat DV P7 + TrueHD in tv_safe');
  assert.ok(p7Tv.warningBadges.includes('⚠ DV P7'));
  assert.ok(p7Tv.warningBadges.includes('⚠ Lossless'));
});

await test('Reference OLED Quality Engine: IMAX bonus does not rescue junk CAM/TS or starved files, and missing duration/size never throws', () => {
  const camImax = parseReferenceQualityMeta('Dune.2024.IMAX.HDTS.CAM.mkv', {
    sizeGb: 2,
    type: 'movie',
    resolution: '1080p',
  });
  const starvedImax = parseReferenceQualityMeta('Dune.2024.2160p.IMAX.x265.mkv', {
    sizeGb: 4,
    durationSec: 9960,
    type: 'movie',
    resolution: '4K',
  });
  const cleanImax = parseReferenceQualityMeta('Dune.2024.2160p.IMAX.UHD.BluRay.REMUX.HDR10.mkv', {
    sizeGb: 72,
    durationSec: 9960,
    type: 'movie',
    resolution: '4K',
  });
  const noSizeOrDur = parseReferenceQualityMeta('Malformed Release ???', {});
  assert.equal(noSizeOrDur.estimatedMbps, 0);

  const sCam = scoreReferenceQuality(camImax, { profile: 'cinema_full' });
  const sStarved = scoreReferenceQuality(starvedImax, { profile: 'cinema_full' });
  const sClean = scoreReferenceQuality(cleanImax, { profile: 'cinema_full' });
  assert.ok(sCam.scoreDelta < -4000);
  assert.ok(sStarved.scoreDelta < 0);
  assert.ok(sClean.scoreDelta > 2000);

  // High-bandwidth >90 Mbps badge check
  const highBwMeta = parseReferenceQualityMeta('Dune.2024.2160p.UHD.BluRay.REMUX.HDR10.mkv', {
    sizeGb: 110,
    durationSec: 9960,
    type: 'movie',
    resolution: '4K',
  });
  const highBwScore = scoreReferenceQuality(highBwMeta, { profile: 'cinema_full' });
  assert.ok(highBwMeta.estimatedMbps >= 90);
  assert.ok(highBwScore.warningBadges.includes('⚡ >90 Mbps'));
});

await test('Reference OLED Quality Engine: 32 GB 1080p REMUX beats starved 6 GB 2160p x265 in full filterAndRankStreams under both profiles', () => {
  const mkStream = (id, title, sizeGb) => ({
    title: `${title}\n👤 60 💾 ${sizeGb} GB`,
    url: `https://real-debrid.com/${id}.mkv`,
    behaviorHints: { filename: title, videoSize: Math.round(sizeGb * 1024 ** 3) },
  });
  const inputs = [
    mkStream('yts4k', 'Dune.Part.Two.2024.2160p.x265.10bit.AAC-YTS.mkv', 6),
    mkStream('remux1080', 'Dune.Part.Two.2024.1080p.BluRay.REMUX.AVC.DTS-HD.MA.5.1-EPSiLON.mkv', 32),
  ];
  for (const profile of ['cinema_full', 'tv_safe']) {
    const res = filterAndRankStreams(inputs, {
      type: 'movie',
      hasDebrid: true,
      maxSizeGb: 100,
      maxResults: 5,
      playbackProfile: profile,
      durationSec: 9960,
    });
    assert.equal(res.selectedMeta.length, 2);
    assert.match(res.selectedMeta[0].displayFile, /1080p\.BluRay\.REMUX/i, `Expected 1080p REMUX > starved 4K YTS under ${profile}`);
    assert.ok(res.selectedMeta[0].totalScore > res.selectedMeta[1].totalScore);
  }
});

await test('Reference OLED Quality Engine: ambiguous DV.HDR Remux (no explicit P7/P8) parses conservatively without crash', () => {
  const meta = parseReferenceQualityMeta(
    'Dune.Part.Two.2024.2160p.UHD.BluRay.REMUX.DV.HDR.TrueHD.Atmos.7.1-FraMeSToR.mkv',
    { sizeGb: 74, durationSec: 9960, type: 'movie', resolution: '4K' },
  );
  assert.equal(meta.sourceTier, '4K_REMUX');
  assert.equal(meta.hasDv, true);
  assert.equal(meta.dvProfile, 'P7'); // Remux without HYBRID/P8 defaults conservatively to P7 warning in tv_safe
  assert.equal(meta.hasHdr10Fallback, true);
  const sCinema = scoreReferenceQuality(meta, { profile: 'cinema_full' });
  const sTv = scoreReferenceQuality(meta, { profile: 'tv_safe' });
  assert.ok(sCinema.scoreDelta > 3000);
  assert.ok(sTv.warningBadges.includes('⚠ Lossless'));
});

await test('getConfig defaults maxStreamSizeGb to Remux-ready values and honors explicit env override', () => {
  const prevMax = process.env.MAX_STREAM_SIZE_GB;
  const prevProf = process.env.PLAYBACK_PROFILE;
  try {
    delete process.env.MAX_STREAM_SIZE_GB;
    process.env.PLAYBACK_PROFILE = 'tv_safe';
    assert.equal(getConfig().maxStreamSizeGb, 100);
    process.env.PLAYBACK_PROFILE = 'cinema_full';
    assert.equal(getConfig().maxStreamSizeGb, 120);
    process.env.MAX_STREAM_SIZE_GB = '40';
    assert.equal(getConfig().maxStreamSizeGb, 40);
  } finally {
    if (prevMax === undefined) delete process.env.MAX_STREAM_SIZE_GB;
    else process.env.MAX_STREAM_SIZE_GB = prevMax;
    if (prevProf === undefined) delete process.env.PLAYBACK_PROFILE;
    else process.env.PLAYBACK_PROFILE = prevProf;
  }
});

await test('detectVideoCodec infers HEVC for 4K UHD Remuxes without overriding explicit codec tags', () => {
  assert.equal(
    detectVideoCodec('Dune.Part.Two.2024.2160p.UHD.BluRay.REMUX.DV.P7.TrueHD.Atmos-FraMeSToR.mkv'),
    'H.265/HEVC',
  );
  assert.equal(
    detectVideoCodec('Example.2024.2160p.UHD.BluRay.AVC-GRP.mkv'),
    'H.264/AVC',
  );
  assert.equal(
    detectVideoCodec('Example.2024.2160p.UHD.H.264-GRP.mkv'),
    'H.264/AVC',
  );
  assert.equal(
    detectVideoCodec('Example.2024.2160p.WEB-DL.AV1-GRP.mkv'),
    'AV1',
  );
  assert.equal(
    detectVideoCodec('Example.2024.2160p.WEB-DL.VP9-GRP.mkv'),
    'VP9',
  );
});

// --- Unit Tests: Reference-Track Cue Alignment & Match-Aware Ranking ---
await test('alignCuesToReference recovers constant offsets, FPS drift, rejects bad cuts/short tracks, and detects noop', () => {
  // Deterministic non-uniform cue timeline across 20 minutes
  const baseCues = [];
  let cursor = 10_000;
  for (let i = 0; i < 60; i++) {
    const gap = 3_000 + ((i * 1973) % 11_000);
    cursor += gap;
    baseCues.push({ startMs: cursor, endMs: cursor + 2_200, text: `Line ${i + 1}` });
  }

  // 1) +3500 ms constant offset
  const refPlus = baseCues.map((c) => ({ ...c, startMs: c.startMs + 3500, endMs: c.endMs + 3500 }));
  const rPlus = alignCuesToReference(baseCues, refPlus);
  assert.equal(rPlus.aligned, true);
  assert.equal(rPlus.changed, true);
  assert.ok(Math.abs(rPlus.offsetMs - 3500) <= 200, `Expected ~+3500ms, got ${rPlus.offsetMs}`);
  assert.equal(rPlus.fpsRatio, 1);
  assert.ok(rPlus.confidence >= 0.9);

  // 2) -7200 ms constant offset
  const refMinus = baseCues.map((c) => ({ ...c, startMs: c.startMs - 7200, endMs: c.endMs - 7200 }));
  const rMinus = alignCuesToReference(baseCues, refMinus);
  assert.equal(rMinus.aligned, true);
  assert.equal(rMinus.changed, true);
  assert.ok(Math.abs(rMinus.offsetMs - (-7200)) <= 200, `Expected ~-7200ms, got ${rMinus.offsetMs}`);

  // 3) FPS drift 23.976 -> 25 combined with +1800 ms offset
  const ratio = 25 / 23.976;
  const refFps = baseCues.map((c) => ({
    ...c,
    startMs: Math.round(c.startMs * ratio + 1800),
    endMs: Math.round(c.endMs * ratio + 1800),
  }));
  const rFps = alignCuesToReference(baseCues, refFps);
  assert.equal(rFps.aligned, true);
  assert.equal(rFps.changed, true);
  assert.ok(Math.abs(rFps.fpsRatio - ratio) < 0.005, `Expected ratio ~${ratio}, got ${rFps.fpsRatio}`);
  assert.ok(Math.abs(rFps.offsetMs - 1800) <= 300, `Expected ~+1800ms, got ${rFps.offsetMs}`);

  // 4) Already-aligned (<= 250 ms jitter) -> noop
  const refJitter = baseCues.map((c, i) => ({
    ...c,
    startMs: c.startMs + (i % 2 === 0 ? 120 : -90),
    endMs: c.endMs + (i % 2 === 0 ? 120 : -90),
  }));
  const rNoop = alignCuesToReference(baseCues, refJitter);
  assert.equal(rNoop.aligned, true);
  assert.equal(rNoop.changed, false);
  assert.equal(rNoop.reason, 'already_aligned');

  // 5) Unrelated random timings -> rejected by confidence gate
  const randomRef = baseCues.map((c, i) => ({
    ...c,
    startMs: ((i * 37_123) % 600_000) + 5_000,
    endMs: ((i * 37_123) % 600_000) + 7_000,
  })).sort((a, b) => a.startMs - b.startMs);
  const rBad = alignCuesToReference(baseCues, randomRef);
  assert.equal(rBad.aligned, false);

  // 6) Mid-episode +12s cut (first half matches, second half jumps) -> rejected
  const cutRef = baseCues.map((c, i) => ({
    ...c,
    startMs: c.startMs + (i >= 30 ? 12_000 : 0),
    endMs: c.endMs + (i >= 30 ? 12_000 : 0),
  }));
  const rCut = alignCuesToReference(baseCues, cutRef);
  assert.equal(rCut.aligned, false, 'Mid-episode +12s cut must not pass confidence gate');

  // 7) Insufficient cues (< 20) -> rejected safely
  const rShort = alignCuesToReference(baseCues.slice(0, 10), refPlus.slice(0, 10));
  assert.equal(rShort.aligned, false);
  assert.equal(rShort.reason, 'insufficient_cues');
});

await test('handleSyncedSubtitleRequest with refUrl aligns cues, blocks untrusted refUrl, and falls back safely', async () => {
  const buildSrt = (offsetMs) => {
    const lines = [];
    let t = 10_000;
    for (let i = 0; i < 40; i++) {
      t += 3_000 + ((i * 1301) % 5_000);
      const s = formatSrtTimestampMs(t + offsetMs);
      const e = formatSrtTimestampMs(t + offsetMs + 2_000);
      lines.push(`${i + 1}\n${s} --> ${e}\nΚαλημέρα ${i + 1}`);
    }
    return lines.join('\n\n') + '\n';
  };

  // 1) Happy path alignment (+4000 ms)
  const okAlign = await handleSyncedSubtitleRequest({
    srcUrl: 'https://opensubtitles-v3.strem.io/el-src.srt',
    refUrl: 'https://opensubtitles-v3.strem.io/en-ref.srt',
    fetchText: async (u) => (u.includes('en-ref') ? buildSrt(4000) : buildSrt(0)),
  });
  assert.equal(okAlign.status, 200);
  assert.equal(okAlign.alignStatus, 'aligned');
  assert.ok(Math.abs(okAlign.offsetMs - 4000) <= 200);
  assert.ok(okAlign.alignConfidence >= 0.9);
  assert.match(okAlign.srt, /Καλημέρα 1/);

  // 2) Untrusted refUrl -> 400
  const badRef = await handleSyncedSubtitleRequest({
    srcUrl: 'https://opensubtitles-v3.strem.io/el-src.srt',
    refUrl: 'http://127.0.0.1/secret.srt',
  });
  assert.equal(badRef.status, 400);

  // 3) Failing refUrl -> graceful 200 fallback to repaired unshifted source
  const fallbackRef = await handleSyncedSubtitleRequest({
    srcUrl: 'https://opensubtitles-v3.strem.io/el-src.srt',
    refUrl: 'https://opensubtitles-v3.strem.io/broken-ref.srt',
    fetchText: async (u) => {
      if (u.includes('broken-ref')) throw new Error('ref timeout');
      return buildSrt(0);
    },
  });
  assert.equal(fallbackRef.status, 200);
  assert.equal(fallbackRef.alignStatus, 'fallback');
  assert.match(fallbackRef.srt, /Καλημέρα 1/);
});

await test('rankSubtitlesGreekFirstGlobal enforces match-aware ordering', () => {
  // Case A: aligned human Greek -> matched Auto-Sync -> unmatched human Greek -> global
  const orderA = rankSubtitlesGreekFirstGlobal({
    greekCandidates: [
      { score: 500, isExactSync: false, entry: { id: 'el-unmatched', lang: 'ell', url: 'https://a/el-u.srt' } },
    ],
    alignedGreekCandidates: [
      { score: 1000, entry: { id: 'el-aligned', lang: 'ell', url: 'https://a/el-align.srt' } },
    ],
    translatedGreekCandidates: [
      { score: 800, isExactSync: true, entry: { id: 'tr-matched', lang: 'ell', url: 'https://a/tr-m.srt' } },
    ],
    globalCandidates: [
      { score: 900, entry: { id: 'en-1', lang: 'eng', url: 'https://a/en1.srt' } },
    ],
  });
  assert.deepEqual(
    orderA.map((x) => x.id),
    ['el-aligned', 'tr-matched', 'el-unmatched', 'en-1'],
  );

  // Case B: no aligned track -> matched Auto-Sync outranks unmatched human Greek
  const orderB = rankSubtitlesGreekFirstGlobal({
    greekCandidates: [
      { score: 500, isExactSync: false, entry: { id: 'el-unmatched', lang: 'ell', url: 'https://a/el-u.srt' } },
    ],
    translatedGreekCandidates: [
      { score: 800, isExactSync: true, entry: { id: 'tr-matched', lang: 'ell', url: 'https://a/tr-m.srt' } },
    ],
    globalCandidates: [
      { score: 900, entry: { id: 'en-1', lang: 'eng', url: 'https://a/en1.srt' } },
    ],
  });
  assert.deepEqual(
    orderB.map((x) => x.id),
    ['tr-matched', 'el-unmatched', 'en-1'],
  );

  // Case C: matched human Greek still beats everything!
  const orderC = rankSubtitlesGreekFirstGlobal({
    greekCandidates: [
      { score: 900, isExactSync: true, entry: { id: 'el-matched', lang: 'ell', url: 'https://a/el-m.srt' } },
      { score: 500, isExactSync: false, entry: { id: 'el-unmatched', lang: 'ell', url: 'https://a/el-u.srt' } },
    ],
    translatedGreekCandidates: [
      { score: 800, isExactSync: true, entry: { id: 'tr-matched', lang: 'ell', url: 'https://a/tr-m.srt' } },
    ],
    globalCandidates: [],
  });
  assert.deepEqual(
    orderC.map((x) => x.id),
    ['el-matched', 'tr-matched', 'el-unmatched'],
  );
});

// --- Unit Tests: Strict Fail-Closed Episode Matching & Season-Pack File Selection ---
await test('matchEpisodePattern strictly validates SxxExx, ranges, and rejects wrong episodes or bare packs', () => {
  const se = { season: 6, episode: 2 };

  // Accepted exact formats & multi-episode ranges (double/triple) containing E02
  for (const title of [
    'Emily.in.Paris.S06E02.1080p.NF.WEB-DL.mkv',
    'emily.in.paris.s06e02.2160p.web-dl.mkv',
    'Emily.in.Paris.6x02.WEB-DL.mkv',
    'Emily.in.Paris.06x02.WEB-DL.mkv',
    'Emily.in.Paris.S06.E02.HDR10.mkv',
    'Emily.in.Paris.S06E01E02.1080p.NF.WEB-DL.mkv',
    'Emily.in.Paris.S06E01-E02.1080p.NF.WEB-DL.mkv',
    'Emily.in.Paris.S06E02E03.1080p.mkv',
  ]) {
    const m = matchEpisodePattern(title, se);
    assert.equal(m.exact, true, `Expected exact match for ${title}`);
    assert.equal(m.wrongEpisode, false, `Expected not wrongEpisode for ${title}`);
  }

  // Wide season-pack ranges MUST return { exact: false, wrongEpisode: false } (dropped fail-closed)
  for (const title of [
    'Emily.in.Paris.S06E01-E08.2160p.NF.WEB-DL',
    'Emily.in.Paris.S06E01-08.2160p.NF.WEB-DL',
    'Emily.in.Paris.S06E08-E01.2160p.NF.WEB-DL',
  ]) {
    assert.deepEqual(matchEpisodePattern(title, se), { exact: false, wrongEpisode: false }, `Expected ambiguous for ${title}`);
  }

  // Rejected wrong episodes
  for (const title of [
    'Emily.in.Paris.S06E01.2160p.NF.WEB-DL.mkv',
    'Emily.in.Paris.S06E03.1080p.NF.WEB-DL.mkv',
    'Emily.in.Paris.S05E02.1080p.NF.WEB-DL.mkv',
    'Emily.in.Paris.S06E12.1080p.NF.WEB-DL.mkv',
    'Emily.in.Paris.S06E20.1080p.NF.WEB-DL.mkv',
  ]) {
    const m = matchEpisodePattern(title, se);
    assert.equal(m.exact, false, `Expected exact=false for ${title}`);
    assert.equal(m.wrongEpisode, true, `Expected wrongEpisode=true for ${title}`);
  }

  // Bare season pack with digits from year/resolution/codec/audio MUST NOT match E02
  const barePack = 'Emily.in.Paris.S06.2026.2160p.NF.WEB-DL.H265.10bit.DDP2.0.AAC2.0.5.1.mkv';
  const bp = matchEpisodePattern(barePack, se);
  assert.equal(bp.exact, false, 'Bare season pack must not match episode 2 via 2026/2160p/DDP2.0');
  assert.equal(bp.wrongEpisode, false);
});

await test('filterAndRankStreams strictly enforces S06E02 fail-closed across #1 4K and #2 EON Safe', () => {
  const mkEp = (id, filename, sizeGb, extraTitle = '') => ({
    title: `${extraTitle || filename}\n👤 50 💾 ${sizeGb} GB`,
    url: `https://real-debrid.com/${id}.mkv`,
    behaviorHints: { filename, videoSize: Math.round(sizeGb * 1024 ** 3) },
  });

  const pool = [
    mkEp('wrong-e01-4k', 'Emily.in.Paris.S06E01.2160p.NF.WEB-DL.DV.Atmos-FLUX.mkv', 4.5),
    mkEp('bare-pack-4k', 'Emily.in.Paris.S06.2026.2160p.NF.WEB-DL.DDP5.1-FLUX.mkv', 25),
    mkEp('wide-range-pack', 'Emily.in.Paris.S06E01-E08.2160p.NF.WEB-DL.DDP5.1-FLUX.mkv', 30),
    mkEp('inner-mismatch', 'Emily.in.Paris.S06.2026.2160p.NF.WEB-DL.mkv', 4.0, 'Emily.in.Paris.S06E02.2160p.NF.WEB-DL'),
    mkEp('extras-file', 'Emily.in.Paris.S06E02.Extras.1080p.NF.WEB-DL.mkv', 1.2),
    mkEp('wrong-e03-eon', 'Emily.in.Paris.S06E03.1080p.NF.WEB-DL.DDP5.1-FLUX.mkv', 2.0),
    mkEp('right-e02-4k', 'Emily.in.Paris.S06E02.2160p.NF.WEB-DL.HDR10.TrueHD.Atmos-FLUX.mkv', 4.2),
    mkEp('right-e02-1080', 'Emily.in.Paris.S06E02.1080p.NF.WEB-DL.DDP5.1-FLUX.mkv', 1.9),
  ];

  // Even under allowRelaxedFallback=true, wrong episodes, extras, and bare/wide-range season packs MUST be rejected!
  const res = filterAndRankStreams(pool, {
    type: 'series',
    hasDebrid: true,
    maxSizeGb: 100,
    maxResults: 5,
    targetEpisode: { season: 6, episode: 2 },
    allowRelaxedFallback: true,
    playbackProfile: 'cinema_full',
  });

  assert.equal(res.streams.length, 2, 'Only the two confirmed S06E02 streams may remain');
  assert.match(res.selectedMeta[0].displayFile, /S06E02/i);
  assert.match(res.selectedMeta[1].displayFile, /S06E02/i);
  assert.match(res.streams[1].name, /EON Safe/);
  assert.equal(res.stats.rejectedReasons.wrong_episode_mismatch, 2);
  assert.equal(res.stats.rejectedReasons.ambiguous_episode_unconfirmed, 3);
  assert.equal(res.stats.rejectedReasons.blocked_sample_or_extra, 1);
});

await test('pickVideoFileIds selects exact episode ignoring larger wrong episodes and fails closed when missing', () => {
  const files = [
    { id: 1, path: '/Emily.in.Paris.S06/Emily.in.Paris.S06E01.2160p.mkv', bytes: 5_000_000_000 },
    { id: 2, path: '/Emily.in.Paris.S06/sample.mkv', bytes: 50_000_000 },
    { id: 3, path: '/Emily.in.Paris.S06/Emily.in.Paris.S06E02.2160p.mkv', bytes: 3_200_000_000 },
  ];
  assert.deepEqual(pickVideoFileIds(files, { season: 6, episode: 2 }), [3]);

  // Missing E09 must return [] (NEVER fall back to largest E01!)
  assert.deepEqual(pickVideoFileIds(files, { season: 6, episode: 9 }), []);

  // parseSeasonEpisode + stream cache-key isolation between E01 and E02
  const ep1 = parseSeasonEpisode('tt8962124:6:1');
  const ep2 = parseSeasonEpisode('tt8962124:6:2');
  assert.notDeepEqual(ep1, ep2);
  assert.deepEqual(ep2, { season: 6, episode: 2 });

  const keyEp1 = buildStreamCacheKey({
    envConfig: { playbackProfile: 'tv_safe' },
    parsedConfig: { debridProvider: 'realdebrid', maxRes: '4k', kidsOnly: false, maxSizeGb: 100, maxResults: 2 },
    type: 'series',
    cleanId: 'tt8962124:6:1',
  });
  const keyEp2 = buildStreamCacheKey({
    envConfig: { playbackProfile: 'tv_safe' },
    parsedConfig: { debridProvider: 'realdebrid', maxRes: '4k', kidsOnly: false, maxSizeGb: 100, maxResults: 2 },
    type: 'series',
    cleanId: 'tt8962124:6:2',
  });
  assert.notEqual(keyEp1, keyEp2);
  assert.match(keyEp1, /series:tt8962124:6:1$/);
  assert.match(keyEp2, /series:tt8962124:6:2$/);
});

await test('verifySingleCandidate() rejects wrong-episode/pack/sample CDN redirects while allowing S06E02 and opaque paths', async () => {
  const targetEpisode = { season: 6, episode: 2 };
  const mkCand = (id) => ({
    name: 'BestPlay 4K UHD ⚡\n2160p · HDR10 · DD+',
    title: 'Emily.in.Paris.S06E02.2160p.NF.WEB-DL.DDP5.1-FLUX.mkv\n💾 4.2 GB',
    url: `https://torrentio.strem.fun/realdebrid/tok/${id}`,
    behaviorHints: {
      notWebReady: true,
      filename: 'Emily.in.Paris.S06E02.2160p.NF.WEB-DL.DDP5.1-FLUX.mkv',
      videoSize: 4500000000,
    },
  });

  // 1) Redirect to S06E01 on Debrid CDN -> MUST reject
  const badWrongEp = await verifySingleCandidate(mkCand('wrong-e01'), {}, {
    targetEpisode,
    isCloudRender: true,
    probeRedirect: async () => ({
      status: 302,
      location: 'https://iad1.download.real-debrid.com/d/ABC123/Emily.in.Paris.S06E01.2160p.NF.WEB-DL.mkv',
      contentDisposition: '',
    }),
  });
  assert.equal(badWrongEp.hardDead, true);
  assert.equal(badWrongEp.rejectReason, 'cdn_redirect_episode_mismatch');

  // 2) Redirect to wide season pack range (S06E01-E08) -> MUST reject
  const badPack = await verifySingleCandidate(mkCand('pack-range'), {}, {
    targetEpisode,
    isCloudRender: true,
    probeRedirect: async () => ({
      status: 302,
      location: 'https://iad1.download.real-debrid.com/d/ABC123/Emily.in.Paris.S06E01-E08.2160p.NF.WEB-DL.mkv',
      contentDisposition: '',
    }),
  });
  assert.equal(badPack.hardDead, true);
  assert.equal(badPack.rejectReason, 'cdn_redirect_episode_mismatch');

  // 3) Redirect to sample/extra -> MUST reject
  const badSample = await verifySingleCandidate(mkCand('sample-file'), {}, {
    targetEpisode,
    isCloudRender: true,
    probeRedirect: async () => ({
      status: 302,
      location: 'https://iad1.download.real-debrid.com/d/ABC123/Emily.in.Paris.S06E02.Sample.mkv',
      contentDisposition: '',
    }),
  });
  assert.equal(badSample.hardDead, true);
  assert.equal(badSample.rejectReason, 'cdn_redirect_sample_or_extra');

  // 4) Redirect to matching S06E02 -> MUST allow and preserve behaviorHints
  const goodExact = await verifySingleCandidate(mkCand('good-e02'), {}, {
    targetEpisode,
    isCloudRender: true,
    probeRedirect: async () => ({
      status: 302,
      location: 'https://iad1.download.real-debrid.com/d/ABC123/Emily.in.Paris.S06E02.2160p.NF.WEB-DL.mkv',
      contentDisposition: '',
    }),
  });
  assert.ok(goodExact.stream);
  assert.equal(
    goodExact.stream.url,
    'https://iad1.download.real-debrid.com/d/ABC123/Emily.in.Paris.S06E02.2160p.NF.WEB-DL.mkv',
  );
  assert.equal(goodExact.meta.cdnOpaquePath, false);

  // 5) Redirect to opaque hashed CDN path -> MUST NOT falsely drop
  const goodOpaque = await verifySingleCandidate(mkCand('opaque-cdn'), {}, {
    targetEpisode,
    isCloudRender: true,
    probeRedirect: async () => ({
      status: 302,
      location: 'https://iad1.download.real-debrid.com/d/9F8A7B6C5D/a1b2c3d4e5f60718.mkv',
      contentDisposition: '',
    }),
  });
  assert.ok(goodOpaque.stream);
  assert.equal(
    goodOpaque.stream.url,
    'https://iad1.download.real-debrid.com/d/9F8A7B6C5D/a1b2c3d4e5f60718.mkv',
  );
  assert.equal(goodOpaque.meta.cdnOpaquePath, true);
});

await test('filterAndRankStreams() keeps EON Safe slot #2 at healthy 4K DD+ when available, falls back to 1080p otherwise, and excludes DV P7 / VC-1', () => {
  const mkMovie = (id, filename, sizeGb) => ({
    title: `${filename}\n👤 80 💾 ${sizeGb} GB`,
    url: `https://real-debrid.com/${id}.mkv`,
    behaviorHints: { filename, videoSize: Math.round(sizeGb * 1024 ** 3) },
  });

  // Case A: Two distinct healthy 4K DD+ HEVC releases + a 1080p H.264 release -> slot #2 MUST stay 4K DD+ HEVC (no forced 1080p/H.264 downgrade)
  const two4kPool = [
    mkMovie('4k-1', 'Movie.2025.2160p.WEB-DL.DV.P8.HDR10.HEVC.DDP.Atmos-FLUX.mkv', 22),
    mkMovie('4k-2', 'Movie.2025.2160p.WEB-DL.HDR10.HEVC.DDP5.1-NTb.mkv', 18),
    mkMovie('1080-1', 'Movie.2025.1080p.WEB-DL.H264.DDP5.1-GRP.mkv', 8),
  ];
  const resTwo4k = filterAndRankStreams(two4kPool, {
    type: 'movie',
    hasDebrid: true,
    maxSizeGb: 100,
    maxResults: 2,
    playbackProfile: 'tv_safe',
  });
  assert.equal(resTwo4k.streams.length, 2);
  assert.match(resTwo4k.streams[1].name, /EON Safe/);
  assert.equal(resTwo4k.selectedMeta[1].resolution, '4K');
  assert.equal(resTwo4k.selectedMeta[1].videoCodec, 'H.265/HEVC');
  assert.equal(resTwo4k.selectedMeta[1].isEonSafe, true);

  // Case B: Slot #1 is DV P7 + TrueHD Remux, plus a starved 4K PSA and a healthy 1080p DD+ -> slot #2 skips starved 4K and DV P7/VC-1, picking healthy 1080p
  const fallbackPool = [
    mkMovie('remux-p7', 'Movie.2025.2160p.UHD.BluRay.REMUX.DV.P7.TrueHD.Atmos-FraMeSToR.mkv', 65),
    mkMovie('4k-p7-ddp', 'Movie.2025.2160p.UHD.BluRay.REMUX.DV.P7.DDP5.1-GRP.mkv', 45),
    mkMovie('1080-vc1', 'Movie.2025.1080p.BluRay.VC-1.DDP5.1-OLD.mkv', 18),
    mkMovie('4k-starved', 'Movie.2025.2160p.WEB-DL.x265.PSA.DDP5.1.mkv', 3.5),
    mkMovie('1080-healthy', 'Movie.2025.1080p.WEB-DL.H264.DDP5.1-NTb.mkv', 9),
  ];
  const resFallback = filterAndRankStreams(fallbackPool, {
    type: 'movie',
    hasDebrid: true,
    maxSizeGb: 100,
    maxResults: 2,
    playbackProfile: 'cinema_full',
  });
  assert.equal(resFallback.streams.length, 2);
  assert.match(resFallback.streams[1].name, /EON Safe/);
  assert.equal(resFallback.selectedMeta[1].resolution, '1080p');
  assert.equal(resFallback.selectedMeta[1].displayFile, 'Movie.2025.1080p.WEB-DL.H264.DDP5.1-NTb.mkv');
  assert.equal(detectVideoCodec('Movie.2025.1080p.BluRay.VC-1.DDP5.1-OLD.mkv'), 'VC-1');
});

await test('behaviorHints.bingeGroup is deterministic and matches across S06E02 and S06E03 for the same quality tier', () => {
  const mkEp = (filename, sizeGb, upstreamBinge) => ({
    title: `${filename}\n👤 60 💾 ${sizeGb} GB`,
    url: `https://real-debrid.com/${filename}`,
    behaviorHints: {
      filename,
      videoSize: Math.round(sizeGb * 1024 ** 3),
      bingeGroup: upstreamBinge,
    },
  });

  const e02 = filterAndRankStreams(
    [
      mkEp('Emily.in.Paris.S06E02.2160p.NF.WEB-DL.DV.P8.HEVC.DDP.Atmos-FLUX.mkv', 4.4, 'torrentio|e02-hash-a'),
      mkEp('Emily.in.Paris.S06E02.2160p.NF.WEB-DL.HDR10.HEVC.DDP5.1-NTb.mkv', 3.9, 'comet|e02-hash-b'),
    ],
    {
      type: 'series',
      hasDebrid: true,
      maxSizeGb: 100,
      maxResults: 2,
      targetEpisode: { season: 6, episode: 2 },
      playbackProfile: 'tv_safe',
    },
  );

  const e03 = filterAndRankStreams(
    [
      mkEp('Emily.in.Paris.S06E03.2160p.NF.WEB-DL.DV.P8.HEVC.DDP.Atmos-CMRG.mkv', 4.1, 'meteor|e03-hash-x'),
      mkEp('Emily.in.Paris.S06E03.2160p.NF.WEB-DL.HDR10.HEVC.DDP5.1-Kitsune.mkv', 3.7, 'sootio|e03-hash-y'),
    ],
    {
      type: 'series',
      hasDebrid: true,
      maxSizeGb: 100,
      maxResults: 2,
      targetEpisode: { season: 6, episode: 3 },
      playbackProfile: 'tv_safe',
    },
  );

  assert.equal(e02.streams.length, 2);
  assert.equal(e03.streams.length, 2);
  assert.ok(e02.streams[0].behaviorHints.bingeGroup);
  assert.ok(e02.streams[1].behaviorHints.bingeGroup);
  assert.equal(e02.streams[0].behaviorHints.bingeGroup, e03.streams[0].behaviorHints.bingeGroup);
  assert.equal(e02.streams[1].behaviorHints.bingeGroup, e03.streams[1].behaviorHints.bingeGroup);
  assert.notEqual(e02.streams[0].behaviorHints.bingeGroup, e02.streams[1].behaviorHints.bingeGroup);
  assert.equal(e02.streams[0].behaviorHints.notWebReady, true);
  assert.equal(e02.streams[0].behaviorHints.filename, 'Emily.in.Paris.S06E02.2160p.NF.WEB-DL.DV.P8.HEVC.DDP.Atmos-FLUX.mkv');
  assert.equal(e02.streams[0].behaviorHints.videoSize, Math.round(4.4 * 1024 ** 3));
});

// --- Unit Tests: Greek Multi-Encoding Decoding ---
await test('decodeSubtitleBuffer decodes UTF-8 BOM, Windows-1253, ISO-8859-7, and UTF-16 LE/BE', () => {
  // 1) UTF-8 with BOM + Greek accents
  const utf8Str = '1\n00:00:01,000 --> 00:00:03,000\nΚαλημέρα κόσμε: ά, έ, ή, ί, ό, ύ, ώ\n';
  const utf8BomBuf = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(utf8Str, 'utf8')]);
  const utf8Decoded = decodeSubtitleBuffer(utf8BomBuf);
  assert.equal(utf8Decoded, utf8Str);
  assert.ok(!utf8Decoded.includes('\uFEFF'));
  assert.ok(!utf8Decoded.includes('\uFFFD'));

  // 2) Windows-1253 Greek bytes ('Άλφα Καλημέρα άέήίόύώ' -> 0xA2 for 'Ά')
  const win1253Buf = Buffer.from([
    0xa2, 0xeb, 0xf6, 0xe1, 0x20,
    0xca, 0xe1, 0xeb, 0xe7, 0xec, 0xdd, 0xf1, 0xe1, 0x20,
    0xdc, 0xdd, 0xde, 0xdf, 0xfc, 0xfd, 0xfe,
  ]);
  const win1253Decoded = decodeSubtitleBuffer(win1253Buf);
  assert.equal(win1253Decoded, 'Άλφα Καλημέρα άέήίόύώ');
  assert.ok(!win1253Decoded.includes('\uFFFD'));

  // 3) ISO-8859-7 explicit content-type ('Άλφα' -> 0xB6 for 'Ά')
  const iso88597Buf = Buffer.from([0xb6, 0xeb, 0xf6, 0xe1]);
  const isoDecoded = decodeSubtitleBuffer(iso88597Buf, 'text/plain; charset=iso-8859-7');
  assert.equal(isoDecoded, 'Άλφα');
  assert.ok(!isoDecoded.includes('\uFFFD'));

  // 4) UTF-16 LE with BOM
  const sampleSrt = '1\n00:00:01,000 --> 00:00:03,000\nΚαλημέρα\n';
  const utf16LeBuf = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(sampleSrt, 'utf16le')]);
  const utf16LeCues = parseSubtitleCuesMs(decodeSubtitleBuffer(utf16LeBuf));
  assert.equal(utf16LeCues.length, 1);
  assert.equal(utf16LeCues[0].text, 'Καλημέρα');

  // 5) UTF-16 BE with BOM
  const lePayload = Buffer.from(sampleSrt, 'utf16le');
  const bePayload = Buffer.alloc(lePayload.length);
  for (let i = 0; i < lePayload.length; i += 2) {
    bePayload[i] = lePayload[i + 1];
    bePayload[i + 1] = lePayload[i];
  }
  const utf16BeBuf = Buffer.concat([Buffer.from([0xfe, 0xff]), bePayload]);
  const utf16BeCues = parseSubtitleCuesMs(decodeSubtitleBuffer(utf16BeBuf));
  assert.equal(utf16BeCues.length, 1);
  assert.equal(utf16BeCues[0].text, 'Καλημέρα');
});

// --- Integration Tests: Redirect SSRF Protection & Oversize Abort ---
await test('fetchTextWithRedirects blocks untrusted redirects, malformed Location, redirect limit, and oversize responses', async () => {
  let secretHit = false;
  const mockSrv = http.createServer((req, res) => {
    if (req.url === '/secret') {
      secretHit = true;
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('SECRET');
      return;
    }
    if (req.url === '/redir-local') {
      res.writeHead(302, { Location: `http://127.0.0.1:${mockSrv.address().port}/secret` });
      res.end();
      return;
    }
    if (req.url === '/redir-evil') {
      res.writeHead(302, { Location: 'https://evil.example/sub.srt' });
      res.end();
      return;
    }
    if (req.url === '/redir-malformed') {
      res.writeHead(302, { Location: 'http://[::1' });
      res.end();
      return;
    }
    if (req.url === '/redir-loop') {
      res.writeHead(302, { Location: 'https://opensubtitles.org/loop.srt' });
      res.end();
      return;
    }
    if (req.url === '/oversize') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('A'.repeat(2 * 1024 * 1024 + 4096));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=windows-1253' });
    res.end(Buffer.from([0xca, 0xe1, 0xeb, 0xe7, 0xec, 0xdd, 0xf1, 0xe1]));
  });

  await new Promise((resolve) => mockSrv.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${mockSrv.address().port}`;
  try {
    // 1) Redirect to local/internal IP blocked by default isTrustedSubtitleUrl
    await assert.rejects(
      () => fetchTextWithRedirects(`${base}/redir-local`),
      /Untrusted redirect target URL/,
    );
    assert.equal(secretHit, false, 'Must not follow redirect to internal endpoint');

    // 2) Redirect to untrusted HTTPS domain blocked
    await assert.rejects(
      () => fetchTextWithRedirects(`${base}/redir-evil`),
      /Untrusted redirect target URL/,
    );

    // 3) Malformed Location header rejected cleanly
    await assert.rejects(
      () => fetchTextWithRedirects(`${base}/redir-malformed`),
      /Malformed redirect Location/,
    );

    // 4) Redirect limit exceeded rejected cleanly
    await assert.rejects(
      () => fetchTextWithRedirects(`${base}/redir-loop`, { redirectsLeft: 0 }),
      /Too many redirects/,
    );

    // 5) Oversize (> 2 MB) aborts immediately
    await assert.rejects(
      () => fetchTextWithRedirects(`${base}/oversize`),
      /exceeds maximum size/,
    );

    // 6) Legacy Windows-1253 response decoded cleanly via Content-Type header
    const decodedGreek = await fetchTextWithRedirects(`${base}/win1253`);
    assert.equal(decodedGreek, 'Καλημέρα');

    // 7) handleSyncedSubtitleRequest maps Untrusted redirect target URL to HTTP 400
    const syncRedir = await handleSyncedSubtitleRequest({
      srcUrl: 'https://opensubtitles-v3.strem.io/redir.srt',
      fetchText: async () => {
        throw new Error('Untrusted redirect target URL');
      },
    });
    assert.equal(syncRedir.status, 400);
    assert.equal(syncRedir.error, 'Untrusted subtitle redirect URL');
  } finally {
    await new Promise((resolve) => mockSrv.close(() => resolve()));
  }
});

// --- Integration Tests: Live HTTP Endpoints ---
await test('HTTP server starts on an ephemeral free port and serves core endpoints', async () => {
  const port = await getFreePort();
  const runtime = await startAddonServer({ ports: [port] });
  try {
    const addr = runtime.servers[0].address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // /health
    const prevRenderCommit = process.env.RENDER_GIT_COMMIT;
    try {
      delete process.env.RENDER_GIT_COMMIT;
      const healthRes = await fetch(`${baseUrl}/health`);
      assert.equal(healthRes.status, 200);
      assert.equal(healthRes.headers.get('cache-control'), 'no-store');
      const health = await healthRes.json();
      assert.equal(health.ok, true);
      assert.equal(health.addonName, 'Plytherin');
      assert.equal(health.version, '12.6.0');
      assert.ok(
        typeof health.gitCommit === 'string' &&
          (/^[0-9a-f]{7}$/.test(health.gitCommit) || health.gitCommit === 'unknown'),
        `Unexpected gitCommit: ${health.gitCommit}`,
      );
      assert.ok(health.playbackProfile === 'tv_safe' || health.playbackProfile === 'cinema_full');
      assert.ok(typeof health.maxStreamSizeGb === 'number' && health.maxStreamSizeGb > 0);
      assert.equal('debridApiKey' in health, false);
      assert.equal('accessToken' in health, false);
      assert.equal('tmdbApiKey' in health, false);

      process.env.RENDER_GIT_COMMIT = '  ABCDEF1234567890abcdef  ';
      const renderHealth = await (await fetch(`${baseUrl}/health`)).json();
      assert.equal(renderHealth.gitCommit, 'abcdef1');
    } finally {
      if (prevRenderCommit === undefined) delete process.env.RENDER_GIT_COMMIT;
      else process.env.RENDER_GIT_COMMIT = prevRenderCommit;
    }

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

    // 404 on unknown route & path traversal attempts
    const notFoundRes = await fetch(`${baseUrl}/does-not-exist`);
    assert.equal(notFoundRes.status, 404);

    const rawHttpGet = (reqPath) =>
      new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: addr.port, path: reqPath, method: 'GET' }, (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode));
        });
        req.on('error', reject);
        req.end();
      });

    assert.equal(await rawHttpGet('/public/../server.js'), 404);
    assert.equal(await rawHttpGet('/public/%2e%2e/server.js'), 404);
  } finally {
    await runtime.closeAll();
  }
});

await test('Public Plytherin logo/background bypass ACCESS_TOKEN without token leakage and block path traversal', async () => {
  const prevAccessToken = process.env.ACCESS_TOKEN;
  const testToken = 'plytherin-unit-test-token';
  process.env.ACCESS_TOKEN = testToken;

  const repoRoot = path.dirname(fileURLToPath(import.meta.url));
  const pubDir = path.join(repoRoot, 'public');
  const pubExisted = fs.existsSync(pubDir);
  const tempLogoPath = path.join(pubDir, 'plytherin-logo.png');
  const tempBgPath = path.join(pubDir, 'plytherin-background.png');
  const logoExisted = fs.existsSync(tempLogoPath);
  const bgExisted = fs.existsSync(tempBgPath);
  const png1x1 = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );

  const port = await getFreePort();
  const runtime = await startAddonServer({ ports: [port] });
  try {
    const addr = runtime.servers[0].address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // Unauthenticated manifest is blocked (403)
    const unauthManifest = await fetch(`${baseUrl}/manifest.json`);
    assert.equal(unauthManifest.status, 403);

    // Authenticated manifest exposes Plytherin branding and token-free logo/background URLs
    const authManifestRes = await fetch(`${baseUrl}/k/${testToken}/manifest.json`);
    assert.equal(authManifestRes.status, 200);
    const authManifest = await authManifestRes.json();
    assert.equal(authManifest.name, 'Plytherin');
    assert.equal(authManifest.version, '12.6.0');
    assert.equal(authManifest.logo.includes(testToken), false);
    assert.equal(authManifest.background.includes(testToken), false);

    // Fallback SVG logo/background succeed without token when ACCESS_TOKEN is set
    const logoUrl = new URL(authManifest.logo);
    const publicLogoRes = await fetch(`${baseUrl}${logoUrl.pathname}`);
    assert.equal(publicLogoRes.status, 200);
    assert.match(publicLogoRes.headers.get('content-type') || '', /^image\//i);
    assert.equal(publicLogoRes.headers.get('x-content-type-options'), 'nosniff');

    const bgUrl = new URL(authManifest.background);
    const publicBgRes = await fetch(`${baseUrl}${bgUrl.pathname}`);
    assert.equal(publicBgRes.status, 200);
    assert.match(publicBgRes.headers.get('content-type') || '', /^image\//i);
    assert.equal(publicBgRes.headers.get('x-content-type-options'), 'nosniff');

    // When public/plytherin-logo.png & public/plytherin-background.png exist, both routes & manifest use them
    if (!pubExisted) fs.mkdirSync(pubDir, { recursive: true });
    if (!logoExisted) fs.writeFileSync(tempLogoPath, png1x1);
    if (!bgExisted) fs.writeFileSync(tempBgPath, png1x1);

    const dynamicManifest = buildManifest(baseUrl);
    assert.equal(dynamicManifest.logo, `${baseUrl}/plytherin-logo.png`);
    assert.equal(dynamicManifest.background, `${baseUrl}/plytherin-background.png`);

    for (const p of ['/plytherin-logo.png', '/public/plytherin-logo.png', '/plytherin-background.png', '/public/plytherin-background.png']) {
      const res = await fetch(`${baseUrl}${p}`);
      assert.equal(res.status, 200, `Expected 200 for ${p}`);
      assert.equal(res.headers.get('content-type'), 'image/png');
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    }

    // Path traversal attempts must be rejected (403/404)
    const rawHttpGet = (reqPath) =>
      new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port: addr.port, path: reqPath, method: 'GET' }, (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode));
        });
        req.on('error', reject);
        req.end();
      });

    for (const badPath of ['/public/../server.js', '/public/%2e%2e/server.js', '/../server.js']) {
      const code = await rawHttpGet(badPath);
      assert.ok(code === 403 || code === 404, `Expected 403/404 for ${badPath}, got ${code}`);
    }
  } finally {
    if (!logoExisted && fs.existsSync(tempLogoPath)) fs.unlinkSync(tempLogoPath);
    if (!bgExisted && fs.existsSync(tempBgPath)) fs.unlinkSync(tempBgPath);
    if (!pubExisted && fs.existsSync(pubDir) && fs.readdirSync(pubDir).length === 0) {
      fs.rmdirSync(pubDir);
    }
    if (prevAccessToken === undefined) delete process.env.ACCESS_TOKEN;
    else process.env.ACCESS_TOKEN = prevAccessToken;
    await runtime.closeAll();
  }
});

await test('/debug/streams is fail-closed (403 + no-store) without valid ACCESS_TOKEN', async () => {
  const prevAccessToken = process.env.ACCESS_TOKEN;
  delete process.env.ACCESS_TOKEN;

  const portNoAuth = await getFreePort();
  const runtimeNoAuth = await startAddonServer({ ports: [portNoAuth], envConfig: { accessToken: '' } });
  try {
    const baseNoAuth = `http://127.0.0.1:${runtimeNoAuth.servers[0].address().port}`;
    for (const p of [
      '/debug/streams/series/tt8962124:6:2.json',
      '/k/anytoken/debug/streams/series/tt8962124:6:2.json',
      '/anytoken/debug/streams/series/tt8962124:6:2.json',
    ]) {
      const res = await fetch(`${baseNoAuth}${p}`);
      assert.equal(res.status, 403, `Expected 403 when ACCESS_TOKEN unconfigured for ${p}`);
      assert.equal(res.headers.get('cache-control'), 'no-store');
    }
  } finally {
    await runtimeNoAuth.closeAll();
  }

  const testToken = 'debug-secret-token-98765';
  process.env.ACCESS_TOKEN = testToken;
  const portAuth = await getFreePort();
  const runtimeAuth = await startAddonServer({ ports: [portAuth] });
  try {
    const baseAuth = `http://127.0.0.1:${runtimeAuth.servers[0].address().port}`;
    for (const p of [
      '/debug/streams/series/tt8962124:6:2.json',
      '/k/wrong-token/debug/streams/series/tt8962124:6:2.json',
      '/wrong-token/debug/streams/series/tt8962124:6:2.json',
    ]) {
      const res = await fetch(`${baseAuth}${p}`);
      assert.equal(res.status, 403, `Expected 403 for invalid/missing token at ${p}`);
      assert.equal(res.headers.get('cache-control'), 'no-store');
    }
  } finally {
    if (prevAccessToken === undefined) delete process.env.ACCESS_TOKEN;
    else process.env.ACCESS_TOKEN = prevAccessToken;
    await runtimeAuth.closeAll();
  }
});

await test('/debug/streams/series/tt8962124:6:2.json validates params and returns redacted diagnostics with no secrets/URLs', async () => {
  const prevAccessToken = process.env.ACCESS_TOKEN;
  const mockToken = 'mock-access-tok-554433';
  const mockRdKey = 'MOCK_RD_KEY_AABBCCDD1122';
  const mockInfoHash = '0123456789abcdef0123456789abcdef01234567';
  process.env.ACCESS_TOKEN = mockToken;

  const mockFetchJson = async (url, { diag } = {}) => {
    if (url.includes('v3-cinemeta.strem.io')) {
      return { meta: { name: 'Emily in Paris', country: 'USA', genres: ['Comedy', 'Drama'], year: '2020' } };
    }
    if (url.includes('torrentio.strem.fun')) {
      return {
        streams: [
          {
            name: 'Torrentio\n[RD+] 4K',
            title: `Emily.in.Paris.S06E02.2160p.NF.WEB-DL.DDP5.1.Atmos.H265.mkv\n👤 90 💾 4.8 GB ⚙️ Torrentio`,
            url: `https://torrentio.strem.fun/resolve/realdebrid/${mockRdKey}/${mockInfoHash}/0`,
            behaviorHints: {
              filename: `Emily.in.Paris.S06E02.2160p.NF.WEB-DL.DDP5.1.Atmos.H265.mkv`,
            },
          },
          {
            name: 'Torrentio\n[RD+] 1080p',
            title: `Emily.in.Paris.S06E01.1080p.WEB-DL.DDP5.1.H264.mkv\n👤 40 💾 2.1 GB ⚙️ Torrentio`,
            url: `https://torrentio.strem.fun/resolve/realdebrid/${mockRdKey}/${mockInfoHash}/1`,
            behaviorHints: {
              filename: `Emily.in.Paris.S06E01.1080p.WEB-DL.DDP5.1.H264.mkv`,
            },
          },
        ],
      };
    }
    if (url.includes('comet.elfhosted.com')) {
      if (diag) diag.errorType = 'http_429';
      return null;
    }
    return { streams: [] };
  };

  const mockVerifyCandidate = async (candidate, meta) => ({
    stream: {
      ...candidate,
      url: 'https://fra1.download.real-debrid.com/d/MOCKID/Emily.in.Paris.S06E02.2160p.mkv',
    },
    meta: {
      ...meta,
      cdnOpaquePath: false,
    },
  });

  const port = await getFreePort();
  const runtime = await startAddonServer({
    ports: [port],
    envConfig: { accessToken: mockToken, debridApiKey: mockRdKey, tmdbApiKey: '' },
    debugStreamDeps: { fetchJsonFn: mockFetchJson, verifyCandidateFn: mockVerifyCandidate },
  });

  try {
    const baseUrl = `http://127.0.0.1:${runtime.servers[0].address().port}`;

    // Invalid type & invalid ID -> 400 + no-store
    const badTypeRes = await fetch(`${baseUrl}/k/${mockToken}/debug/streams/anime/tt8962124.json`);
    assert.equal(badTypeRes.status, 400);
    assert.equal(badTypeRes.headers.get('cache-control'), 'no-store');

    const badIdRes = await fetch(`${baseUrl}/k/${mockToken}/debug/streams/series/invalid-id.json`);
    assert.equal(badIdRes.status, 400);
    assert.equal(badIdRes.headers.get('cache-control'), 'no-store');

    // Valid debug request -> 200 + no-store + redacted structure
    const res = await fetch(`${baseUrl}/k/${mockToken}/debug/streams/series/tt8962124:6:2.json?apiKey=leakTest`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');

    const bodyText = await res.text();
    assert.equal(bodyText.includes('https://'), false, 'Response must not contain https:// URLs');
    assert.equal(bodyText.includes('http://'), false, 'Response must not contain http:// URLs');
    assert.equal(bodyText.includes('token'), false, 'Response must not contain token');
    assert.equal(bodyText.includes('apiKey'), false, 'Response must not contain apiKey');
    assert.equal(bodyText.includes(mockToken), false, 'Response must not leak mock ACCESS_TOKEN');
    assert.equal(bodyText.includes(mockRdKey), false, 'Response must not leak mock Debrid key');
    assert.equal(bodyText.includes(mockInfoHash), false, 'Response must not leak infoHash');

    const data = JSON.parse(bodyText);
    assert.equal(data.ok, true);
    assert.equal(data.type, 'series');
    assert.equal(data.id, 'tt8962124:6:2');
    assert.equal(data.version, '12.6.0');
    assert.ok(typeof data.gitCommit === 'string' && data.gitCommit.length > 0);
    assert.ok(data.playbackProfile === 'tv_safe' || data.playbackProfile === 'cinema_full');
    assert.ok(typeof data.maxStreamSizeGb === 'number' && data.maxStreamSizeGb > 0);

    assert.ok(Array.isArray(data.scrapers) && data.scrapers.length >= 2);
    const torrentioStat = data.scrapers.find((s) => s.name === 'Torrentio RD+');
    assert.ok(torrentioStat && torrentioStat.ok === true && torrentioStat.count === 2);
    const cometStat = data.scrapers.find((s) => s.name === 'Comet ElfHosted RD+');
    assert.ok(cometStat && cometStat.ok === false && cometStat.errorType === 'http_429');

    assert.equal(typeof data.rejections, 'object');
    assert.equal(data.rejections.wrong_episode_mismatch, 1);

    assert.ok(Array.isArray(data.top) && data.top.length >= 1);
    const top1 = data.top[0];
    assert.equal(top1.rank, 1);
    assert.ok(typeof top1.label === 'string' && top1.label.length > 0);
    assert.match(top1.filename, /S06E02/i);
    assert.equal(top1.resolution, '4K');
    assert.equal(typeof top1.isEonSafe, 'boolean');
    assert.equal(typeof top1.cdnOpaquePath, 'boolean');
    assert.ok('hdr' in top1 && 'codec' in top1 && 'audio' in top1 && 'sizeGb' in top1 && 'mbps' in top1 && 'bingeGroup' in top1);
  } finally {
    if (prevAccessToken === undefined) delete process.env.ACCESS_TOKEN;
    else process.env.ACCESS_TOKEN = prevAccessToken;
    await runtime.closeAll();
  }
});

// --- Unit & Integration Tests: Secure Mode, Artwork Proxy, Tailscale-Only, Shared Settings ---
await test('isTailscaleOrLoopbackIp & isRequestAllowedByNetworkPolicy enforce Tailscale CGNAT/ULA and loopback', () => {
  assert.equal(isTailscaleOrLoopbackIp('127.0.0.1'), true);
  assert.equal(isTailscaleOrLoopbackIp('::1'), true);
  assert.equal(isTailscaleOrLoopbackIp('100.64.0.1'), true);
  assert.equal(isTailscaleOrLoopbackIp('100.127.255.254'), true);
  assert.equal(isTailscaleOrLoopbackIp('::ffff:100.100.10.5'), true);
  assert.equal(isTailscaleOrLoopbackIp('fd7a:115c:a1e0::1234'), true);

  assert.equal(isTailscaleOrLoopbackIp('100.63.255.255'), false);
  assert.equal(isTailscaleOrLoopbackIp('100.128.0.1'), false);
  assert.equal(isTailscaleOrLoopbackIp('192.168.1.20'), false);
  assert.equal(isTailscaleOrLoopbackIp('8.8.8.8'), false);
  assert.equal(isTailscaleOrLoopbackIp(''), false);

  // Spoofed X-Forwarded-For must be ignored when trustProxy=false
  const spoofedReq = {
    socket: { remoteAddress: '192.168.1.50' },
    headers: { 'x-forwarded-for': '100.64.0.5' },
  };
  assert.equal(isRequestAllowedByNetworkPolicy(spoofedReq, { tailscaleOnly: true, trustProxy: false }).allowed, false);
  // Even with trustProxy=true, non-loopback peer cannot spoof X-Forwarded-For
  assert.equal(isRequestAllowedByNetworkPolicy(spoofedReq, { tailscaleOnly: true, trustProxy: true }).allowed, false);
  // Loopback peer with Tailscale XFF is allowed
  const tsReq = { socket: { remoteAddress: '100.80.1.2' }, headers: {} };
  assert.equal(isRequestAllowedByNetworkPolicy(tsReq, { tailscaleOnly: true, trustProxy: false }).allowed, true);
});

await test('isAllowedArtworkUrl & buildContentSecurityPolicy enforce Secure Mode isolation', () => {
  assert.equal(isAllowedArtworkUrl('https://images.metahub.space/poster/small/tt1234567/img').ok, true);
  assert.equal(isAllowedArtworkUrl('https://image.tmdb.org/t/p/w500/abc.jpg').ok, true);
  assert.equal(isAllowedArtworkUrl('http://images.metahub.space/poster/small/tt1/img').ok, false);
  assert.equal(isAllowedArtworkUrl('https://127.0.0.1/secret.png').ok, false);
  assert.equal(isAllowedArtworkUrl('https://169.254.169.254/latest/meta-data').ok, false);
  assert.equal(isAllowedArtworkUrl('https://evil.example.com/tracker.png').ok, false);

  const strictCsp = buildContentSecurityPolicy(true);
  assert.ok(strictCsp.includes("img-src 'self' data: blob:"));
  assert.ok(strictCsp.includes("connect-src 'self'"));
  assert.equal(/\bhttps:/.test(strictCsp), false);
});

await test('SharedSettingsStore persists across restarts and rejects forbidden secret fields', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bestplay-settings-'));
  try {
    const store1 = new SharedSettingsStore({ dataDir: tmpDir, defaultSecureMode: true });
    assert.equal(store1.isSecureMode(), true);
    const badRes = store1.applyUpdate({ real_debrid_api_key: 'LEAK', secureMode: false });
    assert.equal(badRes.ok, false);

    const profiles = store1.getSnapshot().profiles;
    profiles[0].maxRes = '1080p';
    profiles[0].maxSizeGb = 8;
    const okRes = store1.applyUpdate({ secureMode: false, activeProfileId: 'p1', profiles });
    assert.equal(okRes.ok, true);

    const store2 = new SharedSettingsStore({ dataDir: tmpDir, defaultSecureMode: true });
    assert.equal(store2.isSecureMode(), false);
    assert.equal(store2.resolveProfile('p1').maxRes, '1080p');
    assert.equal(store2.resolveProfile('p1').maxSizeGb, 8);
    const diskJson = fs.readFileSync(path.join(tmpDir, 'settings.json'), 'utf8');
    assert.equal(diskJson.includes('LEAK'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

await test('ArtworkProxyCache rewrites meta/catalog artwork, signs URLs, caches to memory & disk, and blocks invalid signatures', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bestplay-art-'));
  let fetchCalls = 0;
  const samplePng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  try {
    const proxy = new ArtworkProxyCache({
      dataDir: tmpDir,
      secret: 'test-art-secret',
      fetchImageFn: async () => {
        fetchCalls += 1;
        return { status: 200, contentType: 'image/png', data: samplePng };
      },
    });

    const rewrittenMeta = proxy.rewriteMetaPayload(
      {
        meta: {
          id: 'tt16447750',
          name: 'Maestro',
          poster: 'https://images.metahub.space/poster/medium/tt16447750/img',
          background: 'https://images.metahub.space/background/medium/tt16447750/img',
          logo: 'https://evil.example.com/leak.png',
          videos: [
            { id: 'tt16447750:1:1', thumbnail: 'https://episodes.metahub.space/tt16447750/1/1/w780.jpg' },
          ],
        },
      },
      { authOrigin: 'http://100.64.0.2:3000/k/tok', secureMode: true },
    );

    assert.match(rewrittenMeta.meta.poster, /^http:\/\/100\.64\.0\.2:3000\/k\/tok\/api\/artwork\?/);
    assert.match(rewrittenMeta.meta.background, /^http:\/\/100\.64\.0\.2:3000\/k\/tok\/api\/artwork\?/);
    assert.equal(rewrittenMeta.meta.logo, undefined, 'Non-allowlisted artwork URL must be stripped in Secure Mode');
    assert.match(rewrittenMeta.meta.videos[0].thumbnail, /^http:\/\/100\.64\.0\.2:3000\/k\/tok\/api\/artwork\?/);

    const parsedPoster = new URL(rewrittenMeta.meta.poster);
    const rawU = parsedPoster.searchParams.get('u');
    const sig = parsedPoster.searchParams.get('sig');

    // Invalid signature -> 403
    const badSigRes = await proxy.resolveArtwork({ rawUrl: rawU, sig: 'bad-signature' });
    assert.equal(badSigRes.status, 403);

    // First valid resolve -> MISS (1 upstream fetch)
    const missRes = await proxy.resolveArtwork({ rawUrl: rawU, sig });
    assert.equal(missRes.status, 200);
    assert.equal(missRes.cacheHit, false);
    assert.equal(fetchCalls, 1);

    // Second resolve -> memory HIT (still 1 upstream fetch)
    const hitRes = await proxy.resolveArtwork({ rawUrl: rawU, sig });
    assert.equal(hitRes.status, 200);
    assert.equal(hitRes.cacheHit, true);
    assert.equal(fetchCalls, 1);

    // New proxy instance with same dataDir & secret -> disk HIT (still 1 upstream fetch)
    const proxy2 = new ArtworkProxyCache({
      dataDir: tmpDir,
      secret: 'test-art-secret',
      fetchImageFn: async () => {
        fetchCalls += 1;
        return { status: 200, contentType: 'image/png', data: samplePng };
      },
    });
    const diskHitRes = await proxy2.resolveArtwork({ rawUrl: rawU, sig });
    assert.equal(diskHitRes.status, 200);
    assert.equal(diskHitRes.cacheHit, true);
    assert.equal(fetchCalls, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

await test('End-to-end Secure Mode HTTP server: health, manifest, catalog, meta, stream, subtitles, artwork proxy & shared settings', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bestplay-e2e-'));
  const prevAccessToken = process.env.ACCESS_TOKEN;
  const token = 'tailscale-e2e-token-123';
  process.env.ACCESS_TOKEN = token;

  const samplePng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  let upstreamArtFetches = 0;

  const port = await getFreePort();
  const runtime = await startAddonServer({
    ports: [port],
    envConfig: {
      accessToken: token,
      debridApiKey: '',
      dataDir: tmpDir,
      secureMode: true,
      tailscaleOnly: true,
    },
    artworkFetchFn: async () => {
      upstreamArtFetches += 1;
      return { status: 200, contentType: 'image/png', data: samplePng };
    },
  });

  try {
    const baseUrl = `http://127.0.0.1:${runtime.servers[0].address().port}`;
    const authBase = `${baseUrl}/k/${token}`;

    // Health check (accessible from loopback when tailscaleOnly=true)
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.secureMode, true);
    assert.equal(health.tailscaleOnly, true);

    const addonHealthRes = await fetch(`${authBase}/api/addon-health`);
    assert.equal(addonHealthRes.status, 200);
    const addonHealth = await addonHealthRes.json();
    assert.equal(addonHealth.secureMode, true);
    assert.equal(addonHealth.tailscaleOnly, true);
    assert.equal(addonHealth.privateTokenLocked, true);
    assert.equal(typeof addonHealth.artworkCache.entries, 'number');

    // Named profile /profile/p4/manifest.json (Kids Safe)
    const kidsManifestRes = await fetch(`${authBase}/profile/p4/manifest.json`);
    assert.equal(kidsManifestRes.status, 200);
    const kidsManifest = await kidsManifestRes.json();
    assert.deepEqual(
      kidsManifest.catalogs.map((c) => c.id),
      ['bestplay_kids_movies', 'bestplay_kids_series'],
    );

    // Curated catalog in Secure Mode rewrites all posters & backgrounds to /api/artwork
    const catRes = await fetch(`${authBase}/catalog/series/bestplay_euro_series.json`);
    assert.equal(catRes.status, 200);
    const catData = await catRes.json();
    assert.ok(Array.isArray(catData.metas) && catData.metas.length > 0);
    for (const m of catData.metas) {
      assert.ok(m.poster.startsWith(`${authBase}/api/artwork?`), `Expected proxied poster, got ${m.poster}`);
      assert.ok(m.background.startsWith(`${authBase}/api/artwork?`), `Expected proxied background, got ${m.background}`);
      assert.equal(m.poster.includes('metahub.space') && !m.poster.includes('/api/artwork?'), false);
    }

    // Fetch proxied artwork twice -> MISS then HIT
    const firstPosterUrl = catData.metas[0].poster;
    const art1 = await fetch(firstPosterUrl);
    assert.equal(art1.status, 200);
    assert.equal(art1.headers.get('content-type'), 'image/png');
    assert.equal(art1.headers.get('x-cache'), 'MISS');
    assert.equal(art1.headers.get('x-content-type-options'), 'nosniff');

    const art2 = await fetch(firstPosterUrl);
    assert.equal(art2.status, 200);
    assert.equal(art2.headers.get('x-cache'), 'HIT');
    assert.equal(upstreamArtFetches, 1);

    // Meta invalid route & fail-closed stream check
    const badMetaRes = await fetch(`${authBase}/meta/movie/invalid-id.json`);
    assert.equal(badMetaRes.status, 200);
    assert.deepEqual(await badMetaRes.json(), { meta: null });

    const failClosedStreamRes = await fetch(`${authBase}/stream/movie/tt1379182.json`);
    assert.equal(failClosedStreamRes.status, 200);
    assert.deepEqual(await failClosedStreamRes.json(), { streams: [] });

    // Subtitles route validation
    const subFallbackRes = await fetch(`${authBase}/subtitles/movie/nonimdb123.json`);
    assert.equal(subFallbackRes.status, 200);
    assert.deepEqual(await subFallbackRes.json(), { subtitles: [] });

    // One setting everywhere: toggle secureMode=false via POST /api/settings -> catalog serves raw URLs
    const settingsSnapshot = await (await fetch(`${authBase}/api/settings`)).json();
    assert.equal(settingsSnapshot.secureMode, true);

    const updateRes = await fetch(`${authBase}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secureMode: false, activeProfileId: 'p1', profiles: settingsSnapshot.profiles }),
    });
    assert.equal(updateRes.status, 200);
    const updated = await updateRes.json();
    assert.equal(updated.secureMode, false);

    const catUnsecureRes = await fetch(`${authBase}/catalog/series/bestplay_euro_series.json`);
    assert.equal(catUnsecureRes.status, 200);
    const catUnsecure = await catUnsecureRes.json();
    assert.match(catUnsecure.metas[0].poster, /^https:\/\/images\.metahub\.space\//);
  } finally {
    if (prevAccessToken === undefined) delete process.env.ACCESS_TOKEN;
    else process.env.ACCESS_TOKEN = prevAccessToken;
    await runtime.closeAll();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

console.log(`\nResults: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
