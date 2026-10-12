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
  Dimensions,
  TouchableOpacity,
  Image,
  Linking,
  Alert,
} from 'react-native';
import Animated, { FadeIn, FadeOut, Layout } from 'react-native-reanimated';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import Storage from '../../../App_Utils/Services/StorageService';
import { API } from '../../../App_Utils/Services/APIService';
import { createLogger } from '../../../App_Utils/Utils/logger';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const log = createLogger("PartnerLanding");

// Enhanced type styles with better visual hierarchy
const TYPE_STYLES = {
  'Demo Daily Milk': {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    bgColor: '#fffbeb',
    textColor: '#b45309',
    borderColor: '#fde68a',
    icon: 'cow'
  },
  'Daily Milk': {
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    bgColor: '#eff6ff',
    textColor: '#1d4ed8',
    borderColor: '#bfdbfe',
    icon: 'cup'
  },
  'Fast Grocery Delivery': {
    bg: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-200',
    bgColor: '#f0fdf4',
    textColor: '#15803d',
    borderColor: '#bbf7d0',
    icon: 'cart'
  },
  'Food Delivery': {
    bg: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
    bgColor: '#fff7ed',
    textColor: '#c2410c',
    borderColor: '#fed7aa',
    icon: 'food'
  }
};

// Helper functions
const getISTMinutes = () => {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utcMs + 5.5 * 3600000);
  return ist.getHours() * 60 + ist.getMinutes();
};

const inRange = (m, start, end) => m >= start && m < end;

// Status Badge Component
const StatusBadge = ({ online, timingChosen }) => {
  if (!online) {
    return (
      <View className="flex-row items-center">
        <View className="w-2 h-2 bg-gray-400 rounded-full mr-2" />
        <Text className="text-sm text-gray-600">Offline</Text>
      </View>
    );
  }

  if (!timingChosen) {
    return (
      <View className="flex-row items-center">
        <View className="w-2 h-2 bg-amber-400 rounded-full mr-2" />
        <Text className="text-sm text-amber-700">Choose Timing</Text>
      </View>
    );
  }

  return (
    <View className="flex-row items-center">
      <View className="w-2 h-2 bg-green-400 rounded-full mr-2" />
      <Text className="text-sm text-green-700">Active & Receiving Orders</Text>
    </View>
  );
};

