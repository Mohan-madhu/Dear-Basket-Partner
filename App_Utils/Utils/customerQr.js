// Customer QR values are printed IDs, not URLs or arbitrary API path input.
const CUSTOMER_QR_PATTERN = /^\d{3}[A-Z]{2}-[A-Z]$/;

export function normalizeCustomerQrId(value) {
  return String(value || '').trim().toUpperCase();
}

export function isCustomerQrId(value) {
  return CUSTOMER_QR_PATTERN.test(normalizeCustomerQrId(value));
}
