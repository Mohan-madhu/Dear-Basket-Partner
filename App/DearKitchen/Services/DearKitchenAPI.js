const DEAR_KITCHEN_BASE_URL = "https://dev.dine360.ca/backend/API/DearBasket/DearKitchen";
const DEAR_BASKET_BASE_URL = "https://dev.dine360.ca/backend/API/DearBasket";

const DEFAULT_REQUEST_TIMEOUT_MS = 45000;

const fetchWithTimeout = async (url, options, timeout = DEFAULT_REQUEST_TIMEOUT_MS) => {
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error(`Request timed out after ${timeout / 1000}s`)), timeout)
  );

  const response = await Promise.race([fetch(url, options), timeoutPromise]);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.Message || data?.message || data?.error || "API Error");
  }

  return data;
};

const request = async (baseUrl, endpoint, method = "GET", body = null) => {
  const options = {
    method,
    headers: {
      Accept: "application/json",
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
  const kitchens = Array.isArray(kitchensRes?.Response) ? kitchensRes.Response : [];

  return kitchens.find(
    (row) => String(row?.partneruserid || "") === String(partnerUserId || "")
  ) || null;
};

export const DearBasketPublicAPI = {
  GET: (endpoint) => request(DEAR_BASKET_BASE_URL, endpoint, "GET"),
};

export const getKitchenImageUrl = (imagePath) => {
 
  if (!imagePath || imagePath === "No Image Uploaded") return null;
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  return `https://dev.dine360.ca/backend/${String(imagePath).replace(/^\/+/, "").replace("~/", "")}`;
};
