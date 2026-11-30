import { API_ENDPOINTS } from "../../../constant/apiEndpoints";
import apiClient from "../../../services/apiClient";
import { removeAccessToken } from "../../../utils/tokenStorage";

const readPayload = (response) => response.data?.data || response.data || {};

export const getCurrentUserApi = async () => {
  const response = await apiClient.get(API_ENDPOINTS.AUTH.ME);
  const payload = readPayload(response);
  return payload.user || payload;
};

export const logoutUserApi = async () => {
  try {
    await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
  } finally {
    removeAccessToken();
  }
};
