'use client';

import React, { useEffect } from 'react';
import { Puzzle } from '@/types/game';
import PuzzleViewer from './PuzzleViewer';
import { X, Eye } from 'lucide-react';

interface PuzzlePreviewModalProps {
  puzzle: Puzzle;
  onClose: () => void;
}

export default function PuzzlePreviewModal({ puzzle, onClose }: PuzzlePreviewModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative my-4 w-full max-w-6xl rounded-2xl border border-white/10 bg-[#0a0a12] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-elixir" />
            <span className="text-sm font-bold text-white">Preview Mode</span>
            <span className="rounded-full border border-elixir/30 bg-elixir/10 px-2 py-0.5 text-[10px] font-semibold text-elixir">
              Not saved
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 p-2 text-gray-400 transition-colors hover:bg-white/5 hover:text-white"
            aria-label="Close preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="border-b border-white/5 px-4 py-2 text-[11px] text-gray-400 sm:px-6">
          Place a card, run the simulation, and check your painted solution tiles. Ratings are simulated locally.
        </p>

        <div className="p-2 sm:p-4">
          <PuzzleViewer puzzle={puzzle} previewMode />
        </div>
      </div>
    </div>
  );
}
