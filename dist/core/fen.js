import { cloneBoard, createEmptyBoard } from './board';
export const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FEN_TO_PIECE = {
    k: 'k',
    q: 'q',
    r: 'r',
    b: 'b',
    n: 'n',
    p: 'p',
};
function parseBoard(placement) {
    const ranks = placement.split('/');
    if (ranks.length !== 8) {
        throw new Error(`FEN inválido: esperado 8 fileiras, recebido ${ranks.length}`);
    }
    const board = cloneBoard(createEmptyBoard());
    for (let row = 0; row < 8; row++) {
        let col = 0;
        for (const char of ranks[row]) {
            const digit = Number(char);
            if (Number.isInteger(digit) && digit >= 1 && digit <= 8) {
                col += digit;
                continue;
            }
            const lower = char.toLowerCase();
            const type = FEN_TO_PIECE[lower];
            if (!type) {
                throw new Error(`FEN inválido: peça desconhecida "${char}" na linha ${8 - row}`);
            }
            const color = char === lower ? 'b' : 'w';
            if (col > 7) {
                throw new Error(`FEN inválido: excesso de colunas na linha ${8 - row}`);
            }
            board[row][col] = { color, type };
            col++;
        }
        if (col !== 8) {
            throw new Error(`FEN inválido: linha ${8 - row} possui ${col} colunas (esperado 8)`);
        }
    }
    return board;
}
function parseCastling(token) {
    return {
        wK: token.includes('K'),
        wQ: token.includes('Q'),
        bK: token.includes('k'),
        bQ: token.includes('q'),
    };
}
export function parseFen(fen) {
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 4) {
        throw new Error(`FEN inválido: "${fen}"`);
    }
    const [placement, turnToken, castlingToken, enPassantToken, halfMoveToken = '0', fullMoveToken = '1'] = parts;
    if (turnToken !== 'w' && turnToken !== 'b') {
        throw new Error(`FEN inválido: turno "${turnToken}"`);
    }
    return {
        board: parseBoard(placement),
        turn: turnToken,
        castling: parseCastling(castlingToken),
        enPassantTarget: enPassantToken === '-' ? null : enPassantToken,
        halfMoveClock: Number.parseInt(halfMoveToken, 10) || 0,
        fullMoveNumber: Number.parseInt(fullMoveToken, 10) || 1,
        history: [],
        status: 'ongoing',
    };
}
export function toFen(state) {
    const rows = [];
    for (let row = 0; row < 8; row++) {
        let empty = 0;
        let line = '';
        for (let col = 0; col < 8; col++) {
            const piece = state.board[row][col];
            if (!piece) {
                empty++;
                continue;
            }
            if (empty > 0) {
                line += String(empty);
                empty = 0;
            }
            line += piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
        }
        if (empty > 0)
            line += String(empty);
        rows.push(line);
    }
    let castling = '';
    if (state.castling.wK)
        castling += 'K';
    if (state.castling.wQ)
        castling += 'Q';
    if (state.castling.bK)
        castling += 'k';
    if (state.castling.bQ)
        castling += 'q';
    if (!castling)
        castling = '-';
    return [
        rows.join('/'),
        state.turn,
        castling,
        state.enPassantTarget ?? '-',
        state.halfMoveClock,
        state.fullMoveNumber,
    ].join(' ');
}
