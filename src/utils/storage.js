const LEGACY_AUTH_KEYS = [
  "accessToken",
  "username",
  "id",
  "firstname",
  "lastname",
  "isAdmin",
];

function clearLegacyAuthData() {
  for (const key of LEGACY_AUTH_KEYS) localStorage.removeItem(key);
}

function getRefreshToken() {
  clearLegacyAuthData();
  return localStorage.getItem("refreshToken");
}

function setRefreshToken(token) {
  clearLegacyAuthData();
  localStorage.setItem("refreshToken", token);
}

function clearRefreshToken() {
  clearLegacyAuthData();
  localStorage.removeItem("refreshToken");
}

function isAdminSession(auth) {
  return auth?.role === "ADMIN" || auth?.role === "ROLE_ADMIN";
}

export { clearRefreshToken, getRefreshToken, isAdminSession, setRefreshToken };
