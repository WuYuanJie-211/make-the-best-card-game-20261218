// Moonlit Trick Duel — a trick-taking card duel against Luna the Rival.
// 32-card deck (Moon, Star, Leaf, Wave x ranks 7..Ace), 5-card hands, follow suit,
// rotating trump, the Ace of Moon ("The Moon") beats trump. Win at 30 points or 0 life.
import { stageShot } from './shots.js';

export const SUITS = [
  { id: 'moon', name: 'Moon', color: '#7a5c00' },
  { id: 'star', name: 'Star', color: '#b8860b' },
  { id: 'leaf', name: 'Leaf', color: '#1e7d46' },
  { id: 'wave', name: 'Wave', color: '#1668b4' },
];
export const RANKS = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const RANK_VALUE = { '7': 7, '8': 8, '9': 9, '10': 10, J: 11, Q: 12, K: 13, A: 14 };
export const RANK_POINTS = { '7': 0, '8': 0, '9': 0, '10': 2, J: 1, Q: 2, K: 3, A: 4 };
export const TARGET_SCORE = 30;
export const START_LIFE = 20;
export const HAND_SIZE = 5;

const SUIT_SVG = {
  moon: '<svg viewBox="0 0 100 100"><path d="M68 8 A42 42 0 1 0 68 92 A33 33 0 1 1 68 8Z" fill="currentColor"/></svg>',
  star: '<svg viewBox="0 0 100 100"><path d="M50 4 L62 38 L98 38 L69 59 L80 94 L50 72 L20 94 L31 59 L2 38 L38 38Z" fill="currentColor"/></svg>',
  leaf: '<svg viewBox="0 0 100 100"><path d="M50 4 C84 22 92 54 74 78 C58 98 34 98 24 84 C14 70 20 34 50 4Z" fill="currentColor"/><path d="M50 90 C46 60 46 36 52 14" stroke="#fffdf4" stroke-width="5" fill="none"/></svg>',
  wave: '<svg viewBox="0 0 100 100"><path d="M4 38 C20 20 34 20 50 38 C66 56 80 56 96 38 L96 56 C80 74 66 74 50 56 C34 38 20 38 4 56Z" fill="currentColor"/><path d="M4 66 C20 48 34 48 50 66 C66 84 80 84 96 66 L96 84 C80 100 66 100 50 84 C34 66 20 66 4 84Z" fill="currentColor" opacity=".65"/></svg>',
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit: suit.id, rank, value: RANK_VALUE[rank], points: RANK_POINTS[rank], isMoon: suit.id === 'moon' && rank === 'A' });
    }
  }
  return deck;
}

export function cardName(card) {
  const suit = SUITS.find((s) => s.id === card.suit);
  return card.isMoon ? 'The Moon (Ace of Moon)' : `${card.rank} of ${suit.name}`;
}

// Strength of a card in a trick led by `ledSuit` under `trump`.
export function trickStrength(card, ledSuit, trump) {
  if (card.isMoon) return 100;
  if (card.suit === trump) return 50 + card.value;
  if (card.suit === ledSuit) return card.value;
  return 0;
}

export function trickWinner(leadCard, followCard, trump) {
  const led = leadCard.suit;
  return trickStrength(followCard, led, trump) > trickStrength(leadCard, led, trump) ? 'follow' : 'lead';
}

// Damage the trick loser takes: the winning margin, softened to 1..4.
export function trickDamage(leadCard, followCard, trump) {
  const led = leadCard.suit;
  const margin = Math.abs(trickStrength(leadCard, led, trump) - trickStrength(followCard, led, trump));
  return Math.max(1, Math.min(4, 1 + Math.floor(margin / 5)));
}

export function legalCards(hand, ledCard) {
  if (!ledCard) return hand.slice();
  const follow = hand.filter((c) => c.suit === ledCard.suit);
  return follow.length > 0 ? follow : hand.slice();
}

