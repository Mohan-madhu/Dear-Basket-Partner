export const isDailyMilkCancelled = (value) => {
  if (value === null || value === undefined || value === false) return false;
  const normalized = String(value).trim().toLowerCase();
  return normalized !== '' && normalized !== '0' && normalized !== 'false' && normalized !== 'null';
};

export const getDailyMilkCancellationReason = (value) => {
  if (!isDailyMilkCancelled(value)) return null;
  const normalized = String(value).trim();
  return normalized === '1' || normalized.toLowerCase() === 'true' ? null : normalized;
};

const parseRows = (value) => {
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    if (Array.isArray(parsed)) return parsed;
    return parsed && typeof parsed === 'object' ? [parsed] : [];
  } catch {
    return [];
  }
};

export const isDailyMilkOrderCancelled = (order) => {
  if (!order) return false;
  if (isDailyMilkCancelled(order.cancelled)) return true;

  return parseRows(order.dailymilk_json).some((row) =>
    isDailyMilkCancelled(row?.cancelled)
  );
};
