import { Navigate, Outlet } from "react-router-dom";
import { useEffect } from "react";

import PageLoader from "../components/ui/PageLoader";
import useAuth from "../modules/auth/hooks/useAuth";
import { redirectToUserLogin } from "../utils/authRedirect";

export default function ProtectedRoute() {
  const { isAuthenticated, isDealer, isLoading, retrySession, sessionError } = useAuth();

  useEffect(() => {
    if (!isLoading && !sessionError && !isAuthenticated) {
      redirectToUserLogin();
    }
  }, [isAuthenticated, isLoading, sessionError]);

  if (isLoading) {
    return <PageLoader />;
  }

  if (sessionError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-700">
          <p role="alert">Unable to check your dealer session.</p>
          <button
            type="button"
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
            onClick={retrySession}
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <PageLoader />;
  }

  if (!isDealer) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}
