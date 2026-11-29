import { parse, stringify } from 'lossless-json';
import { auth } from './auth';
import { cache } from './cache';
export { equipmentList } from './contracts';
export type { Equipment } from './contracts';

export type ApiError = Readonly<{ status: number; code: string; message: string; fieldErrors: Record<string, string> }>;
export class ApiFailure extends Error { constructor(readonly detail: ApiError) { super(detail.message); } }
export const MAX_RESPONSE_BYTES = 1_048_576;
const reads = new Set<AbortController>();
const queries = new Map<string, AbortController>();
const mutations = new Set<string>();
const abort = () => new DOMException('Request no longer current', 'AbortError');
const failure = (status: number, code: string, message: string, fieldErrors = {}) => new ApiFailure({ status, code, message, fieldErrors });
const unknownWrite = () => failure(0, 'WRITE_OUTCOME_UNKNOWN', 'We could not confirm the result. Check the latest history before trying again.');
const messages: Record<string, string> = {
  VALIDATION_FAILED: 'Check the highlighted values.', INVALID_LOAN_DATES: 'Due date must follow borrowing date.',
  INVALID_RETURN_DATE: 'Return date must not precede borrowing date.', DUPLICATE_EMAIL: 'Email is already registered.',
  DUPLICATE_INVENTORY_CODE: 'Inventory code is already registered.', EQUIPMENT_UNAVAILABLE: 'This equipment is already on loan.',
  LOAN_ALREADY_RETURNED: 'This loan has already been returned.', EQUIPMENT_HAS_HISTORY: 'Equipment with lending history cannot be deleted.',
  STUDENT_NOT_FOUND: 'The student is no longer available.', EQUIPMENT_NOT_FOUND: 'The equipment is no longer available.',
  LOAN_NOT_FOUND: 'The loan is no longer available.', BROWSER_REQUEST_REJECTED: 'This browser request could not be authorized.'
};
function apiError(status: number, value: unknown): ApiFailure {
  const row = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const code = typeof row.code === 'string' && Object.hasOwn(messages, row.code) ? row.code :
    status === 403 ? 'BROWSER_REQUEST_REJECTED' : status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED';
  const fields: Record<string, string> = {};
  if (row.fieldErrors && typeof row.fieldErrors === 'object') {
    for (const name of ['name', 'email', 'inventoryCode', 'category', 'description', 'borrowingDate', 'dueDate', 'returnDate', 'studentId', 'equipmentId']) {
      if (Object.hasOwn(row.fieldErrors, name)) fields[name] = 'Check this value.';
    }
  }
  return failure(status, code, messages[code] ?? (status === 404 ? 'The requested record is no longer available.' : 'The request could not be completed.'), fields);
}
async function boundedBody(response: Response): Promise<string> {
  const declared = Number(response.headers.get('content-length'));
  if (declared > MAX_RESPONSE_BYTES) { await response.body?.cancel(); throw failure(response.status, 'RESPONSE_TOO_LARGE', 'The response is too large. Narrow the request.'); }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0, text = '';
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      total += next.value.byteLength;
      if (total > MAX_RESPONSE_BYTES) { await reader.cancel(); throw failure(response.status, 'RESPONSE_TOO_LARGE', 'The response is too large. Narrow the request.'); }
      text += decoder.decode(next.value, { stream: true });
    }
    return text + decoder.decode();
  } finally { reader.releaseLock(); }
}
function apiPath(path: string): string {
  if (!path.startsWith('/api/') || path.includes('\\') || /[\r\n#]/.test(path)) throw failure(0, 'INVALID_PATH', 'Use a local API path.');
  return path;
}
function ensureCurrent(generation: number, controller: AbortController) {
  if (auth.generation() !== generation || controller.signal.aborted) throw abort();
}
function controllerFor(signal?: AbortSignal) {
  const controller = auth.controller();
  const cancel = () => controller.abort();
  if (signal?.aborted) controller.abort(); else signal?.addEventListener('abort', cancel, { once: true });
  return { controller, release: () => { signal?.removeEventListener('abort', cancel); auth.release(controller); } };
}
async function exchange<T>(method: string, path: string, validate: (value: unknown) => T,
    controller: AbortController, generation: number, payload?: string, expectedStatus?: number): Promise<T> {
  ensureCurrent(generation, controller);
  const header = auth.authorization();
  if (!header) throw failure(401, 'UNAUTHORIZED', 'Sign in to continue.');
  let timedOut = false;
  const timer = window.setTimeout(() => { timedOut = true; controller.abort(); }, method === 'GET' ? 10_000 : 15_000);
  try {
    const response = await fetch(path, { method, body: payload,
      headers: { Authorization: header, ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }) },
      credentials: 'omit', cache: 'no-store', redirect: 'error', signal: controller.signal });
    ensureCurrent(generation, controller);
    if (response.status === 401) {
      auth.clear();
      try { await response.body?.cancel(); } catch { /* Access is already cleared even if the body is broken. */ }
      throw failure(401, 'UNAUTHORIZED', 'Sign in again to continue.');
    }
    let parsed: unknown;
    try { const text = await boundedBody(response); parsed = text ? parse(text) : null; }
    catch (error) {
      if (error instanceof ApiFailure) throw error;
      if (controller.signal.aborted) throw error;
      if (!response.ok) throw apiError(response.status, null);
      throw failure(response.status, 'INVALID_RESPONSE', 'The server returned an unexpected response.');
    }
    ensureCurrent(generation, controller);
    if (!response.ok) throw apiError(response.status, parsed);
    if (expectedStatus !== undefined && response.status !== expectedStatus) throw failure(response.status, 'INVALID_RESPONSE', 'The server returned an unexpected response.');
    try { return validate(parsed); }
    catch { throw failure(response.status, 'INVALID_RESPONSE', 'The server returned an unexpected response.'); }
  } catch (error) {
    if (error instanceof ApiFailure && error.detail.code === 'UNAUTHORIZED') throw error;
    if (auth.generation() !== generation) throw abort();
    if (error instanceof ApiFailure) {
      if (method !== 'GET' && (error.detail.code === 'INVALID_RESPONSE' || error.detail.code === 'RESPONSE_TOO_LARGE')) throw unknownWrite();
      throw error;
    }
    if (method !== 'GET') throw unknownWrite();
    if (timedOut) throw failure(0, 'READ_TIMEOUT', 'The read timed out. Try again.');
    if (controller.signal.aborted) throw abort();
    throw failure(0, 'NETWORK_ERROR', 'The service could not be reached. Check the connection.');
  } finally { window.clearTimeout(timer); }
}
export type ReadOptions = { signal?: AbortSignal; queryKey?: string; cacheKey?: string };
export function cancelReads() { reads.forEach(controller => controller.abort()); queries.clear(); }
export async function apiGet<T>(path: string, validate: (value: unknown) => T, options: ReadOptions = {}): Promise<T> {
  apiPath(path);
  const generation = auth.generation(), revision = cache.revision();
  const { controller, release } = controllerFor(options.signal);
  if (options.queryKey) { queries.get(options.queryKey)?.abort(); queries.set(options.queryKey, controller); }
  reads.add(controller);
  try {
    ensureCurrent(generation, controller);
    if (!auth.authorization()) throw failure(401, 'UNAUTHORIZED', 'Sign in to continue.');
    if (options.cacheKey) { const cached = cache.get<T>(options.cacheKey); if (cached !== undefined) return cached; }
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const value = await exchange('GET', path, validate, controller, generation);
        ensureCurrent(generation, controller);
        if (cache.revision() !== revision) throw abort();
        if (options.cacheKey) cache.set(options.cacheKey, value);
        return value;
      } catch (error) {
        if (attempt || !(error instanceof ApiFailure) || error.detail.code !== 'NETWORK_ERROR') throw error;
      }
    }
    throw abort();
  } finally {
    reads.delete(controller);
    if (options.queryKey && queries.get(options.queryKey) === controller) queries.delete(options.queryKey);
    release();
  }
}
export function serializeMutation(payload: unknown): string {
  try {
    const text = stringify(payload);
    if (text !== undefined) return text;
  } catch {}
  throw failure(0, 'INVALID_PAYLOAD', 'Provide a valid JSON request body.');
}
export async function apiMutate<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, payload: unknown,
    validate: (value: unknown) => T, options: { mutationKey?: string; invalidate: readonly string[]; signal?: AbortSignal; expectedStatus?: number }): Promise<T> {
  apiPath(path);
  const key = `${auth.generation()}:${options.mutationKey ?? `${method}:${path}`}`;
  if (options.signal?.aborted) throw abort();
  if (mutations.has(key)) throw failure(0, 'MUTATION_PENDING', 'This action is already in progress.');
  const body = payload === undefined ? undefined : serializeMutation(payload);
  const related = path.startsWith('/api/students') ? ['students:', 'student:', 'loans:', 'overdue:', 'overview:'] :
    path.startsWith('/api/equipment') ? ['equipment:', 'loans:', 'overdue:', 'overview:'] :
    path.startsWith('/api/loans') ? ['equipment:', 'loans:', 'overdue:', 'overview:', 'student:', 'students:'] : [];
  const invalidation = [...new Set([...related, ...options.invalidate])];
  const generation = auth.generation();
  const { controller, release } = controllerFor(options.signal);
  ensureCurrent(generation, controller);
  mutations.add(key);
  try {
    const value = await exchange(method, path, validate, controller, generation, body, options.expectedStatus);
    cache.invalidate(invalidation);
    return value;
  } catch (error) {
    if (error instanceof ApiFailure && error.detail.code === 'WRITE_OUTCOME_UNKNOWN') cache.invalidate(invalidation);
    throw error;
  } finally { mutations.delete(key); release(); }
}
