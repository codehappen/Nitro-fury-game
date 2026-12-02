import { CarDefinition, EnemyVehicle } from './types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawPlayerCar(
  ctx: CanvasRenderingContext2D,
  car: CarDefinition,
  x: number,
  y: number,
  w: number,
  h: number,
  tilt: number,
  nitroActive: boolean,
  rocketReady: boolean,
  invulnerableTimer: number,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  if (invulnerableTimer > 0 && Math.floor(time * 18) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  // Headlight beams ahead
  const beamGrad = ctx.createLinearGradient(0, -h * 0.5, 0, -h * 2.1);
  beamGrad.addColorStop(0, nitroActive ? 'rgba(56, 189, 248, 0.38)' : 'rgba(224, 242, 254, 0.25)');
  beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, -h * 0.45);
  ctx.lineTo(-w * 0.72, -h * 2.05);
  ctx.lineTo(w * 0.72, -h * 2.05);
  ctx.lineTo(w * 0.36, -h * 0.45);
  ctx.closePath();
  ctx.fill();

  // Underglow shadow
  ctx.save();
  ctx.shadowColor = nitroActive ? '#38BDF8' : car.glowColor;
  ctx.shadowBlur = nitroActive ? 24 : 12;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  drawRoundedRect(ctx, -w * 0.52, -h * 0.46, w * 1.04, h * 0.96, 10);
  ctx.fill();
  ctx.restore();

  // Twin Nitro Plasma Flames
  if (nitroActive) {
    const flameLen = h * (0.52 + Math.sin(time * 65) * 0.14);
    const drawFlame = (fx: number) => {
      const fGrad = ctx.createLinearGradient(fx, h * 0.46, fx, h * 0.46 + flameLen);
      fGrad.addColorStop(0, '#FFFFFF');
      fGrad.addColorStop(0.28, '#38BDF8');
      fGrad.addColorStop(0.7, '#2563EB');
      fGrad.addColorStop(1, 'rgba(37, 99, 235, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(fx - 5, h * 0.46);
      ctx.lineTo(fx, h * 0.46 + flameLen);
      ctx.lineTo(fx + 5, h * 0.46);
      ctx.closePath();
      ctx.fill();
    };
    drawFlame(-w * 0.24);
    drawFlame(w * 0.24);
  }

  // Tires
  ctx.fillStyle = '#090D16';
  const wheelW = w * 0.16;
  const wheelH = h * 0.22;
  drawRoundedRect(ctx, -w * 0.54, -h * 0.34, wheelW, wheelH, 3);
  ctx.fill();
  drawRoundedRect(ctx, w * 0.38, -h * 0.34, wheelW, wheelH, 3);
  ctx.fill();
  drawRoundedRect(ctx, -w * 0.54, h * 0.14, wheelW, wheelH, 3);
  ctx.fill();
  drawRoundedRect(ctx, w * 0.38, h * 0.14, wheelW, wheelH, 3);
  ctx.fill();

  // Main chassis silhouette based on bodyStyle
  const bodyGrad = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
  bodyGrad.addColorStop(0, car.secondaryColor);
  bodyGrad.addColorStop(0.22, car.primaryColor);
  bodyGrad.addColorStop(0.5, car.accentColor);
  bodyGrad.addColorStop(0.78, car.primaryColor);
  bodyGrad.addColorStop(1, car.secondaryColor);

  ctx.fillStyle = bodyGrad;
  if (car.bodyStyle === 'formula') {
    // Open-wheel aerodynamic nose + rear wing
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.52);
    ctx.lineTo(w * 0.24, -h * 0.22);
    ctx.lineTo(w * 0.46, h * 0.08);
    ctx.lineTo(w * 0.42, h * 0.46);
    ctx.lineTo(-w * 0.42, h * 0.46);
    ctx.lineTo(-w * 0.46, h * 0.08);
    ctx.lineTo(-w * 0.24, -h * 0.22);
    ctx.closePath();
    ctx.fill();
    // Front wing
    ctx.fillStyle = car.accentColor;
    drawRoundedRect(ctx, -w * 0.48, -h * 0.48, w * 0.96, h * 0.1, 3);
    ctx.fill();
  } else if (car.bodyStyle === 'futuristic') {
    // Sleek faceted stealth hyper-wedge
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.52);
    ctx.lineTo(w * 0.42, -h * 0.24);
    ctx.lineTo(w * 0.5, h * 0.26);
    ctx.lineTo(w * 0.36, h * 0.5);
    ctx.lineTo(-w * 0.36, h * 0.5);
    ctx.lineTo(-w * 0.5, h * 0.26);
    ctx.lineTo(-w * 0.42, -h * 0.24);
    ctx.closePath();
    ctx.fill();
  } else {
    const corner = car.bodyStyle === 'muscle' ? 6 : 11;
    drawRoundedRect(ctx, -w * 0.46, -h * 0.5, w * 0.92, h, corner);
    ctx.fill();
  }

  // Chassis subtle rim stroke
  ctx.strokeStyle = nitroActive ? '#7DD3FC' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Center racing stripes / hood intake
  if (car.bodyStyle === 'muscle') {
    ctx.fillStyle = '#3F3F46';
    drawRoundedRect(ctx, -w * 0.16, -h * 0.34, w * 0.32, h * 0.22, 3);
    ctx.fill();
    ctx.fillStyle = '#E4E4E7';
    ctx.fillRect(-w * 0.1, -h * 0.32, w * 0.2, h * 0.06);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(-w * 0.07, -h * 0.46, w * 0.14, h * 0.9);
  }

  // Windshield & canopy glass
  const glassGrad = ctx.createLinearGradient(0, -h * 0.24, 0, h * 0.22);
  glassGrad.addColorStop(0, '#0F172A');
  glassGrad.addColorStop(0.5, '#1E293B');
  glassGrad.addColorStop(1, '#020617');
  ctx.fillStyle = glassGrad;
  drawRoundedRect(ctx, -w * 0.31, -h * 0.2, w * 0.62, h * 0.44, 7);
  ctx.fill();

  // Windshield specular glare
  ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.24, -h * 0.16);
  ctx.lineTo(w * 0.24, -h * 0.16);
  ctx.lineTo(w * 0.16, -h * 0.04);
  ctx.lineTo(-w * 0.16, -h * 0.04);
  ctx.closePath();
  ctx.fill();

  // Rear spoiler for sports/supercar/formula
  if (car.bodyStyle === 'sports' || car.bodyStyle === 'supercar' || car.bodyStyle === 'formula') {
    ctx.fillStyle = car.secondaryColor;
    drawRoundedRect(ctx, -w * 0.47, h * 0.35, w * 0.94, h * 0.1, 2);
    ctx.fill();
    ctx.fillStyle = car.accentColor;
    ctx.fillRect(-w * 0.46, h * 0.38, w * 0.92, 2);
  }

  // Roof tactical Rocket Launcher pod
  ctx.fillStyle = '#1E293B';
  drawRoundedRect(ctx, -w * 0.15, -h * 0.06, w * 0.3, h * 0.18, 3);
  ctx.fill();
  ctx.strokeStyle = rocketReady ? '#FB923C' : '#475569';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Pod indicator tubes
  ctx.fillStyle = rocketReady ? '#F97316' : '#64748B';
  ctx.beginPath();
  ctx.arc(-w * 0.06, -h * 0.01, 2.2, 0, Math.PI * 2);
  ctx.arc(w * 0.06, -h * 0.01, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Headlights
  ctx.fillStyle = '#F0F9FF';
  drawRoundedRect(ctx, -w * 0.36, -h * 0.49, w * 0.18, h * 0.07, 2);
  ctx.fill();
  drawRoundedRect(ctx, w * 0.18, -h * 0.49, w * 0.18, h * 0.07, 2);
  ctx.fill();

  // Taillights
  ctx.fillStyle = '#EF4444';
  drawRoundedRect(ctx, -w * 0.36, h * 0.44, w * 0.22, h * 0.05, 2);
  ctx.fill();
  drawRoundedRect(ctx, w * 0.14, h * 0.44, w * 0.22, h * 0.05, 2);
  ctx.fill();

  ctx.restore();
}

