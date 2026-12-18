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
              <Route path="/alerts" element={<Placeholder title="Live Alerts" note="The live stream of flagged events arrives in the next step." />} />
              <Route path="/incidents" element={<Placeholder title="Incidents" note="Grouped incidents with review and resolution arrive soon." />} />
              <Route path="/analyst" element={<Placeholder title="AI Analyst" note="Investigation reports appear here after the Forensics agent is built." />} />
              <Route path="/admins" element={<Placeholder title="Admins" note="Administrator management arrives soon." />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>
);