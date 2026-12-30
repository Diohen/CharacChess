export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];
export function squareToCoords(square) {
    const file = square[0];
    const rank = square[1];
    const col = FILES.indexOf(file);
    const row = 8 - Number(rank);
    return { row, col };
}
export function coordsToSquare(row, col) {
    if (row < 0 || row > 7 || col < 0 || col > 7)
        return null;
    const file = FILES[col];
    const rank = String(8 - row);
    return `${file}${rank}`;
}
export function createEmptyBoard() {
    return Array.from({ length: 8 }, () => Array(8).fill(null));
}
export function cloneBoard(board) {
    return board.map((row) => [...row]);
}
export function getPiece(board, square) {
    const { row, col } = squareToCoords(square);
    return board[row][col];
}
export function setPiece(board, square, piece) {
    const next = cloneBoard(board);
    const { row, col } = squareToCoords(square);
    next[row][col] = piece;
    return next;
}
export function findKing(board, color) {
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
