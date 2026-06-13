import { describe, it, expect } from 'vitest';
import {
  canDeployAt,
  canPaintSolutionAt,
  isEnemyPathPlaceable,
  isEnemySpawnPlaceable,
  isPlayerPlaceable,
  isRiverTile,
  isTileAllowedForBrush,
  PLAYER_SIDE_MIN_Y,
} from '../arena/tilemap';

describe('deploy rules (Clash Royale placement)', () => {
  it('allows placement on own half open grass', () => {
    expect(isPlayerPlaceable(8, 20)).toBe(true);
    expect(isPlayerPlaceable(0, 31)).toBe(true);
    expect(isPlayerPlaceable(17, PLAYER_SIDE_MIN_Y)).toBe(true);
  });

  it('blocks the enemy half', () => {
    expect(isPlayerPlaceable(8, 5)).toBe(false);
    expect(isPlayerPlaceable(3, 14)).toBe(false);
  });

  it('blocks the river rows', () => {
    expect(isPlayerPlaceable(8, 15)).toBe(false);
    expect(isPlayerPlaceable(8, 16)).toBe(false);
  });

  it('blocks player tower footprints', () => {
    expect(isPlayerPlaceable(3, 24)).toBe(false); // left princess
    expect(isPlayerPlaceable(14, 24)).toBe(false); // right princess
    expect(isPlayerPlaceable(8, 30)).toBe(false); // king
    // adjacent tiles remain placeable
    expect(isPlayerPlaceable(5, 24)).toBe(true);
    expect(isPlayerPlaceable(6, 30)).toBe(true);
  });

  it('blocks out-of-bounds tiles', () => {
    expect(canDeployAt(-1, 20)).toBe(false);
    expect(canDeployAt(18, 20)).toBe(false);
    expect(canDeployAt(8, 32)).toBe(false);
  });

  it('lets spells be cast anywhere in bounds', () => {
    expect(canDeployAt(8, 5, { spell: true })).toBe(true);
    expect(canDeployAt(8, 15, { spell: true })).toBe(true);
    expect(canDeployAt(3, 24, { spell: true })).toBe(true);
    expect(canDeployAt(-1, 5, { spell: true })).toBe(false);
  });
});

describe('creator brush rules', () => {
  it('restricts enemy spawn to the top half', () => {
    expect(isEnemySpawnPlaceable(8, 10)).toBe(true);
    expect(isEnemySpawnPlaceable(8, 14)).toBe(true);
    expect(isEnemySpawnPlaceable(8, 15)).toBe(false);
    expect(isEnemySpawnPlaceable(8, 20)).toBe(false);
  });

  it('allows enemy path on bridges but not open river', () => {
    expect(isRiverTile(8, 15)).toBe(true);
    expect(isEnemyPathPlaceable(8, 15)).toBe(false);
    expect(isEnemyPathPlaceable(3, 15)).toBe(true);
    expect(isEnemyPathPlaceable(14, 16)).toBe(true);
    expect(isEnemyPathPlaceable(8, 24)).toBe(true);
  });

  it('paints solutions valid for any card in a mixed hand', () => {
    const types = ['troop', 'spell'] as const;
    expect(canPaintSolutionAt(8, 20, [...types])).toBe(true);
    expect(canPaintSolutionAt(8, 5, [...types])).toBe(true);
    expect(canPaintSolutionAt(8, 15, [...types])).toBe(true);
    expect(canPaintSolutionAt(3, 24, [...types])).toBe(true);
  });

  it('defaults solution painting to troop rules when hand is empty', () => {
    expect(canPaintSolutionAt(8, 20, [])).toBe(true);
    expect(canPaintSolutionAt(8, 5, [])).toBe(false);
  });

  it('maps brush types to placement rules', () => {
    expect(isTileAllowedForBrush(8, 20, 'optimal', ['troop'])).toBe(true);
    expect(isTileAllowedForBrush(8, 5, 'optimal', ['troop'])).toBe(false);
    expect(isTileAllowedForBrush(8, 10, 'enemy-start', [])).toBe(true);
    expect(isTileAllowedForBrush(8, 20, 'enemy-start', [])).toBe(false);
    expect(isTileAllowedForBrush(8, 15, 'enemy-path', [])).toBe(false);
    expect(isTileAllowedForBrush(3, 15, 'enemy-path', [])).toBe(true);
  });
});
