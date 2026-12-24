// GateGard's decision, working. Lives on its logic plate: move the bicycle, change how sure the camera is, and the ported rules answer.
// Two of its rules disagree about bicycles, which is why this one was chosen.
import { decide, type Detection, matching, type Outcome, SAMPLE_RULES } from '~/mechanisms/gategard';
import { all, make, pick } from './dom';
import type { Xray } from './xray';

const WORDS: Record<Outcome, string> = { ALLOWED: 'Allowed', DENIED: 'Denied', MONITOR: 'Watched', UNKNOWN: 'No rule', LOW_CONFIDENCE: 'Not sure' };
const RULES = SAMPLE_RULES.filter((r) => r.target === 'bicycle');
const NS = 'http://www.w3.org/2000/svg';
const BICYCLE = 'M77 92A32 32 0 1 1 13 92A32 32 0 1 1 77 92M190 92A32 32 0 1 1 126 92A32 32 0 1 1 190 92M45 92L78 44H132L158 92M78 44L98 92H45M98 92L132 44L126 24H148M66 32H90M78 44L74 32';

/** Kept so that turning a tablet, which cuts a new plate, does not undo what the visitor set. */
const seen = { walkway: true, confidence: .86 };

export function deciding({ plates }: Xray): void {
  const plate = pick(plates, 0), runs = all<SVGPathElement>('.run', plate), panel = make('div', 'judge');

  const where = make('button', 'key judge-where'), knob = make('i');
  where.type = 'button'; where.setAttribute('role', 'switch'); where.append(knob, 'On the walkway');
  // The label names the slider by id: wrapped around both, it would name the read-out instead.
  const dial = make('div', 'judge-sure'), label = make('label', '', 'How sure the camera is'), sure = make('input'), read = make('output');
  sure.id = label.htmlFor = 'camera-sure';
  Object.assign(sure, { type: 'range', min: '30', max: '99', value: String(seen.confidence * 100) });
  dial.append(label, read, sure);

  const bicycle = make('div', 'judge-bicycle'), svg = document.createElementNS(NS, 'svg'), drawn = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 203 141'); drawn.setAttribute('d', BICYCLE); svg.append(drawn); bicycle.append(svg); bicycle.setAttribute('aria-hidden', 'true');

  const cards = RULES.map((rule, i) => {
    const card = make('p', `judge-rule r${i}`), state = make('small');
    card.append(make('strong', '', rule.name), make('span', '', `Priority ${rule.priority}, needs ${Math.round((rule.minConfidence ?? 0) * 100)}%`), state);
    return { rule, card, state };
  });
  const answer = make('p', 'judge-out'), word = make('strong'), why = make('span');
  answer.setAttribute('role', 'status'); answer.append(word, why);

  const draw = () => {
    const bike: Detection = { target: 'bicycle', confidence: seen.confidence, camera: 'camera_01', zones: seen.walkway ? ['zone_walkway'] : [] };
    const { outcome, reason, rule } = decide(SAMPLE_RULES, bike), unread = outcome === 'LOW_CONFIDENCE', found = unread ? [] : matching(SAMPLE_RULES, bike);
    where.setAttribute('aria-checked', String(seen.walkway)); panel.classList.toggle('away', !seen.walkway);
    read.textContent = `${Math.round(seen.confidence * 100)}%`;
    cards.forEach(({ rule: r, card, state }, i) => {
      const applies = found.includes(r), wins = r.id === rule;
      card.classList.toggle('applies', applies); card.classList.toggle('wins', wins);
      state.textContent = wins ? (found.length > 1 ? 'Wins the tie' : 'Decides') : applies ? 'Applies' : unread ? 'Not read' : 'Does not apply';
      // Light only where something is happening: from where the bicycle stands to the rules that apply, and on from the one that wins.
      runs[i + (seen.walkway ? 0 : 2)]?.classList.toggle('off', !applies);
      runs[i + (seen.walkway ? 2 : 0)]?.classList.add('off');
      runs[i + 4]?.classList.toggle('off', !wins);
    });
    answer.dataset['outcome'] = outcome;
    word.textContent = WORDS[outcome];
    // The program's own sentence, then what that answer means in the program.
    why.textContent = `${reason}.${unread ? ' The rules are not even read.' : outcome === 'UNKNOWN' ? ' The door stays shut.' : ''}`;
  };
  where.addEventListener('click', () => { seen.walkway = !seen.walkway; draw(); });
  sure.addEventListener('input', () => { seen.confidence = Number(sure.value) / 100; draw(); });
  panel.append(where, dial, bicycle, ...cards.map((c) => c.card), answer); plate.append(panel);
  draw();
}
