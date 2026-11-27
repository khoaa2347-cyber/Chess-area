import React, { useEffect, useState } from 'react';
import { colOf, rowOf } from '../chess/engine';
import type { PelletRay, ShotgunConePreview, ShotgunHitInfo } from '../chess/shotgunKing';
import type { SquareIndex } from '../chess/types';

interface ShotgunFxOverlayProps {
  previewCone: ShotgunConePreview | null;
  lastPelletLines: PelletRay[];
  lastHits: ShotgunHitInfo[];
  lastShotFrom: SquareIndex | null;
  lastShotAngle: number;
  shotSeq: number;
  reloadKingSq: SquareIndex | null;
  reloadSeq: number;
}

interface BulletVisual {
  id: number;
  x: number;
  y: number;
  tailX: number;
  tailY: number;
  angleDeg: number;
}

interface ShardParticle {
  id: string;
  x: number;
  y: number;
  size: number;
  rot: number;
}

export const ShotgunFxOverlay: React.FC<ShotgunFxOverlayProps> = ({
  previewCone,
  lastPelletLines,
  lastHits,
  lastShotFrom,
  lastShotAngle,
  shotSeq,
  reloadKingSq,
  reloadSeq,
}) => {
  const [fxProgress, setFxProgress] = useState<number>(1);
  const [activeShotSeq, setActiveShotSeq] = useState<number>(0);
  const [showReloadBadge, setShowReloadBadge] = useState<boolean>(false);

  // Bullet flight + impact + shatter animation loop driven by shotSeq
  useEffect(() => {
    if (shotSeq === 0 || lastPelletLines.length === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    setActiveShotSeq(shotSeq);
    if (prefersReduced) {
      setFxProgress(1);
      return;
    }

    setFxProgress(0);
    let rafId = 0;
    const durationMs = 620;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / durationMs);
      setFxProgress(p);
      if (p < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [shotSeq, lastPelletLines]);

  // Reload +1 shell pop-up indicator
  useEffect(() => {
    if (reloadSeq === 0 || reloadKingSq === null) return;
    setShowReloadBadge(true);
    const t = window.setTimeout(() => setShowReloadBadge(false), 680);
    return () => window.clearTimeout(t);
  }, [reloadSeq, reloadKingSq]);

  const showActiveShot = activeShotSeq === shotSeq && shotSeq > 0 && fxProgress < 1;
  // Bullets travel across the whole ray in the first 38% (~235ms) of the animation
  const flightT = Math.min(1, fxProgress / 0.38);
  const easedFlightT = 1 - (1 - flightT) * (1 - flightT);
  const flashOpacity = fxProgress < 0.22 ? 1 - fxProgress / 0.22 : 0;
  const impactT = Math.max(0, Math.min(1, (fxProgress - 0.22) / 0.78));

  const bullets: BulletVisual[] =
    showActiveShot && flightT < 1
      ? lastPelletLines.map((ray, idx) => {
          const dx = ray.toX - ray.fromX;
          const dy = ray.toY - ray.fromY;
          const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
          const curX = ray.fromX + dx * easedFlightT;
          const curY = ray.fromY + dy * easedFlightT;
          const tailFactor = Math.max(0, easedFlightT - 0.28);
          return {
            id: idx,
            x: curX,
            y: curY,
            tailX: ray.fromX + dx * tailFactor,
            tailY: ray.fromY + dy * tailFactor,
            angleDeg,
          };
        })
      : [];

  const muzzleX =
    lastShotFrom !== null ? colOf(lastShotFrom) + 0.5 + Math.cos(lastShotAngle) * 0.48 : 0;
  const muzzleY =
    lastShotFrom !== null ? rowOf(lastShotFrom) + 0.5 + Math.sin(lastShotAngle) * 0.48 : 0;

  // Build shard debris for killed enemies (8 spinning chess-piece fragments + smoke)
  const shards: ShardParticle[] = [];
  if (showActiveShot && impactT > 0) {
    for (const hit of lastHits) {
      if (!hit.killed) continue;
      const cx = colOf(hit.sq) + 0.5;
      const cy = rowOf(hit.sq) + 0.5;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.25;
        const radius = 0.1 + impactT * 0.72;
        shards.push({
          id: `${hit.id}-shard-${i}`,
          x: cx + Math.cos(ang) * radius,
          y: cy + Math.sin(ang) * radius + impactT * impactT * 0.26,
          size: (1 - impactT * 0.5) * (i % 2 === 0 ? 0.16 : 0.12),
          rot: i * 48 + impactT * 280,
        });
      }
    }
  }

  return (
    <svg
      viewBox="0 0 8 8"
      className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="sg-muzzle-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFBEB" stopOpacity="1" />
          <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sg-hit-flash" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="40%" stopColor="#FDE047" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 1. Continuous 360-degree Shotgun King Aim Cone + Curved Range Arc */}
      {previewCone?.sectorPath && (
        <g data-testid="shotgun-cone-group">
          <path
            data-testid="shotgun-cone-sector"
            d={previewCone.sectorPath}
            fill="rgba(239, 68, 68, 0.16)"
          />
          {/* Left & Right 45-degree boundary guide rays */}
          <line
            x1={previewCone.pelletLines[0]?.fromX ?? 0}
            y1={previewCone.pelletLines[0]?.fromY ?? 0}
            x2={previewCone.arcLeftEnd.x}
            y2={previewCone.arcLeftEnd.y}
            stroke="rgba(248, 113, 113, 0.72)"
            strokeWidth="0.035"
            strokeDasharray="0.14 0.1"
          />
          <line
            x1={previewCone.pelletLines[0]?.fromX ?? 0}
            y1={previewCone.pelletLines[0]?.fromY ?? 0}
            x2={previewCone.arcRightEnd.x}
            y2={previewCone.arcRightEnd.y}
            stroke="rgba(248, 113, 113, 0.72)"
            strokeWidth="0.035"
            strokeDasharray="0.14 0.1"
          />
          {/* Outer curved range arc (just like Shotgun King!) */}
          <path
            d={previewCone.arcPath}
            fill="none"
            stroke="#EF4444"
            strokeWidth="0.065"
            strokeLinecap="round"
          />
          {/* Aiming reticle dot & directional arrow along center aim angle */}
          <circle
            cx={previewCone.arcCenterEnd.x}
            cy={previewCone.arcCenterEnd.y}
            r="0.11"
            fill="#FBBF24"
            stroke="#7F1D1D"
            strokeWidth="0.035"
          />
          {/* 4 Pellet preview guide lines */}
          {previewCone.pelletLines.map((ray, idx) => (
            <line
              key={`aim-ray-${idx}`}
              x1={ray.fromX}
              y1={ray.fromY}
              x2={ray.toX}
              y2={ray.toY}
              stroke="#FDE68A"
              strokeWidth="0.038"
              strokeDasharray="0.12 0.1"
              strokeLinecap="round"
              strokeOpacity="0.82"
            />
          ))}
        </g>
      )}

      {/* 2. Fading Shot Tracer Lines */}
      {lastPelletLines.map((ray, idx) => (
        <line
          key={`tracer-${shotSeq}-${idx}`}
          data-testid="shotgun-tracer-ray"
          x1={ray.fromX}
          y1={ray.fromY}
          x2={ray.toX}
          y2={ray.toY}
          stroke={showActiveShot ? '#F87171' : '#FBBF24'}
          strokeWidth={showActiveShot ? '0.085' : '0.045'}
          strokeLinecap="round"
          strokeOpacity={showActiveShot ? Math.max(0.18, 0.92 - fxProgress * 0.74) : 0.42}
        />
      ))}

      {/* 3. Muzzle Flash at Gun Barrel Tip */}
      {showActiveShot && lastShotFrom !== null && flashOpacity > 0 && (
        <g
          data-testid="shotgun-muzzle-flash"
          transform={`translate(${muzzleX}, ${muzzleY}) rotate(${(lastShotAngle * 180) / Math.PI})`}
          opacity={flashOpacity}
        >
          <circle cx="0" cy="0" r="0.46" fill="url(#sg-muzzle-glow)" />
          <polygon
            points="-0.05,-0.12 0.42,0 -0.05,0.12 0.12,0"
            fill="#FEF08A"
          />
        </g>
      )}

      {/* 4. Animated Flying Shotgun Pellets (4 glowing bullets) */}
      {bullets.map((b) => (
        <g key={`bullet-${shotSeq}-${b.id}`} data-testid="shotgun-flying-bullet">
          <line
            x1={b.tailX}
            y1={b.tailY}
            x2={b.x}
            y2={b.y}
            stroke="#EF4444"
            strokeWidth="0.09"
            strokeLinecap="round"
            strokeOpacity="0.92"
          />
          <g transform={`translate(${b.x}, ${b.y}) rotate(${b.angleDeg})`}>
            <ellipse cx="0" cy="0" rx="0.15" ry="0.065" fill="#FDE047" stroke="#DC2626" strokeWidth="0.03" />
            <circle cx="0.06" cy="0" r="0.045" fill="#FFFFFF" />
          </g>
        </g>
      ))}

      {/* 5. Impact Hit Flash Starburst, Shatter Shockwave & Floating Damage Numbers */}
      {showActiveShot &&
        impactT > 0 &&
        lastHits.map((hit) => {
          const hx = colOf(hit.sq) + 0.5;
          const hy = rowOf(hit.sq) + 0.5;
          const floatY = hy - 0.18 - impactT * 0.42;
          const opacity = Math.max(0, 1 - impactT * 0.85);
          const flashFade = impactT < 0.55 ? 1 - impactT / 0.55 : 0;
          return (
            <g key={`hit-fx-${shotSeq}-${hit.id}`} opacity={opacity}>
              {/* Bright hit flash on target contact */}
              {flashFade > 0 && (
                <g
                  data-testid="shotgun-hit-flash"
                  transform={`translate(${hx}, ${hy}) scale(${0.85 + impactT * 0.6})`}
                  opacity={flashFade}
                >
                  <circle cx="0" cy="0" r="0.46" fill="url(#sg-hit-flash)" />
                  <polygon
                    points="0,-0.42 0.08,-0.08 0.42,0 0.08,0.08 0,0.42 -0.08,0.08 -0.42,0 -0.08,-0.08"
                    fill="#FFFFFF"
                  />
                </g>
              )}
              {hit.killed && (
                <g data-testid="shotgun-shatter-fx">
                  <circle
                    cx={hx}
                    cy={hy}
                    r={0.2 + impactT * 0.65}
                    fill="rgba(239,68,68,0.18)"
                    stroke="#EF4444"
                    strokeWidth={Math.max(0.02, 0.08 * (1 - impactT))}
                  />
                </g>
              )}
              <circle
                cx={hx}
                cy={hy}
                r={0.18 + impactT * 0.35}
                fill="none"
                stroke={hit.killed ? '#EF4444' : '#FBBF24'}
                strokeWidth="0.05"
              />
              <text
                x={hx}
                y={floatY}
                textAnchor="middle"
                fontSize="0.42"
                fontWeight="900"
                fill={hit.killed ? '#FCA5A5' : '#FEF08A'}
                stroke="#14110F"
                strokeWidth="0.06"
                paintOrder="stroke"
              >
                -{hit.dmg}
              </text>
            </g>
          );
        })}

      {shards.map((s) => (
        <rect
          key={s.id}
          data-testid="shotgun-shatter-shard"
          x={s.x - s.size / 2}
          y={s.y - s.size / 2}
          width={s.size}
          height={s.size}
          rx="0.02"
          fill="#272421"
          stroke="#F87171"
          strokeWidth="0.028"
          opacity={Math.max(0, 1 - impactT)}
          transform={`rotate(${s.rot} ${s.x} ${s.y})`}
        />
      ))}

      {/* 6. Floating +1 Shell Reload Feedback */}
      {showReloadBadge && reloadKingSq !== null && (
        <g
          data-testid="shotgun-reload-fx"
          transform={`translate(${colOf(reloadKingSq) + 0.5}, ${rowOf(reloadKingSq) + 0.15})`}
        >
          <rect
            x="-0.46"
            y="-0.22"
            width="0.92"
            height="0.34"
            rx="0.1"
            fill="#1C1917"
            stroke="#FBBF24"
            strokeWidth="0.035"
          />
          <text
            x="0"
            y="0.02"
            textAnchor="middle"
            fontSize="0.22"
            fontWeight="800"
            fill="#FDE047"
          >
            +1 Đạn
          </text>
        </g>
      )}
    </svg>
  );
};
