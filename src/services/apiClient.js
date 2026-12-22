import axios from "axios";
import { clearRefreshToken, getRefreshToken, setRefreshToken } from "../utils/storage";

const apiRoot = (import.meta.env.VITE_API_URL ?? "http://localhost:8080").replace(
  /\/+$/,
  "",
);
const baseURL = apiRoot.endsWith("/api/v1")
  ? apiRoot
  : `${apiRoot}/api/v1`;

const apiClient = axios.create({ baseURL });
let refreshPromise;
let accessToken = null;

export function setAuthTokens(auth) {
  if (typeof auth?.accessToken !== "string" || !auth.accessToken ||
      typeof auth?.refreshToken !== "string" || !auth.refreshToken) {
    throw new Error("The authentication response did not include both tokens.");
  }
  accessToken = auth.accessToken;
  setRefreshToken(auth.refreshToken);
}

export function clearAuthSession() {
  accessToken = null;
  clearRefreshToken();
}

export async function refreshAuthTokens(refreshToken) {
  const response = await axios.post(`${baseURL}/auth/refresh`, { refreshToken });
  return response.data;
}

function expireSession() {
  clearAuthSession();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth:session-expired"));
  }
}

async function refreshAccessToken() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    expireSession();
    throw new Error("Your session has expired. Please sign in again.");
  }

  let auth;
  try {
    auth = await refreshAuthTokens(refreshToken);
  } catch (error) {
    if (getRefreshToken() === refreshToken &&
        [400, 401, 403].includes(error.response?.status)) {
      expireSession();
    }
    throw error;
  }

  if (getRefreshToken() !== refreshToken) {
    throw new Error("The authentication session changed during token refresh.");
  }

  if (typeof auth?.accessToken !== "string" || !auth.accessToken ||
      typeof auth?.refreshToken !== "string" || !auth.refreshToken) {
    if (getRefreshToken() === refreshToken) expireSession();
    throw new Error("The token refresh response did not include both tokens.");
  }

  setAuthTokens(auth);
  return auth;
}

function getRefreshedAccessToken() {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export function restoreAuthSession() {
  return getRefreshedAccessToken();
}

function isPublicRead(config) {
  const method = config.method?.toLowerCase();
  const path = config.url?.split("?")[0];
  return (method === "get" || method === "head") && (
    /^\/prayer(?:\/[^/]+)?$/.test(path) ||
    path === "/prayerList" ||
    /^\/books(?:\/[^/]+(?:\/pages(?:\/[^/]+)?)?)?$/.test(path) ||
    path === "/liked/top-liked"
  );
}

apiClient.interceptors.request.use((config) => {
  const isAuthRequest = config.url?.startsWith("/auth/");

  if (accessToken && !isAuthRequest && !config.skipAuth) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const isAuthRequest = config?.url?.startsWith("/auth/");

    if (
      error.response?.status !== 401 ||
      !config ||
      config._authRetry ||
      isAuthRequest
    ) {
      return Promise.reject(error);
    }

    config._authRetry = true;

    try {
      const auth = await getRefreshedAccessToken();
      config.headers.Authorization = `Bearer ${auth.accessToken}`;
      return apiClient.request(config);
    } catch (refreshError) {
      // Only public reads can safely fall back after an expired session.
      // A transient refresh failure must keep the existing session intact.
      if (!accessToken && isPublicRead(config)) {
        config.skipAuth = true;
        if (typeof config.headers?.delete === "function") {
          config.headers.delete("Authorization");
        } else if (config.headers) {
          for (const header of Object.keys(config.headers)) {
            if (header.toLowerCase() === "authorization") {
              delete config.headers[header];
            }
          }
        }
        return apiClient.request(config);
      }

      return Promise.reject(refreshError);
    }
  },
);

export default apiClient;
