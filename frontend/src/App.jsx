import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { me } from "./features/auth";
import { setUserData } from "../redux/userSlice";
const Login = lazy(() => import("./pages/Login"));
const Home = lazy(() => import("./pages/Home").then((module) => ({ default: module.Home })));
const Agents = lazy(() => import("./pages/Agents").then((module) => ({ default: module.Agents })));
import { Integration } from "./pages/Integration";
const CreateAgent = lazy(() => import("./pages/CreateAgents").then((module) => ({ default: module.CreateAgent })));
const Chat = lazy(() => import("./pages/Chat").then((module) => ({ default: module.Chat })));
const Pricing = lazy(() => import("./pages/Pricing").then((module) => ({ default: module.Pricing })));
import "./App.css";

function ProtectedRoute({ children, isAuthenticated }) {
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function RouteLoading() {
  return (
    <main className="login-page">
      <p className="muted small">Loading your workspace...</p>
    </main>
  );
}

function App() {
  const dispatch = useDispatch();
  const [authLoading, setAuthLoading] = useState(true);
  const userData = useSelector((state) => state.user.userData);

  useEffect(() => {
    me()
      .then((data) => dispatch(setUserData(data || null)))
      .catch(() => dispatch(setUserData(null)))
      .finally(() => setAuthLoading(false));
  }, [dispatch]);

  if (authLoading) {
    return (
      <main className="login-page">
        <p className="muted small">Restoring your workspace...</p>
      </main>
    );
  }

  const isAuthenticated = Boolean(userData);

  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoading />}>
        <Routes>
        <Route
          path="/login"
          element={isAuthenticated ? <Navigate to="/" replace /> : <Login />}
        />
        <Route
          path="/"
          element={
            <ProtectedRoute isAuthenticated={isAuthenticated}>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route
          path="/agents"
          element={
            <ProtectedRoute isAuthenticated={isAuthenticated}>
              <Agents />
            </ProtectedRoute>
          }
        />
        <Route
          path="/agents/new"
          element={
            <ProtectedRoute isAuthenticated={isAuthenticated}>
              <CreateAgent />
            </ProtectedRoute>
          }
        />
        <Route
          path="/integration"
          element={
            <ProtectedRoute isAuthenticated={isAuthenticated}>
              <Integration />
            </ProtectedRoute>
          }
        />
        <Route
          path="/chat"
          element={
            <ProtectedRoute isAuthenticated={isAuthenticated}>
              <Chat />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pricing"
          element={
            <ProtectedRoute isAuthenticated={isAuthenticated}>
              <Pricing />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
export default App;
