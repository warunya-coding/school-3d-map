import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Royal-blue & gold Thai School Sign with lotus emblem */
export function createSchoolSignTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Rich royal navy gradient background
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1e3a8a');
  grad.addColorStop(0.5, '#172554');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Double gold ornate border
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 1000, 232);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 976, 208);

  // Draw cute lotus emblem on the left
  const cx = 132;
  const cy = 128;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.fillStyle = '#e0f2fe';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();

  // Lotus petals
  const drawPetal = (angle: number, rx: number, ry: number, color: string) => {
    ctx.save();
    ctx.translate(cx, cy + 8);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, -24, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };
  drawPetal(-0.65, 16, 34, '#f472b6');
  drawPetal(0.65, 16, 34, '#f472b6');
  drawPetal(-0.32, 17, 40, '#f9a8d4');
  drawPetal(0.32, 17, 40, '#f9a8d4');
  drawPetal(0, 19, 44, '#fbcfe8');

  // Golden hands/base under lotus
  ctx.beginPath();
  ctx.arc(cx, cy + 28, 32, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#eab308';
  ctx.stroke();
  ctx.restore();

  // Thai School Name
  ctx.fillStyle = '#fef08a';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  ctx.font = '700 72px "Prompt", "Tahoma", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('โรงเรียนหนองบัววิทยายน', 580, 114);

  // Subtitle
  ctx.shadowBlur = 4;
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NONG BUA WITTAYAYON SCHOOL', 580, 184);

  return finalizeColorTexture(canvas, anisotropy);
}

/** Colorful basketball / multi-sport court texture under the Dome */
export function createDomeCourtTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Warm terracotta border
  ctx.fillStyle = '#d97757';
  ctx.fillRect(0, 0, 1024, 768);

  // Inner playing court in vibrant teal-blue
  ctx.fillStyle = '#2b7a9b';
  ctx.fillRect(72, 72, 880, 624);

  // Key lanes (coral orange)
  ctx.fillStyle = '#e07a5f';
  ctx.fillRect(72, 264, 180, 240);
  ctx.fillRect(772, 264, 180, 240);

  // Crisp white court markings
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;

  // Outer boundary
  ctx.strokeRect(72, 72, 880, 624);

  // Half-court line
  ctx.beginPath();
  ctx.moveTo(512, 72);
  ctx.lineTo(512, 696);
  ctx.stroke();

  // Center circle
  ctx.beginPath();
  ctx.arc(512, 384, 78, 0, Math.PI * 2);
  ctx.stroke();

  // Inner center dot
  ctx.fillStyle = '#f4a261';
  ctx.beginPath();
  ctx.arc(512, 384, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Left & Right 3-point arcs
  ctx.beginPath();
  ctx.arc(130, 384, 210, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(894, 384, 210, Math.PI * 0.56, Math.PI * 1.44);
  ctx.stroke();

  // Free throw boxes & circles
  ctx.strokeRect(72, 264, 180, 240);
  ctx.strokeRect(772, 264, 180, 240);
  ctx.beginPath();
  ctx.arc(252, 384, 65, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(772, 384, 65, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  return finalizeColorTexture(canvas, anisotropy);
}

/** Authentic Thai National Flag texture (1:1:2:1:1 band ratios) */
export function createThaiFlagTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 342;
  const ctx = canvas.getContext('2d')!;
  const h = canvas.height;
  const unit = h / 6;

  ctx.fillStyle = '#a51931'; // Crimson Red
  ctx.fillRect(0, 0, 512, unit);
  ctx.fillStyle = '#f4f5f8'; // White
  ctx.fillRect(0, unit, 512, unit);
  ctx.fillStyle = '#2d2a4a'; // Navy Blue
  ctx.fillRect(0, unit * 2, 512, unit * 2);
  ctx.fillStyle = '#f4f5f8'; // White
  ctx.fillRect(0, unit * 4, 512, unit);
  ctx.fillStyle = '#a51931'; // Crimson Red
  ctx.fillRect(0, unit * 5, 512, unit);

  return finalizeColorTexture(canvas, anisotropy);
}

/** Main Road Texture with dashed centerline & subtle asphalt grain */
export function createMainRoadTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt speckling
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 64 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${shade},${shade + 6},${shade + 14})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer white shoulder lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 22, 512, 10);
  ctx.fillRect(0, 480, 512, 10);

  // Dashed yellow/white centerline
  ctx.fillStyle = '#fde047';
  for (let x = 24; x < 512; x += 128) {
    ctx.fillRect(x, 250, 72, 12);
  }

  return finalizeColorTexture(canvas, anisotropy, 18, 1);
}

/** Soft radial night light halo texture for streetlamp sprites */
export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 248, 210, 1)');
  grad.addColorStop(0.25, 'rgba(253, 224, 71, 0.72)');
  grad.addColorStop(0.6, 'rgba(251, 191, 36, 0.22)');
  grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Red Cross infirmary emblem texture */
export function createRedCrossTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);

  ctx.fillStyle = '#ef4444';
  ctx.fillRect(100, 44, 56, 168);
  ctx.fillRect(44, 100, 168, 56);

  return finalizeColorTexture(canvas, anisotropy);
}
