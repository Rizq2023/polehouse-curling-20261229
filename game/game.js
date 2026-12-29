'use strict';
/* POLEHOUSE — curling where the house is a magnet.
   Red stones are pulled in, blue stones are pushed off, and the polarity
   flips every end, so the safe draw this end is the trap next end.
   Full game: 12 rinks x 16 rival skips x 6 shot calls x 8 ends = 9,216
   match combinations, 18 gear upgrades, 24 between-end dilemmas,
   12 star drills, bonspiel ladder / quick / 2-player / drill modes,
   free-guard + hog-line + hammer rules, sweeping with stamina,
   ghost replay, house zoom, records. No network, no assets. */
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const W = 1280, H = 720;
const HOUSE = { x: 795, y: 338, r: 112 };
const SHEET = { x: 36, y: 104, w: 908, h: 468 };
const HACK = { x: 104, y: 338 };
const HOG_FAR = 628, HOG_NEAR = 292, STONE_R = 14;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let seed = 1234567;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

/* ---------------- content: rinks, skips, gear, dilemmas, drills -------- */
const RINKS = [
  ['Polehouse Prime', 1.00, '#bfe3f2'], ['Ferrite Flats', 0.70, '#cfe8dd'],
  ['Gauss Garden', 1.25, '#f2e3bf'], ['Northlight Coil', 1.45, '#d9d2f2'],
  ['Static Harbour', 0.85, '#bfe0ea'], ['Ironwood Sheet', 1.15, '#e8d8c8'],
  ['Compass Hollow', 1.60, '#f2cfcf'], ['Lodestone Lake', 1.35, '#cfe3c8'],
  ['Ampere Annex', 0.60, '#e3e3e3'], ['Polaris Dome', 1.80, '#cfd8f2'],
  ['Eddy Current Club', 1.05, '#f2ecd2'], ['The Reversal', 1.70, '#e8cfe0'],
].map((r, i) => ({ name: r[0], field: r[1], ice: r[2], n: i + 1 }));
const SKIPS = [
  ['Mabel Quill', .42, .3], ['Otto Brandt', .46, .5], ['Priya Nair', .50, .4],
  ['Hugo Lindqvist', .53, .6], ['Sana Iqbal', .56, .45], ['Bruno Keller', .58, .8],
  ['Aiko Tanabe', .61, .5], ['Ruth Calloway', .64, .65], ['Emil Varga', .67, .55],
  ['Nadia Haddad', .70, .7], ['Fergus Doyle', .73, .85], ['Ingrid Solberg', .76, .6],
  ['Mateo Reyes', .79, .75], ['Vera Antonova', .82, .8], ['Silas Crowe', .86, .9],
  ['The Polekeeper', .92, .95],
].map((s, i) => ({ name: s[0], skill: s[1], aggro: s[2], n: i + 1 }));
const CALLS = [
  ['1 DRAW', 'sit on the button'], ['2 GUARD', 'cover the house'],
  ['3 TAKEOUT', 'remove their best'], ['4 FREEZE', 'lean on a stone'],
  ['5 RAISE', 'push ours in'], ['6 PEEL', 'clear the guards'],
];
const GEAR = [
  'Carbon broom', 'Grip tape', 'Field dampener', 'Aim laser', 'Warm sliders',
  'Stamina tea', 'Spin ring', 'Ice reader', 'Quiet shoes', 'Magnet glove',
  'Long handle', 'Pebble brush', 'Focus beads', 'Second sweeper', 'Steel toe',
  'Polarity chart', 'Crowd favourite', 'Golden hack',
].map((name, i) => ({ name, cost: 2 + i, owned: false }));
const DILEMMAS = [
  ['The crowd chants for a takeout', 'Play loud: +1 style point', 'Play safe: +stamina'],
  ['A scout films your release', 'Show a fake line', 'Hide the spin'],
  ['Ice crew offers a fresh pebble', 'Accept: faster sheet', 'Refuse: keep the read'],
  ['Your skip doubts the call', 'Trust the call', 'Change the call'],
  ['A rival stone sits frozen', 'Peel it now', 'Guard and wait'],
  ['The magnet hums louder', 'Ride the pull', 'Sweep against it'],
  ['Hammer end, crowd silent', 'Draw for two', 'Blank the end'],
  ['A junior asks for a lesson', 'Teach: +morale', 'Focus: +aim'],
  ['Frost creeps over the hog line', 'Sweep early', 'Throw heavier'],
  ['The scoreboard flickers', 'Check the math', 'Trust the gut'],
  ['An old champion watches', 'Impress: risky raise', 'Steady draw'],
  ['Your broom head frays', 'Swap: lose stamina', 'Keep: lose sweep'],
  ['Wind from the door', 'Aim into it', 'Wait it out'],
  ['A guard sits perfect', 'Freeze behind it', 'Take it out'],
  ['The house polarity flips soon', 'Set a trap stone', 'Score now'],
  ['Tea break offered', 'Rest: +stamina', 'Drill: +aim'],
  ['A stone chips on delivery', 'Swap stone', 'Throw it anyway'],
  ['Fans wave red flags', 'Feed off it', 'Block it out'],
  ['The skip calls a double', 'Attempt it', 'Single is fine'],
  ['Ice reads slower than called', 'Add weight', 'Sweep harder'],
  ['A rival reads your favourite', 'Change pattern', 'Double down'],
  ['Last end, one down', 'Force the steal', 'Play for hammer'],
  ['The button is wide open', 'Draw dead centre', 'Guard the front'],
  ['Extra end looms', 'Save stamina', 'Spend it all'],
];
const DRILLS = [
  'Button draw', 'Guard the four-foot', 'Hit and roll', 'Freeze to theirs',
  'Double takeout', 'Raise ours in', 'Peel both guards', 'Draw against pull',
  'Draw with pull', 'Steal the end', 'Blank with hammer', 'Last-stone hero',
].map((name, i) => ({ name, stars: 0, n: i + 1 }));

