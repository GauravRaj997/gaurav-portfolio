// What is under each screen. Geometry is in the screenshot's own pixels (the crops made by scripts/cut-shots.ts), so every pocket
// lies under the part of the interface it belongs to. Wording was checked against each project's source.
import { generateSchedule } from '~/mechanisms/winter-arc';

type Rect = readonly [x: number, y: number, w: number, h: number];
export interface Cell { at: Rect; lines: readonly string[]; look: string; size: number }
export interface Drawing {
  w: number; h: number; metal: 'copper' | 'steel'; name: string;
  /** Outlines milled into the plate, under everything else. */
  pockets: readonly Rect[];
  cells: readonly Cell[];
  /** Channels, as path data, drawn source first: the light fills them in that direction. */
  runs: readonly string[];
}

const cell = (at: Rect, lines: string | readonly string[], look: string, size: number): Cell => ({ at, lines: typeof lines === 'string' ? [lines] : lines, look, size });
const POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1];
const SITE_HEADER: readonly Rect[] = [[0, 0, 1500, 86], [43, 12, 60, 62], [643, 32, 58, 24], [730, 32, 101, 24], [860, 32, 66, 24], [955, 32, 138, 24], [1122, 32, 161, 24], [1313, 18, 144, 49]];
const STAGE_TABS: readonly Rect[] = [[43, 250, 131, 46], [182, 250, 205, 46], [395, 250, 140, 46], [543, 250, 180, 46]];
const TABLE_ROWS = [364, 450, 537, 623], TALL_ROWS = [626, 756, 886, 1016];

// On these two, the rows, their steppers, the rule and the buttons are live: see scoring.ts.
const igriLogic: Drawing = {
  w: 1500, h: 850, metal: 'copper', name: 'Logic plate',
  pockets: [...SITE_HEADER, [43, 317, 1414, 393], ...TABLE_ROWS.map((y): Rect => [43, y, 1414, 0])],
  cells: [
    cell([43, 128, 760, 100], 'Change match 2, then save', 'big', 44),
    ...([['Team', 135, 215, ''], ['Match 1', 360, 205, ''], ['Match 2, place', 575, 252, 'mid'], ['Match 2, kills', 850, 252, 'mid'], ['Place + kills', 1125, 332, 'mid']] as const).map(([t, x, w, c]) => cell([x, 317, w, 47], t, `plain b ${c}`, 21)),
    cell([43, 714, 640, 38], 'Points for finishing 1st to 10th', 'plain', 21),
    ...POINTS.map((p, i) => cell([43 + i * 62, 758, 58, 70], String(p), 'raised b mid value', 26)),
    cell([693, 758, 190, 70], '+ 1 per kill', 'raised b mid', 23),
  ],
  runs: ['M663 793H693', 'M788 758V734H1291V710', 'M1291 317V246', 'M1457 793H1480V179H1457'],
};
const igriData: Drawing = {
  w: 1500, h: 850, metal: 'steel', name: 'Data plate',
  pockets: [...SITE_HEADER, ...STAGE_TABS, ...TABLE_ROWS.map((y): Rect => [1020, y, 437, 0])],
  cells: [
    cell([43, 140, 640, 64], 'Where the table comes from', 'big', 36), cell([830, 112, 627, 134], ['Match results', 'Saved as one transaction'], 'copper', 26),
    cell([43, 317, 1414, 393], ['The leaderboard is a database view', 'One query, already sorted. The page only shows it.'], 'raised view', 42),
    cell([43, 742, 690, 90], ['Access rules', 'Anyone can read. Only admins can write.'], 'raised', 23), cell([767, 742, 690, 90], ['Change log', 'Every change, recorded by triggers'], 'raised', 23),
  ],
  runs: ['M900 246V317', 'M1050 246V317', 'M1200 246V317', 'M1350 246V317', 'M1457 182H1480V786H1457', 'M388 742V710'],
};
const igriLogicTall: Drawing = {
  w: 780, h: 1150, metal: 'copper', name: 'Logic plate',
  pockets: [[40, 572, 700, 574], ...TALL_ROWS.map((y): Rect => [40, y, 700, 0])],
  cells: [cell([40, 18, 700, 78], 'Change match 2, then save', 'big', 46), cell([112, 572, 330, 54], 'Pick a team', 'plain b', 29), cell([452, 572, 280, 54], 'Both matches', 'plain b mid', 29)],
  runs: ['M740 384H760V508H740', 'M390 564V572'],
};
const igriDataTall: Drawing = {
  w: 780, h: 1150, metal: 'steel', name: 'Data plate',
  pockets: [[0, 0, 780, 122], [44, 20, 80, 88], [686, 53, 31, 27]],
  cells: [
    cell([40, 146, 700, 156], ['Match results', 'Saved as one transaction'], 'copper', 32), cell([40, 340, 700, 180], ['Access rules', 'Anyone can read. Only admins can write.'], 'raised', 30),
    cell([40, 556, 700, 410], ['A database view', 'One query, already sorted. The page only shows it.'], 'raised view', 48), cell([40, 990, 700, 150], ['Change log', 'Every change, recorded by triggers'], 'raised', 30),
  ],
  runs: ['M40 224H20V761H40', 'M740 224H760V1065H740', 'M390 520V556'],
};

