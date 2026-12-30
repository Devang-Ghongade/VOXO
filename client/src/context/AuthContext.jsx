import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { authApi } from "../api/authApi.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [sessionCheckAttempt, setSessionCheckAttempt] = useState(0);
  const sessionEpoch = useRef(0);

  useEffect(() => {
    let active = true;
    const requestEpoch = sessionEpoch.current;
    setLoading(true);
    setSessionError("");
    authApi.currentUser()
      .then(({ user: currentUser }) => {
        if (active && requestEpoch === sessionEpoch.current) {
          setUser(currentUser);
          setSessionError("");
        }
      })
      .catch((error) => {
        if (!active || requestEpoch !== sessionEpoch.current) return;
        setUser(null);
        if (error.status !== 401) setSessionError(error.message);
      })
      .finally(() => {
        if (active && requestEpoch === sessionEpoch.current) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sessionCheckAttempt]);

  const retrySessionCheck = useCallback(() => {
    setLoading(true);
    setSessionError("");
    setSessionCheckAttempt((attempt) => attempt + 1);
  }, []);

  async function login(credentials) {
    const result = await authApi.login(credentials);
    sessionEpoch.current += 1;
    setUser(result.user);
    setSessionError("");
    setLoading(false);
    return result.user;
  }

  async function register(details) {
    const result = await authApi.register(details);
    sessionEpoch.current += 1;
    setUser(result.user);
    setSessionError("");
    setLoading(false);
    return result.user;
  }

  async function logout() {
    await authApi.logout();
    sessionEpoch.current += 1;
    setUser(null);
    setSessionError("");
    setLoading(false);
  }

  const value = useMemo(() => ({
    user,
    loading,
    sessionError,
    retrySessionCheck,
    login,
    register,
    logout
  }), [user, loading, sessionError, retrySessionCheck]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
