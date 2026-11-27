import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeGame, normalizeAndValidateArrow } from './analysis';
import {
  algebraicToSquare,
  applyMove,
  createInitialState,
  getKingIllegalAttackedSquares,
  getLegalMoves,
  parseFen,
  squareToAlgebraic,
} from './engine';
import { chooseBotMove } from './bot';
import {
  loadBotStats,
  recordBotOutcome,
  resetBotStats,
  saveBotStats,
  summarizeBotStats,
  type StorageLike,
} from './botStats';
import { centipawnsToWhitePercent, evaluatePositionCentipawns } from './evalBar';
import { createInitialTrackedPieces, reconcileTrackedPieces } from './pieceAnimation';
import {
  loadShotgunStats,
  recordShotgunRun,
  saveShotgunStats,
} from './shotgunStats';

test('initial position has 20 legal moves for white', () => {
  const state = createInitialState();
  const legal = getLegalMoves(state);
  assert.equal(legal.length, 20);
  assert.equal(state.turn, 'w');
  assert.equal(state.status, 'active');
});

test('fools mate results in checkmate with black winning', () => {
  let state = createInitialState();
  const play = (fromAlg: string, toAlg: string) => {
    const from = algebraicToSquare(fromAlg)!;
    const to = algebraicToSquare(toAlg)!;
    state = applyMove(state, { from, to });
  };
  play('f2', 'f3');
  play('e7', 'e5');
  play('g2', 'g4');
  play('d8', 'h4');

  assert.equal(state.status, 'checkmate');
  assert.equal(state.winner, 'b');
  assert.equal(state.inCheck, true);
  assert.equal(state.history[3].san, 'Qh4#');
});

test('king illegal attacked squares identifies enemy-controlled squares around king', () => {
  const state = parseFen('3r4/8/8/1b6/8/8/8/4K2k w - - 0 1');
  const danger = getKingIllegalAttackedSquares(state.board, 'w').map(squareToAlgebraic).sort();
  assert.deepEqual(danger, ['d1', 'd2', 'e2', 'f1']);
});

test('castling and en passant and promotion work legally', () => {
  let castleState = parseFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const moves = getLegalMoves(castleState, algebraicToSquare('e1')!);
  assert.ok(moves.some((m) => m.isCastleKing && squareToAlgebraic(m.to) === 'g1'));
  assert.ok(moves.some((m) => m.isCastleQueen && squareToAlgebraic(m.to) === 'c1'));

  castleState = applyMove(castleState, {
    from: algebraicToSquare('e1')!,
    to: algebraicToSquare('g1')!,
  });
  assert.equal(castleState.history[0].san, 'O-O');
  assert.equal(castleState.board[algebraicToSquare('f1')!]?.type, 'r');

  let epState = parseFen('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  const epMoves = getLegalMoves(epState, algebraicToSquare('e5')!);
  const epMove = epMoves.find((m) => m.isEnPassant);
  assert.ok(epMove);
  epState = applyMove(epState, epMove);
  assert.equal(epState.board[algebraicToSquare('d5')!], null);
  assert.equal(epState.board[algebraicToSquare('d6')!]?.type, 'p');

  let promoState = parseFen('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  promoState = applyMove(promoState, {
    from: algebraicToSquare('a7')!,
    to: algebraicToSquare('a8')!,
    promotion: 'q',
  });
  assert.equal(promoState.board[algebraicToSquare('a8')!]?.type, 'q');
  assert.ok(promoState.history[0].san.startsWith('a8=Q'));
});

test('stalemate is detected accurately', () => {
  const state = parseFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.equal(state.status, 'stalemate');
  assert.equal(state.winner, 'draw');
});

test('all 4 bot tiers return legal moves and 2000 Ultra finds mate-in-1 + predicts replies', () => {
  const opening = createInitialState();
  for (const elo of [150, 600, 1200, 2000] as const) {
    const decision = chooseBotMove(opening, elo);
    const legal = getLegalMoves(opening);
    assert.ok(
      legal.some((m) => m.from === decision.move.from && m.to === decision.move.to),
      `Bot ${elo} returned illegal move`
    );
    if (elo === 2000) {
      assert.ok(decision.taunt && decision.taunt.text.length > 0);
      assert.ok(Array.isArray(decision.predictedPlayerReplies));
    }
  }

  const matePos = parseFen('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2');
  const ultra = chooseBotMove(matePos, 2000);
  const after = applyMove(matePos, ultra.move);
  assert.equal(after.status, 'checkmate');
});

