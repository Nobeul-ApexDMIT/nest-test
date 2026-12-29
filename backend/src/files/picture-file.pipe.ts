import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import { ALLOWED_PICTURES, isAllowedPicture } from './avatar-image.js';
import type { Upload } from './files.repository.js';

/** Requires a file that is an image, but not a GIF: @UploadedFile(PictureFilePipe). */
@Injectable()
export class PictureFilePipe implements PipeTransform<
  Upload | undefined,
  Promise<Upload>
> {
  async transform(file: Upload | undefined): Promise<Upload> {
    if (!file) {
      throw new BadRequestException('Send a picture in the field "file"');
    }
    if (!(await isAllowedPicture(file.buffer))) {
      const names = Object.values(ALLOWED_PICTURES).join(', ');
      throw new BadRequestException(
        `The file must be a valid image of one of these types: ${names}`,
      );
    }
    return file;
  }
}
