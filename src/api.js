const TOKEN_KEY = 'deb_tracker_jwt';
export const AUTH_EXPIRED_EVENT = 'deb-tracker:auth-expired';

function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

function setToken(token) {
  try { localStorage.setItem(TOKEN_KEY, token); } catch {}
}

function clearToken() {
  try { localStorage.removeItem(TOKEN_KEY); } catch {}
}

function isAuthenticated() {
  return !!getToken();
}

async function request(method, endpoint, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = 'Bearer ' + token;

  let res;
  try {
    res = await fetch(endpoint, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new Error('Error de conexión');
  }

  const data = await res.json().catch(() => ({}));

  // Un 401 en una ruta protegida significa que la sesión ya no es válida:
  // se borra el token y se avisa a AuthContext para volver al login.
  if (res.status === 401 && !endpoint.startsWith('/api/auth/login') && !endpoint.startsWith('/api/auth/signup')) {
    clearToken();
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    throw new Error('Tu sesión expiró. Inicia sesión de nuevo.');
  }

  if (!res.ok) {
    throw new Error(data.error || 'Error del servidor');
  }
  return data;
}

export const api = {
  login(email, password) {
    return request('POST', '/api/auth/login', { email, password });
  },
  signup(email, username, password) {
    return request('POST', '/api/auth/signup', { email, username, password });
  },
  get(endpoint) {
    return request('GET', endpoint);
  },
  post(endpoint, body) {
    return request('POST', endpoint, body);
  },
  put(endpoint, body) {
    return request('PUT', endpoint, body);
  },
  del(endpoint) {
    return request('DELETE', endpoint);
  },
  setToken,
  getToken,
  clearToken,
  isAuthenticated,
};
