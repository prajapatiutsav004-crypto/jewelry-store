import fs from 'node:fs/promises';
import path from 'node:path';

export const dynamic = 'force-dynamic';

const EXT_TO_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

const UPLOAD_DIR = path.join(process.cwd(), 'data', 'uploads');

export async function GET(_request, { params }) {
  const { filename } = await params;
  const safeName = path.basename(String(filename || ''));
  const ext = path.extname(safeName).toLowerCase();
  const contentType = EXT_TO_MIME[ext];

  if (!safeName || safeName !== filename || !contentType) {
    return new Response('Not found', { status: 404 });
  }

  const targetPath = path.join(UPLOAD_DIR, safeName);
  try {
    const fileBuffer = await fs.readFile(/*turbopackIgnore: true*/ targetPath);
    return new Response(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response('Image not found', { status: 404 });
  }
}
