import { fetchApi, ApiError } from '@/lib/api';

const mockFetch = jest.fn();
global.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
});

describe('fetchApi', () => {
  it('returns data on successful response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ success: true, data: { id: '1', name: 'test' }, meta: {} }),
    });

    const result = await fetchApi<{ id: string; name: string }>('/test');
    expect(result).toEqual({ id: '1', name: 'test' });
  });

  it('returns array data on successful response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => ({ success: true, data: [{ id: '1' }, { id: '2' }], meta: {} }),
    });

    const result = await fetchApi<{ id: string }[]>('/test');
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe('1');
  });

  it('throws ApiError on HTTP error response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: () => ({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid input' },
      }),
    });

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
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => ({
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
      }),
    });

    await expect(fetchApi('/test')).rejects.toThrow(ApiError);
  });

  it('includes credentials and content-type headers', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => ({ success: true, data: null, meta: {} }),
    });

    await fetchApi('/test');
    expect(mockFetch).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/test',
      expect.objectContaining({
        credentials: 'include',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      }),
    );
  });

  it('throws generic error on non-JSON error response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: () => ({ success: true, data: null }),
    });

    await expect(fetchApi('/test')).rejects.toThrow('HTTP error! status: 500');
  });
});
