import { describe, it, expect } from 'vitest';
import { validatePuzzleDraft } from '../puzzles/validateDraft';

const validDraft = {
  title: 'Test',
  description: 'Desc',
  hand: ['cannon'],
  enemyStart: { x: 14, y: 10 },
  solutions: { '8,18': 'optimal' as const },
};

describe('validatePuzzleDraft', () => {
  it('accepts a complete draft for preview', () => {
    expect(validatePuzzleDraft(validDraft)).toBeNull();
  });

  it('requires title and description for publish', () => {
    expect(validatePuzzleDraft({ ...validDraft, title: '' }, { requireMeta: true })).toMatch(/Title/);
    expect(validatePuzzleDraft({ ...validDraft, description: '' }, { requireMeta: true })).toMatch(/Description/);
  });

  it('requires hand, spawn, and painted solutions', () => {
    expect(validatePuzzleDraft({ ...validDraft, hand: [] })).toMatch(/hand/);
    expect(validatePuzzleDraft({ ...validDraft, enemyStart: null })).toMatch(/starting coordinate/);
    expect(validatePuzzleDraft({ ...validDraft, solutions: {} })).toMatch(/Solution tile/);
  });
});
