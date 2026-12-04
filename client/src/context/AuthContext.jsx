import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { aiApi, authApi } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [aiStatus, setAiStatus] = useState({
    available: false,
    provider: "ollama",
    defaultModel: "",
    hasDefaultModel: false,
    models: [],
    checking: true,
  });

  const refreshAiStatus = useCallback(async () => {
    try {
      const data = await aiApi.status();
      setAiStatus({ ...data, checking: false });
    } catch {
      setAiStatus((prev) => ({ ...prev, available: false, checking: false }));
    }
  }, []);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem("resux_token");
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { user: me } = await authApi.getMe();
      setUser(me);
    } catch {
      localStorage.removeItem("resux_token");
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
    refreshAiStatus();

    const handleUnauthorized = () => setUser(null);
    window.addEventListener("resux:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("resux:unauthorized", handleUnauthorized);
  }, [loadSession, refreshAiStatus]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    localStorage.setItem("resux_token", data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    localStorage.setItem("resux_token", data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem("resux_token");
    setUser(null);
  };

  const updatePreferences = async (payload) => {
    const data = await authApi.updatePreferences(payload);
    setUser(data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        aiStatus,
        refreshAiStatus,
        login,
        register,
        logout,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