/** Each part of the day: its short name, where its time comes from, and which of the four set times that is. */
const DAY: Readonly<Record<string, readonly [name: string, from: string, anchor: string]>> = {
  wake: ['Wake up', 'you set 5:15', 'wake'], workout: ['Workout', 'wake + 20 min', 'wake'], cooldown: ['Cool down', 'wake + 1 h 5', 'wake'], breakfast: ['Breakfast', 'wake + 1 h 45', 'wake'],
  leave: ['Leave home', 'you set 8:30', 'leave'], 'snack-am': ['AM snack', 'leave + 2 h', 'leave'], lunch: ['Lunch', 'leave + 5 h', 'leave'],
  'snack-pm': ['Evening snack', 'home \u2212 3 h 30', 'home'], home: ['Home', 'you set 20:30', 'home'], dinner: ['Dinner', 'home + 15 min', 'home'], walk: ['Evening walk', 'home + 45 min', 'home'], prep: ['Prepare', 'home + 1 h 15', 'home'],
  'phone-down': ['Phone down', 'sleep \u2212 15 min', 'sleep'], sleep: ['Sleep', 'you set 22:30', 'sleep'],
};
const winterArc = (): Drawing => {
  const items = generateSchedule({ wakeTime: '05:15', leaveHomeTime: '08:30', returnHomeTime: '20:30', bedTime: '22:30' }), y = (i: number) => 168 + i * 156;
  const rows = items.map((item, i) => { const [name, from, anchor] = DAY[item.id] ?? [item.label, '', '']; return { name, from, anchor, y: y(i), set: item.id === anchor }; });
  return {
    w: 1170, h: 2532, metal: 'copper', name: 'Logic plate, with storage below',
    pockets: rows.slice(0, -1).map((r): Rect => [50, r.y + 78, 1070, 0]),
    cells: [
      cell([50, 4, 1070, 86], 'One TypeScript function', 'plain b', 52),
      ...rows.flatMap((r) => [cell([150, r.y - 66, 512, 132], r.name, r.set ? 'plain b' : 'plain', 50), cell([600, r.y - 54, 536, 108], r.from, r.set ? 'raised b mid' : 'plain end', 50)]),
      cell([36, 2312, 1098, 186], 'Stored on the phone', 'steel mid b', 56),
    ],
    runs: ['wake', 'leave', 'home', 'sleep'].flatMap((a) => { const at = rows.filter((r) => r.anchor === a).map((r) => r.y); return [`M104 ${Math.min(...at)}V${Math.max(...at)}`, ...at.map((v) => `M104 ${v}H138`)]; }),
  };
};

