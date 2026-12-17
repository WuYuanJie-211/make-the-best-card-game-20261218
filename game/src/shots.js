// Screenshot staging behind ?shot=title|play|win|loss&seed=N.
// Every scene is produced by the real game code: cards are dealt and played through
// playCard/resolveTrick/endMatch exactly as in a live match, only the hands and the
// running totals are set up first so the frame lands where a screenshot needs it.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pick(deck, suit, rank) {
  return deck.find((c) => c.suit === suit && c.rank === rank);
}

async function settle(api, ms = 60) {
  // Let the zero-delay staged timers run until the game is waiting for the player or over.
  for (let i = 0; i < 40; i++) {
    await sleep(ms);
    const { G } = api;
    if (G.phase === 'over' || (G.phase === 'play' && G.turn === 'you' && !G.trick.follow)) return;
  }
}

async function playOneTrick(api) {
  const { G, playCard, legalCards } = api;
  if (G.phase !== 'play') return;
  if (G.turn === 'you') {
    const led = G.trick.leadBy === 'opp' ? G.trick.lead : null;
    const legal = legalCards(G.you.hand, led).slice().sort((a, b) => a.value - b.value);
    // Play a sensible card: cheapest winner if following, else a middle lead.
    let card = legal[Math.min(1, legal.length - 1)];
    if (led) {
      const winners = legal.filter((c) => (c.isMoon || (c.suit === G.trump && led.suit !== G.trump) || (c.suit === led.suit && c.value > led.value)));
      if (winners.length > 0) card = winners[0];
    }
    playCard('you', card);
  }
  await settle(api);
}

export async function stageShot(name, api) {
  const { G, startMatch, playCard, renderAll, buildDeck } = api;
  G.staged = true;
  if (name === 'title') {
    // Title screen over a freshly dealt table.
    startMatch();
    G.phase = 'title';
    document.getElementById('titleScreen').classList.add('show');
    renderAll();
    return;
  }
  if (name === 'play') {
    startMatch();
    await settle(api);
    await playOneTrick(api);
    await playOneTrick(api);
    // Keep playing until Luna is the one who has led and it is the player's move,
    // so the frame shows her card on the table and your legal cards lit.
    for (let i = 0; i < 4 && !(G.trick.leadBy === 'opp' && G.turn === 'you' && G.phase === 'play'); i++) {
      await playOneTrick(api);
    }
    renderAll();
    return;
  }
  if (name === 'win' || name === 'loss') {
    startMatch();
    await settle(api);
    const deck = buildDeck();
    // Final trick of round 2: totals are set, then the trick is played for real.
    G.round = 2;
    G.trump = 'leaf';
    G.tricksPlayed = 4;
    G.trick = { lead: null, follow: null, leadBy: null };
    G.phase = 'play';
    if (name === 'win') {
      G.you.score = 26; G.opp.score = 17; G.you.life = 11; G.opp.life = 6;
      G.you.hand = [pick(deck, 'moon', 'A')];
      G.opp.hand = [pick(deck, 'leaf', 'K')];
      G.leader = 'you'; G.turn = 'you';
      renderAll();
      playCard('you', G.you.hand[0]); // The Moon leads; Luna must answer with her trump King.
      await settle(api, 80);
    } else {
      G.you.score = 14; G.opp.score = 27; G.you.life = 5; G.opp.life = 13;
      G.you.hand = [pick(deck, 'leaf', '7')];
      G.opp.hand = [pick(deck, 'leaf', 'A')];
      G.leader = 'opp'; G.turn = 'opp';
      renderAll();
      playCard('opp', G.opp.hand[0]); // Luna leads the trump Ace; the 7 must follow.
      await settle(api, 80);
      if (G.phase === 'play' && G.turn === 'you') {
        playCard('you', G.you.hand[0]);
        await settle(api, 80);
      }
    }
    renderAll();
  }
}
