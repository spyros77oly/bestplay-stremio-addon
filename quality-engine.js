/**
 * Reference OLED / Cinema Quality Engine (pure JS, zero dependencies, zero network calls).
 *
 * Evaluates video releases for:
 * - Source quality tiering (4K UHD Blu-ray Remux -> 4K WEB-DL -> 4K Encode -> 1080p Remux/WEB-DL -> Standard)
 * - Fake "8K" / AI Upscale detection & strong demotion
 * - Estimated bitrate (Mbps) & high-bandwidth (>90 Mbps) Smart TV Ethernet warning
 * - HDR / Dolby Vision profile parsing (P5 / P7 / P8 / HDR10+ / HDR10 / HLG / SDR / FEL / MEL)
 * - Audio codec hierarchy (TrueHD Atmos / DTS:X / DTS-HD MA / DD+ Atmos / DD+ 5.1 / AC3 5.1 / AAC / 2.0)
 * - Playback compatibility profiles: `cinema_full` vs `tv_safe` (default)
 */

export const PLAYBACK_PROFILES = new Set(['tv_safe', 'cinema_full']);

/**
 * Validates and normalizes a playback profile string against PLAYBACK_PROFILES.
 * Defaults to `'tv_safe'`.
 */
export function normalizePlaybackProfile(raw) {
  const candidate = String(raw || '').trim().toLowerCase();
  if (PLAYBACK_PROFILES.has(candidate)) return candidate;
  return 'tv_safe';
}

const FAKE_8K_AI_RE =
  /(?<![a-z0-9])(8k|4320p|ai[\s._-]*upscal(?:e|ed|ing)?|topaz|remastered[\s._-]*ai|ai[\s._-]*remaster(?:ed)?|ai[\s._-]*enhanc(?:e|ed|ement)?)(?![a-z0-9])/i;
const IMAX_OPEN_MATTE_RE =
  /(?<![a-z0-9])(imax|open[\s._-]*matte)(?![a-z0-9])/i;
const JUNK_RIP_RE =
  /(?<![a-z0-9])(cam|camrip|hdcam|ts|hdts|telesync|tc|telecine|scr|dvdscr|screener|workprint)(?![a-z0-9])/i;

const REMUX_RE = /(?<![a-z0-9])(bdremux|remux)(?![a-z0-9])/i;
const WEBDL_RE = /(?<![a-z0-9])(web-?dl|webmux|nf[\s._-]*web|amzn|atvp|dsnp|hmax)(?![a-z0-9])/i;
const BLURAY_RE = /(?<![a-z0-9])(blu-?ray|bdrip|brrip|uhd)(?![a-z0-9])/i;
const ENCODE_CODEC_RE = /(?<![a-z0-9])(x265|hevc|h\.?265|x264|h\.?264|10bit|10-bit)(?![a-z0-9])/i;

const DV_TOKEN_RE = /(?<![a-z0-9])(dolby[\s._-]*vision|dovi|dv)(?![a-z0-9])/i;
const DV_P5_RE = /(?<![a-z0-9])(p5|profile[\s._-]*5|dv[\s._-]*5)(?![a-z0-9])/i;
const DV_P7_RE = /(?<![a-z0-9])(p7|profile[\s._-]*7|dv[\s._-]*7)(?![a-z0-9])/i;
const DV_P8_RE = /(?<![a-z0-9])(p8(?:\.1)?|profile[\s._-]*8(?:\.1)?|dv[\s._-]*8)(?![a-z0-9])/i;
const HYBRID_RE = /(?<![a-z0-9])hybrid(?![a-z0-9])/i;
const FEL_RE = /(?<![a-z0-9])fel(?![a-z0-9])/i;
const MEL_RE = /(?<![a-z0-9])mel(?![a-z0-9])/i;
const HDR10_PLUS_RE = /hdr10\+|hdr10plus/i;
const HDR10_RE = /(?<![a-z0-9])hdr10(?![a-z0-9+])/i;
const HDR_GENERIC_RE = /(?<![a-z0-9])hdr(?![a-z0-9])/i;
const HLG_RE = /(?<![a-z0-9])hlg(?![a-z0-9])/i;
const SDR_RE = /(?<![a-z0-9])sdr(?![a-z0-9])/i;

