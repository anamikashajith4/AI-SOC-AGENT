import { createContext, useContext, useEffect, useState } from "react";
import { apiFetch } from "../api.js";

const AuthContext = createContext(null);

function storedUser() {
  try {
    return JSON.parse(sessionStorage.getItem("user"));
  } catch {
    return null;
  }
}

function tokenExpiryMs(token) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.exp * 1000;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(storedUser);

  useEffect(() => {
    if (!user) return;
    const expire = () => {
      sessionStorage.clear();
      sessionStorage.setItem("session_notice", "Your session expired. Please sign in again.");
      setUser(null);
    };
    const exp = tokenExpiryMs(sessionStorage.getItem("token"));
    let timer;
    if (exp) {
      const ms = exp - Date.now();
      if (ms <= 0) expire();
      else timer = setTimeout(expire, Math.min(ms, 2147483647));
    }
    window.addEventListener("auth:expired", expire);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("auth:expired", expire);
    };
  }, [user]);

  async function login(username, password) {
    const data = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    sessionStorage.removeItem("session_notice");
    sessionStorage.setItem("token", data.access_token);
    const u = { username: data.username, role: data.role };
    sessionStorage.setItem("user", JSON.stringify(u));
    setUser(u);
  }

  function logout() {
    sessionStorage.clear();
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);