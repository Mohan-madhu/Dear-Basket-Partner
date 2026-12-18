import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  API_BASE_URL as DEAR_BASKET_BASE_URL,
  DEAR_KITCHEN_BASE_URL,
} from "../../../App_Utils/Services/apiConfig";

const DEFAULT_REQUEST_TIMEOUT_MS = 45000;
const SAFE_READ_RETRY_ATTEMPTS = 2;
const RETRY_DELAYS_MS = [350, 900];
const AUTH_TOKEN_KEY = "ACCESS_TOKEN";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isRecoverableTransportError = (error) => {
  const status = Number(error?.status);
  if (status === 408 || status === 429 || status >= 500) return true;
  return !status && /network|fetch|timed out|timeout|abort|offline|connect/i.test(
    String(error?.message || error || "")
  );
};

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
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const requestOptions = { ...options, ...(controller ? { signal: controller.signal } : {}) };
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller?.abort();
      const error = new Error(`Request timed out after ${timeout / 1000}s`);
      error.code = "ETIMEDOUT";
      reject(error);
    }, timeout);
  });
  try {
    const response = await Promise.race([fetch(url, requestOptions), timeoutPromise]);
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 401) await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
      const error = new Error(data?.Message || data?.message || data?.error || "API Error");
      error.status = response.status;
      throw error;
    }
    return data;
  } finally {
    if (timer) clearTimeout(timer);
  }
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

  const attempts = method === "GET" ? SAFE_READ_RETRY_ATTEMPTS + 1 : 1;
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await fetchWithTimeout(`${baseUrl}/${endpoint}`, options);
    } catch (error) {
      lastError = error;
      if (attempt >= attempts - 1 || !isRecoverableTransportError(error)) break;
      await wait(RETRY_DELAYS_MS[attempt] || RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]);
    }
  }
  const safeError = new Error(lastError?.message || "Unable to complete the request.");
  safeError.status = lastError?.status;
  safeError.recoverable = isRecoverableTransportError(lastError);
  safeError.mutationUncertain = method !== "GET" && safeError.recoverable;
  throw safeError;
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
  const kitchens = Array.isArray(kitchensRes?.Response) ? kitchensRes.Response : [];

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
