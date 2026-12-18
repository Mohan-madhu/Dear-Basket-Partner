// Keep environment selection explicit. Values belong in .env.local or the
// build environment, not in source control. They are URLs only; never put
// credentials or tokens in EXPO_PUBLIC_* variables.
const DEFAULT_API_BASE_URL =
  "https://git-pipeline.metatronhost.in/node/API/DEARBASKET";
const LOCAL_API_BASE_URL =
  process.env.EXPO_PUBLIC_LOCAL_API_BASE_URL ||
  "http://localhost:15000/API/DEARBASKET";
const CONFIGURED_API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
const USE_LOCAL_API =
  __DEV__ && process.env.EXPO_PUBLIC_USE_LOCAL_API === "true";

export const API_BASE_URL = USE_LOCAL_API
  ? LOCAL_API_BASE_URL
  : CONFIGURED_API_BASE_URL || DEFAULT_API_BASE_URL;

export const DEAR_KITCHEN_BASE_URL = `${API_BASE_URL}/DearKitchen`;
