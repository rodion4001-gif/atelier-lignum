export function caseTexture(index, weathered) {
  const canvas = document.createElement('canvas');
  const width = canvas.width = 720;
  const height = canvas.height = 480;
  const ctx = canvas.getContext('2d');
  const colors = [[174, 107, 52], [130, 70, 36], [154, 95, 57]];
  const base = colors[index];
  const image = ctx.createImageData(width, height);
  let seed = 73 + index * 997;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const grain = Array.from({ length: width + 400 }, () => random());
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x + y * (.46 + index * .08) + 9 * Math.sin(y * .003 + index) + 10;
      const fine = grain[Math.floor(u)] * .19 + .08 * Math.sin(u * .64) + .038 * Math.sin(u * 2.55);
      const light = Math.exp(-((x - y * .61 - 200) ** 2) / (weathered ? 88000 : 38500));
      const edge = Math.hypot((x - width * .51) / width, (y - height * .42) / height);
      const value = .87 + fine + light * (weathered ? .18 : .6) - edge * .47 + (random() - .5) * .10;
      const spot = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) image.data[spot + c] = base[c] * value + (weathered ? 6 + c * 4 : light * (20 + c * 2));
      image.data[spot + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const cx = [528, 111, 493][index];
  const cy = [108, 146, 32][index];
  const radius = [151, 172, 147][index];
  for (const [offset, color, thickness] of [[25,'#572c16',4],[20,'#dfbc73',3],[15,'#58301d',8],[9,'#e6be77',2],[4,'#371d11',4]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius + offset, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }
  const hole = ctx.createRadialGradient(cx + 10, cy - 16, 0, cx, cy, radius);
  hole.addColorStop(0, '#20120c');
  hole.addColorStop(.78, '#160b07');
  hole.addColorStop(1, '#2f1a0e');
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = hole;
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-.32 + index * .27);
  for (let i = -3; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 12, -800);
    ctx.lineTo(i * 14, 800);
    ctx.strokeStyle = weathered ? '#8e776055' : '#f5d7a7aa';
    ctx.lineWidth = i < 0 ? 2.15 : 1.35;
    ctx.stroke();
  }
  ctx.restore();
  if (weathered) {
    for (let i = 0; i < 45; i++) {
      const x = random() * width, y = random() * height;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + random() * 34, y + random() * 14 - 7);
      ctx.strokeStyle = '#e9c18c38';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else {
    const sheen = ctx.createLinearGradient(60, 300, 370, 450);
    sheen.addColorStop(0, '#ffd5a200');
    sheen.addColorStop(.44, '#ffdcad06');
    sheen.addColorStop(.62, '#ffe4c255');
    sheen.addColorStop(.79, '#fff2d411');
    sheen.addColorStop(1, '#fff2d400');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, height);
  }
  return canvas.toDataURL('image/webp', .9);
}
