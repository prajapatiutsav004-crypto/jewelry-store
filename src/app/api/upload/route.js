import fs from 'node:fs/promises';
import path from 'node:path';
import { requireAdminSession } from '@/lib/adminSession';
import { handleApiError } from '@/lib/apiResponse';
import { MAX_PRODUCT_IMAGES } from '@/lib/formatters';

export const dynamic = 'force-dynamic';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

function detectImageSignature(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  // AVIF: ....ftypavif / ftypavis
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') return 'avif';
  }
  return null;
}

const UPLOAD_DIR = path.join(process.cwd(), 'data', 'uploads');

export async function POST(request) {
  try {
    await requireAdminSession();
    const formData = await request.formData();
    const files = formData
      .getAll('files')
      .filter((entry) => entry && typeof entry.arrayBuffer === 'function' && entry.size > 0);

    if (files.length === 0) {
      const err = new Error('Choose at least one image file to upload.');
      err.status = 400;
      throw err;
    }

    if (files.length > MAX_PRODUCT_IMAGES) {
      const err = new Error(`Upload at most ${MAX_PRODUCT_IMAGES} images at a time.`);
      err.status = 400;
      throw err;
    }

    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const urls = [];

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const ext = MIME_TO_EXT[file.type];
      if (!ext) {
        const err = new Error(`Unsupported image format "${file.type || file.name}". Use JPG, PNG, WebP, or AVIF.`);
        err.status = 400;
        throw err;
      }
      if (file.size > MAX_FILE_BYTES) {
        const err = new Error(`"${file.name}" exceeds the 8 MB per-image limit.`);
        err.status = 400;
        throw err;
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const detectedExt = detectImageSignature(buffer);
      if (!detectedExt) {
        const err = new Error(`"${file.name}" is not a valid JPG, PNG, WebP, or AVIF image file.`);
        err.status = 400;
        throw err;
      }

      const safeBase = path
        .basename(file.name, path.extname(file.name))
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 32) || 'piece';
      const filename = `${Date.now()}-${i}-${safeBase}.${detectedExt}`;
      await fs.writeFile(path.join(UPLOAD_DIR, filename), buffer);
      urls.push(`/api/media/${filename}`);
    }

    return Response.json({ urls }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
