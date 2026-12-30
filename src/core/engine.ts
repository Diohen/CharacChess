// src/core/engine.ts
import { coordsToSquare, getPiece, squareToCoords } from './board';
import { INITIAL_FEN, parseFen, toFen } from './fen';
import {
  applyMoveToBoard,
  getLegalMoves,
  isKingInCheck,
  oppositeColor,
} from './rules';
import type {
  Board,
  CastlingRights,
  Color,
  GameState,
  GameStatus,
  Move,
  MoveRecord,
  Square,
} from './types';

export interface MoveInput {
  readonly from: Square;
  readonly to: Square;
  readonly promotion?: Move['promotion'];
}

function positionKey(state: GameState): string {
  return toFen(state).split(' ').slice(0, 4).join(' ');
}

function isInsufficientMaterial(board: Board): boolean {
  const minorOrMajor: Array<{ color: Color; type: string; sqColor: number }> = [];

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (!piece || piece.type === 'k') continue;
      if (piece.type === 'q' || piece.type === 'r' || piece.type === 'p') {
        return false;
      }
      minorOrMajor.push({
        color: piece.color,
        type: piece.type,
        sqColor: (row + col) % 2,
      });
    }
  }

  // Apenas reis (K vs K)
  if (minorOrMajor.length === 0) return true;

  // K+B vs K ou K+N vs K
  if (minorOrMajor.length === 1) return true;

  // K+B vs K+B com bispos na mesma cor de casa
  if (
    minorOrMajor.length === 2 &&
    minorOrMajor[0].type === 'b' &&
    minorOrMajor[1].type === 'b' &&
    minorOrMajor[0].color !== minorOrMajor[1].color &&
    minorOrMajor[0].sqColor === minorOrMajor[1].sqColor
  ) {
    return true;
  }

  return false;
}

function nextCastlingRights(current: CastlingRights, move: Move): CastlingRights {
  let { wK, wQ, bK, bQ } = current;

  if (move.piece.type === 'k') {
    if (move.piece.color === 'w') {
      wK = false;
      wQ = false;
    } else {
      bK = false;
      bQ = false;
    }
  }

  if (move.from === 'a1' || move.to === 'a1') wQ = false;
  if (move.from === 'h1' || move.to === 'h1') wK = false;
  if (move.from === 'a8' || move.to === 'a8') bQ = false;
  if (move.from === 'h8' || move.to === 'h8') bK = false;

  return { wK, wQ, bK, bQ };
}

function nextEnPassantTarget(move: Move): Square | null {
  if (move.piece.type !== 'p') return null;
  const from = squareToCoords(move.from);
  const to = squareToCoords(move.to);
  if (Math.abs(to.row - from.row) !== 2) return null;

  const midRow = (from.row + to.row) / 2;
  return coordsToSquare(midRow, from.col);
}

function countRepetitions(history: ReadonlyArray<MoveRecord>, currentKey: string): number {
  let count = 1; // Conta o estado atual
  for (const record of history) {
    if (record.positionKey === currentKey) {
      count++;
    }
  }
  return count;
}

function evaluateStatus(
  nextStateWithoutStatus: Omit<GameState, 'status'>,
  legalMovesForNextTurn: ReadonlyArray<Move>,
): GameStatus {
  const inCheck = isKingInCheck(nextStateWithoutStatus.board, nextStateWithoutStatus.turn);

  if (legalMovesForNextTurn.length === 0) {
    return inCheck ? 'checkmate' : 'stalemate';
  }

  if (isInsufficientMaterial(nextStateWithoutStatus.board)) {
    return 'draw_insufficient_material';
  }

  if (nextStateWithoutStatus.halfMoveClock >= 100) {
    return 'draw_fifty_move';
  }

  const key = positionKey(nextStateWithoutStatus as GameState);
  if (countRepetitions(nextStateWithoutStatus.history, key) >= 3) {
    return 'draw_threefold_repetition';
  }

  return inCheck ? 'check' : 'ongoing';
}

export function createGame(fen: string = INITIAL_FEN): GameState {
  const parsed = parseFen(fen);
  const legalMoves = getLegalMoves(parsed);
  const status = evaluateStatus(parsed, legalMoves);
  return { ...parsed, status };
}

