import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import type { StoredFile } from '../storage/file-storage.js';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const FORMATS = ['jpeg', 'png', 'webp'];
const SIZE = 512;
// Stops a small file that unpacks into an enormous picture.
const MAX_PIXELS = 50_000_000;

/**
 * Turns an upload into a 512x512 WebP. Redrawing it proves it is a picture,
 * whatever its name claims, and drops hidden data such as GPS coordinates.
 */
export async function toAvatarImage(upload: Buffer): Promise<StoredFile> {
  try {
    const image = sharp(upload, { limitInputPixels: MAX_PIXELS });
    const { format } = await image.metadata();
    if (FORMATS.includes(format)) {
      const body = await image
        .autoOrient()
        .resize(SIZE, SIZE, { fit: 'cover' })
        .webp({ quality: 82 })
        .toBuffer();
      return { body, contentType: 'image/webp' };
    }
  } catch {
    // Not a readable picture: answered below, like an unsupported format.
  }
  throw new BadRequestException(
    'The picture must be a valid JPEG, PNG or WebP image',
  );
}
