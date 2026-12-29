import sharp from 'sharp';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
/** No GIF. No SVG either: it is a document that can carry scripts and links. */
export const ALLOWED_PICTURES = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'image/avif': 'AVIF',
  'image/tiff': 'TIFF',
};
const SIZE = 512;
// Stops a small file that unpacks into an enormous picture.
const MAX_PIXELS = 50_000_000;

const open = (upload: Buffer) =>
  sharp(upload, { limitInputPixels: MAX_PIXELS });

/**
 * Goes by the file's content: its name and declared type can be faked. Reads
 * only the start of the file, so it is quick enough for a request.
 */
export async function isAllowedPicture(upload: Buffer): Promise<boolean> {
  try {
    const { mediaType, width, height } = await open(upload).metadata();
    return (
      mediaType !== undefined &&
      Object.hasOwn(ALLOWED_PICTURES, mediaType) &&
      width * height <= MAX_PIXELS
    );
  } catch {
    return false; // not an image at all
  }
}

/**
 * Turns an upload into a 512x512 WebP, or null when the picture is damaged.
 * Redrawing it proves it is a picture, whatever its name claims, and drops
 * hidden data such as GPS coordinates.
 */
export function toAvatarImage(upload: Buffer): Promise<Buffer | null> {
  return open(upload)
    .autoOrient()
    .resize(SIZE, SIZE, { fit: 'cover' })
    .webp({ quality: 82 })
    .toBuffer()
    .catch(() => null);
}
