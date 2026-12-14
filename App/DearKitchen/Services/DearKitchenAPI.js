import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  API_BASE_URL as DEAR_BASKET_BASE_URL,
  DEAR_KITCHEN_BASE_URL,
} from "../../../App_Utils/Services/apiConfig";

const DEFAULT_REQUEST_TIMEOUT_MS = 45000;
const AUTH_TOKEN_KEY = "ACCESS_TOKEN";

const readAccessToken = async () => {
  const raw = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return raw;
  }
};

const fetchWithTimeout = async (url, options, timeout = DEFAULT_REQUEST_TIMEOUT_MS) => {
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error(`Request timed out after ${timeout / 1000}s`)), timeout)
  );

  const response = await Promise.race([fetch(url, options), timeoutPromise]);
  if (response.status === 401) {
    await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
    throw Object.assign(new Error("Session expired. Please sign in again."), { status: 401 });
  }
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.Message || data?.message || data?.error || "API Error");
  }

  return data;
};

const request = async (baseUrl, endpoint, method = "GET", body = null) => {
  const token = await readAccessToken();
  const options = {
    method,
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  };

  if (body) {
    options.body = JSON.stringify(body);
    options.headers["Content-Type"] = "application/json";
  }

  console.warn(`Making ${method} request to ${baseUrl}/${endpoint} with body:`, body);
  return fetchWithTimeout(`${baseUrl}/${endpoint}`, options);
};

export const DearKitchenAPI = {
  GET: (endpoint) => request(DEAR_KITCHEN_BASE_URL, endpoint, "GET"),
  POST: (endpoint, body) => request(DEAR_KITCHEN_BASE_URL, endpoint, "POST", body),
  PUT: (endpoint, body) => request(DEAR_KITCHEN_BASE_URL, endpoint, "PUT", body),
  DELETE: (endpoint, body) => request(DEAR_KITCHEN_BASE_URL, endpoint, "DELETE", body),
};

export const getKitchenForPartner = async (partnerUserId) => {
  if (!partnerUserId) return null;

  const kitchensRes = await DearKitchenAPI.GET("Kitchens");
  const kitchens = kitchensRes?.Response ?? kitchensRes;
  if (!Array.isArray(kitchens)) throw new Error("Unable to verify the kitchen assignment.");

  return kitchens.find((row) =>
    String(row?.partneruserid || "") === String(partnerUserId || "") &&
    Number(row?.isactive ?? 1) === 1 &&
    Number(row?.isapproved ?? 1) === 1
  ) || null;
};

export const DearBasketPublicAPI = {
  GET: (endpoint) => request(DEAR_BASKET_BASE_URL, endpoint, "GET"),
};

export const getKitchenImageUrl = (imagePath) => {
 
  if (!imagePath || imagePath === "No Image Uploaded") return null;
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  return `https://git-pipeline.metatronhost.in/node/${String(imagePath).replace(/^\/+/, "").replace("~/", "")}`;
};
