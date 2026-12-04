/** The size photos are saved at: plenty for an avatar, and small to upload and load. */
const SIZE = 512;

/**
 * Turns a picked image into a 512px square JPEG: cropped from the middle, turned the right way up
 * (phones store photos sideways with a note to rotate them), and small enough to upload quickly.
 * Throws if the browser can't read the file as an image.
 */
export async function squarePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  return await new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't save the photo"))), "image/jpeg", 0.86),
  );
}
