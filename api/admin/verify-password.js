import { getAuthenticatedAdmin, validateAdminCredentials } from '../../lib/auth.js';
import { errorResponse, jsonResponse, parseRequestJson } from '../../lib/http.js';

export async function POST(request) {
  try {
    const username = getAuthenticatedAdmin(request);
    if (!username) {
      return errorResponse('Nao autorizado.', 401);
    }
    const body = await parseRequestJson(request);
    if (!validateAdminCredentials(username, body?.password)) {
      return errorResponse('Senha incorreta.', 401);
    }
    return jsonResponse({ ok: true });
  } catch (error) {
    return errorResponse(error?.message || 'Falha ao validar senha.', 500);
  }
}
