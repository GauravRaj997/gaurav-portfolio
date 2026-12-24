// Structural drawings traced over the real screenshots. Coordinates are the screenshot's own pixels.
// Class names: lay = layout box, dash = container, data = filled by the system, src = where the data comes from, wire = connection.
const esc = (s) => String(s).replace(/[&<]/g, (c) => ({ '&': '&amp;', '<': '&lt;' })[c]);
const box = (c, ...rects) => rects.map(([x, y, w, h]) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('');
const text = (x, y, s, size = 24, c = '', attrs = '') => `<text class="${c}" x="${x}" y="${y}" font-size="${size}" ${attrs}>${esc(s)}</text>`;
const wire = (...ds) => ds.map((d) => `<path class="wire" d="${d}"/>`).join('');
const note = (x, y, w, h, title, lines, size = 24) =>
  box('src', [x, y, w, h]) + text(x + size * 0.7, y + size * 1.45, title, size, 'on-src strong') + lines.map((l, i) => text(x + size * 0.7, y + size * (2.75 + i * 1.2), l, size * 0.86, 'on-src')).join('');

const POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1];
const ROWS = [['Bravo', 2, 17, '1st', 30, 17], ['Alpha', 2, 15, '2nd', 24, 15], ['Delta', 2, 7, '3rd', 18, 7], ['Charlie', 2, 7, '3rd', 18, 7]];

export const igriWide = {
  w: 1920, h: 1080,
  regions: [
    { x: 853, y: 14, w: 814, h: 58, label: 'Page links' },
    { x: 253, y: 146, w: 280, h: 84, label: 'Page heading' },
    { x: 253, y: 244, w: 681, h: 58, label: 'Stage filter', id: 'filter' },
    { x: 850, y: 317, w: 605, h: 393, label: 'Read from match results', id: 'results' },
    { x: 1454, y: 317, w: 213, h: 393, label: 'Placement points plus kills', id: 'points' },
    { x: 253, y: 317, w: 597, h: 393, label: 'Teams, already ranked' },
    { x: 18, y: 364, w: 220, h: 346, label: 'Database view', id: 'view' },
    { x: 1684, y: 364, w: 220, h: 346, label: 'Access rules', id: 'access' },
    { x: 253, y: 716, w: 700, h: 130, label: 'The scoring rule', id: 'rule' },
    { x: 985, y: 716, w: 682, h: 130, label: 'What feeds the table', id: 'sources' },
    { x: 0, y: 852, w: 1920, h: 80, label: 'Footer' },
  ],
  svg: () =>
    box('dash', [253, 0, 1414, 1080]) + box('lay', [0, 0, 1920, 86], [253, 12, 60, 62], [853, 32, 58, 24], [940, 32, 101, 24], [1070, 32, 66, 24], [1165, 32, 138, 24], [1332, 32, 161, 24]) +
    '<path class="lay" d="M1523 18h144v36l-12 13h-132z"/>' + text(330, 52, 'Header, shared by every page', 24) +
    box('lay', [253, 152, 254, 47], [253, 220, 47, 7], [300, 220, 47, 7]) + text(266, 186, 'Heading', 28, 'strong') +
    box('lay', [253, 250, 131, 46], [392, 251, 205, 45], [605, 251, 140, 45], [753, 251, 180, 45]) +
    ['All stages', 'Stage 1', 'Stage 2', 'Stage 3'].map((s, i) => text([265, 405, 618, 766][i], 281, s, 24)).join('') + text(952, 281, 'One table, filtered by stage', 24) +
    box('lay', [253, 317, 1414, 47]) + ['Rank', 'Team', 'Matches', 'Kills, summed', 'Best', 'Points'].map((s, i) => text([272, 379, 869, 1123, 1301, 1473][i], 349, s, 24, 'strong')).join('') +
    ROWS.map(([team, m, k, best, place, kills], i) => {
      const y = [364, 450, 537, 623][i], h = [86, 87, 86, 87][i], b = y + 53;
      return box('data', [1454, y, 213, h]) + box('lay', [253, y, 1414, h], [379, y + 13, 58, 59]) + text(272, b, i + 1, 28, 'strong') + text(452, b, `Team ${team}`, 26) + text(869, b, m, 26) + text(1123, b, k, 26) + text(1301, b, best, 26) +
        text(1473, b, `${place} + ${kills} = ${place + kills}`, 28, 'strong');
    }).join('') + '<path class="lay" d="M850 317V710M1105 317V710M1282 317V710M1454 317V710"/>' +
    note(18, 364, 220, 346, 'Database view', ['This table is', 'one query. The', 'page only shows', 'the answer.', '', 'Ties: kills, best', 'finish, last match'], 25) + wire('M238 407H253M238 667H253') +
    note(1684, 364, 220, 346, 'Access rules', ['The public can', 'read this.', '', 'Only admins can', 'write results.', 'The database', 'checks, not the', 'page.'], 25) + wire('M1684 407H1667M1684 667H1667') +
    POINTS.map((p, i) => box('data', [253 + i * 62, 724, 62, 58]) + text(253 + i * 62 + 31, 763, p, 28, 'strong', 'text-anchor="middle"')).join('') + text(253, 814, 'Points for finishing 1st to 10th, then 1 for each kill', 24) + wire('M873 753H960V716H1560V710') +
    note(985, 768, 330, 76, 'Match results', ['Saved as one transaction'], 24) + note(1337, 768, 330, 76, 'Change log', ['Written by triggers'], 24) + wire('M1150 768V740H977V710M1150 740H1194V710M1194 740H1368V710M1337 806H1315') +
    box('lay', [0, 852, 1920, 80], [253, 880, 397, 26], [1000, 880, 73, 26], [1094, 880, 84, 26], [1199, 880, 65, 26], [1614, 880, 53, 26]) + text(266, 901, 'Event name', 22) + text(1290, 901, 'Links set by an admin', 22),
};

