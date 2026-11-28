import { parse } from 'lossless-json';
import { auth } from './auth';
import { id, type Id } from './ids';

export type ApiError = Readonly<{ status: number; code: string; message: string; fieldErrors: Record<string, string> }>;
export class ApiFailure extends Error { constructor(readonly detail: ApiError) { super(detail.message); } }
const MAX_BYTES = 1_000_000;
const READ_TIMEOUT_MS = 10_000;
async function body(response: Response): Promise<string> {
  const text = await response.text(); if (new TextEncoder().encode(text).byteLength > MAX_BYTES) throw new Error('Response too large'); return text;
}
// Preserve every JSON numeric token as its original decimal text before validation.
function decode(text: string): unknown { return parse(text, undefined, token => token); }
function error(status: number, parsed: unknown): ApiFailure {
  const value = parsed as Partial<ApiError>;
  return new ApiFailure({ status, code: typeof value?.code === 'string' ? value.code : 'REQUEST_FAILED', message: typeof value?.message === 'string' ? value.message : 'Request could not be completed', fieldErrors: value?.fieldErrors && typeof value.fieldErrors === 'object' ? value.fieldErrors : {} });
}
export async function apiGet<T>(path: string, validate: (value: unknown) => T): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try { return await requestGet(path, validate); }
    catch (failure) { if (attempt === 1 || failure instanceof ApiFailure || (failure as DOMException).name === 'AbortError') throw failure; }
  }
  throw new Error('Unreachable');
}
async function requestGet<T>(path: string, validate: (value: unknown) => T): Promise<T> {
  const start = auth.generation(); const controller = auth.controller();
  const timer = window.setTimeout(() => controller.abort(), READ_TIMEOUT_MS);
  try {
    const response = await fetch(path, { headers: { Authorization: auth.authorization() ?? '' }, credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal });
    const parsed = decode(await body(response));
    if (auth.generation() !== start) throw new DOMException('Signed out', 'AbortError');
    if (!response.ok) { if (response.status === 401) auth.clear(); throw error(response.status, parsed); }
    return validate(parsed);
  } finally { window.clearTimeout(timer); auth.release(controller); }
}
export type Equipment = Readonly<{ id: Id; inventoryCode: string; name: string; category: string; description: string | null; available: boolean }>;
export function equipmentList(value: unknown): Equipment[] {
  if (!Array.isArray(value)) throw new Error('Unexpected equipment response');
  return value.map(item => { const row = item as Record<string, unknown>; if (typeof row.inventoryCode !== 'string' || typeof row.name !== 'string' || typeof row.category !== 'string' || typeof row.available !== 'boolean' || (row.description !== null && typeof row.description !== 'string') || typeof row.id !== 'string') throw new Error('Unexpected equipment response'); return { id: id(row.id), inventoryCode: row.inventoryCode, name: row.name, category: row.category, description: row.description as string | null, available: row.available }; });
}