const TRUEHD_RE = /true[\s._-]*hd/i;
const ATMOS_RE = /(?<![a-z0-9])atmos(?![a-z0-9])/i;
const DTSX_RE = /dts[:\s._-]*x(?![a-z0-9])/i;
const DTSHD_RE = /dts[\s._-]*hd(?:[\s._-]*ma)?/i;
const DDP_RE = /(?<![a-z0-9])(dd\+|ddp|e-?ac-?3|eac3)(?![a-z0-9])/i;
const AC3_RE = /(?<![a-z0-9])(ac3|ac-3|dd[\s._-]*5\.?1|dolby[\s._-]*digital)(?![a-z0-9])/i;
const AAC_RE = /(?<![a-z0-9])aac(?![a-z0-9])/i;
const STEREO_RE = /(?<![a-z0-9])(2\.0|stereo|mp3)(?![a-z0-9])/i;

/**
 * Parses reference cinema / OLED quality signals strictly from release text and size/duration.
 */
export function parseReferenceQualityMeta(
  inspectText,
  {
    sizeGb = 0,
    durationSec = 0,
    type = 'movie',
    resolution = '1080p',
    isMicroCompressed = false,
  } = {},
) {
  const text = String(inspectText || '');
  const safeSizeGb = Number.isFinite(Number(sizeGb)) && Number(sizeGb) > 0 ? Number(sizeGb) : 0;
  const is4k = resolution === '4K' || /(?<![a-z0-9])(2160p|4k|uhd)(?![a-z0-9])/i.test(text);
  const is1080p = !is4k && (resolution === '1080p' || /(?<![a-z0-9])1080p(?![a-z0-9])/i.test(text));

  const isFake8kOrAi = FAKE_8K_AI_RE.test(text);
  const isImax = IMAX_OPEN_MATTE_RE.test(text);
  const isOpenMatte = /(?<![a-z0-9])open[\s._-]*matte(?![a-z0-9])/i.test(text);
  const isJunk = JUNK_RIP_RE.test(text);

  // Source tier
  const hasRemux = REMUX_RE.test(text);
  const hasWebDl = WEBDL_RE.test(text);
  const hasBluRay = BLURAY_RE.test(text);
  const hasEncodeCodec = ENCODE_CODEC_RE.test(text);

  let sourceTier = 'STANDARD';
  if (is4k && hasRemux) sourceTier = '4K_REMUX';
  else if (is4k && hasWebDl) sourceTier = '4K_WEBDL';
  else if (is4k && (hasBluRay || hasEncodeCodec)) sourceTier = '4K_ENCODE';
  else if (is1080p && hasRemux) sourceTier = '1080P_REMUX';
  else if (is1080p && hasWebDl) sourceTier = '1080P_WEBDL';

  // Estimated bitrate (Mbps)
  const explicitDuration =
    Number.isFinite(Number(durationSec)) && Number(durationSec) > 0 ? Number(durationSec) : 0;
  const effectiveDurationSec = explicitDuration || (type === 'series' ? 2700 : 7200);
  const estimatedMbps =
    safeSizeGb > 0
      ? Number(((safeSizeGb * 1024 * 1024 * 1024 * 8) / effectiveDurationSec / 1_000_000).toFixed(1))
      : 0;
  const isHighBandwidth = estimatedMbps >= 90;

  let bitrateTier = 'unknown';
  if (estimatedMbps > 0) {
    if (is4k && (estimatedMbps < 10 || isMicroCompressed)) bitrateTier = 'starved';
    else if (estimatedMbps >= 40) bitrateTier = 'disc_grade';
    else if (estimatedMbps >= 12) bitrateTier = 'streaming_grade';
    else bitrateTier = 'low';
  } else if (isMicroCompressed && is4k) {
    bitrateTier = 'starved';
  }

  // HDR / Dolby Vision parsing
  const hasDv = DV_TOKEN_RE.test(text);
  const isHybrid = HYBRID_RE.test(text);
  const hasFel = FEL_RE.test(text);
  const hasMel = MEL_RE.test(text);
  const hdr10Plus = HDR10_PLUS_RE.test(text);
  const hdr10 = HDR10_RE.test(text) || (!hdr10Plus && HDR_GENERIC_RE.test(text));
  const hlg = HLG_RE.test(text);
  const sdr = SDR_RE.test(text) && !hasDv && !hdr10Plus && !hdr10 && !hlg;

  let dvProfile = '';
  if (hasDv) {
    if (DV_P7_RE.test(text)) dvProfile = 'P7';
    else if (DV_P8_RE.test(text)) dvProfile = 'P8';
    else if (DV_P5_RE.test(text)) dvProfile = 'P5';
    else dvProfile = isHybrid ? 'P8' : hasRemux ? 'P7' : 'DV';
  }
  const hasHdr10Fallback = Boolean(
    hdr10Plus || hdr10 || (hasDv && (isHybrid || dvProfile === 'P8')),
  );

  // Audio codec hierarchy
  const hasTrueHd = TRUEHD_RE.test(text);
  const hasAtmos = ATMOS_RE.test(text);
  const hasDtsX = DTSX_RE.test(text);
  const hasDtsHdMa = DTSHD_RE.test(text);
  const hasDdp = DDP_RE.test(text);
  const hasAc3 = AC3_RE.test(text);
  const hasAac = AAC_RE.test(text);
  const hasStereo = STEREO_RE.test(text);

  let audioTier = 'unknown';
  if (hasTrueHd && hasAtmos) audioTier = 'truehd_atmos';
  else if (hasTrueHd) audioTier = 'truehd_atmos';
  else if (hasDtsX) audioTier = 'dtsx';
  else if (hasDtsHdMa) audioTier = 'dtshd_ma';
  else if (hasDdp && hasAtmos) audioTier = 'ddp_atmos';
  else if (hasDdp) audioTier = 'ddp_51';
  else if (hasAc3) audioTier = 'ac3_51';
  else if (hasAac) audioTier = 'aac';
  else if (hasStereo) audioTier = 'stereo_20';

  const isLosslessAudio =
    audioTier === 'truehd_atmos' || audioTier === 'dtsx' || audioTier === 'dtshd_ma';
  const hasCompatAudio = Boolean(hasDdp || hasAc3 || hasAac);

  return {
    resolution: is4k ? '4K' : is1080p ? '1080p' : resolution,
    sourceTier,
    isFake8kOrAi,
    isImax,
    isOpenMatte,
    isJunk,
    sizeGb: safeSizeGb,
    estimatedMbps,
    isDurationEstimated: explicitDuration === 0 && safeSizeGb > 0,
    isHighBandwidth,
    bitrateTier,
    hasDv,
    dvProfile,
    hasHdr10Fallback,
    hdr10Plus,
    hdr10,
    hlg,
    sdr,
    hasFel,
    hasMel,
    isHybrid,
    audioTier,
    isLosslessAudio,
    hasCompatAudio,
  };
}

