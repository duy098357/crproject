'use client';

import { useEffect, useRef, useCallback } from 'react';
import { Application, Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { Position, SolutionQuality } from '@/types/game';
import { isTileAllowedForBrush } from '@/lib/arena/tilemap';

const GRID_W = 18;
const GRID_H = 32;

const TOWER_SPRITES = {
  red_king:      '/assets/sc/building_tower_out/building_tower_sprite_201.png',
  blue_king:     '/assets/sc/building_tower_out/building_tower_sprite_203.png',
  red_princess:  '/assets/sc/building_tower_out/building_tower_sprite_199.png',
  blue_princess: '/assets/sc/building_tower_out/building_tower_sprite_200.png',
};

const STATIC_TOWERS = [
  { id: 'opp_l_tower',    x: 3.5,  y: 7.5,  team: 'red'  as const, king: false },
  { id: 'opp_r_tower',    x: 14.5, y: 7.5,  team: 'red'  as const, king: false },
  { id: 'opp_k_tower',    x: 8.5,  y: 2.5,  team: 'red'  as const, king: true  },
  { id: 'player_l_tower', x: 3.5,  y: 24.5, team: 'blue' as const, king: false },
  { id: 'player_r_tower', x: 14.5, y: 24.5, team: 'blue' as const, king: false },
  { id: 'player_k_tower', x: 8.5,  y: 29.5, team: 'blue' as const, king: true  },
];

const QUALITY_COLORS = {
  optimal:    { fill: 0x22c55e, alpha: 0.28, line: 0x22c55e },
  good:       { fill: 0x3b82f6, alpha: 0.28, line: 0x3b82f6 },
  acceptable: { fill: 0xeab308, alpha: 0.28, line: 0xeab308 },
};

const BRUSH_COLORS: Record<string, number> = {
  optimal:    0x22c55e,
  good:       0x3b82f6,
  acceptable: 0xeab308,
  clear:      0xef4444,
  'enemy-start': 0xffd700,
  'enemy-path':  0xffd700,
};

type BrushType = 'optimal' | 'good' | 'acceptable' | 'clear' | 'enemy-start' | 'enemy-path';

export interface CreatorCanvasProps {
  brushType: BrushType;
  handCardTypes: Array<'troop' | 'building' | 'spell'>;
  solutions: Record<string, SolutionQuality>;
  onUpdateSolutions: (solutions: Record<string, SolutionQuality>) => void;
  enemyStart: Position | null;
  onUpdateEnemyStart: (pos: Position | null) => void;
  enemyPath: Position[];
  onUpdateEnemyPath: (path: Position[]) => void;
  onStrokeBegin?: () => void;
}

export default function CreatorCanvas({
  brushType,
  handCardTypes,
  solutions,
  onUpdateSolutions,
  enemyStart,
  onUpdateEnemyStart,
  enemyPath,
  onUpdateEnemyPath,
  onStrokeBegin,
}: CreatorCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // Keep latest props accessible inside the Pixi ticker without re-initing.
  const propsRef = useRef({ brushType, handCardTypes, solutions, onUpdateSolutions, enemyStart, onUpdateEnemyStart, enemyPath, onUpdateEnemyPath, onStrokeBegin });
  useEffect(() => {
    propsRef.current = { brushType, handCardTypes, solutions, onUpdateSolutions, enemyStart, onUpdateEnemyStart, enemyPath, onUpdateEnemyPath, onStrokeBegin };
  });

  const hoverRef  = useRef<Position | null>(null);
  const invalidRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const isDrawingRef = useRef(false);

  const isAllowed = useCallback((tile: Position) => {
    const p = propsRef.current;
    return isTileAllowedForBrush(tile.x, tile.y, p.brushType, p.handCardTypes);
  }, []);

  const applyBrush = useCallback((tile: Position) => {
    const p = propsRef.current;
    if (!isAllowed(tile)) {
      invalidRef.current = { x: tile.x, y: tile.y, at: performance.now() };
      return;
    }
    const key = `${tile.x},${tile.y}`;
    if (p.brushType === 'optimal' || p.brushType === 'good' || p.brushType === 'acceptable') {
      p.onUpdateSolutions({ ...p.solutions, [key]: p.brushType });
    } else if (p.brushType === 'clear') {
      const next = { ...p.solutions };
      delete next[key];
      p.onUpdateSolutions(next);
    } else if (p.brushType === 'enemy-start') {
      p.onUpdateEnemyStart(tile);
      p.onUpdateEnemyPath([]);
    } else if (p.brushType === 'enemy-path') {
      if (!p.enemyStart) {
        invalidRef.current = { x: tile.x, y: tile.y, at: performance.now() };
        return;
      }
      const last = p.enemyPath[p.enemyPath.length - 1] ?? p.enemyStart;
      if (last.x !== tile.x || last.y !== tile.y) {
        p.onUpdateEnemyPath([...p.enemyPath, tile]);
      }
    }
  }, [isAllowed]);

  const removeLastPathNode = useCallback(() => {
    const p = propsRef.current;
    if (p.enemyPath.length > 0) p.onUpdateEnemyPath(p.enemyPath.slice(0, -1));
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    let destroyed = false;
    let resizeObserver: ResizeObserver | null = null;
    const app = new Application();

    let tw = 0;
    let th = 0;

    const layers = {
      root:    new Container(),
      bg:      new Graphics(),
      water:   new Graphics(),
      towers:  new Container(),
      overlay: new Graphics(),
      ui:      new Graphics(),
    };

    const texCache = new Map<string, Texture | 'loading' | 'failed'>();
    const towerSprites: Array<{ spr: Sprite; tw_ref: number }> = [];

    function getTexture(url: string): Texture | null {
      const cached = texCache.get(url);
      if (cached instanceof Texture) return cached;
      if (cached) return null;
      texCache.set(url, 'loading');
      Assets.load<Texture>({ src: url, parser: 'loadTextures' })
        .then((t) => texCache.set(url, t))
        .catch(() => texCache.set(url, 'failed'));
      return null;
    }

    function buildBackground() {
      const g = layers.bg;
      const w = GRID_W * tw;
      const h = GRID_H * th;
      g.clear();

      // Grass checkerboard
      for (let i = 0; i < GRID_W; i++) {
        for (let j = 0; j < GRID_H; j++) {
          if (j === 15 || j === 16) continue;
          g.rect(i * tw, j * th, tw + 0.5, th + 0.5).fill((i + j) % 2 === 0 ? 0x65a30d : 0x4d7c0f);
        }
      }
      // Grass blade details
      for (let i = 0; i < GRID_W; i++) {
        for (let j = 0; j < GRID_H; j++) {
          if (j === 15 || j === 16) continue;
          if ((i * 3 + j * 7) % 11 === 0) {
            g.moveTo((i + 0.3) * tw, (j + 0.7) * th)
              .lineTo((i + 0.4) * tw, (j + 0.4) * th)
              .lineTo((i + 0.5) * tw, (j + 0.8) * th)
              .stroke({ width: 1, color: 0xffffff, alpha: 0.12 });
          }
        }
      }
      // Dirt lanes
      const drawLane = (xc: number) => {
        g.rect((xc - 0.7) * tw, 0, 1.4 * tw, h).fill(0xd97706);
        g.rect((xc - 0.9) * tw, 0, 0.2 * tw, h).fill({ color: 0x000000, alpha: 0.1 });
        g.rect((xc + 0.7) * tw, 0, 0.2 * tw, h).fill({ color: 0x000000, alpha: 0.1 });
        g.rect((xc - 0.7) * tw, 0, 0.25 * tw, h).fill({ color: 0x9a3412, alpha: 0.45 });
        g.rect((xc + 0.45) * tw, 0, 0.25 * tw, h).fill({ color: 0x9a3412, alpha: 0.45 });
      };
      drawLane(3.5);
      drawLane(14.5);
      // Side forests
      g.rect(0, 0, 1.5 * tw, h).fill(0x14532d);
      g.rect(w - 1.5 * tw, 0, 1.5 * tw, h).fill(0x14532d);
      for (let y = 0; y < h + 24; y += 22) {
        const c1 = y % 3 === 0 ? 0x15803d : y % 3 === 1 ? 0x166534 : 0x14532d;
        const c2 = y % 3 === 0 ? 0x166534 : y % 3 === 1 ? 0x15803d : 0x14532d;
        g.circle(0.5 * tw + (y % 5), y, tw * 0.9).fill(c1);
        g.circle(w - 0.5 * tw - (y % 5), y, tw * 0.9).fill(c2);
      }
      // River
      g.rect(1.5 * tw, 15 * th, w - 3 * tw, 2 * th).fill(0x075985);
      g.rect(1.5 * tw, 15.45 * th, w - 3 * tw, 1.1 * th).fill(0x0c3a5e);
      g.rect(1.5 * tw, 15.75 * th, w - 3 * tw, 0.5 * th).fill(0x0b2b47);
      // Tower pads
      const drawTowerPad = (cx: number, cy: number, span: number) => {
        const x0 = (cx - span / 2) * tw;
        const y0 = (cy - span / 2) * th;
        const wp = span * tw;
        const hp = span * th;
        g.roundRect(x0 - 3, y0 + 3, wp + 6, hp + 4, 10).fill({ color: 0x000000, alpha: 0.18 });
        g.roundRect(x0, y0, wp, hp, 8).fill(0xb5ab94);
        g.roundRect(x0, y0, wp, hp, 8).stroke({ width: 2, color: 0x6b6353, alpha: 0.9 });
        g.roundRect(x0 + 2, y0 + 2, wp - 4, hp * 0.45, 6).fill({ color: 0xffffff, alpha: 0.10 });
        g.roundRect(x0 + 2, y0 + hp * 0.6, wp - 4, hp * 0.4 - 2, 6).fill({ color: 0x000000, alpha: 0.10 });
        for (let k = 1; k < span; k++) {
          g.moveTo(x0 + (k / span) * wp, y0 + 3).lineTo(x0 + (k / span) * wp, y0 + hp - 3).stroke({ width: 1, color: 0x6b6353, alpha: 0.35 });
          g.moveTo(x0 + 3, y0 + (k / span) * hp).lineTo(x0 + wp - 3, y0 + (k / span) * hp).stroke({ width: 1, color: 0x6b6353, alpha: 0.35 });
        }
      };
      STATIC_TOWERS.forEach((t) => drawTowerPad(t.x, t.y, t.king ? 4.2 : 3.2));
      // Bridges
      const drawBridge = (bx: number) => {
        g.rect(bx * tw, 14.6 * th, 2 * tw, 2.8 * th).fill(0x7c2d12);
        const ph = (2.8 * th) / 6;
        for (let p = 0; p <= 6; p++) {
          g.moveTo(bx * tw, 14.6 * th + p * ph).lineTo((bx + 2) * tw, 14.6 * th + p * ph).stroke({ width: 2, color: 0x431407 });
        }
        g.rect(bx * tw, 14.6 * th, 0.15 * tw, 2.8 * th).fill(0x451a03);
        g.rect((bx + 1.85) * tw, 14.6 * th, 0.15 * tw, 2.8 * th).fill(0x451a03);
      };
      drawBridge(2.5);
      drawBridge(13.5);
      // Subtle grid
      for (let x = 0; x <= GRID_W; x++) {
        g.moveTo(x * tw, 0).lineTo(x * tw, GRID_H * th).stroke({ width: 0.5, color: 0xffffff, alpha: 0.07 });
      }
      for (let y = 0; y <= GRID_H; y++) {
        g.moveTo(0, y * th).lineTo(GRID_W * tw, y * th).stroke({ width: 0.5, color: 0xffffff, alpha: 0.07 });
      }
    }

    function buildTowerSprites() {
      layers.towers.removeChildren();
      towerSprites.length = 0;
      STATIC_TOWERS.forEach((t) => {
        const key = `${t.team}_${t.king ? 'king' : 'princess'}` as keyof typeof TOWER_SPRITES;
        const url = TOWER_SPRITES[key];
        const tex = getTexture(url);
        const size = tw * (t.king ? 4.5 : 3.5);
        if (tex) {
          const spr = new Sprite(tex);
          spr.anchor.set(0.5, 0.55);
          spr.width = size;
          spr.height = size * (t.king ? 1.2 : 1.1);
          spr.x = t.x * tw;
          spr.y = t.y * th;
          layers.towers.addChild(spr);
          towerSprites.push({ spr, tw_ref: tw });
        }
      });
    }

    function drawWater(t: number) {
      const g = layers.water;
      const w = GRID_W * tw;
      g.clear();
      for (let k = 0; k < 4; k++) {
        const baseY = (15.3 + k * 0.38) * th;
        const x0 = 1.6 * tw;
        const x1 = w - 1.6 * tw;
        let first = true;
        for (let x = x0; x <= x1; x += 10) {
          const y = baseY + Math.sin(x * 0.045 + t * 0.0016 + k * 1.7) * th * 0.09;
          if (first) { g.moveTo(x, y); first = false; }
          else g.lineTo(x, y);
        }
        g.stroke({ width: 1.5, color: 0xbae6fd, alpha: 0.12 + 0.05 * Math.sin(t * 0.001 + k) });
      }
    }

    function drawOverlay(t: number) {
      const g = layers.overlay;
      const p = propsRef.current;
      g.clear();

      // Solution tiles
      Object.entries(p.solutions).forEach(([key, quality]) => {
        const [x, y] = key.split(',').map(Number);
        const c = QUALITY_COLORS[quality as keyof typeof QUALITY_COLORS];
        if (!c) return;
        g.rect(x * tw, y * th, tw, th).fill({ color: c.fill, alpha: c.alpha });
        g.rect(x * tw + 0.5, y * th + 0.5, tw - 1, th - 1).stroke({ width: 1.5, color: c.line, alpha: 0.85 });
      });

      // Enemy route
      if (p.enemyStart) {
        const pts = [p.enemyStart, ...p.enemyPath];
        if (pts.length >= 2) {
          let first = true;
          for (const pt of pts) {
            const px = (pt.x + 0.5) * tw;
            const py = (pt.y + 0.5) * th;
            if (first) { g.moveTo(px, py); first = false; }
            else g.lineTo(px, py);
          }
          g.stroke({ width: 2.5, color: 0xef4444, alpha: 0.85 });
        }
        // Spawn dot
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.004);
        const sx = (p.enemyStart.x + 0.5) * tw;
        const sy = (p.enemyStart.y + 0.5) * th;
        g.circle(sx, sy, tw * (0.42 + pulse * 0.12)).fill({ color: 0xef4444, alpha: 0.9 });
        g.circle(sx, sy, tw * (0.75 + pulse * 0.2)).stroke({ width: 2, color: 0xef4444, alpha: 0.35 - pulse * 0.2 });
        // Path waypoints
        p.enemyPath.forEach((pt, idx) => {
          const px = (pt.x + 0.5) * tw;
          const py = (pt.y + 0.5) * th;
          g.circle(px, py, tw * 0.28).fill({ color: 0xb91c1c, alpha: 0.9 });
          // Waypoint number drawn via UI layer below
          void idx;
        });
      }

      // Hover highlight
      const hov = hoverRef.current;
      if (hov) {
        const allowed = isTileAllowedForBrush(hov.x, hov.y, p.brushType, p.handCardTypes);
        const col = allowed ? (BRUSH_COLORS[p.brushType] ?? 0xffd700) : 0xef4444;
        const glow = 0.55 + 0.45 * Math.sin(t * 0.006);
        g.roundRect(hov.x * tw + 1, hov.y * th + 1, tw - 2, th - 2, 3)
          .fill({ color: col, alpha: allowed ? 0.12 + glow * 0.06 : 0.22 });
        g.roundRect(hov.x * tw + 1, hov.y * th + 1, tw - 2, th - 2, 3)
          .stroke({ width: 2, color: col, alpha: allowed ? 0.85 : 0.95 });
        if (!allowed) {
          const cx = (hov.x + 0.5) * tw;
          const cy = (hov.y + 0.5) * th;
          const s = Math.min(tw, th) * 0.22;
          g.moveTo(cx - s, cy - s).lineTo(cx + s, cy + s).stroke({ width: 2.5, color: 0xfecaca, alpha: 0.9 });
          g.moveTo(cx + s, cy - s).lineTo(cx - s, cy + s).stroke({ width: 2.5, color: 0xfecaca, alpha: 0.9 });
        }
      }

      // Invalid-click flash
      const flash = invalidRef.current;
      if (flash) {
        const age = performance.now() - flash.at;
        if (age < 420) {
          const k = age / 420;
          g.roundRect(flash.x * tw + 1, flash.y * th + 1, tw - 2, th - 2, 3)
            .fill({ color: 0xef4444, alpha: 0.35 * (1 - k) });
          g.circle((flash.x + 0.5) * tw, (flash.y + 0.5) * th, tw * (0.5 + k * 1.1))
            .stroke({ width: 2.5 * (1 - k) + 0.5, color: 0xef4444, alpha: 0.6 * (1 - k) });
        } else {
          invalidRef.current = null;
        }
      }
    }

    function resize() {
      if (destroyed || !wrap) return;
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (!w || !h) return;
      app.renderer.resize(w, h);
      tw = w / GRID_W;
      th = h / GRID_H;
      buildBackground();
      buildTowerSprites();
    }

    app.init({
      backgroundAlpha: 0,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    }).then(() => {
      if (destroyed) return;
      app.canvas.style.width  = '100%';
      app.canvas.style.height = '100%';
      app.canvas.style.display = 'block';
      wrap.appendChild(app.canvas);

      layers.root.addChild(layers.bg, layers.water, layers.towers, layers.overlay, layers.ui);
      app.stage.addChild(layers.root);

      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(wrap);
      resize();

      app.ticker.add(({ lastTime }) => {
        const t = lastTime;
        drawWater(t);
        drawOverlay(t);

        // Re-attach tower sprites once textures load
        const currentTw = tw;
        let needsRebuild = towerSprites.some((s) => s.tw_ref !== currentTw);
        if (!needsRebuild) {
          for (const tower of STATIC_TOWERS) {
            const key = `${tower.team}_${tower.king ? 'king' : 'princess'}` as keyof typeof TOWER_SPRITES;
            const url = TOWER_SPRITES[key];
            const cached = texCache.get(url);
            if (cached === 'loading') getTexture(url);
            if (cached instanceof Texture && !towerSprites.find((s) => (s.spr.texture === cached))) {
              needsRebuild = true;
              break;
            }
          }
        }
        if (needsRebuild) buildTowerSprites();
      });
    });

    // ---- pointer event helpers ----
    function tileFromEvent(e: PointerEvent): Position | null {
      if (!wrap) return null;
      const rect = wrap.getBoundingClientRect();
      const x = Math.floor(((e.clientX - rect.left) / rect.width)  * GRID_W);
      const y = Math.floor(((e.clientY - rect.top)  / rect.height) * GRID_H);
      return x >= 0 && x < GRID_W && y >= 0 && y < GRID_H ? { x, y } : null;
    }

    function onPointerDown(e: PointerEvent) {
      if (e.button === 2) {
        e.preventDefault();
        const p = propsRef.current;
        if (p.brushType === 'enemy-path') { p.onStrokeBegin?.(); removeLastPathNode(); }
        return;
      }
      propsRef.current.onStrokeBegin?.();
      isDrawingRef.current = true;
      const tile = tileFromEvent(e);
      if (tile) applyBrush(tile);
    }
    function onPointerMove(e: PointerEvent) {
      const tile = tileFromEvent(e);
      hoverRef.current = tile;
      const p = propsRef.current;
      if (isDrawingRef.current && tile && p.brushType !== 'enemy-start' && p.brushType !== 'enemy-path') {
        applyBrush(tile);
      }
    }
    function onPointerUp()    { isDrawingRef.current = false; }
    function onPointerLeave() { isDrawingRef.current = false; hoverRef.current = null; }
    function onContextMenu(e: Event) { e.preventDefault(); }

    wrap.addEventListener('pointerdown',  onPointerDown);
    wrap.addEventListener('pointermove',  onPointerMove);
    wrap.addEventListener('pointerup',    onPointerUp);
    wrap.addEventListener('pointerleave', onPointerLeave);
    wrap.addEventListener('contextmenu',  onContextMenu);

    return () => {
      destroyed = true;
      resizeObserver?.disconnect();
      wrap.removeEventListener('pointerdown',  onPointerDown);
      wrap.removeEventListener('pointermove',  onPointerMove);
      wrap.removeEventListener('pointerup',    onPointerUp);
      wrap.removeEventListener('pointerleave', onPointerLeave);
      wrap.removeEventListener('contextmenu',  onContextMenu);
      app.destroy(true, { children: true });
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Pixi app is initialized once; all mutable state flows through propsRef/refs.

  const hov = hoverRef.current;
  const p = propsRef.current;
  const hoverAllowed = hov ? isTileAllowedForBrush(hov.x, hov.y, p.brushType, p.handCardTypes) : true;

  return (
    <div
      ref={wrapRef}
      className={`relative aspect-[9/16] w-full max-w-[380px] overflow-hidden rounded-xl border border-white/10 shadow-2xl touch-none select-none ${hoverAllowed ? 'cursor-cell' : 'cursor-not-allowed'}`}
    >
      <div className="absolute top-2 left-2 right-2 z-10 flex justify-between bg-black/60 px-3 py-1 text-[10px] text-white rounded backdrop-blur border border-white/5 pointer-events-none">
        <span>Tool Mode: <strong className="text-[#a855f7] capitalize">{p.brushType.replace('-', ' ')}</strong></span>
        <span>{hov ? (hoverAllowed ? 'Valid tile' : 'Invalid tile') : ''}</span>
      </div>
      {p.brushType === 'enemy-path' && (
        <div className="absolute bottom-2 left-2 right-2 z-10 bg-black/60 px-3 py-1 text-[10px] text-gray-300 rounded backdrop-blur border border-white/5 pointer-events-none">
          Set spawn first · Right-click removes last waypoint
        </div>
      )}
    </div>
  );
}
