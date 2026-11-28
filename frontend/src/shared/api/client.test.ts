import { afterEach, expect, test, vi } from 'vitest';
import { apiGet, equipmentList } from './client';
import { auth } from './auth';
afterEach(() => { auth.clear(); vi.unstubAllGlobals(); });
test('uses explicit nonambient request options and preserves a large wire ID', async () => {
  auth.set('staff', 'päss'); const fetchMock = vi.fn().mockResolvedValue(new Response('[{"id":9007199254740993,"inventoryCode":"X","name":"Camera","category":"Media","description":null,"available":true}]'));
  vi.stubGlobal('fetch', fetchMock); const result = await apiGet('/api/equipment', equipmentList);
  expect(result[0].id).toBe('9007199254740993'); expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'omit', cache: 'no-store', redirect: 'error' });
});
