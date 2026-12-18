const test = require('node:test');
const assert = require('node:assert/strict');
const { loadDashboard } = require('../App_Utils/Utils/partnerMilkDashboard');
const { getPaymentSummary, getPaymentStatus } = require('../App_Utils/Utils/milkCollections');

const range = { from: '2026-12-15', to: '2026-12-15' };
const booking = {
    transid: 'b1', mappedpartnerid: 'p1', userid: 'u1', status: 1, price: 50,
    bookingstartdate: '2026-12-08', bookingenddate: '2027-01-06',
    received_fullamount: 100, paidamount: 50, payment_status: 'PAID',
};

test('a later delivery adds to the balance without erasing an earlier payment', () => {
    assert.deepEqual(getPaymentSummary(booking), { payable: 100, paid: 50, pending: 50 });
    assert.equal(getPaymentStatus(booking).hasDue, true);
});

test('standard dashboard keeps only the signed-in partner', async () => {
    const api = { GET: async () => ({ Response: [booking, { mappedpartnerid: 'other' }] }) };
    assert.deepEqual(await loadDashboard(api, 'p1', range, Boolean), { schedule: false, rows: [booking] });
});

test('restricted report uses only matching approved partner calendars and selected dates', async () => {
    const date = { date: range.to, dailymilkbookingid: 'b1', userid: 'u1', quantity: 1, received: 1 };
    const api = { GET: async path => {
        if (path.startsWith('DailyMilkStatus/Dashboard?')) throw Object.assign(Error(), { status: 403 });
        if (path === 'DailyMilkBooking/with-delivery-type') return { Response: [
            booking, { ...booking, transid: 'b2', mappedpartnerid: 'p2' },
            { ...booking, transid: 'b3', status: 0 },
        ] };
        assert.equal(path, 'DailyMilkStatus/Dates/b1');
        return { Response: [date, { ...date, date: '2026-12-14' }, { ...date, userid: 'other' },
            { ...date, dailymilkbookingid: 'b4' }] };
    }};
    const result = await loadDashboard(api, 'p1', range, Boolean);
    assert.equal(result.schedule, true);
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].deliveryState, 'Delivered');
    assert.equal(result.rows[0].amount, 50);
});

test('missing sessions and failed authentication never trigger calendar requests', async () => {
    let calls = 0;
    const api = { GET: async () => { calls++; throw Object.assign(Error('expired'), { status: 401 }); } };
    await assert.rejects(loadDashboard(api, '', range, Boolean));
    await assert.rejects(loadDashboard(api, 'p1', range, Boolean), /expired/);
    assert.equal(calls, 1);
});