export const igriTall = {
  w: 780, h: 1688,
  regions: [
    { x: 24, y: 216, w: 420, h: 136, label: 'Page heading' },
    { x: 24, y: 366, w: 560, h: 168, label: 'Stage filter' },
    { x: 24, y: 556, w: 350, h: 590, label: 'Teams, already ranked' },
    { x: 374, y: 556, w: 406, h: 590, label: 'Read from match results' },
    { x: 24, y: 1160, w: 732, h: 240, label: 'The scoring rule' },
  ],
  svg: () =>
    box('dash', [40, 0, 700, 1688]) + box('lay', [0, 0, 780, 129], [44, 20, 80, 88], [686, 53, 31, 27]) + text(150, 76, 'Header', 30) +
    box('lay', [40, 232, 380, 62], [40, 330, 70, 10], [110, 330, 70, 10]) + text(56, 277, 'Heading', 36, 'strong') +
    box('lay', [40, 376, 196, 68], [249, 377, 306, 66], [41, 457, 208, 66], [263, 457, 268, 66]) + text(56, 420, 'All stages', 30) + text(266, 420, 'Stage 1', 30) + text(56, 501, 'Stage 2', 30) + text(280, 501, 'Stage 3', 30) +
    box('lay', [40, 556, 700, 70]) + text(68, 601, '#', 28, 'strong') + text(142, 601, 'Team', 28, 'strong') + text(400, 601, 'Matches', 28, 'strong') + text(574, 601, 'Kills', 28, 'strong') + text(690, 601, 'Best', 28, 'strong') +
    ROWS.map(([team, m, k, best], i) => { const y = 626 + i * 130, b = y + 76; return box('data', [380, y, 360, 130]) + box('lay', [40, y, 700, 130], [142, y + 20, 88, 88]) + text(68, b, i + 1, 34, 'strong') + text(250, b, team, 32) + text(400, b, m, 32) + text(574, b, k, 32) + text(690, b, best, 30); }).join('') +
    POINTS.map((p, i) => box('data', [40 + i * 70, 1170, 70, 66]) + text(75 + i * 70, 1214, p, 32, 'strong', 'text-anchor="middle"')).join('') + text(40, 1274, 'Points for 1st to 10th place, plus 1 per kill', 32) +
    note(40, 1300, 340, 104, 'Match results', ['Saved as one transaction'], 29) + note(400, 1300, 340, 104, 'Access rules', ['Only admins can write'], 29) + wire('M560 1300V1290H390V1146') +
    box('lay', [0, 1422, 780, 216], [40, 1466, 594, 34], [48, 1538, 110, 34], [193, 1538, 126, 34], [355, 1538, 97, 34], [654, 1538, 78, 34]) + text(56, 1492, 'Event name', 28),
};

