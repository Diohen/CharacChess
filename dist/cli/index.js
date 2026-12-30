// src/cli/index.ts
import { stdin as input, stdout as output } from "node:process";
import readline from "node:readline/promises";

// src/core/board.ts
var FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
function squareToCoords(square) {
  const file = square[0];
  const rank = square[1];
  const col = FILES.indexOf(file);
  const row = 8 - Number(rank);
  return { row, col };
}
function coordsToSquare(row, col) {
  if (row < 0 || row > 7 || col < 0 || col > 7) return null;
  const file = FILES[col];
  const rank = String(8 - row);
  return `${file}${rank}`;
}
function createEmptyBoard() {
  return Array.from({ length: 8 }, () => Array(8).fill(null));
}
function cloneBoard(board) {
  return board.map((row) => [...row]);
}
function getPiece(board, square) {
  const { row, col } = squareToCoords(square);
  return board[row][col];
}
function findKing(board, color) {
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (piece && piece.color === color && piece.type === "k") {
        return coordsToSquare(row, col);
      }
    }
  }
  return null;
}

// src/core/fen.ts
var INITIAL_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
var FEN_TO_PIECE = {
  k: "k",
  q: "q",
  r: "r",
  b: "b",
  n: "n",
  p: "p"
};
function parseBoard(placement) {
  const ranks = placement.split("/");
  if (ranks.length !== 8) {
    throw new Error(`FEN inv\xE1lido: esperado 8 fileiras, recebido ${ranks.length}`);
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
        throw new Error(`FEN inv\xE1lido: pe\xE7a desconhecida "${char}" na linha ${8 - row}`);
      }
      const color = char === lower ? "b" : "w";
      if (col > 7) {
        throw new Error(`FEN inv\xE1lido: excesso de colunas na linha ${8 - row}`);
      }
      board[row][col] = { color, type };
      col++;
    }
    if (col !== 8) {
      throw new Error(`FEN inv\xE1lido: linha ${8 - row} possui ${col} colunas (esperado 8)`);
    }
  }
  return board;
}
function parseCastling(token) {
  return {
    wK: token.includes("K"),
    wQ: token.includes("Q"),
    bK: token.includes("k"),
    bQ: token.includes("q")
  };
}
function parseFen(fen) {
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4) {
    throw new Error(`FEN inv\xE1lido: "${fen}"`);
  }
  const [placement, turnToken, castlingToken, enPassantToken, halfMoveToken = "0", fullMoveToken = "1"] = parts;
  if (turnToken !== "w" && turnToken !== "b") {
    throw new Error(`FEN inv\xE1lido: turno "${turnToken}"`);
  }
  return {
    board: parseBoard(placement),
    turn: turnToken,
    castling: parseCastling(castlingToken),
    enPassantTarget: enPassantToken === "-" ? null : enPassantToken,
    halfMoveClock: Number.parseInt(halfMoveToken, 10) || 0,
    fullMoveNumber: Number.parseInt(fullMoveToken, 10) || 1,
    history: [],
    status: "ongoing"
  };
}
function toFen(state) {
  const rows = [];
  for (let row = 0; row < 8; row++) {
    let empty = 0;
    let line = "";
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
      line += piece.color === "w" ? piece.type.toUpperCase() : piece.type;
    }
    if (empty > 0) line += String(empty);
    rows.push(line);
  }
  let castling = "";
  if (state.castling.wK) castling += "K";
  if (state.castling.wQ) castling += "Q";
  if (state.castling.bK) castling += "k";
  if (state.castling.bQ) castling += "q";
  if (!castling) castling = "-";
  return [
    rows.join("/"),
    state.turn,
    castling,
    state.enPassantTarget ?? "-",
    state.halfMoveClock,
    state.fullMoveNumber
  ].join(" ");
}

