/**
 * Clean-room Subtitle Sync Engine (zero external dependencies).
 *
 * Provides:
 * - SRT / WebVTT timestamp parsing & formatting (millisecond precision)
 * - Timing validation & automatic repair (negative, inverted, zero-duration,
 *   excessively long, out-of-order, and overlapping cues)
 * - Offset (ms) and frame-rate conversion (sourceFps -> targetFps)
 * - Candidate scoring by video hash, byte size, release cut/group, tokens & FPS
 * - Greek-first + global multi-language ranking with URL deduplication
 */

const BAD_RIP_SUB_RE =
  /(?<![a-z0-9])(cam|hdcam|ts|telesync|tc|telecine|dvdscr|screener|workprint|cd1|cd2|disc1|disc2|sample)(?![a-z0-9])/i;
const GOOD_RELEASE_SUB_RE =
  /(?<![a-z0-9])(bluray|blu-ray|bdrip|remux|web-?dl|webrip|1080p|2160p|nf|amzn|atvp|dsnp|hmax)(?![a-z0-9])/i;
const HEARING_IMPAIRED_RE = /\b(sdh|cc|hi|hearing[\s._-]*impaired)\b/i;

function cleanSubLabel(text) {
  if (!text) return 'OpenSubtitles';
  return String(text)
    .replace(/[\[\]\(\)]/g, ' ')
    .replace(/\.(srt|vtt|ass|sub)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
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

/**
 * Decodes subtitle bytes into a clean UTF-8 JavaScript string.
 * Supports UTF-8 BOM, UTF-16 LE/BE BOM, explicit `content-type` charset
 * (`iso-8859-7`, `windows-1253`/`cp1253`), strict UTF-8 validation, and
 * `windows-1253` fallback for legacy Greek `.srt` files.
 */
export function decodeSubtitleBuffer(buffer, contentType = '') {
  if (typeof buffer === 'string') return buffer;
  if (!buffer || buffer.length === 0) return '';

  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length === 0) return '';

  // 1) BOM detection
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const payload = bytes.subarray(2);
    try {
      return new TextDecoder('utf-16be').decode(payload);
    } catch {
      const evenLen = payload.length - (payload.length % 2);
      const swapped = new Uint8Array(evenLen);
      for (let i = 0; i < evenLen; i += 2) {
        swapped[i] = payload[i + 1];
        swapped[i + 1] = payload[i];
      }
      return new TextDecoder('utf-16le').decode(swapped);
    }
  }

  // 2) Explicit Content-Type charset hint
  const ct = String(contentType || '');
  if (/charset\s*=\s*["']?iso-8859-7/i.test(ct)) {
    return new TextDecoder('iso-8859-7').decode(bytes);
  }
  if (/charset\s*=\s*["']?(?:windows-1253|cp1253)/i.test(ct)) {
    return new TextDecoder('windows-1253').decode(bytes);
  }

  // 3) Strict UTF-8 first, falling back to Windows-1253 on invalid byte sequences
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1253').decode(bytes);
  }
}

/**
 * Parses an SRT or WebVTT timestamp into integer milliseconds.
 * Supports `HH:MM:SS,mmm`, `HH:MM:SS.mmm`, `MM:SS.mmm`, and optional leading `-`.
 * Returns `null` for invalid strings.
 */
export function parseSrtTimestampMs(raw) {
  if (raw == null) return null;
  const cleaned = String(raw).trim().split(/\s+/)[0];
  if (!cleaned) return null;

  const isNeg = cleaned.startsWith('-');
  const unsigned = isNeg ? cleaned.slice(1) : cleaned;
  const normalized = unsigned.replace(',', '.');
  const parts = normalized.split(':');

  let hours = 0;
  let minutes = 0;
  let secStr = '';

  if (parts.length === 3) {
    hours = Number(parts[0]);
    minutes = Number(parts[1]);
    secStr = parts[2];
  } else if (parts.length === 2) {
    minutes = Number(parts[0]);
    secStr = parts[1];
  } else {
    return null;
  }

  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || minutes < 0) {
    return null;
  }
  const secMatch = /^(\d{1,2})(?:\.(\d{1,3}))?$/.exec(secStr);
  if (!secMatch) return null;

  const seconds = Number(secMatch[1]);
  const msRaw = (secMatch[2] || '0').padEnd(3, '0');
  const millis = Number(msRaw);
  const total = ((hours * 3600 + minutes * 60 + seconds) * 1000) + millis;
  if (!Number.isFinite(total)) return null;
  return isNeg ? -total : total;
}

