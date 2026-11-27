import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthContext";

export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div style={{ padding: "3rem", textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
        Chargement de la session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}