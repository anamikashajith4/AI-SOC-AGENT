import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/sora";
import "@fontsource-variable/manrope";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/space-grotesk";
import { StrictMode, useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./styles/theme.css";
import "./styles/intro.css";
import "./styles/typography.css";
import { ThemeProvider } from "./theme/ThemeProvider.jsx";
import { AuthProvider, useAuth } from "./auth/AuthProvider.jsx";
import { ToastProvider } from "./components/Toast.jsx";
import Layout from "./components/Layout.jsx";
import Intro from "./components/Intro.jsx";
import Login from "./pages/Login.jsx";
import Overview from "./pages/Overview.jsx";
import LiveAlerts from "./pages/LiveAlerts.jsx";
import Incidents from "./pages/Incidents.jsx";
import ResponseCenter from "./pages/ResponseCenter.jsx";
import AIAnalyst from "./pages/AIAnalyst.jsx";
import Evaluation from "./pages/Evaluation.jsx";
import Admins from "./pages/Admins.jsx";

function Protected({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

function Root() {
  const [intro, setIntro] = useState(
    () => !sessionStorage.getItem("intro_seen") && !sessionStorage.getItem("user")
  );
  const finishIntro = useCallback(() => {
    sessionStorage.setItem("intro_seen", "1");
    setIntro(false);
  }, []);

  return (
    <>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Protected><Layout /></Protected>}>
          <Route path="/" element={<Overview />} />
          <Route path="/alerts" element={<LiveAlerts />} />
          <Route path="/incidents" element={<Incidents />} />
          <Route path="/response" element={<ResponseCenter />} />
          <Route path="/analyst" element={<AIAnalyst />} />
          <Route path="/evaluation" element={<Evaluation />} />
          <Route path="/admins" element={<Admins />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <AnimatePresence>{intro && <Intro onDone={finishIntro} />}</AnimatePresence>
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <Root />
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  </StrictMode>
);