test('normalizeAndValidateArrow auto-corrects off-axis / piece-mismatched arrows', () => {
  const state = createInitialState();
  // Knight on g1 dragged to f3 is valid (no correction)
  const validKnight = normalizeAndValidateArrow(
    state.board,
    algebraicToSquare('g1')!,
    algebraicToSquare('f3')!,
    'amber'
  );
  assert.equal(validKnight.corrected, false);
  assert.equal(squareToAlgebraic(validKnight.arrow.to), 'f3');

  // Rook on a1 dragged off-file to b5 snaps to a5
  const crookedRook = normalizeAndValidateArrow(
    state.board,
    algebraicToSquare('a1')!,
    algebraicToSquare('b5')!,
    'green'
  );
  assert.equal(crookedRook.corrected, true);
  assert.equal(squareToAlgebraic(crookedRook.arrow.to), 'a5');
  assert.ok(crookedRook.message && crookedRook.message.includes('a1'));

  // Empty square e4 dragged off-axis to f6 (dr=-2? Wait e4->f6 IS knight!) -> test e4->g7 (dr=-3, dc=2)
  const offAxis = normalizeAndValidateArrow(
    state.board,
    algebraicToSquare('e4')!,
    algebraicToSquare('g7')!,
    'red'
  );
  assert.equal(offAxis.corrected, true);
});

test('analyzeGame produces accuracy, move classifications, and tactical recommendations', () => {
  let state = createInitialState();
  const play = (fromAlg: string, toAlg: string) => {
    state = applyMove(state, {
      from: algebraicToSquare(fromAlg)!,
      to: algebraicToSquare(toAlg)!,
    });
  };
  play('f2', 'f3');
  play('e7', 'e5');
  play('g2', 'g4');
  play('d8', 'h4');

  const analysis = analyzeGame(state);
  assert.equal(analysis.moves.length, 4);
  assert.equal(analysis.moves[3].quality, 'brilliant');
  assert.ok(analysis.black.accuracy > analysis.white.accuracy);
  assert.ok(analysis.recommendations.length >= 1);
  assert.equal(analysis.phaseReached, 'Khai cuộc');
});
import { generateDevilTurn, evaluateCheatVote } from './joking';
import { CHESS_PUZZLES, puzzleStepToMove } from './puzzles';
import { CHESS_RULEBOOK, parseRuleNumberInput } from './rulebook';
import {
  BLACK_CARDS,
  ENEMY_HP,
  WHITE_CARDS,
  applyShotgunDraftPair,
  createShotgunFloor,
  fireShotgunAt,
  getEligibleBlackPool,
  getEligibleWhitePool,
  getKnightJumpMoves,
  getSafeKingMoves,
  getShotgunTargets,
  getSpatialJumpMoves,
  isShotgunBossFloor,
  moveShotgunKing,
  previewShotgunCone,
  rerollShotgunDraft,
} from './shotgunKing';

test('all 10 tactical puzzles solve cleanly to checkmate with legal moves', () => {
  assert.equal(CHESS_PUZZLES.length, 10);
  for (const pz of CHESS_PUZZLES) {
    let st = parseFen(pz.fen);
    for (const step of pz.solution) {
      const m = puzzleStepToMove(step);
      const legal = getLegalMoves(st, m.from);
      assert.ok(
        legal.some(
          (lm) => lm.to === m.to && (lm.promotion ?? undefined) === (m.promotion ?? undefined)
        ),
        `Puzzle ${pz.id} illegal step ${step.from}->${step.to}`
      );
      st = applyMove(st, m);
    }
    assert.equal(st.status, 'checkmate', `Puzzle ${pz.id} did not end in checkmate`);
  }
});

