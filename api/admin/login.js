import { createSessionCookie, validateAdminCredentials } from '../../lib/auth.js';
import { errorResponse, jsonResponse, parseRequestJson } from '../../lib/http.js';

export async function POST(request) {
  try {
    const body = await parseRequestJson(request);
    if (!validateAdminCredentials(body?.username, body?.password)) {
      return errorResponse('Usuario ou senha invalidos.', 401);
    }
    return jsonResponse(
      { ok: true },
      {
        headers: {
          'Set-Cookie': createSessionCookie(request, String(body.username || '').trim())
        }
      }
    );
  } catch (error) {
    return errorResponse(error?.message || 'Falha ao configurar autenticacao.', 500);
  }
}
