import path from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { DEFAULT_STATE } from './default-state.js';
import { normalizeAppState } from './state.js';

const STATE_BLOB_PATH = 'internal/app-state.json';
const LOCAL_STATE_FILE = path.join(process.cwd(), 'data', 'app-state.json');
const BLOB_ACCESS_MODES = ['private', 'public'];

let cachedBlobModule = null;

async function getBlobModule() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return null;
  }
  if (cachedBlobModule) {
    return cachedBlobModule;
  }
  cachedBlobModule = import('@vercel/blob');
  return cachedBlobModule;
}

async function readBlobText(pathname) {
  const blobModule = await getBlobModule();
  if (!blobModule) {
    return null;
  }
  let lastError = null;
  for (const access of BLOB_ACCESS_MODES) {
    try {
      const result = await blobModule.get(pathname, { access });
      if (!result || result.statusCode !== 200 || !result.stream) {
        continue;
      }
      return await new Response(result.stream).text();
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError) {
    throw lastError;
  }
  return null;
}

function buildBlobWriteError(error) {
  const detail = String(error?.message || '').trim();
  if (!detail) {
    return new Error('Falha ao gravar no Vercel Blob. Confirme se o Blob store esta conectado ao projeto.');
  }
  return new Error(
    `Falha ao gravar no Vercel Blob. Confirme se o Blob store esta conectado ao projeto e se o token pertence a ele. Detalhe: ${detail}`
  );
}

async function writeBlobText(pathname, value) {
  const blobModule = await getBlobModule();
  if (!blobModule) {
    if (process.env.VERCEL) {
      throw new Error('BLOB_READ_WRITE_TOKEN ausente. Conecte um Blob ao projeto na Vercel.');
    }
    return false;
  }
  let lastError = null;
  for (const access of BLOB_ACCESS_MODES) {
    try {
      await blobModule.put(pathname, value, {
        access,
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: 'application/json',
        cacheControlMaxAge: 60
      });
      return true;
    } catch (error) {
      lastError = error;
    }
  }
  throw buildBlobWriteError(lastError);
}

async function readLocalText() {
  try {
    return await readFile(LOCAL_STATE_FILE, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

async function writeLocalText(value) {
  await mkdir(path.dirname(LOCAL_STATE_FILE), { recursive: true });
  await writeFile(LOCAL_STATE_FILE, value, 'utf8');
}

export async function readAppState() {
  const rawText = (await readBlobText(STATE_BLOB_PATH)) ?? (await readLocalText());
  if (!rawText) {
    return normalizeAppState(DEFAULT_STATE);
  }
  try {
    return normalizeAppState(JSON.parse(rawText));
  } catch (_) {
    return normalizeAppState(DEFAULT_STATE);
  }
}

export async function writeAppState(nextState) {
  const normalized = normalizeAppState({
    ...nextState,
    updatedAt: new Date().toISOString()
  });
  const serialized = JSON.stringify(normalized, null, 2);
  const wroteBlob = await writeBlobText(STATE_BLOB_PATH, serialized);
  if (!wroteBlob) {
    await writeLocalText(serialized);
  }
  return normalized;
}