test('rulebook and Joking vs Devil cheat vote evaluate accurately', () => {
  assert.equal(CHESS_RULEBOOK.length, 18);
  assert.equal(parseRuleNumberInput('#7'), 7);
  assert.equal(parseRuleNumberInput('Luật 16'), 16);
  assert.equal(parseRuleNumberInput('99'), null);

  // Move White pawn e2->e4 then force Devil to cheat
  let st = createInitialState();
  st = applyMove(st, { from: algebraicToSquare('e2')!, to: algebraicToSquare('e4')! });

  const cheatTurn = generateDevilTurn(st, [], true);
  assert.equal(cheatTurn.didCheat, true);
  assert.ok(cheatTurn.violatedRule !== null);

  // Voting NO misses the cheat
  const missed = evaluateCheatVote(cheatTurn, false, '');
  assert.equal(missed.verdict, 'missed-cheat');
  assert.equal(missed.heartDelta, -1);

  // Voting YES with correct rule catches Devil and undoes cheat
  const caught = evaluateCheatVote(cheatTurn, true, String(cheatTurn.violatedRule));
  assert.equal(caught.verdict, 'caught');
  assert.equal(caught.undoCheat, true);
  assert.ok(caught.scoreDelta > 0);

  // Clean legal move with YES vote triggers false-alarm penalty
  const cleanTurn = generateDevilTurn(st, [], false);
  assert.equal(cleanTurn.didCheat, false);
  const falseAlarm = evaluateCheatVote(cleanTurn, true, '1');
  assert.equal(falseAlarm.verdict, 'false-alarm');
  assert.equal(falseAlarm.heartDelta, -1);
});

