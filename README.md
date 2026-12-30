# CharacChess

A zero-dependency TypeScript chess engine with an interactive ASCII/Unicode CLI, built from first principles with strict type safety and a decoupled core architecture ready for web UI integration.

## Features Implemented

* **Full Chess Rules Engine (`src/core/`):**
  * Legal move generation and validation with self-check filtering.
  * **Special moves:** Kingside and queenside castling (including path-attack checks and right revocation), *en passant* captures, and pawn promotion (defaulting to queen when omitted).
  * **Game states:** Ongoing, check, checkmate (e.g., Scholar's Mate verified), and stalemate detection.
  * **FEN Support:** Full board initialization and serialization via Forsyth-Edwards Notation (`toFen`).
  * **Move History & Undo:** Reversible state management (`undoMove`) preserving castling rights, *en passant* targets, and exact FEN strings.
* **Interactive CLI (`src/cli/`):**
  * Terminal-based Unicode/ASCII board rendering (`src/renderer/asciiRenderer.ts`).
  * Supports UCI move notation (`e2e4`, `e7e8q`, `e1g1`).
  * Built-in commands: `undo`, `fen`, `status`, and `quit`.
* **Self-Contained Production Build:**
  * Type-checked with `tsc --noEmit` and bundled with `esbuild` into a single ESM artifact (`dist/cli/index.js`) compatible with Node.js 22+ without external runtime dependencies or `ERR_MODULE_NOT_FOUND` issues.
* **Unit Test Suite (`tests/`):**
  * Native Node.js test runner (`node:test` + `node:assert/strict`) executed via `tsx`.
  * **7/7 passing tests** covering castling, castling through check, *en passant*, pawn promotion, checkmate, stalemate, and `undoMove` FEN integrity.

## Project Structure

```text
CharacChess/
├── src/
│   ├── core/          # Board representation, move generation, rules, FEN & game engine
│   ├── renderer/      # ASCII/Unicode board renderer
│   └── cli/           # Interactive terminal loop (readline)
├── tests/
│   └── engine.test.ts # Unit tests for engine rules and state integrity
├── tsconfig.json      # Strict TypeScript config for src/
├── tsconfig.test.json # Test scope TypeScript config (rootDir: ".", types: ["node"])
└── package.json       # Scripts, ESM config, and devDependencies

## Prerequisites

- Node.js 22.x or higher
- npm

## Getting Started

```bash
# Install development dependencies
npm install

# Run the CLI directly from TypeScript source
npm run dev
```

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Runs the interactive CLI directly via `tsx`. |
| `npm run test` | Executes the unit test suite (`tests/**/*.test.ts`). |
| `npm run typecheck` | Type-checks `src/` without emitting files. |
| `npm run typecheck:test` | Type-checks both `src/` and `tests/` using `tsconfig.test.json`. |
| `npm run build` | Runs `tsc --noEmit` and bundles the CLI to `dist/cli/index.js` via `esbuild`. |

To run the compiled production bundle:

```bash
npm run build && node dist/cli/index.js
```

## How to Play (CLI)

Enter moves in UCI notation (origin square + destination square, lowercase):

- **Standard move:** `e2e4`, `g1f3`, `d1h5`
- **Castling:** `e1g1` (white kingside), `e1c1` (white queenside), `e8g8` / `e8c8` (black)
- **En passant:** `e5d6`
- **Promotion:** Append `q`, `r`, `b`, or `n` — e.g., `e7e8q` (queen), `e7e8n` (knight)

**Utility commands:** `undo` (revert last move), `fen` (print current FEN), `status` (show turn, move count, and game state), `quit` (exit).