const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadPartnerMilk, getPaymentSummary, getPaymentStatus, collectionTotals } =
    require('../App_Utils/Utils/milkCollections');

const booking = { transid: 'b1', mappedpartnerid: 'p1', userid: 'u1',
    deliverytype: 'Morning', paidamount: '50.00', totalamount: 1500 };
const bill = (received_fullamount, paidamount) => ({ received_fullamount, paidamount });

test('previous API joins only the assigned booking and uses its actual shift', async () => {
    const calls = [];
    const result = await loadPartnerMilk({ GET: async path => {
        calls.push(path);
        return { Response: calls.length === 1 ? [
            { ...booking }, { ...booking, mappedpartnerid: 'p2', userid: 'u2' },
        ] : [
            { userid: 'u1', dailymilkstatusid: 'renewal', received_fullamount: 200 },
            { userid: 'u1', dailymilkstatusid: 'b1', deliverytype: 'Evening', received_fullamount: 50 },
        ] };
    } }, 'p1');
    assert.equal(result.length, 1);
    assert.deepEqual(calls, ['DailyMilkBooking/with-delivery-type', 'DailyMilkBooking/GetUserPaymentDetails/u1']);
    assert.equal(result[0].deliverytype, 'Evening');
    assert.equal(getPaymentStatus(result[0]).text, 'Paid');
    assert.equal(getPaymentStatus(result[0]).hasDue, false);
    assert.deepEqual(collectionTotals(result), { totalRevenue: 50, pendingPayment: 0, collection: '100%' });
});

test('updated API needs no additional request and partial payment retains the remainder', async () => {
    let calls = 0;
    const rows = await loadPartnerMilk({ GET: async () => {
        calls++;
        return { Response: [{ ...booking, received_fullamount: '62.25' }] };
    } }, 'p1');
    assert.equal(calls, 1);
    assert.equal(getPaymentSummary(rows[0]).pending, 12.25);
    assert.equal(getPaymentStatus(rows[0]).hasDue, true);
});

test('zero deliveries and excess payments cannot inflate collection or hide another debt', () => {
    assert.equal(collectionTotals([bill(0, 50)]).collection, '—');
    assert.equal(getPaymentStatus(bill(0, 0)).hasDue, false);
    assert.equal(getPaymentStatus(bill(50, 0)).hasDue, true);
    assert.deepEqual(collectionTotals([bill(50, 100), bill(50, 0)]),
        { totalRevenue: 100, pendingPayment: 50, collection: '50%' });
});

test('unavailable data never becomes a false debt or paid balance', async () => {
    const api = { GET: async path => {
        if (path.includes('GetUserPaymentDetails')) throw Error('offline');
        return { Response: [{ ...booking }] };
    } };
    await assert.rejects(loadPartnerMilk(api, null));
    const rows = await loadPartnerMilk(api, 'p1');
    assert.equal(getPaymentStatus(rows[0]).text, 'Balance unavailable');
    assert.equal(getPaymentStatus(rows[0]).hasDue, false);
    assert.equal(collectionTotals(rows).totalRevenue, null);
});
