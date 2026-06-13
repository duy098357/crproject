import { Puzzle, Position, SolutionQuality } from '@/types/game';

export interface PuzzleDraftInput {
  title: string;
  description: string;
  difficulty: Puzzle['difficulty'];
  hand: string[];
  enemyName: string;
  enemyIcon: string;
  enemyStart: Position;
  enemyPath: Position[];
  solutions: Record<string, SolutionQuality>;
  hints: string[];
}

export function buildDraftPuzzle(draft: PuzzleDraftInput): Puzzle {
  return {
    id: 'preview',
    title: draft.title.trim() || 'Untitled Puzzle',
    description: draft.description.trim() || 'Preview your placement and simulation before publishing.',
    difficulty: draft.difficulty,
    glicko: 1200,
    author: 'You',
    hand: draft.hand,
    enemyTroop: {
      name: draft.enemyName.trim() || 'Enemy',
      icon: draft.enemyIcon.trim() || '👾',
      startPos: draft.enemyStart,
      path: draft.enemyPath,
    },
    solutions: draft.solutions,
    hints: draft.hints,
  };
}
