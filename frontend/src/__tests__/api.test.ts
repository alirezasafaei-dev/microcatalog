import { fetchApi, ApiError } from '@/lib/api';

const mockFetch = jest.fn();
global.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
});

function mockResponse(body: unknown, options?: { ok?: boolean; status?: number }) {
  const text = JSON.stringify(body);
  return {
    ok: options?.ok ?? true,
    status: options?.status ?? 200,
    text: () => Promise.resolve(text),
    json: () => Promise.resolve(body),
  };
}

describe('fetchApi', () => {
  it('returns data on successful response', async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse({ success: true, data: { id: '1', name: 'test' }, meta: {} }),
    );

    const result = await fetchApi<{ id: string; name: string }>('/test');
    expect(result).toEqual({ id: '1', name: 'test' });
  });

  it('returns array data on successful response', async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse({ success: true, data: [{ id: '1' }, { id: '2' }], meta: {} }),
    );

    const result = await fetchApi<{ id: string }[]>('/test');
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe('1');
  });

  it('throws ApiError on HTTP error response', async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input' } },
        { ok: false, status: 400 },
      ),
    );

    let err: unknown;
    try {
      await fetchApi('/test');
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).message).toBe('Invalid input');
    expect((err as ApiError).code).toBe('VALIDATION_ERROR');
  });

  it('throws ApiError when success is false even with ok status', async () => {
    mockFetch.mockResolvedValueOnce(
      mockResponse({
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
      }),
    );

    await expect(fetchApi('/test')).rejects.toThrow(ApiError);
  });

  it('includes credentials and content-type headers', async () => {
    mockFetch.mockResolvedValueOnce(mockResponse({ success: true, data: null, meta: {} }));

    await fetchApi('/test');
    expect(mockFetch).toHaveBeenCalledWith(
      (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1') + '/test',
      expect.objectContaining({
        credentials: 'include',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      }),
    );
  });

  it('reports the HTTP status without echoing the non-JSON gateway response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: () => Promise.resolve('<html>Internal Server Error</html>'),
    });

    await expect(fetchApi('/test')).rejects.toThrow(/^HTTP 500$/);
  });
});
