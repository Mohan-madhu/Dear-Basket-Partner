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
} from 'react-native';
import Animated, { FadeIn, FadeOut, Layout, SlideInDown, SlideOutDown } from 'react-native-reanimated';

import Storage from '../../../App_Utils/Services/StorageService';
import { API } from '../../../App_Utils/Services/APIService';

import { ChevronDown, ChevronUp, MapPin, User, Clock, Package, CheckCircle, XCircle, Truck, Phone, Navigation } from 'lucide-react';


const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Enhanced color system with better contrast
const COLORS = {
  primary: {
    50: '#f8fafc',
    100: '#f1f5f9',
    200: '#e2e8f0',
    300: '#cbd5e1',
    400: '#94a3b8',
    500: '#64748b',
    600: '#475569',
    700: '#334155',
    800: '#1e293b',
    900: '#0f172a',
  },
  accent: {
    50: '#fff7ed',
    100: '#ffedd5',
    200: '#fed7aa',
    300: '#fdba74',
    400: '#fb923c',
    500: '#f97316',
    600: '#ea580c',
    700: '#c2410c',
  },
  success: '#10b981',
  warning: '#f59e0b',
  error: '#ef4444',
};

// Enhanced type styles with better visual hierarchy
const TYPE_STYLES = {
  'Demo Daily Milk': {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    accent: '#f59e0b',
    icon: '🥛'
  },
  'Daily Milk': {
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    accent: '#3b82f6',
    icon: '🥛'
  },
  'Fast Grocery Delivery': {
    bg: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-200',
    accent: '#10b981',
    icon: '🛒'
  },
  'Food Delivery': {
    bg: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
    accent: '#f97316',
    icon: '🍽️'
  }
};

// Mock data remains the same
const MOCK_ORDERS = [
  { id: '1', title: 'Morning Milk Pack', customer: 'S. Rao', address: 'HSR Layout, BLR', time: '06:30 AM', type: 'Demo Daily Milk' },
  { id: '2', title: 'Veggies & Snacks', customer: 'A. Gupta', address: 'Koramangala, BLR', time: '11:10 AM', type: 'Fast Grocery Delivery' },
  { id: '3', title: 'Paneer Tikka Wrap', customer: 'N. Iyer', address: 'BTM Layout, BLR', time: '01:00 PM', type: 'Food Delivery' },
  { id: '4', title: 'Evening Milk Pack', customer: 'S. Rao', address: 'HSR Layout, BLR', time: '07:00 PM', type: 'Daily Milk' },
  { id: '5', title: 'Dinner Thali', customer: 'K. Sharma', address: 'Indiranagar, BLR', time: '08:45 PM', type: 'Food Delivery' },
];

// Helper functions remain the same
const getISTMinutes = () => {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utcMs + 5.5 * 3600000);
  return ist.getHours() * 60 + ist.getMinutes();
};

const inRange = (m, start, end) => m >= start && m < end;

// New Status Badge Component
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

