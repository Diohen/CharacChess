import { stdin as input, stdout as output } from 'node:process';
import readline from 'node:readline/promises';
import { createGame, makeMove, undoMove, type MoveInput } from '../core/engine';
import { INITIAL_FEN, toFen } from '../core/fen';
import type { GameState, Square } from '../core/types';
import { renderBoardAscii } from '../renderer/asciiRenderer';

const UCI_MOVE_REGEX = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;

function formatTurn(state: GameState): string {
  return state.turn === 'w' ? 'Brancas (w)' : 'Pretas (b)';
}

function formatStatus(state: GameState): string {
  const labels: Record<GameState['status'], string> = {
    ongoing: 'Em andamento',
    check: 'Xeque',
    checkmate: 'Xeque-mate',
    stalemate: 'Afogamento (empate)',
    draw_fifty_move: 'Empate por regra dos 50 lances',
    draw_insufficient_material: 'Empate por material insuficiente',
    draw_threefold_repetition: 'Empate por repetição tripla',
  };
  return labels[state.status];
}

function printBoardAndInfo(state: GameState): void {
  console.log('\n' + renderBoardAscii(state.board));
  console.log(
    `Turno: ${formatTurn(state)} | Lance: ${state.fullMoveNumber} | Status: ${formatStatus(state)}`,
  );
  console.log(`FEN: ${toFen(state)}`);
}

function parseUciMove(raw: string): MoveInput | null {
  const match = raw.trim().toLowerCase().match(UCI_MOVE_REGEX);
  if (!match) return null;

  const [, from, to, promotion] = match;
  return {
    from: from as Square,
    to: to as Square,
    ...(promotion ? { promotion: promotion as MoveInput['promotion'] } : {}),
  };
}

async function main(): Promise<void> {
  const startFen = process.argv[2] ?? INITIAL_FEN;
  let state = createGame(startFen);

  const rl = readline.createInterface({ input, output });

  console.log('CharacChess CLI — Lances: e2e4, e7e8q | Comandos: fen, undo, status, quit');
  printBoardAndInfo(state);

  try {
    while (true) {
      const line = (await rl.question('\n> ')).trim();
      if (!line) continue;

      const [commandRaw, ...rest] = line.split(/\s+/);
      const command = commandRaw.toLowerCase();

      if (command === 'quit' || command === 'exit') {
        console.log('Encerrando partida.');
        break;
      }

      if (command === 'status') {
        console.log(
          `Status: ${formatStatus(state)} | Turno: ${formatTurn(state)} | Meio-lances: ${state.halfMoveClock} | Histórico: ${state.history.length}`,
        );
        continue;
      }

      if (command === 'fen') {
        const customFen = rest.join(' ').trim();
        if (!customFen) {
          console.log(toFen(state));
          continue;
        }
        try {
          state = createGame(customFen);
          printBoardAndInfo(state);
        } catch (err) {
          console.error(`Erro ao carregar FEN: ${(err as Error).message}`);
        }
        continue;
      }

      if (command === 'undo') {
        try {
          state = undoMove(state);
          printBoardAndInfo(state);
        } catch (err) {
          console.error(`Não foi possível desfazer: ${(err as Error).message}`);
        }
        continue;
      }

      const moveInput = parseUciMove(line);
      if (!moveInput) {
        console.log('Entrada inválida. Use UCI (ex.: e2e4, e7e8q) ou fen [string], undo, status, quit.');
        continue;
      }

      try {
        state = makeMove(state, moveInput);
        printBoardAndInfo(state);
      } catch (err) {
        console.error(`Lance rejeitado: ${(err as Error).message}`);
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