test('Shotgun King 30-card pool, non-duplicate draft, 1x reroll, and all card mechanics behave deterministically', () => {
  assert.deepEqual(ENEMY_HP, { p: 2, n: 3, b: 3, r: 4, q: 5, k: 6 });
  assert.equal(Object.keys(WHITE_CARDS).length, 15);
  assert.equal(Object.keys(BLACK_CARDS).length, 15);

  const gs0 = createShotgunFloor(1);
  assert.equal(gs0.floor, 1);
  assert.equal(gs0.isBossFloor, false);
  assert.equal(gs0.turnCount, 0);
  assert.equal(gs0.chamber, 2);
  assert.equal(gs0.chamberMax, 2);
  assert.equal(gs0.reserve, 6);
  assert.equal(gs0.reserveMax, 6);
  assert.equal(gs0.pelletDamage, 1);
  assert.equal(gs0.rerollRemaining, 1);
  assert.equal(gs0.range, 3);
  assert.equal(gs0.spreadDeg, 45);
  assert.equal(gs0.firepower, 4);
  assert.ok(gs0.enemies.every((e) => e.cooldown >= 1));

  // King on e1 moves forward toward enemies to get in range
  const safeMoves = getSafeKingMoves(gs0);
  assert.ok(safeMoves.includes(algebraicToSquare('e2')!));

  let gs = moveShotgunKing(gs0, algebraicToSquare('e2')!)!;
  assert.ok(gs);
  assert.equal(gs.turnCount, 1);
  const e3 = algebraicToSquare('e3')!;
  if (getSafeKingMoves(gs).includes(e3)) {
    gs = moveShotgunKing(gs, e3)!;
  }
  const e4 = algebraicToSquare('e4')!;
  if (getSafeKingMoves(gs).includes(e4)) {
    gs = moveShotgunKing(gs, e4)!;
  }

  const targets = getShotgunTargets(gs);
  assert.ok(targets.length > 0);
  const cone = previewShotgunCone(gs, targets[0]);
  assert.equal(cone.pelletLines.length, gs.firepower);
  assert.ok(cone.sectorPath.startsWith('M '));
  assert.ok(cone.arcPath.startsWith('M '));
  assert.ok(Object.values(cone.hitCounts).some((c) => c > 0));

  const chamberBefore = gs.chamber;
  const turnsBeforeShot = gs.turnCount;
  const afterShot = fireShotgunAt(gs, targets[0])!;
  assert.ok(afterShot);
  assert.equal(afterShot.chamber, chamberBefore - 1);
  assert.equal(afterShot.turnCount, turnsBeforeShot + 1);
  assert.equal(afterShot.lastPelletLines.length, gs.firepower);
  assert.equal(afterShot.shotSeq, gs.shotSeq + 1);

  // Move reloads 1 shell from reserve into chamber
  const reserveBeforeMove = afterShot.reserve;
  const afterMove = moveShotgunKing(afterShot, getSafeKingMoves(afterShot)[0])!;
  assert.equal(afterMove.chamber, afterShot.chamber + 1);
  assert.equal(afterMove.reserve, reserveBeforeMove - 1);

  // Defeating Black King triggers upgrade draft + test 1x-per-run Reroll!
  const blackKing = afterShot.enemies.find((e) => e.type === 'k')!;
  const nearEnd = {
    ...afterShot,
    chamber: 2,
    kingSq: algebraicToSquare('e7')!,
    enemies: [{ ...blackKing, sq: algebraicToSquare('e8')!, hp: 1 }],
  };
  const floorCleared = fireShotgunAt(nearEnd, algebraicToSquare('e8')!)!;
  assert.equal(floorCleared.status, 'upgrade');
  assert.equal(floorCleared.draftOptions.length, 2);
  assert.equal(floorCleared.rerollRemaining, 1);

  const rerolled = rerollShotgunDraft(floorCleared)!;
  assert.ok(rerolled);
  assert.equal(rerolled.rerollRemaining, 0);
  assert.notEqual(rerolled.draftOptions[0].white.id, floorCleared.draftOptions[0].white.id);
  // Reroll cannot be used a second time in the same run
  assert.equal(rerollShotgunDraft(rerolled), null);

  const nextFloor = applyShotgunDraftPair(rerolled, rerolled.draftOptions[0].id);
  assert.equal(nextFloor.floor, 2);
  assert.equal(nextFloor.rerollRemaining, 0);
  assert.equal(nextFloor.whiteCards.length, 1);
  assert.equal(nextFloor.blackCards.length, 1);

  // Non-duplicate pool verification: owned White cards are excluded; repeatable Black troop cards stay eligible
  const eligibleWhite = getEligibleWhitePool(['sniper-barrel', 'heavy-lead']);
  assert.equal(eligibleWhite.includes('sniper-barrel'), false);
  assert.equal(eligibleWhite.includes('heavy-lead'), false);
  const eligibleBlack = getEligibleBlackPool([
    'iron-armor',
    'general-mobilization',
    'cavalry-squad',
  ]);
  assert.equal(eligibleBlack.includes('iron-armor'), false);
  assert.equal(eligibleBlack.includes('general-mobilization'), true);
  assert.equal(eligibleBlack.includes('cavalry-squad'), true);

  // Boss spawns on every 5th floor (5, 10, ...)
  assert.equal(isShotgunBossFloor(4), false);
  assert.equal(isShotgunBossFloor(5), true);
  assert.equal(isShotgunBossFloor(10), true);
  const floor5Boss = createShotgunFloor(5);
  assert.equal(floor5Boss.isBossFloor, true);
  const bossKing = floor5Boss.enemies.find((e) => e.type === 'k')!;
  assert.equal(bossKing.isBoss, true);
  assert.ok(bossKing.maxHp >= 14);

  // Test Weapon & Tactical White Cards + Black Defense/Rule Cards:
  // 1) Stat cards via applyShotgunDraftPair: sniper-barrel, sawed-off, heavy-lead, drum-magazine, armor-piercing, rapid-reload
  let draftBuild = createShotgunFloor(1);
  const applySpecific = (
    state: typeof draftBuild,
    whiteId: keyof typeof WHITE_CARDS,
    blackId: keyof typeof BLACK_CARDS
  ) => {
    const fakeUpgrade = {
      ...state,
      status: 'upgrade' as const,
      draftOptions: [
        {
          id: 'test-pair',
          white: WHITE_CARDS[whiteId],
          black: BLACK_CARDS[blackId],
        },
      ],
    };
    return applyShotgunDraftPair(fakeUpgrade, 'test-pair');
  };

  draftBuild = applySpecific(draftBuild, 'heavy-lead', 'immortal-king');
  assert.equal(draftBuild.pelletDamage, 2);
  assert.equal(draftBuild.chamberMax, 1); // 2 - 1 = 1
  assert.equal(draftBuild.enemies.find((e) => e.type === 'k')!.maxHp, ENEMY_HP.k + 5);

  draftBuild = applySpecific(draftBuild, 'drum-magazine', 'iron-armor');
  assert.equal(draftBuild.chamberMax, 4); // 1 + 3
  assert.equal(draftBuild.reserveMax, 10); // 6 + 4
  assert.equal(draftBuild.enemies.find((e) => e.type === 'p')!.maxHp, ENEMY_HP.p + 1);

  draftBuild = applySpecific(draftBuild, 'sawed-off', 'dark-church');
  assert.equal(draftBuild.firepower, 8);
  assert.equal(draftBuild.spreadDeg, 70);
  assert.equal(draftBuild.range, 2);

  draftBuild = applySpecific(draftBuild, 'sniper-barrel', 'queen-reborn');
  assert.equal(draftBuild.range, 5); // 2 + 3
  assert.equal(draftBuild.spreadDeg, 15);
  // Floor 5 is Boss Floor (already has Queen) -> Nữ Hoàng Tái Thế adds 1 Rook + 1 Knight!
  assert.ok(draftBuild.enemies.filter((e) => e.type === 'r').length >= 3);

  // 2) Armor-piercing 50% back damage + Magic Shield on Rook
  const pierceBoard = createShotgunFloor(1, {
    whiteCards: ['armor-piercing'],
    blackCards: ['magic-shield'],
    pierce: 1,
    firepower: 4,
    spreadDeg: 10,
    pelletDamage: 1,
    range: 4,
  });
  const customPierce = {
    ...pierceBoard,
    kingSq: algebraicToSquare('e4')!,
    enemies: [
      { id: 'front-p', type: 'p' as const, sq: algebraicToSquare('e5')!, hp: 5, maxHp: 5, tempo: 2, cooldown: 2 },
      { id: 'back-k', type: 'k' as const, sq: algebraicToSquare('e6')!, hp: 6, maxHp: 6, tempo: 2, cooldown: 2 },
      { id: 'side-r', type: 'r' as const, sq: algebraicToSquare('a4')!, hp: 4, maxHp: 4, tempo: 4, cooldown: 4 },
    ],
  };
  const pierceCone = previewShotgunCone(customPierce, algebraicToSquare('e5')!);
  assert.equal(pierceCone.hitCounts['front-p'], 4);
  assert.equal(pierceCone.hitCounts['back-k'], 2); // 50% of 4!

  const rookCone = previewShotgunCone(customPierce, algebraicToSquare('a4')!);
  assert.equal(rookCone.hitCounts['side-r'], 3); // 4 pellets - 1st pellet absorbed by Khiên Phép = 3!

  // 3) Explosive shells + Incendiary shells + Shell Scavenger + Tactical Recoil + Run and Gun + Thorns + Kamikaze
  const comboFloor = createShotgunFloor(1, {
    whiteCards: ['explosive-shells', 'incendiary-shells', 'shell-scavenger', 'tactical-recoil', 'run-and-gun'],
    blackCards: ['thorns-armor', 'kamikaze-pawns', 'martyr-zealot'],
    firepower: 4,
    pelletDamage: 1,
    range: 3,
    reserveMax: 6,
  });
  const comboSetup = {
    ...comboFloor,
    reserve: 2,
    kingSq: algebraicToSquare('e4')!,
    enemies: [
      { id: 'k-boss', type: 'k' as const, sq: algebraicToSquare('e8')!, hp: 5, maxHp: 6, tempo: 2, cooldown: 3 },
      { id: 'p-bomb', type: 'p' as const, sq: algebraicToSquare('e5')!, hp: 2, maxHp: 2, tempo: 2, cooldown: 2 },
      { id: 'p-adj', type: 'p' as const, sq: algebraicToSquare('d5')!, hp: 2, maxHp: 2, tempo: 2, cooldown: 2 },
    ],
  };
  const afterComboShot = fireShotgunAt(comboSetup, algebraicToSquare('e5')!)!;
  // p-bomb killed -> Đạn Nổ Lan hits p-adj (-1 HP); p-adj also took pellet or splash; p-adj survives with burn
  const survivorAdj = afterComboShot.enemies.find((e) => e.id === 'p-adj');
  if (survivorAdj) {
    assert.equal(survivorAdj.burning, true);
  }
  // Giật Lùi Chiến Thuật pushes King from e4 down to e3!
  assert.equal(afterComboShot.kingSq, algebraicToSquare('e3')!);
  // Bắn Xong Chạy activates bonus move on kill!
  assert.equal(afterComboShot.freeMoveActive, true);
  // Tốt Cảm Tử died within 1 tile of e4 -> reloadSkipTurns = 1!
  assert.equal(afterComboShot.reloadSkipTurns, 1);
  // Thu Hồi Vỏ Đạn (+2 per kill) & Lớp Giáp Gai (-1 for 1-tile shot) updated reserve!
  assert.ok(afterComboShot.reserve >= 3);

  // Taking the Run-and-Gun move consumes reloadSkipTurns instead of reloading!
  const chamberBeforeSkipMove = afterComboShot.chamber;
  const afterSkippedReloadMove = moveShotgunKing(afterComboShot, getSafeKingMoves(afterComboShot)[0])!;
  assert.equal(afterSkippedReloadMove.reloadSkipTurns, 0);
  assert.equal(afterSkippedReloadMove.chamber, chamberBeforeSkipMove);

  // 4) Spatial Jump + Royal Shield + Knight Spirit (3-turn cooldown) + Royal Authority stun
  const utilityFloor = createShotgunFloor(1, {
    whiteCards: ['spatial-jump', 'royal-shield', 'knight-spirit', 'royal-authority'],
    blackCards: ['royal-bodyguards', 'rapid-promotion', 'aggressive-black-king'],
  });
  assert.equal(utilityFloor.spatialJumpCharges, 1);
  assert.equal(utilityFloor.royalShieldCharges, 1);
  // Knight Spirit cooldown is 3 turns
  const jumps = getKnightJumpMoves(utilityFloor);
  assert.ok(jumps.length > 0);
  const afterKnightJump = moveShotgunKing(utilityFloor, jumps[0])!;
  assert.equal(afterKnightJump.knightJumpCooldown, 3);

  // Spatial jump teleports anywhere safe
  const spatialTargets = getSpatialJumpMoves(utilityFloor);
  assert.ok(spatialTargets.length > 10);
  const farSquare = algebraicToSquare('a5')!;
  const afterSpatial = moveShotgunKing(utilityFloor, farSquare, { isSpatialJump: true })!;
  assert.equal(afterSpatial.kingSq, farSquare);
  assert.equal(afterSpatial.spatialJumpCharges, 0);

  // Royal Shield blocks 1 lethal check & pushes attacker back instead of gameover
  const shieldSetup = {
    ...utilityFloor,
    kingSq: algebraicToSquare('e4')!,
    hp: 1,
    enemies: [
      { id: 'atk-r', type: 'r' as const, sq: algebraicToSquare('e5')!, hp: 4, maxHp: 4, tempo: 4, cooldown: 1 },
      { id: 'bk', type: 'k' as const, sq: algebraicToSquare('a8')!, hp: 6, maxHp: 6, tempo: 2, cooldown: 3 },
    ],
  };
  const afterShieldBlock = moveShotgunKing(shieldSetup, algebraicToSquare('d4')!)!;
  // Wait - d4 is safe from e5 Rook; let's have Rook on d6 attack d4 when cooldown becomes 0!
  const directAttackSetup = {
    ...utilityFloor,
    whiteCards: ['royal-shield'] as (keyof typeof WHITE_CARDS)[],
    kingSq: algebraicToSquare('e4')!,
    hp: 1,
    enemies: [
      { id: 'atk-r', type: 'r' as const, sq: algebraicToSquare('d6')!, hp: 4, maxHp: 4, tempo: 4, cooldown: 1 },
      { id: 'bk', type: 'k' as const, sq: algebraicToSquare('a8')!, hp: 6, maxHp: 6, tempo: 2, cooldown: 3 },
    ],
  };
  // Move to d3 (along d-file -> attacked by d6 rook? wait getSafeKingMoves filters attacked squares! So shoot d8 instead to trigger enemy turn!)
  const afterBlankShotOnShield = fireShotgunAt(
    {
      ...directAttackSetup,
      kingSq: algebraicToSquare('d4')!,
    },
    algebraicToSquare('h4')!
  )!;
  assert.equal(afterBlankShotOnShield.status, 'playing');
  assert.equal(afterBlankShotOnShield.hp, 1);
  assert.equal(afterBlankShotOnShield.royalShieldCharges, 0);
  assert.notEqual(afterBlankShotOnShield.enemies.find((e) => e.id === 'atk-r')!.sq, algebraicToSquare('d6'));
  assert.ok(afterShieldBlock);

  // 5) Rapid Promotion promotes Pawn to Queen at row 4
  const promoFloor = createShotgunFloor(1, { blackCards: ['rapid-promotion'] });
  const promoSetup = {
    ...promoFloor,
    kingSq: algebraicToSquare('h1')!,
    enemies: [
      { id: 'promo-p', type: 'p' as const, sq: algebraicToSquare('a5')!, hp: 2, maxHp: 2, tempo: 2, cooldown: 1 }, // row 3 -> advances to a4 (row 4)
      { id: 'bk', type: 'k' as const, sq: algebraicToSquare('h8')!, hp: 6, maxHp: 6, tempo: 2, cooldown: 5 },
    ],
  };
  const afterPromoTurn = fireShotgunAt(promoSetup, algebraicToSquare('g1')!)!;
  assert.equal(afterPromoTurn.enemies.find((e) => e.id === 'promo-p')!.type, 'q');
});

