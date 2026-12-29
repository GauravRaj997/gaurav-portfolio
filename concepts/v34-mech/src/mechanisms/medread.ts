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

// lib/drugDatabase.ts, lib/fuzzyMatch.ts and extractDosageDetails in jobs/matchMedicineNames.ts, all at d495a9d.
export const KNOWN_MEDICINES: readonly string[] = [
  'Paracetamol', 'Ibuprofen', 'Amoxicillin', 'Azithromycin', 'Metformin', 'Amlodipine', 'Atorvastatin', 'Omeprazole', 'Pantoprazole', 'Cetirizine',
  'Levocetirizine', 'Montelukast', 'Salbutamol', 'Dolo 650', 'Crocin', 'Combiflam', 'Aspirin', 'Losartan', 'Telmisartan', 'Metoprolol',
  'Ranitidine', 'Domperidone', 'Ondansetron', 'Ciprofloxacin', 'Doxycycline', 'Cefixime', 'Diclofenac', 'Naproxen', 'Prednisolone', 'Dexamethasone',
  'Insulin', 'Glimepiride', 'Gliclazide', 'Vitamin D3', 'Vitamin B12', 'Folic Acid', 'Iron Sucrose', 'Calcium Carbonate', 'Multivitamin',
  'Thyroxine', 'Levothyroxine', 'Clopidogrel', 'Rosuvastatin', 'Pantop', 'Zerodol', 'Augmentin', 'Zithromax', 'Betadine', 'Volini', 'ORS', 'Syrup',
];

function levenshteinDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1]?.toLowerCase() === b[j - 1]?.toLowerCase() ? 0 : 1;
      next[j] = Math.min((row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, (row[j - 1] ?? 0) + cost);
    }
    row = next;
  }
  return row[b.length] ?? 0;
}
const similarity = (a: string, b: string) => { const longest = Math.max(a.length, b.length); return longest === 0 ? 1 : 1 - levenshteinDistance(a, b) / longest; };

/** `nearest` is the best name even when it was not close enough; the program throws that away, and this page says it. */
export type NameMatch = { match: string | null; nearest: string; similarityScore: number };
export function findClosestMedicine(ocrText: string, knownMedicines: readonly string[] = KNOWN_MEDICINES, threshold = 0.6): NameMatch {
  const candidate = ocrText.trim().split(/\s+/).slice(0, 2).join(' ');
  let best = { match: '', score: -1 };
  for (const drug of knownMedicines) {
    const score = similarity(candidate.toLowerCase(), drug.toLowerCase());
    if (score > best.score) best = { match: drug, score };
  }
  return { match: best.score < threshold ? null : best.match, nearest: best.match, similarityScore: best.score };
}

export const extractDosageDetails = (line: string) => ({
  dosage: line.match(/\d+\s?(mg|ml|mcg)/i)?.[0],
  frequency: line.match(/\b\d-\d-\d\b|\bonce daily\b|\btwice daily\b|\bthrice daily\b/i)?.[0],
  duration: line.match(/\d+\s?(day|days|week|weeks)/i)?.[0],
});

/** Made up for this site: what a reader might return for four photos, and how sure it might be. */
export const PHOTOS: Record<string, { text: string; sure: number }> = {
  clear: { text: 'Sample Clinic Dr Example Reg. No. 0000 Date 1/1/26 Rx Paracetamol once daily', sure: .91 },
  smudged: { text: 'Sample Clinic Dr Example Reg. No. 0000 Date 1/1/26 Rx Paracetml once dly', sure: .62 },
  list: { text: 'Milk and bread, two kilos of rice, eggs, tomatoes, washing soap', sure: .94 }, blank: { text: '', sure: 0 },
};
