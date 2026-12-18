function paise(value) {
    if (value == null || String(value).trim() === '') return null;
    const n = Math.round(Number(value) * 100);
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

function delivered(row) {
    const full = paise(row.received_fullamount);
    if (full !== null) return full;
    const base = paise(row.received_baseamount);
    const extra = paise(row.received_extraamount);
    return base === null || extra === null ? null : base + extra;
}

// Legacy partner responses omit the delivered amount and use the current
// profile shift. Request summaries only for this partner's assigned bookings.
async function loadPartnerMilk(api, partnerId) {
    if (!partnerId) throw new Error('Missing partner session');
    const { Response } = await api.GET('DailyMilkBooking/with-delivery-type');
    if (!Array.isArray(Response)) throw new Error('Milk bookings unavailable');
    const mine = Response.filter(row => row.mappedpartnerid === partnerId);
    const groups = new Map();
    for (const row of mine) {
        if (delivered(row) !== null || !row.userid || !row.transid) continue;
        if (!groups.has(row.userid)) groups.set(row.userid, []);
        groups.get(row.userid).push(row);
    }
    const queue = [...groups];
    async function worker() {
        while (queue.length) {
            const [userId, bookings] = queue.pop();
            try {
                const result = await api.GET('DailyMilkBooking/GetUserPaymentDetails/' + encodeURIComponent(userId));
                for (const booking of bookings) {
                    const summary = result.Response?.find(s =>
                        s.userid === userId && s.dailymilkstatusid === booking.transid);
                    if (!summary) continue;
                    const value = delivered(summary);
                    if (value !== null) booking.received_fullamount = value / 100;
                    if (summary.deliverytype) booking.deliverytype = summary.deliverytype;
                    if (paise(summary.paidamount) !== null) booking.paidamount = summary.paidamount;
                }
            } catch {
                // Keep the booking visible, without inventing a balance.
            }
        }
    }
    await Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
    return mine;
}

function getPaymentSummary(row) {
    const value = delivered(row);
    const paid = paise(row.paidamount);
    return {
        payable: value === null ? null : value / 100,
        paid: paid === null ? null : paid / 100,
        pending: value === null || paid === null ? null : Math.max(0, value - paid) / 100,
    };
}

const money = amount => amount == null ? '—' : '₹' + Number(amount.toFixed(2));

function getPaymentStatus(row) {
    const { payable, paid, pending } = getPaymentSummary(row);
    const neutral = { color: '#475569', bgColor: '#F1F5F9', isPaid: false, hasDue: false };
    if (pending === null) return { ...neutral, text: 'Balance unavailable', amount: 'Refresh' };
    if (!payable && !paid) return { ...neutral, text: 'Nothing due', amount: '₹0' };
    if (!pending) return { text: 'Paid', amount: money(paid), color: '#047857',
        bgColor: '#D1FAE5', isPaid: true, hasDue: false };
    return { text: paid ? 'Partially paid' : 'Unpaid', amount: money(pending) + ' due',
        color: '#B45309', bgColor: '#FEF3C7', isPaid: false, hasDue: true };
}

function collectionTotals(rows) {
    let revenue = 0;
    let pending = 0;
    for (const row of rows) {
        const bill = getPaymentSummary(row);
        if (bill.pending === null) return { totalRevenue: null, pendingPayment: null, collection: '—' };
        revenue += paise(bill.payable);
        pending += paise(bill.pending);
    }
    return {
        totalRevenue: revenue / 100,
        pendingPayment: pending / 100,
        collection: revenue ? Math.floor(100 * (revenue - pending) / revenue) + '%' : '—',
    };
}

module.exports = { loadPartnerMilk, getPaymentSummary, getPaymentStatus, collectionTotals, money };
