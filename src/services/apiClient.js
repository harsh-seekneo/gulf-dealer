import axios from "axios";

import { API_BASE_URL, API_WITH_CREDENTIALS } from "../config/env";
import { API_ENDPOINTS } from "../constant/apiEndpoints";
import {
  getAccessToken,
  removeAccessToken,
  setAccessToken,
} from "../utils/tokenStorage";
import { redirectToUserLogin } from "../utils/authRedirect";

const authSkipEndpoints = [
  API_ENDPOINTS.AUTH.LOGOUT,
  API_ENDPOINTS.AUTH.REFRESH_TOKEN,
];

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: API_WITH_CREDENTIALS,
  headers: {
    "Content-Type": "application/json",
  },
});

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: API_WITH_CREDENTIALS,
  headers: {
    "Content-Type": "application/json",
  },
});

let sessionRefreshPromise = null;
let redirectingToLogin = false;

const shouldSkipRefresh = (url = "") =>
  authSkipEndpoints.some((endpoint) => url.includes(endpoint));

export const isSessionRejected = (error) => {
  const { status, data } = error.response || {};
  return status === 401 || (status === 403 && [
    "Invalid account type",
    "Your account is inactive",
    "Please verify your email before signing in",
  ].includes(data?.message));
};

export const refreshSession = () => {
  if (!sessionRefreshPromise) {
    sessionRefreshPromise = refreshClient
      .post(API_ENDPOINTS.AUTH.REFRESH_TOKEN)
      .then((response) => {
        const session = response.data?.data;

        if (!session?.accessToken) {
          throw new Error("Access token missing after refresh");
        }

        setAccessToken(session.accessToken);
        return session;
      })
      .finally(() => {
        sessionRefreshPromise = null;
      });
  }

  return sessionRefreshPromise;
};

apiClient.interceptors.request.use((config) => {
  const accessToken = getAccessToken();

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      !originalRequest ||
      status !== 401 ||
      originalRequest._retry ||
      shouldSkipRefresh(originalRequest.url) ||
      redirectingToLogin
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const accessToken = getAccessToken();
      if (!accessToken || originalRequest.headers.Authorization === `Bearer ${accessToken}`) {
        await refreshSession();
      }

      return apiClient(originalRequest);
    } catch (refreshError) {
      if (isSessionRejected(refreshError) && !redirectingToLogin) {
        redirectingToLogin = true;
        removeAccessToken();
        redirectToUserLogin();
      }

      return Promise.reject(refreshError);
    }
  },
);

export default apiClient;
