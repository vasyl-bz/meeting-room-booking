/** Origin of the API without a trailing slash. Empty means the origin of the page. */
export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export const mocksEnabled = import.meta.env.VITE_ENABLE_MOCKS === 'true';
