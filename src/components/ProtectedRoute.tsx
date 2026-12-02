import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { User } from "firebase/auth";

// Sends signed-out visitors to /auth, remembering where they were going.
export function ProtectedRoute({
  children,
  currentUser,
  authLoading,
}: {
  children: ReactNode;
  currentUser: User | null;
  authLoading: boolean;
}) {
  const location = useLocation();
  if (authLoading) return null;
  if (!currentUser) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }
  return <>{children}</>;
}
