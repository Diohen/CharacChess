import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getPiece } from '../src/core/board';
import { createGame, makeMove, undoMove } from '../src/core/engine';
import { toFen } from '../src/core/fen';
import { getLegalMoves } from '../src/core/rules';

describe('CharacChess Engine', () => {
  it('permite roque menor e maior e revoga os direitos após o lance', () => {
    const startFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    const game = createGame(startFen);

    // Roque menor (O-O) para as brancas
    const afterWhiteCastle = makeMove(game, { from: 'e1', to: 'g1' });
    assert.deepEqual(getPiece(afterWhiteCastle.board, 'g1'), { color: 'w', type: 'k' });
    assert.deepEqual(getPiece(afterWhiteCastle.board, 'f1'), { color: 'w', type: 'r' });
    assert.equal(getPiece(afterWhiteCastle.board, 'e1'), null);
    assert.equal(getPiece(afterWhiteCastle.board, 'h1'), null);
    assert.equal(afterWhiteCastle.castling.wK, false);
    assert.equal(afterWhiteCastle.castling.wQ, false);

    // Roque maior (o-o-o) para as pretas
    const afterBlackCastle = makeMove(afterWhiteCastle, { from: 'e8', to: 'c8' });
    assert.deepEqual(getPiece(afterBlackCastle.board, 'c8'), { color: 'b', type: 'k' });
    assert.deepEqual(getPiece(afterBlackCastle.board, 'd8'), { color: 'b', type: 'r' });
    assert.equal(afterBlackCastle.castling.bK, false);
    assert.equal(afterBlackCastle.castling.bQ, false);
  });

  it('impede roque atravessando casa atacada', () => {
    // Torre preta em f8 ataca f1, bloqueando apenas o roque menor (e1-f1-g1)
    const fen = 'r3kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1';
    const game = createGame(fen);
    const legalMoves = getLegalMoves(game);

    const canCastleKingside = legalMoves.some((m) => m.from === 'e1' && m.to === 'g1');
    const canCastleQueenside = legalMoves.some((m) => m.from === 'e1' && m.to === 'c1');

    assert.equal(canCastleKingside, false);
    assert.equal(canCastleQueenside, true);
  });

  it('executa captura en passant corretamente', () => {
    const fen = '4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1';
    let game = createGame(fen);

    // Avanço duplo das pretas habilita en passant em d6
    game = makeMove(game, { from: 'd7', to: 'd5' });
    assert.equal(game.enPassantTarget, 'd6');

    // Captura en passant pelas brancas
    game = makeMove(game, { from: 'e5', to: 'd6' });
    assert.deepEqual(getPiece(game.board, 'd6'), { color: 'w', type: 'p' });
    assert.equal(getPiece(game.board, 'd5'), null);
    assert.equal(game.enPassantTarget, null);
  });

  it('promove peão para peça escolhida e assume dama por padrão', () => {
    const fen = 'k7/4P3/8/8/8/8/8/4K3 w - - 0 1';
    const game = createGame(fen);

    // Promoção explícita para cavalo
    const knightPromo = makeMove(game, { from: 'e7', to: 'e8', promotion: 'n' });
    assert.deepEqual(getPiece(knightPromo.board, 'e8'), { color: 'w', type: 'n' });

    // Promoção omitida -> dama ('q')
    const queenPromo = makeMove(game, { from: 'e7', to: 'e8' });
    assert.deepEqual(getPiece(queenPromo.board, 'e8'), { color: 'w', type: 'q' });
  });

  it('detecta xeque-mate (Mate do Pastor)', () => {
    let game = createGame();
    game = makeMove(game, { from: 'e2', to: 'e4' });
    game = makeMove(game, { from: 'e7', to: 'e5' });
    game = makeMove(game, { from: 'd1', to: 'h5' });
    game = makeMove(game, { from: 'b8', to: 'c6' });
    game = makeMove(game, { from: 'f1', to: 'c4' });
    game = makeMove(game, { from: 'g8', to: 'f6' });
    game = makeMove(game, { from: 'h5', to: 'f7' });

    assert.equal(game.status, 'checkmate');
    assert.equal(getLegalMoves(game).length, 0);
  });

  it('detecta afogamento (stalemate)', () => {
    // Rei preto em h8, dama branca em f7, rei branco em g6
    const fen = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1';
    const game = createGame(fen);

    assert.equal(game.status, 'stalemate');
    assert.equal(getLegalMoves(game).length, 0);
  });

  it('desfaz lances comuns, roque, en passant e promoção preservando o FEN', () => {
    // Caso 1: roque
    const castleFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    let game = createGame(castleFen);
    game = makeMove(game, { from: 'e1', to: 'g1' });
    game = undoMove(game);
    assert.equal(toFen(game), castleFen);

    // Caso 2: en passant
    const epFen = '4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1';
    game = createGame(epFen);
    game = makeMove(game, { from: 'd7', to: 'd5' });
    const afterDoublePush = toFen(game);
    game = makeMove(game, { from: 'e5', to: 'd6' });
    game = undoMove(game);
    assert.equal(toFen(game), afterDoublePush);

    // Caso 3: promoção
    const promoFen = 'k7/4P3/8/8/8/8/8/4K3 w - - 0 1';
    game = createGame(promoFen);
    game = makeMove(game, { from: 'e7', to: 'e8', promotion: 'r' });
    game = undoMove(game);
    assert.equal(toFen(game), promoFen);
  });
});