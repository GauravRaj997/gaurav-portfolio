// Same scheme as qa-sentinel packages/store/src/{canonical,store}.ts at ef7f6a8: a hash per row, and a link from each
// row to the previous row of the table. Simplified: one chain, no legacy rows.
export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export function canonicalJson(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`).join(',')}}`;
}
export const rowHash = (seq, data) => sha256(canonicalJson({ seq, ...data }));
export const genesis = (ns) => sha256(`${ns}/row-link-genesis/v1`);
export const nextLink = (ns, previous, hash) => sha256(`${ns}/row-link/v1\n${previous}\n${hash}`);

export async function seal(ns, records) {
  const rows = [];
  let previous = await genesis(ns);
  for (const [i, data] of records.entries()) {
    const hash = await rowHash(i + 1, data);
    previous = await nextLink(ns, previous, hash);
    rows.push({ seq: i + 1, data, hash, link: previous });
  }
  return { rows, counter: rows.length };
}
/** Returns problems plus the recomputed hash of every row. `counter` is the highest number ever issued. */
export async function verify(ns, { rows, counter }) {
  const problems = [], hashes = {};
  let previous = await genesis(ns), expected = 1;
  for (const r of rows) {
    hashes[r.seq] = await rowHash(r.seq, r.data);
    if (hashes[r.seq] !== r.hash) problems.push({ seq: r.seq, problem: 'hash_mismatch' });
    if (r.seq !== expected || r.link !== await nextLink(ns, previous, r.hash)) problems.push({ seq: r.seq, problem: 'row_link_mismatch' });
    expected = r.seq + 1; previous = r.link;
  }
  if (counter > (rows.at(-1)?.seq ?? 0)) problems.push({ seq: null, problem: 'rows_missing_at_end' });
  let head = await genesis(ns);
  for (const r of rows) head = await nextLink(ns, head, hashes[r.seq]);
  return { problems, hashes, head };
}
