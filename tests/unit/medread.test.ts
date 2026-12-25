import { describe, expect, it } from 'vitest';
import { extractDosageDetails, findClosestMedicine, gate, PHOTOS } from '../../src/mechanisms/medread';

describe('matching a medicine name', () => {
  it('takes the nearest known name from 60% likeness up', () => {
    expect(findClosestMedicine('Paracetmol 500 mg 1-0-1')).toMatchObject({ match: 'Paracetamol', nearest: 'Paracetamol' });
    expect(findClosestMedicine('Amoxicilin 250 mg').similarityScore).toBeCloseTo(9 / 14, 5);
  });
  it('gives no name below that, however tempting the nearest one is', () => { expect(findClosestMedicine('Cetrizine 10mg once daily')).toMatchObject({ match: null, nearest: 'Cetirizine' }); });
  it('counts the threshold itself as close enough', () => { expect(findClosestMedicine('abcxx', ['abcde'], .6).match).toBe('abcde'); });
});
it('reads dose, frequency and days out of a line', () => {
  expect(extractDosageDetails('Paracetamol 500 mg 1-0-1 5 days')).toEqual({ dosage: '500 mg', frequency: '1-0-1', duration: '5 day' });
  expect(extractDosageDetails('Paracetamol')).toEqual({ dosage: undefined, frequency: undefined, duration: undefined });
});
it('each made-up photo stops where its label says', () => {
  const stop = (id: string) => { const p = PHOTOS[id]; return p && gate(p.text, p.sure).stop; };
  expect({ clear: stop('clear'), smudged: stop('smudged'), list: stop('list'), blank: stop('blank') }).toEqual({ clear: null, smudged: 2, list: 1, blank: 0 });
});