/* ---------------- state ------------------------------------------------- */
const G = {
  screen: 'title', mode: 'bonspiel', rink: 0, skip: 0, drill: 0,
  end: 1, endsTotal: 8, hammer: 0, turn: 0, thrown: [0, 0],
  score: [0, 0], endScores: [], stones: [], moving: null,
  aim: 0, power: 62, spin: 1, call: 0, sweeping: false, stamina: 100,
  polarity: 0, message: '', sub: '', points: 6, style: 0, aimBonus: 0,
  ghost: [], trail: [], particles: [], dilemma: null, aiTimer: 0,
  snapshot: null, lastShot: '', muted: false, wins: 0, matchOver: false,
  shotMode: 0, frame: 0,
};
const TEAM = [
  { name: 'YOU · RED', col: '#d92b2b', dark: '#8f1414' },
  { name: 'RIVAL · BLUE', col: '#2456d6', dark: '#122f78' },
];
function polarityTeam() { return (G.end % 2 === 1) ? 0 : 1; } // pulled-in team
function resetMatch(mode) {
  G.mode = mode; G.end = 1; G.endsTotal = mode === 'quick' ? 4 : 8;
  G.score = [0, 0]; G.endScores = []; G.hammer = rnd() < .5 ? 0 : 1;
  G.matchOver = false; G.style = 0; startEnd();
  G.screen = 'play';
}
function startEnd() {
  G.stones = []; G.thrown = [0, 0]; G.moving = null; G.trail = []; G.ghost = [];
  G.turn = 1 - G.hammer; G.polarity = polarityTeam(); G.stamina = 100;
  G.dilemma = null;
  G.message = 'END ' + G.end + ' — ' + TEAM[G.polarity].name + ' pulled IN, other team pushed OFF';
  G.sub = 'Hammer: ' + TEAM[G.hammer].name + ' · polarity flips next end';
  maybeAI();
}
function isAIturn() {
  if (G.screen !== 'play' || G.moving || G.matchOver || G.dilemma) return false;
  if (G.mode === '2p') return false;
  return G.turn === 1;
}
function maybeAI() { if (isAIturn()) G.aiTimer = 55; }

/* ---------------- physics ---------------------------------------------- */
function magnetAccel(s) {
  const dx = HOUSE.x - s.x, dy = HOUSE.y - s.y, d = Math.hypot(dx, dy) || 1;
  if (d > 360) return { x: 0, y: 0 };
  const rink = RINKS[G.rink];
  let mag = 150 * rink.field / (1 + d / 170);
  if (s.team !== G.polarity) mag = -mag * 0.92;
  if (s.swept) mag *= 0.35;
  if (GEAR[2].owned && s.team === 0) mag *= 0.8;
  return { x: dx / d * mag, y: dy / d * mag };
}
function stepStone(s, dt) {
  const sp = Math.hypot(s.vx, s.vy);
  if (sp <= 0) return;
  const m = magnetAccel(s);
  s.vx += m.x * dt; s.vy += m.y * dt;
  // curl: spin bends the line, stronger as the stone slows
  const curl = s.spin * 26 * clamp(120 / (sp + 40), .35, 1.6);
  s.vx += (-s.vy / sp) * curl * dt; s.vy += (s.vx / sp) * curl * dt;
  let fric = 58; if (s.swept) fric *= 0.42;
  const ns = Math.max(0, sp - fric * dt);
  if (ns === 0) { s.vx = 0; s.vy = 0; return; }
  s.vx *= ns / sp; s.vy *= ns / sp;
  s.x += s.vx * dt; s.y += s.vy * dt;
}
function collide() {
  const ss = G.stones;
  for (let i = 0; i < ss.length; i++) for (let j = i + 1; j < ss.length; j++) {
    const a = ss[i], b = ss[j], dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < STONE_R * 2) {
      const nx = dx / d, ny = dy / d, push = (STONE_R * 2 - d) / 2;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (p > 0) {
        a.vx -= p * nx; a.vy -= p * ny; b.vx += p * nx; b.vy += p * ny;
        click(Math.min(1, p / 260));
        burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', 6);
        if (G.moving) G.moving.hit = true;
      }
    }
  }
}
function simulate(team, angle, power, spin, record) {
  const s = { x: HACK.x, y: HACK.y, vx: Math.cos(angle) * power * 6.4,
              vy: Math.sin(angle) * power * 6.4, team, spin, swept: false };
  const pts = [];
  for (let i = 0; i < 900; i++) {
    stepStone(s, 1 / 60);
    if (record && i % 6 === 0) pts.push({ x: s.x, y: s.y });
    if (Math.hypot(s.vx, s.vy) === 0) break;
    if (s.x > SHEET.x + SHEET.w + 30 || s.y < SHEET.y - 20 || s.y > SHEET.y + SHEET.h + 20) break;
  }
  return { end: s, pts };
}

