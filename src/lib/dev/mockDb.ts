import { mockPuzzles } from '@/data/mockData';

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getMockPuzzle(id: string) {
  const puzzle = mockPuzzles.find((p) => p.id === id);
  if (!puzzle) return null;

  return {
    id: puzzle.id,
    glickoRating: puzzle.glicko,
    glickoRD: 350.0,
    glickoVolatility: 0.06,
    solutions: puzzle.solutions,
  };
}

export const SANDBOX_USER_STATS = {
  glickoRating: 1500.0,
  glickoRD: 350.0,
  glickoVolatility: 0.06,
};
