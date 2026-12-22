import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { appendUploadFile } from "../Utils/uploadFormFile";
import { API_BASE_URL as BASE_URL } from "./apiConfig";

const BASE_HEADERS = {
  Accept: "application/json",
};
const AUTH_TOKEN_KEY = "ACCESS_TOKEN";
const SAFE_READ_RETRY_ATTEMPTS = 2;
const RETRY_DELAYS_MS = [350, 900];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Transport failures are ambiguous for writes: the server may have committed
// the mutation before the client timed out. Never automatically replay them.
const isRecoverableTransportError = (error) => {
  const status = Number(error?.status || error?.response?.status);
  if (status === 408 || status === 429 || status >= 500) return true;
  return !status && /network|fetch|timed out|timeout|abort|offline|connect/i.test(
    String(error?.message || error || "")
  );
};

export const isRecoverableRequestError = (error) =>
  Boolean(error?.recoverable || error?.retryable);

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
  // Fetch/HTTP clients do not all reject with an Error. In particular, a
  // network failure may be a TypeError, while an API wrapper may put the
  // useful message under response.data. Never stringify the whole object:
  // that produces the unhelpful "[object Object]" in the login toast.
  const responseData = error?.response?.data || error?.data;
  const candidate =
    typeof error === "string"
      ? error
      : typeof error?.message === "string"
        ? error.message
        : responseData?.Message || responseData?.message || responseData?.error;
  const rawMessage = typeof candidate === "string" ? candidate.trim() : "";

  if (
    error?.name === "AbortError" ||
    /timed out|timeout/i.test(rawMessage)
  ) {
    return "The request timed out. Please try again.";
  }

  if (
    /network request failed|network error|failed to fetch|offline|not connected/i.test(
      rawMessage
    )
  ) {
    return "Unable to connect. Please check your internet connection and try again.";
  }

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
  const method = String(options?.method || "GET").toUpperCase();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  // Copy options and headers for each request; callers may reuse their objects
  // and concurrent requests must not observe each other's mutations.
  const requestOptions = {
    ...options,
    headers: { ...(options?.headers || {}) },
    ...(controller ? { signal: controller.signal } : {}),
  };
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller?.abort();
      reject(new Error(`Request timed out after ${timeout / 1000}s`));
    }, timeout);
  });

  try {
    // Promise.race also enforces the timeout on platforms without AbortController.
    const { response, raw } = await Promise.race([
      (async () => {
        const response = await fetch(url, requestOptions);
        return { response, raw: await response.text() };
      })(),
      timeoutPromise,
    ]);
    const contentType = response.headers?.get?.("content-type") || "";
    let data = null;
    const trimmedRaw = raw.trim();
    const isJson = /application\/json|\+json/i.test(contentType) ||
      trimmedRaw.startsWith("{") || trimmedRaw.startsWith("[");
    if (raw && isJson) {
      try {
        data = JSON.parse(raw);
      } catch (_) {
        throw new Error(response.ok ? "Server returned an invalid JSON response." : `API request failed (${response.status}).`);
      }
    } else if (raw && !response.ok) {
      const plainText = raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      const error = new Error(plainText || `API request failed (${response.status}).`);
      error.status = response.status;
      throw error;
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
    if (error?.name === "AbortError" || error?.message?.startsWith("Request timed out")) {
      error = new Error(`Request timed out after ${timeout / 1000}s`);
    }
    const mutationUncertain = method !== "GET" && isRecoverableTransportError(error);
    const safeError = new Error(
      mutationUncertain
        ? "Connection lost while saving. Refresh to verify the result before trying again."
        : getUserFacingErrorMessage(error)
    );
    safeError.status = error?.status;
    safeError.mutationUncertain = mutationUncertain;
    safeError.recoverable = isRecoverableTransportError(error);
    throw safeError;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const apiRequest = async (endpoint, method = "GET", body = null) => {
  const options = { method, headers: { ...(await buildHeaders()) } };
  // console.log("API Request:", endpoint, method, body);
  if (body !== null && body !== undefined) {
    options.body = JSON.stringify(body);
    options.headers = { ...options.headers, "Content-Type": "application/json" };
  }

  try {
    //console.log("Endpoint : ",`${BASE_URL}/${endpoint}`, options)
    const attempts = method === "GET" ? SAFE_READ_RETRY_ATTEMPTS + 1 : 1;
    let lastError;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        return await fetchWithTimeout(`${BASE_URL}/${endpoint}`, options, DEFAULT_REQUEST_TIMEOUT_MS);
      } catch (error) {
        lastError = error;
        if (attempt >= attempts - 1 || !isRecoverableTransportError(error)) break;
        await wait(RETRY_DELAYS_MS[attempt] || RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]);
        const headers = await buildHeaders();
        if (headers.Authorization !== options.headers.Authorization) throw error;
      }
    }
    throw lastError;

  } catch (error) {
    const mutationUncertain = Boolean(error?.mutationUncertain);
    const safeError = new Error(getUserFacingErrorMessage(error));
    Object.assign(safeError, {
      status: error?.status,
      recoverable: Boolean(error?.recoverable),
      mutationUncertain,
    });
    throw safeError;
  }
};

// ✅ Function to handle file uploads using FormData
const uploadFile = async (endpoint, file, extraData = {}) => {
  const formData = new FormData();

  Object.keys(extraData).forEach((key) => {
    formData.append(key, extraData[key]);
  });
  // Append file
  await appendUploadFile(formData, file, Platform.OS);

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
    const uncertain = isRecoverableTransportError(error);
    const safeError = new Error(
      uncertain
        ? "Connection lost while uploading. Refresh to verify the upload before trying again."
        : getUserFacingErrorMessage(error, "File upload failed. Please try again.")
    );
    safeError.status = error?.status;
    safeError.mutationUncertain = uncertain;
    throw safeError;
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