// src/core/rules.ts
var PROMOTION_PIECES = ["q", "r", "b", "n"];
var KNIGHT_OFFSETS = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1]
];
var KING_OFFSETS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1]
];
var BISHOP_DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1]
];
var ROOK_DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1]
];
var QUEEN_DIRS = [
  ...BISHOP_DIRS,
  ...ROOK_DIRS
];
function oppositeColor(color) {
  return color === "w" ? "b" : "w";
}
function isSquareAttacked(board, target, byColor) {
  const { row: tRow, col: tCol } = squareToCoords(target);
  const pawnRow = byColor === "w" ? tRow + 1 : tRow - 1;
  for (const dCol of [-1, 1]) {
    const pCol = tCol + dCol;
    if (pawnRow >= 0 && pawnRow < 8 && pCol >= 0 && pCol < 8) {
      const piece = board[pawnRow][pCol];
      if (piece?.color === byColor && piece.type === "p") return true;
    }
  }
  for (const [dRow, dCol] of KNIGHT_OFFSETS) {
    const r = tRow + dRow;
    const c = tCol + dCol;
    if (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const piece = board[r][c];
      if (piece?.color === byColor && piece.type === "n") return true;
    }
  }
  for (const [dRow, dCol] of KING_OFFSETS) {
    const r = tRow + dRow;
    const c = tCol + dCol;
    if (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const piece = board[r][c];
      if (piece?.color === byColor && piece.type === "k") return true;
    }
  }
  for (const [dRow, dCol] of BISHOP_DIRS) {
    let r = tRow + dRow;
    let c = tCol + dCol;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const piece = board[r][c];
      if (piece) {
        if (piece.color === byColor && (piece.type === "b" || piece.type === "q")) {
          return true;
        }
        break;
      }
      r += dRow;
      c += dCol;
    }
  }
  for (const [dRow, dCol] of ROOK_DIRS) {
    let r = tRow + dRow;
    let c = tCol + dCol;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const piece = board[r][c];
      if (piece) {
        if (piece.color === byColor && (piece.type === "r" || piece.type === "q")) {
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
function isKingInCheck(board, color) {
  const kingSquare = findKing(board, color);
  if (!kingSquare) return false;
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
      } else {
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
  const dir = piece.color === "w" ? -1 : 1;
  const startRow = piece.color === "w" ? 6 : 1;
  const promoRow = piece.color === "w" ? 0 : 7;
  const r1 = row + dir;
  if (r1 >= 0 && r1 < 8 && !state.board[r1][col]) {
    const to = coordsToSquare(r1, col);
    if (r1 === promoRow) {
      for (const promotion of PROMOTION_PIECES) {
        out.push({ from, to, piece, promotion });
      }
    } else {
      out.push({ from, to, piece });
      const r2 = row + dir * 2;
      if (row === startRow && !state.board[r2][col]) {
        out.push({ from, to: coordsToSquare(r2, col), piece });
      }
    }
  }
  for (const dCol of [-1, 1]) {
    const c = col + dCol;
    if (r1 < 0 || r1 >= 8 || c < 0 || c >= 8) continue;
    const to = coordsToSquare(r1, c);
    const target = state.board[r1][c];
    if (target && target.color !== piece.color) {
      if (r1 === promoRow) {
        for (const promotion of PROMOTION_PIECES) {
          out.push({ from, to, piece, captured: target, promotion });
        }
      } else {
        out.push({ from, to, piece, captured: target });
      }
    } else if (state.enPassantTarget === to) {
      const capturedPawnSquare = coordsToSquare(row, c);
      const capturedPawn = getPiece(state.board, capturedPawnSquare);
      if (capturedPawn && capturedPawn.color !== piece.color && capturedPawn.type === "p") {
        out.push({
          from,
          to,
          piece,
          captured: capturedPawn,
          isEnPassant: true
        });
      }
    }
  }
}
function addCastlingMoves(state, color, out) {
  const enemy = oppositeColor(color);
  const rank = color === "w" ? "1" : "8";
  const kingFrom = `e${rank}`;
  const king = getPiece(state.board, kingFrom);
  if (!king || king.color !== color || king.type !== "k") return;
  if (isSquareAttacked(state.board, kingFrom, enemy)) return;
  const canKingside = color === "w" ? state.castling.wK : state.castling.bK;
  const canQueenside = color === "w" ? state.castling.wQ : state.castling.bQ;
  if (canKingside) {
    const fSq = `f${rank}`;
    const gSq = `g${rank}`;
    const rookSq = `h${rank}`;
    const rook = getPiece(state.board, rookSq);
    if (rook?.color === color && rook.type === "r" && !getPiece(state.board, fSq) && !getPiece(state.board, gSq) && !isSquareAttacked(state.board, fSq, enemy) && !isSquareAttacked(state.board, gSq, enemy)) {
      out.push({ from: kingFrom, to: gSq, piece: king, isCastling: "kingside" });
    }
  }
  if (canQueenside) {
    const dSq = `d${rank}`;
    const cSq = `c${rank}`;
    const bSq = `b${rank}`;
    const rookSq = `a${rank}`;
    const rook = getPiece(state.board, rookSq);
    if (rook?.color === color && rook.type === "r" && !getPiece(state.board, dSq) && !getPiece(state.board, cSq) && !getPiece(state.board, bSq) && !isSquareAttacked(state.board, dSq, enemy) && !isSquareAttacked(state.board, cSq, enemy)) {
      out.push({ from: kingFrom, to: cSq, piece: king, isCastling: "queenside" });
    }
  }
}
function generatePseudoLegalMoves(state, color = state.turn) {
  const moves = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = state.board[row][col];
      if (!piece || piece.color !== color) continue;
      const from = coordsToSquare(row, col);
      switch (piece.type) {
        case "p":
          addPawnMoves(state, from, row, col, moves);
          break;
        case "n":
          for (const [dRow, dCol] of KNIGHT_OFFSETS) {
            const to = coordsToSquare(row + dRow, col + dCol);
            if (!to) continue;
            const target = getPiece(state.board, to);
            if (!target || target.color !== color) {
              moves.push({ from, to, piece, ...target ? { captured: target } : {} });
            }
          }
          break;
        case "b":
          addSlidingMoves(state, from, row, col, BISHOP_DIRS, moves);
          break;
        case "r":
          addSlidingMoves(state, from, row, col, ROOK_DIRS, moves);
          break;
        case "q":
          addSlidingMoves(state, from, row, col, QUEEN_DIRS, moves);
          break;
        case "k":
          for (const [dRow, dCol] of KING_OFFSETS) {
            const to = coordsToSquare(row + dRow, col + dCol);
            if (!to) continue;
            const target = getPiece(state.board, to);
            if (!target || target.color !== color) {
              moves.push({ from, to, piece, ...target ? { captured: target } : {} });
            }
          }
          break;
      }
    }
  }
  addCastlingMoves(state, color, moves);
  return moves;
}
function applyMoveToBoard(board, move) {
  const next = cloneBoard(board);
  const from = squareToCoords(move.from);
  const to = squareToCoords(move.to);
  next[from.row][from.col] = null;
  next[to.row][to.col] = move.promotion ? { color: move.piece.color, type: move.promotion } : move.piece;
  if (move.isEnPassant) {
    next[from.row][to.col] = null;
  }
  if (move.isCastling === "kingside") {
    const rookFrom = squareToCoords(move.piece.color === "w" ? "h1" : "h8");
    const rookTo = squareToCoords(move.piece.color === "w" ? "f1" : "f8");
    next[rookTo.row][rookTo.col] = next[rookFrom.row][rookFrom.col];
    next[rookFrom.row][rookFrom.col] = null;
  }
  if (move.isCastling === "queenside") {
    const rookFrom = squareToCoords(move.piece.color === "w" ? "a1" : "a8");
    const rookTo = squareToCoords(move.piece.color === "w" ? "d1" : "d8");
    next[rookTo.row][rookTo.col] = next[rookFrom.row][rookFrom.col];
    next[rookFrom.row][rookFrom.col] = null;
  }
  return next;
}
function getLegalMoves(state, color = state.turn) {
  const pseudo = generatePseudoLegalMoves(state, color);
  return pseudo.filter((move) => {
    const nextBoard = applyMoveToBoard(state.board, move);
    return !isKingInCheck(nextBoard, color);
  });
}

// src/core/engine.ts
function positionKey(state) {
  return toFen(state).split(" ").slice(0, 4).join(" ");
}
function isInsufficientMaterial(board) {
  const minorOrMajor = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (!piece || piece.type === "k") continue;
      if (piece.type === "q" || piece.type === "r" || piece.type === "p") {
        return false;
      }
      minorOrMajor.push({
        color: piece.color,
        type: piece.type,
        sqColor: (row + col) % 2
      });
    }
  }
  if (minorOrMajor.length === 0) return true;
  if (minorOrMajor.length === 1) return true;
  if (minorOrMajor.length === 2 && minorOrMajor[0].type === "b" && minorOrMajor[1].type === "b" && minorOrMajor[0].color !== minorOrMajor[1].color && minorOrMajor[0].sqColor === minorOrMajor[1].sqColor) {
    return true;
  }
  return false;
}
function nextCastlingRights(current, move) {
  let { wK, wQ, bK, bQ } = current;
  if (move.piece.type === "k") {
    if (move.piece.color === "w") {
      wK = false;
      wQ = false;
    } else {
      bK = false;
      bQ = false;
    }
  }
  if (move.from === "a1" || move.to === "a1") wQ = false;
  if (move.from === "h1" || move.to === "h1") wK = false;
  if (move.from === "a8" || move.to === "a8") bQ = false;
  if (move.from === "h8" || move.to === "h8") bK = false;
  return { wK, wQ, bK, bQ };
}
function nextEnPassantTarget(move) {
  if (move.piece.type !== "p") return null;
  const from = squareToCoords(move.from);
  const to = squareToCoords(move.to);
  if (Math.abs(to.row - from.row) !== 2) return null;
  const midRow = (from.row + to.row) / 2;
  return coordsToSquare(midRow, from.col);
}
function countRepetitions(history, currentKey) {
  let count = 1;
  for (const record of history) {
    if (record.positionKey === currentKey) {
      count++;
    }
  }
  return count;
}
function evaluateStatus(nextStateWithoutStatus, legalMovesForNextTurn) {
  const inCheck = isKingInCheck(nextStateWithoutStatus.board, nextStateWithoutStatus.turn);
  if (legalMovesForNextTurn.length === 0) {
    return inCheck ? "checkmate" : "stalemate";
  }
  if (isInsufficientMaterial(nextStateWithoutStatus.board)) {
    return "draw_insufficient_material";
  }
  if (nextStateWithoutStatus.halfMoveClock >= 100) {
    return "draw_fifty_move";
  }
  const key = positionKey(nextStateWithoutStatus);
  if (countRepetitions(nextStateWithoutStatus.history, key) >= 3) {
    return "draw_threefold_repetition";
  }
  return inCheck ? "check" : "ongoing";
}
function createGame(fen = INITIAL_FEN) {
  const parsed = parseFen(fen);
  const legalMoves = getLegalMoves(parsed);
  const status = evaluateStatus(parsed, legalMoves);
  return { ...parsed, status };
}
function findLegalMove(state, input2) {
  const legalMoves = getLegalMoves(state);
  const desiredPromotion = input2.promotion ?? "q";
  return legalMoves.find((move) => {
    if (move.from !== input2.from || move.to !== input2.to) {
      return false;
    }
    if (move.promotion) {
      return move.promotion === desiredPromotion;
    }
    return input2.promotion === void 0;
  });
}
function makeMove(state, input2) {
  const terminalStatuses = [
    "checkmate",
    "stalemate",
    "draw_fifty_move",
    "draw_insufficient_material",
    "draw_threefold_repetition"
  ];
  if (terminalStatuses.includes(state.status)) {
    throw new Error(`Partida j\xE1 encerrada com status: ${state.status}`);
  }
  const piece = getPiece(state.board, input2.from);
  if (!piece || piece.color !== state.turn) {
    throw new Error(`Nenhuma pe\xE7a v\xE1lida do turno "${state.turn}" em ${input2.from}`);
  }
  const move = findLegalMove(state, input2);
  if (!move) {
    throw new Error(`Lance ilegal: ${input2.from} -> ${input2.to}`);
  }
  const prevKey = positionKey(state);
  const nextBoard = applyMoveToBoard(state.board, move);
  const nextTurn = oppositeColor(state.turn);
  const nextCastling = nextCastlingRights(state.castling, move);
  const nextEnPassant = nextEnPassantTarget(move);
  const resetsHalfMove = move.piece.type === "p" || Boolean(move.captured);
  const nextHalfMoveClock = resetsHalfMove ? 0 : state.halfMoveClock + 1;
  const nextFullMoveNumber = state.turn === "b" ? state.fullMoveNumber + 1 : state.fullMoveNumber;
  const record = {
    move,
    prevCastling: state.castling,
    prevEnPassant: state.enPassantTarget,
    prevHalfMoveClock: state.halfMoveClock,
    positionKey: prevKey
  };
  const nextHistory = [...state.history, record];
  const draft = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassantTarget: nextEnPassant,
    halfMoveClock: nextHalfMoveClock,
    fullMoveNumber: nextFullMoveNumber,
    history: nextHistory
  };
  const legalMovesForNextTurn = getLegalMoves(draft);
  const status = evaluateStatus(draft, legalMovesForNextTurn);
  return { ...draft, status };
}
function undoMove(state) {
  if (state.history.length === 0) {
    throw new Error("N\xE3o h\xE1 lances no hist\xF3rico para desfazer.");
  }
  const last = state.history[state.history.length - 1];
  const remainingHistory = state.history.slice(0, -1);
  const from = squareToCoords(last.move.from);
  const to = squareToCoords(last.move.to);
  const board = state.board.map((row) => [...row]);
  board[from.row][from.col] = last.move.piece;
  board[to.row][to.col] = last.move.isEnPassant ? null : last.move.captured ?? null;
  if (last.move.isEnPassant) {
    const capturedPawnSquare = squareToCoords(
      coordsToSquare(from.row, to.col)
    );
    board[capturedPawnSquare.row][capturedPawnSquare.col] = last.move.captured ?? null;
  }
  if (last.move.isCastling === "kingside") {
    const rankRow = last.move.piece.color === "w" ? 7 : 0;
    board[rankRow][7] = board[rankRow][5];
    board[rankRow][5] = null;
  }
  if (last.move.isCastling === "queenside") {
    const rankRow = last.move.piece.color === "w" ? 7 : 0;
    board[rankRow][0] = board[rankRow][3];
    board[rankRow][3] = null;
  }
  const prevTurn = oppositeColor(state.turn);
  const prevFullMoveNumber = prevTurn === "b" ? state.fullMoveNumber - 1 : state.fullMoveNumber;
  const draft = {
    board,
    turn: prevTurn,
    castling: last.prevCastling,
    enPassantTarget: last.prevEnPassant,
    halfMoveClock: last.prevHalfMoveClock,
    fullMoveNumber: prevFullMoveNumber,
    history: remainingHistory
  };
  const legalMoves = getLegalMoves(draft);
  const status = evaluateStatus(draft, legalMoves);
  return { ...draft, status };
}