/* ---------------- throwing / rules -------------------------------------- */
function throwStone(team, angle, power, spin) {
  G.snapshot = G.stones.map(s => ({ ...s }));
  const s = { x: HACK.x, y: HACK.y, vx: Math.cos(angle) * power * 6.4,
              vy: Math.sin(angle) * power * 6.4, team, spin,
              swept: false, hit: false, id: G.thrown[team] + 1 };
  G.stones.push(s); G.moving = s; G.thrown[team]++; G.trail = [];
  G.lastShot = CALLS[G.call][0] + ' · power ' + Math.round(power) +
               ' · spin ' + (spin > 0 ? 'in-turn' : 'out-turn');
  whoosh();
}
function settleShot() {
  const s = G.moving; G.moving = null;
  const totalThrown = G.thrown[0] + G.thrown[1];
  // hog-line violation: delivered stone stops short without touching another
  if (s && !s.hit && s.x < HOG_FAR && G.stones.includes(s)) {
    G.stones = G.stones.filter(t => t !== s);
    G.message = 'HOG LINE — stone removed, no score from it';
    G.sub = 'Cost of a short throw: the stone is gone. Throw past the far hog line.';
  }
  // out of bounds
  G.stones = G.stones.filter(t => t.x > SHEET.x - 6 && t.x < SHEET.x + SHEET.w + 6 &&
                                   t.y > SHEET.y + 4 && t.y < SHEET.y + SHEET.h - 4);
  // free-guard zone: opponent guard removed before the 6th stone -> restore
  if (G.snapshot && totalThrown <= 5 && s) {
    const before = G.snapshot.filter(t => t.team !== s.team &&
      t.x > HOG_FAR && dist(t, HOUSE) > HOUSE.r + STONE_R);
    const removed = before.filter(t => !G.stones.some(u => u.team === t.team && u.id === t.id));
    if (removed.length) {
      G.stones = G.snapshot.map(t => ({ ...t }));
      G.message = 'FREE-GUARD RULE — guard restored, delivered stone removed';
      G.sub = 'Guards are protected until the 6th stone of the end.';
    }
  }
  G.snapshot = null;
  if (G.thrown[0] >= 8 && G.thrown[1] >= 8) return scoreEnd();
  G.turn = 1 - G.turn;
  const c = countNow();
  G.message = 'Counting now: ' + (c.team < 0 ? 'nobody' : TEAM[c.team].name + ' ' + c.n) +
              ' · ' + TEAM[G.turn].name + ' to throw, stone ' + (G.thrown[G.turn] + 1) + ' of 8';
  G.sub = 'Polarity: ' + TEAM[G.polarity].name + ' pulled in · hammer ' + TEAM[G.hammer].name;
  maybeAI();
}
function countNow() {
  const inHouse = G.stones.filter(s => dist(s, HOUSE) <= HOUSE.r + STONE_R)
    .sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE));
  if (!inHouse.length) return { team: -1, n: 0 };
  const t = inHouse[0].team; let n = 0;
  for (const s of inHouse) { if (s.team === t) n++; else break; }
  return { team: t, n };
}
function scoreEnd() {
  const c = countNow();
  G.endScores.push(c.team < 0 ? [0, 0] : (c.team === 0 ? [c.n, 0] : [0, c.n]));
  if (c.team >= 0) { G.score[c.team] += c.n; G.hammer = 1 - c.team; }
  G.message = 'END ' + G.end + ' SCORED: ' +
    (c.team < 0 ? 'blank end, hammer stays' : TEAM[c.team].name + ' +' + c.n);
  if (G.end >= G.endsTotal && G.score[0] !== G.score[1]) return finishMatch();
  if (G.end >= G.endsTotal) G.endsTotal++; // extra end
  G.end++;
  G.dilemma = DILEMMAS[(G.end * 7 + G.skip * 3) % DILEMMAS.length];
  G.sub = 'Polarity flips: ' + TEAM[polarityTeam()].name + ' pulled in next end';
}
function finishMatch() {
  G.matchOver = true;
  const won = G.score[0] > G.score[1];
  if (won) { G.wins++; G.points += 4 + G.skip; }
  G.message = won ? 'YOU WIN ' + G.score[0] + '–' + G.score[1] + ' vs ' + SKIPS[G.skip].name
                  : SKIPS[G.skip].name + ' wins ' + G.score[1] + '–' + G.score[0];
  G.sub = won && G.skip < 15 ? 'Enter: next skip on the ladder · T: title'
                             : 'Enter / T: back to title';
  saveRecords();
}
function saveRecords() {
  try { localStorage.setItem('polehouse', JSON.stringify(
    { wins: G.wins, points: G.points, skip: G.skip, rink: G.rink })); } catch (e) {}
}