/**
 * Formats integer milliseconds as `HH:MM:SS,mmm` (clamped to `>= 0`).
 */
export function formatSrtTimestampMs(ms) {
  const safe = Math.max(0, Math.round(Number(ms) || 0));
  const hours = Math.floor(safe / 3_600_000);
  const remAfterHours = safe % 3_600_000;
  const minutes = Math.floor(remAfterHours / 60_000);
  const remAfterMinutes = remAfterHours % 60_000;
  const seconds = Math.floor(remAfterMinutes / 1000);
  const millis = remAfterMinutes % 1000;
  return (
    `${String(hours).padStart(2, '0')}:` +
    `${String(minutes).padStart(2, '0')}:` +
    `${String(seconds).padStart(2, '0')},` +
    `${String(millis).padStart(3, '0')}`
  );
}

/**
 * Parses SRT or WebVTT content into `{ startMs, endMs, text }[]`.
 */
export function parseSubtitleCuesMs(rawContent) {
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

    const startMs = parseSrtTimestampMs(timingParts[0]);
    const endMs = parseSrtTimestampMs(timingParts[1]);
    if (startMs === null || endMs === null) continue;

    const cueText = lines
      .slice(timeIdx + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\{\\[^}]+\}/g, '')
      .replace(/[ \t]+/g, ' ')
      .trim();

    if (!cueText) continue;
    cues.push({ startMs, endMs, text: cueText });
  }

  return cues;
}

/**
 * Serializes `{ startMs, endMs, text }[]` into numbered UTF-8 SubRip (SRT) text.
 */
export function formatCuesMsAsSrt(cues) {
  if (!Array.isArray(cues) || cues.length === 0) return '';
  return cues
    .map((cue, idx) => {
      const start = formatSrtTimestampMs(cue.startMs);
      const end = formatSrtTimestampMs(Math.max(cue.startMs + 1, cue.endMs));
      return `${idx + 1}\n${start} --> ${end}\n${String(cue.text || '').trim()}`;
    })
    .join('\n\n')
    .concat('\n');
}

/**
 * Checks cue timing integrity and repairs common defects:
 * - Negative startMs clamped to 0
 * - Inverted or zero-duration cues extended using text-length heuristic
 * - Excessively long cues clamped to maxDurationMs
 * - Out-of-order cues sorted monotonically by startMs
 * - Overlapping cues trimmed/nudged to preserve minGapMs
 */
export function checkAndRepairTiming(
  cues,
  { minDurationMs = 400, maxDurationMs = 10_000, minGapMs = 10 } = {},
) {
  const report = {
    totalCues: Array.isArray(cues) ? cues.length : 0,
    repaired: 0,
    negativeFixed: 0,
    invertedFixed: 0,
    overlapsFixed: 0,
    clampedLongFixed: 0,
  };

  if (!Array.isArray(cues) || cues.length === 0) {
    return { cues: [], report };
  }

  const normalized = [];
  for (const raw of cues) {
    if (!raw || typeof raw !== 'object') continue;
    const text = String(raw.text || '').trim();
    if (!text) continue;

    let startMs = Number(raw.startMs);
    let endMs = Number(raw.endMs);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;

    if (startMs < 0) {
      startMs = 0;
      report.negativeFixed += 1;
      report.repaired += 1;
    }

    if (endMs <= startMs) {
      const heuristic = Math.max(minDurationMs, Math.min(3500, text.length * 60));
      endMs = startMs + heuristic;
      report.invertedFixed += 1;
      report.repaired += 1;
    }

    if (endMs - startMs > maxDurationMs) {
      endMs = startMs + maxDurationMs;
      report.clampedLongFixed += 1;
      report.repaired += 1;
    }

    normalized.push({ startMs: Math.round(startMs), endMs: Math.round(endMs), text });
  }

  // Sort monotonically by startMs (then endMs)
  let wasUnsorted = false;
  for (let i = 1; i < normalized.length; i++) {
    if (normalized[i].startMs < normalized[i - 1].startMs) {
      wasUnsorted = true;
      break;
    }
  }
  if (wasUnsorted) {
    normalized.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  }

  // Resolve overlapping cues
  for (let i = 1; i < normalized.length; i++) {
    const prev = normalized[i - 1];
    const curr = normalized[i];
    if (prev.endMs > curr.startMs - minGapMs) {
      const trimmedEnd = Math.max(prev.startMs + minDurationMs, curr.startMs - minGapMs);
      prev.endMs = Math.min(prev.endMs, trimmedEnd);

      if (prev.endMs > curr.startMs - minGapMs) {
        const shift = prev.endMs + minGapMs - curr.startMs;
        curr.startMs += shift;
        if (curr.endMs <= curr.startMs) {
          curr.endMs = curr.startMs + minDurationMs;
        }
      }

      report.overlapsFixed += 1;
      report.repaired += 1;
    }
  }

  report.totalCues = normalized.length;
  return { cues: normalized, report };
}

