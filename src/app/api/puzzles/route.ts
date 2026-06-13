import { NextRequest, NextResponse } from 'next/server';
import { mockPuzzles } from '@/data/mockData';
import { prisma } from '@/lib/prisma';

function mockPuzzlesAsDbRows() {
  return mockPuzzles.map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description,
    difficulty: p.difficulty,
    glickoRating: p.glicko,
    glickoRD: 350.0,
    glickoVolatility: 0.06,
    hand: p.hand,
    enemyTroop: p.enemyTroop,
    solutions: p.solutions,
    hints: p.hints,
    createdAt: new Date().toISOString(),
  }));
}

export async function GET() {
  if (!process.env.DATABASE_URL) {
    console.warn('DATABASE_URL is not set. Returning mock puzzles for local development.');
    return NextResponse.json(mockPuzzlesAsDbRows());
  }

  try {
    const puzzles = await prisma.puzzle.findMany({
      orderBy: { createdAt: 'asc' },
    });
    return NextResponse.json(puzzles);
  } catch (error) {
    console.error('Failed to fetch puzzles:', error);
    if (process.env.NODE_ENV === 'development') {
      console.warn('Database unavailable. Falling back to mock puzzles.');
      return NextResponse.json(mockPuzzlesAsDbRows());
    }
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: 'DATABASE_URL is not configured. Add a PostgreSQL connection string to .env to publish puzzles.' },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const { title, description, difficulty, hand, enemyTroop, solutions, hints } = body;

    if (!title || !description || !difficulty || !hand || !enemyTroop || !solutions || !hints) {
      return NextResponse.json(
        { error: 'Missing required puzzle configuration fields' },
        { status: 400 }
      );
    }

    const puzzle = await prisma.puzzle.create({
      data: {
        title,
        description,
        difficulty,
        glickoRating: 1200.0, // default rating for community submissions
        glickoRD: 350.0,
        glickoVolatility: 0.06,
        hand,
        enemyTroop,
        solutions,
        hints,
      },
    });

    return NextResponse.json(puzzle, { status: 201 });
  } catch (error) {
    console.error('Failed to create community puzzle:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
