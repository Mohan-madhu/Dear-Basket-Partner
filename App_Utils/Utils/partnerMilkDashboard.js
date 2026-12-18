const { loadPartnerMilk } = require('./milkCollections');

async function loadDashboard(api, partnerId, range, isCancelled) {
    if (!partnerId) throw new Error('Partner session missing');
    try {
        const { Response } = await api.GET(
            `DailyMilkStatus/Dashboard?from=${range.from}&to=${range.to}`);
        if (!Array.isArray(Response)) throw new Error('Dashboard unavailable');
        return { schedule: false, rows: Response.filter(row =>
            String(row.mappedpartnerid || '').trim() === partnerId) };
    } catch (error) {
        if (error.status !== 403) throw error;
    }

    // Older servers restrict the aggregate report. Show only the partner's own
    // booking calendar, which does not include the separate pregnancy report.
    const bookings = await loadPartnerMilk(api, partnerId);
    const queue = bookings.filter(b => b.transid && b.userid && Number(b.status) === 1 &&
        String(b.bookingstartdate).slice(0, 10) <= range.to &&
        String(b.bookingenddate).slice(0, 10) >= range.from);
    const rows = [];
    const worker = async () => {
        while (queue.length) {
            const b = queue.pop();
            const { Response } = await api.GET('DailyMilkStatus/Dates/' + encodeURIComponent(b.transid));
            if (!Array.isArray(Response)) throw new Error('Schedule unavailable');
            for (const d of Response) {
                const date = String(d.date).slice(0, 10);
                if (d.dailymilkbookingid !== b.transid || d.userid !== b.userid ||
                    date < range.from || date > range.to) continue;
                const regular = Number(d.adjustedquantity ?? d.quantity);
                const extra = Number(d.extra ?? 0);
                const cancelled = isCancelled(d.cancelled);
                const price = Number(b.price);
                if (![regular, extra, price].every(n => Number.isFinite(n) && n >= 0))
                    throw new Error('Invalid schedule amounts');
                rows.push({
                    date, userid: b.userid, username: b.name || b.userid, mappedpartnerid: partnerId,
                    orderid: b.dailymilkregistrationid || b.bookingid, milkdeliverytype: b.deliverytype,
                    regular_quantity: regular, extra_quantity: extra, cancelled: d.cancelled,
                    cancelled_quantity: cancelled ? regular + extra : 0,
                    total_quantity: cancelled ? 0 : regular + extra, unitPrice: price,
                    amount: regular * price, deliveryState: cancelled ? 'Cancelled' :
                        Number(d.received) === 1 ? 'Delivered' : 'Scheduled',
                });
            }
        }
    };
    await Promise.all(Array.from({ length: Math.min(queue.length, 4) }, worker));
    return { schedule: true, rows: rows.sort((a, b) => a.date.localeCompare(b.date)) };
}

module.exports = { loadDashboard };