/**
 * Applies a constant time offset (ms) and/or frame-rate scaling (sourceFps -> targetFps),
 * then validates & repairs the resulting cue timings.
 */
export function applyOffsetAndFps(
  cues,
  { offsetMs = 0, sourceFps = 0, targetFps = 0 } = {},
) {
  const safeOffsetMs = Math.max(-600_000, Math.min(600_000, Math.round(Number(offsetMs) || 0)));
  const srcFpsNum = Number(sourceFps) || 0;
  const dstFpsNum = Number(targetFps) || 0;
  const validSrc = srcFpsNum >= 10 && srcFpsNum <= 120 ? srcFpsNum : 0;
  const validDst = dstFpsNum >= 10 && dstFpsNum <= 120 ? dstFpsNum : 0;
  const ratio = validSrc > 0 && validDst > 0 ? validDst / validSrc : 1;

  const transformed = (Array.isArray(cues) ? cues : []).map((cue) => {
    const startMs = Math.round(Number(cue.startMs) * ratio + safeOffsetMs);
    const endMs = Math.round(Number(cue.endMs) * ratio + safeOffsetMs);
    return {
      startMs,
      endMs,
      text: cue.text,
    };
  });

  const { cues: repairedCues, report } = checkAndRepairTiming(transformed);
  return { cues: repairedCues, report, ratio, offsetMs: safeOffsetMs };
}

/**
 * Detects frame-rate hints in a release/subtitle filename or metadata string.
 * Returns normalized numeric FPS or `0` when absent.
 */
export function detectFpsFromText(text) {
  const s = String(text || '');
  if (!s) return 0;

  const explicit = s.match(/(?<![0-9])(23\.976|23\.98|24(?:\.000)?|25(?:\.000)?|29\.97|30(?:\.000)?|50(?:\.000)?|59\.94|60(?:\.000)?)\s*fps(?![a-z0-9])/i);
  if (explicit) {
    const val = Number(explicit[1]);
    return val === 23.98 ? 23.976 : val;
  }

  const standalone = s.match(/(?<![0-9a-z])(23\.976|23\.98|29\.97|59\.94)(?![0-9a-z])/i);
  if (standalone) {
    const val = Number(standalone[1]);
    return val === 23.98 ? 23.976 : val;
  }

  if (/(?<![a-z0-9])pal(?![a-z0-9])/i.test(s)) return 25;
  if (/(?<![a-z0-9])ntsc(?![a-z0-9])/i.test(s)) return 29.97;
  return 0;
}

/**
 * Scores a subtitle candidate using hash matching, byte-size proximity,
 * release cut/group/token matching, FPS alignment, and quality heuristics.
 */
