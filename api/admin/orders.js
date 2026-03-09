import { getAuthenticatedAdmin } from '../../lib/auth.js';
import { errorResponse, jsonResponse, parseRequestJson } from '../../lib/http.js';
import { readAppState, writeAppState } from '../../lib/store.js';
import { updateOrderStatus } from '../../lib/state.js';

function unauthorizedResponse() {
  return errorResponse('Nao autorizado.', 401);
}

export async function PATCH(request) {
  try {
    if (!getAuthenticatedAdmin(request)) {
      return unauthorizedResponse();
    }
    const body = await parseRequestJson(request);
    const orderId = String(body?.orderId || '').trim();
    if (!orderId) {
      return errorResponse('Pedido nao informado.', 400);
    }
    const currentState = await readAppState();
    const orderExists = currentState.orders.some((entry) => entry.id === orderId);
    if (!orderExists) {
      return errorResponse('Pedido nao encontrado.', 404);
    }
    const nextState = updateOrderStatus(currentState, orderId, Boolean(body?.isReady));
    const savedState = await writeAppState(nextState);
    return jsonResponse(savedState);
  } catch (error) {
    return errorResponse(error?.message || 'Falha ao atualizar pedido.', 500);
  }
}