// Luna's brain: win cheaply when the trick is worth it, duck with junk otherwise,
// keep The Moon for rich tricks, lead from her longest suit.
export function aiChoose(hand, ledCard, trump) {
  const legal = legalCards(hand, ledCard);
  const byValue = legal.slice().sort((a, b) => a.value - b.value);
  if (!ledCard) {
    const counts = {};
    for (const c of hand) counts[c.suit] = (counts[c.suit] || 0) + 1;
    const longest = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const pool = byValue.filter((c) => c.suit === longest && !c.isMoon);
    if (pool.length > 0) return pool[Math.min(1, pool.length - 1)];
    return byValue.find((c) => !c.isMoon) || byValue[0];
  }
  const led = ledCard.suit;
  const ledStrength = trickStrength(ledCard, led, trump);
  const winners = byValue.filter((c) => trickStrength(c, led, trump) > ledStrength);
  const trickPoints = ledCard.points + 1;
  if (winners.length > 0) {
    const cheapest = winners[0];
    if (cheapest.isMoon && trickPoints < 3) {
      // Save The Moon unless this trick is rich.
    } else if (trickPoints >= 2 || cheapest.points === 0 || ledCard.value >= 12) {
      return cheapest;
    }
  }
  // Duck: shed the lowest-value, lowest-point card (never The Moon if avoidable).
  const ducks = byValue.filter((c) => !c.isMoon);
  const pool = ducks.length > 0 ? ducks : byValue;
  return pool.slice().sort((a, b) => (a.points - b.points) || (a.value - b.value))[0];
}

// ---------------- game state ----------------
const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed') || '7');
export const G = {
  rng: mulberry32(seedParam),
  phase: 'title', // title | play | trickpause | roundpause | over
  round: 1,
  trump: 'star',
  you: { hand: [], score: 0, life: START_LIFE },
  opp: { hand: [], score: 0, life: START_LIFE },
  leader: 'you',
  turn: 'you',
  trick: { lead: null, follow: null, leadBy: null },
  tricksPlayed: 0,
  selected: 0,
  lastTrickText: '',
  timers: [],
  staged: false,
};

const $ = (id) => document.getElementById(id);
const els = {};
['youScore', 'oppScore', 'youLife', 'oppLife', 'youLifeFill', 'oppLifeFill', 'trumpName', 'roundInfo',
 'oppHand', 'playerHand', 'slotOpp', 'slotYou', 'trickMsg', 'banner', 'bannerTitle', 'bannerSub',
 'titleScreen', 'endScreen', 'endTitle', 'endSub', 'finalScore', 'status', 'howto'].forEach((id) => { els[id] = $(id); });

// ---------------- sound (WebAudio blips, no files) ----------------
let audioCtx = null;
let soundOn = true;
function blip(freq, dur = 0.09, type = 'sine', gain = 0.12, delay = 0) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch (e) { /* sound is optional */ }
}
const sfx = {
  play: () => blip(520, 0.07, 'triangle'),
  winTrick: () => { blip(660, 0.09, 'triangle'); blip(880, 0.12, 'triangle', 0.12, 0.08); },
  loseTrick: () => blip(220, 0.14, 'sawtooth', 0.06),
  win: () => [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.16, 'triangle', 0.13, i * 0.11)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => blip(f, 0.18, 'triangle', 0.11, i * 0.12)),
  illegal: () => blip(160, 0.08, 'square', 0.05),
};

// ---------------- rendering ----------------
function suitOf(id) { return SUITS.find((s) => s.id === id); }

function cardHTML(card, cls) {
  const suit = suitOf(card.suit);
  const moonCls = card.isMoon ? ' mooncard' : '';
  const label = card.isMoon ? 'THE MOON' : suit.name.toUpperCase();
  return `<div class="card ${cls}${moonCls} suit-${card.suit}" data-suit="${card.suit}" data-rank="${card.rank}">
    <div class="corner tl">${card.rank}</div>
    <div class="big"><div class="rankbig">${card.rank}</div>${SUIT_SVG[card.suit]}<div class="suitname">${label}</div></div>
    <div class="corner br">${card.rank}</div>
    <div class="pts">${card.points > 0 ? card.points + ' pts' : 'no pts'}${card.suit === G.trump ? ' · TRUMP' : ''}</div>
  </div>`;
}