export function scoreSubtitleCandidateSync(sub, sourceName, priorityBoost = 0, ctx = {}) {
  const rawMeta =
    sub?.subtitleFileName || sub?.movieReleaseName || sub?.title || sub?.label || sourceName || 'OpenSubtitles';
  const fileMeta = cleanSubLabel(rawMeta);
  const lowerMeta = `${fileMeta} ${sub?.id || ''}`.toLowerCase();
  const subUrl = String(sub?.url || '').trim();

  const releaseTokens = Array.isArray(ctx.releaseTokens) ? ctx.releaseTokens : [];
  let tokenMatches = 0;
  for (const tok of releaseTokens) {
    if (tok && lowerMeta.includes(String(tok).toLowerCase())) tokenMatches += 1;
  }

  const subCut = detectReleaseCut(lowerMeta);
  const subGroup = extractReleaseGroup(rawMeta);
  const isGroupMatch = Boolean(
    ctx.videoGroup && (subGroup === ctx.videoGroup || lowerMeta.includes(ctx.videoGroup)),
  );
  const isCutMatch = Boolean(ctx.videoCut && subCut && ctx.videoCut === subCut);
  const isCutMismatch = Boolean(ctx.videoCut && subCut && ctx.videoCut !== subCut);

  const expectedHash = String(ctx.videoHash || '').trim().toLowerCase();
  const subHash = String(sub?.movieHash || sub?.videoHash || sub?.hash || '').trim().toLowerCase();
  const isHashMatch = Boolean(
    expectedHash &&
      (sub?.m === 'hash' ||
        sub?.matchedBy === 'hash' ||
        (subHash && subHash === expectedHash) ||
        lowerMeta.includes(expectedHash)),
  );

  // Byte-size matching
  const targetSize = Number(ctx.videoSize) || 0;
  const candidateSize = Number(sub?.videoSize ?? sub?.movieByteSize ?? sub?.size) || 0;
  let sizeScore = 0;
  let isSizeMatch = false;
  if (targetSize > 0 && candidateSize > 0) {
    const diffRatio = Math.abs(targetSize - candidateSize) / targetSize;
    if (candidateSize === targetSize) {
      sizeScore = 180;
      isSizeMatch = true;
    } else if (diffRatio <= 0.01) {
      sizeScore = 90;
      isSizeMatch = true;
    } else if (diffRatio <= 0.05) {
      sizeScore = 35;
    } else if (diffRatio > 0.25) {
      sizeScore = -40;
    }
  }

  // FPS matching
  const targetFps = Number(ctx.videoFps) || 0;
  const detectedFps = Number(sub?.fps) || detectFpsFromText(`${rawMeta} ${sub?.movieReleaseName || ''}`);
  let fpsScore = 0;
  if (targetFps > 0 && detectedFps > 0) {
    if (Math.abs(targetFps - detectedFps) <= 0.05) {
      fpsScore = 90;
    } else {
      fpsScore = -70;
    }
  }

  const isBadRip = BAD_RIP_SUB_RE.test(lowerMeta);
  const isGoodRelease = GOOD_RELEASE_SUB_RE.test(lowerMeta);
  const isUtf8Srt =
    subUrl.includes('subencoding-stremio-utf8') || /\.(srt|vtt)(?:\?|$)/i.test(subUrl);
  const isHearingImpaired = HEARING_IMPAIRED_RE.test(lowerMeta);
  const isHumanTranslated = sub?.ai_translated === false;

  const score =
    (Number(priorityBoost) || 0) +
    (isHashMatch ? 300 : 0) +
    sizeScore +
    (isGroupMatch ? 220 : 0) +
    (isCutMatch ? 160 : isCutMismatch ? -80 : 0) +
    tokenMatches * 45 +
    fpsScore +
    (isGoodRelease ? 75 : 0) +
    (isHumanTranslated ? 40 : 0) +
    (isUtf8Srt ? 30 : 0) -
    (isHearingImpaired ? 60 : 0) -
    (isBadRip ? 500 : 0);

  const isExactSync =
    !isBadRip && (isHashMatch || isSizeMatch || isGroupMatch || isCutMatch || tokenMatches >= 2);

  return {
    score,
    fileMeta,
    isExactSync,
    isHashMatch,
    isSizeMatch,
    isBadRip,
    detectedFps,
  };
}

const STANDARD_FPS_RATIOS = [
  1,
  25 / 23.976,
  23.976 / 25,
  25 / 24,
  24 / 25,
  24 / 23.976,
  23.976 / 24,
];

