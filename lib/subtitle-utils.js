// Clean-room subtitle utilities for BestPlay Stremio Addon (Phase 1).
// Zero external dependencies. Every transformation fails open to preserve raw playback.

const GREEK_LANG_TOKENS = new Set([
  'el',
  'ell',
  'gre',
  'greek',
  'gr',
  'ελληνικά',
  'ελληνικα',
]);

const AD_SPAM_PATTERNS = [
  /\bopensubtitles\.org\b/i,
  /\bopensubtitles\.com\b/i,
  /\bsubscene\.com\b/i,
  /\byify(?:\s+subtitles)?\b/i,
  /\badvertise your product or brand here\b/i,
  /\bsupport us and become vip member\b/i,
  /\bplease rate this subtitle\b/i,
  /\b(?:synced|resynced)\s*(?:&|and)\s*corrected\s+by\b/i,
  /\bsubtitles?\s+by\s+[a-z0-9._-]+/i,
  /\bencoded\s+by\s+[a-z0-9._-]+/i,
  /\bdownloaded\s+from\b/i,
  /\bwatch\s+online\s+at\b/i,
];

const HI_TAG_RE = /\[[^\]]{1,40}\]|\([^)]{1,40}\)|♪[^♪]*♪|♪/g;
const HI_LABEL_RE = /\b(sdh|cc|hi|hearing[\s._-]*impaired)\b/i;

export function isGreekLang(lang) {
  const norm = String(lang || '').trim().toLowerCase();
  if (!norm) return false;
  return GREEK_LANG_TOKENS.has(norm);
}

function detectResolutionToken(text) {
  const s = String(text || '').toLowerCase();
  if (/(?<![a-z0-9])(2160p|4k|uhd)(?![a-z0-9])/.test(s)) return '2160p';
  if (/(?<![a-z0-9])(1080p|fhd)(?![a-z0-9])/.test(s)) return '1080p';
  if (/(?<![a-z0-9])(720p|hd)(?![a-z0-9])/.test(s)) return '720p';
  return '';
}

function detectCutToken(text) {
  const s = String(text || '').toLowerCase();
  if (/(?<![a-z0-9])(bluray|blu-ray|bdrip|brrip|remux)(?![a-z0-9])/.test(s)) return 'bluray';
  if (/(?<![a-z0-9])(web-?dl|nf[\s._-]*web|amzn|atvp|dsnp|hmax)(?![a-z0-9])/.test(s)) return 'webdl';
  if (/(?<![a-z0-9])(webrip)(?![a-z0-9])/.test(s)) return 'webrip';
  if (/(?<![a-z0-9])(hdtv|pdtv)(?![a-z0-9])/.test(s)) return 'hdtv';
  return '';
}

function extractGroupToken(filename) {
  const cleaned = String(filename || '')
    .trim()
    .replace(/\.(mkv|mp4|avi|m4v|srt|vtt|ass|ssa)$/i, '');
  const m = cleaned.match(/-([a-z0-9]{2,16})$/i);
  if (!m) return '';
  const grp = m[1].toLowerCase();
  if (/^(dl|rip|1080p|720p|2160p|x264|x265|hevc|aac|ac3|eng|heb|vo)$/.test(grp)) return '';
  return grp;
}

