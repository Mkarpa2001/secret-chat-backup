"use client";

import React, { useEffect, useState } from "react";

interface ChessFrontProps {
  onUnlockLogin: () => void;
}

const INITIAL_BOARD: string[][] = [
  ["♜", "♞", "♝", "♛", "♚", "♝", "♞", "♜"],
  ["♟", "♟", "♟", "♟", "♟", "♟", "♟", "♟"],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["♙", "♙", "♙", "♙", "♙", "♙", "♙", "♙"],
  ["♖", "♘", "♗", "♕", "♔", "♗", "♘", "♖"],
];

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

export default function ChessFront({ onUnlockLogin }: ChessFrontProps) {
  const [board, setBoard] = useState<string[][]>(INITIAL_BOARD);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [status, setStatus] = useState(
    "White to move — King's Pawn opening study",
  );
  const [secretStep, setSecretStep] = useState<0 | 1>(0);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "l"
      ) {
        e.preventDefault();
        onUnlockLogin();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onUnlockLogin]);

  function handleSquareClick(r: number, c: number) {
    const coord = `${FILES[c]}${8 - r}`;

    if (!selected) {
      if (!board[r][c]) return;
      setSelected([r, c]);
      setStatus(`Selected ${coord}`);
      return;
    }

    const [sr, sc] = selected;
    if (sr === r && sc === c) {
      setSelected(null);
      return;
    }

    const fromCoord = `${FILES[sc]}${8 - sr}`;
    const next = board.map((row) => [...row]);
    next[r][c] = next[sr][sc];
    next[sr][sc] = "";

    setBoard(next);
    setSelected(null);
    setStatus(`Last move: ${fromCoord} → ${coord}`);

    // Secret sequence: e2 -> e4 (step 0), then e7 -> e5 (step 1)
    if (secretStep === 0 && fromCoord === "e2" && coord === "e4") {
      setSecretStep(1);
    } else if (secretStep === 1 && fromCoord === "e7" && coord === "e5") {
      setSecretStep(0);
      onUnlockLogin();
    } else if (fromCoord === "e2" && coord === "e4") {
      setSecretStep(1);
    } else {
      setSecretStep(0);
    }
  }

  function resetBoard() {
    setBoard(INITIAL_BOARD);
    setSelected(null);
    setSecretStep(0);
    setStatus("Board reset — White to move");
  }

  return (
    <main className="min-h-screen bg-stone-950 text-stone-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              Daily Endgame Notes
            </h1>
            <p className="text-xs text-stone-400">{status}</p>
          </div>
          <button
            type="button"
            onClick={resetBoard}
            className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs"
          >
            Reset
          </button>
        </header>

        <div className="grid grid-cols-8 aspect-square w-full rounded-xl overflow-hidden border border-stone-800 select-none">
          {board.map((row, r) =>
            row.map((piece, c) => {
              const isDark = (r + c) % 2 === 1;
              const isSelected = selected?.[0] === r && selected?.[1] === c;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleSquareClick(r, c)}
                  className={`flex items-center justify-center text-2xl sm:text-3xl transition-colors ${
                    isDark ? "bg-emerald-900/70" : "bg-stone-200 text-stone-950"
                  } ${isSelected ? "ring-2 ring-inset ring-amber-400" : ""}`}
                  aria-label={`${FILES[c]}${8 - r}`}
                >
                  {piece}
                </button>
              );
            }),
          )}
        </div>

        <footer className="text-[11px] text-stone-500 flex items-center justify-between">
          <span>Interactive study board</span>
          <span
            onDoubleClick={onUnlockLogin}
            className="cursor-default"
            title="Notes"
          >
            v1.4
          </span>
        </footer>
      </div>
    </main>
  );
}
