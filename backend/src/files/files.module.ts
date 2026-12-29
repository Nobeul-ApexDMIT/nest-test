import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FileUpload } from './file-upload.entity.js';
import { File } from './file.entity.js';
import { FilesProcessor } from './files.processor.js';
import { FilesRepository } from './files.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([File, FileUpload])],
  providers: [FilesRepository, FilesProcessor],
  exports: [FilesRepository],
})
export class FilesModule {}
