import { appendOrder } from '../lib/state.js';
import { errorResponse, jsonResponse, parseRequestJson } from '../lib/http.js';
import { readAppState, writeAppState } from '../lib/store.js';

export async function POST(request) {
  const body = await parseRequestJson(request);
  if (!body?.customerName || !body?.pickupTime || !Array.isArray(body?.items) || body.items.length === 0) {
    return errorResponse('Pedido invalido.', 400);
  }
  const orderId = body.id || `order-${Date.now()}`;
  const createdAt = body.createdAt || new Date().toISOString();
  const currentState = await readAppState();
  const nextState = appendOrder(currentState, {
    ...body,
    id: orderId,
    createdAt
  });
  const savedState = await writeAppState(nextState);
  const savedOrder = savedState.orders.find((entry) => entry.id === orderId) || savedState.orders[0];
  return jsonResponse({ ok: true, order: savedOrder }, { status: 201 });
}
