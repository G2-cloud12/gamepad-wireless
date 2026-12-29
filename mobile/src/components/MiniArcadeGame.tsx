import React, { useEffect, useRef, useState } from 'react';
import { ButtonFlag, type ControllerState } from '../types/controller';

interface MiniArcadeGameProps {
  controllerStateRef: React.MutableRefObject<ControllerState>;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Target {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export const MiniArcadeGame: React.FC<MiniArcadeGameProps> = ({ controllerStateRef }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const W = 560;
    const H = 300;
    let playerX = W / 2;
    let playerY = H / 2;
    let aimAngle = 0;
    let lastShotMs = 0;
    let localScore = 0;

    const bullets: Bullet[] = [];
    const targets: Target[] = Array.from({ length: 5 }, () => spawnTarget(W, H));

    function spawnTarget(w: number, h: number): Target {
      const edge = Math.floor(Math.random() * 4);
      const x = edge === 0 ? 15 : edge === 1 ? w - 15 : Math.random() * w;
      const y = edge === 2 ? 15 : edge === 3 ? h - 15 : Math.random() * h;
      const angle = Math.atan2(h / 2 - y, w / 2 - x) + (Math.random() - 0.5) * 0.8;
      const speed = 0.7 + Math.random() * 0.9;
      return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 12 };
    }

    const loop = (now: number) => {
      const s = controllerStateRef.current;
      const boost = (s.b & ButtonFlag.A) !== 0 ? 1.65 : 1.0;

      // Move player with Left Stick (remember +ly is UP, canvas +y is DOWN)
      const speed = 3.4 * boost;
      playerX = Math.max(16, Math.min(W - 16, playerX + s.lx * speed));
      playerY = Math.max(16, Math.min(H - 16, playerY - s.ly * speed));

      // Aim with Right Stick
      const rMag = Math.hypot(s.rx, s.ry);
      if (rMag > 0.2) {
        aimAngle = Math.atan2(-s.ry, s.rx);
      } else if (Math.hypot(s.lx, s.ly) > 0.2) {
        aimAngle = Math.atan2(-s.ly, s.lx);
      }

      // Shoot with Right Stick push or RT / X
      const firing = rMag > 0.35 || s.rt > 0.3 || (s.b & ButtonFlag.X) !== 0;
      if (firing && now - lastShotMs > 130) {
        lastShotMs = now;
        bullets.push({
          x: playerX + Math.cos(aimAngle) * 16,
          y: playerY + Math.sin(aimAngle) * 16,
          vx: Math.cos(aimAngle) * 7.5,
          vy: Math.sin(aimAngle) * 7.5,
        });
      }

      // Update bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].x += bullets[i].vx;
        bullets[i].y += bullets[i].vy;
        if (bullets[i].x < 0 || bullets[i].x > W || bullets[i].y < 0 || bullets[i].y > H) {
          bullets.splice(i, 1);
        }
      }

      // Update targets & collisions
      for (let tIdx = targets.length - 1; tIdx >= 0; tIdx--) {
        const t = targets[tIdx];
        t.x += t.vx;
        t.y += t.vy;
        if (t.x < t.r || t.x > W - t.r) t.vx *= -1;
        if (t.y < t.r || t.y > H - t.r) t.vy *= -1;

        for (let bIdx = bullets.length - 1; bIdx >= 0; bIdx--) {
          const b = bullets[bIdx];
          if (Math.hypot(t.x - b.x, t.y - b.y) < t.r + 4) {
            bullets.splice(bIdx, 1);
            targets[tIdx] = spawnTarget(W, H);
            localScore += 10;
            setScore(localScore);
            break;
          }
        }
      }

      // Draw arena
      ctx.fillStyle = '#090b0f';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(34, 197, 94, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Targets
      for (const t of targets) {
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Bullets
      ctx.fillStyle = '#4ade80';
      for (const b of bullets) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player ship
      ctx.save();
      ctx.translate(playerX, playerY);
      ctx.rotate(aimAngle);
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-10, -10);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 10);
      ctx.closePath();
      ctx.fillStyle = boost > 1 ? '#facc15' : '#22c55e';
      ctx.fill();
      ctx.restore();

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [controllerStateRef]);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="w-full flex items-center justify-between text-xs text-zinc-400 px-1">
        <span>
          <strong className="text-emerald-400">Neon Arena:</strong> Left Stick = Move · Right Stick / RT = Shoot · A = Boost
        </span>
        <span className="font-mono font-bold text-emerald-400">SCORE: {score}</span>
      </div>
      <canvas
        ref={canvasRef}
        width={560}
        height={300}
        className="w-full max-w-[560px] rounded-xl border border-zinc-800 bg-[#090b0f]"
      />
    </div>
  );
};