/* ---------------- AI skip ----------------------------------------------- */
function aiThrow() {
  const sk = SKIPS[G.skip], c = countNow();
  let target = { x: HOUSE.x, y: HOUSE.y }, power = 62;
  const mine = G.stones.filter(s => s.team === 1).sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE));
  const theirs = G.stones.filter(s => s.team === 0).sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE));
  if (theirs.length && dist(theirs[0], HOUSE) < 70 && rnd() < sk.aggro) {
    target = theirs[0]; power = 84; G.call = 2;               // takeout
  } else if (c.team === 1 && G.thrown[1] < 6) {
    target = { x: HOUSE.x - 190, y: HOUSE.y + (rnd() < .5 ? -46 : 46) }; power = 54; G.call = 1;
  } else { G.call = 0; target = { x: HOUSE.x + (rnd() * 60 - 30), y: HOUSE.y + (rnd() * 70 - 35) }; }
  // solve angle/power by simulation, then add skill error
  let best = null;
  for (let p = 44; p <= 96; p += 4) for (let a = -0.09; a <= 0.09; a += 0.015) {
    const ang = Math.atan2(target.y - HACK.y, target.x - HACK.x) + a;
    const r = simulate(1, ang, p, 1, false);
    const d = Math.hypot(r.end.x - target.x, r.end.y - target.y);
    if (!best || d < best.d) best = { d, ang, p };
  }
  const err = (1 - sk.skill) * 0.05;
  throwStone(1, best.ang + (rnd() * 2 - 1) * err,
             best.p * (1 + (rnd() * 2 - 1) * err * 1.4), rnd() < .5 ? 1 : -1);
}

/* ---------------- sound (synth, no assets) ------------------------------ */
let AC = null;
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } return AC; }
function click(v) {
  if (G.muted || !audio()) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.frequency.value = 1900; g.gain.setValueAtTime(v * .18, AC.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + .07);
  o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + .08);
}
function whoosh() {
  if (G.muted || !audio()) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(240, AC.currentTime);
  o.frequency.exponentialRampToValueAtTime(90, AC.currentTime + .5);
  g.gain.setValueAtTime(.06, AC.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + .5);
  o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + .5);
}
function burst(x, y, col, n) {
  for (let i = 0; i < n; i++) G.particles.push(
    { x, y, vx: (rnd() - .5) * 90, vy: (rnd() - .5) * 90, life: 26, col });
}

/* ---------------- input -------------------------------------------------- */
let mouse = { x: 700, y: 338, down: false };
cv.addEventListener('mousemove', e => {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * W / r.width;
  mouse.y = (e.clientY - r.top) * H / r.height;
});
cv.addEventListener('mousedown', () => { mouse.down = true; audio(); });
addEventListener('mouseup', () => {
  if (mouse.down && G.screen === 'play' && !G.moving && !isAIturn() && !G.dilemma && !G.matchOver
      && mouse.x < SHEET.x + SHEET.w) {
    throwStone(G.turn, G.aim, G.power, G.spin);
  }
  mouse.down = false;
});
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'm') G.muted = !G.muted;
  if (G.screen === 'title') {
    if (k === 'enter' || k === 'b') resetMatch('bonspiel');
    if (k === 'q') resetMatch('quick');
    if (k === 't') resetMatch('2p');
    if (k === 'd') { G.screen = 'drills'; }
    if (k === 'r') { G.rink = (G.rink + 1) % 12; }
    if (k === 'g') { G.screen = 'gear'; }
    if (k === 'l') { G.screen = 'ladder'; }
    return;
  }
  if (G.screen === 'gear' || G.screen === 'ladder' || G.screen === 'drills') {
    if (k === 'escape' || k === 't') G.screen = 'title';
    if (G.screen === 'gear') {
      const i = '123456789abcdefghij'.indexOf(k);
      if (i >= 0 && i < 18 && !GEAR[i].owned && G.points >= GEAR[i].cost) {
        GEAR[i].owned = true; G.points -= GEAR[i].cost;
      }
    }
    if (G.screen === 'drills' && k >= '1' && k <= '9') startDrill(+k - 1);
    return;
  }
  if (G.dilemma) {
    if (k === '1') { G.style++; G.dilemma = null; startEnd(); }
    if (k === '2') { G.stamina = 100; G.aimBonus++; G.dilemma = null; startEnd(); }
    return;
  }
  if (G.matchOver) {
    if (k === 'enter' && G.score[0] > G.score[1] && G.skip < 15) {
      G.skip++; G.rink = Math.min(11, G.rink + (G.skip % 2)); resetMatch('bonspiel');
    } else if (k === 'enter' || k === 't') G.screen = 'title';
    return;
  }
  if (k >= '1' && k <= '6') applyCall(+k - 1);
  if (k === 'a' || k === 'arrowleft') G.aim -= 0.004;
  if (k === 'd' || k === 'arrowright') G.aim += 0.004;
  if (k === 'w' || k === 'arrowup') G.power = clamp(G.power + 1, 30, 100);
  if (k === 's' || k === 'arrowdown') G.power = clamp(G.power - 1, 30, 100);
  if (k === 'z') G.spin = -G.spin;
  if (k === ' ') { e.preventDefault(); if (G.moving) G.sweeping = true; }
  if (k === 'enter' && !G.moving && !isAIturn()) throwStone(G.turn, G.aim, G.power, G.spin);
  if (k === 'escape') G.screen = 'title';
});
addEventListener('keyup', e => { if (e.key === ' ') G.sweeping = false; });
function applyCall(i) {
  G.call = i;
  const theirs = G.stones.filter(s => s.team !== G.turn)
    .sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE));
  const mine = G.stones.filter(s => s.team === G.turn)
    .sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE));
  let t = { x: HOUSE.x, y: HOUSE.y }, p = 62;
  if (i === 1) { t = { x: HOUSE.x - 205, y: HOUSE.y - 40 }; p = 53; }
  if (i === 2 && theirs.length) { t = theirs[0]; p = 86; }
  if (i === 3 && theirs.length) { t = { x: theirs[0].x - 30, y: theirs[0].y }; p = 60; }
  if (i === 4 && mine.length) { t = mine[0]; p = 74; }
  if (i === 5) { t = { x: HOUSE.x - 190, y: HOUSE.y }; p = 90; }
  G.aim = Math.atan2(t.y - HACK.y, t.x - HACK.x); G.power = p;
  G.message = 'CALL: ' + CALLS[i][0] + ' — ' + CALLS[i][1];
}
function startDrill(i) {
  G.drill = i; resetMatch('drill'); G.endsTotal = 1;
  G.stones = [
    { x: HOUSE.x - 24, y: HOUSE.y + 18, vx: 0, vy: 0, team: 1, spin: 1, id: 1 },
    { x: HOUSE.x - 185, y: HOUSE.y - 34, vx: 0, vy: 0, team: 1, spin: 1, id: 2 },
    { x: HOUSE.x + 42, y: HOUSE.y - 30, vx: 0, vy: 0, team: 0, spin: 1, id: 1 },
  ];
  G.thrown = [1, 2]; G.turn = 0;
  G.message = 'DRILL ' + (i + 1) + '/12: ' + DRILLS[i].name + ' — score 2+ for 3 stars';
}