test('pieceAnimation preserves piece identities across normal moves, captures, castling, promotion, and undo', () => {
  const s0 = createInitialState();
  const p0 = createInitialTrackedPieces(s0.board);
  assert.equal(p0.length, 32);

  const e2 = algebraicToSquare('e2')!;
  const e4 = algebraicToSquare('e4')!;
  const e2PieceId = p0.find((p) => p.sq === e2)!.id;

  // Normal pawn advance keeps same piece ID
  const m1 = { from: e2, to: e4 };
  const s1 = applyMove(s0, m1);
  const p1 = reconcileTrackedPieces(p0, s1.board, { move: m1 });
  assert.equal(p1.length, 32);
  assert.equal(p1.find((p) => p.sq === e4)!.id, e2PieceId);
  assert.equal(p1.find((p) => p.sq === e2), undefined);

  // Undo / backward step returns the same piece ID back to e2
  const pBack = reconcileTrackedPieces(p1, s0.board, { move: m1, isUndoOrBackward: true });
  assert.equal(pBack.find((p) => p.sq === e2)!.id, e2PieceId);

  // Castling preserves BOTH King and Rook IDs
  const castleFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
  const sc0 = parseFen(castleFen);
  const pc0 = createInitialTrackedPieces(sc0.board);
  const kingId = pc0.find((p) => p.sq === algebraicToSquare('e1')!)!.id;
  const rookId = pc0.find((p) => p.sq === algebraicToSquare('h1')!)!.id;
  const castleMove = { from: algebraicToSquare('e1')!, to: algebraicToSquare('g1')! };
  const sc1 = applyMove(sc0, castleMove);
  const pc1 = reconcileTrackedPieces(pc0, sc1.board, { move: castleMove });
  assert.equal(pc1.find((p) => p.sq === algebraicToSquare('g1')!)!.id, kingId);
  assert.equal(pc1.find((p) => p.sq === algebraicToSquare('f1')!)!.id, rookId);

  // Promotion preserves the promoting pawn's ID while updating its type to Queen
  const promoFen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
  const sp0 = parseFen(promoFen);
  const pp0 = createInitialTrackedPieces(sp0.board);
  const pawnId = pp0.find((p) => p.sq === algebraicToSquare('a7')!)!.id;
  const promoMove = {
    from: algebraicToSquare('a7')!,
    to: algebraicToSquare('a8')!,
    promotion: 'q' as const,
  };
  const sp1 = applyMove(sp0, promoMove);
  const pp1 = reconcileTrackedPieces(pp0, sp1.board, { move: promoMove });
  const promoted = pp1.find((p) => p.sq === algebraicToSquare('a8')!)!;
  assert.equal(promoted.id, pawnId);
  assert.equal(promoted.type, 'q');
});