/**
 * Computes deterministic reference quality score deltas and compact OLED/TV warning badges.
 */
export function scoreReferenceQuality(
  qMeta,
  { profile = 'tv_safe', isMicroCompressed = false } = {},
) {
  const safeProfile = normalizePlaybackProfile(profile);
  const isCinema = safeProfile === 'cinema_full';
  const warningBadges = [];
  let scoreDelta = 0;

  // 1) Source Tier
  if (isCinema) {
    if (qMeta.sourceTier === '4K_REMUX') scoreDelta += 1600;
    else if (qMeta.sourceTier === '4K_WEBDL') scoreDelta += 550;
    else if (qMeta.sourceTier === '4K_ENCODE') scoreDelta += 350;
    else if (qMeta.sourceTier === '1080P_REMUX') scoreDelta += 250;
    else if (qMeta.sourceTier === '1080P_WEBDL') scoreDelta += 100;
  } else {
    if (qMeta.sourceTier === '4K_REMUX') scoreDelta += 1450;
    else if (qMeta.sourceTier === '4K_WEBDL') scoreDelta += 650;
    else if (qMeta.sourceTier === '4K_ENCODE') scoreDelta += 350;
    else if (qMeta.sourceTier === '1080P_REMUX') scoreDelta += 250;
    else if (qMeta.sourceTier === '1080P_WEBDL') scoreDelta += 150;
  }

  // 2) Fake 8K / AI Upscale protection
  if (qMeta.isFake8kOrAi) {
    scoreDelta -= 3500;
    warningBadges.push('⚠ AI/8K Upscale');
  }

  // 3) Junk penalty
  if (qMeta.isJunk) {
    scoreDelta -= 5000;
  }

  // 4) Bitrate reward / starved penalty
  const isStarved = qMeta.bitrateTier === 'starved' || (isMicroCompressed && qMeta.resolution === '4K');
  if (isStarved) {
    scoreDelta -= 700;
  } else if (qMeta.estimatedMbps > 0) {
    const cappedMbps = Math.min(85, qMeta.estimatedMbps);
    const maxBitrateBonus = isCinema ? 900 : 750;
    scoreDelta += Math.round((cappedMbps / 85) * maxBitrateBonus);
  }
  if (qMeta.isHighBandwidth) {
    warningBadges.push('⚡ >90 Mbps');
  }

  // 5) HDR / Dolby Vision compatibility scoring
  if (isCinema) {
    if (qMeta.hasDv && (qMeta.dvProfile === 'P7' || qMeta.dvProfile === 'P8') && qMeta.hasHdr10Fallback) {
      scoreDelta += 450;
    } else if (qMeta.hasDv && qMeta.dvProfile === 'P7') {
      scoreDelta += 420;
    } else if (qMeta.hasDv && qMeta.dvProfile === 'P8') {
      scoreDelta += 420;
    } else if (qMeta.hdr10Plus) {
      scoreDelta += 360;
    } else if (qMeta.hdr10) {
      scoreDelta += 220;
    } else if (qMeta.hasDv && qMeta.dvProfile === 'P5') {
      scoreDelta += 180;
    }
  } else {
    if ((qMeta.hasDv && qMeta.dvProfile === 'P8' && qMeta.hasHdr10Fallback) || qMeta.hdr10Plus) {
      scoreDelta += 520;
    } else if (qMeta.hdr10 && !qMeta.hasDv) {
      scoreDelta += 360;
    } else if (qMeta.hasDv && qMeta.dvProfile === 'P7') {
      scoreDelta -= 220;
      warningBadges.push('⚠ DV P7');
    } else if (qMeta.hasDv && qMeta.dvProfile === 'P5') {
      scoreDelta -= 300;
      warningBadges.push('⚠ DV P5');
    } else if (qMeta.hdr10) {
      scoreDelta += 360;
    }
  }

  // 6) Audio codec hierarchy
  if (isCinema) {
    if (qMeta.audioTier === 'truehd_atmos') scoreDelta += 550;
    else if (qMeta.audioTier === 'dtsx') scoreDelta += 500;
    else if (qMeta.audioTier === 'dtshd_ma') scoreDelta += 420;
    else if (qMeta.audioTier === 'ddp_atmos') scoreDelta += 280;
    else if (qMeta.audioTier === 'ddp_51') scoreDelta += 140;
    else if (qMeta.audioTier === 'ac3_51') scoreDelta += 80;
  } else {
    if (qMeta.audioTier === 'ddp_atmos') scoreDelta += 420;
    else if (qMeta.audioTier === 'ddp_51' || qMeta.audioTier === 'ac3_51') scoreDelta += 280;
    else if (qMeta.isLosslessAudio) {
      if (qMeta.hasCompatAudio) {
        scoreDelta += 180;
      } else {
        scoreDelta -= 180;
        warningBadges.push('⚠ Lossless');
      }
    }
  }

  // 7) IMAX / Open Matte bonus ONLY on legitimate high-quality releases
  if (qMeta.isImax && !qMeta.isJunk && !qMeta.isFake8kOrAi && !isStarved) {
    scoreDelta += isCinema ? 280 : 250;
  }

  const tierTag =
    qMeta.sourceTier === '4K_REMUX'
      ? '4K REMUX'
      : qMeta.sourceTier === '4K_WEBDL'
        ? '4K WEB-DL'
        : qMeta.sourceTier === '4K_ENCODE'
          ? '4K UHD'
          : qMeta.sourceTier === '1080P_REMUX'
            ? '1080p REMUX'
            : qMeta.sourceTier === '1080P_WEBDL'
              ? '1080p WEB-DL'
              : qMeta.resolution;

  const hdrTag = qMeta.hasDv
    ? `DV ${qMeta.dvProfile}${qMeta.hasHdr10Fallback ? ' • HDR10' : ''}`
    : qMeta.hdr10Plus
      ? 'HDR10+'
      : qMeta.hdr10
        ? 'HDR10'
        : qMeta.hlg
          ? 'HLG'
          : '';

  const audioTag =
    qMeta.audioTier === 'truehd_atmos'
      ? 'TrueHD Atmos'
      : qMeta.audioTier === 'dtsx'
        ? 'DTS:X'
        : qMeta.audioTier === 'dtshd_ma'
          ? 'DTS-HD MA'
          : qMeta.audioTier === 'ddp_atmos'
            ? 'DD+ Atmos'
            : qMeta.audioTier === 'ddp_51'
              ? 'DD+ 5.1'
              : qMeta.audioTier === 'ac3_51'
                ? 'AC3 5.1'
                : qMeta.audioTier === 'aac'
                  ? 'AAC'
                  : qMeta.audioTier === 'stereo_20'
                    ? '2.0'
                    : '';

  const bitrateLabel = qMeta.estimatedMbps > 0 ? `~${Math.round(qMeta.estimatedMbps)} Mbps` : '';

  return {
    profile: safeProfile,
    scoreDelta,
    warningBadges,
    bitrateLabel,
    tierTag: qMeta.isImax ? `${tierTag} • IMAX` : tierTag,
    hdrTag,
    audioTag,
  };
}