function renderHUD() {
  els.youScore.textContent = String(G.you.score);
  els.oppScore.textContent = String(G.opp.score);
  els.youLife.textContent = String(Math.max(0, G.you.life));
  els.oppLife.textContent = String(Math.max(0, G.opp.life));
  els.youLifeFill.style.width = `${Math.max(0, G.you.life) / START_LIFE * 100}%`;
  els.oppLifeFill.style.width = `${Math.max(0, G.opp.life) / START_LIFE * 100}%`;
  const trump = suitOf(G.trump);
  const bright = { moon: '#ffd97a', star: '#ffe9a8', leaf: '#7be0a3', wave: '#7ac2ff' }[trump.id];
  els.trumpName.innerHTML = `<span style="color:${bright}">● ${trump.name}</span>`;
  els.trumpName.style.color = '#fdf6e0';
  els.roundInfo.textContent = `Round ${G.round} · Trick ${Math.min(G.tricksPlayed + 1, HAND_SIZE)}/${HAND_SIZE} · first to ${TARGET_SCORE} pts`;
}

function renderHands() {
  els.oppHand.innerHTML = G.opp.hand.map(() => '<div class="card back ocard"><div class="moonmark">☾</div></div>').join('');
  const ledCard = G.trick.leadBy === 'opp' ? G.trick.lead : null;
  const legal = G.phase === 'play' && G.turn === 'you' ? legalCards(G.you.hand, ledCard) : [];
  const legalKeys = new Set(legal.map((c) => `${c.suit}-${c.rank}`));
  els.playerHand.innerHTML = G.you.hand.map((card, i) => {
    const key = `${card.suit}-${card.rank}`;
    const isLegal = legalKeys.has(key);
    const cls = G.phase === 'play' && G.turn === 'you' ? (isLegal ? 'legal' : 'illegal') : 'waiting';
    const sel = G.phase === 'play' && G.turn === 'you' && legal[G.selected] === card ? ' selected' : '';
    return cardHTML(card, `pcard ${cls}${sel}`).replace('class="card', `data-index="${i}" class="card`);
  }).join('');
  els.playerHand.querySelectorAll('.pcard').forEach((el) => {
    el.addEventListener('click', () => {
      const idx = Number(el.getAttribute('data-index'));
      playPlayerCard(idx);
    });
  });
}

function renderTrick(highlightWinner = null, sweep = null) {
  const youCard = G.trick.leadBy === 'you' ? G.trick.lead : G.trick.follow;
  const oppCard = G.trick.leadBy === 'opp' ? G.trick.lead : G.trick.follow;
  const slot = (card, who) => {
    if (!card) return who === 'you' ? 'You play here' : 'Luna plays here';
    let cls = 'tcard';
    if (highlightWinner === who) cls += ' winner';
    if (sweep) cls += who === 'you' ? (sweep === 'you' ? ' sweepDown' : ' sweepUp') : (sweep === 'opp' ? ' sweepUp' : ' sweepDown');
    return cardHTML(card, cls);
  };
  els.slotYou.innerHTML = slot(youCard, 'you');
  els.slotYou.style.borderStyle = youCard ? 'none' : 'dashed';
  els.slotOpp.innerHTML = slot(oppCard, 'opp');
  els.slotOpp.style.borderStyle = oppCard ? 'none' : 'dashed';
  els.trickMsg.textContent = G.lastTrickText;
}

export function renderAll(highlightWinner = null, sweep = null) {
  renderHUD();
  renderHands();
  renderTrick(highlightWinner, sweep);
}

function say(text) { els.status.textContent = text; }

// ---------------- flow ----------------
function clearTimers() { G.timers.forEach((t) => clearTimeout(t)); G.timers = []; }
function later(fn, ms) { const t = setTimeout(fn, ms); G.timers.push(t); return t; }

export function startMatch() {
  clearTimers();
  G.you = { hand: [], score: 0, life: START_LIFE };
  G.opp = { hand: [], score: 0, life: START_LIFE };
  G.round = 1;
  G.leader = 'you';
  els.titleScreen.classList.remove('show');
  els.endScreen.classList.remove('show');
  startRound();
}

