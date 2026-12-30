const configuredApiUrl = import.meta.env.VITE_API_URL;
const API_VERSION_PATH = "/api/v1";

if (!configuredApiUrl) {
  throw new Error("VITE_API_URL must be configured before starting the application");
}

const trimmedApiUrl = configuredApiUrl.replace(/\/+$/, "");

export const API_BASE_URL = trimmedApiUrl.endsWith(API_VERSION_PATH)
  ? trimmedApiUrl
  : `${trimmedApiUrl}${API_VERSION_PATH}`;
export const API_ORIGIN = new URL(API_BASE_URL).origin;