function tokenizeRelease(filename) {
  return String(filename || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(
      (t) =>
        t.length >= 3 &&
        !/^(mkv|mp4|srt|vtt|ass|1080p|720p|2160p|x264|h264|x265|hevc|aac|ac3|dd5|ddp|eng|ell|gre)$/.test(t)
    );
}

/**
 * Computes a clean-room release/hash/size bonus for a subtitle candidate.
 * Safe when any context or candidate field is missing.
 */
export function computeReleaseMatchBonus(sub, context = {}) {
  if (!sub || typeof sub !== 'object') return 0;

  const metaParts = [
    sub.subtitleFileName,
    sub.movieReleaseName,
    sub.title,
    sub.label,
    sub.release,
    sub.id,
  ].filter(Boolean);
  const metaText = metaParts.join(' ');
  const lowerMeta = metaText.toLowerCase();

  const ctxFile = String(context.videoFilename || '');
  const ctxHash = String(context.videoHash || '').trim().toLowerCase();
  const ctxSize = Number(context.videoSize || 0);
  const subSize = Number(sub.videoSize ?? sub.size ?? sub.movieByteSize ?? 0);

  let bonus = 0;

  // Hash match
  if (
    ctxHash &&
    (String(sub.videoHash || sub.movieHash || '').trim().toLowerCase() === ctxHash ||
      sub.m === 'hash' ||
      sub.matchedBy === 'hash' ||
      lowerMeta.includes(ctxHash))
  ) {
    bonus += 260;
  }

  // Exact or close video byte-size match (within 1%)
  if (Number.isFinite(ctxSize) && Number.isFinite(subSize) && ctxSize > 0 && subSize > 0) {
    const diffRatio = Math.abs(ctxSize - subSize) / ctxSize;
    if (diffRatio === 0) bonus += 140;
    else if (diffRatio <= 0.01) bonus += 70;
  }

  // Resolution match
  const ctxRes = detectResolutionToken(ctxFile);
  const subRes = detectResolutionToken(lowerMeta);
  if (ctxRes && subRes && ctxRes === subRes) {
    bonus += 60;
  }

  // Release cut/source match
  const ctxCut = context.videoCut || detectCutToken(ctxFile);
  const subCut = detectCutToken(lowerMeta);
  if (ctxCut && subCut) {
    bonus += ctxCut === subCut ? 120 : -50;
  }

  // Release group match
  const ctxGroup = context.videoGroup || extractGroupToken(ctxFile);
  const subGroup = extractGroupToken(sub.subtitleFileName || sub.movieReleaseName || sub.title || '');
  if (ctxGroup && (subGroup === ctxGroup || lowerMeta.includes(ctxGroup))) {
    bonus += 180;
  }

  // Release token overlap (capped)
  const tokens =
    Array.isArray(context.releaseTokens) && context.releaseTokens.length > 0
      ? context.releaseTokens
      : tokenizeRelease(ctxFile);
  if (tokens.length > 0) {
    let matches = 0;
    for (const tok of tokens) {
      if (lowerMeta.includes(tok)) matches += 1;
    }
    bonus += Math.min(matches * 35, 175);
  }

  // Prefer clean non-HI tracks slightly
  if (HI_LABEL_RE.test(lowerMeta)) {
    bonus -= 45;
  }

  // Prefer UTF-8 SRT/VTT direct formats
  const subUrl = String(sub.url || '').trim();
  if (subUrl.includes('subencoding-stremio-utf8') || /\.(srt|vtt)(?:\?|$)/i.test(subUrl)) {
    bonus += 25;
  }

  return bonus;
}

/**
 * Ranks subtitles with Greek strictly first, then by release/hash/size match score.
 * Preserves all original fields and never drops candidates on missing metadata.
 */
export function rankSubtitlesGreekFirst(subtitles, context = {}) {
  if (!Array.isArray(subtitles) || subtitles.length === 0) return [];

  const decorated = subtitles.map((sub, index) => {
    const isGreek = Boolean(sub && typeof sub === 'object' && isGreekLang(sub.lang));
    const bonus = computeReleaseMatchBonus(sub, context);
    const existingScore = Number.isFinite(Number(sub?.score)) ? Number(sub.score) : 0;
    return {
      sub,
      index,
      isGreek,
      score: existingScore + bonus,
    };
  });

  decorated.sort((a, b) => {
    if (a.isGreek !== b.isGreek) return a.isGreek ? -1 : 1;
    if (b.score !== a.score) return b.score - a.score;
    return a.index - b.index;
  });

  return decorated.map((d) => d.sub);
}

function assTimeToSrtTime(rawTime) {
  const m = String(rawTime || '').trim().match(/^(\d+):(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/);
  if (!m) return '';
  const hh = m[1].padStart(2, '0');
  const mm = m[2].padStart(2, '0');
  const ss = m[3].padStart(2, '0');
  const frac = (m[4] || '0').padEnd(3, '0').slice(0, 3);
  return `${hh}:${mm}:${ss},${frac}`;
}

function isAssContent(text) {
  const sample = String(text || '').slice(0, 4096);
  return /\[Script Info\]/i.test(sample) || (/\[Events\]/i.test(sample) && /^Dialogue:/im.test(sample));
}

/**
 * Clean-room ASS/SSA to SRT converter.
 * Extracts [Events] Dialogue lines, converts timestamps, and strips override tags.
 */
export function convertAssToSrt(assText) {
  if (typeof assText !== 'string' || !assText.trim()) return '';

  const lines = assText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');

  let inEvents = false;
  let formatFields = ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text'];
  const cues = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^\[.+\]$/.test(line)) {
      inEvents = /^\[Events\]$/i.test(line);
      continue;
    }
    if (!inEvents) continue;

    if (/^Format:/i.test(line)) {
      formatFields = line
        .slice(7)
        .split(',')
        .map((f) => f.trim().toLowerCase());
      continue;
    }

    if (!/^Dialogue:/i.test(line)) continue;

    const rest = line.slice(9).trimStart();
    const fieldCount = formatFields.length;
    const parts = [];
    let cursor = 0;
    for (let i = 0; i < fieldCount - 1; i += 1) {
      const commaIdx = rest.indexOf(',', cursor);
      if (commaIdx === -1) break;
      parts.push(rest.slice(cursor, commaIdx).trim());
      cursor = commaIdx + 1;
    }
    parts.push(rest.slice(cursor));

    const startIdx = formatFields.indexOf('start');
    const endIdx = formatFields.indexOf('end');
    const textIdx = formatFields.indexOf('text');
    if (startIdx === -1 || endIdx === -1 || textIdx === -1) continue;

    const start = assTimeToSrtTime(parts[startIdx]);
    const end = assTimeToSrtTime(parts[endIdx]);
    if (!start || !end) continue;

    const dialogueText = String(parts[textIdx] || '')
      .replace(/\{[^}]*\}/g, '')
      .replace(/\\N/gi, '\n')
      .replace(/\\h/g, ' ')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .join('\n')
      .trim();

    if (!dialogueText) continue;
    cues.push({ start, end, text: dialogueText });
  }

  if (cues.length === 0) return '';
  return cues.map((c, idx) => `${idx + 1}\n${c.start} --> ${c.end}\n${c.text}`).join('\n\n') + '\n';
}

