import { jsonResponse } from '../lib/http.js';
import { readAppState } from '../lib/store.js';
import { buildPublicState } from '../lib/state.js';

export async function GET() {
  const state = await readAppState();
  return jsonResponse(buildPublicState(state));
}
