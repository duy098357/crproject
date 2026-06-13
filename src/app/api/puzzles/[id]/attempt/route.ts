import { NextRequest, NextResponse } from 'next/server';
import { getMockPuzzle, isDatabaseConfigured, SANDBOX_USER_STATS } from '@/lib/dev/mockDb';
import { scorePuzzleAttempt } from '@/lib/puzzles/scoreAttempt';
import { prisma } from '@/lib/prisma';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: puzzleId } = await params;
    const body = await request.json();
    const { x, y } = body;

    if (x === undefined || y === undefined) {
      return NextResponse.json({ error: 'Missing x and y coordinates' }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      const puzzle = getMockPuzzle(puzzleId);
      if (!puzzle) {
        return NextResponse.json({ error: 'Puzzle not found' }, { status: 404 });
      }

      const result = scorePuzzleAttempt(puzzle, SANDBOX_USER_STATS, x, y);
      return NextResponse.json({
        quality: result.quality,
        solved: result.solved,
        oldRating: result.oldRating,
        newRating: result.newRating,
        ratingDiff: result.ratingDiff,
        puzzleRating: result.puzzleRating,
        devMode: true,
      });
    }

    let user = await prisma.user.findUnique({
      where: { username: 'sandbox_player' },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          username: 'sandbox_player',
          email: 'sandbox@clashtactics.org',
        },
      });
    }

    const puzzle = await prisma.puzzle.findUnique({
      where: { id: puzzleId },
    });

    if (!puzzle) {
      return NextResponse.json({ error: 'Puzzle not found' }, { status: 404 });
    }

    const result = scorePuzzleAttempt(
      {
        glickoRating: puzzle.glickoRating,
        glickoRD: puzzle.glickoRD,
        glickoVolatility: puzzle.glickoVolatility,
        solutions: puzzle.solutions as Record<string, string>,
      },
      {
        glickoRating: user.glickoRating,
        glickoRD: user.glickoRD,
        glickoVolatility: user.glickoVolatility,
      },
      x,
      y
    );

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          glickoRating: result.newPlayer.rating,
          glickoRD: result.newPlayer.rd,
          glickoVolatility: result.newPlayer.volatility,
        },
      }),
      prisma.puzzle.update({
        where: { id: puzzle.id },
        data: {
          glickoRating: result.newPuzzle.rating,
          glickoRD: result.newPuzzle.rd,
          glickoVolatility: result.newPuzzle.volatility,
        },
      }),
      prisma.attempt.create({
        data: {
          userId: user.id,
          puzzleId: puzzle.id,
          quality: result.quality,
          solved: result.solved,
          oldUserRating: user.glickoRating,
          newUserRating: result.newPlayer.rating,
          oldPuzzleRating: puzzle.glickoRating,
          newPuzzleRating: result.newPuzzle.rating,
        },
      }),
    ]);

    return NextResponse.json({
      quality: result.quality,
      solved: result.solved,
      oldRating: result.oldRating,
      newRating: result.newRating,
      ratingDiff: result.ratingDiff,
      puzzleRating: result.puzzleRating,
    });
  } catch (error) {
    console.error('Failed to submit puzzle attempt:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
