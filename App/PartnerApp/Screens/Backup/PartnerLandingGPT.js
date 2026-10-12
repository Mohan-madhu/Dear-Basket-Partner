// PartnerLanding.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Switch,
  Pressable,
  FlatList,
  RefreshControl,
  ScrollView,
} from 'react-native';
import Animated, { FadeIn, FadeOut, Layout } from 'react-native-reanimated';

// color map for order type pills
const TYPE_STYLES = {
  'Daily Milk': { bg: 'bg-blue-100', text: 'text-blue-800', border: 'border-blue-300' },
  'Fast Grocery Delivery': { bg: 'bg-amber-100', text: 'text-amber-900', border: 'border-amber-300' },
  'Food Delivery': { bg: 'bg-emerald-100', text: 'text-emerald-900', border: 'border-emerald-300' },
};

// ---- dummy data (replace with API) ----
const MOCK_ORDERS = [
  { id: '1', title: 'Morning Milk Pack', customer: 'S. Rao', address: 'HSR Layout, BLR', time: '06:30 AM', type: 'Daily Milk' },
  { id: '2', title: 'Veggies & Snacks', customer: 'A. Gupta', address: 'Koramangala, BLR', time: '11:10 AM', type: 'Fast Grocery Delivery' },
  { id: '3', title: 'Paneer Tikka Wrap', customer: 'N. Iyer', address: 'BTM Layout, BLR', time: '01:00 PM', type: 'Food Delivery' },
  { id: '4', title: 'Evening Milk Pack', customer: 'S. Rao', address: 'HSR Layout, BLR', time: '07:00 PM', type: 'Daily Milk' },
  { id: '5', title: 'Dinner Thali', customer: 'K. Sharma', address: 'Indiranagar, BLR', time: '08:45 PM', type: 'Food Delivery' },
];

// helpers — use fixed +5:30 (IST has no DST)
const getISTMinutes = () => {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utcMs + 5.5 * 3600000);
  return ist.getHours() * 60 + ist.getMinutes(); // minutes since midnight IST
};
const inRange = (m, start, end) => m >= start && m < end; // [start, end)

