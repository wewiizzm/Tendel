import { DEFAULT_STATE } from './default-state.js';

const ORDER_STATUS_PENDING = 'pending';
const ORDER_STATUS_READY = 'ready';

export function normalizeCategoryId(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function categoryLabelFromId(categoryId) {
  return String(categoryId || '')
    .split('-')
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(' ') || 'Categoria';
}

export function formatCategoryLabel(value, fallback = 'Categoria') {
  const normalized = String(value || '').trim().replace(/\s+/g, ' ');
  return normalized || fallback;
}

export function normalizeTimeValue(value, fallback = '00:00') {
  if (typeof value !== 'string' || !/^\d{2}:\d{2}$/.test(value.trim())) {
    return fallback;
  }
  const [hoursText, minutesText] = value.trim().split(':');
  const hours = Number.parseInt(hoursText, 10);
  const minutes = Number.parseInt(minutesText, 10);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) {
    return fallback;
  }
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return fallback;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function normalizeText(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function parsePriceValue(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, value);
  }
  const sanitized = String(value || '').trim().replace(/[^\d,.-]/g, '');
  if (!sanitized) {
    return 0;
  }
  let numeric = sanitized;
  if (numeric.includes(',') && numeric.includes('.')) {
    numeric = numeric.replace(/\./g, '').replace(',', '.');
  } else if (numeric.includes(',')) {
    numeric = numeric.replace(',', '.');
  }
  const parsed = Number.parseFloat(numeric);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function normalizeDateTimeValue(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString();
}

function normalizeOrderStatus(value) {
  return value === ORDER_STATUS_READY ? ORDER_STATUS_READY : ORDER_STATUS_PENDING;
}

function normalizeCategories(input) {
  const source = Array.isArray(input) ? input : DEFAULT_STATE.categories;
  const normalized = [];
  const usedIds = new Set();
  source.forEach((entry) => {
    const id = normalizeCategoryId(entry?.id || entry?.value || entry);
    if (!id || usedIds.has(id)) {
      return;
    }
    normalized.push({
      id,
      label: formatCategoryLabel(entry?.label || entry?.name || categoryLabelFromId(id), categoryLabelFromId(id)),
      hidden: Boolean(entry?.hidden)
    });
    usedIds.add(id);
  });
  return normalized.length > 0 ? normalized : DEFAULT_STATE.categories.map((entry) => ({ ...entry }));
}

function normalizeMenu(input, categories) {
  const source = Array.isArray(input) ? input : DEFAULT_STATE.menu;
  const normalized = [];
  const usedIds = new Set();
  const categoryIds = new Set(categories.map((entry) => entry.id));
  source.forEach((entry, index) => {
    const itemId = normalizeText(entry?.id, `item-${index + 1}`);
    if (usedIds.has(itemId)) {
      return;
    }
    const category = normalizeCategoryId(entry?.category) || categories[0]?.id || 'lanches';
    if (!categoryIds.has(category)) {
      categories.push({
        id: category,
        label: categoryLabelFromId(category),
        hidden: false
      });
      categoryIds.add(category);
    }
    normalized.push({
      id: itemId,
      category,
      title: normalizeText(entry?.title, `Item ${index + 1}`),
      ingredients: normalizeText(entry?.ingredients, 'Ingredientes não informados.'),
      unitPrice: parsePriceValue(entry?.unitPrice),
      hidden: Boolean(entry?.hidden),
      outOfStock: Boolean(entry?.outOfStock)
    });
    usedIds.add(itemId);
  });
  return normalized.length > 0 ? normalized : DEFAULT_STATE.menu.map((entry) => ({ ...entry }));
}

function normalizeOrders(input) {
  const source = Array.isArray(input) ? input : [];
  return source
    .map((entry, index) => {
      const status = normalizeOrderStatus(entry?.status);
      return {
        id: normalizeText(entry?.id, `order-${index + 1}`),
        customerName: normalizeText(entry?.customerName, 'Cliente não informado'),
        pickupTime: normalizeTimeValue(entry?.pickupTime, '00:00'),
        notes: normalizeText(entry?.notes, ''),
        total: parsePriceValue(entry?.total),
        totalFormatted: normalizeText(entry?.totalFormatted, ''),
        createdAt: normalizeDateTimeValue(entry?.createdAt) || new Date().toISOString(),
        status,
        readyAt: status === ORDER_STATUS_READY ? normalizeDateTimeValue(entry?.readyAt) : null,
        items: Array.isArray(entry?.items)
          ? entry.items.map((item, itemIndex) => ({
              id: normalizeText(item?.id, `item-${itemIndex + 1}`),
              title: normalizeText(item?.title, 'Item'),
              quantity: Math.max(1, Number.parseInt(item?.quantity, 10) || 1),
              ingredients: normalizeText(item?.ingredients, 'Ingredientes não informados.'),
              note: normalizeText(item?.note, ''),
              totalPrice: parsePriceValue(item?.totalPrice),
              totalFormatted: normalizeText(item?.totalFormatted, '')
            }))
          : []
      };
    })
    .slice(0, 200);
}

export function normalizeAppState(input = {}) {
  const categories = normalizeCategories(input.categories);
  const menu = normalizeMenu(input.menu, categories);
  return {
    version: 1,
    updatedAt: normalizeDateTimeValue(input.updatedAt),
    ordersPaused: Boolean(input.ordersPaused),
    ordersOpenTime: normalizeTimeValue(input.ordersOpenTime, DEFAULT_STATE.ordersOpenTime),
    ordersCloseTime: normalizeTimeValue(input.ordersCloseTime, DEFAULT_STATE.ordersCloseTime),
    categories,
    menu,
    orders: normalizeOrders(input.orders)
  };
}

export function buildPublicState(state) {
  const normalized = normalizeAppState(state);
  return {
    updatedAt: normalized.updatedAt,
    ordersPaused: normalized.ordersPaused,
    ordersOpenTime: normalized.ordersOpenTime,
    ordersCloseTime: normalized.ordersCloseTime,
    categories: normalized.categories,
    menu: normalized.menu
  };
}

export function mergeAdminState(currentState, payload) {
  return normalizeAppState({
    ...currentState,
    ...payload,
    orders: currentState.orders
  });
}

export function appendOrder(currentState, orderEntry) {
  const nextState = normalizeAppState(currentState);
  nextState.orders = normalizeOrders([
    {
      ...orderEntry,
      status: ORDER_STATUS_PENDING,
      readyAt: null
    },
    ...nextState.orders
  ]);
  return nextState;
}

export function updateOrderStatus(currentState, orderId, isReady) {
  const nextState = normalizeAppState(currentState);
  nextState.orders = nextState.orders.map((order) => {
    if (order.id !== orderId) {
      return order;
    }
    return {
      ...order,
      status: isReady ? ORDER_STATUS_READY : ORDER_STATUS_PENDING,
      readyAt: isReady ? new Date().toISOString() : null
    };
  });
  return nextState;
}
