const PIECE_GLYPHS = {
    w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
    b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};
function formatCell(piece, options) {
    if (!piece)
        return '   '; // 3 espaços quando vazia
    const glyph = PIECE_GLYPHS[piece.color][piece.type];
    const suffix = options.forceTextPresentation ? '\uFE0E' : '';
    const padRight = options.padRight ?? ' ';
    return ` ${glyph}${suffix}${padRight}`;
}
export function renderBoardAscii(board, options = {}) {
    const lines = [];
    const topBorder = '   ' + '___ '.repeat(8).trimEnd();
    lines.push(topBorder);
    for (let row = 0; row < 8; row++) {
        const rankLabel = 8 - row;
        const cells = board[row].map((piece) => formatCell(piece, options));
        lines.push(`${rankLabel} |${cells.join('|')}|`);
        lines.push('  |' + '___|'.repeat(8));
    }
    lines.push('    a   b   c   d   e   f   g   h');
    return lines.join('\n');
}