export default function PartnerLanding() {
  // State declarations
  const [online, setOnline] = useState(false);
  const [mode, setMode] = useState(null);
  const [partSlot, setPartSlot] = useState(null);
  const [nowTick, setNowTick] = useState(0);
  const [selectedFilters, setSelectedFilters] = useState(new Set());
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const allFilterOptions = useMemo(
    () => ['Daily Milk', 'Fast Grocery Delivery', 'Food Delivery', 'Demo Daily Milk'],
    []
  );

  const getOrderColor = (type) => {
    return TYPE_STYLES[type] || TYPE_STYLES['Demo Daily Milk'];
  };

  const intervalRef = useRef(null);
  const pollRef = useRef(null);

  // Time-based logic
  useEffect(() => {
    intervalRef.current = setInterval(() => setNowTick((x) => x + 1), 30_000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const istMin = getISTMinutes();
  const morningActive = inRange(istMin, 7 * 60, 10 * 60);
  const eveningActive = inRange(istMin, 16 * 60, 21 * 60);
  const canUsePartNow = morningActive || eveningActive;

  const onChoosePartMode = useCallback(() => {
    if (!canUsePartNow) return;
    setMode('part');
    setPartSlot(morningActive ? 'morning' : 'evening');
  }, [canUsePartNow, morningActive]);

  const onToggleOnline = useCallback((value) => {
    setOnline(value);
    if (!value) {
      setMode(null);
      setPartSlot(null);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const USERDATA = await Storage.getData("DATA");
      const USER = USERDATA?.transid;

      log("Fetching orders from endpoint: ProductOrder");
      const res = await API.GET("ProductOrder");

      const apiresponse = res.Response;
      const updatedData = apiresponse.map(order => {
        let type = '';

        switch (order.isdailymilkuser) {
          case 1:
            type = 'Daily Milk';
            break;
          case 0:
            type = 'Fast Grocery Delivery';
            break;
          case 2:
            type = 'Demo Daily Milk';
            break;
          default:
            type = 'Unknown';
        }

        return { ...order, type };
      });

      log("Fetched orders:", updatedData);
      setOrders(updatedData || []);
    } catch (error) {
      log("Error fetching orders:", error);
      Alert.alert("Error", "Failed to load orders");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const onManualRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchOrders();
  }, [fetchOrders]);

  const partSlotIsValidNow =
    (partSlot === 'morning' && morningActive) || (partSlot === 'evening' && eveningActive);

  const timingChosen =
    mode === 'full' || (mode === 'part' && partSlot && partSlotIsValidNow);

  useEffect(() => {
    const shouldPoll = online && timingChosen;
    if (shouldPoll) {
      fetchOrders();
      pollRef.current = setInterval(fetchOrders, 60_000);
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [online, timingChosen, fetchOrders, nowTick]);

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

  useEffect(() => {
    fetchOrders();
  }, []);

  // Enhanced TimingSelector with better visual design
  const TimingSelector = () => (
    <Animated.View
      entering={FadeIn.duration(300)}
      exiting={FadeOut.duration(200)}
      layout={Layout.springify()}
    >
      <View className="mt-4">
        <Text className="text-sm font-medium text-gray-700 mb-3">Select Availability</Text>

        <View className="flex-row items-center rounded-2xl border border-gray-200 bg-white p-1">
          <Pressable
            onPress={() => { setMode('full'); setPartSlot(null); }}
            className={`flex-1 rounded-xl px-4 py-3 ${mode === 'full' ? 'bg-gray-900' : ''}`}
          >
            <Text className={`text-center font-medium ${mode === 'full' ? 'text-white' : 'text-gray-700'}`}>
              Full Time
            </Text>
            <Text className={`text-center text-xs mt-1 ${mode === 'full' ? 'text-gray-300' : 'text-gray-500'}`}>
              8 hours
            </Text>
          </Pressable>

          <Pressable
            onPress={onChoosePartMode}
            disabled={!canUsePartNow}
            className={`flex-1 rounded-xl px-4 py-3 ${mode === 'part' ? 'bg-gray-900' : ''} ${!canUsePartNow ? 'opacity-50' : ''}`}
          >
            <Text className={`text-center font-medium ${mode === 'part' ? 'text-white' : 'text-gray-700'}`}>
              Part Time
            </Text>
            <Text className={`text-center text-xs mt-1 ${mode === 'part' ? 'text-gray-300' : 'text-gray-500'}`}>
              Flexible slots
            </Text>
          </Pressable>
        </View>

        {mode === 'full' && (
          <Animated.View
            entering={FadeIn.duration(250)}
            exiting={FadeOut.duration(150)}
            layout={Layout.springify()}
            className="mt-3 rounded-2xl border border-gray-200 bg-white p-4"
          >
            <View className="flex-row items-start">
              <View className="bg-blue-50 rounded-lg p-2 mr-3">
                <Icon name="information" size={16} color="#2563eb" />
              </View>
              <View className="flex-1">
                <Text className="text-gray-800 font-medium">
                  Full Time Commitment
                </Text>
                <Text className="mt-1 text-sm text-gray-600">
                  You're committing to 8 hours of availability today. The system will assign you optimal time slots.
                </Text>
              </View>
            </View>
          </Animated.View>
        )}

        {mode === 'part' && (
          <Animated.View
            entering={FadeIn.duration(250)}
            exiting={FadeOut.duration(150)}
            layout={Layout.springify()}
            className="mt-3 rounded-2xl border border-gray-200 bg-white p-4"
          >
            <Text className="text-sm font-medium text-gray-800 mb-3">Available Time Slots (IST)</Text>

            <View className="gap-3">
              <Pressable
                disabled={!morningActive}
                onPress={() => setPartSlot('morning')}
                style={{
                  borderRadius: 12,
                  borderWidth: 2,
                  padding: 16,
                  backgroundColor: partSlot === 'morning' ? '#111827' : '#ffffff',
                  borderColor: partSlot === 'morning' ? '#111827' : '#e5e7eb',
                  opacity: !morningActive ? 0.6 : 1,
                }}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text style={{ fontWeight: '500', color: partSlot === 'morning' ? '#ffffff' : '#1f2937' }}>
                      Morning Slot
                    </Text>
                    <Text style={{ fontSize: 14, marginTop: 4, color: partSlot === 'morning' ? '#d1d5db' : '#6b7280' }}>
                      7:00 AM - 10:00 AM
                    </Text>
                  </View>
                  <View style={{
                    paddingHorizontal: 12,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: partSlot === 'morning' ? '#374151' : morningActive ? '#d1fae5' : '#f3f4f6'
                  }}>
                    <Text style={{
                      fontSize: 12,
                      fontWeight: '500',
                      color: partSlot === 'morning' ? '#ffffff' : morningActive ? '#065f46' : '#6b7280'
                    }}>
                      {morningActive ? 'Available Now' : 'Closed'}
                    </Text>
                  </View>
                </View>
              </Pressable>

              <Pressable
                disabled={!eveningActive}
                onPress={() => setPartSlot('evening')}
                style={{
                  borderRadius: 12,
                  borderWidth: 2,
                  padding: 16,
                  backgroundColor: partSlot === 'evening' ? '#111827' : '#ffffff',
                  borderColor: partSlot === 'evening' ? '#111827' : '#e5e7eb',
                  opacity: !eveningActive ? 0.6 : 1,
                }}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text style={{ fontWeight: '500', color: partSlot === 'evening' ? '#ffffff' : '#1f2937' }}>
                      Evening Slot
                    </Text>
                    <Text style={{ fontSize: 14, marginTop: 4, color: partSlot === 'evening' ? '#d1d5db' : '#6b7280' }}>
                      4:00 PM - 9:00 PM
                    </Text>
                  </View>
                  <View style={{
                    paddingHorizontal: 12,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: partSlot === 'evening' ? '#374151' : eveningActive ? '#d1fae5' : '#f3f4f6'
                  }}>
                    <Text style={{
                      fontSize: 12,
                      fontWeight: '500',
                      color: partSlot === 'evening' ? '#ffffff' : eveningActive ? '#065f46' : '#6b7280'
                    }}>
                      {eveningActive ? 'Available Now' : 'Closed'}
                    </Text>
                  </View>
                </View>
              </Pressable>
            </View>

            {!canUsePartNow && (
              <View className="mt-3 bg-amber-50 rounded-lg p-3 border border-amber-200">
                <Text className="text-amber-700 text-sm">
                  Part-time is only available from 7–10 AM or 4–9 PM (IST).
                </Text>
              </View>
            )}
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );

  // Enhanced Filters with better visual design
  const Filters = () => (
    <Animated.View
      entering={FadeIn.duration(250)}
      exiting={FadeOut.duration(150)}
      layout={Layout.springify()}
      className="mt-4"
    >
      <Text className="text-sm font-medium text-gray-700 mb-3">Filter Orders</Text>
      <View className="flex-row flex-wrap">
        {allFilterOptions.map((f) => {
          const active = selectedFilters.has(f);
          const style = getOrderColor(f);
          return (
            <Pressable
              key={f}
              onPress={() => toggleFilter(f)}
              style={{
                borderRadius: 999,
                borderWidth: 1,
                paddingHorizontal: 16,
                paddingVertical: 8,
                marginRight: 8,
                marginBottom: 8,
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: active ? style.bgColor : '#ffffff',
                borderColor: active ? style.borderColor : '#d1d5db',
              }}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  marginRight: 8,
                  backgroundColor: active ? '#ffffff' : style.textColor,
                }}
              />
              <Text style={{
                fontSize: 14,
                fontWeight: '500',
                color: active ? style.textColor : '#374151'
              }}>
                {f}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );

  // Enhanced OrderCard Component
  const OrderCard = ({ order }) => {
    const [expanded, setExpanded] = useState(false);

    const style = getOrderColor(order?.type);

    const formatDate = (dateString) => {
      if (!dateString) return 'N/A';
      const date = new Date(dateString);
      return date.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    };

    const getTimeDiff = (start, end) => {
      if (!start || !end) return null;
      const diff = new Date(end) - new Date(start);
      const mins = Math.floor(diff / 60000);
      if (mins < 60) return `${mins}m`;
      const hrs = Math.floor(mins / 60);
      return `${hrs}h ${mins % 60}m`;
    };

    const getCurrentStatus = () => {
      if (order?.ordercancelled === 1) return 'Cancelled';
      if (order?.orderdelivered === 1) return 'Delivered';
      if (order?.orderoutofdelivery === 1) return 'Out for Delivery';
      if (order?.orderpacked === 1) return 'Packed';
      if (order?.orderconfirmed === 1) return 'Confirmed';
      if (order?.orderplaced === 1) return 'Order Placed';
      return 'Pending';
    };

    const totalAmount = (order?.itemtotal || 0) + (order?.deliverycharge || 0) + (order?.tax || 0);

    const openMaps = (lat, lng) => {
      if (!lat || !lng) {
        Alert.alert("Location not available");
        return;
      }
      const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
      Linking.openURL(url).catch((err) => {
        log("Error opening maps:", err);
        Alert.alert("Error", "Could not open maps app");
      });
    };

    return (
      <Animated.View
        entering={FadeIn.duration(300)}
        layout={Layout.springify()}
        style={{
          backgroundColor: '#ffffff',
          borderRadius: 16,
          padding: 16,
          marginBottom: 12,
          borderWidth: 2,
          borderColor: style.borderColor,
        }}
      >
        {/* Compact Header */}
        <View className="mb-3">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 pr-2">
              <View className="flex-row items-center mb-1">
                <Icon name={style.icon} size={24} color={style.textColor} />
                <View className="ml-2">
                  <Text className="text-lg font-semibold text-gray-900">
                    {order?.isdailymilkuser === 2 ? '0.5L Milk' : 'Order'}{' '}
                    <Text className="text-sm text-gray-500">
                      #{order?.productorderid?.slice(-5).toUpperCase()}
                    </Text>
                  </Text>
                  <View className="flex-row items-center mt-0.5">
                    <View className="w-1 h-1 bg-gray-400 rounded-full mr-2" />
                    <Icon name="clock-outline" size={12} color="#9ca3af" />
                    <Text className="text-xs text-gray-500 ml-1">{formatDate(order?.ordertime)}</Text>
                  </View>
                </View>
              </View>
            </View>
            <View style={{
              borderRadius: 999,
              borderWidth: 1,
              paddingHorizontal: 12,
              paddingVertical: 6,
              backgroundColor: style.bgColor,
              borderColor: style.borderColor,
            }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: style.textColor }}>
                {getCurrentStatus()}
              </Text>
            </View>
          </View>
        </View>

        {/* Compact Info */}
        <View className="mb-3" style={{ gap: 8 }}>
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <Icon name="account" size={16} color="#9ca3af" />
              <Text className="text-sm text-gray-700 font-medium ml-2">{order?.name}</Text>
            </View>
            {order?.user_mobile && (
              <TouchableOpacity
                onPress={() => Linking.openURL(`tel:${order.user_mobile}`)}
                className="flex-row items-center bg-green-50 px-3 py-1 rounded-lg border border-green-200"
              >
                <Icon name="phone" size={14} color="#059669" />
                <Text className="text-sm text-green-700 font-medium ml-1">Call</Text>
              </TouchableOpacity>
            )}
          </View>
          <View className="flex-row items-center">
            <Icon name="map-marker" size={16} color="#9ca3af" />
            <Text className="text-sm text-gray-700 flex-1 ml-2">
              {order?.deliveryaddress}
              {order?.deliverycity && `, ${order?.deliverycity}`}
            </Text>
          </View>
          {order?.user_mobile && (
            <View className="flex-row items-center">
              <Icon name="phone" size={16} color="#9ca3af" />
              <Text className="text-sm text-gray-700 ml-2">{order.user_mobile}</Text>
            </View>
          )}
          {order?.isdailymilkuser !== 2 && (
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Icon name="package-variant" size={16} color="#9ca3af" />
                <Text className="text-sm text-gray-700 ml-2">Order Total</Text>
              </View>
              <Text className="text-lg font-bold text-gray-900">₹{totalAmount}</Text>
            </View>
          )}
        </View>

        {/* Expanded Details */}
        {expanded && (
          <Animated.View
            entering={FadeIn.duration(200)}
            style={{ marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#f3f4f6' }}
          >
            {/* Full Address */}
            <View style={{
              padding: 12,
              borderRadius: 12,
              backgroundColor: style.bgColor,
              borderWidth: 1,
              borderColor: style.borderColor,
              marginBottom: 16,
            }}>
              <View className="flex-row items-center mb-2">
                <Icon name="map-marker" size={16} color={style.textColor} />
                <Text className="text-sm font-semibold text-gray-800 ml-1">Delivery Address</Text>
              </View>
              <Text className="text-sm text-gray-700">
                {order?.deliveryaddress}{'\n'}
                {order?.deliverycity}, {order?.deliverystate} - {order?.deliverypincode}
              </Text>
              {order?.latitude && order?.longitude && (
                <TouchableOpacity
                  onPress={() => openMaps(order.latitude, order.longitude)}
                  className="mt-2 flex-row items-center"
                >
                  <Icon name="navigation" size={12} color="#2563eb" />
                  <Text className="text-xs text-blue-600 ml-1">Open in Google Maps</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Order Timeline */}
            <View className="mb-4">
              <View className="flex-row items-center mb-3">
                <Icon name="clock-outline" size={16} color="#374151" />
                <Text className="text-sm font-semibold text-gray-800 ml-1">Order Timeline</Text>
              </View>
              <View style={{ gap: 12 }}>
                {order?.orderplaced === 1 && (
                  <View className="flex-row items-start">
                    <Icon name="check-circle" size={16} color="#10b981" style={{ marginTop: 2 }} />
                    <View className="flex-1 ml-2">
                      <Text className="text-sm text-gray-700 font-medium">Order Placed</Text>
                      <Text className="text-xs text-gray-500">{formatDate(order.orderpalcedtime)}</Text>
                    </View>
                  </View>
                )}

                {order?.orderconfirmed === 1 && (
                  <View className="flex-row items-start">
                    <Icon name="check-circle" size={16} color="#10b981" style={{ marginTop: 2 }} />
                    <View className="flex-1 ml-2">
                      <Text className="text-sm text-gray-700 font-medium">Order Confirmed</Text>
                      <Text className="text-xs text-gray-500">{formatDate(order.orderconfirmedtime)}</Text>
                      {order.orderpalcedtime && (
                        <Text className="text-xs text-blue-600">
                          ⏱ {getTimeDiff(order.orderpalcedtime, order.orderconfirmedtime)}
                        </Text>
                      )}
                    </View>
                  </View>
                )}

                {order?.orderpacked === 1 && (
                  <View className="flex-row items-start">
                    <Icon name="check-circle" size={16} color="#10b981" style={{ marginTop: 2 }} />
                    <View className="flex-1 ml-2">
                      <Text className="text-sm text-gray-700 font-medium">Packed</Text>
                      <Text className="text-xs text-gray-500">{formatDate(order.orderpackedtime)}</Text>
                      {order.orderconfirmedtime && (
                        <Text className="text-xs text-blue-600">
                          ⏱ {getTimeDiff(order.orderconfirmedtime, order.orderpackedtime)}
                        </Text>
                      )}
                    </View>
                  </View>
                )}

                {order?.orderoutofdelivery === 1 && (
                  <View className="flex-row items-start">
                    <Icon name="truck-delivery" size={16} color="#a855f7" style={{ marginTop: 2 }} />
                    <View className="flex-1 ml-2">
                      <Text className="text-sm text-gray-700 font-medium">Out for Delivery</Text>
                      <Text className="text-xs text-gray-500">{formatDate(order.orderoutofdeliverytime)}</Text>
                    </View>
                  </View>
                )}

                {order?.orderdelivered === 1 && (
                  <View className="flex-row items-start">
                    <Icon name="check-circle" size={16} color="#10b981" style={{ marginTop: 2 }} />
                    <View className="flex-1 ml-2">
                      <Text className="text-sm text-gray-700 font-medium">Delivered</Text>
                      <Text className="text-xs text-gray-500">{formatDate(order.orderdeliveredtime)}</Text>
                    </View>
                  </View>
                )}

                {order?.ordercancelled === 1 && (
                  <View className="flex-row items-start">
                    <Icon name="close-circle" size={16} color="#ef4444" style={{ marginTop: 2 }} />
                    <View className="flex-1 ml-2">
                      <Text className="text-sm text-gray-700 font-medium">Cancelled</Text>
                      <Text className="text-xs text-gray-500">{formatDate(order?.ordercancelledtime)}</Text>
                      {order?.ordercancelledreason && (
                        <Text className="text-xs text-red-500 mt-1">
                          Reason: {order?.ordercancelledreason}
                        </Text>
                      )}
                    </View>
                  </View>
                )}
              </View>
            </View>

            {/* Price Breakdown */}
            {order?.isdailymilkuser !== 2 && (
              <View style={{
                padding: 12,
                borderRadius: 12,
                backgroundColor: style.bgColor,
                borderWidth: 1,
                borderColor: style.borderColor,
              }}>
                <Text className="text-sm font-semibold text-gray-800 mb-2">Price Details</Text>
                <View style={{ gap: 4 }}>
                  <View className="flex-row justify-between">
                    <Text className="text-sm text-gray-600">Item Total</Text>
                    <Text className="text-sm text-gray-900">₹{order?.itemtotal || 0}</Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-sm text-gray-600">Delivery Charge</Text>
                    <Text className="text-sm text-gray-900">₹{order?.deliverycharge || 0}</Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-sm text-gray-600">Tax</Text>
                    <Text className="text-sm text-gray-900">₹{order?.tax || 0}</Text>
                  </View>
                  <View className="flex-row justify-between pt-2 border-t border-gray-200 font-semibold">
                    <Text className="text-sm font-semibold text-gray-900">Total Amount</Text>
                    <Text className="text-sm font-semibold text-gray-900">₹{totalAmount}</Text>
                  </View>
                </View>
              </View>
            )}
          </Animated.View>
        )}

        {/* Expand/Collapse Button */}
        <TouchableOpacity
          onPress={() => setExpanded(!expanded)}
          style={{
            marginTop: 16,
            backgroundColor: '#111827',
            borderRadius: 12,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text className="text-white font-medium mr-2">
            {expanded ? 'Show Less' : 'View Details'}
          </Text>
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={16} color="#ffffff" />
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onManualRefresh}
            colors={['#000']}
            tintColor="#000"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Enhanced Header */}
        <View className="bg-white px-6 pt-12 pb-4 border-b border-gray-200">
          <View className="flex-row items-center justify-between mb-2">
            <View>
              <Text className="text-2xl font-bold text-gray-900">Partner Dashboard</Text>
              <StatusBadge online={online} timingChosen={timingChosen} />
            </View>
            <Pressable
              onPress={onManualRefresh}
              className="bg-gray-100 rounded-xl px-4 py-2.5 active:bg-gray-200"
            >
              <Text className="text-gray-700 font-medium">
                {loading ? '🔄' : '↻'} Refresh
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Enhanced Status Card */}
        <View className="px-6 mt-6">
          <View className="rounded-2xl border border-gray-200 bg-white p-5">
            <View className="flex-row items-center justify-between">
              <View className="flex-1">
                <Text className="text-lg font-semibold text-gray-900">
                  {online ? 'You\'re Online' : 'Go Online'}
                </Text>
                <Text className="mt-1 text-sm text-gray-600">
                  {online ? 'Ready to receive orders' : 'Toggle to start receiving orders'}
                </Text>
              </View>
              <Switch
                value={online}
                onValueChange={onToggleOnline}
                thumbColor={online ? '#fff' : '#fff'}
                trackColor={{ false: '#e5e7eb', true: '#111827' }}
                ios_backgroundColor="#e5e7eb"
              />
            </View>

            {online && <TimingSelector />}
          </View>
        </View>

        {/* Enhanced Orders Section */}
        <View className="px-6 mt-6">
          <Animated.View
            entering={FadeIn.duration(300)}
            exiting={FadeOut.duration(200)}
            layout={Layout.springify()}
          >
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-xl font-bold text-gray-900">
                {showOrders ? 'Available Orders' : 'Get Started'}
              </Text>
              {showOrders && filteredOrders.length > 0 && (
                <Text className="text-sm text-gray-500">
                  {filteredOrders.length} order{filteredOrders.length !== 1 ? 's' : ''}
                </Text>
              )}
            </View>

            {!showOrders ? (
              <View className="rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 p-8 items-center">
                <Text className="text-4xl mb-4">🚴</Text>
                <Text className="text-lg font-medium text-gray-700 text-center mb-2">
                  Ready to Start Delivering?
                </Text>
                <Text className="text-gray-500 text-center text-sm">
                  Switch to <Text className="font-semibold">Online</Text> and choose your availability to see orders here.
                </Text>
              </View>
            ) : (
              <>
                <Filters />
                <View className="mt-4">
                  <FlatList
                    data={filteredOrders}
                    keyExtractor={(it) => it.productorderid || it.id}
                    scrollEnabled={false}
                    renderItem={({ item }) => <OrderCard order={item} />}
                    ListEmptyComponent={
                      <View className="rounded-2xl border border-gray-200 bg-white p-8 items-center">
                        <Text className="text-3xl mb-3">🔍</Text>
                        <Text className="text-gray-700 font-medium mb-1">No orders found</Text>
                        <Text className="text-gray-500 text-center text-sm">
                          Try adjusting your filters or check back later for new orders.
                        </Text>
                      </View>
                    }
                  />
                </View>
              </>
            )}
          </Animated.View>
        </View>
      </ScrollView>
    </View>
  );
}