import { afterEach, expect, test, vi } from 'vitest';
import { apiGet, apiMutate, cancelReads, equipmentList, MAX_RESPONSE_BYTES, serializeMutation } from './client';
import { auth } from './auth';
import { cache } from './cache';
import { id, idToken } from './ids';
import { student, studentPage, studentLookup, loan, noContent } from './contracts';

const inventory = '[{"id":9007199254740993,"inventoryCode":"X","name":"Camera","category":"Media","description":null,"available":true}]';
function signIn() { const ticket = auth.begin('staff', 'pÃ¤ss'); auth.confirm(ticket); }
function stubResponse(body: string, status = 200) { const mock = vi.fn().mockResolvedValue(new Response(body, { status })); vi.stubGlobal('fetch', mock); return mock; }
afterEach(() => { auth.clear(); cancelReads(); vi.unstubAllGlobals(); vi.useRealTimers(); });

test('credentials do not authorize the shell before the protected read succeeds', () => {
  const ticket = auth.begin('staff', 'password');
  expect(auth.signedIn()).toBe(false);
  auth.confirm(ticket); expect(auth.signedIn()).toBe(true);
  auth.clear(); expect(() => auth.confirm(ticket)).toThrow();
});
test('uses nonambient options and preserves numeric ID tokens', async () => {
  signIn(); const mock = stubResponse(inventory);
  expect((await apiGet('/api/equipment', equipmentList))[0].id).toBe('9007199254740993');
  expect(mock.mock.calls[0][1]).toMatchObject({ credentials: 'omit', cache: 'no-store', redirect: 'error', method: 'GET' });
});
test('a malformed 401 clears credentials/cache without replay or parsing', async () => {
  signIn(); cache.set('equipment:list', ['private']); const mock = stubResponse('not JSON', 401);
  await expect(apiGet('/api/equipment', equipmentList)).rejects.toMatchObject({ detail: { status: 401, code: 'UNAUTHORIZED' } });
  expect(auth.signedIn()).toBe(false); expect(auth.authorization()).toBeNull(); expect(cache.get('equipment:list')).toBeUndefined(); expect(mock).toHaveBeenCalledTimes(1);
});
test.each([400, 403, 404, 409, 500])('HTTP %i is safely mapped and never retried', async status => {
  signIn(); const mock = stubResponse('{"message":"SQL private credential","fieldErrors":{"email":"private value"}}', status);
  const result = await apiGet('/api/equipment', equipmentList).catch(error => error);
  expect(result).toMatchObject({ detail: { status, fieldErrors: { email: 'Check this value.' } } });
  expect(result.message).not.toContain('private');
  expect(mock).toHaveBeenCalledTimes(1);
});
test('only transient network reads retry, once', async () => {
  signIn(); const mock = vi.fn().mockRejectedValueOnce(new TypeError('network')).mockResolvedValueOnce(new Response(inventory)); vi.stubGlobal('fetch', mock);
  expect(await apiGet('/api/equipment', equipmentList)).toHaveLength(1); expect(mock).toHaveBeenCalledTimes(2);
});
test('malformed or stringly typed numeric responses are rejected without retry', async () => {
  signIn(); const mock = stubResponse(inventory.replace('9007199254740993', '"9007199254740993"'));
  await expect(apiGet('/api/equipment', equipmentList)).rejects.toMatchObject({ detail: { code: 'INVALID_RESPONSE' } }); expect(mock).toHaveBeenCalledTimes(1);
});
test('streaming response limit cancels without draining or retrying', async () => {
  signIn(); let pulled = 0, canceled = false;
  const stream = new ReadableStream({ pull(controller) { pulled++; controller.enqueue(new Uint8Array(400_000)); }, cancel() { canceled = true; } }, { highWaterMark: 0 });
  const mock = vi.fn().mockResolvedValue(new Response(stream)); vi.stubGlobal('fetch', mock);
  await expect(apiGet('/api/equipment', equipmentList)).rejects.toMatchObject({ detail: { code: 'RESPONSE_TOO_LARGE' } });
  expect(canceled).toBe(true); expect(pulled).toBe(3); expect(mock).toHaveBeenCalledTimes(1); expect(MAX_RESPONSE_BYTES).toBeLessThan(1_200_000);
});
test('content-length rejection cancels before reading', async () => {
  signIn(); const stream = new ReadableStream({ pull() { throw new Error('must not read'); } }, { highWaterMark: 0 });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(stream, { headers: { 'content-length': '9999999' } })));
  await expect(apiGet('/api/equipment', equipmentList)).rejects.toMatchObject({ detail: { code: 'RESPONSE_TOO_LARGE' } });
});
test('superseded searches cannot return or cache an older result', async () => {
  signIn(); let release!: (value: Response) => void;
  const mock = vi.fn().mockImplementationOnce(() => new Promise(resolve => { release = resolve; })).mockResolvedValueOnce(new Response(inventory)); vi.stubGlobal('fetch', mock);
  const first = apiGet('/api/equipment?q=old', equipmentList, { queryKey: 'search', cacheKey: 'equipment:old' }).catch(error => error);
  await apiGet('/api/equipment?q=new', equipmentList, { queryKey: 'search', cacheKey: 'equipment:new' });
  release(new Response(inventory)); expect((await first).name).toBe('AbortError'); expect(cache.get('equipment:old')).toBeUndefined(); expect(cache.get('equipment:new')).toBeDefined();
});
test('sign-out and mutation invalidation prevent late reads from repopulating private data', async () => {
  signIn(); let release!: (value: Response) => void;
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => new Promise(resolve => { release = resolve; })));
  const read = apiGet('/api/equipment', equipmentList, { cacheKey: 'equipment:list' }).catch(error => error);
  auth.clear(); release(new Response(inventory)); expect((await read).name).toBe('AbortError'); expect(cache.get('equipment:list')).toBeUndefined();
  signIn(); const next = apiGet('/api/equipment', equipmentList, { cacheKey: 'equipment:list' }).catch(error => error);
  cache.afterLoanChange(); release(new Response(inventory)); expect((await next).name).toBe('AbortError'); expect(cache.get('equipment:list')).toBeUndefined();
});
test('caller cancellation and route cleanup discard reads', async () => {
  signIn(); const controller = new AbortController(); controller.abort();
  await expect(apiGet('/api/equipment', equipmentList, { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
});
test('all long boundaries serialize as exact unquoted integer tokens', async () => {
  for (const value of ['1','9007199254740991','9007199254740992','9007199254740993','9223372036854775807']) {
    expect(serializeMutation({ studentId: idToken(id(value)) })).toBe('{"studentId":'+value+'}');
  }
  signIn(); const mock = stubResponse('{"id":9223372036854775807,"name":"Test","email":"test@example.test"}', 201);
  const result = await apiMutate('POST', '/api/students', { name: 'Test', email: 'test@example.test' }, student, { invalidate: ['students:'] });
  expect(result.id).toBe('9223372036854775807'); expect(mock.mock.calls[0][1].headers['Content-Type']).toBe('application/json');
});
test('pending duplicate writes are blocked and confirmed writes invalidate related cache', async () => {
  signIn(); cache.set('students:page', ['old']); let release!: (value: Response) => void;
  const mock = vi.fn().mockImplementation(() => new Promise(resolve => { release = resolve; })); vi.stubGlobal('fetch', mock);
  const first = apiMutate('POST', '/api/students', {}, student, { invalidate: ['students:'] });
  await expect(apiMutate('POST', '/api/students', {}, student, { invalidate: ['students:'] })).rejects.toMatchObject({ detail: { code: 'MUTATION_PENDING' } });
  release(new Response('{"id":1,"name":"Test","email":"test@example.test"}', { status: 201 })); await first;
  expect(mock).toHaveBeenCalledTimes(1); expect(cache.get('students:page')).toBeUndefined();
});
test('failed writes are never replayed and expose uncertain outcomes', async () => {
  signIn(); const mock = vi.fn().mockRejectedValue(new TypeError('disconnected')); vi.stubGlobal('fetch', mock);
  await expect(apiMutate('POST', '/api/loans', {}, loan, { invalidate: ['loans:'] })).rejects.toMatchObject({ detail: { code: 'WRITE_OUTCOME_UNKNOWN' } }); expect(mock).toHaveBeenCalledTimes(1);
});
test('401 writes clear access without replay; empty deletes work', async () => {
  signIn(); const mock = stubResponse('', 401);
  await expect(apiMutate('PUT', '/api/students/1', {}, student, { invalidate: ['students:'] })).rejects.toMatchObject({ detail: { code: 'UNAUTHORIZED' } }); expect(mock).toHaveBeenCalledTimes(1);
  signIn(); vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
  await expect(apiMutate('DELETE', '/api/equipment/1', undefined, noContent, { invalidate: ['equipment:'] })).resolves.toBeUndefined();
});
test('equipment deletion requires the actual 204 status, not merely an empty 2xx body', async () => {
  signIn(); const mock = vi.fn().mockResolvedValue(new Response(null, { status: 200 })); vi.stubGlobal('fetch', mock);
  await expect(apiMutate('DELETE', '/api/equipment/1', undefined, noContent, { invalidate: ['equipment:'], expectedStatus: 204 }))
    .rejects.toMatchObject({ detail: { code: 'WRITE_OUTCOME_UNKNOWN' } });
  expect(mock).toHaveBeenCalledTimes(1);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
  await expect(apiMutate('DELETE', '/api/equipment/1', undefined, noContent, { invalidate: ['equipment:'], expectedStatus: 204 })).resolves.toBeUndefined();
});
test('write timeout reports uncertainty and read timeout cannot loop', async () => {
  signIn(); vi.useFakeTimers();
  const mock = vi.fn().mockImplementation((_path, options) => new Promise((_resolve, reject) => options.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))); vi.stubGlobal('fetch', mock);
  const write = apiMutate('POST', '/api/loans', {}, loan, { invalidate: ['loans:'] }).catch(error => error);
  await vi.advanceTimersByTimeAsync(15_001); expect((await write).detail.code).toBe('WRITE_OUTCOME_UNKNOWN'); expect(mock).toHaveBeenCalledTimes(1);
  const read = apiGet('/api/equipment', equipmentList).catch(error => error);
  await vi.advanceTimersByTimeAsync(10_001); expect((await read).detail.code).toBe('READ_TIMEOUT'); expect(mock).toHaveBeenCalledTimes(2);
});
test('typed student metadata, lookup references and loan dates remain exact', async () => {
  signIn(); stubResponse('{"items":[],"page":0,"size":20,"totalElements":9007199254740993,"totalPages":450359962737050}');
  expect((await apiGet('/api/students', studentPage)).totalElements).toBe('9007199254740993');
  stubResponse('{"items":[],"missingIds":[9223372036854775807]}'); expect((await apiGet('/api/students/lookup?ids=9223372036854775807', studentLookup)).missingIds[0]).toBe('9223372036854775807');
});
test('cache expires and credential-bearing requests cannot target an external URL', async () => {
  signIn(); vi.useFakeTimers(); cache.set('equipment:list', []); await vi.advanceTimersByTimeAsync(30_001); expect(cache.get('equipment:list')).toBeUndefined();
  await expect(apiGet('https://attacker.example/api/equipment', equipmentList)).rejects.toMatchObject({ detail: { code: 'INVALID_PATH' } });
});

test('401 clearing survives a response body that cannot be canceled', async () => {
  signIn();
  const stream = new ReadableStream({ cancel() { throw new Error('broken body'); } });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(stream, { status: 401 })));
  await expect(apiGet('/api/equipment', equipmentList)).rejects.toMatchObject({ detail: { code: 'UNAUTHORIZED' } });
  expect(auth.authorization()).toBeNull(); expect(auth.signedIn()).toBe(false);
});
test('signed-out cache reads are denied even if a caller mistakenly inserted data', async () => {
  cache.set('equipment:list', ['private']);
  await expect(apiGet('/api/equipment', equipmentList, { cacheKey: 'equipment:list' })).rejects.toMatchObject({ detail: { code: 'UNAUTHORIZED' } });
});
test('write invalidation includes related domain views even with an empty caller list', async () => {
  signIn(); cache.set('overview:counts', [1]); cache.set('loans:history', [1]);
  stubResponse('{"id":1,"name":"Test","email":"test@example.test"}', 201);
  await apiMutate('POST', '/api/students', {}, student, { invalidate: [] });
  expect(cache.get('overview:counts')).toBeUndefined(); expect(cache.get('loans:history')).toBeUndefined();
});

test('an invalid replacement credential cannot retain an earlier signed-in identity', () => {
  signIn(); cache.set('equipment:list', ['private']);
  expect(() => auth.begin('invalid:username', 'password')).toThrow();
  expect(auth.signedIn()).toBe(false); expect(auth.authorization()).toBeNull(); expect(cache.get('equipment:list')).toBeUndefined();
});
