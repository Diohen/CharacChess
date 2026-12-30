// src/core/rules.ts
import { cloneBoard, coordsToSquare, findKing, getPiece, squareToCoords } from './board';
const PROMOTION_PIECES = ['q', 'r', 'b', 'n'];
const KNIGHT_OFFSETS = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
];
const KING_OFFSETS = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1], [0, 1],
    [1, -1], [1, 0], [1, 1],
];
const BISHOP_DIRS = [
    [-1, -1], [-1, 1], [1, -1], [1, 1],
];
const ROOK_DIRS = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
];
const QUEEN_DIRS = [
    ...BISHOP_DIRS,
    ...ROOK_DIRS,
];
export function oppositeColor(color) {
    return color === 'w' ? 'b' : 'w';
}
export function isSquareAttacked(board, target, byColor) {
    const { row: tRow, col: tCol } = squareToCoords(target);
    // 1. Peões atacantes (direção inversa à do avanço)
    const pawnRow = byColor === 'w' ? tRow + 1 : tRow - 1;
    for (const dCol of [-1, 1]) {
        const pCol = tCol + dCol;
        if (pawnRow >= 0 && pawnRow < 8 && pCol >= 0 && pCol < 8) {
            const piece = board[pawnRow][pCol];
            if (piece?.color === byColor && piece.type === 'p')
                return true;
        }
    }
    // 2. Cavalos
    for (const [dRow, dCol] of KNIGHT_OFFSETS) {
        const r = tRow + dRow;
        const c = tCol + dCol;
        if (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const piece = board[r][c];
            if (piece?.color === byColor && piece.type === 'n')
                return true;
        }
    }
    // 3. Rei adjacente
    for (const [dRow, dCol] of KING_OFFSETS) {
        const r = tRow + dRow;
        const c = tCol + dCol;
        if (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const piece = board[r][c];
            if (piece?.color === byColor && piece.type === 'k')
                return true;
        }
    }
    // 4. Bispos / Damas (diagonais)
    for (const [dRow, dCol] of BISHOP_DIRS) {
        let r = tRow + dRow;
        let c = tCol + dCol;
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const piece = board[r][c];
            if (piece) {
                if (piece.color === byColor && (piece.type === 'b' || piece.type === 'q')) {
                    return true;
                }
                break;
            }
            r += dRow;
            c += dCol;
        }
    }
    // 5. Torres / Damas (ortogonais)
    for (const [dRow, dCol] of ROOK_DIRS) {
        let r = tRow + dRow;
        let c = tCol + dCol;
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const piece = board[r][c];
            if (piece) {
                if (piece.color === byColor && (piece.type === 'r' || piece.type === 'q')) {
                    return true;
                }
                break;
            }
            r += dRow;
            c += dCol;
        }
    }
    return false;
}
export function isKingInCheck(board, color) {
    const kingSquare = findKing(board, color);
    if (!kingSquare)
        return false;
    return isSquareAttacked(board, kingSquare, oppositeColor(color));
}
function addSlidingMoves(state, from, row, col, dirs, out) {
    const piece = getPiece(state.board, from);
    for (const [dRow, dCol] of dirs) {
        let r = row + dRow;
        let c = col + dCol;
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const to = coordsToSquare(r, c);
            const occupant = state.board[r][c];
            if (!occupant) {
                out.push({ from, to, piece });
            }
            else {
                if (occupant.color !== piece.color) {
                    out.push({ from, to, piece, captured: occupant });
                }
                break;
            }
            r += dRow;
            c += dCol;
        }
    }
}
function addPawnMoves(state, from, row, col, out) {
    const piece = getPiece(state.board, from);
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    const promoRow = piece.color === 'w' ? 0 : 7;
    // Avanço simples
    const r1 = row + dir;
    if (r1 >= 0 && r1 < 8 && !state.board[r1][col]) {
        const to = coordsToSquare(r1, col);
        if (r1 === promoRow) {
            for (const promotion of PROMOTION_PIECES) {
                out.push({ from, to, piece, promotion });
            }
        }
        else {
            out.push({ from, to, piece });
            // Avanço duplo
            const r2 = row + dir * 2;
            if (row === startRow && !state.board[r2][col]) {
                out.push({ from, to: coordsToSquare(r2, col), piece });
            }
        }
    }
    // Capturas diagonais e en passant
    for (const dCol of [-1, 1]) {
        const c = col + dCol;
        if (r1 < 0 || r1 >= 8 || c < 0 || c >= 8)
            continue;
        const to = coordsToSquare(r1, c);
        const target = state.board[r1][c];
        if (target && target.color !== piece.color) {
            if (r1 === promoRow) {
                for (const promotion of PROMOTION_PIECES) {
                    out.push({ from, to, piece, captured: target, promotion });
                }
            }
            else {
                out.push({ from, to, piece, captured: target });
            }
        }
        else if (state.enPassantTarget === to) {
            const capturedPawnSquare = coordsToSquare(row, c);
            const capturedPawn = getPiece(state.board, capturedPawnSquare);
            if (capturedPawn && capturedPawn.color !== piece.color && capturedPawn.type === 'p') {
                out.push({
                    from,
                    to,
                    piece,
                    captured: capturedPawn,
                    isEnPassant: true,
                });
            }
        }
    }
}
function addCastlingMoves(state, color, out) {
    const enemy = oppositeColor(color);
    const rank = color === 'w' ? '1' : '8';
    const kingFrom = `e${rank}`;
    const king = getPiece(state.board, kingFrom);
    if (!king || king.color !== color || king.type !== 'k')
        return;
    if (isSquareAttacked(state.board, kingFrom, enemy))
        return;
    const canKingside = color === 'w' ? state.castling.wK : state.castling.bK;
    const canQueenside = color === 'w' ? state.castling.wQ : state.castling.bQ;
    // Roque menor (O-O)
    if (canKingside) {
        const fSq = `f${rank}`;
        const gSq = `g${rank}`;
        const rookSq = `h${rank}`;
        const rook = getPiece(state.board, rookSq);
        if (rook?.color === color &&
            rook.type === 'r' &&
            !getPiece(state.board, fSq) &&
            !getPiece(state.board, gSq) &&
            !isSquareAttacked(state.board, fSq, enemy) &&
            !isSquareAttacked(state.board, gSq, enemy)) {
            out.push({ from: kingFrom, to: gSq, piece: king, isCastling: 'kingside' });
        }
    }
    // Roque maior (O-O-O)
    if (canQueenside) {
        const dSq = `d${rank}`;
        const cSq = `c${rank}`;
        const bSq = `b${rank}`;
        const rookSq = `a${rank}`;
        const rook = getPiece(state.board, rookSq);
        if (rook?.color === color &&
            rook.type === 'r' &&
            !getPiece(state.board, dSq) &&
            !getPiece(state.board, cSq) &&
            !getPiece(state.board, bSq) &&
            !isSquareAttacked(state.board, dSq, enemy) &&
            !isSquareAttacked(state.board, cSq, enemy)) {
            out.push({ from: kingFrom, to: cSq, piece: king, isCastling: 'queenside' });
        }
    }
}
export function generatePseudoLegalMoves(state, color = state.turn) {
    const moves = [];
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = state.board[row][col];
            if (!piece || piece.color !== color)
                continue;
            const from = coordsToSquare(row, col);
            switch (piece.type) {
                case 'p':
                    addPawnMoves(state, from, row, col, moves);
                    break;
                case 'n':
                    for (const [dRow, dCol] of KNIGHT_OFFSETS) {
                        const to = coordsToSquare(row + dRow, col + dCol);
                        if (!to)
                            continue;
                        const target = getPiece(state.board, to);
                        if (!target || target.color !== color) {
                            moves.push({ from, to, piece, ...(target ? { captured: target } : {}) });
                        }
                    }
                    break;
                case 'b':
                    addSlidingMoves(state, from, row, col, BISHOP_DIRS, moves);
                    break;
                case 'r':
                    addSlidingMoves(state, from, row, col, ROOK_DIRS, moves);
                    break;
                case 'q':
                    addSlidingMoves(state, from, row, col, QUEEN_DIRS, moves);
                    break;
                case 'k':
                    for (const [dRow, dCol] of KING_OFFSETS) {
                        const to = coordsToSquare(row + dRow, col + dCol);
                        if (!to)
                            continue;
                        const target = getPiece(state.board, to);
                        if (!target || target.color !== color) {
                            moves.push({ from, to, piece, ...(target ? { captured: target } : {}) });
                        }
                    }
                    break;
            }
        }
    }
    addCastlingMoves(state, color, moves);
    return moves;
}
export function applyMoveToBoard(board, move) {
    const next = cloneBoard(board);
    const from = squareToCoords(move.from);
    const to = squareToCoords(move.to);
    next[from.row][from.col] = null;
    next[to.row][to.col] = move.promotion
        ? { color: move.piece.color, type: move.promotion }
        : move.piece;
    if (move.isEnPassant) {
        next[from.row][to.col] = null;
    }
    if (move.isCastling === 'kingside') {
        const rookFrom = squareToCoords(move.piece.color === 'w' ? 'h1' : 'h8');
        const rookTo = squareToCoords(move.piece.color === 'w' ? 'f1' : 'f8');
        next[rookTo.row][rookTo.col] = next[rookFrom.row][rookFrom.col];
        next[rookFrom.row][rookFrom.col] = null;
    }
    if (move.isCastling === 'queenside') {
        const rookFrom = squareToCoords(move.piece.color === 'w' ? 'a1' : 'a8');
        const rookTo = squareToCoords(move.piece.color === 'w' ? 'd1' : 'd8');
        next[rookTo.row][rookTo.col] = next[rookFrom.row][rookFrom.col];
        next[rookFrom.row][rookFrom.col] = null;
    }
    return next;
}
export function getLegalMoves(state, color = state.turn) {
    const pseudo = generatePseudoLegalMoves(state, color);
    return pseudo.filter((move) => {
        const nextBoard = applyMoveToBoard(state.board, move);
        return !isKingInCheck(nextBoard, color);
    });
}