function sampleCuesEvenly(cues, maxCount) {
  if (cues.length <= maxCount) return cues;
  const step = cues.length / maxCount;
  const out = [];
  for (let i = 0; i < maxCount; i++) {
    out.push(cues[Math.floor(i * step)]);
  }
  return out;
}

/**
 * Pure-JS cue-to-cue reference-track alignment via quantized delta histogram cross-correlation.
 * Detects constant offset (ms) and standard FPS ratio drift, gated by strict confidence checks
 * (match ratio, minimum matched cues, peak dominance, and three-thirds timeline coverage).
 */
export function alignCuesToReference(
  sourceCues,
  refCues,
  {
    maxWindowMs = 120_000,
    binSizeMs = 200,
    matchToleranceMs = 450,
    minMatchRatio = 0.45,
    minMatchedCues = 25,
    minPeakDominance = 1.5,
    noopOffsetThresholdMs = 250,
    maxSampleCues = 5000,
  } = {},
) {
  if (!Array.isArray(sourceCues) || !Array.isArray(refCues) || sourceCues.length < 20 || refCues.length < 20) {
    return {
      aligned: false,
      changed: false,
      reason: 'insufficient_cues',
      confidence: 0,
      offsetMs: 0,
      fpsRatio: 1,
    };
  }

  const countRatio = sourceCues.length / refCues.length;
  if (countRatio < 0.4 || countRatio > 2.5) {
    return {
      aligned: false,
      changed: false,
      reason: 'cue_count_mismatch',
      confidence: 0,
      offsetMs: 0,
      fpsRatio: 1,
    };
  }

  const srcSorted = sampleCuesEvenly(
    [...sourceCues].sort((a, b) => a.startMs - b.startMs),
    maxSampleCues,
  );
  const refSorted = sampleCuesEvenly(
    [...refCues].sort((a, b) => a.startMs - b.startMs),
    maxSampleCues,
  );

  const srcStarts = srcSorted.map((c) => Number(c.startMs) || 0);
  const refStarts = refSorted.map((c) => Number(c.startMs) || 0);
  const minSrcStart = srcStarts[0];
  const srcSpan = Math.max(1, srcStarts[srcStarts.length - 1] - minSrcStart);

  let best = null;
  const exclusionBins = Math.ceil(1000 / binSizeMs); // ±1000 ms

  for (const ratio of STANDARD_FPS_RATIOS) {
    const histogram = new Map();
    const scaledSrc = srcStarts.map((s) => s * ratio);

    // Two-pointer sliding window for O(N + M) expected delta collection
    let rStart = 0;
    for (let i = 0; i < scaledSrc.length; i++) {
      const s = scaledSrc[i];
      while (rStart < refStarts.length && refStarts[rStart] < s - maxWindowMs) {
        rStart += 1;
      }
      for (let j = rStart; j < refStarts.length && refStarts[j] <= s + maxWindowMs; j++) {
        const delta = refStarts[j] - s;
        const bin = Math.round(delta / binSizeMs);
        histogram.set(bin, (histogram.get(bin) || 0) + 1);
      }
    }

    if (histogram.size === 0) continue;

    // Neighbor-smoothed peak finding
    let bestBin = 0;
    let bestWeight = -1;
    const smoothed = new Map();
    for (const [bin, count] of histogram.entries()) {
      const w = (histogram.get(bin - 1) || 0) * 0.5 + count + (histogram.get(bin + 1) || 0) * 0.5;
      smoothed.set(bin, w);
      if (w > bestWeight) {
        bestWeight = w;
        bestBin = bin;
      }
    }

    // Best runner-up peak outside ±1000 ms
    let runnerUpWeight = 0;
    for (const [bin, w] of smoothed.entries()) {
      if (Math.abs(bin - bestBin) > exclusionBins && w > runnerUpWeight) {
        runnerUpWeight = w;
      }
    }

    // Refine offset using median of inlier deltas within ±500 ms of winning bin center
    const binCenter = bestBin * binSizeMs;
    const inliers = [];
    let rPtr = 0;
    for (let i = 0; i < scaledSrc.length; i++) {
      const target = scaledSrc[i] + binCenter;
      while (rPtr < refStarts.length && refStarts[rPtr] < target - 500) {
        rPtr += 1;
      }
      let closestDelta = null;
      let closestDist = 501;
      for (let j = rPtr; j < refStarts.length && refStarts[j] <= target + 500; j++) {
        const d = refStarts[j] - scaledSrc[i];
        const dist = Math.abs(d - binCenter);
        if (dist < closestDist) {
          closestDist = dist;
          closestDelta = d;
        }
      }
      if (closestDelta !== null) inliers.push(closestDelta);
    }

    let offsetMs = Math.round(binCenter);
    if (inliers.length > 0) {
      inliers.sort((a, b) => a - b);
      const mid = Math.floor(inliers.length / 2);
      offsetMs = Math.round(
        inliers.length % 2 === 1 ? inliers[mid] : (inliers[mid - 1] + inliers[mid]) / 2,
      );
    }

    // Compute match ratio and three-thirds timeline coverage
    let matchedCount = 0;
    const thirdsHit = [false, false, false];
    let mPtr = 0;
    for (let i = 0; i < scaledSrc.length; i++) {
      const alignedStart = scaledSrc[i] + offsetMs;
      while (mPtr < refStarts.length && refStarts[mPtr] < alignedStart - matchToleranceMs) {
        mPtr += 1;
      }
      let hit = false;
      for (let j = mPtr; j < refStarts.length && refStarts[j] <= alignedStart + matchToleranceMs; j++) {
        if (Math.abs(refStarts[j] - alignedStart) <= matchToleranceMs) {
          hit = true;
          break;
        }
      }
      if (hit) {
        matchedCount += 1;
        const pos = (srcStarts[i] - minSrcStart) / srcSpan;
        if (pos < 1 / 3) thirdsHit[0] = true;
        else if (pos < 2 / 3) thirdsHit[1] = true;
        else thirdsHit[2] = true;
      }
    }

    const matchRatio = matchedCount / scaledSrc.length;
    const peakDominance = runnerUpWeight > 0 ? bestWeight / runnerUpWeight : Infinity;
    const selectionScore = matchRatio + (ratio === 1 ? 0.03 : 0);

    if (!best || selectionScore > best.selectionScore) {
      best = {
        ratio,
        offsetMs,
        matchRatio,
        matchedCount,
        peakDominance,
        thirdsHit,
        selectionScore,
      };
    }
  }

  if (!best) {
    return {
      aligned: false,
      changed: false,
      reason: 'no_correlation',
      confidence: 0,
      offsetMs: 0,
      fpsRatio: 1,
    };
  }

  const confidence = Number(best.matchRatio.toFixed(3));
  const allThirdsCovered = best.thirdsHit[0] && best.thirdsHit[1] && best.thirdsHit[2];
  const passed =
    best.matchRatio >= minMatchRatio &&
    best.matchedCount >= minMatchedCues &&
    best.peakDominance >= minPeakDominance &&
    allThirdsCovered;

  if (!passed) {
    return {
      aligned: false,
      changed: false,
      reason: !allThirdsCovered
        ? 'incomplete_timeline_coverage'
        : best.peakDominance < minPeakDominance
          ? 'ambiguous_peak'
          : 'low_confidence',
      confidence,
      offsetMs: 0,
      fpsRatio: 1,
    };
  }

  if (best.ratio === 1 && Math.abs(best.offsetMs) <= noopOffsetThresholdMs) {
    return {
      aligned: true,
      changed: false,
      reason: 'already_aligned',
      confidence,
      offsetMs: 0,
      fpsRatio: 1,
      cues: sourceCues,
    };
  }

  const clampedOffset = Math.max(-maxWindowMs, Math.min(maxWindowMs, Math.round(best.offsetMs)));
  const transformed = sourceCues.map((cue) => ({
    startMs: Math.round(Number(cue.startMs) * best.ratio + clampedOffset),
    endMs: Math.round(Number(cue.endMs) * best.ratio + clampedOffset),
    text: cue.text,
  }));
  const { cues: repairedCues, report } = checkAndRepairTiming(transformed);

  return {
    aligned: true,
    changed: true,
    reason: 'aligned',
    confidence,
    offsetMs: clampedOffset,
    fpsRatio: Number(best.ratio.toFixed(6)),
    cues: repairedCues,
    report,
  };
}

