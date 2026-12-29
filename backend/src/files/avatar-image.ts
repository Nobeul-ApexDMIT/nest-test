import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const FORMATS = ['jpeg', 'png', 'webp'];
const SIZE = 512;
// Stops a small file that unpacks into an enormous picture.
const MAX_PIXELS = 50_000_000;

const open = (upload: Buffer) =>
  sharp(upload, { limitInputPixels: MAX_PIXELS });

/** Reads only the start of the file, so it is quick enough for a request. */
export async function assertPicture(upload: Buffer): Promise<void> {
  const metadata = await open(upload)
    .metadata()
    .catch(() => null);
  if (
    !metadata ||
    !FORMATS.includes(metadata.format) ||
    metadata.width * metadata.height > MAX_PIXELS
  ) {
    throw new BadRequestException(
      'The picture must be a valid JPEG, PNG or WebP image',
    );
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
