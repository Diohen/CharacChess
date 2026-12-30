import type { Board, Piece } from '../core/types';

const PIECE_GLYPHS: Record<Piece['color'], Record<Piece['type'], string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

export interface RenderOptions {
  /** Use '\uFE0E' apenas se seu terminal tentar renderizar peças como emojis coloridos. */
  forceTextPresentation?: boolean;
  /** Espaço interno extra à direita se o glifo parecer "colado" no '|'. */
  padRight?: string;
}

function formatCell(piece: Piece | null, options: RenderOptions): string {
  if (!piece) return '   '; // 3 espaços quando vazia

  const glyph = PIECE_GLYPHS[piece.color][piece.type];
  const suffix = options.forceTextPresentation ? '\uFE0E' : '';
  const padRight = options.padRight ?? ' ';

  return ` ${glyph}${suffix}${padRight}`;
}

export function renderBoardAscii(board: Board, options: RenderOptions = {}): string {
  const lines: string[] = [];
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