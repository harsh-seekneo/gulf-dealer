import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getCurrentUserApi,
  logoutUserApi,
} from "../api/authApi";
import { getDealerStatusApi } from "../../dealer/api/dealerApi";
import { isDealerUser } from "../utils/dealerAccess";
import { removeAccessToken } from "../../../utils/tokenStorage";
import { AuthContext } from "./authContextCore";
import { USER_APP_URL } from "../../../config/env";
import { isSessionRejected, refreshSession } from "../../../services/apiClient";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [dealerAccess, setDealerAccess] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);

  const clearSession = useCallback(() => {
    removeAccessToken();
    setUser(null);
    setDealerAccess(null);
  }, []);

  const retrySession = useCallback(() => {
    setIsLoading(true);
    setSessionError(false);
    setSessionAttempt((attempt) => attempt + 1);
  }, []);

  const refreshUser = useCallback(async () => {
    const currentUser = await getCurrentUserApi();
    const access = isDealerUser(currentUser, null) ? await getDealerStatusApi() : null;
    setUser(currentUser);
    setDealerAccess(access);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUserApi();
    } finally {
      // Keep the route guard from sending logout back through the login page.
      setIsLoading(true);
      clearSession();
      const logoutUrl = new URL(USER_APP_URL);
      logoutUrl.searchParams.set("dealerLogout", "1");
      window.location.replace(logoutUrl.toString());
    }
  }, [clearSession]);

  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        const { user: currentUser } = await refreshSession();
        if (!isMounted) return;

        if (!currentUser) {
          throw new Error("User missing after session restore");
        }

        const access = isDealerUser(currentUser, null) ? await getDealerStatusApi() : null;
        if (isMounted) {
          setUser(currentUser);
          setDealerAccess(access);
        }
      } catch (error) {
        if (!isMounted) return;

        if (isSessionRejected(error)) {
          clearSession();
        } else {
          setSessionError(true);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, [clearSession, sessionAttempt]);

  const dealerStatus = dealerAccess?.status || dealerAccess?.dealer?.status || null;
  const dealer = dealerAccess?.dealer || null;
  const value = useMemo(
    () => ({
      user,
      dealerStatus,
      dealer,
      isAuthenticated: Boolean(user),
      isDealer: isDealerUser(user, dealerStatus),
      isLoading,
      sessionError,
      retrySession,
      logout,
      refreshUser,
    }),
    [dealer, dealerStatus, isLoading, logout, refreshUser, retrySession, sessionError, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
