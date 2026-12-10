let getToken = () => null;
let handleUnauthorized = () => {};

export function registerAuthHandlers(tokenGetter, onUnauthorized) {
  getToken = tokenGetter;
  handleUnauthorized = onUnauthorized;
  return () => {
    getToken = () => null;
    handleUnauthorized = () => {};
  };
}

export function authBaseUrl() {
  return (process.env.EXPO_PUBLIC_AUTH_URL || "").replace(/\/+$/, "");
}

export function managementBaseUrl() {
  return (process.env.EXPO_PUBLIC_GESTION_URL || "").replace(/\/+$/, "");
}

export function reportsBaseUrl() {
  return (process.env.EXPO_PUBLIC_REPORTES_URL || "").replace(/\/+$/, "");
}

export function authEndpoint(path) {
  const baseUrl = authBaseUrl();
  if (!baseUrl) throw new Error("Configura EXPO_PUBLIC_AUTH_URL en el archivo .env.");
  return `${baseUrl}/api/auth/${path.replace(/^\/+/, "")}`;
}

export function managementEndpoint(path) {
  const baseUrl = managementBaseUrl();
  if (!baseUrl) throw new Error("Configura EXPO_PUBLIC_GESTION_URL en el archivo .env.");
  return `${baseUrl}/api/${path.replace(/^\/+/, "")}`;
}

export function reportsEndpoint(path) {
  const baseUrl = reportsBaseUrl();
  if (!baseUrl) throw new Error("Configura EXPO_PUBLIC_REPORTES_URL en el archivo .env.");
  return `${baseUrl}/api/${path.replace(/^\/+/, "")}`;
}

export async function apiFetch(url, options = {}) {
  const { token, onUnauthorized, auth = true, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers || {});
  const requestToken = token || (auth ? getToken() : null);

  if (requestToken) headers.set("Authorization", `Bearer ${requestToken}`);
  if (fetchOptions.body && typeof fetchOptions.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response;
  try {
    response = await fetch(url, { ...fetchOptions, headers });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.");
    }
    throw error;
  }

  if (response.status === 401 && auth) {
    await (onUnauthorized || handleUnauthorized)();
  }
  return response;
}

export async function readJsonResponse(response) {
  let body;
  try {
    body = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      body = {};
    } else {
      throw error;
    }
  }

  if (response.ok) return body;

  const errorBody = body && typeof body === "object" ? body : {};
  const serviceMessage = typeof errorBody.error === "string" ? errorBody.error : "";
  const details = Array.isArray(errorBody.detalles) ? errorBody.detalles : [];
  let message = serviceMessage || `La solicitud falló (${response.status}).`;
  if (details.length) {
    message += ` ${details.map((detail) => (
      typeof detail === "string" ? detail : JSON.stringify(detail)
    )).join(", ")}`;
  }
  if (response.status === 502 || response.status === 503) {
    message = "El servidor no está disponible por ahora. Render puede tardar hasta un minuto en despertarlo. " + message;
  }
  const error = new Error(message);
  error.status = response.status;
  error.detalles = details;
  throw error;
}