export function findLegalMove(state: GameState, input: MoveInput): Move | undefined {
  const legalMoves = getLegalMoves(state);
  const desiredPromotion = input.promotion ?? 'q';

  return legalMoves.find((move) => {
    if (move.from !== input.from || move.to !== input.to) {
      return false;
    }

    if (move.promotion) {
      return move.promotion === desiredPromotion;
    }

    return input.promotion === undefined;
  });
}

export function makeMove(state: GameState, input: MoveInput): GameState {
  const terminalStatuses: ReadonlyArray<GameStatus> = [
    'checkmate',
    'stalemate',
    'draw_fifty_move',
    'draw_insufficient_material',
    'draw_threefold_repetition',
  ];

  if (terminalStatuses.includes(state.status)) {
    throw new Error(`Partida já encerrada com status: ${state.status}`);
  }

  const piece = getPiece(state.board, input.from);
  if (!piece || piece.color !== state.turn) {
    throw new Error(`Nenhuma peça válida do turno "${state.turn}" em ${input.from}`);
  }

  const move = findLegalMove(state, input);
  if (!move) {
    throw new Error(`Lance ilegal: ${input.from} -> ${input.to}`);
  }

  const prevKey = positionKey(state);
  const nextBoard = applyMoveToBoard(state.board, move);
  const nextTurn = oppositeColor(state.turn);
  const nextCastling = nextCastlingRights(state.castling, move);
  const nextEnPassant = nextEnPassantTarget(move);

  const resetsHalfMove = move.piece.type === 'p' || Boolean(move.captured);
  const nextHalfMoveClock = resetsHalfMove ? 0 : state.halfMoveClock + 1;
  const nextFullMoveNumber =
    state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  const record: MoveRecord = {
    move,
    prevCastling: state.castling,
    prevEnPassant: state.enPassantTarget,
    prevHalfMoveClock: state.halfMoveClock,
    positionKey: prevKey,
  };

  const nextHistory = [...state.history, record];

  const draft: Omit<GameState, 'status'> = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassantTarget: nextEnPassant,
    halfMoveClock: nextHalfMoveClock,
    fullMoveNumber: nextFullMoveNumber,
    history: nextHistory,
  };

  const legalMovesForNextTurn = getLegalMoves(draft as GameState);
  const status = evaluateStatus(draft, legalMovesForNextTurn);

  return { ...draft, status };
}

export function undoMove(state: GameState): GameState {
  if (state.history.length === 0) {
    throw new Error('Não há lances no histórico para desfazer.');
  }

  const last = state.history[state.history.length - 1];
  const remainingHistory = state.history.slice(0, -1);

  // Reconstrói o tabuleiro anterior revertendo o último lance
  const from = squareToCoords(last.move.from);
  const to = squareToCoords(last.move.to);
  const board = state.board.map((row) => [...row]);

  board[from.row][from.col] = last.move.piece;
  board[to.row][to.col] = last.move.isEnPassant ? null : (last.move.captured ?? null);

  if (last.move.isEnPassant) {
    const capturedPawnSquare = squareToCoords(
      coordsToSquare(from.row, to.col)!,
    );
    board[capturedPawnSquare.row][capturedPawnSquare.col] = last.move.captured ?? null;
  }

  if (last.move.isCastling === 'kingside') {
    const rankRow = last.move.piece.color === 'w' ? 7 : 0;
    board[rankRow][7] = board[rankRow][5];
    board[rankRow][5] = null;
  }

  if (last.move.isCastling === 'queenside') {
    const rankRow = last.move.piece.color === 'w' ? 7 : 0;
    board[rankRow][0] = board[rankRow][3];
    board[rankRow][3] = null;
  }

  const prevTurn = oppositeColor(state.turn);
  const prevFullMoveNumber =
    prevTurn === 'b' ? state.fullMoveNumber - 1 : state.fullMoveNumber;

  const draft: Omit<GameState, 'status'> = {
    board,
    turn: prevTurn,
    castling: last.prevCastling,
    enPassantTarget: last.prevEnPassant,
    halfMoveClock: last.prevHalfMoveClock,
    fullMoveNumber: prevFullMoveNumber,
    history: remainingHistory,
  };

  const legalMoves = getLegalMoves(draft as GameState);
  const status = evaluateStatus(draft, legalMoves);

  return { ...draft, status };
}