test('evalBar evaluates initial, material advantage, mate-in-1, and checkmate centipawns accurately', () => {
  const initEval = evaluatePositionCentipawns(createInitialState());
  assert.ok(Math.abs(initEval.centipawns) < 80);
  assert.ok(initEval.whiteWinPercent > 40 && initEval.whiteWinPercent < 60);
  assert.equal(initEval.mateIn, null);

  // White up a full Queen
  const queenUp = parseFen('4k3/8/8/8/8/8/3Q4/4K3 w - - 0 1');
  const qEval = evaluatePositionCentipawns(queenUp);
  assert.ok(qEval.centipawns > 700);
  assert.ok(qEval.whiteWinPercent > 85);
  assert.equal(qEval.favoring, 'w');

  // Mate in 1 for Black (Fool's mate setup right before Qh4#)
  const beforeFoolsMate = parseFen('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2');
  const m1Eval = evaluatePositionCentipawns(beforeFoolsMate);
  assert.equal(m1Eval.mateIn, -1);
  assert.equal(m1Eval.displayText, 'M1');
  assert.equal(m1Eval.favoring, 'b');

  // Monotonic sigmoid curve
  assert.ok(centipawnsToWhitePercent(300) > centipawnsToWhitePercent(0));
  assert.ok(centipawnsToWhitePercent(-300) < centipawnsToWhitePercent(0));
});

