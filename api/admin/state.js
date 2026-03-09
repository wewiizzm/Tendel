import { getAuthenticatedAdmin } from '../../lib/auth.js';
import { errorResponse, jsonResponse, parseRequestJson } from '../../lib/http.js';
import { readAppState, writeAppState } from '../../lib/store.js';
import { mergeAdminState, normalizeAppState } from '../../lib/state.js';

function unauthorizedResponse() {
  return errorResponse('Nao autorizado.', 401);
}

export async function GET(request) {
  try {
    if (!getAuthenticatedAdmin(request)) {
      return unauthorizedResponse();
    }
    const state = await readAppState();
    return jsonResponse(normalizeAppState(state));
  } catch (error) {
    return errorResponse(error?.message || 'Falha ao carregar estado administrativo.', 500);
  }
}

export async function PUT(request) {
  try {
    if (!getAuthenticatedAdmin(request)) {
      return unauthorizedResponse();
    }
    const body = await parseRequestJson(request);
    if (!body) {
      return errorResponse('Corpo invalido.', 400);
    }
    const currentState = await readAppState();
    const nextState = mergeAdminState(currentState, body);
    const savedState = await writeAppState(nextState);
    return jsonResponse(savedState);
  } catch (error) {
    return errorResponse(error?.message || 'Falha ao salvar estado administrativo.', 500);
  }
}
