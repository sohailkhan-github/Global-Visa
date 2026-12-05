const BASE_URL = '/api';
const TOKEN_KEY = 'visaflow.accessToken';

let accessToken = sessionStorage.getItem(TOKEN_KEY) || null;
let refreshPromise = null;

export class ApiError extends Error {
  constructor(status, message, payload) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = payload?.code;
    this.details = payload?.details;
    this.payload = payload;
  }
}

export function setAccessToken(token) {
  accessToken = token || null;
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export function getAccessToken() {
  return accessToken;
}

function authHeaders() {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

async function readBody(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function toError(response, payload) {
  return new ApiError(
    response.status,
    payload?.error?.message || `Request failed with status ${response.status}`,
    payload?.error,
  );
}

/**
 * Refresh the short-lived access token using the httpOnly refresh cookie.
 * Concurrent 401s share a single refresh request.
 */
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      const payload = await readBody(response);
      if (!response.ok) throw toError(response, payload);
      setAccessToken(payload.accessToken);
      return payload;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function request(path, { method = 'GET', body, headers = {}, retry = true } = {}) {
  const isFormData = body instanceof FormData;

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...authHeaders(),
      ...headers,
    },
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  if (response.status === 401 && retry) {
    try {
      await refreshSession();
      return request(path, { method, body, headers, retry: false });
    } catch {
      setAccessToken(null);
    }
  }

  const payload = await readBody(response);
  if (!response.ok) throw toError(response, payload);
  return payload;
}

/** Upload with progress (fetch does not expose upload progress). */
export function uploadFile(path, formData, onProgress) {
  const send = (canRetry) =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${BASE_URL}${path}`);
      xhr.withCredentials = true;
      const token = getAccessToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onerror = () =>
        reject(new ApiError(0, 'Network error. Check your connection and try again.'));

      xhr.onload = async () => {
        let payload = null;
        try {
          payload = xhr.responseText ? JSON.parse(xhr.responseText) : null;
        } catch {
          payload = null;
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(payload);
          return;
        }

        if (xhr.status === 401 && canRetry) {
          try {
            await refreshSession();
            resolve(await send(false));
            return;
          } catch {
            setAccessToken(null);
          }
        }

        reject(new ApiError(xhr.status, payload?.error?.message || 'Upload failed', payload?.error));
      };

      xhr.send(formData);
    });

  return send(true);
}

/** Authenticated file download (Bearer tokens cannot be sent by <a href>). */
export async function downloadFile(path, filename, retry = true) {
  const response = await fetch(`${BASE_URL}${path}`, {
    credentials: 'include',
    headers: authHeaders(),
  });

  if (response.status === 401 && retry) {
    await refreshSession();
    return downloadFile(path, filename, false);
  }
  if (!response.ok) {
    const payload = await readBody(response);
    throw toError(response, payload);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename || 'document';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
};
