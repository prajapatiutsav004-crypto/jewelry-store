import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { requireAdminSession } from '@/lib/adminSession';
import { handleApiError } from '@/lib/apiResponse';
import { defaultStore } from '@/lib/serverStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  const tempPath = path.join(os.tmpdir(), `suvarna-backup-${Date.now()}.db`);
  try {
    await requireAdminSession();
    await defaultStore.createBackupFile(tempPath);
    const buffer = await fs.readFile(tempPath);
    const dateSlug = new Date().toISOString().slice(0, 10);
    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.sqlite3',
        'Content-Disposition': `attachment; filename="suvarna-vault-${dateSlug}.db"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return handleApiError(err);
  } finally {
    await fs.rm(tempPath, { force: true }).catch(() => {});
  }
}
