// Ported from github.com/GauravRaj997/medread, apps/worker/src at d495a9d, through concepts/shared/mechanisms.js:
// lib/contentQualityCheck.ts, lib/parsePrescription.ts and the threshold in jobs/processOCR.ts.

const MARKERS = [/\bRx\b/i, /reg(?:istration)?\.?\s*no\.?/i, /dr\.?\s+[a-z]/i, /clinic|hospital|medical center/i, /\bdate\b/i];

export type FlagReason = 'BLANK_PAGE' | 'GIBBERISH_TEXT' | 'NOT_A_PRESCRIPTION' | 'LOW_CONFIDENCE';
/** `stop` is the gate that sent it to a person, counted from 0. Null means it went through. */
export type GateResult = { stop: 0 | 1 | 2; reason: FlagReason } | { stop: null };

export function gate(text: string, confidence: number): GateResult {
  if (text.replace(/\s/g, '').length < 15) return { stop: 0, reason: 'BLANK_PAGE' };
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 8 && words.filter((w) => /^[A-Za-z]{2,}$/.test(w)).length / words.length < 0.4) {
    return { stop: 0, reason: 'GIBBERISH_TEXT' };
  }
  if (MARKERS.filter((re) => re.test(text)).length < 2) return { stop: 1, reason: 'NOT_A_PRESCRIPTION' };
  if (confidence < 0.75) return { stop: 2, reason: 'LOW_CONFIDENCE' };
  return { stop: null };
}