const medread: Drawing = {
  w: 2420, h: 1405, metal: 'copper', name: 'Logic plate',
  pockets: [[0, 0, 2420, 134], [296, 37, 60, 60], [1759, 52, 142, 30], [1934, 52, 88, 30], [2057, 34, 66, 66], [296, 354, 295, 20], [296, 822, 948, 88], [296, 978, 208, 28], [538, 978, 264, 28], [1338, 269, 785, 820], [1386, 318, 688, 434], [1442, 377, 125, 18], [1442, 636, 576, 56]],
  cells: [
    cell([400, 30, 900, 74], 'Public app', 'plain b', 46), cell([296, 420, 950, 354], ['Three separate programs', 'The public app, the worker and the private admin'], 'big', 66),
    cell([1442, 418, 560, 70], 'Upload', 'plain b', 44), cell([1442, 513, 577, 96], 'A photo goes in here', 'raised b', 38), cell([1386, 803, 688, 110], 'Consent, asked first', 'raised', 36), cell([1386, 954, 688, 88], 'Sends it to the queue', 'raised b', 38),
    cell([80, 1122, 430, 232], ['Queue', 'Holds each photo until the worker is free'], 'raised', 38),
    cell([590, 1106, 1050, 270], 'Worker', 'steel head', 40), cell([630, 1186, 400, 168], ['Reading', 'The photo becomes text'], 'steelcell', 36), cell([1150, 1186, 450, 168], ['75% gate', 'Below it, no copy'], 'steelcell', 36),
    cell([1730, 1106, 610, 126], ['Typed copy', 'Clear enough'], 'raised', 38), cell([1730, 1250, 610, 126], ['Private admin', 'A person reviews it'], 'steel', 38),
  ],
  runs: ['M1700 1042V1074H290V1122', 'M510 1270H630', 'M1030 1270H1150', 'M1600 1230H1680V1169H1730', 'M1600 1313H1730'],
};
const medreadTall: Drawing = {
  w: 1170, h: 2165, metal: 'copper', name: 'Logic plate',
  pockets: [[73, 0, 370, 40], [506, 0, 470, 40], [73, 193, 1071, 1470], [136, 256, 946, 727], [210, 340, 224, 24], [210, 800, 732, 98], [136, 1074, 38, 36]],
  cells: [
    cell([73, 70, 900, 100], 'Public app', 'plain b', 60), cell([210, 400, 800, 90], 'Upload', 'plain b', 60), cell([211, 580, 796, 172], 'A photo goes in here', 'raised b', 54), cell([210, 1100, 860, 240], 'Consent, asked first', 'raised', 54), cell([135, 1488, 948, 156], 'Sends it to the queue', 'raised b', 52),
    cell([73, 1686, 450, 142], ['Queue', 'Holds photos'], 'raised', 50), cell([573, 1686, 571, 142], ['Worker', 'Reads the photo'], 'steel', 50),
    cell([73, 1852, 1071, 142], ['75% gate', 'Below it, no copy'], 'steel', 50), cell([73, 2018, 450, 136], ['Typed copy', 'Clear enough'], 'raised', 50), cell([573, 2018, 571, 136], ['Private admin', 'A person looks'], 'steel', 50),
  ],
  runs: ['M298 1644V1686', 'M523 1757H573', 'M858 1828V1852', 'M298 1994V2018', 'M858 1994V2018'],
};

// GateGard. The outlines are the three zones of the drawn scene. The bicycle, the two rules and the answer are live: see deciding.ts,
// which also decides which of the channels carry light. The order of the logic runs is what it goes by.
const ZONES: readonly Rect[] = [[40, 492, 515, 341], [548, 230, 643, 603], [1210, 246, 331, 587]];
const guardLogic: Drawing = {
  w: 1574, h: 885, metal: 'copper', name: 'Logic plate', pockets: ZONES, cells: [cell([64, 756, 260, 60], 'Walkway', 'plain b', 26)],
  runs: ['M538 608H570V365H600', 'M538 608H570V545H600', 'M538 372H570V365H600', 'M538 372H570V545H600', 'M1140 365H1176V455H1210', 'M1140 545H1176V455H1210'],
};
const guardLogicTall: Drawing = {
  w: 620, h: 885, metal: 'copper', name: 'Logic plate', pockets: [[20, 652, 580, 213]], cells: [cell([40, 800, 220, 50], 'Walkway', 'plain b', 28)],
  runs: ['M335 750H10V280H20', 'M538 750H610V280H600', 'M335 578H10V280H20', 'M538 578H610V280H600', 'M162 342V358', 'M458 342V358'],
};
const guardData: Drawing = {
  w: 1574, h: 885, metal: 'steel', name: 'Data plate', pockets: [],
  cells: [
    cell([40, 40, 640, 90], 'What it keeps', 'big', 52), cell([900, 40, 641, 150], ['Event log', 'Every decision, with its rule, reason and time'], 'copper', 30),
    cell([40, 220, 400, 130], ['Camera', 'Its settings'], 'raised', 28), ...ZONES.map(([x, y, w, h], i) => cell([x, y, w - (i === 1 ? 20 : 0), h], [['Walkway', 'Vehicle lane', 'Service door'][i] ?? '', 'A saved zone'], 'raised', 30)),
  ],
  runs: ['M440 285H480V115H900', 'M297 492V440H500V115H900', 'M870 230V150H900', 'M1375 246V190'],
};
const guardDataTall: Drawing = {
  w: 620, h: 885, metal: 'steel', name: 'Data plate', pockets: [],
  cells: [cell([20, 24, 580, 200], ['Event log', 'Every decision, with its rule, reason and time'], 'copper', 32), cell([20, 270, 580, 150], ['Camera', 'Its settings'], 'raised', 32), cell([40, 492, 515, 341], ['Walkway', 'One of three saved zones'], 'raised', 34)],
  runs: ['M310 270V224', 'M555 660H610V124H600'],
};

export const drawings = { guardLogic, guardData, guardLogicTall, guardDataTall, igriLogic, igriData, igriLogicTall, igriDataTall, medread, medreadTall, winterArc: winterArc() };