function isAdOnlyCue(text) {
  const flat = String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!flat) return false;
  return AD_SPAM_PATTERNS.some((re) => re.test(flat));
}

function stripHiFromCue(text) {
  return String(text || '')
    .split('\n')
    .map((line) =>
      line
        .replace(HI_TAG_RE, '')
        .replace(/\s+/g, ' ')
        .replace(/^\s*-\s*$/, '')
        .trim()
    )
    .filter(Boolean)
    .join('\n')
    .trim();
}

/**
 * Cleans subtitle text (ASS->SRT conversion, BOM/CRLF normalization, ad/spam cue removal,
 * optional HI tag cleanup). Immediately falls back to rawText if empty or on any error.
 */
export function cleanSubtitleText(rawText, { stripAds = true, stripHi = false } = {}) {
  if (typeof rawText !== 'string' || rawText.length === 0) return rawText;

  try {
    let working = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    if (isAssContent(working)) {
      const converted = convertAssToSrt(working);
      if (!converted) return rawText;
      working = converted;
    }

    const blocks = working.split(/\n{2,}/);
    const cleanedCues = [];
    let hasTimingCue = false;

    for (const block of blocks) {
      const lines = block
        .split('\n')
        .map((l) => l.trimEnd())
        .filter((l) => l.length > 0);
      if (lines.length === 0) continue;
      if (/^(WEBVTT|NOTE|STYLE|REGION)\b/i.test(lines[0])) continue;

      const timeIdx = lines.findIndex((l) => l.includes('-->'));
      if (timeIdx === -1) continue;
      hasTimingCue = true;

      const timingLine = lines[timeIdx].trim();
      let cueText = lines.slice(timeIdx + 1).join('\n').trim();
      if (!cueText) continue;

      if (stripAds && isAdOnlyCue(cueText)) continue;
      if (stripHi) {
        cueText = stripHiFromCue(cueText);
        if (!cueText) continue;
      }

      cleanedCues.push({ timingLine, cueText });
    }

    if (!hasTimingCue || cleanedCues.length === 0) {
      return rawText;
    }

    return (
      cleanedCues
        .map((c, idx) => `${idx + 1}\n${c.timingLine}\n${c.cueText}`)
        .join('\n\n') + '\n'
    );
  } catch {
    return rawText;
  }
}
