import { Outlet } from "react-router-dom";
import { ToastProvider } from "../context/ToastContext";
import { AuthProvider } from "../modules/auth/context/AuthContext";

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </ToastProvider>
  );
}
