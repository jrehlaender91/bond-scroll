// Draws a 1080x1350 summary card of the year (fits Instagram/WhatsApp) and shares or downloads it.

const W = 1080;
const H = 1350;
const COLORS = {
  background: "#fbf7f3",
  foreground: "#31241c",
  muted: "#7a6a60",
  rose: "#d24a5f",
  blush: "#f2dfe2",
};

export interface ShareCardInput {
  year: number;
  names: string;
  stats: { label: string; value: string }[];
  photoUrls: string[];
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, r: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  ctx.restore();
}

async function drawCard(input: ShareCardInput, withPhotos: boolean): Promise<Blob> {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";

  ctx.fillStyle = COLORS.rose;
  ctx.font = "italic 500 44px 'Playfair Display', serif";
  ctx.fillText(input.names, W / 2, 130);

  ctx.fillStyle = COLORS.foreground;
  ctx.font = "700 150px 'Playfair Display', serif";
  ctx.fillText(String(input.year), W / 2, 290);

  ctx.fillStyle = COLORS.muted;
  ctx.font = "400 36px Lato, sans-serif";
  ctx.fillText("Our Year Wrapped", W / 2, 350);

  // Photo collage: up to 4 photos in a 2x2 grid.
  const gridTop = 400;
  const gap = 20;
  const cell = 380;
  const gridLeft = (W - (2 * cell + gap)) / 2;
  const photos = withPhotos ? (await Promise.all(input.photoUrls.slice(0, 4).map(loadImage))).filter(Boolean) : [];
  for (let i = 0; i < 4; i++) {
    const x = gridLeft + (i % 2) * (cell + gap);
    const y = gridTop + Math.floor(i / 2) * (cell + gap);
    const img = photos[i] as HTMLImageElement | undefined;
    if (img) {
      drawCover(ctx, img, x, y, cell, cell, 28);
    } else {
      ctx.fillStyle = COLORS.blush;
      ctx.beginPath();
      ctx.roundRect(x, y, cell, cell, 28);
      ctx.fill();
    }
  }

  // Stats row.
  const statsTop = gridTop + 2 * cell + gap + 80;
  const colW = W / input.stats.length;
  input.stats.forEach((s, i) => {
    const cx = colW * i + colW / 2;
    ctx.fillStyle = COLORS.rose;
    ctx.font = "700 64px 'Playfair Display', serif";
    ctx.fillText(s.value, cx, statsTop);
    ctx.fillStyle = COLORS.muted;
    ctx.font = "400 28px Lato, sans-serif";
    ctx.fillText(s.label, cx, statsTop + 44);
  });

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create image"))), "image/png")
  );
}

export async function shareYearCard(input: ShareCardInput): Promise<"shared" | "downloaded"> {
  let blob: Blob;
  try {
    blob = await drawCard(input, true);
  } catch {
    // A photo the browser won't let us draw (CORS) taints the canvas; fall back to no photos.
    blob = await drawCard(input, false);
  }
  const file = new File([blob], `year-of-us-${input.year}.png`, { type: "image/png" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${input.names} — ${input.year}` });
      return "shared";
    } catch (err) {
      if ((err as Error).name === "AbortError") return "shared";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