const RULES = {
  wake: 'you set this', workout: 'wake + 20 min', cooldown: 'wake + 1 h 5', breakfast: 'wake + 1 h 45', leave: 'you set this', 'snack-am': 'leave + 2 h', lunch: 'leave + 5 h',
  'snack-pm': 'home − 3 h 30', home: 'you set this', dinner: 'home + 15 min', walk: 'home + 45 min', prep: 'home + 1 h 15', 'phone-down': 'bed − 15 min', sleep: 'you set this',
};
const ANCHOR = { wake: 'wake', workout: 'wake', cooldown: 'wake', breakfast: 'wake', leave: 'leave', 'snack-am': 'leave', lunch: 'leave', 'snack-pm': 'home', home: 'home', dinner: 'home', walk: 'home', prep: 'home', 'phone-down': 'sleep', sleep: 'sleep' };
const clock = (min) => { const m = ((min % 1440) + 1440) % 1440, h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

export const winter = {
  w: 1170, h: 2532,
  regions: [
    { x: 50, y: 96, w: 1070, h: 620, label: 'Set by when you wake' },
    { x: 50, y: 720, w: 1070, h: 460, label: 'Set by when you leave' },
    { x: 50, y: 1188, w: 1070, h: 776, label: 'Set by when you get home' },
    { x: 50, y: 1968, w: 1070, h: 310, label: 'Set by when you sleep' },
    { x: 36, y: 2300, w: 1098, h: 200, label: 'Stored on the phone' },
  ],
  /** items: output of the app's own generateSchedule() */
  svg: (items) => {
    const row = (i) => 168 + i * 156;
    const spine = ['wake', 'leave', 'home', 'sleep'].map((a) => {
      const rows = items.flatMap((it, i) => (ANCHOR[it.id] === a ? [row(i)] : []));
      return `<path class="wire" d="M120 ${Math.min(...rows)}V${Math.max(...rows)}"/>`;
    }).join('');
    return box('lay', [50, -10, 1070, 2318], [866, 12, 205, 36]) + text(100, 44, 'One function, four times in', 42, 'strong') + spine +
      items.map((it, i) => {
        const y = row(i), set = ANCHOR[it.id] === it.id || it.id === 'sleep';
        return (set ? box('data', [84, y - 58, 842, 118]) : '') + box(set ? 'src' : 'lay knot', [set ? 100 : 104, y - (set ? 20 : 16), set ? 40 : 32, set ? 40 : 32]) + text(178, y - 2, it.label, 44, set ? 'strong' : '') + text(178, y + 42, RULES[it.id], 38) +
          text(914, y + 14, clock(it.min), 44, 'strong', 'text-anchor="end"') + (/^(wake|leave|home)$/.test(it.id) ? '' : box('lay', [939, y - 66, 132, 132]) + `<path class="lay" d="M939 ${y - 66}l132 132M1071 ${y - 66}l-132 132"/>`);
      }).join('') +
      note(37, 2306, 1096, 190, 'On-device storage', ['Every tick is saved on the phone. There is no', 'account and no server to reach.'], 44);
  },
};

const gateNote = (x, y, w, h, s) => box('data', [x, y, w, h]) + text(x + s * 0.7, y + s * 1.45, 'Review gate', s, 'strong') + text(x + s * 0.7, y + s * 2.6, 'Under 75% sure?', s * 0.86) + text(x + s * 0.7, y + s * 3.7, 'It stops here.', s * 0.86);

export const medWide = {
  w: 2420, h: 1512,
  regions: [
    { x: 280, y: 340, w: 990, h: 700, label: 'Public app, no login' },
    { x: 1386, y: 318, w: 690, h: 434, label: 'Upload' },
    { x: 1386, y: 790, w: 690, h: 128, label: 'Consent, asked first' },
    { x: 1386, y: 940, w: 690, h: 116, label: 'Sends the photo to the queue' },
    { x: 270, y: 1130, w: 1880, h: 310, label: 'What happens after the button' },
  ],
  svg: () =>
    box('dash', [296, 0, 1827, 1512]) + box('lay', [0, 0, 2420, 134], [296, 37, 60, 60], [377, 46, 202, 40], [1759, 52, 142, 30], [1934, 52, 88, 30], [2057, 34, 66, 66]) + text(612, 78, 'Public app. The admin side is a separate app.', 34) +
    box('lay', [296, 354, 295, 20], [296, 420, 800, 118], [296, 538, 732, 118], [296, 656, 950, 118], [296, 822, 948, 88], [296, 978, 208, 28], [538, 978, 264, 28]) + text(316, 500, 'Heading', 60, 'strong') + text(316, 878, 'One sentence on what it does', 34) +
    box('lay', [1338, 269, 785, 820]) + box('dash', [1386, 318, 688, 434]) + box('lay', [1442, 377, 125, 18], [1442, 418, 382, 44], [1442, 636, 576, 56]) + text(1456, 452, 'Upload', 40, 'strong') +
    box('data', [1442, 513, 577, 96]) + text(1470, 572, 'Photo or PDF goes in here', 36, 'strong') + box('lay', [1386, 803, 22, 22], [1428, 798, 646, 110]) + text(1446, 864, 'Must be ticked first', 34) +
    box('data', [1386, 954, 688, 88]) + text(1420, 1010, 'Adds one job to the queue', 38, 'strong') + wire('M1730 1042V1110H400V1172') +
    note(296, 1172, 380, 210, 'Queue', ['Holds each photo', 'until a worker is free'], 40) + note(778, 1172, 380, 210, 'Worker', ['A separate program', 'reads the photo'], 40) + gateNote(1260, 1172, 380, 210, 42) +
    note(1743, 1132, 380, 130, 'Typed copy', ['Clear enough'], 38) + note(1743, 1296, 380, 130, 'A person', ['Checks unclear ones'], 38) + wire('M676 1277H778M1158 1277H1260M1640 1240H1690V1197H1743M1640 1314H1690V1361H1743'),
};

export const medTall = {
  w: 1170, h: 2532,
  regions: [
    { x: 110, y: 236, w: 1000, h: 770, label: 'Upload' },
    { x: 110, y: 1040, w: 1000, h: 390, label: 'Consent, asked first' },
    { x: 110, y: 1470, w: 1000, h: 200, label: 'Sends the photo to the queue' },
    { x: 40, y: 1760, w: 1090, h: 740, label: 'What happens after the button' },
  ],
  svg: () =>
    box('lay', [73, 0, 370, 40], [506, 0, 470, 40], [73, 193, 1071, 1512]) + box('dash', [136, 256, 946, 727]) + box('lay', [210, 340, 224, 24], [210, 412, 682, 70], [210, 800, 732, 98]) + text(228, 462, 'Upload', 50, 'strong') +
    box('data', [211, 580, 796, 172]) + text(250, 682, 'Photo or PDF goes in here', 50, 'strong') + box('lay', [136, 1074, 38, 36], [210, 1068, 860, 336]) + text(236, 1250, 'Must be ticked first', 46) +
    box('data', [135, 1488, 948, 156]) + text(180, 1582, 'Adds one job to the queue', 52, 'strong') + wire('M600 1644V1800') +
    note(73, 1800, 490, 210, 'Queue', ['Holds photos until', 'a worker is free'], 48) + note(620, 1800, 490, 210, 'Worker', ['A separate program', 'reads the photo'], 48) + wire('M563 1905H620M865 2010V2080') +
    gateNote(73, 2080, 1037, 210, 48) + note(73, 2350, 490, 140, 'Typed copy', ['Clear enough'], 44) + note(620, 2350, 490, 140, 'A person', ['Checks unclear ones'], 44) + wire('M318 2290V2350M865 2290V2350'),
};

export const gitflare = {
  w: 2420, h: 1512, regions: [],
  svg: () =>
    box('lay', [0, 0, 2420, 108], [189, 21, 66, 66], [276, 26, 128, 30], [276, 66, 427, 22], [1603, 29, 302, 50], [1925, 26, 305, 56], [189, 176, 330, 40], [189, 236, 1083, 24], [1410, 179, 820, 69], [189, 353, 1000, 1200], [224, 389, 528, 66], [224, 530, 930, 56], [224, 600, 923, 95], [224, 707, 923, 102], [224, 821, 923, 101], [224, 1002, 930, 56], [224, 1132, 458, 140], [696, 1132, 458, 140], [224, 1286, 458, 140], [696, 1286, 458, 140],
      [1230, 353, 1000, 110], [1258, 383, 264, 50], [1933, 381, 270, 54], [1230, 504, 1000, 614], [1265, 654, 297, 162], [1583, 641, 295, 187], [1899, 641, 296, 187], [1265, 897, 460, 52], [1735, 897, 460, 52], [1265, 960, 460, 49], [1230, 1160, 1000, 400]) +
    box('data', [1418, 186, 236, 54], [1265, 654, 297, 162]) + text(1700, 222, 'Three writing tools', 34) + text(1340, 1240, 'Preview of the post', 40, 'strong') + text(1290, 566, 'Scored by rules, not by AI', 44, 'strong') + text(1286, 745, 'Opening line', 36, 'strong') + text(1600, 745, 'Length', 36) + text(1916, 745, 'Substance', 36) + text(1290, 935, 'Buzzword found, marks taken off', 32) + text(1270, 418, 'Copy the draft', 32),
};
export { ROWS };
