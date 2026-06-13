import { SolutionQuality } from '@/types/game';
import { updateRatings, GlickoRating } from '@/lib/glicko';

interface RatedEntity {
  glickoRating: number;
  glickoRD: number;
  glickoVolatility: number;
}

export function scorePuzzleAttempt(
  puzzle: RatedEntity & { solutions: Record<string, SolutionQuality | string> },
  user: RatedEntity,
  x: number,
  y: number
) {
  const coordKey = `${x},${y}`;
  const quality: SolutionQuality | 'bad' = (puzzle.solutions[coordKey] as SolutionQuality) || 'bad';

  let score = 0.0;
  if (quality === 'optimal') score = 1.0;
  else if (quality === 'good') score = 0.75;
  else if (quality === 'acceptable') score = 0.5;

  const solved = quality !== 'bad';

  const playerStats: GlickoRating = {
    rating: user.glickoRating,
    rd: user.glickoRD,
    volatility: user.glickoVolatility,
  };

  const puzzleStats: GlickoRating = {
    rating: puzzle.glickoRating,
    rd: puzzle.glickoRD,
    volatility: puzzle.glickoVolatility,
  };

  const { player: newPlayer, opponent: newPuzzle } = updateRatings(
    playerStats,
    puzzleStats,
    score
  );

  const ratingDiff = Math.round(newPlayer.rating - user.glickoRating);

  return {
    quality,
    solved,
    oldRating: Math.round(user.glickoRating),
    newRating: Math.round(newPlayer.rating),
    ratingDiff,
    puzzleRating: Math.round(newPuzzle.rating),
    newPlayer,
    newPuzzle,
  };
}