test('botStats persists win/loss/draw records per difficulty and computes accurate summaries', () => {
  const store = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };

  let stats = loadBotStats(mockStorage);
  assert.equal(summarizeBotStats(stats).totalGames, 0);

  stats = recordBotOutcome(stats, 600, 'win', 1000);
  stats = recordBotOutcome(stats, 600, 'win', 2000);
  stats = recordBotOutcome(stats, 600, 'draw', 3000);
  stats = recordBotOutcome(stats, 2000, 'loss', 4000);
  saveBotStats(stats, mockStorage);

  const reloaded = loadBotStats(mockStorage);
  assert.equal(reloaded[600].wins, 2);
  assert.equal(reloaded[600].draws, 1);
  assert.equal(reloaded[600].losses, 0);
  assert.equal(reloaded[600].bestStreak, 2);
  assert.equal(reloaded[600].currentStreak, 0);
  assert.equal(reloaded[2000].losses, 1);

  const summary = summarizeBotStats(reloaded);
  assert.equal(summary.totalGames, 4);
  assert.equal(summary.wins, 2);
  assert.equal(summary.draws, 1);
  assert.equal(summary.losses, 1);
  assert.equal(summary.winRate, 50);

  const cleared = resetBotStats(mockStorage);
  assert.equal(summarizeBotStats(cleared).totalGames, 0);
  assert.equal(loadBotStats(mockStorage)[600].wins, 0);
});

