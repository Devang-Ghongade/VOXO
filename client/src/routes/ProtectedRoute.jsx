import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { LoadingScreen } from "../components/LoadingScreen.jsx";
import { SocketProvider } from "../context/SocketContext.jsx";

export function ProtectedRoute() {
  const { user, loading, sessionError, retrySessionCheck } = useAuth();
  if (loading) return <LoadingScreen />;
  if (sessionError) return <LoadingScreen error={sessionError} onRetry={retrySessionCheck} />;
  return user ? <SocketProvider><Outlet /></SocketProvider> : <Navigate to="/login" replace />;
}
