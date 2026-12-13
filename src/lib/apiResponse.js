export function handleApiError(err) {
  const status = Number(err?.status) || 500;
  const headers = {};
  if (err?.retryAfterSeconds) {
    headers['Retry-After'] = String(err.retryAfterSeconds);
  }
  return Response.json(
    {
      error: err?.message || 'Unexpected server error',
      errors: err?.errors || undefined,
    },
    { status, headers }
  );
}

export async function parseJsonBody(request) {
  try {
    return await request.json();
  } catch {
    const err = new Error('Invalid JSON payload');
    err.status = 400;
    throw err;
  }
}