// src/renderer/asciiRenderer.ts
var PIECE_GLYPHS = {
  w: { k: "\u2654", q: "\u2655", r: "\u2656", b: "\u2657", n: "\u2658", p: "\u2659" },
  b: { k: "\u265A", q: "\u265B", r: "\u265C", b: "\u265D", n: "\u265E", p: "\u265F" }
};
function formatCell(piece, options) {
  if (!piece) return "   ";
  const glyph = PIECE_GLYPHS[piece.color][piece.type];
  const suffix = options.forceTextPresentation ? "\uFE0E" : "";
  const padRight = options.padRight ?? " ";
  return ` ${glyph}${suffix}${padRight}`;
}
function renderBoardAscii(board, options = {}) {
  const lines = [];
  const topBorder = "   " + "___ ".repeat(8).trimEnd();
  lines.push(topBorder);
  for (let row = 0; row < 8; row++) {
    const rankLabel = 8 - row;
    const cells = board[row].map((piece) => formatCell(piece, options));
    lines.push(`${rankLabel} |${cells.join("|")}|`);
    lines.push("  |" + "___|".repeat(8));
  }
  lines.push("    a   b   c   d   e   f   g   h");
  return lines.join("\n");
}

// src/cli/index.ts
var UCI_MOVE_REGEX = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;
function formatTurn(state) {
  return state.turn === "w" ? "Brancas (w)" : "Pretas (b)";
}
function formatStatus(state) {
  const labels = {
    ongoing: "Em andamento",
    check: "Xeque",
    checkmate: "Xeque-mate",
    stalemate: "Afogamento (empate)",
    draw_fifty_move: "Empate por regra dos 50 lances",
    draw_insufficient_material: "Empate por material insuficiente",
    draw_threefold_repetition: "Empate por repeti\xE7\xE3o tripla"
  };
  return labels[state.status];
}
function printBoardAndInfo(state) {
  console.log("\n" + renderBoardAscii(state.board));
  console.log(
    `Turno: ${formatTurn(state)} | Lance: ${state.fullMoveNumber} | Status: ${formatStatus(state)}`
  );
  console.log(`FEN: ${toFen(state)}`);
}
function parseUciMove(raw) {
  const match = raw.trim().toLowerCase().match(UCI_MOVE_REGEX);
  if (!match) return null;
  const [, from, to, promotion] = match;
  return {
    from,
    to,
    ...promotion ? { promotion } : {}
  };
}
async function main() {
  const startFen = process.argv[2] ?? INITIAL_FEN;
  let state = createGame(startFen);
  const rl = readline.createInterface({ input, output });
  console.log("CharacChess CLI \u2014 Lances: e2e4, e7e8q | Comandos: fen, undo, status, quit");
  printBoardAndInfo(state);
  try {
    while (true) {
      const line = (await rl.question("\n> ")).trim();
      if (!line) continue;
      const [commandRaw, ...rest] = line.split(/\s+/);
      const command = commandRaw.toLowerCase();
      if (command === "quit" || command === "exit") {
        console.log("Encerrando partida.");
        break;
      }
      if (command === "status") {
        console.log(
          `Status: ${formatStatus(state)} | Turno: ${formatTurn(state)} | Meio-lances: ${state.halfMoveClock} | Hist\xF3rico: ${state.history.length}`
        );
        continue;
      }
      if (command === "fen") {
        const customFen = rest.join(" ").trim();
        if (!customFen) {
          console.log(toFen(state));
          continue;
        }
        try {
          state = createGame(customFen);
          printBoardAndInfo(state);
        } catch (err) {
          console.error(`Erro ao carregar FEN: ${err.message}`);
        }
        continue;
      }
      if (command === "undo") {
        try {
          state = undoMove(state);
          printBoardAndInfo(state);
        } catch (err) {
          console.error(`N\xE3o foi poss\xEDvel desfazer: ${err.message}`);
        }
        continue;
      }
      const moveInput = parseUciMove(line);
      if (!moveInput) {
        console.log("Entrada inv\xE1lida. Use UCI (ex.: e2e4, e7e8q) ou fen [string], undo, status, quit.");
        continue;
      }
      try {
        state = makeMove(state, moveInput);
        printBoardAndInfo(state);
      } catch (err) {
        console.error(`Lance rejeitado: ${err.message}`);
      }
    }
  } finally {
    rl.close();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
