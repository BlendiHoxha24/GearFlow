import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { IMAGE_EXTENSIONS, type ImageType } from './image-type.js';

/** Public URL prefix under which uploaded files are served. */
export const UPLOADS_URL_PREFIX = '/uploads';

/** Folders (relative to UPLOAD_DIR) that files may be written to. */
export type StorageFolder = 'products';

const STORED_FILE_PATTERN = /^\/uploads\/(products)\/([0-9a-f-]{36}\.(?:jpg|png|webp))$/;

/**
 * Stores uploaded files on the local disk under UPLOAD_DIR.
 * File names are always generated on the server (UUID + extension from the
 * detected content type), so client-supplied names can never cause path
 * traversal or overwrite existing files.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  readonly root: string;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    const dir = config.get('UPLOAD_DIR', { infer: true });
    this.root = isAbsolute(dir) ? dir : resolve(process.cwd(), dir);
  }

  async onModuleInit(): Promise<void> {
    await mkdir(join(this.root, 'products'), { recursive: true });
    this.logger.log(`Storing uploads in ${this.root}`);
  }

  /** Writes an image and returns its public URL, e.g. /uploads/products/<uuid>.webp */
  async saveImage(folder: StorageFolder, data: Buffer, type: ImageType): Promise<string> {
    const fileName = `${randomUUID()}.${IMAGE_EXTENSIONS[type]}`;
    await mkdir(join(this.root, folder), { recursive: true });
    // 'wx' fails instead of overwriting if the file somehow exists.
    await writeFile(join(this.root, folder, fileName), data, { flag: 'wx' });
    return `${UPLOADS_URL_PREFIX}/${folder}/${fileName}`;
  }

  /**
   * Deletes a stored file by its public URL. Unknown or malformed URLs are
   * ignored, as are files that no longer exist. Never throws.
   */
  async deleteByUrl(url: string): Promise<void> {
    // Images hosted elsewhere (e.g. the demo catalogue's) have no local file to delete.
    if (/^https?:\/\//i.test(url)) return;
    const match = STORED_FILE_PATTERN.exec(url);
    if (!match) {
      this.logger.warn(`Refusing to delete unexpected file URL: ${url}`);
      return;
    }
    try {
      await unlink(join(this.root, match[1], match[2]));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.error(`Could not delete ${url}: ${(error as Error).message}`);
      }
    }
  }

  async deleteManyByUrl(urls: string[]): Promise<void> {
    await Promise.all(urls.map((url) => this.deleteByUrl(url)));
  }
}