export default function PartnerLanding5() {
  const [online, setOnline] = useState(false);
  const [mode, setMode] = useState(null); // 'full' | 'part' | null
  const [partSlot, setPartSlot] = useState(null); // 'morning' | 'evening' | null
  const [nowTick, setNowTick] = useState(0); // forces re-compute each interval

  const [selectedFilters, setSelectedFilters] = useState(new Set());
  const allFilterOptions = useMemo(
    () => ['Daily Milk', 'Fast Grocery Delivery', 'Food Delivery'],
    []
  );

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const intervalRef = useRef(null);
  const pollRef = useRef(null);

  // recompute slot availability every 30s
  useEffect(() => {
    intervalRef.current = setInterval(() => setNowTick((x) => x + 1), 30_000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // current IST minute + slot availability
  const istMin = getISTMinutes();
  const morningActive = inRange(istMin, 7 * 60, 10 * 60);       // 07:00–09:59
  const eveningActive = inRange(istMin, 16 * 60, 21 * 60);      // 16:00–20:59
  const canUsePartNow = morningActive || eveningActive;

  // if user switches to Part-time, auto-select the currently valid slot (if any)
  const onChoosePartMode = useCallback(() => {
    if (!canUsePartNow) return; // blocked outside windows
    setMode('part');
    setPartSlot(morningActive ? 'morning' : 'evening');
  }, [canUsePartNow, morningActive]);

  // ---- mock API call scaffolding ----
  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      // TODO: replace with real API call:
      // const res = await fetch('https://your.api/orders?...');
      // const json = await res.json();
      // setOrders(json.data);
      await new Promise((r) => setTimeout(r, 400)); // simulate latency
      setOrders(MOCK_ORDERS);
    } catch (e) {
      console.warn('fetchOrders error', e);
    } finally {
      setLoading(false);
    }
  }, []);

  const onToggleOnline = useCallback((value) => {
    setOnline(value);

    // TODO: call availability API
    // fetch('https://your.api/partner/availability', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ online: value }) });

    if (!value) {
      setMode(null);
      setPartSlot(null);
    }
  }, []);

  const onManualRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  }, [fetchOrders]);

  // auto refresh every 1 min when online & timing chosen
  const partSlotIsValidNow =
    (partSlot === 'morning' && morningActive) || (partSlot === 'evening' && eveningActive);

  const timingChosen =
    mode === 'full' || (mode === 'part' && partSlot && partSlotIsValidNow);

  useEffect(() => {
    const shouldPoll = online && timingChosen;
    if (shouldPoll) {
      fetchOrders(); // initial pull
      pollRef.current = setInterval(fetchOrders, 60_000);
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [online, timingChosen, fetchOrders, nowTick]);

  // filtering
  const filteredOrders = useMemo(() => {
    if (selectedFilters.size === 0) return orders;
    return orders.filter((o) => selectedFilters.has(o.type));
  }, [orders, selectedFilters]);

  const toggleFilter = (f) => {
    setSelectedFilters((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });
  };

  const showOrders = online && timingChosen;

  const TimingSelector = () => (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} layout={Layout.springify()}>
      <View className="mt-3">
        <View className="flex-row items-center rounded-xl border border-zinc-200 bg-white p-1">
          <Pressable
            onPress={() => { setMode('full'); setPartSlot(null); }}
            className={`flex-1 rounded-lg px-3 py-2 ${mode === 'full' ? 'bg-zinc-900' : ''}`}>
            <Text className={`text-center text-sm ${mode === 'full' ? 'text-white' : 'text-zinc-700'}`}>Full time</Text>
          </Pressable>

          {/* Part-time is only selectable during active windows */}
          <Pressable
            onPress={onChoosePartMode}
            disabled={!canUsePartNow}
            className={`flex-1 rounded-lg px-3 py-2 ${mode === 'part' ? 'bg-zinc-900' : ''} ${!canUsePartNow ? 'opacity-40' : ''}`}>
            <Text className={`text-center text-sm ${mode === 'part' ? 'text-white' : 'text-zinc-700'}`}>
              Part time
            </Text>
          </Pressable>
        </View>

        {/* FULL-TIME info */}
        {mode === 'full' && (
          <Animated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(120)}
            layout={Layout.springify()}
            className="mt-3 rounded-xl border border-zinc-200 bg-white p-3">
            <Text className="text-zinc-800">
              You’re committing to <Text className="font-semibold">8 hours</Text> today.
            </Text>
            <Text className="mt-1 text-xs text-zinc-500">(Server decides the exact window)</Text>
          </Animated.View>
        )}

        {/* PART-TIME fixed slots */}
        {mode === 'part' && (
          <Animated.View
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(120)}
            layout={Layout.springify()}
            className="mt-3 rounded-xl border border-zinc-200 bg-white p-3">
            <Text className="mb-2 text-zinc-800">Available part-time slots (IST)</Text>

            <View className="gap-2">
              {/* Morning slot */}
              <Pressable
                disabled={!morningActive}
                onPress={() => setPartSlot('morning')}
                className={`rounded-xl border px-3 py-3 ${partSlot === 'morning' ? 'bg-zinc-900 border-zinc-900' : 'bg-white border-zinc-300'} ${!morningActive ? 'opacity-40' : ''}`}>
                <View className="flex-row items-center justify-between">
                  <Text className={`${partSlot === 'morning' ? 'text-white' : 'text-zinc-800'} text-sm`}>7:00 AM → 10:00 AM</Text>
                  <Text className={`${partSlot === 'morning' ? 'text-white' : morningActive ? 'text-emerald-600' : 'text-zinc-400'} text-xs`}>
                    {morningActive ? 'Open now' : 'Closed'}
                  </Text>
                </View>
              </Pressable>

              {/* Evening slot */}
              <Pressable
                disabled={!eveningActive}
                onPress={() => setPartSlot('evening')}
                className={`rounded-xl border px-3 py-3 ${partSlot === 'evening' ? 'bg-zinc-900 border-zinc-900' : 'bg-white border-zinc-300'} ${!eveningActive ? 'opacity-40' : ''}`}>
                <View className="flex-row items-center justify-between">
                  <Text className={`${partSlot === 'evening' ? 'text-white' : 'text-zinc-800'} text-sm`}>4:00 PM → 9:00 PM</Text>
                  <Text className={`${partSlot === 'evening' ? 'text-white' : eveningActive ? 'text-emerald-600' : 'text-zinc-400'} text-xs`}>
                    {eveningActive ? 'Open now' : 'Closed'}
                  </Text>
                </View>
              </Pressable>
            </View>

            {!canUsePartNow && (
              <Text className="mt-2 text-xs text-amber-600">
                Part-time is available only from 7–10 AM or 4–9 PM (IST).
              </Text>
            )}
            {mode === 'part' && partSlot && !partSlotIsValidNow && (
              <Text className="mt-2 text-xs text-amber-600">
                The selected slot isn’t active right now.
              </Text>
            )}
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );

  const Filters = () => (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} layout={Layout.springify()} className="mt-3">
      <Text className="mb-2 text-sm text-zinc-700">Filters</Text>
      <View className="flex-row flex-wrap gap-2">
        {allFilterOptions.map((f) => {
          const active = selectedFilters.has(f);
          return (
            <Pressable
              key={f}
              onPress={() => toggleFilter(f)}
              className={`rounded-full border px-3 py-1 ${active ? 'bg-zinc-900 border-zinc-900' : 'bg-white border-zinc-300'}`}>
              <Text className={`${active ? 'text-white' : 'text-zinc-700'} text-xs`}>{f}</Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );

  const OrderCard = ({ item }) => {
    const style = TYPE_STYLES[item.type] || { bg: 'bg-zinc-100', text: 'text-zinc-800', border: 'border-zinc-300' };
    return (
      <Animated.View entering={FadeIn.duration(180)} layout={Layout.springify()} className="mb-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-base font-semibold text-zinc-900">{item.title}</Text>
          <View className={`rounded-full border px-2.5 py-1 ${style.bg} ${style.border}`}>
            <Text className={`text-[11px] font-medium ${style.text}`}>{item.type}</Text>
          </View>
        </View>
        <Text className="text-[13px] text-zinc-700">Customer: <Text className="font-medium">{item.customer}</Text></Text>
        <Text className="mt-0.5 text-[13px] text-zinc-700">Address: {item.address}</Text>
        <Text className="mt-0.5 text-[12px] text-zinc-500">Preferred: {item.time}</Text>
      </Animated.View>
    );
  };

  return (
    <View className="flex-1 bg-zinc-50">
      <ScrollView
        className="flex-1"
        contentContainerClassName="p-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onManualRefresh} />}
      >
        {/* Header */}
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-xl font-semibold text-zinc-900">Partner Landing</Text>
          <Pressable onPress={onManualRefresh} className="rounded-xl bg-zinc-900 px-3 py-2">
            <Text className="text-xs font-medium text-white">{loading ? 'Refreshing…' : 'Refresh'}</Text>
          </Pressable>
        </View>

        {/* Online/Offline Toggle */}
        <View className="mt-2 rounded-2xl border border-zinc-200 bg-white p-4">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-base font-medium text-zinc-900">Status: {online ? 'Online' : 'Offline'}</Text>
              <Text className="mt-0.5 text-xs text-zinc-500">Toggle to start/stop receiving orders</Text>
            </View>
            <Switch
              value={online}
              onValueChange={onToggleOnline}
              thumbColor={online ? '#fff' : '#fff'}
              trackColor={{ false: '#e5e7eb', true: '#111827' }}
            />
          </View>

          {/* Timing Selector (only when online) */}
          {online ? <TimingSelector /> : null}
        </View>

        {/* Orders Section or Placeholder */}
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} layout={Layout.springify()} className="mt-4">
          <Text className="mb-2 text-lg font-semibold text-zinc-900">
            {showOrders ? 'All Orders' : 'You’re offline (or timing not set)'}
          </Text>

          {!showOrders ? (
            <View className="rounded-2xl border border-dashed border-zinc-300 bg-white p-4">
              <Text className="text-sm text-zinc-600">
                Flip the switch to <Text className="font-medium">Online</Text> and choose{' '}
                <Text className="font-medium">Full time</Text> or{' '}
                <Text className="font-medium">Part time</Text> (only during 7–10 AM or 4–9 PM IST) to see orders here.
              </Text>
              <Text className="mt-1 text-xs text-zinc-400">(placeholder while you’re offline / not ready)</Text>
            </View>
          ) : (
            <>
              <Filters />
              <View className="mt-3">
                <FlatList
                  data={filteredOrders}
                  keyExtractor={(it) => it.id}
                  scrollEnabled={false}
                  renderItem={({ item }) => <OrderCard item={item} />}
                  ListEmptyComponent={
                    <View className="rounded-2xl border border-zinc-200 bg-white p-6">
                      <Text className="text-center text-zinc-600">No orders match your filters.</Text>
                    </View>
                  }
                />
              </View>
            </>
          )}
        </Animated.View>

        <View className="h-8" />
      </ScrollView>
    </View>
  );
}
