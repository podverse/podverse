export const E2E_WEB_API_PORT = process.env.E2E_WEB_API_PORT?.trim() || '4030';
export const E2E_WEB_PORT = process.env.E2E_WEB_PORT?.trim() || '4032';
export const E2E_MAILPIT_HTTP_PORT = process.env.MAILPIT_HTTP_PORT?.trim() || '8025';

export const E2E_WEB_ORIGIN = `http://localhost:${E2E_WEB_PORT}`;
export const E2E_API_ORIGIN = `http://localhost:${E2E_WEB_API_PORT}`;
export const E2E_API_V2_BASE_URL = `${E2E_API_ORIGIN}/api/v2`;
export const E2E_MAILPIT_BASE_URL = `http://127.0.0.1:${E2E_MAILPIT_HTTP_PORT}`;
