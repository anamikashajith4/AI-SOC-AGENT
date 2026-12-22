import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./styles/theme.css";
import { ThemeProvider } from "./theme/ThemeProvider.jsx";
import { AuthProvider, useAuth } from "./auth/AuthProvider.jsx";
import Layout from "./components/Layout.jsx";
import Placeholder from "./components/Placeholder.jsx";
import Login from "./pages/Login.jsx";
import Overview from "./pages/Overview.jsx";
import LiveAlerts from "./pages/LiveAlerts.jsx";
import Incidents from "./pages/Incidents.jsx";
import Admins from "./pages/Admins.jsx";
import ResponseCenter from "./pages/ResponseCenter.jsx";

function Protected({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<Protected><Layout /></Protected>}>
              <Route path="/" element={<Overview />} />
              <Route path="/alerts" element={<LiveAlerts />} />
              <Route path="/incidents" element={<Incidents />} />
              <Route path="/response" element={<ResponseCenter />} />
              <Route path="/analyst" element={<Placeholder title="AI Analyst" note="Investigation reports appear here after the Forensics agent is built." />} />
              <Route path="/admins" element={<Admins />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>
);