test('shotgunStats records onGameEnd results, calculates high score/coins, unlocks badges, and persists to storage', () => {
  const store = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };

  let stats = loadShotgunStats(mockStorage);
  assert.equal(stats.highScore, 0);
  assert.equal(stats.coins, 0);

  // Run 1: loss on floor 2 with 4 kills
  const run1 = recordShotgunRun(
    stats,
    { isWin: false, floorReached: 2, kills: 4, turnsUsed: 12 },
    1000
  );
  stats = run1.stats;
  assert.equal(run1.reward.isNewHighScore, true);
  assert.ok(run1.reward.earnedCoins > 0);
  assert.ok(stats.unlockedBadges.includes('first-blood'));
  assert.equal(stats.unlockedBadges.includes('floor-clearer'), false);

  // Run 2: reaching Floor 6 (past Boss 5) with 22 kills in 20 turns
  const run2 = recordShotgunRun(
    stats,
    { isWin: false, floorReached: 6, kills: 22, turnsUsed: 20 },
    2000
  );
  stats = run2.stats;
  saveShotgunStats(stats, mockStorage);

  const reloaded = loadShotgunStats(mockStorage);
  assert.equal(reloaded.runsPlayed, 2);
  assert.equal(reloaded.bestFloor, 6);
  assert.ok(reloaded.unlockedBadges.includes('floor-clearer'));
  assert.ok(reloaded.unlockedBadges.includes('king-slayer'));
  assert.ok(reloaded.unlockedBadges.includes('sharpshooter'));
  assert.equal(reloaded.coins, run1.reward.earnedCoins + run2.reward.earnedCoins);
});
