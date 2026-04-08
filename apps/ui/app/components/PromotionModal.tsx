"use client";

import PieceIcon from "./PieceIcon";

interface PromotionModalProps {
  isWhite: boolean;
  onSelect: (piece: 'q' | 'r' | 'b' | 'n') => void;
  onCancel: () => void;
}

const pieces: Array<{ type: 'q' | 'r' | 'b' | 'n'; name: string }> = [
  { type: 'q', name: 'Queen' },
  { type: 'r', name: 'Rook' },
  { type: 'b', name: 'Bishop' },
  { type: 'n', name: 'Knight' },
];

export default function PromotionModal({ isWhite, onSelect, onCancel }: PromotionModalProps) {
  return (
    <div className="fixed inset-0 bg-zinc-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gradient-to-br from-stone-900/90 to-zinc-900/90 backdrop-blur-xl rounded-3xl p-8 w-full max-w-md shadow-2xl border-2 border-amber-600/30 text-center space-y-6">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-amber-100">Pawn Promotion!</h2>
          <p className="text-stone-300 text-sm">
            Choose a piece to promote your pawn to
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {pieces.map((piece) => (
            <button
              key={piece.type}
              onClick={() => onSelect(piece.type)}
              className="group relative bg-stone-800/50 hover:bg-amber-700/30 border-2 border-amber-700/30 hover:border-amber-500/60 rounded-2xl p-6 transition-all duration-300 hover:scale-105 hover:shadow-lg"
            >
              <div className="text-6xl mb-2 group-hover:scale-110 transition-transform">
                <PieceIcon piece={isWhite ? piece.type.toUpperCase() : piece.type} />
              </div>
              <div className="text-amber-200 font-semibold text-sm group-hover:text-amber-100">
                {piece.name}
              </div>
            </button>
          ))}
        </div>

        <button
          onClick={onCancel}
          className="w-full py-3 bg-stone-700/60 hover:bg-stone-600/70 rounded-2xl text-stone-200 font-semibold transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
