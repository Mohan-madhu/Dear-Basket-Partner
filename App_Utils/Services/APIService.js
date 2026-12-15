import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE_URL as BASE_URL } from "./apiConfig";

const BASE_HEADERS = {
  Accept: "application/json",
};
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

const buildHeaders = async () => {
  const token = await readAccessToken();
  return {
    ...BASE_HEADERS,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const getUserFacingErrorMessage = (
  error,
  fallback = "Unable to complete the request. Please try again."
) => {
  const rawMessage = String(
    typeof error === "string" ? error : error?.message || ""
  ).trim();

  if (!rawMessage) return fallback;

  if (
    /server returned non-json response/i.test(rawMessage) ||
    /api error \(\d+\) for\s+(get|post|put|delete|patch)/i.test(rawMessage) ||
    /<!doctype html|<html|cannot\s+(get|post|put|delete|patch)\s+\//i.test(rawMessage) ||
    /\b(get|post|put|delete|patch)\s+\/(?:backend\/)?api\//i.test(rawMessage)
  ) {
    return fallback;
  }

  const withoutApiPrefix = rawMessage.replace(
    /^(?:dearkitchen\s+)?api\s+(?:get|post|put|delete|patch)\s+https?:\/\/\S+\s+failed:\s*/i,
    ""
  );
  const withoutUrls = withoutApiPrefix
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\/(?:backend\/)?api\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return withoutUrls || fallback;
};

const DEFAULT_REQUEST_TIMEOUT_MS = 45000;
const FILE_UPLOAD_TIMEOUT_MS = 60000;

const fetchWithTimeout = async (url, options, timeout = DEFAULT_REQUEST_TIMEOUT_MS) => {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const requestOptions = controller ? { ...options, signal: controller.signal } : options;
  let timer;

  try {
    timer = setTimeout(() => controller?.abort(), timeout);
    const response = await fetch(url, requestOptions);
    const raw = await response.text();
    const contentType = response.headers?.get?.("content-type") || "";
    let data = null;
    if (raw && /application\/json|\+json/i.test(contentType)) {
      try {
        data = JSON.parse(raw);
      } catch (_) {
        throw new Error(response.ok ? "Server returned an invalid response." : `API request failed (${response.status}).`);
      }
    } else if (raw && !response.ok) {
      const plainText = raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      throw new Error(plainText || `API request failed (${response.status}).`);
    } else if (raw) {
      throw new Error("Server returned an invalid response.");
    }

    if (!response.ok) {
      if (response.status === 401) {
        await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
      }
      const error = new Error(data?.Message || data?.message || data?.error || `API request failed (${response.status}).`);
      error.status = response.status;
      throw error;
    }

    return data;
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error(`Request timed out after ${timeout / 1000}s`);
    }
    console.error("API Error:", error);
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const apiRequest = async (endpoint, method = "GET", body = null) => {
  const options = { method, headers: await buildHeaders() };
  // console.log("API Request:", endpoint, method, body);
  if (body) {
    options.body = JSON.stringify(body);
    options.headers = { ...options.headers, "Content-Type": "application/json" };
  }

  try {
    //console.log("Endpoint : ",`${BASE_URL}/${endpoint}`, options)
    return await fetchWithTimeout(`${BASE_URL}/${endpoint}`, options, DEFAULT_REQUEST_TIMEOUT_MS);

  } catch (error) {
    console.error("API Error from apiRequest:", error);
    throw error;
  }
};

// ✅ Function to handle file uploads using FormData
const uploadFile = async (endpoint, file, extraData = {}) => {
  const formData = new FormData();

  Object.keys(extraData).forEach((key) => {
    formData.append(key, extraData[key]);
  });
  // Append file
  formData.append("file", {
    uri: file.uri,
    name: file.name,
    type: file.type,
  });

  // Append additional data (e.g., folder path)


  const options = {
    method: "POST",
    body: formData,
    headers: {
      ...(await buildHeaders()),
      // ⚠️ Do NOT set "Content-Type" manually; let the browser handle it
    },
  };

  try {
    return await fetchWithTimeout(`${BASE_URL}/${endpoint}`, options, FILE_UPLOAD_TIMEOUT_MS);
  } catch (error) {
    console.log(error)
    console.error("File Upload Error:", error);
    throw error;
  }
};

// Exporting individual methods for direct usage
export const API = {
  GET: (endpoint) => apiRequest(endpoint, "GET"),
  GETBYID: (endpoint, id) => apiRequest(`${endpoint}/${id}`, "GET"),
  POST: (endpoint, body) => apiRequest(endpoint, "POST", body),
  PUT: (endpoint, body) => apiRequest(endpoint, "PUT", body),
  DELETE: (endpoint, body) => apiRequest(endpoint, "DELETE", body),
  UPLOAD: (endpoint, file, extraData) => uploadFile(endpoint, file, extraData), // 📌 Added Upload API
};