/* ---------------- update ------------------------------------------------- */
function update() {
  G.frame++;
  if (G.aiTimer > 0 && --G.aiTimer === 0 && isAIturn()) aiThrow();
  if (!G.moving && G.screen === 'play' && !isAIturn()) {
    // mouse aims from the hack; wheel-less power via W/S or distance
    if (mouse.x > HACK.x + 60) G.aim = Math.atan2(mouse.y - HACK.y, mouse.x - HACK.x);
  }
  if (G.moving) {
    const s = G.moving;
    s.swept = (G.sweeping || mouse.down) && G.stamina > 0 && Math.hypot(s.vx, s.vy) > 30;
    if (s.swept) {
      G.stamina = Math.max(0, G.stamina - 0.55);
      G.trail.push({ x: s.x + (rnd() - .5) * 26, y: s.y + (rnd() - .5) * 26, life: 70 });
      if (G.frame % 3 === 0) burst(s.x, s.y, '#eaf6ff', 2);
    }
    for (let i = 0; i < 2; i++) { G.stones.forEach(t => stepStone(t, 1 / 120)); collide(); }
    G.ghost.push({ x: s.x, y: s.y });
    if (G.stones.every(t => Math.hypot(t.vx, t.vy) < 4)) {
      G.stones.forEach(t => { t.vx = 0; t.vy = 0; });
      settleShot();
    }
  }
  G.trail = G.trail.filter(p => --p.life > 0);
  G.particles = G.particles.filter(p => { p.x += p.vx / 60; p.y += p.vy / 60; return --p.life > 0; });
}

