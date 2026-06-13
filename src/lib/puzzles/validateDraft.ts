import { Position, SolutionQuality } from '@/types/game';

export interface PuzzleDraftInput {
  title: string;
  description: string;
  hand: string[];
  enemyStart: Position | null;
  solutions: Record<string, SolutionQuality>;
}

export function validatePuzzleDraft(
  draft: PuzzleDraftInput,
  opts: { requireMeta?: boolean } = {}
): string | null {
  const { requireMeta = false } = opts;

  if (requireMeta && !draft.title.trim()) {
    return 'Please provide a Title.';
  }
  if (requireMeta && !draft.description.trim()) {
    return 'Please provide a Description.';
  }
  if (draft.hand.length === 0) {
    return 'Please select at least one card for your deck hand.';
  }
  if (!draft.enemyStart) {
    return 'Please set the starting coordinate for the enemy troop on the arena.';
  }
  if (Object.keys(draft.solutions).length === 0) {
    return 'Please paint at least one Solution tile (Green/Blue/Yellow) on the arena.';
  }
  return null;
}