export function startRound() {
  G.trump = SUITS[(G.round) % SUITS.length].id; // round1 Star, round2 Leaf, round3 Wave, round4 Moon...
  const deck = buildDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(G.rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  G.you.hand = deck.slice(0, HAND_SIZE).sort((a, b) => (a.suit < b.suit ? -1 : a.value - b.value));
  G.opp.hand = deck.slice(HAND_SIZE, HAND_SIZE * 2);
  G.tricksPlayed = 0;
  G.trick = { lead: null, follow: null, leadBy: null };
  G.turn = G.leader;
  G.phase = 'play';
  G.selected = 0;
  G.lastTrickText = G.turn === 'you' ? `Round ${G.round} — ${suitOf(G.trump).name} is trump. You lead!` : `Round ${G.round} — ${suitOf(G.trump).name} is trump. Luna leads…`;
  renderAll();
  say(G.lastTrickText);
  if (G.turn === 'opp') later(aiPlay, G.staged ? 0 : 750);
}

function removeFromHand(who, card) {
  const hand = who === 'you' ? G.you.hand : G.opp.hand;
  const i = hand.indexOf(card);
  if (i >= 0) hand.splice(i, 1);
}

export function playCard(who, card) {
  removeFromHand(who, card);
  if (!G.trick.lead) {
    G.trick.lead = card;
    G.trick.leadBy = who;
    G.turn = who === 'you' ? 'opp' : 'you';
    G.selected = 0;
    G.lastTrickText = who === 'you' ? `You lead the ${cardName(card)}. Luna answers…` : `Luna leads the ${cardName(card)}. Follow ${suitOf(card.suit).name} if you can!`;
    renderAll();
    say(G.lastTrickText);
    if (G.turn === 'opp') later(aiPlay, G.staged ? 0 : 700);
  } else {
    G.trick.follow = card;
    G.phase = 'trickpause';
    renderAll();
    later(resolveTrick, G.staged ? 0 : 650);
  }
}

function playPlayerCard(index) {
  if (G.phase !== 'play' || G.turn !== 'you') return;
  const card = G.you.hand[index];
  if (!card) return;
  const ledCard = G.trick.leadBy === 'opp' ? G.trick.lead : null;
  if (!legalCards(G.you.hand, ledCard).includes(card)) {
    sfx.illegal();
    G.lastTrickText = `You must follow ${suitOf(ledCard.suit).name}!`;
    renderAll();
    return;
  }
  sfx.play();
  playCard('you', card);
}

function aiPlay() {
  if (G.phase !== 'play' || G.turn !== 'opp') return;
  const ledCard = G.trick.leadBy === 'you' ? G.trick.lead : null;
  const card = aiChoose(G.opp.hand, ledCard, G.trump);
  sfx.play();
  playCard('opp', card);
}

export function resolveTrick() {
  const { lead, follow, leadBy } = G.trick;
  const winnerSide = trickWinner(lead, follow, G.trump);
  const winner = winnerSide === 'lead' ? leadBy : (leadBy === 'you' ? 'opp' : 'you');
  const loser = winner === 'you' ? 'opp' : 'you';
  const points = lead.points + follow.points + 1;
  const damage = trickDamage(lead, follow, G.trump);
  G[winner].score += points;
  G[loser].life -= damage;
  G.tricksPlayed += 1;
  const winCard = winnerSide === 'lead' ? lead : follow;
  G.lastTrickText = winner === 'you'
    ? `Your ${cardName(winCard)} takes the trick! +${points} pts, Luna −${damage} life.`
    : `Luna's ${cardName(winCard)} takes the trick. +${points} pts to Luna, you −${damage} life.`;
  if (winner === 'you') sfx.winTrick(); else sfx.loseTrick();
  renderAll(winner, null);
  say(G.lastTrickText);
  later(() => {
    renderAll(winner, winner);
    later(() => {
      G.trick = { lead: null, follow: null, leadBy: null };
      G.leader = winner;
      G.turn = winner;
      if (checkMatchEnd()) return;
      if (G.tricksPlayed >= HAND_SIZE) { endRound(); return; }
      G.phase = 'play';
      G.selected = 0;
      G.lastTrickText = winner === 'you' ? 'You lead the next trick.' : 'Luna leads the next trick…';
      renderAll();
      if (G.turn === 'opp') later(aiPlay, G.staged ? 0 : 700);
    }, G.staged ? 0 : 480);
  }, G.staged ? 0 : 900);
}

function checkMatchEnd() {
  let result = null;
  if (G.opp.life <= 0) result = 'win';
  else if (G.you.life <= 0) result = 'loss';
  else if (G.you.score >= TARGET_SCORE && G.you.score >= G.opp.score) result = 'win';
  else if (G.opp.score >= TARGET_SCORE) result = 'loss';
  if (!result) return false;
  endMatch(result);
  return true;
}

function endRound() {
  if (checkMatchEnd()) return;
  G.phase = 'roundpause';
  const lead = G.you.score === G.opp.score ? 'Scores are tied!' : (G.you.score > G.opp.score ? 'You lead the duel.' : 'Luna leads the duel.');
  els.bannerTitle.textContent = `Round ${G.round} complete`;
  els.bannerSub.textContent = `You ${G.you.score} pts · Luna ${G.opp.score} pts — ${lead} Next trump: ${suitOf(SUITS[(G.round + 1) % SUITS.length].id).name}.`;
  els.banner.classList.add('show');
  renderAll();
  later(() => {
    els.banner.classList.remove('show');
    G.round += 1;
    G.leader = G.round % 2 === 1 ? 'you' : 'opp';
    startRound();
  }, G.staged ? 0 : 2100);
}

export function endMatch(result) {
  G.phase = 'over';
  clearTimers();
  const win = result === 'win';
  els.endTitle.textContent = win ? '★ YOU WIN! ☾' : 'LUNA WINS';
  els.endSub.textContent = win
    ? (G.opp.life <= 0 ? 'Luna\'s life is spent — the moon is yours tonight.' : `You reached ${TARGET_SCORE} points first. The moon is yours tonight.`)
    : (G.you.life <= 0 ? 'Your life is spent. Luna keeps the moon… this time.' : 'Luna reached the target first. The moon slips away… this time.');
  els.finalScore.innerHTML = `Final score — You <b>${G.you.score}</b> pts (life ${Math.max(0, G.you.life)}) · Luna <b>${G.opp.score}</b> pts (life ${Math.max(0, G.opp.life)}) · ${G.round} round${G.round > 1 ? 's' : ''}`;
  els.endScreen.classList.add('show');
  if (win) sfx.win(); else sfx.lose();
  renderAll();
  say(els.endTitle.textContent);
}

// ---------------- input ----------------
function legalNow() {
  const ledCard = G.trick.leadBy === 'opp' ? G.trick.lead : null;
  return legalCards(G.you.hand, ledCard);
}
document.addEventListener('keydown', (e) => {
  if (G.phase === 'title' && (e.key === 'Enter' || e.key === ' ')) { startMatch(); return; }
  if (G.phase === 'over' && (e.key === 'Enter' || e.key === ' ')) { startMatch(); return; }
  if (G.phase !== 'play' || G.turn !== 'you') return;
  const legal = legalNow();
  if (e.key === 'ArrowLeft') { G.selected = (G.selected + legal.length - 1) % legal.length; renderAll(); }
  else if (e.key === 'ArrowRight') { G.selected = (G.selected + 1) % legal.length; renderAll(); }
  else if (e.key === 'Enter' || e.key === ' ') { const card = legal[G.selected]; if (card) playPlayerCard(G.you.hand.indexOf(card)); }
  else if (/^[1-5]$/.test(e.key)) { playPlayerCard(Number(e.key) - 1); }
});
$('playBtn').addEventListener('click', () => { blip(660); startMatch(); });
$('rematchBtn').addEventListener('click', () => startMatch());
$('menuBtn').addEventListener('click', () => {
  clearTimers();
  G.phase = 'title';
  els.endScreen.classList.remove('show');
  els.titleScreen.classList.add('show');
});
$('howBtn').addEventListener('click', () => els.howto.classList.toggle('show'));
$('muteBtn').addEventListener('click', (e) => {
  soundOn = !soundOn;
  e.currentTarget.textContent = soundOn ? 'Sound: on' : 'Sound: off';
});

// decorative stars + fit-to-window scaling
(function initStage() {
  const starBox = $('stars');
  const srng = mulberry32(42);
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    s.style.left = `${srng() * 100}%`;
    s.style.top = `${srng() * 45}%`;
    s.style.opacity = String(0.35 + srng() * 0.65);
    starBox.appendChild(s);
  }
  const fit = () => {
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    $('stage').style.transform = `scale(${scale})`;
  };
  window.addEventListener('resize', fit);
  fit();
})();

// screenshot staging (?shot=title|play|win|loss) drives the real rules; see shots.js.
const shot = params.get('shot');
if (shot) {
  stageShot(shot, { G, startMatch, startRound, playCard, resolveTrick, endMatch, renderAll, legalCards, aiChoose, buildDeck, mulberry32 });
}
window.__duel = { G, startMatch, playCard, legalCards, aiChoose, resolveTrick, endMatch, buildDeck, trickWinner, trickDamage, mulberry32, SUITS };
renderAll();
