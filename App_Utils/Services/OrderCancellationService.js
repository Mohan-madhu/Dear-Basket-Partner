import { API } from './APIService';

export const isDailyMilkDeliveryOrder = (order) =>
  Number(order?.isdailymilkuser) === 3 ||
  String(order?.type || '').trim().toLowerCase() === 'milk';

const getDailyMilkStatusId = (order) =>
  order?.dailymilkstatustransid ||
  order?.dailymilk_status_transid ||
  order?.status_transid ||
  order?.productorderid ||
  order?.orderid ||
  order?.transid ||
  null;

export const cancelDeliveryOrder = async ({ order, actorId, reason }) => {
  if (isDailyMilkDeliveryOrder(order)) {
    const transid = getDailyMilkStatusId(order);

    if (!transid) {
      throw new Error('Daily Milk status identifier is missing.');
    }

    return API.PUT('DailyMilkStatus', {
      transid,
      cancelled: reason.trim(),
      luu: actorId,
    });
  }

  return API.PUT('ProductOrder/cancel', {
    productorderid: order?.productorderid || order?.orderid,
    ordercalcelledby: actorId,
    ordercancelledreason: reason,
    luu: actorId,
  });
};
