import { createContext, useContext, useState } from "react";
import { apiFetch } from "../api.js";

const AuthContext = createContext(null);

function storedUser() {
  try {
    return JSON.parse(sessionStorage.getItem("user"));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(storedUser);

  async function login(username, password) {
    const data = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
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