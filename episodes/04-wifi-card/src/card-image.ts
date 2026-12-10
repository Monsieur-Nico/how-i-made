/** The card as a phone-screen PNG (1080×1920), drawn on a canvas in the page. */

const W = 1080;
const H = 1920;
const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

/** The largest font size, up to max, at which the text fits the width. */
function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, max: number, width: number) {
  let size = max;
  do {
    ctx.font = `${weight} ${size}px ${FONT}`;
    size -= 4;
  } while (ctx.measureText(text).width > width && size > 24);
}

export function cardImage(matrix: boolean[][], ssid: string, password: string | null): Promise<Blob> {
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#00705c";
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText("SCAN TO JOIN THE WI-FI", W / 2, 220);

  const side = 760;
  const cell = side / matrix.length;
  const left = (W - side) / 2;
  const top = 320;
  ctx.fillStyle = "#0a0e13";
  matrix.forEach((row, r) =>
    row.forEach((dark, c) => dark && ctx.fillRect(left + c * cell, top + r * cell, Math.ceil(cell), Math.ceil(cell))),
  );

  const label = (text: string, y: number) => {
    ctx.fillStyle = "#545b66";
    ctx.font = `600 40px ${FONT}`;
    ctx.fillText(text, W / 2, y);
  };
  const value = (text: string, y: number) => {
    ctx.fillStyle = "#14161a";
    fit(ctx, text, 650, 92, W - 140);
    ctx.fillText(text, W / 2, y);
  };
  label("Network", 1240);
  value(ssid, 1340);
  if (password !== null) {
    label("Password", 1480);
    value(password || "—", 1580);
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}