export function drawEnemyVehicle(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyVehicle,
  time: number
): void {
  const { x, y, width: w, height: h, type, color, accent } = enemy;
  ctx.save();
  ctx.translate(x, y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  drawRoundedRect(ctx, -w * 0.52, -h * 0.46, w * 1.04, h * 0.96, 8);
  ctx.fill();

  // Wheels
  ctx.fillStyle = '#090D16';
  drawRoundedRect(ctx, -w * 0.54, -h * 0.34, w * 0.14, h * 0.16, 2);
  ctx.fill();
  drawRoundedRect(ctx, w * 0.4, -h * 0.34, w * 0.14, h * 0.16, 2);
  ctx.fill();
  drawRoundedRect(ctx, -w * 0.54, h * 0.18, w * 0.14, h * 0.16, 2);
  ctx.fill();
  drawRoundedRect(ctx, w * 0.4, h * 0.18, w * 0.14, h * 0.16, 2);
  ctx.fill();

  if (type === 'truck' || type === 'heavy') {
    // Rear cargo trailer
    ctx.fillStyle = color;
    drawRoundedRect(ctx, -w * 0.48, -h * 0.5, w * 0.96, h * 0.72, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Ribbed cargo roof lines
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let ry = -h * 0.42; ry < h * 0.16; ry += 12) {
      ctx.fillRect(-w * 0.42, ry, w * 0.84, 3);
    }

    // Front cab (enemies travel top-to-bottom or slower same-direction: let's have them travel downward toward player or slower ahead—cab faces forward!)
    // Since enemy traffic approaches from top towards player, cab/headlights face down (+y) OR taillights face down.
    // Prompt: "Enemy vehicles come from the top towards the player's car." Let's orient enemy fronts downward (+y) with glowing oncoming headlights for crystal-clear highway battle readability!
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, -w * 0.44, h * 0.24, w * 0.88, h * 0.26, 6);
    ctx.fill();
    // Cab windshield
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(ctx, -w * 0.34, h * 0.32, w * 0.68, h * 0.11, 3);
    ctx.fill();

    if (type === 'heavy') {
      // Armored bullbar + hazard chevrons
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-w * 0.4, h * 0.45, w * 0.8, 4);
      ctx.fillStyle = '#334155';
      drawRoundedRect(ctx, -w * 0.26, -h * 0.24, w * 0.52, h * 0.34, 4);
      ctx.fill();
    }
  } else if (type === 'bus') {
    ctx.fillStyle = color;
    drawRoundedRect(ctx, -w * 0.48, -h * 0.5, w * 0.96, h, 7);
    ctx.fill();
    // Roof AC units
    ctx.fillStyle = '#CBD5E1';
    drawRoundedRect(ctx, -w * 0.28, -h * 0.28, w * 0.56, h * 0.16, 3);
    ctx.fill();
    drawRoundedRect(ctx, -w * 0.28, h * 0.04, w * 0.56, h * 0.16, 3);
    ctx.fill();
    // Front windshield (downward)
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(ctx, -w * 0.4, h * 0.36, w * 0.8, h * 0.1, 3);
    ctx.fill();
    // Accent stripes
    ctx.fillStyle = accent;
    ctx.fillRect(-w * 0.48, -h * 0.42, 4, h * 0.84);
    ctx.fillRect(w * 0.48 - 4, -h * 0.42, 4, h * 0.84);
  } else {
    // Sedan, sports, van, racing
    const grad = ctx.createLinearGradient(-w * 0.45, 0, w * 0.45, 0);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.2, color);
    grad.addColorStop(0.5, accent);
    grad.addColorStop(0.8, color);
    grad.addColorStop(1, '#0F172A');
    ctx.fillStyle = grad;
    drawRoundedRect(ctx, -w * 0.46, -h * 0.5, w * 0.92, h, type === 'van' ? 7 : 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Windshield facing downward (+y)
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(
      ctx,
      -w * 0.32,
      type === 'van' ? -h * 0.34 : -h * 0.22,
      w * 0.64,
      type === 'van' ? h * 0.72 : h * 0.46,
      6
    );
    ctx.fill();

    // Racing stripe for sports / racing
    if (type === 'racing' || type === 'sports') {
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(-w * 0.08, -h * 0.46, w * 0.16, h * 0.92);
    }
  }

  // Oncoming headlights (bottom edge)
  ctx.fillStyle = '#FEF08A';
  drawRoundedRect(ctx, -w * 0.36, h * 0.44, w * 0.18, h * 0.06, 2);
  ctx.fill();
  drawRoundedRect(ctx, w * 0.18, h * 0.44, w * 0.18, h * 0.06, 2);
  ctx.fill();

  // Blinking turn indicator when changing lanes
  if (enemy.targetLane !== enemy.lane && Math.floor(time * 10) % 2 === 0) {
    const dir = enemy.targetLane > enemy.lane ? 1 : -1;
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(dir * w * 0.44, h * 0.36, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
