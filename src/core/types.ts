export type Color = 'w' | 'b';

export type PieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';

export type File = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h';
export type Rank = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8';

/** Garante em compile-time apenas casas válidas de 'a1' a 'h8'. */
export type Square = `${File}${Rank}`;

export interface Piece {
  readonly color: Color;
  readonly type: PieceType;
}

/** Matriz 8x8 indexada por [row][col], onde row 0 = rank 8 e row 7 = rank 1. */
export type Board = ReadonlyArray<ReadonlyArray<Piece | null>>;

export interface CastlingRights {
  readonly wK: boolean; // Roque menor branco (O-O)
  readonly wQ: boolean; // Roque maior branco (O-O-O)
  readonly bK: boolean; // Roque menor preto (o-o)
  readonly bQ: boolean; // Roque maior preto (o-o-o)
}

export interface Move {
  readonly from: Square;
  readonly to: Square;
  readonly piece: Piece;
  readonly captured?: Piece;
  readonly promotion?: Exclude<PieceType, 'k' | 'p'>;
  readonly isCastling?: 'kingside' | 'queenside';
  readonly isEnPassant?: boolean;
}

export interface MoveRecord {
  readonly move: Move;
  readonly prevCastling: CastlingRights;
  readonly prevEnPassant: Square | null;
  readonly prevHalfMoveClock: number;
  readonly positionKey: string;
}

export type GameStatus =
  | 'ongoing'
  | 'check'
  | 'checkmate'
  | 'stalemate'
  | 'draw_fifty_move'
  | 'draw_insufficient_material'
  | 'draw_threefold_repetition';

export interface GameState {
  readonly board: Board;
  readonly turn: Color;
  readonly castling: CastlingRights;
  readonly enPassantTarget: Square | null;
  readonly halfMoveClock: number;
  readonly fullMoveNumber: number;
  readonly history: ReadonlyArray<MoveRecord>;
  readonly status: GameStatus;
}