/**
 * Ranks subtitle entries with match-aware Greek-first priority:
 * 1) Exact-matched human Greek (direct upstream, zero proxy latency)
 * 2) Auto-aligned human Greek (via /api/subtitles/sync.srt with refUrl)
 * 3) Exact-matched auto-translated Greek backups
 * 4) Unmatched human Greek (direct upstream backup)
 * 5) Unmatched auto-translated Greek backups
 * 6) Diverse global language tracks (up to 2 per language), deduplicated by URL.
 */
export function rankSubtitlesGreekFirstGlobal({
  greekCandidates = [],
  alignedGreekCandidates = [],
  globalCandidates = [],
  translatedGreekCandidates = [],
  maxGreek = 6,
  maxGlobal = 4,
  maxTotal = 12,
} = {}) {
  const seenUrls = new Set();
  const output = [];

  const pushUnique = (entry) => {
    const url = String(entry?.url || '').trim();
    if (!url || seenUrls.has(url)) return false;
    seenUrls.add(url);
    output.push(entry);
    return true;
  };

  const sortByScore = (list) => [...list].sort((a, b) => (b.score || 0) - (a.score || 0));

  const matchedGreek = sortByScore(greekCandidates.filter((c) => c?.isExactSync === true));
  const unmatchedGreek = sortByScore(greekCandidates.filter((c) => c?.isExactSync !== true));
  const sortedAligned = sortByScore(alignedGreekCandidates);
  const matchedTranslated = sortByScore(translatedGreekCandidates.filter((c) => c?.isExactSync === true));
  const unmatchedTranslated = sortByScore(translatedGreekCandidates.filter((c) => c?.isExactSync !== true));

  let greekTotal = 0;
  const pushGreekGroup = (group, groupCap = maxGreek) => {
    let added = 0;
    for (const item of group) {
      if (added >= groupCap || greekTotal >= maxGreek || output.length >= maxTotal) break;
      if (pushUnique(item.entry || item)) {
        added += 1;
        greekTotal += 1;
      }
    }
    return added;
  };

  // 1) Matched human Greek tracks first (direct upstream)
  const matchedGreekAdded = pushGreekGroup(matchedGreek, maxGreek);

  // 2) Auto-aligned human Greek tracks (when unmatched human Greek was snapped to a matched ref)
  const alignedAdded = pushGreekGroup(sortedAligned, 2);

  // 3) Exact-matched auto-translated Greek backups (outrank unmatched human Greek!)
  const matchedTransCap = matchedGreekAdded === 0 && alignedAdded === 0 ? 3 : 2;
  const matchedTransAdded = pushGreekGroup(matchedTranslated, matchedTransCap);

  // 4) Unmatched human Greek tracks (direct upstream backup)
  const unmatchedGreekAdded = pushGreekGroup(unmatchedGreek, maxGreek);

  // 5) Unmatched auto-translated Greek backups (only if slots remain)
  const unmatchedTransCap =
    matchedGreekAdded + alignedAdded + unmatchedGreekAdded === 0 ? 3 : 2;
  if (matchedTransAdded < unmatchedTransCap) {
    pushGreekGroup(unmatchedTranslated, unmatchedTransCap - matchedTransAdded);
  }

  // 6) Global multi-language tracks (max 2 per language code for diversity)
  const sortedGlobal = sortByScore(globalCandidates);
  const perLangCounts = new Map();
  let globalAdded = 0;
  for (const item of sortedGlobal) {
    if (globalAdded >= maxGlobal || output.length >= maxTotal) break;
    const entry = item.entry || item;
    const langKey = String(entry?.lang || 'und').toLowerCase().trim() || 'und';
    const currentCount = perLangCounts.get(langKey) || 0;
    if (currentCount >= 2) continue;
    if (pushUnique(entry)) {
      perLangCounts.set(langKey, currentCount + 1);
      globalAdded += 1;
    }
  }

  return output.slice(0, maxTotal);
}
