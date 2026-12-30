import type { Board, Color, File, Piece, Rank, Square } from './types';

export const FILES: ReadonlyArray<File> = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS: ReadonlyArray<Rank> = ['1', '2', '3', '4', '5', '6', '7', '8'];

export interface Coords {
  readonly row: number; // 0 = rank 8, 7 = rank 1
  readonly col: number; // 0 = file a, 7 = file h
}

export function squareToCoords(square: Square): Coords {
  const file = square[0] as File;
  const rank = square[1] as Rank;
  const col = FILES.indexOf(file);
  const row = 8 - Number(rank);
  return { row, col };
}

export function coordsToSquare(row: number, col: number): Square | null {
  if (row < 0 || row > 7 || col < 0 || col > 7) return null;
  const file = FILES[col];
  const rank = String(8 - row) as Rank;
  return `${file}${rank}`;
}

export function createEmptyBoard(): Board {
  return Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
}

export function cloneBoard(board: Board): Array<Array<Piece | null>> {
  return board.map((row) => [...row]);
}

export function getPiece(board: Board, square: Square): Piece | null {
  const { row, col } = squareToCoords(square);
  return board[row][col];
}

export function setPiece(board: Board, square: Square, piece: Piece | null): Board {
  const next = cloneBoard(board);
  const { row, col } = squareToCoords(square);
  next[row][col] = piece;
  return next;
}

export function findKing(board: Board, color: Color): Square | null {
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (piece && piece.color === color && piece.type === 'k') {
        return coordsToSquare(row, col);
      }
    }
  }
  return null;
}