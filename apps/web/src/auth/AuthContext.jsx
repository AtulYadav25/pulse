import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '../api/auth.js';
import { setAuthToken, setUnauthorizedHandler } from '../api/client.js';
import { clearToken, loadToken, saveToken } from './tokenStorage.js';

const AuthContext = createContext(null);
const ME_KEY = ['me'];

/**
 * Holds the logged-in user for the whole app.
 * status: "checking" while a token saved by an earlier visit is verified with /api/auth/me,
 * then "ready". user: null when logged out.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  // The token saved by an earlier visit, handed to the API client before the first request.
  const [token, setToken] = useState(() => {
    const saved = loadToken();
    setAuthToken(saved);
    return saved;
  });

  // "Who does this token belong to?" Asked once per token; a 401 here logs out (see below).
  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: authApi.me,
    enabled: Boolean(token),
    staleTime: Infinity,
    retry: false,
  });

  const logout = useCallback(() => {
    clearToken();
    setAuthToken(null);
    setToken(null);
    // Drop every cached response, so the next user never sees the previous user's data.
    queryClient.clear();
  }, [queryClient]);

  // A 401 on any logged-in call means the token expired or is invalid: log out.
  // RequireAuth then sends the user to the login page.
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(() => {});
  }, [logout]);

  // Shared by login and register: both answer { user, token }.
  const startSession = useCallback(
    ({ user, token: newToken }) => {
      saveToken(newToken);
      setAuthToken(newToken);
      queryClient.setQueryData(ME_KEY, { user }); // no need to ask /me again
      setToken(newToken);
    },

    [queryClient],
  );

  // If /me failed for another reason (e.g. the API is down), user stays null: login page.
  const user = token ? (me.data?.user ?? null) : null;
  const status = token && me.isPending ? 'checking' : 'ready';

  const value = useMemo(
    () => ({
      user,
      status,
      login: async (credentials) => startSession(await authApi.login(credentials)),
      register: async (credentials) => startSession(await authApi.register(credentials)),
      logout,
    }),
    [user, status, startSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>');
  return auth;
}
