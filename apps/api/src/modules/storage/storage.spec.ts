import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { JPEG_BYTES, PNG_BYTES, WEBP_BYTES } from './image-fixtures.js';
import { detectImageType } from './image-type.js';
import { StorageService } from './storage.service.js';

describe('detectImageType', () => {
  it('recognises JPEG, PNG and WebP by content', () => {
    expect(detectImageType(JPEG_BYTES)).toBe('jpeg');
    expect(detectImageType(PNG_BYTES)).toBe('png');
    expect(detectImageType(WEBP_BYTES)).toBe('webp');
  });

  it('rejects other content, even with an image-like name or MIME type', () => {
    expect(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(detectImageType(Buffer.from('GIF89a'))).toBeNull();
    expect(detectImageType(Buffer.from('MZ\x90\x00'))).toBeNull(); // executable
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});

describe('StorageService', () => {
  let dir: string;
  let storage: StorageService;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'gearflow-uploads-'));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    storage = new StorageService({
      get: () => dir,
    } as unknown as ConfigService<EnvironmentVariables, true>);
    await storage.onModuleInit();
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('writes files with a server-generated name and returns their public URL', async () => {
    const url = await storage.saveImage('products', PNG_BYTES, 'png');

    expect(url).toMatch(/^\/uploads\/products\/[0-9a-f-]{36}\.png$/);
    const file = join(dir, 'products', url.split('/').pop()!);
    expect(readFileSync(file)).toEqual(PNG_BYTES);
  });

  it('deletes stored files by URL and ignores missing files', async () => {
    const url = await storage.saveImage('products', JPEG_BYTES, 'jpeg');
    const file = join(dir, 'products', url.split('/').pop()!);

    await storage.deleteByUrl(url);
    expect(existsSync(file)).toBe(false);
    await expect(storage.deleteByUrl(url)).resolves.toBeUndefined();
  });

  it('refuses to delete anything outside the uploads folders', async () => {
    const outside = join(dir, 'keep.txt');
    writeFileSync(outside, 'keep');

    await storage.deleteByUrl('/uploads/../keep.txt');
    await storage.deleteByUrl('/uploads/products/../../keep.txt');

    expect(existsSync(outside)).toBe(true);
  });

  it('ignores images hosted elsewhere without warning', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn');

    await storage.deleteByUrl('https://upload.wikimedia.org/wikipedia/commons/a/ab/Example.jpg');

    expect(warn).not.toHaveBeenCalled();

    // Unexpected local paths are still reported.
    await storage.deleteByUrl('/uploads/../keep.txt');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
