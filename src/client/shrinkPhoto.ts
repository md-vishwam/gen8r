// A phone photo runs to many megabytes. Sent as taken it is slow on mobile
// data and some hosts refuse it outright, so the browser sends a smaller copy.
// The server makes its own working copy from whatever arrives.

const LONGEST_SIDE = 2048;
const QUALITY = 0.9;
const SMALL_ENOUGH_BYTES = 1_500_000;

function encode(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
}

// A file the browser cannot draw goes up untouched, and the server decides.
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.size <= SMALL_ENOUGH_BYTES) return file;
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) return file;

  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const pen = canvas.getContext("2d");
  if (!pen) return file;
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();

  const smaller = await encode(canvas);
  if (!smaller || smaller.size >= file.size) return file;
  return new File([smaller], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" });
}
