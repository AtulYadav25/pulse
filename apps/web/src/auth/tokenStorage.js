// The JWT is kept in localStorage so a page reload keeps you logged in.
// Known limitation: any script running on the page could read it (see the README).
// localStorage can throw (e.g. storage disabled); then the token only lives until reload.
const KEY = 'pulse.token';

export function loadToken() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveToken(token) {
  try {
    localStorage.setItem(KEY, token);
  } catch {
    // Storage unavailable: the in-memory token still works for this page.
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing stored, nothing to clear.
  }
}
