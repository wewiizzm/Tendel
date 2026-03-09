import { createClearedSessionCookie } from '../../lib/auth.js';
import { jsonResponse } from '../../lib/http.js';

export async function POST(request) {
  try {
    return jsonResponse(
      { ok: true },
      {
        headers: {
          'Set-Cookie': createClearedSessionCookie(request)
        }
      }
    );
  } catch (error) {
    return jsonResponse({ error: error?.message || 'Falha ao encerrar sessao.' }, { status: 500 });
  }
}
