import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { fetchCurrentUser, loginRequest, registerRequest } from "../api/auth";
import type { LoginInput, RegisterInput, UserResponse } from "../api/types";

interface AuthContextValue {
  user: UserResponse | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (input: LoginInput) => Promise<UserResponse>;
  register: (input: RegisterInput) => Promise<UserResponse>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // Keep JWT strictly in React memory (never localStorage or URLs) to limit XSS exposure.
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserResponse | null>(null);

  const login = useCallback(
    async (input: LoginInput): Promise<UserResponse> => {
      const tokenResp = await loginRequest(input);
      const profile = await fetchCurrentUser(tokenResp.access_token);
      queryClient.clear();
      setToken(tokenResp.access_token);
      setUser(profile);
      return profile;
    },
    [queryClient],
  );

  const register = useCallback(async (input: RegisterInput): Promise<UserResponse> => {
    return registerRequest(input);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.role === "admin",
      login,
      register,
      logout,
    }),
    [user, token, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return ctx;
}