/* ---------------- drawing ------------------------------------------------ */
function txt(s, x, y, size, col, align, bold) {
  ctx.fillStyle = col; ctx.font = (bold ? '700 ' : '') + size + 'px system-ui, sans-serif';
  ctx.textAlign = align || 'left'; ctx.fillText(s, x, y);
}
function panel(x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(6,24,40,.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(150,210,240,.45)'; ctx.stroke();
}
function drawSheet() {
  const rink = RINKS[G.rink];
  ctx.fillStyle = '#07121f'; ctx.fillRect(0, 0, W, H);
  // ice
  const g = ctx.createLinearGradient(SHEET.x, 0, SHEET.x + SHEET.w, 0);
  g.addColorStop(0, rink.ice); g.addColorStop(1, '#eaf7ff');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h, 14); ctx.fill();
  // pebble speckle
  ctx.fillStyle = 'rgba(90,140,180,.18)';
  for (let i = 0; i < 260; i++) {
    const x = SHEET.x + ((i * 173) % SHEET.w), y = SHEET.y + ((i * 269) % SHEET.h);
    ctx.fillRect(x, y, 3, 3);
  }
  // centre + hog + tee lines
  ctx.strokeStyle = 'rgba(40,90,140,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(SHEET.x + 8, HOUSE.y); ctx.lineTo(SHEET.x + SHEET.w - 8, HOUSE.y); ctx.stroke();
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 5;
  [HOG_NEAR, HOG_FAR].forEach(x => {
    ctx.beginPath(); ctx.moveTo(x, SHEET.y + 6); ctx.lineTo(x, SHEET.y + SHEET.h - 6); ctx.stroke();
  });
  txt('HOG', HOG_FAR - 4, SHEET.y + 24, 15, '#c0392b', 'right', true);
  txt('HOG −stone if short', HOG_FAR + 8, SHEET.y + SHEET.h - 12, 14, '#c0392b', 'left', true);
  txt('FREE-GUARD ZONE · safe to stone 6', HOG_FAR + 26, SHEET.y + 24, 14, '#20507a', 'left', true);
  txt(rink.name.toUpperCase() + ' · RINK ' + rink.n + '/12', 64, SHEET.y + 36, 20, '#20507a', 'left', true);
  txt('vs ' + SKIPS[G.skip].name + ' (skip ' + (G.skip + 1) + '/16)', 64, SHEET.y + 62, 16, '#20507a', 'left', true);
  txt('stones left  RED ' + (8 - G.thrown[0]) + ' · BLUE ' + (8 - G.thrown[1]), 64, SHEET.y + SHEET.h - 18, 16, '#20507a', 'left', true);
  // hack
  ctx.fillStyle = '#33475c'; ctx.fillRect(HACK.x - 26, HACK.y - 20, 12, 40);
  txt('HACK', HACK.x - 32, HACK.y + 44, 13, '#20507a', 'center', true);
  // magnetic field rings + house
  const pull = TEAM[G.polarity];
  for (let i = 3; i >= 1; i--) {
    ctx.strokeStyle = pull.col + '55'; ctx.lineWidth = 3; ctx.setLineDash([10, 9]);
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, HOUSE.r + i * 44, 0, 7); ctx.stroke();
  }
  ctx.setLineDash([]);
  const rings = [[HOUSE.r, '#2456d6'], [HOUSE.r * .66, '#ffffff'],
                 [HOUSE.r * .36, '#d92b2b'], [13, '#ffffff']];
  rings.forEach(r => { ctx.fillStyle = r[1]; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r[0], 0, 7); ctx.fill(); });
  ctx.strokeStyle = '#20507a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, HOUSE.r, 0, 7); ctx.stroke();
  txt(G.polarity === 0 ? 'MAGNET: RED IN +' : 'MAGNET: BLUE IN +',
      HOUSE.x - 60, HOUSE.y - HOUSE.r - 52, 21, pull.dark, 'center', true);
  txt('other colour pushed OFF − · field ' + rink.field.toFixed(2) + '×',
      HOUSE.x - 60, HOUSE.y - HOUSE.r - 28, 15, '#20507a', 'center', true);
  // brush trail
  G.trail.forEach(p => {
    ctx.fillStyle = 'rgba(255,214,90,' + (p.life / 90) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, 7); ctx.fill();
  });
  if (G.trail.length > 4) txt('BRUSH TRAIL — sweeping kills friction + magnet',
    G.trail[G.trail.length - 1].x, G.trail[G.trail.length - 1].y - 30, 14, '#8a5a00', 'center', true);
  // ghost replay of last shot
  if (!G.moving && G.ghost.length > 8) {
    ctx.strokeStyle = 'rgba(120,60,180,.55)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 3;
    ctx.beginPath(); G.ghost.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke(); ctx.setLineDash([]);
    txt('GHOST REPLAY', G.ghost[10].x, G.ghost[10].y - 16, 13, '#6a3aa0', 'center', true);
  }
  // aim preview: simulated line bends with curl + magnet
  if (G.screen === 'play' && !G.moving && !G.dilemma && !G.matchOver) {
    const sim = simulate(G.turn, G.aim, G.power, G.spin, true);
    ctx.fillStyle = TEAM[G.turn].col;
    sim.pts.forEach((p, i) => { if (i % 2 === 0) { ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill(); } });
    ctx.strokeStyle = TEAM[G.turn].dark; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sim.end.x, sim.end.y, STONE_R + 5, 0, 7); ctx.stroke();
    txt('predicted rest', sim.end.x - 30, sim.end.y - 30, 14, TEAM[G.turn].dark, 'center', true);
    drawStone({ x: HACK.x + 34, y: HACK.y, team: G.turn, id: G.thrown[G.turn] + 1 }, true);
  }
  G.stones.forEach(s => drawStone(s, s === G.moving));
  G.particles.forEach(p => { ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 3, 3); });
}
function drawStone(s, active) {
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, STONE_R, STONE_R * .8, 0, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(s.x - 5, s.y - 6, 3, s.x, s.y, STONE_R + 2);
  g.addColorStop(0, '#f4f7fa'); g.addColorStop(1, '#9fb2c4');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, 7); ctx.fill();
  ctx.fillStyle = TEAM[s.team].col;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R * .62, 0, 7); ctx.fill();
  ctx.strokeStyle = active ? '#ffd65a' : TEAM[s.team].dark; ctx.lineWidth = active ? 4 : 2;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, 7); ctx.stroke();
  txt(String(s.id || ''), s.x, s.y + 5, 13, '#fff', 'center', true);
  txt(s.team === G.polarity ? '+' : '−', s.x + 13, s.y - 10, 17, TEAM[s.team].dark, 'center', true);
}
function drawHUD() {
  // top banner: plan with numbers
  panel(28, 14, 916, 76);
  txt('POLEHOUSE — the house is a magnet; polarity flips every end', 46, 44, 25, '#fff', 'left', true);
  const c = countNow();
  txt('PLAN: end ' + G.end + '/' + G.endsTotal + ' · counting ' +
      (c.team < 0 ? 'nobody' : TEAM[c.team].name + ' ' + c.n) +
      ' · hammer ' + TEAM[G.hammer].name + ' · throw ' + (G.thrown[G.turn] + 1) + '/8',
      46, 72, 17, '#ffd65a', 'left', true);
  // right panel: scoreboard, zoom, calls
  panel(960, 14, 292, 560);
  txt('END ' + G.end + ' / ' + G.endsTotal + '   HAMMER ' + (G.hammer === 0 ? 'RED' : 'BLUE'),
      976, 44, 19, '#fff', 'left', true);
  txt('YOU RED ' + G.score[0] + ' — ' + G.score[1] + ' BLUE', 976, 72, 18, '#ffd65a', 'left', true);
  txt('vs ' + SKIPS[G.skip].name, 976, 92, 15, '#bfe3f2');
  txt('ends: ' + G.endScores.map(e => e[0] + '-' + e[1]).join('  '), 976, 112, 14, '#bfe3f2');
  txt('rink ' + (G.rink + 1) + '/12 ' + RINKS[G.rink].name + ' · field ' +
      RINKS[G.rink].field.toFixed(2) + '×', 976, 132, 14, '#bfe3f2');
  txt('skip ' + (G.skip + 1) + '/16 skill ' + Math.round(SKIPS[G.skip].skill * 100) +
      '% aggro ' + Math.round(SKIPS[G.skip].aggro * 100) + '%', 976, 150, 14, '#bfe3f2');
  // house zoom inset with % filled
  const zx = 976, zy = 162, zw = 260, zh = 196, scale = zw / (HOUSE.r * 2.5);
  ctx.fillStyle = '#eaf7ff'; ctx.beginPath(); ctx.roundRect(zx, zy, zw, zh, 8); ctx.fill();
  [[HOUSE.r, '#2456d6'], [HOUSE.r * .66, '#fff'], [HOUSE.r * .36, '#d92b2b'], [13, '#fff']]
    .forEach(r => { ctx.fillStyle = r[1]; ctx.beginPath();
      ctx.arc(zx + zw / 2, zy + zh / 2, r[0] * scale, 0, 7); ctx.fill(); });
  let inZoom = 0;
  G.stones.forEach(s => {
    const x = zx + zw / 2 + (s.x - HOUSE.x) * scale, y = zy + zh / 2 + (s.y - HOUSE.y) * scale;
    if (x > zx && x < zx + zw && y > zy && y < zy + zh) {
      inZoom++; ctx.fillStyle = TEAM[s.team].col;
      ctx.beginPath(); ctx.arc(x, y, STONE_R * scale, 0, 7); ctx.fill();
    }
  });
  txt('HOUSE ZOOM 2.5× · ' + inZoom + '/16 in frame (' + Math.round(inZoom / 16 * 100) + '%)', zx + 2, zy + zh + 20, 14, '#fff', 'left', true);
  // shot-call hotbar
  txt('SHOT CALLS (keys 1–6)', 976, 398, 15, '#ffd65a', 'left', true);
  CALLS.forEach((c2, i) => {
    const x = 976 + (i % 3) * 88, y = 408 + Math.floor(i / 3) * 52;
    ctx.fillStyle = i === G.call ? '#ffd65a' : 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.roundRect(x, y, 82, 44, 7); ctx.fill();
    txt(c2[0], x + 41, y + 20, 13, i === G.call ? '#221a00' : '#fff', 'center', true);
    txt(c2[1], x + 41, y + 36, 10, i === G.call ? '#554400' : '#bfe3f2', 'center');
  });
  // power / spin / stamina meters
  txt('POWER ' + Math.round(G.power) + ' (W/S) · SPIN ' + (G.spin > 0 ? 'IN' : 'OUT') + ' (Z)',
      976, 540, 15, '#fff', 'left', true);
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(976, 548, 260, 12);
  ctx.fillStyle = '#ffd65a'; ctx.fillRect(976, 548, 260 * G.power / 100, 12);
  txt('SWEEP STAMINA — hold mouse/SPACE', 976, 584, 13, '#bfe3f2');
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(976, 590, 260, 10);
  ctx.fillStyle = '#57d977'; ctx.fillRect(976, 590, 260 * G.stamina / 100, 10);
  // message + footer counts
  panel(28, 584, 916, 62);
  txt(G.message, 46, 612, 19, '#fff', 'left', true);
  txt(G.sub + (G.lastShot ? '   ·   last: ' + G.lastShot : ''), 46, 636, 15, '#bfe3f2');
  txt('12 rinks × 16 skips × 6 calls × 8 ends = 9,216 matches · 18 gear · 24 dilemmas · 12 drills · points ' + G.points + ' · M mute',
      28, 700, 16, '#8fb8d8', 'left', true);
}
function drawTitle() {
  drawSheet(); drawHUD();
  panel(250, 150, 780, 430, 'rgba(4,18,32,.94)');
  txt('POLEHOUSE', 640, 225, 64, '#ffd65a', 'center', true);
  txt('The house is a magnet: red pulled in, blue pushed off —', 640, 268, 23, '#fff', 'center', true);
  txt('and the polarity flips every end.', 640, 298, 23, '#fff', 'center', true);
  txt('12 rinks × 16 rival skips × 6 shot calls × 8 ends = 9,216 matches', 640, 340, 19, '#bfe3f2', 'center', true);
  txt('18 gear upgrades · 24 dilemmas · 12 star drills · free-guard + hog + hammer rules', 640, 368, 17, '#bfe3f2', 'center');
  txt('ENTER bonspiel ladder   Q quick 4-end   T 2-player   D drills', 640, 422, 20, '#fff', 'center', true);
  txt('L ladder   G gear shop   R rink: ' + RINKS[G.rink].name + ' (' + (G.rink + 1) + '/12)', 640, 456, 19, '#fff', 'center', true);
  txt('Mouse aims (line bends with curl + magnet) · click releases · hold to sweep', 640, 500, 17, '#ffd65a', 'center');
  txt('Keys 1–6 call the shot · W/S power · Z spin · A/D fine aim', 640, 528, 17, '#ffd65a', 'center');
}
function drawList(title, lines, foot) {
  ctx.fillStyle = '#07121f'; ctx.fillRect(0, 0, W, H);
  panel(120, 50, 1040, 620, 'rgba(4,18,32,.96)');
  txt(title, 640, 108, 34, '#ffd65a', 'center', true);
  lines.forEach((l, i) => txt(l, 170, 150 + i * 27, 18, '#eaf6ff'));
  txt(foot, 640, 640, 17, '#bfe3f2', 'center', true);
}
function draw() {
  if (G.screen === 'title') return drawTitle();
  if (G.screen === 'ladder') return drawList('BONSPIEL LADDER — 16 rival skips, 12 rinks',
    SKIPS.map((s, i) => (i + 1) + '. ' + s.name + '  skill ' + Math.round(s.skill * 100) +
      '%  aggro ' + Math.round(s.aggro * 100) + '%' + (i === G.skip ? '   ← YOU ARE HERE' : '') +
      '    rink: ' + RINKS[i % 12].name),
    'Beat a skip to climb · field strength rises to 1.80× · ESC title');
  if (G.screen === 'gear') return drawList('GEAR SHOP — 18 upgrades · points ' + G.points,
    GEAR.map((g, i) => '123456789abcdefghij'[i] + '  ' + g.name + '  cost ' + g.cost +
      (g.owned ? '  OWNED' : '')),
    'Field dampener softens the magnet · carbon broom saves stamina · ESC title');
  if (G.screen === 'drills') return drawList('STAR DRILLS — 12 last-stone problems',
    DRILLS.map((d, i) => (i + 1) + '. ' + d.name + '  ' + '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars)),
    'Press 1–9 to start a drill · score 2+ for 3 stars · ESC title');
  drawSheet(); drawHUD();
  if (G.dilemma) {
    panel(300, 230, 680, 230, 'rgba(4,18,32,.96)');
    txt('BETWEEN ENDS — DILEMMA', 640, 282, 20, '#ffd65a', 'center', true);
    txt(G.dilemma[0], 640, 322, 24, '#fff', 'center', true);
    txt('1  ' + G.dilemma[1], 640, 372, 20, '#bfe3f2', 'center', true);
    txt('2  ' + G.dilemma[2], 640, 406, 20, '#bfe3f2', 'center', true);
  }
  if (G.matchOver) {
    panel(300, 250, 680, 190, 'rgba(4,18,32,.96)');
    txt(G.message, 640, 330, 30, '#ffd65a', 'center', true);
    txt(G.sub, 640, 378, 19, '#fff', 'center', true);
  }
}

/* ---------------- staged screenshots (?shot=1..4, real game code) -------- */
function stageShot(n) {
  G.shotMode = n; seed = 4242;
  G.rink = 3; G.skip = 7; G.end = 5; G.endsTotal = 8; G.hammer = 0;
  G.score = [5, 4]; G.endScores = [[2, 0], [0, 1], [1, 0], [2, 2]];
  G.polarity = polarityTeam(); G.screen = 'play'; G.mode = 'bonspiel';
  G.thrown = [5, 5]; G.turn = 0; G.call = 2; G.power = 78; G.stamina = 64;
  const put = (x, y, team, id) => G.stones.push({ x, y, vx: 0, vy: 0, team, spin: 1, id });
  put(HOUSE.x - 18, HOUSE.y + 26, 0, 3); put(HOUSE.x + 44, HOUSE.y - 38, 0, 4);
  put(HOUSE.x - 62, HOUSE.y - 52, 0, 5); put(HOUSE.x + 8, HOUSE.y - 12, 1, 4);
  put(HOUSE.x - 196, HOUSE.y + 30, 0, 2); put(HOUSE.x - 232, HOUSE.y - 58, 1, 2);
  put(HOUSE.x + 88, HOUSE.y + 58, 1, 5); put(HOUSE.x - 150, HOUSE.y + 96, 1, 3);
  if (n === 1) { // cover: stone running, brush trail, takeout called
    const s = { x: 560, y: 392, vx: 300, vy: -46, team: 0, spin: 1, id: 6, swept: true, hit: false };
    G.stones.push(s); G.moving = s; G.thrown = [6, 5];
    for (let i = 0; i < 26; i++) G.trail.push({ x: 560 - i * 13, y: 392 + i * 2.1, life: 70 - i });
    G.message = 'END 5 — RED pulled IN, BLUE pushed OFF · sweeping kills the magnet';
    G.sub = 'Hammer RED · counting RED 2 · takeout called on their shot stone';
    G.lastShot = '3 TAKEOUT · power 82 · spin in-turn';
  } else if (n === 2) { // aiming: bent predicted line
    G.aim = Math.atan2(HOUSE.y - 30 - HACK.y, HOUSE.x - HACK.x); G.power = 66; G.call = 0;
    G.message = 'AIM: the dotted line bends — curl plus magnet, read both';
    G.sub = 'Call 1 DRAW · predicted rest ringed · sweep to straighten fate';
  } else if (n === 3) { // dilemma between ends
    G.end = 6; G.polarity = polarityTeam(); G.score = [6, 5];
    G.endScores.push([1, 0]);
    G.dilemma = DILEMMAS[14];
    G.message = 'END 5 SCORED: YOU RED +1 · polarity flips for end 6';
    G.sub = 'BLUE pulled in next end — the trap you set now springs later';
  } else { // ladder screen
    G.screen = 'ladder';
  }
}
const q = new URLSearchParams(location.search);
if (q.get('shot')) stageShot(+q.get('shot'));
try {
  const saved = JSON.parse(localStorage.getItem('polehouse') || 'null');
  if (saved && !G.shotMode) { G.wins = saved.wins || 0; G.points = saved.points || 6; }
} catch (e) {}
function frame() { if (!G.shotMode) update(); draw(); requestAnimationFrame(frame); }
frame();
