/**
 * Shared arena layout constants used by creator and player canvases.
 */
export {
  ARENA_WIDTH,
  ARENA_HEIGHT,
  PLAYER_SIDE_MIN_Y,
  PLAYER_TOWER_FOOTPRINTS,
} from './tilemap';

export const RIVER_ROWS = [15, 16] as const;

export const BRIDGE_COLUMNS = [
  { x0: 3, x1: 4 },
  { x0: 13, x1: 14 },
] as const;

/** Tower anchor positions in tile coordinates (center of tower art). */
export const TOWER_ANCHORS = [
  { x: 3.5, y: 7.5, team: 'red' as const, king: false },
  { x: 14.5, y: 7.5, team: 'red' as const, king: false },
  { x: 8.5, y: 2.5, team: 'red' as const, king: true },
  { x: 3.5, y: 24.5, team: 'blue' as const, king: false },
  { x: 14.5, y: 24.5, team: 'blue' as const, king: false },
  { x: 8.5, y: 29.5, team: 'blue' as const, king: true },
];

export const LANE_X_CENTERS = [3.5, 14.5] as const;
export const BRIDGE_X_POSITIONS = [2.5, 13.5] as const;
