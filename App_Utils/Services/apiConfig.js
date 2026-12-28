// Keep environment selection explicit. Values belong in .env.local or the
// build environment, not in source control. They are URLs only; never put
// credentials or tokens in EXPO_PUBLIC_* variables.
const DEFAULT_API_BASE_URL =
  "https://api.hextorq.tech/dear-basket/API/DEARBASKET";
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


// Upload paths are relative to the backend, outside /API/DEARBASKET.
const imageBase = (USE_LOCAL_API ? '' : process.env.EXPO_PUBLIC_BACKEND_BASE_URL?.trim())
  || API_BASE_URL.replace(/\/API\/DEARBASKET\/?$/i, '');

export function resolvePartnerImage(input) {
  if (typeof input !== 'string') return null;
  const value = input.trim();
  if (!value || value === 'No Image Uploaded') return null;
  const relative = value.replace(/^https?:\/\/git-pipeline\.metatronhost\.in\/node\//i, '');
  if (/^(https?:|file:|content:|blob:|data:)/i.test(relative)) return relative;
  return imageBase.replace(/\/+$/, '') + '/' + relative.replace(/^\/+/, '').replace(/^~\/+/, '');
}