export default function PartnerLanding4() {
  // State declarations remain the same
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
    switch (type) {
      case 'Daily Milk': return { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-300' };
      case 'Fast Grocery Delivery': return { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-300' };
      case 'Food Delivery': return { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-300' };
      // NEW: Demo Daily Milk color treatment
      case 'Demo Daily Milk': return { bg: 'bg-indigo-100', text: 'text-indigo-700', border: 'border-indigo-300' };
      default: return { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300' };
    }
  };

  const intervalRef = useRef(null);
  const pollRef = useRef(null);

  // Effects and helper functions remain the same until return statement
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

  const onManualRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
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

  // Enhanced TimingSelector with better visual design
  const TimingSelector = () => (
    <Animated.View
      entering={FadeIn.duration(300)}
      exiting={FadeOut.duration(200)}
      layout={Layout.springify()}
    >
      <View className="mt-4">
        <Text className="text-sm font-medium text-gray-700 mb-3">Select Availability</Text>

        <View className="flex-row items-center rounded-2xl border border-gray-200 bg-white p-1 shadow-xs">
          <Pressable
            onPress={() => { setMode('full'); setPartSlot(null); }}
            className={`flex-1 rounded-xl px-4 py-3 ${mode === 'full' ? 'bg-gray-900 shadow-sm' : ''}`}>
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
            className={`flex-1 rounded-xl px-4 py-3 ${mode === 'part' ? 'bg-gray-900 shadow-sm' : ''} ${!canUsePartNow ? 'opacity-50' : ''}`}>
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
            className="mt-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"
          >
            <View className="flex-row items-start">
              <View className="bg-blue-50 rounded-lg p-2 mr-3">
                <Text className="text-blue-600 text-xs font-medium">ℹ️</Text>
              </View>
              <View className="flex-1">
                <Text className="text-gray-800 font-medium">
                  Full Time Commitment
                </Text>
                <Text className="mt-1 text-sm text-gray-600">
                  You're committing to <Text className="font-semibold">8 hours</Text> of availability today. The system will assign you optimal time slots.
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
            className="mt-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"
          >
            <Text className="text-sm font-medium text-gray-800 mb-3">Available Time Slots (IST)</Text>

            <View className="gap-3">
              <Pressable
                disabled={!morningActive}
                onPress={() => setPartSlot('morning')}
                className={`rounded-xl border-2 p-4 ${partSlot === 'morning' ? 'bg-gray-900 border-gray-900' : 'bg-white border-gray-200'} ${!morningActive ? 'opacity-60' : ''}`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className={`font-medium ${partSlot === 'morning' ? 'text-white' : 'text-gray-800'}`}>
                      Morning Slot
                    </Text>
                    <Text className={`text-sm mt-1 ${partSlot === 'morning' ? 'text-gray-300' : 'text-gray-600'}`}>
                      7:00 AM - 10:00 AM
                    </Text>
                  </View>
                  <View className={`px-3 py-1 rounded-full ${partSlot === 'morning' ? 'bg-gray-700' : morningActive ? 'bg-green-100' : 'bg-gray-100'}`}>
                    <Text className={`text-xs font-medium ${partSlot === 'morning' ? 'text-white' : morningActive ? 'text-green-700' : 'text-gray-500'}`}>
                      {morningActive ? 'Available Now' : 'Closed'}
                    </Text>
                  </View>
                </View>
              </Pressable>

              <Pressable
                disabled={!eveningActive}
                onPress={() => setPartSlot('evening')}
                className={`rounded-xl border-2 p-4 ${partSlot === 'evening' ? 'bg-gray-900 border-gray-900' : 'bg-white border-gray-200'} ${!eveningActive ? 'opacity-60' : ''}`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className={`font-medium ${partSlot === 'evening' ? 'text-white' : 'text-gray-800'}`}>
                      Evening Slot
                    </Text>
                    <Text className={`text-sm mt-1 ${partSlot === 'evening' ? 'text-gray-300' : 'text-gray-600'}`}>
                      4:00 PM - 9:00 PM
                    </Text>
                  </View>
                  <View className={`px-3 py-1 rounded-full ${partSlot === 'evening' ? 'bg-gray-700' : eveningActive ? 'bg-green-100' : 'bg-gray-100'}`}>
                    <Text className={`text-xs font-medium ${partSlot === 'evening' ? 'text-white' : eveningActive ? 'text-green-700' : 'text-gray-500'}`}>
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
      <View className="flex-row flex-wrap gap-2">
        {allFilterOptions.map((f) => {
          const active = selectedFilters.has(f);
          let style = TYPE_STYLES[f];
          style = getOrderColor(f);
          return (
            <Pressable
              key={f}
              onPress={() => toggleFilter(f)}
              className={`rounded-full border px-4 py-2 flex-row items-center ${active ? style.bg + ' ' + style.border : 'bg-white border-gray-300'}`}
            >
              <View
                className={`w-2 h-2 rounded-full mr-2 ${active ? 'bg-white' : style.text.replace('text', 'bg')}`}
              />
              <Text className={`text-sm font-medium ${active ? style.text : 'text-gray-700'}`}>
                {f}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );

  // Enhanced OrderCard with better visual design
  const OrderCard = ({ order }) => {
    console.log("Rendering order:", order);
    const [expanded, setExpanded] = useState(false);

    const style = TYPE_STYLES[order?.type] || TYPE_STYLES['Demo Daily Milk'];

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

    const totalAmount = order?.itemtotal + order?.deliverycharge + order?.tax;

    return (
      <div className={`bg-white rounded-xl p-4 mb-3 border-2 ${style.border} shadow-sm transition-all duration-300`}>
        {/* Compact Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 pr-2">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">{style.icon}</span>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {order?.isdailymilkuser === 2 ? '0.5L Milk' : 'Order'}
                  <span className="text-sm text-gray-500 ml-2">
                    #{order?.productorderid.slice(-5).toUpperCase()}
                  </span>
                </h3>
                <div className="flex items-center mt-0.5">
                  <div className="w-1 h-1 bg-gray-400 rounded-full mr-2" />
                  <Clock className="w-3 h-3 text-gray-400 mr-1" />
                  <span className="text-xs text-gray-500">{formatDate(order?.ordertime)}</span>
                </div>
              </div>
            </div>
          </div>
          <div className={`rounded-full border px-3 py-1.5 ${style.bg} ${style.border}`}>
            <span className={`text-xs font-semibold ${style.text}`}>{getCurrentStatus()}</span>
          </div>
        </div>

        {/* Compact Info */}
        <div className="space-y-2 mb-3">
          <div className="flex items-center">
            <User className="w-4 h-4 text-gray-400 mr-2" />
            <span className="text-sm text-gray-700 font-medium">{order?.name}</span>
          </div>
          <div className="flex items-center">
            <MapPin className="w-4 h-4 text-gray-400 mr-2" />
            <span className="text-sm text-gray-700 flex-1">
              {order?.deliveryaddress}
              {order?.deliverycity && `, ${order?.deliverycity}`}
            </span>
          </div>
          {order?.isdailymilkuser !== 2 && (
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <Package className="w-4 h-4 text-gray-400 mr-2" />
                <span className="text-sm text-gray-700">Order Total</span>
              </div>
              <span className="text-lg font-bold text-gray-900">₹{totalAmount}</span>
            </div>
          )}
        </div>

        {/* Expanded Details */}
        {expanded && (
          <div className="mt-4 pt-4 border-t border-gray-100 space-y-4 animate-in fade-in duration-200">
            {/* Full Address */}
            <div className={`p-3 rounded-lg ${style.bg} ${style.border} border`}>
              <h4 className="text-sm font-semibold text-gray-800 mb-2 flex items-center">
                <MapPin className="w-4 h-4 mr-1" />
                Delivery Address
              </h4>
              <p className="text-sm text-gray-700">
                {order.deliveryaddress}<br />
                {order.deliverycity}, {order.deliverystate} - {order.deliverypincode}
              </p>
              {order.latitude && order.longitude && (
                <button
                  onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${order.latitude},${order.longitude}`, '_blank')}
                  className="mt-2 flex items-center text-xs text-blue-600 hover:text-blue-700"
                >
                  <Navigation className="w-3 h-3 mr-1" />
                  Open in Google Maps
                </button>
              )}
            </div>

            {/* Order Timeline */}
            <div>
              <h4 className="text-sm font-semibold text-gray-800 mb-3 flex items-center">
                <Clock className="w-4 h-4 mr-1" />
                Order Timeline
              </h4>
              <div className="space-y-3">
                {order.orderplaced === 1 && (
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 mr-2 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-700 font-medium">Order Placed</p>
                      <p className="text-xs text-gray-500">{formatDate(order.orderpalcedtime)}</p>
                    </div>
                  </div>
                )}

                {order.orderconfirmed === 1 && (
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 mr-2 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-700 font-medium">Order Confirmed</p>
                      <p className="text-xs text-gray-500">{formatDate(order.orderconfirmedtime)}</p>
                      {order.orderpalcedtime && (
                        <p className="text-xs text-blue-600">
                          ⏱ {getTimeDiff(order.orderpalcedtime, order.orderconfirmedtime)}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {order.orderpacked === 1 && (
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 mr-2 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-700 font-medium">Packed</p>
                      <p className="text-xs text-gray-500">{formatDate(order.orderpackedtime)}</p>
                      {order.orderconfirmedtime && (
                        <p className="text-xs text-blue-600">
                          ⏱ {getTimeDiff(order.orderconfirmedtime, order.orderpackedtime)}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {order.orderoutofdelivery === 1 && (
                  <div className="flex items-start">
                    <Truck className="w-4 h-4 text-purple-600 mt-0.5 mr-2 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-700 font-medium">Out for Delivery</p>
                      <p className="text-xs text-gray-500">{formatDate(order.orderoutofdeliverytime)}</p>
                    </div>
                  </div>
                )}

                {order.orderdelivered === 1 && (
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 mr-2 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-700 font-medium">Delivered</p>
                      <p className="text-xs text-gray-500">{formatDate(order.orderdeliveredtime)}</p>
                    </div>
                  </div>
                )}

                {order?.ordercancelled === 1 && (
                  <div className="flex items-start">
                    <XCircle className="w-4 h-4 text-red-600 mt-0.5 mr-2 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-700 font-medium">Cancelled</p>
                      <p className="text-xs text-gray-500">{formatDate(order?.ordercancelledtime)}</p>
                      {order?.ordercancelledreason && (
                        <p className="text-xs text-red-500 mt-1">Reason: {order?.ordercancelledreason}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Price Breakdown (if not daily milk demo) */}
            {order.isdailymilkuser !== 2 && (
              <div className={`p-3 rounded-lg ${style.bg} ${style.border} border`}>
                <h4 className="text-sm font-semibold text-gray-800 mb-2">Price Details</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Item Total</span>
                    <span className="text-gray-900">₹{order.itemtotal}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Delivery Charge</span>
                    <span className="text-gray-900">₹{order.deliverycharge}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Tax</span>
                    <span className="text-gray-900">₹{order.tax}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-gray-200 font-semibold">
                    <span className="text-gray-900">Total Amount</span>
                    <span className="text-gray-900">₹{totalAmount}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Expand/Collapse Button */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-4 w-full bg-gray-900 hover:bg-gray-800 rounded-xl py-3 flex items-center justify-center gap-2 transition-colors"
        >
          <span className="text-white font-medium">
            {expanded ? 'Show Less' : 'View Details'}
          </span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-white" />
          ) : (
            <ChevronDown className="w-4 h-4 text-white" />
          )}
        </button>
      </div>
    );
  };


  const [isallorders, setisallorders] = useState("all");
  const ordertype = "all";
  const fetchOrders = async () => {
    try {
      const USERDATA = await Storage.getData("DATA");
      const USER = USERDATA.transid



      const endpoint = "ProductOrder"


      console.log("Fetching orders from endpoint:", endpoint);
      const res = await API.GET("ProductOrder")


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
            type = 'Unknown'; // fallback (optional)
        }

        // Return a new object with the type added
        return {
          ...order,
          type
        };
      });

      const response = updatedData;

      if (response && Array.isArray(response)) {
        var filteredresponse = []
        if (ordertype === "fast") {
          // setTitle("Fast Delivery Orders");
          filteredresponse = response.filter(order => !order.isdailymilkuser);
        } else if (ordertype === "dailymilk") {
          // setTitle("Daily Milk Orders");
          filteredresponse = response.filter(order => order.isdailymilkuser);
        } else {
          filteredresponse = response;
        }
        console.log("Fetched orders:", filteredresponse);
        setOrders(filteredresponse);
      } else {
        setOrders([]);
      }

      // For demo purposes, using mock data
      //setOrders(MOCK_ORDERS);
    } catch (error) {
      log("Error fetching orders:", error);
      Alert.alert("Error", "Failed to load orders");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);



  const handleOrderUpdate = () => {
    setRefreshCounter(prev => prev + 1);
    fetchOrders();
  };





  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-6"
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
          <View className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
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
