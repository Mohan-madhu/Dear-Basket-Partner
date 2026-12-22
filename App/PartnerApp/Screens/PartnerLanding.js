// PartnerLanding.jsx
import { isKitchenDeliveryVisible } from '../../../App_Utils/Utils/kitchenDeliveryVisibility';
import { mergePartnerDeliveryOrders } from '../../../App_Utils/Utils/mergePartnerDeliveryOrders';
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
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import Animated, { BounceIn, FadeIn, FadeOut, Layout } from 'react-native-reanimated';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';


import Storage from '../../../App_Utils/Services/StorageService';
import { API } from '../../../App_Utils/Services/APIService';
import { cancelDeliveryOrder } from '../../../App_Utils/Services/OrderCancellationService';
import { createLogger } from '../../../App_Utils/Utils/logger';
import { useLoading } from '../../../App_Utils/Contexts/LoadingContext';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { QrCode, Search, X } from 'lucide-react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import PartnerFastDeliveryPayoutAnalytics from './PartnerFastDeliveryPayoutAnalytics';
import PartnerPayoutApplications from './PartnerPayoutApplications';
import { resetToLogin } from '../../../App_Utils/Services/AuthNavigationService';
import { matchesCustomerPhone } from '../../../App_Utils/Utils/orderSearch';
import { getDailyMilkCancellationReason, isDailyMilkOrderCancelled } from '../../../App_Utils/Utils/dailyMilkCancellation';
import { formatCustomerOrderId } from '../../../App_Utils/Utils/orderDisplayId';
import { resolveMilkDeliverySlots } from '../../../App_Utils/Utils/milkDeliverySlots';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const log = createLogger("PartnerLanding");

const COLORS = {
  pageBg: '#f8fafc',
  cardBg: '#ffffff',
  border: '#e5e7eb',
  borderSubtle: '#f1f5f9',
  textStrong: '#111827',
  textMuted: '#6b7280',
  primary: '#2563eb',
  primarySoft: '#eff6ff',
  danger: '#dc2626',
  dangerSoft: '#fef2f2',
  success: '#16a34a',
  successSoft: '#f0fdf4',
};

const SPACE = {
  xxs: 4,
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
};

const RADIUS = {
  md: 10,
  lg: 12,
  xl: 14,
  xxl: 16,
  pill: 999,
};

const TYPE = {
  xs: { fontSize: 11, lineHeight: 14, fontWeight: '500' },
  sm: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  md: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  title: { fontSize: 16, lineHeight: 20, fontWeight: '700' },
};

const SIZES = {
  chipHeight: 28,
  controlHeight: 36,
  summaryHeight: 32,
  compactButtonHeight: 30,
  cardHeaderMin: 116,
};
const FIXED_TOP_NAV_HEIGHT = 82;

// Backward-compatible aliases for existing usage in this screen.
const UI_COLORS = COLORS;
const UI_SPACING = SPACE;
const UI_RADIUS = RADIUS;
const UI_TEXT = {
  xs: TYPE.xs.fontSize,
  sm: TYPE.sm.fontSize,
  md: TYPE.md.fontSize,
};

// Enhanced type styles with better visual hierarchy
const TYPE_STYLES = {
  'Demo Karava paal': {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    bgColor: '#fffbeb',
    textColor: '#b45309',
    borderColor: '#fde68a',
    icon: 'cow'
  },
  'Karava paal Grocery': {
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    bgColor: '#ecfdf5',
    textColor: '#047857',
    borderColor: '#6ee7b7',
    icon: 'cup'
  },
  'Fast Grocery Delivery': {
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    bgColor: '#eff6ff',
    textColor: '#1d4ed8',
    borderColor: '#93c5fd',
    icon: 'cart'
  },
  'Food Delivery': {
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
    bgColor: '#fff1f2',
    textColor: '#be123c',
    borderColor: '#fda4af',
    icon: 'silverware-fork-knife'
  },
  'Milk': {
    bg: 'bg-cyan-50',
    text: 'text-cyan-700',
    border: 'border-cyan-200',
    bgColor: '#ecfeff',
    textColor: '#0e7490',
    borderColor: '#67e8f9',
    icon: 'bottle-tonic'
  }
};

const TYPE_OPTIONS = ['Daily Milk Grocery', 'Fast Grocery Delivery', 'Demo Daily Milk', 'Milk', 'Food Delivery'];
const STATUS_OPTIONS = ['All', 'Order Placed', 'Confirmed', 'Packed', 'Accepted', 'Preparing', 'Ready for Pickup', 'Pickup Confirmed', 'Picked Up', 'Out for Delivery', 'Delivered', 'Cancelled', 'Rejected'];


const ORDER_STATUS_FLOW = [
  'Order Placed',
  'Confirmed',
  'Packed',
  'Out for Delivery',
  'Delivered'
];

const KITCHEN_DELIVERY_STATUS_FLOW = [
  'Ready for Pickup',
  'Pickup Confirmed',
  'Picked Up',
  'Delivered'
];

const FAST_DELIVERY_PARTNER_PAYOUT_PER_ORDER = 50;

const ALL_STATUS_OPTIONS = [
  'All',
  'Order Placed',
  'Confirmed',
  'Packed',
  'Accepted',
  'Preparing',
  'Ready for Pickup',
  'Pickup Confirmed',
  'Picked Up',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Rejected'
];

// Helper functions
const getISTMinutes = () => {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utcMs + 5.5 * 3600000);
  return ist.getHours() * 60 + ist.getMinutes();
};

const inRange = (m, start, end) => m >= start && m < end;

const parseAmount = (value) => {
  const parsed = Number(value || 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeMilkDeliverySlot = (value) => {
  const normalized = String(value || '').trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (normalized.includes('morning')) return 'morning';
  if (normalized.includes('evening')) return 'evening';
  return null;
};

const getMilkDeliverySlots = (order) => {
  if (Array.isArray(order?.milkDeliverySlots)) {
    return new Set(order.milkDeliverySlots.map(normalizeMilkDeliverySlot).filter(Boolean));
  }
  const slots = new Set();
  const addSlot = (value) => {
    const slot = normalizeMilkDeliverySlot(value);
    if (slot) slots.add(slot);
  };

  const inspect = (value, depth = 0) => {
    if (value === null || value === undefined || depth > 3) return;

    if (typeof value === 'string') {
      try {
        inspect(JSON.parse(value), depth + 1);
      } catch {
        addSlot(value);
      }
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((entry) => inspect(entry, depth + 1));
      return;
    }

    if (typeof value !== 'object') return;

    addSlot(
      value.deliverytype ??
      value.milkdeliverytype ??
      value.timeSlot ??
      value.timeslot ??
      value.slot ??
      value.session
    );

    if (value.morning !== null && value.morning !== undefined && value.morning !== false && Number(value.morning) !== 0) {
      slots.add('morning');
    }
    if (value.evening !== null && value.evening !== undefined && value.evening !== false && Number(value.evening) !== 0) {
      slots.add('evening');
    }

    inspect(value.items, depth + 1);
    inspect(value.product, depth + 1);
  };

  inspect(order);
  inspect(order?.orderdata);
  inspect(order?.dailymilk_json);
  return slots;
};

const isMilkDeliveryOrder = (order) =>
  [1, 2, 3].includes(Number(order?.isdailymilkuser || 0)) ||
  ['Karava paal grocery', 'demo Karava paal', 'Karava paal', 'milk'].includes(String(order?.type || '').trim().toLowerCase());

const getPrimaryMilkDeliverySlot = (order) => {
  const slots = getMilkDeliverySlots(order);
  if (slots.has('morning')) return 'morning';
  if (slots.has('evening')) return 'evening';
  return null;
};

const getMilkDeliverySlotMeta = (slot) => {
  if (slot === 'review') {
    return {
      label: 'Verify delivery shift', icon: 'alert-circle-outline',
      wrap: 'bg-amber-50 border-amber-200', text: 'text-amber-700', color: '#D97706',
    };
  }
  if (slot === 'morning') {
    return {
      label: 'Morning',
      icon: 'weather-sunny',
      wrap: 'bg-amber-50 border-amber-200',
      text: 'text-amber-700',
      color: '#D97706',
    };
  }
  if (slot === 'evening') {
    return {
      label: 'Evening',
      icon: 'weather-night',
      wrap: 'bg-indigo-50 border-indigo-200',
      text: 'text-indigo-700',
      color: '#4F46E5',
    };
  }
  return null;
};

const getMilkDeliverySlotLabel = (slot) => {
  if (slot === 'morning') return 'Morning';
  if (slot === 'evening') return 'Evening';
  return null;
};

const getOrderUserId = (order) =>
  String(
    order?.userid ||
    order?.user_id ||
    order?.rcu ||
    order?.customerid ||
    ''
  ).trim();

const isKitchenOrder = (order) =>
  Number(order?.isdailymilkuser || 0) === 4 ||
  String(order?.order_type || order?.ordertype || "").toLowerCase() === "kitchen_order";

const kitchenFlag = (order, name) => Number(order?.[`dk_${name}`] ?? order?.[name] ?? 0) === 1;

const kitchenTime = (order, name, fallbackName) =>
  order?.[`dk_${name}time`] ||
  order?.[`${name}time`] ||
  (fallbackName ? order?.[fallbackName] : null);

const getKitchenDisplayStatus = (order) => {
  const status = String(order?.orderstatus || "").trim();
  const normalizedStatus = status.toLowerCase();

  if (kitchenFlag(order, "orderrejected") || normalizedStatus === "rejected") return "Rejected";
  if (kitchenFlag(order, "ordercancelled") || normalizedStatus === "cancelled") return "Cancelled";
  if (kitchenFlag(order, "orderdelivered") || normalizedStatus === "delivered") return "Delivered";
  if (kitchenFlag(order, "orderpicked") || normalizedStatus === "picked" || normalizedStatus === "picked up") return "Picked Up";
  if (kitchenFlag(order, "orderassigned") || normalizedStatus === "assigned" || normalizedStatus === "pickup confirmed") return "Pickup Confirmed";
  if (kitchenFlag(order, "orderready") || normalizedStatus === "ready" || normalizedStatus === "ready for pickup") return "Ready for Pickup";
  if (kitchenFlag(order, "orderpreparing") || normalizedStatus === "preparing") return "Preparing";
  if (kitchenFlag(order, "orderaccepted") || normalizedStatus === "accepted") return "Accepted";
  if (kitchenFlag(order, "orderplaced") || normalizedStatus === "placed" || normalizedStatus === "order placed") return "Order Placed";

  return status || "Pending";
};

const normalizeKitchenDeliveryOrder = (order) => {
  const status = String(order?.orderstatus || "Ready");
  const normalizedStatus = status.trim().toLowerCase();
  const assigned = normalizedStatus === "assigned";
  const assignedLike = ["assigned", "picked", "delivered"].includes(normalizedStatus);
  const picked = normalizedStatus === "picked" || normalizedStatus === "picked up" || normalizedStatus === "delivered";
  const delivered = normalizedStatus === "delivered";
  const cancelled = normalizedStatus === "cancelled" || normalizedStatus === "rejected";
  const acceptedLike = ["accepted", "preparing", "ready", "ready for pickup", "assigned", "picked", "picked up", "delivered"].includes(normalizedStatus);
  const preparingLike = ["preparing", "ready", "ready for pickup", "assigned", "picked", "picked up", "delivered"].includes(normalizedStatus);
  const readyLike = ["ready", "ready for pickup", "assigned", "picked", "picked up", "delivered"].includes(normalizedStatus);
  const tax = parseAmount(order?.tax);
  const deliveryCharge = parseAmount(order?.deliverycharge);
  const totalAmount = parseAmount(order?.totalamount);
  const itemTotal = parseAmount(
    order?.itemtotal ?? (totalAmount > 0 ? Math.max(0, totalAmount - tax - deliveryCharge) : 0)
  );
  const orderId = order?.orderid || order?.productorderid;

  return {
    ...order,
    productorderid: orderId,
    orderid: orderId,
    isdailymilkuser: 4,
    order_type: "kitchen_order",
    type: "Food Delivery",
    name: order?.username || order?.name || "Customer",
    user_mobile: order?.usermobile || order?.user_mobile || order?.mobile || "",
    itemtotal: itemTotal,
    tax,
    deliverycharge: deliveryCharge,
    totalamount: totalAmount || itemTotal + tax + deliveryCharge,
    ordertime: order?.orderedat || order?.ordertime || order?.rcm || order?.deliverydate,
    orderpalcedtime: order?.orderedat || order?.ordertime || order?.rcm || order?.deliverydate,
    deliveryaddress: order?.deliveryaddress || order?.address || order?.kitchenaddress || "",
    deliverycity: order?.deliverycity || "",
    deliverystate: order?.deliverystate || "",
    deliverypincode: order?.deliverypincode || "",
    latitude: order?.latitude,
    longitude: order?.longitude,
    orderplaced: 1,
    orderconfirmed: acceptedLike ? 1 : null,
    orderpacked: readyLike ? 1 : null,
    orderaccepted: Number(order?.orderaccepted ?? order?.dk_orderaccepted ?? (acceptedLike ? 1 : 0)) || null,
    orderacceptedby: order?.orderacceptedby || order?.dk_orderacceptedby || order?.orderconfirmedby || null,
    orderacceptedtime: order?.orderacceptedtime || order?.dk_orderacceptedtime || order?.orderconfirmedtime || null,
    orderpreparing: Number(order?.orderpreparing ?? order?.dk_orderpreparing ?? (preparingLike ? 1 : 0)) || null,
    orderpreparingby: order?.orderpreparingby || order?.dk_orderpreparingby || null,
    orderpreparingtime: order?.orderpreparingtime || order?.dk_orderpreparingtime || null,
    orderready: Number(order?.orderready ?? order?.dk_orderready ?? (readyLike ? 1 : 0)) || null,
    orderreadyby: order?.orderreadyby || order?.dk_orderreadyby || order?.orderpackedby || null,
    orderreadytime: order?.orderreadytime || order?.dk_orderreadytime || order?.orderpackedtime || null,
    orderassigned: Number(order?.orderassigned ?? order?.dk_orderassigned ?? (assignedLike ? 1 : 0)) || null,
    orderassignedby: order?.orderassignedby || order?.dk_orderassignedby || null,
    orderassignedtime: order?.orderassignedtime || order?.dk_orderassignedtime || null,
    orderpicked: Number(order?.orderpicked ?? order?.dk_orderpicked ?? (picked ? 1 : 0)) || null,
    orderpickedby: order?.orderpickedby || order?.dk_orderpickedby || order?.orderoutofdeliveryby || null,
    orderpickedtime: order?.orderpickedtime || order?.dk_orderpickedtime || order?.orderoutofdeliverytime || null,
    orderoutofdelivery: picked ? 1 : null,
    orderdelivered: delivered ? 1 : null,
    ordercancelled: cancelled ? 1 : null,
    orderdata: order?.orderdata || JSON.stringify([
      {
        productname: order?.kitchenname || "Kitchen Order",
        variantname: [order?.mealtypename, order?.slottime].filter(Boolean).join(" • "),
        price: itemTotal,
        orderquantity: Math.max(Number(order?.itemcount || 1), 1),
      },
    ]),
  };
};

const getOrderPayoutAmount = (order) =>
  parseAmount(
    order?.partnerpaymentamount ??
    order?.partnerpayoutamount ??
    order?.orderpartnerpaymentamount ??
    order?.orderpayoutamount ??
    order?.payoutamount ??
    FAST_DELIVERY_PARTNER_PAYOUT_PER_ORDER
  );

const getAvailableWalletFromDashboardPartner = (partner) => {
  if (!partner || !Array.isArray(partner?.users)) {
    return 0;
  }

  let totalEarned = 0;
  let totalPaid = 0;

  partner.users.forEach((user) => {
    const userOrders = Array.isArray(user?.orders) ? user.orders : [];
    userOrders.forEach((order) => {
      const status = String(order?.orderstatus || '').toLowerCase();
      const delivered = Number(order?.orderdelivered || 0) === 1 || status.includes('delivered');
      if (!delivered) return;

      const payoutAmount = getOrderPayoutAmount(order);
      totalEarned += payoutAmount;

      if (String(order?.partnerpayoutpaid ?? '0') === '1') {
        totalPaid += payoutAmount;
        return;
      }

      const applicationId = String(order?.partnerpayoutapplicationid || '').trim().toLowerCase();
      const applicationStatus = String(order?.partnerpayoutapplicationstatus || '').trim().toLowerCase();
      const hasApplied =
        (applicationId && applicationId !== '0' && !applicationId.includes('not applied')) ||
        (applicationStatus && applicationStatus !== '0' && !applicationStatus.includes('not applied'));

      if (hasApplied) {
        totalPaid += payoutAmount;
      }
    });
  });

  return Math.max(totalEarned - totalPaid, 0);
};

const getAvailableWalletFromKitchenOrders = (orders = []) => {
  return orders.reduce((sum, order) => {
    const status = String(order?.orderstatus || '').toLowerCase();
    const delivered = Number(order?.orderdelivered || 0) === 1 || status.includes('delivered');
    if (!delivered) return sum;

    const payoutAmount = getOrderPayoutAmount(order);
    if (String(order?.partnerpayoutpaid ?? '0') === '1') {
      return sum;
    }

    const applicationId = String(order?.partnerpayoutapplicationid || '').trim().toLowerCase();
    const applicationStatus = String(order?.partnerpayoutapplicationstatus || '').trim().toLowerCase();
    const hasApplied =
      (applicationId && applicationId !== '0' && !applicationId.includes('not applied')) ||
      (applicationStatus && applicationStatus !== '0' && !applicationStatus.includes('not applied'));

    return hasApplied ? sum : sum + payoutAmount;
  }, 0);
};

// Status Badge Component
const StatusBadge = React.memo(({ online, timingChosen }) => {
  if (!online) {
    return (
      <View className="flex-row items-center">
        <View className="w-2 h-2 bg-gray-400 rounded-full mr-2" />
        <Text className="text-xs leading-4 font-medium text-gray-500">Offline</Text>
      </View>
    );
  }

  if (!timingChosen) {
    return (
      <View className="flex-row items-center">
        <View className="w-2 h-2 bg-amber-400 rounded-full mr-2" />
        <Text className="text-xs leading-4 font-medium text-amber-700">Choose Timing</Text>
      </View>
    );
  }

  return (
    <View className="flex-row items-center">
      <View className="w-2 h-2 bg-green-400 rounded-full mr-2" />
      <Text className="text-xs leading-4 font-medium text-green-700">Active & Receiving Orders</Text>
    </View>
  );
});

// Memoized TimingSelector Component
const TimingSelector = React.memo(({
  mode,
  setMode,
  partSlot,
  setPartSlot,
  canUsePartNow,
  morningActive,
  eveningActive
}) => {
  return (
    <View className="mt-4">
      <Text className="text-sm font-medium text-gray-700 mb-3">Select Availability</Text>

      <View className="flex-row items-center rounded-2xl border border-gray-200 bg-white p-1">
        <Pressable
          onPress={() => {
            React.startTransition(() => {
              setMode('full');
              setPartSlot(null);
            });
          }}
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
          onPress={() => {
            if (canUsePartNow) {
              React.startTransition(() => {
                setMode('part');
                setPartSlot(morningActive ? 'morning' : 'evening');
              });
            }
          }}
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
        <View className="mt-3 rounded-2xl border border-gray-200 bg-white p-4">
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
        </View>
      )}

      {mode === 'part' && (
        <View className="mt-3 rounded-2xl border border-gray-200 bg-white p-4">
          <Text className="text-sm font-medium text-gray-800 mb-3">Available Time Slots (IST)</Text>

          <View className="gap-3">
            <Pressable
              disabled={!morningActive}
              onPress={() => React.startTransition(() => setPartSlot('morning'))}
              className={`rounded-xl border-2 p-4 ${partSlot === 'morning' ? 'bg-gray-900 border-gray-900' : 'bg-white border-gray-200'} ${!morningActive ? 'opacity-60' : ''}`}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-1">
                  <Text className={`font-medium ${partSlot === 'morning' ? 'text-white' : 'text-gray-800'}`}>
                    Morning Slot
                  </Text>
                  <Text className={`text-sm mt-1 ${partSlot === 'morning' ? 'text-gray-300' : 'text-gray-500'}`}>
                    7:00 AM - 10:00 AM
                  </Text>
                </View>
                <View className={`px-3 py-1 rounded-full ${partSlot === 'morning' ? 'bg-gray-700' : morningActive ? 'bg-emerald-100' : 'bg-gray-100'}`}>
                  <Text className={`text-xs font-medium ${partSlot === 'morning' ? 'text-white' : morningActive ? 'text-emerald-800' : 'text-gray-500'}`}>
                    {morningActive ? 'Available Now' : 'Closed'}
                  </Text>
                </View>
              </View>
            </Pressable>

            <Pressable
              disabled={!eveningActive}
              onPress={() => React.startTransition(() => setPartSlot('evening'))}
              className={`rounded-xl border-2 p-4 ${partSlot === 'evening' ? 'bg-gray-900 border-gray-900' : 'bg-white border-gray-200'} ${!eveningActive ? 'opacity-60' : ''}`}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-1">
                  <Text className={`font-medium ${partSlot === 'evening' ? 'text-white' : 'text-gray-800'}`}>
                    Evening Slot
                  </Text>
                  <Text className={`text-sm mt-1 ${partSlot === 'evening' ? 'text-gray-300' : 'text-gray-500'}`}>
                    4:00 PM - 9:00 PM
                  </Text>
                </View>
                <View className={`px-3 py-1 rounded-full ${partSlot === 'evening' ? 'bg-gray-700' : eveningActive ? 'bg-emerald-100' : 'bg-gray-100'}`}>
                  <Text className={`text-xs font-medium ${partSlot === 'evening' ? 'text-white' : eveningActive ? 'text-emerald-800' : 'text-gray-500'}`}>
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
        </View>
      )}
    </View>
  );
});

// Memoized Filters Component
const Filters = React.memo(({
  allFilterOptions,
  selectedFilters,
  toggleFilter,
  getOrderColor,
  compact = true
}) => {
  return (
    <View className="mt-2">
      <Text className="text-xs font-semibold text-gray-500 mb-2">
        Filter Orders
      </Text>
      <View className="flex-row flex-wrap">
        {allFilterOptions.map((f) => {
          const active = selectedFilters.has(f);
          const style = getOrderColor(f);
          return (
            <Pressable
              key={f}
              onPress={() => toggleFilter(f)}
              className={`rounded-full border mr-1.5 mb-1.5 flex-row items-center ${compact ? 'px-3 py-1' : 'px-4 py-2'} ${active ? `${style.bg} ${style.border}` : 'bg-white border-gray-300'}`}
            >
              <View className={`w-2 h-2 rounded-full mr-2 ${active ? 'bg-white' : style.text}`} />
              <Text className={`${compact ? 'text-xs' : 'text-sm'} font-medium ${active ? style.text : 'text-gray-700'}`}>
                {f}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

// Status Filter Dropdown Component
const StatusFilterDropdown = React.memo(({
  selectedStatus,
  onStatusChange,
  isOpen,
  onToggle,
  compact = true
}) => {
  return (
    <View>
      <Text className="text-xs font-semibold text-gray-500 mb-1.5">
        Filter by Status
      </Text>
      <View>
        <Pressable
          onPress={onToggle}
          className={`flex-row items-center justify-between bg-white border border-gray-300 rounded-xl px-3 ${compact ? 'py-2' : 'py-3'} min-h-[36px]`}
        >
          <Text className={`${compact ? 'text-xs' : 'text-sm'} text-gray-800 font-semibold`}>
            {selectedStatus}
          </Text>
          <Icon
            name={isOpen ? "chevron-up" : "chevron-down"}
            size={compact ? 18 : 20}
            color="#6b7280"
          />
        </Pressable>

        {isOpen && (
          <View className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-xl shadow-lg z-10 max-h-72">
            <ScrollView className="max-h-96">
              {ALL_STATUS_OPTIONS.map((status) => (
                <Pressable
                  key={status}
                  onPress={() => {
                    onStatusChange(status);
                    onToggle();
                  }}
                  className={`flex-row items-center px-3 py-2 border-b border-gray-100 ${selectedStatus === status ? 'bg-blue-50' : 'bg-white'
                    }`}
                >
                  <View className={`w-2 h-2 rounded-full mr-2 ${selectedStatus === status ? 'bg-blue-500' : 'bg-gray-300'
                    }`} />
                  <Text className={`${selectedStatus === status ? 'text-blue-700' : 'text-gray-700'
                    }`}>
                    {status}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
      </View>
    </View>
  );
});

// Search Modal Component
const SearchModal = React.memo(({ visible, onClose, onSearch }) => {
  const [searchText, setSearchText] = useState('');
  const [searchCategory, setSearchCategory] = useState('all');

  const searchCategories = [
    { value: 'all', label: 'All Fields' },
    { value: 'orderId', label: 'Order ID' },
    { value: 'customerName', label: 'Customer Name' },
    { value: 'phone', label: 'Phone Number' },
    { value: 'address', label: 'Address' }
  ];

  const handleSearch = () => {
    if (searchText.trim()) {
      onSearch(searchText.trim(), searchCategory);
      onClose();
    }
  };

  const clearSearch = () => {
    setSearchText('');
    setSearchCategory('all');
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View className="flex-1 bg-black bg-opacity-10 justify-center items-center p-4">
        <View className="bg-white w-full rounded-2xl p-4 max-w-md">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-base leading-5 font-bold text-gray-900">Search Orders</Text>
            <Pressable onPress={onClose} className="p-2">
              <X size={20} color="#6b7280" />
            </Pressable>
          </View>

          <View className="mb-3">
            <Text className="text-xs font-semibold text-gray-500 mb-1.5">
              Search Category
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
              <View className="flex-row">
                {searchCategories.map((category) => (
                  <Pressable
                    key={category.value}
                    onPress={() => setSearchCategory(category.value)}
                    className={`mr-2 px-3 py-1.5 rounded-full ${searchCategory === category.value
                      ? 'bg-blue-500'
                      : 'bg-gray-200'
                      }`}
                  >
                    <Text className={`text-xs font-medium ${searchCategory === category.value
                      ? 'text-white'
                      : 'text-gray-700'
                      }`}>
                      {category.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>

          <TextInput
            placeholder={`Search by ${searchCategories.find(c => c.value === searchCategory)?.label.toLowerCase()}...`}
            value={searchText}
            onChangeText={setSearchText}
            className="border border-gray-300 rounded-xl px-3 py-2 text-gray-800 mb-3 min-h-[36px]"
            autoFocus
            onSubmitEditing={handleSearch}
          />

          <View className="flex-row space-x-3">
            <Pressable
              onPress={clearSearch}
              className="flex-1 bg-gray-300 py-2 rounded-xl mx-1"
            >
              <Text className="text-xs leading-4 font-medium text-gray-800 text-center">Clear</Text>
            </Pressable>
            <Pressable
              onPress={handleSearch}
              disabled={!searchText.trim()}
              className={`flex-1 py-2 rounded-xl mx-1 ${searchText.trim() ? 'bg-blue-500' : 'bg-blue-300'
                }`}
            >
              <Text className="text-xs leading-4 font-medium text-white text-center">Search</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
});

export default function PartnerLanding() {
  // State declarations
  const [online, setOnline] = useState(false);
  const [mode, setMode] = useState(null);
  const [partSlot, setPartSlot] = useState(null);
  const [nowTick, setNowTick] = useState(0);
  const [orders, setOrders] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [ROLE, setROLE] = useState('');
  const [USER, setUSER] = useState('');
  const [isModeChanging, setIsModeChanging] = useState(false);
  const { setLoading: setGlobalLoading } = useLoading();

  // New state for filters and search
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedMilkSlot, setSelectedMilkSlot] = useState('all');
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState('all');
  const [data, setData] = useState(null);
  const [walletBalanceOverride, setWalletBalanceOverride] = useState(null);
  const [ordersError, setOrdersError] = useState('');
  const [activeTab, setActiveTab] = useState('orders');

  // Collapse state
  const [statusExpanded, setStatusExpanded] = useState(true);
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  const navigation = useNavigation();

  const handleScanPress = () => {
    navigation.navigate('QRScanner');
  };



  const getData = async () => {
    const data = await Storage.getData("DATA");
    setData(data);
  }
  const route = useRoute();
  const partnerTitle = route?.params?.partnername || USER || 'Partner Orders';
  const partnerId = String(data?.transid || USER || '').trim();
  const resetFilters = () => {
    setSelectedStatus('All');
    setSelectedMilkSlot('all');
    setSearchQuery('');
    setSelectedTypes(new Set());
  };

  const storedWalletBalance = useMemo(() => {
    const rawValue =
      data?.walletbalance ??
      data?.walletBalance ??
      data?.partnerwalletbalance ??
      data?.partnerwalletamount ??
      data?.partnerbalance ??
      data?.balance ??
      0;
    const parsed = Number(rawValue || 0);
    return Number.isFinite(parsed) ? parsed : 0;
  }, [data]);
  const walletBalance = walletBalanceOverride ?? storedWalletBalance;
  const walletBalanceLabel = `₹${walletBalance.toFixed(2)}`;

  useEffect(() => { getData() }, []);
  useFocusEffect(
    useCallback(() => {
      getData();
    }, [])
  );

  const handleWalletBalanceChange = useCallback((nextBalance) => {
    const parsed = Number(nextBalance);
    if (Number.isFinite(parsed)) {
      setWalletBalanceOverride(parsed);
    }
  }, []);

  const refreshWalletBalance = useCallback(async () => {
    try {
      const storedData = await Storage.getData("DATA");
      const pid = String(storedData?.transid || data?.transid || USER || '').trim();
      if (!pid) return;

      const endpoint = `ProductOrder/PayoutOrdersDashboard?orderType=FASTDELIVERY&filterType=ALL&mappedPartnerId=${pid}`;
      const kitchenEndpoint = `DearKitchen/Orders?payout=1&filterType=ALL&mappedpartnerid=${encodeURIComponent(pid)}`;
      const [response, kitchenResponse] = await Promise.all([
        API.GET(endpoint),
        API.GET(kitchenEndpoint),
      ]);
      const partners = Array.isArray(response?.partners) ? response.partners : [];
      const matchedPartner =
        partners.find((partner) => String(partner?.mappedpartnerid || '') === pid) || null;
      const nextWalletBalance =
        getAvailableWalletFromDashboardPartner(matchedPartner) +
        getAvailableWalletFromKitchenOrders(kitchenResponse?.Response || []);

      setWalletBalanceOverride(nextWalletBalance);

      if (storedData) {
        const nextData = {
          ...storedData,
          walletbalance: nextWalletBalance,
          walletBalance: nextWalletBalance,
        };
        await Storage.storeData("DATA", nextData);
        setData(nextData);
      }
    } catch (error) {
      log("Error refreshing wallet balance:", error);
    }
  }, [USER, data?.transid]);

  const getOrderColor = (type) => {
    return TYPE_STYLES[type] || TYPE_STYLES['Demo Daily Milk'];
  };


  const toggleType = (type) => {
    setSelectedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  const intervalRef = useRef(null);
  const pollRef = useRef(null);

  // Get user role
  useEffect(() => {
    const getUserRole = async () => {
      try {
        const role = await Storage.getData("ROLE");
        const user = await Storage.getData("USER");
        // Preserve the role issued by the backend. Never elevate a partner
        // locally; ROLE gates admin-only order and delivery actions below.
        setROLE(String(role || "").trim().toUpperCase());
        console.log("User role:", role);
        setUSER(user || 'PARTNER USER NOT FOUND');;
      } catch (error) {
        log("Error getting user role:", error);
      }
    };
    getUserRole();
  }, []);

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

  const [selectedTypes, setSelectedTypes] = useState(new Set());

  const onToggleOnline = useCallback((value) => {
    setIsModeChanging(true);
    React.startTransition(() => {
      setOnline(value);
      if (!value) {
        setMode(null);
        setPartSlot(null);
      }
      setTimeout(() => setIsModeChanging(false), 300);
    });
  }, []);

  const fetchOrders = useCallback(async (opts = { showSpinner: false }) => {
    try {
      if (opts.showSpinner) setGlobalLoading(true, "Loading orders...");
      setOrdersError('');
      const USERDATA = await Storage.getData("DATA");
      const USER = String(USERDATA?.transid || '').trim();

      console.log("USERDATA", USER);

      // QA PARTNER-010: one failing source no longer empties the whole list. When the
      // grocery/milk call fails, the kitchen pickups are still shown, and the
      // error is still reported in the red banner. Use the partner-scoped
      // endpoint so the app never downloads all customers' orders.
      log("Fetching server-scoped partner orders and DearKitchen orders");
      const partialErrors = [];
      const [res, kitchenOrdersRes, milkBookingsRes] = await Promise.all([
        API.GET("ProductOrder/partner/current").catch((error) => {
          log("Unable to load grocery and milk orders:", error);
          partialErrors.push(`Grocery & milk orders: ${error?.message || "failed to load"}`);
          return { Response: [] };
        }),
        API.GET(`DearKitchen/Orders?mappedpartnerid=${encodeURIComponent(USER || "")}`).catch((error) => {
          log("Unable to load kitchen orders:", error);
          partialErrors.push(`Kitchen orders: ${error?.message || "failed to load"}`);
          return { Response: [] };
        }),
        API.GET('DailyMilkBooking/with-delivery-type').catch((error) => {
          log('Unable to verify milk delivery shifts:', error);
          partialErrors.push('Milk delivery shifts could not be verified. Refresh before delivering milk.');
          return { Response: [] };
        }),
      ]);

      var responsebeforefilter = Array.isArray(res?.Response) ? res.Response : [];
      const kitchenOrders = Array.isArray(kitchenOrdersRes?.Response)
        ? kitchenOrdersRes.Response
          .filter((order) => isKitchenDeliveryVisible(order, USER))
          .map(normalizeKitchenDeliveryOrder)
        : [];
      var apiresponse = []

      {
        const productOrders = responsebeforefilter.filter((order) => {
          const normalizedStatus = String(order?.orderstatus || '').trim().toLowerCase();
          const cancelled =
            Number(order?.ordercancelled || 0) === 1 ||
            normalizedStatus === 'cancelled' ||
            isDailyMilkOrderCancelled(order);
          const delivered = Number(order?.orderdelivered || 0) === 1 || normalizedStatus === 'delivered';

          return (
            !cancelled &&
            !delivered &&
            // Open fast-delivery orders are intentionally visible to an online
            // partner; assigned/mapped orders are restricted to that partner.
            (String(order?.mappedpartnerid || '').trim().toLowerCase() === USER.toLowerCase() ||
              String(order?.orderoutofdeliveryby || order?.outofdeliveryby || '').trim().toLowerCase() === USER.toLowerCase() ||
              (Number(order?.isdailymilkuser) === 0 &&
                !String(order?.mappedpartnerid || '').trim() &&
                !String(order?.orderoutofdeliveryby || order?.outofdeliveryby || '').trim()))
          );
        });
        apiresponse = mergePartnerDeliveryOrders(productOrders, kitchenOrders);
      }


      const milkBookings = Array.isArray(milkBookingsRes?.Response) ? milkBookingsRes.Response : [];

      const updatedData = apiresponse.map(order => {
        let type = '';

        switch (Number(order?.isdailymilkuser)) {
          case 1:
            type = 'Daily Milk Grocery';
            break;
          case 0:
            type = 'Fast Grocery Delivery';
            break;
          case 2:
            type = 'Demo Daily Milk';
            break;
          case 3:
            type = 'Milk'; // Pure Daily Milk
            break;
          case 4:
            type = 'Food Delivery';
            break;
          default:
            type = 'Unknown';
        }

        return resolveMilkDeliverySlots({
          ...order,
          type,
          mappedpartnerid: order?.mappedpartnerid,
        }, milkBookings);
      });

      if (updatedData.some(order => order.milkShiftNeedsReview)) {
        partialErrors.push('Some milk delivery shifts need verification. Refresh or contact the admin before delivering those orders.');
      }



      // ---------- SORTING LOGIC ----------
      // 1) Type priority: Milk first, then others
      const getTypePriority = (o) => (o.type === 'Milk' ? 0 : 1);

      // 2) Status priority inside each type:
      // Out for Delivery -> Packed -> others -> Delivered
      const getStatusPriority = (o) => {
        switch (o.orderstatus) { // make sure this matches your field name
          case 'Out for Delivery':
            return 0;
          case 'Packed':
            return 1;
          case 'Delivered':
            return 3; // last
          default:
            return 2; // any other status
        }
      };

      const sortedData = [...updatedData].sort((a, b) => {
        // First: Milk vs others
        const typeDiff = getTypePriority(a) - getTypePriority(b);
        if (typeDiff !== 0) return typeDiff;

        // Then: orderstatus priority
        return getStatusPriority(a) - getStatusPriority(b);
      });
      // ---------- END SORTING LOGIC ----------

      setOrders(sortedData || []);
      if (partialErrors.length > 0) {
        setOrdersError(partialErrors.join("\n"));
      }
    } catch (error) {
      log("Error fetching orders:", error);
      setOrdersError(error?.message || 'Unable to load latest orders');
      Alert.alert("Error", "Failed to load orders");
    } finally {
      if (opts.showSpinner) setGlobalLoading(false);
      setRefreshing(false);
    }
  }, [setGlobalLoading]);

  const handleOrderUpdate = useCallback(async () => {
    await Promise.all([
      fetchOrders({ showSpinner: false }),
      refreshWalletBalance(),
    ]);
  }, [fetchOrders, refreshWalletBalance]);

  const onManualRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      fetchOrders({ showSpinner: true }),
      refreshWalletBalance(),
    ]);
  }, [fetchOrders, refreshWalletBalance]);

  const onLogoutPress = useCallback(() => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          onPress: async () => {
            await Storage.clearPartnerSession();
            resetToLogin(navigation);
          },
          style: "destructive"
        }
      ]
    );
  }, [navigation]);

  const partSlotIsValidNow =
    (partSlot === 'morning' && morningActive) || (partSlot === 'evening' && eveningActive);

  const timingChosen =
    mode === 'full' || (mode === 'part' && partSlot && partSlotIsValidNow);

  useEffect(() => {
    const shouldPoll = online && timingChosen;
    if (shouldPoll) {
      fetchOrders({ showSpinner: false });
      pollRef.current = setInterval(() => fetchOrders({ showSpinner: false }), 300_000);
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [online, timingChosen, fetchOrders]);

  // Helper function to get current status of an order
  const getCurrentStatus = (order) => {
    if (isKitchenOrder(order)) {
      return getKitchenDisplayStatus(order);
    }
    if (Number(order?.ordercancelled) === 1) return 'Cancelled';
    if (Number(order?.orderdelivered) === 1) return 'Delivered';
    if (Number(order?.orderoutofdelivery) === 1) return 'Out for Delivery';
    if (Number(order?.orderpacked) === 1) return 'Packed';
    if (Number(order?.orderconfirmed) === 1) return 'Confirmed';
    if (Number(order?.orderplaced) === 1) return 'Order Placed';
    return 'Pending';
  };

  // Enhanced filtering logic with status and search
  const filteredOrders = useMemo(() => {
    let filtered = orders;

    // Apply type filters
    if (selectedTypes.size > 0) {
      filtered = filtered.filter((o) => selectedTypes.has(o.type));
    }

    // Apply status filter
    if (selectedStatus !== 'All') {
      filtered = filtered.filter((order) => getCurrentStatus(order) === selectedStatus);
    }

    // Morning/evening route filter applies to pure milk and Daily Milk Grocery orders.
    if (selectedMilkSlot !== 'all') {
      filtered = filtered.filter((order) =>
        isMilkDeliveryOrder(order) && getMilkDeliverySlots(order).has(selectedMilkSlot)
      );
    }

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((order) => {
        switch (searchCategory) {
          case 'orderId':
            return order.productorderid?.toLowerCase().includes(query);
          case 'customerName':
            return order.name?.toLowerCase().includes(query);
          case 'phone':
            return matchesCustomerPhone(order, query);
          case 'address':
            return order.deliveryaddress?.toLowerCase().includes(query);
          case 'all':
          default:
            return (
              order.productorderid?.toLowerCase().includes(query) ||
              order.name?.toLowerCase().includes(query) ||
              matchesCustomerPhone(order, query) ||
              order.deliveryaddress?.toLowerCase().includes(query)
            );
        }
      });
    }

    return filtered;
  }, [orders, selectedTypes, selectedStatus, selectedMilkSlot, searchQuery, searchCategory]);

  const handleStatusChange = (status) => {
    setSelectedStatus(status);
  };

  const handleSearch = (query, category) => {
    setSearchQuery(query);
    setSearchCategory(category);
  };

  const clearSearch = () => {
    setSearchQuery('');
    setSearchCategory('all');
  };

  // Assigned orders remain visible while offline; availability only controls
  // receiving new work, not viewing the partner's existing assignments.
  const showOrders = true;

  useEffect(() => {
    fetchOrders({ showSpinner: true });
    refreshWalletBalance();
  }, [fetchOrders, refreshWalletBalance]);

  const MilkDeliveryModal = React.memo(({
    visible,
    onClose,
    onConfirm,
    order,
    busy = false
  }) => {
    const [containerStatus, setContainerStatus] = useState(0); // 0: Returned, 1: Damaged, 2: Not Returned
    const [selectedOption, setSelectedOption] = useState(null);

    const handleConfirm = () => {
      if (selectedOption === null) {
        Alert.alert(
          "Container Status Required",
          "Please select the container status before confirming delivery.",
          [
            { text: "OK", style: "cancel" }
          ]
        );
        return;
      }

      onConfirm(containerStatus);
    };

    const containerOptions = [
      { id: 1, label: "Can Returned", description: "Container was returned in good condition", color: "#10b981" },
      { id: 2, label: "Can Damaged", description: "Container was returned but damaged", color: "#f59e0b" },
      { id: 0, label: "Can Not Returned", description: "Container was not returned by customer", color: "#ef4444" }
    ];

    const handleOptionSelect = (optionId) => {
      setContainerStatus(optionId);
      setSelectedOption(optionId);
    };

    return (
      <Modal visible={visible} transparent animationType="slide">
        <View className="flex-1 justify-center items-center bg-black/50 p-4">
          <View className="bg-white w-full rounded-xl p-6 max-w-[400px]">
            <Text className="text-xl font-bold text-gray-800 mb-4">
              Deliver Milk Confirmation
            </Text>

            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-700 mb-2">
                Customer: {order?.name}
              </Text>
              <Text className="text-sm text-gray-600">
                Order ID: {formatCustomerOrderId(order, { prefixOtherIds: true })}
              </Text>
            </View>

            {/* Container Status Options */}
            <View className="mb-6">
              <Text className="text-sm font-medium text-gray-700 mb-3">
                Container Status *
              </Text>

              {containerOptions.map((option) => (
                <TouchableOpacity
                  key={option.id}
                  onPress={() => handleOptionSelect(option.id)}
                  className={`flex-row items-center p-4 mb-2 rounded-lg border-2 ${selectedOption === option.id
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-gray-200 bg-gray-50'
                    }`}
                >
                  <View
                    className={`w-5 h-5 rounded-full border-2 mr-3 flex items-center justify-center ${selectedOption === option.id
                      ? option.id === 1
                        ? 'border-emerald-500 bg-emerald-500'
                        : option.id === 2
                          ? 'border-amber-500 bg-amber-500'
                          : 'border-red-500 bg-red-500'
                      : 'border-gray-400 bg-transparent'
                      }`}
                  >
                    {selectedOption === option.id && (
                      <View className="w-2 h-2 rounded-full bg-white" />
                    )}
                  </View>

                  <View className="flex-1">
                    <Text className="text-sm font-medium text-gray-800">
                      {option.label}
                    </Text>
                    <Text className="text-xs text-gray-500 mt-1">
                      {option.description}
                    </Text>
                  </View>

                  {selectedOption === option.id && (
                    <View
                      className={`w-2 h-4 rounded-full ${option.id === 1 ? 'bg-emerald-500' : option.id === 2 ? 'bg-amber-500' : 'bg-red-500'
                        }`}
                    />
                  )}
                </TouchableOpacity>
              ))}
            </View>

            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={onClose}
                disabled={busy}
                className="flex-1 bg-gray-300 p-3 rounded-lg"
              >
                <Text className="text-gray-800 font-medium text-center">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirm}
                disabled={busy}
                className={`flex-1 bg-purple-600 p-3 rounded-lg ${busy ? 'opacity-50' : ''}`}
              >
                <Text className="text-white font-medium text-center">
                  Confirm Delivery
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  });

  // Enhanced OrderCard Component
  const OrderCard = React.memo(({ order, onOrderUpdate }) => {
    const [expanded, setExpanded] = useState(false);
    const [showCancelModal, setShowCancelModal] = useState(false);
    const [showMilkDeliveryModal, setShowMilkDeliveryModal] = useState(false);
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
    const statusUpdateLock = useRef(false);
    const [cancelReason, setCancelReason] = useState('');

    const style = getOrderColor(order?.type);

    const formatDate = (dateString) => {
      if (!dateString) return 'N/A';
      const date = new Date(dateString);
      return date.toLocaleString('en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC'
      });
    };

    const getTimeDifference = (startDate, endDate) => {
      if (!startDate || !endDate) return null;

      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffMs = end - start;

      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

      let result = [];
      if (days > 0) result.push(`${days}d`);
      if (hours > 0) result.push(`${hours}h`);
      if (minutes > 0) result.push(`${minutes}m`);

      return result.join(' ') || '0m';
    };

    const getCurrentStatus = () => {
      if (isKitchenOrder(order)) {
        return getKitchenDisplayStatus(order);
      }
      if (isDailyMilkOrderCancelled(order)) return 'Cancelled';
      if (Number(order?.ordercancelled || 0) === 1) return 'Cancelled';
      if (Number(order?.orderdelivered || 0) === 1) return 'Delivered';
      if (Number(order?.orderoutofdelivery || 0) === 1) return 'Out for Delivery';
      if (Number(order?.orderpacked || 0) === 1) return 'Packed';
      if (Number(order?.orderconfirmed || 0) === 1) return 'Confirmed';
      if (Number(order?.orderplaced || 0) === 1) return 'Order Placed';
      return 'Pending';
    };

    const isStatusCompleted = (status) => {
      if (isKitchenOrder(order)) {
        const currentStatus = getKitchenDisplayStatus(order);
        if (status === 'Cancelled') return currentStatus === 'Cancelled';
        if (status === 'Rejected') return currentStatus === 'Rejected';
        if (currentStatus === 'Cancelled' || currentStatus === 'Rejected') {
          return status === 'Order Placed';
        }

        const fullKitchenFlow = [
          'Order Placed',
          'Accepted',
          'Preparing',
          'Ready for Pickup',
          'Pickup Confirmed',
          'Picked Up',
          'Delivered',
        ];
        const currentIndex = fullKitchenFlow.indexOf(currentStatus);
        const statusIndex = fullKitchenFlow.indexOf(status);
        return statusIndex >= 0 && currentIndex >= statusIndex;
      }

      switch (status) {
        case 'Order Placed':
          return Number(order?.orderplaced || 0) === 1;
        case 'Confirmed':
          return Number(order?.orderconfirmed || 0) === 1;
        case 'Packed':
          return Number(order?.orderpacked || 0) === 1;
        case 'Out for Delivery':
          return Number(order?.orderoutofdelivery || 0) === 1;
        case 'Delivered':
          return Number(order?.orderdelivered || 0) === 1;
        case 'Cancelled':
          return Number(order?.ordercancelled || 0) === 1 || isDailyMilkOrderCancelled(order);
        default:
          return false;
      }
    };

    const getNextStatus = () => {
      const currentStatus = getCurrentStatus();

      if (currentStatus === 'Cancelled' || currentStatus === 'Delivered') {
        return null;
      }

      if (isKitchenOrder(order)) {
        const currentKitchenIndex = KITCHEN_DELIVERY_STATUS_FLOW.indexOf(currentStatus);
        if (currentKitchenIndex === -1 || currentKitchenIndex >= KITCHEN_DELIVERY_STATUS_FLOW.length - 1) {
          return null;
        }
        return KITCHEN_DELIVERY_STATUS_FLOW[currentKitchenIndex + 1];
      }

      const currentIndex = ORDER_STATUS_FLOW.indexOf(currentStatus);

      if (currentIndex === -1 || currentIndex >= ORDER_STATUS_FLOW.length - 1) {
        return null;
      }

      return ORDER_STATUS_FLOW[currentIndex + 1];
    };

    const getStatusButtonConfig = (status) => {
      switch (status) {
        case 'Pickup Confirmed':
          return { icon: 'clipboard-check-outline', bgClass: 'bg-blue-500', text: 'Confirm Pickup' };
        case 'Picked Up':
          return { icon: 'truck-check-outline', bgClass: 'bg-purple-500', text: 'Mark Picked Up' };
        case 'Confirmed':
          return { icon: 'check-circle-outline', bgClass: 'bg-blue-500', text: 'Confirm Order' };
        case 'Packed':
          return { icon: 'package-variant', bgClass: 'bg-amber-500', text: 'Mark as Packed' };
        case 'Out for Delivery':
          return { icon: 'truck-delivery', bgClass: 'bg-purple-500', text: 'Out for Delivery' };
        case 'Delivered':
          return { icon: 'check-circle', bgClass: 'bg-emerald-500', text: 'Mark as Delivered' };
        default:
          return { icon: 'update', bgClass: 'bg-gray-500', text: 'Update Status' };
      }
    };

    const updateOrderStatus = async (newStatus) => {
      if (!newStatus) return;
      if (statusUpdateLock.current) return;

      try {
        const USERDATA = await Storage.getData("DATA");
        const USER = String(USERDATA?.transid || '').trim();
        if (!USER) {
          Alert.alert('Session expired', 'Please sign in again before updating an order.');
          return;
        }

        statusUpdateLock.current = true;
        setIsUpdatingStatus(true);
        setGlobalLoading(true, `Updating order to ${newStatus}...`);

        if (isKitchenOrder(order)) {
          const kitchenStatus =
            newStatus === 'Pickup Confirmed'
              ? 'Assigned'
              : newStatus === 'Picked Up'
              ? 'Picked'
              : newStatus === 'Delivered'
                ? 'Delivered'
                : newStatus === 'Out for Delivery'
                  ? 'Picked'
                : newStatus === 'Packed'
                  ? 'Ready'
                  : newStatus === 'Confirmed'
                    ? 'Accepted'
                    : newStatus;

          const response = await API.PUT('DearKitchen/Orders', {
            orderid: order.orderid || order.productorderid,
            mappedpartnerid: USER,
            orderstatus: kitchenStatus,
            statusactorrole: "DELIVERYPARTNER",
            statusactorid: USER,
            statusactorname: USERDATA?.name || USERDATA?.username || USER,
            luu: USER,
          });

          const changedOrderId = String(order.orderid || order.productorderid || "");
          setOrders((prevOrders) => prevOrders.map((existingOrder) => {
            const existingOrderId = String(existingOrder.orderid || existingOrder.productorderid || "");
            if (existingOrderId !== changedOrderId) return existingOrder;

            return normalizeKitchenDeliveryOrder({
              ...existingOrder,
              orderstatus: kitchenStatus,
              mappedpartnerid: USER,
            });
          }));

          if (onOrderUpdate) {
            await onOrderUpdate();
          }

          Alert.alert("Success", response.message || `Kitchen order updated to ${kitchenStatus}`);

          return;
        }

        let endpoint = '';
        let payload = {
          productorderid: order.productorderid,
          luu: USER
        };

        switch (newStatus) {
          case 'Confirmed':
            endpoint = 'confirm';
            payload.orderconfirmedby = USER;
            break;
          case 'Packed':
            endpoint = 'pack';
            payload.orderpackedby = USER;
            break;
          case 'Out for Delivery':
            endpoint = 'outfordelivery';
            payload.orderoutofdeliveryby = USER;
            break;
          case 'Delivered':
            endpoint = 'deliver';
            payload.orderdeliveredby = USER;
            break;
          default:
            endpoint = 'status';
            payload.orderstatus = newStatus;
        }
        console.log("Updating order status with payload:", `ProductOrder/${endpoint}`, payload);
        const response = await API.PUT(`ProductOrder/${endpoint}`, payload);

        Alert.alert("Success", response.message || `Order status updated to ${newStatus}`);

        if (onOrderUpdate) {
          await onOrderUpdate();
        }
      } catch (error) {
        log("Error updating order status:", error);
        const message = String(error?.message || "");
        const friendlyMessage = message.includes("already picked") || message.includes("already accepted")
          ? "This kitchen order was already accepted by another delivery partner."
          : message.includes("not assigned")
            ? "This kitchen order is not assigned to you."
            : message || "Failed to update order status";
        Alert.alert("Error", friendlyMessage);
        if (onOrderUpdate) {
          await onOrderUpdate();
        }
      } finally {
        setGlobalLoading(false);
        statusUpdateLock.current = false;
        setIsUpdatingStatus(false);
      }
    };

    // Special function for Milk Delivery
    const handleMilkDelivery = async (containerReturned, notes) => {
      if (statusUpdateLock.current) return;
      try {
        const USERDATA = await Storage.getData("DATA");
        const USER = String(USERDATA?.transid || '').trim();
        if (!USER) {
          Alert.alert('Session expired', 'Please sign in again before updating an order.');
          return;
        }
        statusUpdateLock.current = true;
        setIsUpdatingStatus(true);
        setGlobalLoading(true, "Marking milk as delivered...");
        const payload = {
          transid: order.productorderid,
          received: 1,
          cans_returned: containerReturned,
          luu: USER
        };

        const response = await API.PUT('DailyMilkStatus', payload);

        Alert.alert("Success", response.message || "Milk delivered successfully!");
        setShowMilkDeliveryModal(false);

        if (onOrderUpdate) {
          onOrderUpdate();
        }
      } catch (error) {
        log("Error delivering milk:", error);
        if (error?.mutationUncertain || error?.status === 409) {
          setShowMilkDeliveryModal(false);
          Alert.alert("Check delivery status", "Refresh orders and confirm the delivery before trying again.");
          await onOrderUpdate?.();
        } else {
          Alert.alert("Error", "Failed to mark milk as delivered");
        }
      } finally {
        setGlobalLoading(false);
        statusUpdateLock.current = false;
        setIsUpdatingStatus(false);
      }
    };

    const cancelOrder = async () => {
      if (!cancelReason.trim()) {
        Alert.alert("Error", "Please provide a cancellation reason");
        return;
      }

      const USERDATA = await Storage.getData("DATA");
      const USER1 = USERDATA?.transid;

      try {
        setGlobalLoading(true, "Cancelling order...");

        const response = await cancelDeliveryOrder({
          order,
          actorId: USER1,
          reason: cancelReason,
        });

        Alert.alert("Success", response.message || "Order cancelled successfully");
        setShowCancelModal(false);
        setCancelReason('');

        if (onOrderUpdate) {
          onOrderUpdate();
        }
      } catch (error) {
        log("Error cancelling order:", error);
        Alert.alert("Error", "Failed to cancel order");
      } finally {
        setGlobalLoading(false);
      }
    };

    const getImageUri = (imagePath) => {
      if (imagePath === null || imagePath === undefined) return null;
      if (imagePath === "") return null;

      if (typeof imagePath !== "string") {
        console.warn("getImageUri expected a string but got:", typeof imagePath, imagePath);
        return null;
      }

      if (imagePath.startsWith("file://")) return imagePath;
      if (imagePath.startsWith("http")) return imagePath;




      return (
        "https://git-pipeline.metatronhost.in/node/" +
        imagePath.replace(/^\/+/, "").replace("~/", "")
      );
    };

    const parseOrderData = () => {
      try {
        if (typeof order?.orderdata === 'string') {
          const parsed = JSON.parse(order.orderdata);
          return Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
        }
        return Array.isArray(order?.orderdata) ? order.orderdata : order?.orderdata ? [order.orderdata] : [];
      } catch (error) {
        const trimmedOrderData = typeof order?.orderdata === 'string' ? order.orderdata.trim() : '';
        return trimmedOrderData ? [trimmedOrderData] : [];
      }
    };

    const parseDailyMilkData = () => {
      try {
        let parsed;
        if (typeof order?.dailymilk_json === 'string') {
          parsed = JSON.parse(order.dailymilk_json);
        } else {
          parsed = order?.dailymilk_json;
        }

        const rows = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
        return rows.map((item) => {
          if (!item || typeof item !== 'object') return item;

          // DailyMilkStatus.quantity is the booked quantity.  A non-null
          // adjustedquantity is the reduced quantity selected before delivery
          // (the backend uses COALESCE(adjustedquantity, quantity) for payable
          // and received totals).  Use that effective quantity in the partner
          // card, while preserving the original amount's per-litre rate.
          const hasAdjustedQuantity =
            item.adjustedquantity !== null &&
            item.adjustedquantity !== undefined &&
            item.adjustedquantity !== '';
          if (!hasAdjustedQuantity) return item;

          const bookedQuantity = Number(item.quantity ?? item.regular_quantity ?? item.orderquantity ?? 0);
          const effectiveQuantity = Number(item.adjustedquantity);
          if (!Number.isFinite(effectiveQuantity) || effectiveQuantity <= 0) return item;

          const baseAmount = Number(item.amount ?? item.lineamount ?? 0);
          const unitPrice = bookedQuantity > 0 && Number.isFinite(baseAmount)
            ? baseAmount / bookedQuantity
            : Number(item.price ?? 0);
          const extra = Number(item.extra_quantity ?? item.extra ?? 0) || 0;

          return {
            ...item,
            quantity: effectiveQuantity,
            regular_quantity: effectiveQuantity,
            amount: Number.isFinite(unitPrice) ? unitPrice * effectiveQuantity : item.amount,
            total_quantity: effectiveQuantity + extra,
          };
        });
      } catch (error) {
        return [];
      }
    };

    const calculateItemTotal = (item) => {
      if (item.price !== undefined && item.orderquantity !== undefined) {
        return item.price * item.orderquantity;
      }
      if (item.amount !== undefined && item.quantity !== undefined) {
        return item.amount * item.quantity;
      }
      return 0;
    };

    const orderItems = parseOrderData();
    const dailyMilkItems = parseDailyMilkData();

    const getMilkQuantityLabel = (item) => {
      if (!item || typeof item !== 'object') return '';

      const value =
        item.quantity ??
        item.regular_quantity ??
        item.orderquantity ??
        item.qty ??
        item.litre ??
        item.liters;

      const numericValue = Number(value);
      return Number.isFinite(numericValue) && numericValue > 0 ? `${numericValue}L` : '';
    };

    const normalizeMilkSlot = (slot) => {
      const normalized = `${slot || ''}`.trim().toLowerCase().replace(/[\s_-]+/g, '');
      if (normalized === 'morning' || normalized === 'morningdelivery') return 'Morning';
      if (normalized === 'evening' || normalized === 'eveningdelivery') return 'Evening';
      return '';
    };

    const getMilkDeliveryEntries = () => {
      if (Number(order.isdailymilkuser) === 3) {
        if (order.milkShiftNeedsReview) return [{ label: 'Verify delivery shift' }];
        return [...getMilkDeliverySlots(order)].map(value => ({ label: normalizeMilkSlot(value) }));
      }
      const sourceItems = orderItems.length ? orderItems : dailyMilkItems;
      const entries = [];

      sourceItems.forEach((item) => {
        if (item === null || item === undefined) return;

        if (typeof item === 'string') {
          item.split(',').forEach((part) => {
            const slotLabel = normalizeMilkSlot(part);
            if (slotLabel) entries.push({ label: slotLabel });
          });
          return;
        }

        if (typeof item !== 'object') return;

        ['morning', 'evening'].forEach((slotKey) => {
          const slotValue = item[slotKey];
          if (slotValue === null || slotValue === undefined || slotValue === false || slotValue === '' || Number(slotValue) === 0) {
            return;
          }

          const quantityLabel =
            typeof slotValue === 'object'
              ? getMilkQuantityLabel(slotValue)
              : Number.isFinite(Number(slotValue))
                ? `${Number(slotValue)}L`
                : getMilkQuantityLabel(item);

          entries.push({ label: slotKey === 'morning' ? 'Morning' : 'Evening', quantityLabel });
        });

        const slotLabel = normalizeMilkSlot(
          item.deliverytype ??
          item.milkdeliverytype ??
          item.timeSlot ??
          item.timeslot ??
          item.slot ??
          item.session
        );

        if (slotLabel) {
          entries.push({ label: slotLabel, quantityLabel: getMilkQuantityLabel(item) });
        }
      });

      return entries.filter((entry, index, self) => {
        const key = `${entry.label}-${entry.quantityLabel || ''}`;
        return self.findIndex((item) => `${item.label}-${item.quantityLabel || ''}` === key) === index;
      });
    };

    const formatDeliveryDate = (dateString) => {
      if (!dateString) return null;
      const match = String(dateString).match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (!match) return String(dateString);
      const [, year, month, day] = match;
      const monthLabel = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(month) - 1];
      return `${Number(day)} ${monthLabel} ${year}`;
    };

    const milkDeliveryEntries = getMilkDeliveryEntries();
    const milkDeliverySlotMeta = getMilkDeliverySlotMeta(
      order.milkShiftNeedsReview ? 'review' : getPrimaryMilkDeliverySlot(order)
    );

    const totalItems = orderItems.length + dailyMilkItems.length;
    const totalAmount = (order?.itemtotal || 0) + (order?.deliverycharge || 0) + (order?.tax || 0);
    const kitchenSnapshot = isKitchenOrder(order)
      ? orderItems.find((item) => item?.slotid || item?.slottime || item?.slotname || item?.deliverydate) || {}
      : {};
    const kitchenSlotStart = order?.slotstarttime || order?.dk_slotstarttime || kitchenSnapshot?.slotstarttime;
    const kitchenSlotEnd = order?.slotendtime || order?.dk_slotendtime || kitchenSnapshot?.slotendtime;
    const kitchenSlotLabel =
      order?.slottime ||
      order?.dk_slottime ||
      order?.slotname ||
      kitchenSnapshot?.slottime ||
      kitchenSnapshot?.slotname ||
      [kitchenSlotStart, kitchenSlotEnd].filter(Boolean).join(' - ') ||
      null;
    const kitchenMealLabel =
      order?.mealtypename ||
      order?.dk_mealtypename ||
      kitchenSnapshot?.mealtypename ||
      orderItems.find((item) => item?.mealtypename)?.mealtypename ||
      null;
    const kitchenDeliveryDate = formatDeliveryDate(
      order?.deliverydate || order?.dk_deliverydate || kitchenSnapshot?.deliverydate
    );
    const kitchenScheduleText = [kitchenMealLabel, kitchenDeliveryDate, kitchenSlotLabel]
      .filter(Boolean)
      .join(' • ');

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

    const calculateBottleCount = (quantity) => {
      const fullBottles = Math.floor(quantity);
      const halfBottle = quantity % 1 !== 0;

      if (fullBottles > 0 && halfBottle) {
        return `${fullBottles} × 1L + 1 × 0.5L Bottles`;
      } else if (fullBottles > 0) {
        return `${fullBottles} × 1L Bottle${fullBottles > 1 ? 's' : ''}`;
      } else if (halfBottle) {
        return `1 × 0.5L Bottle`;
      } else {
        return `${quantity}L Bottles`;
      }
    };

    const formatMilkLitres = (value) => {
      const litres = Number(value) || 0;
      return `${litres.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}L`;
    };

    const milkHeaderSummary = (() => {
      const regularLitres = dailyMilkItems.reduce(
        (sum, item) => sum + (Number(item?.regular_quantity ?? item?.quantity ?? 0) || 0),
        0
      );
      const extraLitres = dailyMilkItems.reduce(
        (sum, item) => sum + (Number(item?.extra_quantity ?? item?.extra ?? 0) || 0),
        0
      );
      const totalLitres = dailyMilkItems.reduce((sum, item) => {
        const explicitTotal = Number(item?.total_quantity);
        if (Number.isFinite(explicitTotal) && explicitTotal > 0) return sum + explicitTotal;
        const regular = Number(item?.regular_quantity ?? item?.quantity ?? 0) || 0;
        const extra = Number(item?.extra_quantity ?? item?.extra ?? 0) || 0;
        return sum + regular + extra;
      }, 0);

      return {
        regularLitres,
        extraLitres,
        totalLitres,
        regularBottleLabel: regularLitres > 0 ? calculateBottleCount(regularLitres) : '',
        extraBottleLabel: extraLitres > 0 ? calculateBottleCount(extraLitres) : '',
      };
    })();

    // Special Milk Delivery Actions
    const MilkDeliveryActions = () => {
      // QA PARTNER-009: delivery partners (ROLE "PARTNER") deliver the milk, but the
      // button was ADMIN-only, so no partner could ever mark a delivery. Deliver is
      // now shown to both; Cancel stays ADMIN-only.
      const canDeliverMilk = ROLE === 'ADMIN' || ROLE === 'PARTNER';
      if (order?.isdailymilkuser !== 3 || !canDeliverMilk) {
        return null;
      }

      const currentStatus = getCurrentStatus();

      if (currentStatus === 'Cancelled' || currentStatus === 'Delivered') {
        return null;
      }

      return (
        <View className="flex-row mt-3 gap-2">
          <TouchableOpacity
            onPress={() => {
              if (isUpdatingStatus || order.milkShiftNeedsReview) return;
              setShowMilkDeliveryModal(true);
            }}
            disabled={isUpdatingStatus || order.milkShiftNeedsReview}
            className={`flex-1 bg-violet-500 py-3 px-4 rounded-xl flex-row items-center justify-center ${isUpdatingStatus || order.milkShiftNeedsReview ? 'opacity-50' : ''}`}
          >
            <Icon name="bottle-tonic" size={20} color="white" />
            <Text className="text-white text-base font-semibold ml-2">
              {order.milkShiftNeedsReview ? 'Verify delivery shift first' : 'Deliver Milk'}
            </Text>
          </TouchableOpacity>

          {ROLE === 'ADMIN' ? (
            <TouchableOpacity
              onPress={() => setShowCancelModal(true)}
              className="flex-1 bg-red-500 py-3 px-4 rounded-xl flex-row items-center justify-center"
            >
              <Icon name="cancel" size={20} color="white" />
              <Text className="text-white text-base font-semibold ml-2">Cancel</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      );
    };

    // Regular Admin Actions for non-milk orders
    const AdminActions = () => {
      if (!['ADMIN', 'PARTNER', 'DELIVERYPARTNER'].includes(ROLE) || order?.isdailymilkuser === 3) {
        return null;
      }

      const currentStatus = getCurrentStatus();
      const nextStatus = getNextStatus();

      // Admin prepares groceries; drivers only claim packed work and deliver it.
      if (ROLE !== 'ADMIN' && !isKitchenOrder(order) &&
          !['Packed', 'Out for Delivery'].includes(currentStatus)) return null;

      if (currentStatus === 'Cancelled' || currentStatus === 'Delivered') {
        return null;
      }

      // if (currentStatus !== 'Packed') {
      //   return null;
      // }


      const buttonConfig = nextStatus ? getStatusButtonConfig(nextStatus) : null;

      return (
        <View className="flex-row mt-3 gap-2">
          {buttonConfig && (
            <TouchableOpacity
              disabled={isUpdatingStatus}
              onPress={() => Alert.alert(
                'Confirm status change',
                Number(order?.isdailymilkuser) === 0 && nextStatus === 'Out for Delivery'
                  ? 'Accept this delivery? It will be assigned to your account. Other drivers cannot claim it afterward.'
                  : `Change this order to ${nextStatus}?`,
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Confirm', onPress: () => updateOrderStatus(nextStatus) },
                ]
              )}
              className={`flex-1 py-3 px-4 rounded-xl flex-row items-center justify-center ${buttonConfig.bgClass} ${isUpdatingStatus ? 'opacity-50' : ''}`}
            >
              <Icon name={buttonConfig.icon} size={20} color="white" />
              <Text className="text-white text-sm font-semibold ml-2">{Number(order?.isdailymilkuser) === 0 && nextStatus === 'Out for Delivery' ? 'Accept Delivery' : buttonConfig.text}</Text>
            </TouchableOpacity>
          )}

          {ROLE === 'ADMIN' && !isKitchenOrder(order) ? (
            <TouchableOpacity
              onPress={() => setShowCancelModal(true)}
              className="flex-1 bg-red-500 py-3 px-4 rounded-xl flex-row items-center justify-center"
            >
              <Icon name="cancel" size={20} color="white" />
              <Text className="text-white text-sm font-semibold ml-2">Cancel Order</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      );
    };

    const renderOrderTimeline = () => (
      <View className="mt-4">
        <Text className="text-sm font-semibold text-gray-800 mb-3">Order Timeline</Text>
        <View className="gap-4">
          {isKitchenOrder(order) ? (
            <>
              {isStatusCompleted('Order Placed') && (
                <View className="flex-row">
                  <Icon name="check-circle" size={16} color="#10B981" className="mt-0.5" />
                  <View className="ml-2 flex-1">
                    <Text className="text-sm text-gray-700">Order Placed</Text>
                    <Text className="text-xs text-gray-500">{formatDate(kitchenTime(order, 'orderplaced', 'orderpalcedtime') || order?.rcm || order?.ordertime)}</Text>
                    <Text className="text-xs text-green-600">✓ Completed</Text>
                  </View>
                </View>
              )}

              {isStatusCompleted('Accepted') && (
                <View className="flex-row">
                  <Icon name="check-decagram" size={16} color="#2563EB" className="mt-0.5" />
                  <View className="ml-2 flex-1">
                    <Text className="text-sm text-gray-700">Accepted by Kitchen</Text>
                    <Text className="text-xs text-gray-500">{formatDate(kitchenTime(order, 'orderaccepted', 'orderconfirmedtime'))}</Text>
                    {isStatusCompleted('Order Placed') && (
                      <Text className="text-xs text-blue-600">
                        Time taken: {getTimeDifference(kitchenTime(order, 'orderplaced', 'orderpalcedtime') || order?.rcm || order?.ordertime, kitchenTime(order, 'orderaccepted', 'orderconfirmedtime'))}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              {isStatusCompleted('Preparing') && (
                <View className="flex-row">
                  <Icon name="pot-steam" size={16} color="#D97706" className="mt-0.5" />
                  <View className="ml-2 flex-1">
                    <Text className="text-sm text-gray-700">Preparing</Text>
                    <Text className="text-xs text-gray-500">{formatDate(kitchenTime(order, 'orderpreparing'))}</Text>
                    {isStatusCompleted('Accepted') && (
                      <Text className="text-xs text-blue-600">
                        Time taken: {getTimeDifference(kitchenTime(order, 'orderaccepted', 'orderconfirmedtime'), kitchenTime(order, 'orderpreparing'))}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              {isStatusCompleted('Ready for Pickup') && (
                <View className="flex-row">
                  <Icon name="package-variant-closed-check" size={16} color="#EA580C" className="mt-0.5" />
                  <View className="ml-2 flex-1">
                    <Text className="text-sm text-gray-700">Ready for Pickup</Text>
                    <Text className="text-xs text-gray-500">{formatDate(kitchenTime(order, 'orderready', 'orderpackedtime'))}</Text>
                    {isStatusCompleted('Preparing') && (
                      <Text className="text-xs text-blue-600">
                        Time taken: {getTimeDifference(kitchenTime(order, 'orderpreparing'), kitchenTime(order, 'orderready', 'orderpackedtime'))}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              {isStatusCompleted('Pickup Confirmed') && (
                <View className="flex-row">
                  <Icon name="account-check" size={16} color="#4F46E5" className="mt-0.5" />
                  <View className="ml-2 flex-1">
                    <Text className="text-sm text-gray-700">Pickup Confirmed</Text>
                    <Text className="text-xs text-gray-500">{formatDate(kitchenTime(order, 'orderassigned'))}</Text>
                    {isStatusCompleted('Ready for Pickup') && (
                      <Text className="text-xs text-blue-600">
                        Time taken: {getTimeDifference(kitchenTime(order, 'orderready', 'orderpackedtime'), kitchenTime(order, 'orderassigned'))}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              {isStatusCompleted('Picked Up') && (
                <View className="flex-row">
                  <Icon name="truck-check" size={16} color="#7C3AED" className="mt-0.5" />
                  <View className="ml-2 flex-1">
                    <Text className="text-sm text-gray-700">Picked Up</Text>
                    <Text className="text-xs text-gray-500">{formatDate(kitchenTime(order, 'orderpicked', 'orderoutofdeliverytime'))}</Text>
                    {isStatusCompleted('Pickup Confirmed') && (
                      <Text className="text-xs text-blue-600">
                        Time taken: {getTimeDifference(kitchenTime(order, 'orderassigned'), kitchenTime(order, 'orderpicked', 'orderoutofdeliverytime'))}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              {isStatusCompleted('Delivered') && (
                <View className="flex-row">
                  <Icon name="check-circle" size={16} color="#10B981" className="mt-0.5" />
                  <View className="ml-2 flex-1">
                    <Text className="text-sm text-gray-700">Delivered</Text>
                    <Text className="text-xs text-gray-500">{formatDate(kitchenTime(order, 'orderdelivered', 'orderdeliveredtime'))}</Text>
                    {isStatusCompleted('Picked Up') && (
                      <Text className="text-xs text-green-600">
                        Delivered in: {getTimeDifference(kitchenTime(order, 'orderpicked', 'orderoutofdeliverytime'), kitchenTime(order, 'orderdelivered', 'orderdeliveredtime'))}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              {isStatusCompleted('Cancelled') && (
                <View className="flex-row">
                  <Icon name="close-circle" size={16} color="#EF4444" className="mt-0.5" />
                  <View className="ml-2 flex-1">
                    <Text className="text-sm text-gray-700">Cancelled</Text>
                    <Text className="text-xs text-gray-500">{formatDate(kitchenTime(order, 'ordercancelled', 'ordercancelledtime'))}</Text>
                    {order?.ordercancelledreason && (
                      <Text className="text-xs text-red-500">Reason: {order?.ordercancelledreason}</Text>
                    )}
                  </View>
                </View>
              )}

              {isStatusCompleted('Rejected') && (
                <View className="flex-row">
                  <Icon name="close-octagon" size={16} color="#EF4444" className="mt-0.5" />
                  <View className="ml-2 flex-1">
                    <Text className="text-sm text-gray-700">Rejected</Text>
                    <Text className="text-xs text-gray-500">{formatDate(kitchenTime(order, 'orderrejected'))}</Text>
                    {order?.ordercancelledreason && (
                      <Text className="text-xs text-red-500">Reason: {order?.ordercancelledreason}</Text>
                    )}
                  </View>
                </View>
              )}
            </>
          ) : (
            <>
          {/* Order Placed */}
          {isStatusCompleted('Order Placed') && (
            <View className="flex-row">
              <Icon name="check-circle" size={16} color="#10B981" className="mt-0.5" />
              <View className="ml-2 flex-1">
                <Text className="text-sm text-gray-700">Order Placed</Text>
                <Text className="text-xs text-gray-500">{formatDate(order?.orderpalcedtime)}</Text>
                <Text className="text-xs text-green-600">✓ Completed</Text>
              </View>
            </View>
          )}

          {/* Order Confirmed */}
          {isStatusCompleted('Confirmed') && (
            <View className="flex-row">
              <Icon name="check-circle" size={16} color="#10B981" className="mt-0.5" />
              <View className="ml-2 flex-1">
                <Text className="text-sm text-gray-700">Order Confirmed</Text>
                <Text className="text-xs text-gray-500">{formatDate(order?.orderconfirmedtime)}</Text>
                {isStatusCompleted('Order Placed') && (
                  <Text className="text-xs text-blue-600">
                    Time taken: {getTimeDifference(order?.orderpalcedtime, order?.orderconfirmedtime)}
                  </Text>
                )}
              </View>
            </View>
          )}

          {/* Order Packed */}
          {isStatusCompleted('Packed') && (
            <View className="flex-row">
              <Icon name="check-circle" size={16} color="#10B981" className="mt-0.5" />
              <View className="ml-2 flex-1">
                <Text className="text-sm text-gray-700">Packed</Text>
                <Text className="text-xs text-gray-500">{formatDate(order?.orderpackedtime)}</Text>
                {isStatusCompleted('Confirmed') && (
                  <Text className="text-xs text-blue-600">
                    Time taken: {getTimeDifference(order?.orderconfirmedtime, order?.orderpackedtime)}
                  </Text>
                )}
              </View>
            </View>
          )}

          {/* Out for Delivery */}
          {isStatusCompleted('Out for Delivery') && (
            <View className="flex-row">
              <Icon name="truck" size={16} color="#3B82F6" className="mt-0.5" />
              <View className="ml-2 flex-1">
                <Text className="text-sm text-gray-700">Out for Delivery</Text>
                <Text className="text-xs text-gray-500">{formatDate(order?.orderoutofdeliverytime)}</Text>
                {isStatusCompleted('Packed') && (
                  <Text className="text-xs text-blue-600">
                    Time taken: {getTimeDifference(order?.orderpackedtime, order?.orderoutofdeliverytime)}
                  </Text>
                )}
              </View>
            </View>
          )}

          {/* Delivered */}
          {isStatusCompleted('Delivered') && (
            <View className="flex-row">
              <Icon name="check-circle" size={16} color="#10B981" className="mt-0.5" />
              <View className="ml-2 flex-1">
                <Text className="text-sm text-gray-700">
                  {order?.isdailymilkuser === 3 ? 'Milk Delivered' : 'Delivered'}
                </Text>
                <Text className="text-xs text-gray-500">{formatDate(order?.orderdeliveredtime)}</Text>
                {isStatusCompleted('Out for Delivery') && (
                  <Text className="text-xs text-green-600">
                    Delivered in: {getTimeDifference(order?.orderoutofdeliverytime, order?.orderdeliveredtime)}
                  </Text>
                )}
              </View>
            </View>
          )}

          {/* Cancelled */}
          {isStatusCompleted('Cancelled') && (
            <View className="flex-row">
              <Icon name="close-circle" size={16} color="#EF4444" className="mt-0.5" />
              <View className="ml-2 flex-1">
                <Text className="text-sm text-gray-700">Cancelled</Text>
                <Text className="text-xs text-gray-500">{formatDate(order?.ordercancelledtime)}</Text>
                {order?.ordercancelledreason && (
                  <Text className="text-xs text-red-500">
                    Reason: {order?.ordercancelledreason}
                  </Text>
                )}
              </View>
            </View>
          )}
            </>
          )}
        </View>
      </View>
    );

    // Special UI for Milk Orders (isdailymilkuser == 3)
    if (order?.isdailymilkuser === 3) {
      return (
        <View
          className="rounded-2xl mb-2 border overflow-hidden"
          style={{ backgroundColor: style.bgColor, borderColor: style.borderColor }}
        >
          {/* Milk Order Header */}
          <TouchableOpacity
            onPress={() => setExpanded(!expanded)}
            className="p-3 border-b border-gray-100 min-h-[116px]"
          >
            <View className="flex-row justify-between items-start mb-2">
              <View className="flex-1">
                <View className="flex-row items-center mb-1">
                  <Icon name="bottle-tonic" size={20} color={style.textColor} />
                  <Text className="text-base font-bold text-gray-900 ml-2">
                    Milk Delivery
                  </Text>
                </View>
                <Text className="text-sm text-gray-500">
                  Order ID: {formatCustomerOrderId(order, { prefixOtherIds: true })}
                </Text>
              </View>

              <View className="items-end ml-2">
                <View className={`px-2.5 py-0.5 rounded-full border ${style.bg} ${style.border}`}>
                  <Text className={`text-xs font-semibold capitalize ${style.text}`}>
                    {getCurrentStatus()}
                  </Text>
                </View>

              </View>
            </View>

            {/* Customer Info with Call Button */}
            <View className="flex-row justify-between items-center mb-2">
              <View className="flex-1">
                <View className="flex-row items-center mb-1">
                  <Icon name="account" size={16} color="#6B7280" />
                  <Text className="text-sm font-medium text-gray-900 ml-2">
                    {order?.name}
                  </Text>
                </View>
                {order?.user_mobile && (
                  <View className="flex-row items-center">
                    <Icon name="phone" size={14} color="#6B7280" />
                    <Text className="text-sm text-gray-600 ml-2">
                      {order.user_mobile}
                    </Text>
                  </View>
                )}
              </View>

              {order?.user_mobile && (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`tel:${order.user_mobile}`)}
                  className="flex-row items-center bg-green-500 px-2 py-1.5 rounded-lg ml-2 min-h-[30px]"
                >
                  <Icon name="phone" size={14} color="#ffffff" />
                  <Text className="text-xs text-white font-medium ml-1">Call</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Pregnancy Status Notice */}
            {order?.pregnancy_status === 1 && (
              <View className="mb-3 p-2 bg-pink-50 border border-pink-200 rounded-lg">
                <View className="flex-row items-center">
                  <Icon name="heart" size={16} color="#DB2777" />
                  <Text className="text-sm font-medium text-pink-700 ml-2">
                    Pregnancy Care - Complementary 250ml Milk
                  </Text>
                </View>
                <Text className="text-xs text-pink-600 mt-1 ml-6">
                  Extra 250ml milk provided as complementary support
                </Text>
              </View>
            )}

            <View className="flex-row justify-between items-center mb-2">
              <Text className="text-sm text-gray-600">
                {formatDate(order?.ordertime)}
              </Text>

              {/* <Text className="text-sm font-bold text-gray-900">
                Karava paal Subscription
              </Text> */}
            </View>

            {/* Milk Delivery Specific Info */}
            <View className="mt-1">
              {milkHeaderSummary.totalLitres > 0 ? (
                <View className="flex-row flex-wrap items-center mb-2">
                  {milkHeaderSummary.regularLitres > 0 ? (
                    <View className="bg-blue-50 border border-blue-100 px-2 py-1 rounded-full mr-1.5 mb-1">
                      <Text className="text-[11px] font-bold text-blue-700">
                        Normal {formatMilkLitres(milkHeaderSummary.regularLitres)} • {milkHeaderSummary.regularBottleLabel}
                      </Text>
                    </View>
                  ) : null}

                  {milkHeaderSummary.extraLitres > 0 ? (
                    <View className="bg-emerald-50 border border-emerald-100 px-2 py-1 rounded-full mr-1.5 mb-1">
                      <Text className="text-[11px] font-bold text-emerald-700">
                        Extra {formatMilkLitres(milkHeaderSummary.extraLitres)} • {milkHeaderSummary.extraBottleLabel}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-1 flex-row items-center mr-2">
                  <Icon name="calendar" size={16} color="#6B7280" />
                  <Text className="text-sm text-gray-600 ml-2">
                    Regular Delivery
                  </Text>
                </View>

                {/* Maps Button */}
                {order?.latitude && order?.longitude && order?.orderdelivered !== 1 && ROLE === "ADMIN" && (
                  <TouchableOpacity
                    onPress={() => openMaps(order.latitude, order.longitude)}
                    className="flex-row items-center bg-blue-100 px-2 py-1 rounded-full min-h-[22px]"
                  >
                    <Icon name="map-marker" size={12} color="#3B82F6" />
                    <Text className="text-[11px] leading-[14px] text-blue-700 ml-1">View on Map</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View className="flex-row flex-wrap items-center">
                {milkDeliveryEntries.length ? (
                  milkDeliveryEntries.map((entry, index) => (
                    <View
                      key={`${entry.label}-${entry.quantityLabel || index}`}
                      className={`flex-row items-center px-2 py-1 rounded-full mr-2 mb-1 ${entry.label === 'Morning' ? 'bg-amber-100' : 'bg-indigo-100'}`}
                    >
                      <Icon
                        name={entry.label === 'Morning' ? 'weather-sunny' : 'weather-night'}
                        size={12}
                        color={entry.label === 'Morning' ? '#D97706' : '#4F46E5'}
                      />
                      <Text className={`text-[11px] leading-[14px] font-semibold ml-1 ${entry.label === 'Morning' ? 'text-amber-700' : 'text-indigo-700'}`}>
                        {entry.label}{entry.quantityLabel ? ` ${entry.quantityLabel}` : ''}
                      </Text>
                    </View>
                  ))
                ) : (
                  <View className="flex-row items-center bg-gray-100 px-2 py-1 rounded-full mb-1">
                    <Icon name="alert-circle-outline" size={12} color="#6B7280" />
                    <Text className="text-[11px] leading-[14px] text-gray-600 font-semibold ml-1">
                      Not configured
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* Milk Delivery Actions */}
            <MilkDeliveryActions />
          </TouchableOpacity>

          {/* Expanded Milk Details */}
          {expanded && (
            <View className="p-3" style={{ backgroundColor: style.bgColor }}>
              {/* Delivery Address */}
              <View className="mb-4">
                <Text className="text-sm font-semibold text-gray-800 mb-2">Delivery Address</Text>
                <View className="bg-white p-3 rounded-lg border border-gray-200">
                  <Text className="text-sm text-gray-700">{order?.deliveryaddress}</Text>
                  <Text className="text-sm text-gray-700">
                    {order?.deliverycity}, {order?.deliverystate} - {order?.deliverypincode}
                  </Text>
                  {order?.latitude && order?.longitude && (
                    <TouchableOpacity
                      onPress={() => openMaps(order.latitude, order.longitude)}
                      className="flex-row items-center mt-2"
                    >
                      <Icon name="map-marker" size={14} color="#3B82F6" />
                      <Text className="text-xs text-blue-600 ml-1">Open in Google Maps</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Customer Contact in Expanded View */}
              <View className="mb-4">
                <Text className="text-sm font-semibold text-gray-800 mb-2">Customer Contact</Text>
                <View className="bg-white p-3 rounded-lg border border-gray-200">
                  <View className="flex-row items-center justify-between">
                    <View>
                      <View className="flex-row items-center mb-2">
                        <Icon name="account" size={16} color="#6B7280" />
                        <Text className="text-sm font-medium text-gray-900 ml-2">
                          {order?.name}
                        </Text>
                      </View>
                      {order?.user_mobile && (
                        <View className="flex-row items-center">
                          <Icon name="phone" size={16} color="#6B7280" />
                          <Text className="text-sm text-gray-700 ml-2">
                            {order.user_mobile}
                          </Text>
                        </View>
                      )}
                    </View>

                    {order?.user_mobile && (
                      <TouchableOpacity
                        onPress={() => Linking.openURL(`tel:${order.user_mobile}`)}
                        className="flex-row items-center bg-green-500 px-4 py-2 rounded-lg"
                      >
                        <Icon name="phone" size={18} color="#ffffff" />
                        <Text className="text-white font-medium ml-2">Call Customer</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>



              {dailyMilkItems.map((item, index) => {
                const extra = item.extra || 0;
                const totalQuantity = item.quantity + extra;
                const perLiterPrice = item.amount / item.quantity; // Price per liter from regular milk
                const regularMilkPrice = item.amount; // Already includes regular milk price
                const extraMilkPrice = extra * perLiterPrice; // Calculate extra milk price
                const milkTotal = regularMilkPrice + extraMilkPrice; // Total milk price
                const totalPrice = milkTotal + (item?.tax || 0) + (item.deliverycharge || 0);

                return (
                  <View key={`milk-${index}`} className="bg-white p-3 rounded-lg border border-gray-200 mb-2">
                    <View className="flex-row items-center">
                      <Image
                        source={{
                          uri: getImageUri(item.imageurl) || 'https://placehold.co/60x60/png?text=Milk'
                        }}
                        className="w-12 h-12 rounded-lg mr-3"
                        resizeMode="cover"
                      />
                      <View className="flex-1">
                        <View className="flex-row justify-between items-start">
                          <View className="flex-1">
                            <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
                              Karava paal
                            </Text>
                            <Text className="text-xs text-gray-500">
                              Date: {item.date} • Qty: {item.quantity}L
                              {extra > 0 && ` + ${extra}L Extra`}
                              {totalQuantity > 0 && ` (Total: ${totalQuantity}L)`}
                            </Text>
                          </View>
                          {item.cancelled ? (
                            <Text className="text-xs text-red-500">
                              Cancelled{getDailyMilkCancellationReason(item.cancelled) ? `: ${getDailyMilkCancellationReason(item.cancelled)}` : ''}
                            </Text>
                          ) : (
                            <Text className="text-sm font-semibold text-gray-900">
                              ₹{totalPrice.toFixed(2)}
                            </Text>
                          )}
                        </View>

                        {/* Bottle Count Calculation */}
                        {!item.cancelled && totalQuantity > 0 && (
                          <View className="mt-1">
                            {/* Regular milk bottles */}
                            {item.quantity > 0 && (
                              <Text className="text-xs text-blue-600 font-medium">
                                {calculateBottleCount(item.quantity)} (Regular)
                              </Text>
                            )}

                            {/* Extra milk bottles */}
                            {extra > 0 && (
                              <Text className="text-xs text-green-600 font-medium">
                                {calculateBottleCount(extra)} (Extra)
                              </Text>
                            )}

                            {/* Total bottles if both regular and extra */}
                            {(item.quantity > 0 && extra > 0) && (
                              <Text className="text-xs text-gray-700 font-medium">
                                Total: {calculateBottleCount(totalQuantity)}
                              </Text>
                            )}
                          </View>
                        )}

                        {/* Price breakdown - CORRECTED */}
                        <View className="mt-1 space-y-1">
                          {/* Regular Milk */}
                          {item.quantity > 0 && (
                            <View className="flex-row justify-between">
                              <Text className="text-xs text-gray-500">
                                Milk: ₹{perLiterPrice.toFixed(2)} × {item.quantity}L
                              </Text>
                              <Text className="text-xs text-gray-700">
                                ₹{regularMilkPrice.toFixed(2)}
                              </Text>
                            </View>
                          )}

                          {/* Extra Milk */}
                          {extra > 0 && (
                            <View className="flex-row justify-between">
                              <Text className="text-xs text-gray-500">
                                Extra Milk: ₹{perLiterPrice.toFixed(2)} × {extra}L
                              </Text>
                              <Text className="text-xs text-green-600">
                                + ₹{extraMilkPrice.toFixed(2)}
                              </Text>
                            </View>
                          )}

                          {/* Subtotal for milk */}
                          {(item.quantity > 0 || extra > 0) && (
                            <View className="flex-row justify-between">
                              {/* <Text className="text-xs text-gray-500 font-medium">Milk Subtotal</Text>
                              <Text className="text-xs text-gray-700 font-medium">
                                ₹{milkTotal.toFixed(2)}
                              </Text> */}
                            </View>
                          )}

                          {item?.tax > 0 && (
                            <View className="flex-row justify-between">
                              <Text className="text-xs text-gray-500">Tax</Text>
                              <Text className="text-xs text-gray-700">+ ₹{item.tax.toFixed(2)}</Text>
                            </View>
                          )}

                          {item.deliverycharge > 0 && (
                            <View className="flex-row justify-between">
                              <Text className="text-xs text-gray-500">Delivery Charge</Text>
                              <Text className="text-xs text-gray-700">+ ₹{item.deliverycharge.toFixed(2)}</Text>
                            </View>
                          )}

                          {/* Total line */}
                          <View className="flex-row justify-between border-t border-gray-100 pt-1">
                            <Text className="text-xs font-medium text-gray-900">Total</Text>
                            <Text className="text-xs font-medium text-gray-900">
                              ₹{totalPrice.toFixed(2)}
                            </Text>
                          </View>
                        </View>

                        {/* Bottle returned status */}
                        {item.cans_returned !== null && item.cans_returned !== undefined && (
                          <View className="mt-1">
                            <Text className="text-xs text-gray-500">
                              Bottles Returned: {item.cans_returned}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })}

              {/* Milk Delivery Timeline */}
              {renderOrderTimeline()}
            </View>
          )}

          {/* Milk Delivery Modal */}
      <MilkDeliveryModal
            visible={showMilkDeliveryModal}
            onClose={() => setShowMilkDeliveryModal(false)}
        onConfirm={handleMilkDelivery}
        busy={isUpdatingStatus}
            order={order}
          />

          {/* Cancel Order Modal */}
          <Modal visible={showCancelModal} transparent animationType="slide">
            <View className="flex-1 justify-center items-center bg-black/50 p-4">
              <View className="bg-white w-full rounded-xl p-6 max-w-[400px]">
                <Text className="text-xl font-bold text-gray-800 mb-4">Cancel Milk Delivery</Text>

                <Text className="text-sm text-gray-600 mb-4">
                  Are you sure you want to cancel this milk delivery? This action cannot be undone.
                </Text>

                <Text className="text-sm font-medium text-gray-700 mb-2">Cancellation Reason:</Text>
                <TextInput
                  value={cancelReason}
                  onChangeText={setCancelReason}
                  placeholder="Enter reason for cancellation"
                  multiline
                  numberOfLines={3}
                  className="border border-gray-300 rounded-xl p-3 text-gray-800 mb-4"
                  textAlignVertical="top"
                />

                <View className="flex-row gap-3">
                  <TouchableOpacity
                    onPress={() => setShowCancelModal(false)}
                    className="flex-1 bg-gray-300 p-3 rounded-lg"
                  >
                    <Text className="text-gray-800 font-medium text-center">Back</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={cancelOrder}
                    className="flex-1 bg-red-600 p-3 rounded-lg"
                  >
                    <Text className="text-white font-medium text-center">Confirm Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

          {/* Footer Actions */}
          <View
            className="px-3 py-2 border-t"
            style={{ backgroundColor: style.bgColor, borderTopColor: style.borderColor }}
          >
            <TouchableOpacity
              onPress={() => setExpanded(!expanded)}
              className="flex-row items-center justify-center"
            >
              <Text className="text-purple-600 font-medium mr-2">
                {expanded ? 'Show Less' : 'View Details'}
              </Text>
              <Icon
                name={expanded ? "chevron-up" : "chevron-down"}
                size={20}
                color="#8b5cf6"
              />
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    // Regular Order Card for other types
    return (
      <View
        className="rounded-2xl mb-2 border overflow-hidden"
        style={{ backgroundColor: style.bgColor, borderColor: style.borderColor }}
      >
        {/* Order Header */}
        <TouchableOpacity
          onPress={() => setExpanded(!expanded)}
          className="p-3 border-b border-gray-100 min-h-[116px]"
        >
          <View className="flex-row justify-between items-start mb-2">
            <View className="flex-1">
              <Text className="text-sm text-gray-500">Order ID:</Text>
              <Text className="text-sm  text-gray-500">
                {formatCustomerOrderId(order, { prefixOtherIds: true })}
              </Text>
            </View>

            <View className="flex-row items-center">
              {milkDeliverySlotMeta ? (
                <View className={`px-2.5 py-0.5 rounded-full border mr-2 flex-row items-center ${milkDeliverySlotMeta.wrap}`}>
                  <Icon name={milkDeliverySlotMeta.icon} size={12} color={milkDeliverySlotMeta.color} />
                  <Text className={`text-[10px] font-bold ml-1 ${milkDeliverySlotMeta.text}`}>
                    {milkDeliverySlotMeta.label}
                  </Text>
                </View>
              ) : null}

              <View className={`px-2.5 py-0.5 rounded-full border mr-2 ${style.bg} ${style.border}`}>
                <Text className={`text-xs font-semibold capitalize ${style.text}`}>
                  {getCurrentStatus()}
                </Text>
              </View>

              {order?.isdailymilkuser === 1 && (
                <Icon name="cow" size={20} color="#8B4513" />
              )}
              {isKitchenOrder(order) && (
                <Icon name="silverware-fork-knife" size={20} color={style.textColor} />
              )}
            </View>
          </View>

          {/* Customer Info with Call Button */}
          <View className="flex-row justify-between items-center mb-2">
            <View className="flex-1">
              <View className="flex-row items-center mb-1">
                <Icon name="account" size={16} color="#6B7280" />
                <Text className="text-sm font-medium text-gray-900 ml-2">
                  {order?.name}
                </Text>
              </View>
              {order?.user_mobile && (
                <View className="flex-row items-center">
                  <Icon name="phone" size={14} color="#6B7280" />
                  <Text className="text-sm text-gray-600 ml-2">
                    {order.user_mobile}
                  </Text>
                </View>
              )}
            </View>

            {order?.user_mobile && (
              <TouchableOpacity
                onPress={() => Linking.openURL(`tel:${order.user_mobile}`)}
                className="flex-row items-center bg-green-500 px-2 py-1.5 rounded-lg ml-2 min-h-[30px]"
              >
                <Icon name="phone" size={14} color="#ffffff" />
                <Text className="text-xs text-white font-medium ml-1">Call</Text>
              </TouchableOpacity>
            )}
          </View>

          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-sm text-gray-600">
              {formatDate(order?.ordertime)}
            </Text>

            {order?.isdailymilkuser === 2 ? (
              <View className="flex-row items-center bg-blue-100 px-2 py-1 rounded-full">
                <Text className="text-sm text-gray-900">
                  Karava paal Demo
                </Text>
              </View>
            ) : (
              <Text className="text-lg font-bold text-gray-900">
                ₹{order?.itemtotal + order?.tax + order?.deliverycharge || 0}
              </Text>
            )}
          </View>

          {isKitchenOrder(order) && kitchenScheduleText ? (
            <View className="flex-row items-center bg-pink-50 border border-pink-200 rounded-lg px-2.5 py-2 mb-2">
              <Icon name="calendar-clock" size={15} color="#BE185D" />
              <View className="flex-1 ml-2">
                <Text className="text-[10px] font-bold text-pink-700 uppercase">Delivery Schedule</Text>
                <Text className="text-xs font-semibold text-gray-800 mt-0.5" numberOfLines={2}>
                  {kitchenScheduleText}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Order Preview */}
          <View className="mt-1">
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center">
                <Icon name="package-variant" size={16} color="#6B7280" />
                {order?.isdailymilkuser === 2 ? (
                  <Text className="text-sm text-gray-600 ml-2">
                    0.5L Milk ({order?.orderdata})
                  </Text>
                ) : (
                  <Text className="text-sm text-gray-600 ml-2">
                    {totalItems} item{totalItems !== 1 ? 's' : ''}
                  </Text>
                )}
              </View>

              {/* Maps Button */}
              {order?.latitude && order?.longitude && order?.orderdelivered !== 1 && ROLE === "ADMIN" && (
                <TouchableOpacity
                  onPress={() => openMaps(order.latitude, order.longitude)}
                  className="flex-row items-center bg-blue-100 px-2 py-1 rounded-full min-h-[22px]"
                >
                  <Icon name="map-marker" size={12} color="#3B82F6" />
                  <Text className="text-[11px] leading-[14px] text-blue-700 ml-1">View on Map</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Admin Actions */}
          <AdminActions />
        </TouchableOpacity>

        {/* Expanded Details */}
        {expanded && (
          <View className="p-3" style={{ backgroundColor: style.bgColor }}>
            {/* Delivery Address */}
            <View className="mb-4">
              <Text className="text-sm font-semibold text-gray-800 mb-2">Delivery Address</Text>
              <View className="bg-white p-3 rounded-lg border border-gray-200">
                <Text className="text-sm text-gray-700">{order?.deliveryaddress}</Text>
                <Text className="text-sm text-gray-700">
                  {order?.deliverycity}, {order?.deliverystate} - {order?.deliverypincode}
                </Text>
                {order?.latitude && order?.longitude && (
                  <TouchableOpacity
                    onPress={() => openMaps(order.latitude, order.longitude)}
                    className="flex-row items-center mt-2"
                  >
                    <Icon name="map-marker" size={14} color="#3B82F6" />
                    <Text className="text-xs text-blue-600 ml-1">Open in Google Maps</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Customer Contact in Expanded View */}
            <View className="mb-4">
              <Text className="text-sm font-semibold text-gray-800 mb-2">Customer Contact</Text>
              <View className="bg-white p-3 rounded-lg border border-gray-200">
                <View className="flex-row items-center justify-between">
                  <View>
                    <View className="flex-row items-center mb-2">
                      <Icon name="account" size={16} color="#6B7280" />
                      <Text className="text-sm font-medium text-gray-900 ml-2">
                        {order?.name}
                      </Text>
                    </View>
                    {order?.user_mobile && (
                      <View className="flex-row items-center">
                        <Icon name="phone" size={16} color="#6B7280" />
                        <Text className="text-sm text-gray-700 ml-2">
                          {order.user_mobile}
                        </Text>
                      </View>
                    )}
                  </View>

                  {order?.user_mobile && (
                    <TouchableOpacity
                      onPress={() => Linking.openURL(`tel:${order.user_mobile}`)}
                      className="flex-row items-center bg-green-500 px-4 py-2 rounded-lg"
                    >
                      <Icon name="phone" size={18} color="#ffffff" />
                      <Text className="text-white font-medium ml-2">Call Customer</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>

            {/* Order Items with Detailed Pricing */}
            {order?.isdailymilkuser === 2 ? (
              <>
                {renderOrderTimeline()}
              </>
            ) : (
              <>
                <View className="mb-4">
                  <Text className="text-sm font-semibold text-gray-800 mb-2">
                    Order Items ({totalItems})
                  </Text>

                  {/* Render regular order items */}
                  {orderItems.map((item, index) => {
                    const itemTotal = calculateItemTotal(item);
                    return (
                      <View key={`order-${index}`} className="bg-white p-3 rounded-lg border border-gray-200 mb-2">
                        <View className="flex-row items-center">
                          <Image
                            source={{
                              uri: getImageUri(item.imageurl) || getImageUri(item.product?.imageurl) || 'https://placehold.co/60x60/png?text=No+Image'
                            }}
                            className="w-12 h-12 rounded-lg mr-3"
                            resizeMode="cover"
                          />
                          <View className="flex-1">
                            <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
                              {item.productname}
                            </Text>
                            {item.variantname && (
                              <Text className="text-xs text-gray-500">Variant: {item.variantname}</Text>
                            )}
                            <View className="flex-row justify-between mt-1">
                              <Text className="text-xs text-gray-500">₹{item.price} × {item.orderquantity}</Text>
                              <Text className="text-sm font-semibold text-gray-900">₹{itemTotal}</Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })}

                  {/* Render Karava paal items */}
                  {dailyMilkItems.map((item, index) => {
                    const itemTotal = calculateItemTotal(item);
                    return (
                      <View key={`milk-${index}`} className="bg-white p-3 rounded-lg border border-gray-200 mb-2">
                        <View className="flex-row items-center">
                          <Image
                            source={{
                              uri: getImageUri(item.imageurl) || 'https://placehold.co/60x60/png?text=Milk'
                            }}
                            className="w-12 h-12 rounded-lg mr-3"
                            resizeMode="cover"
                          />
                          <View className="flex-1">
                            <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
                              Karava paal
                            </Text>
                            <Text className="text-xs text-gray-500">
                              Date: {item.date} • Qty: {item.quantity}L
                            </Text>
                            {item.cancelled && (
                              <Text className="text-xs text-red-500">
                                Cancelled{getDailyMilkCancellationReason(item.cancelled) ? `: ${getDailyMilkCancellationReason(item.cancelled)}` : ''}
                              </Text>
                            )}
                            <View className="flex-row justify-between mt-1">
                              <Text className="text-xs text-gray-500">₹{item.amount} × {item.quantity}L</Text>
                              <Text className="text-sm font-semibold text-gray-900">₹{itemTotal}</Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>

                {/* Price Breakdown */}
                <View className="bg-white p-3 rounded-lg border border-gray-200 mb-4">
                  <Text className="text-sm font-semibold text-gray-800 mb-2">Price Details</Text>
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-sm text-gray-600">Item Total</Text>
                    <Text className="text-sm text-gray-600">₹{order?.itemtotal || 0}</Text>
                  </View>
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-sm text-gray-600">Delivery Charge</Text>
                    <Text className="text-sm text-gray-600">₹{order?.deliverycharge || 0}</Text>
                  </View>
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-sm text-gray-600">Tax</Text>
                    <Text className="text-sm text-gray-600">₹{order?.tax || 0}</Text>
                  </View>
                  <View className="border-t border-gray-200 pt-2 mt-2">
                    <View className="flex-row justify-between">
                      <Text className="text-base font-semibold text-gray-900">Total Amount</Text>
                      <Text className="text-base font-semibold text-gray-900">
                        ₹{totalAmount}
                      </Text>
                    </View>
                  </View>
                </View>
                {renderOrderTimeline()}
              </>
            )}
          </View>
        )}

        {/* Cancel Order Modal */}
        <Modal visible={showCancelModal} transparent animationType="slide">
          <View className="flex-1 justify-center items-center bg-black/50 p-4">
            <View className="bg-white w-full rounded-xl p-6 max-w-[400px]">
              <Text className="text-xl font-bold text-gray-800 mb-4">Cancel Order</Text>

              <Text className="text-sm text-gray-600 mb-4">
                Are you sure you want to cancel this order? This action cannot be undone.
              </Text>

              <Text className="text-sm font-medium text-gray-700 mb-2">Cancellation Reason:</Text>
              <TextInput
                value={cancelReason}
                onChangeText={setCancelReason}
                placeholder="Enter reason for cancellation"
                multiline
                numberOfLines={3}
                className="border border-gray-300 rounded-xl p-3 text-gray-800 mb-4"
                textAlignVertical="top"
              />

              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={() => setShowCancelModal(false)}
                  className="flex-1 bg-gray-300 p-3 rounded-lg"
                >
                  <Text className="text-gray-800 font-medium text-center">Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={cancelOrder}
                  className="flex-1 bg-red-600 p-3 rounded-lg"
                >
                  <Text className="text-white font-medium text-center">Confirm Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Footer Actions */}
        <View
          className="px-3 py-2 border-t"
          style={{ backgroundColor: style.bgColor, borderTopColor: style.borderColor }}
        >
          <TouchableOpacity
            onPress={() => setExpanded(!expanded)}
            className="flex-row items-center justify-center"
          >
            <Text className="text-blue-600 font-medium mr-2">
              {expanded ? 'Show Less' : 'View Details'}
            </Text>
            <Icon
              name={expanded ? "chevron-up" : "chevron-down"}
              size={20}
              color="#3B82F6"
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  });

  return (
    <View className="flex-1 bg-slate-50">
      {/* Loading overlay for mode switching */}
      {isModeChanging && (
        <View className="absolute inset-0 bg-white bg-opacity-50 items-center justify-center z-10">
          <ActivityIndicator size="large" color="#111827" />
        </View>
      )}

      <View className="absolute top-0 left-0 right-0 z-20 bg-white border-b border-gray-200 px-3 py-1.5 min-h-[82px]">
        <View>
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-2">
              <Text className="text-[14px] font-extrabold text-gray-900" numberOfLines={1}>
                {partnerTitle || 'Partner Dashboard'}
              </Text>
              <View className="flex-row items-center mt-1">
                <View className="border border-gray-200 bg-gray-50 rounded-full px-1.5 py-0.5 mr-1.5">
                  <Text className="text-[10px] font-bold text-gray-500" numberOfLines={1}>
                    ID: {partnerId || 'N/A'}
                  </Text>
                </View>
                <View
                  className={`rounded-full px-1.5 py-0.5 border ${online ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'}`}
                >
                  <Text className={`text-[10px] font-bold ${online ? 'text-green-700' : 'text-gray-500'}`}>
                    {online ? 'Online' : 'Offline'}
                  </Text>
                </View>
              </View>
            </View>

            <View className="items-end">
              <View className="flex-row items-center">
                <View className="flex-row items-center bg-blue-50 border border-blue-200 rounded-lg px-1.5 py-0.5 mr-1">
                  <Ionicons name="wallet-outline" size={12} color="#1d4ed8" />
                  <Text className="text-[11px] font-extrabold text-blue-900 ml-1">
                    {walletBalanceLabel}
                  </Text>
                </View>
                {String(data?.usertype || '').toUpperCase() === 'PARTNER' ? (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('PartnerProfile')}
                    className="bg-blue-50 rounded-full p-1.5 active:bg-blue-100 border border-blue-200 mx-1"
                  >
                    <Ionicons name="person-outline" size={16} color="#2563eb" />
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={onManualRefresh}
                  className="bg-gray-100 rounded-full p-1.5 active:bg-gray-200 mx-1"
                >
                  <Ionicons name="refresh" size={16} color="#374151" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onLogoutPress}
                  className="bg-red-50 rounded-full p-1.5 active:bg-red-100 border border-red-200 mx-1"
                >
                  <Ionicons name="log-out-outline" size={16} color="#dc2626" />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                onPress={() => navigation.navigate('DailyMilkActiveBookingScreen')}
                className="mt-1 flex-row items-center bg-blue-50 border border-blue-200 rounded-full px-2 py-1"
              >
                <Icon name="calendar-check" size={12} color="#2563eb" />
                <Text className="text-[11px] font-semibold text-blue-700 ml-1">Milk Bookings</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {activeTab === 'orders' ? (
        <ScrollView
          className="flex-1 px-2"
          contentContainerClassName="pb-28"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onManualRefresh}
              colors={['#000']}
              tintColor="#000"
              progressViewOffset={FIXED_TOP_NAV_HEIGHT}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          <View className="h-[90px]" />


          <View className="bg-white rounded-2xl border border-gray-200 p-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-bold text-gray-900">Availability</Text>
              <View className="flex-row items-center">
                <Text className={`text-xs font-semibold mr-2 ${online ? 'text-green-700' : 'text-gray-500'}`}>
                  {online ? 'Online' : 'Offline'}
                </Text>
                <Switch value={online} onValueChange={onToggleOnline} />
              </View>
            </View>

            <View className="mt-2 bg-gray-50 rounded-xl p-2 border border-gray-200">
              <Text className="text-[11px] text-gray-600">
                {online
                  ? (timingChosen ? 'Active and receiving orders now.' : 'Choose a valid slot to receive orders.')
                  : 'Turn on Online mode to receive orders.'}
              </Text>
            </View>

            {online ? (
              <>
                <View className="flex-row mt-2">
                  <Pressable
                    onPress={() => {
                      setMode('full');
                      setPartSlot(null);
                    }}
                    className={`flex-1 mr-1.5 rounded-xl py-2 border ${mode === 'full' ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-300'}`}
                  >
                    <Text className={`text-center text-xs font-semibold ${mode === 'full' ? 'text-white' : 'text-gray-700'}`}>Full Time</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      if (!canUsePartNow) return;
                      setMode('part');
                      if (!partSlot) setPartSlot(morningActive ? 'morning' : 'evening');
                    }}
                    className={`flex-1 ml-1.5 rounded-xl py-2 border ${mode === 'part' ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-300'} ${!canUsePartNow ? 'opacity-50' : ''}`}
                  >
                    <Text className={`text-center text-xs font-semibold ${mode === 'part' ? 'text-white' : 'text-gray-700'}`}>Part Time</Text>
                  </Pressable>
                </View>

                {mode === 'part' ? (
                  <View className="flex-row mt-2">
                    <Pressable
                      disabled={!morningActive}
                      onPress={() => setPartSlot('morning')}
                      className={`flex-1 mr-1.5 rounded-xl py-2 border ${partSlot === 'morning' ? 'bg-gray-900 border-gray-900' : 'bg-white border-gray-300'} ${!morningActive ? 'opacity-50' : ''}`}
                    >
                      <Text className={`text-center text-[11px] font-semibold ${partSlot === 'morning' ? 'text-white' : 'text-gray-700'}`}>Morning 7-10</Text>
                    </Pressable>
                    <Pressable
                      disabled={!eveningActive}
                      onPress={() => setPartSlot('evening')}
                      className={`flex-1 ml-1.5 rounded-xl py-2 border ${partSlot === 'evening' ? 'bg-gray-900 border-gray-900' : 'bg-white border-gray-300'} ${!eveningActive ? 'opacity-50' : ''}`}
                    >
                      <Text className={`text-center text-[11px] font-semibold ${partSlot === 'evening' ? 'text-white' : 'text-gray-700'}`}>Evening 4-9</Text>
                    </Pressable>
                  </View>
                ) : null}
              </>
            ) : null}
          </View>


          <View className="bg-white rounded-2xl border border-gray-200 p-3 mt-2">
            <View className="flex-row items-center bg-gray-100 rounded-xl px-2.5 py-1.5 border border-gray-200">
              <Icon name="magnify" size={16} color="#6B7280" />

              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search order / name / phone / address..."
                placeholderTextColor="#9CA3AF"
                className="flex-1 ml-1.5 text-xs text-gray-900"
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Icon name="close" size={14} color="#6B7280" />
                </TouchableOpacity>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2">
              {STATUS_OPTIONS.map((status) => {
                const active = selectedStatus === status;
                return (
                  <TouchableOpacity
                    key={status}
                    onPress={() => setSelectedStatus(status)}
                    className={`mr-2 px-2.5 py-1 rounded-full border ${active ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-300'}`}
                  >
                    <Text className={`text-[11px] font-semibold ${active ? 'text-white' : 'text-gray-700'}`}>{status}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2">
              {TYPE_OPTIONS.map((type) => {
                const active = selectedTypes.has(type);
                return (
                  <TouchableOpacity
                    key={type}
                    onPress={() => toggleType(type)}
                    className={`mr-2 px-2.5 py-1 rounded-full border ${active ? 'bg-gray-900 border-gray-900' : 'bg-white border-gray-300'}`}
                  >
                    <Text className={`text-[11px] font-semibold ${active ? 'text-white' : 'text-gray-700'}`}>{type}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View className="mt-2">
              <View className="flex-row items-center mb-1.5">
                <Icon name="cup" size={14} color="#6B7280" />
                <Text className="text-[11px] font-semibold text-gray-600 ml-1.5">Milk delivery slot</Text>
                {selectedMilkSlot !== 'all' ? (
                  <Text className="text-[10px] text-gray-400 ml-1">• Milk + grocery route orders</Text>
                ) : null}
              </View>

              <View className="flex-row bg-gray-100 border border-gray-200 rounded-xl p-1">
                {[
                  { key: 'all', label: 'All slots', icon: 'view-grid-outline', color: '#374151' },
                  { key: 'morning', label: 'Morning', icon: 'weather-sunny', color: '#D97706' },
                  { key: 'evening', label: 'Evening', icon: 'weather-night', color: '#4F46E5' },
                ].map((slot) => {
                  const active = selectedMilkSlot === slot.key;
                  return (
                    <TouchableOpacity
                      key={slot.key}
                      onPress={() => setSelectedMilkSlot(slot.key)}
                      className={`flex-1 min-h-[36px] rounded-lg flex-row items-center justify-center px-1 ${active ? 'bg-white border border-gray-200' : 'border border-transparent'}`}
                      activeOpacity={0.85}
                    >
                      <Icon name={slot.icon} size={14} color={active ? slot.color : '#9CA3AF'} />
                      <Text className={`text-[10px] font-semibold ml-1 ${active ? 'text-gray-900' : 'text-gray-500'}`} numberOfLines={1}>
                        {slot.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View className="mt-1.5 flex-row items-center justify-between">
              <Text className="text-[11px] text-gray-600">{filteredOrders.length} orders shown</Text>
              {(selectedStatus !== 'All' || selectedMilkSlot !== 'all' || selectedTypes.size > 0 || searchQuery) ? (
                <TouchableOpacity onPress={resetFilters}>
                  <Text className="text-[11px] font-semibold text-blue-700">Clear Filters</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>


          {/* Orders Section */}
          <View className="px-4 mt-2">



            {ordersError ? (
              <View className="mb-2 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
                <Text className="text-xs text-red-600">
                  {ordersError}
                </Text>
              </View>
            ) : null}

            {!showOrders ? (
              <View className="bg-white rounded-2xl border border-gray-200 p-6 mt-2 items-center">
                <Icon name="human-handsup" size={36} color="#9CA3AF" />
                <Text className="text-sm font-semibold text-gray-800 mt-2">Not Receiving Orders</Text>
                <Text className="text-xs text-gray-500 mt-1 text-center">
                  Switch online and choose a valid slot to view available orders.
                </Text>
              </View>
            ) : filteredOrders.length === 0 ? (
              <View className="bg-white rounded-2xl border border-gray-200 p-6 mt-2 items-center">
                <Icon name="warehouse" size={36} color="#9CA3AF" />
                <Text className="text-sm font-semibold text-gray-800 mt-2">No Orders Found</Text>
                <Text className="text-xs text-gray-500 mt-1 text-center">
                  Try changing status/type filters or search query.
                </Text>
              </View>
            ) : (
              <View className="mt-2 pb-2">
                {filteredOrders.map((order, idx) => (
                  <View key={order?.productorderid || `${order?.orderid || 'order'}-${idx}`} className="mb-2">
                    <OrderCard
                      order={order}
                      onOrderUpdate={handleOrderUpdate}
                      enableReturnOrder={false}
                    />
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      ) : activeTab === 'payout' ? (
        <View className="flex-1">
          <PartnerFastDeliveryPayoutAnalytics
            fixedTopOffset={FIXED_TOP_NAV_HEIGHT + 8}
            partnername={partnerTitle}
            partnerid={partnerId}
            walletBalance={walletBalance}
            online={online}
            onToggleOnline={onToggleOnline}
            onRefreshNavbar={onManualRefresh}
            onLogoutNavbar={onLogoutPress}
          />
        </View>
      ) : (
        <PartnerPayoutApplications
          partnerid={data?.transid || USER}
          partnername={partnerTitle}
          fixedTopOffset={FIXED_TOP_NAV_HEIGHT + 8}
          walletBalance={walletBalance}
          onWalletBalanceChange={handleWalletBalanceChange}
          online={online}
          onToggleOnline={onToggleOnline}
          onRefreshNavbar={onManualRefresh}
          onLogoutNavbar={onLogoutPress}
        />
      )}

      {/* Search Modal */}
      {activeTab === 'orders' ? (
        <SearchModal
          visible={isSearchModalVisible}
          onClose={() => setIsSearchModalVisible(false)}
          onSearch={handleSearch}
        />
      ) : null}

      {activeTab === 'orders' ? (
        <Animated.View
          entering={BounceIn.delay(1000)}
          className="absolute bottom-24 right-8"
        >
          <TouchableOpacity
            onPress={handleScanPress}
            className="bg-blue-500 w-20 h-20 rounded-full items-center justify-center shadow-2xl shadow-blue-500/40 border-2 border-white"
          >
            <QrCode size={28} color="white" />
          </TouchableOpacity>
          <Text className="text-white text-xs font-medium text-center mt-2 bg-blue-500 px-2 py-1 rounded-full">
            Scan QR
          </Text>
        </Animated.View>
      ) : null}

      <View
        className="absolute left-3 right-3 bottom-2.5 bg-gray-900 rounded-[14px] p-1.5 flex-row border border-gray-800"
      >
        <Animated.View
          layout={Layout.duration(240)}
          className={activeTab === 'orders' ? 'flex-[1.7]' : 'flex-[0.55]'}
        >
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setActiveTab('orders')}
            className={`rounded-xl py-2 px-2.5 border ${activeTab === 'orders' ? 'bg-white border-white' : 'bg-transparent border-gray-700'}`}
          >
            <View className="flex-row items-center justify-center">
              <Ionicons
                name="cube-outline"
                size={18}
                color={activeTab === 'orders' ? '#111827' : '#d1d5db'}
                className={activeTab === 'orders' ? 'mr-1.5' : ''}
              />
              {activeTab === 'orders' ? (
                <Text className="text-[13px] font-extrabold text-gray-900">
                  Current Orders
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View
          layout={Layout.duration(240)}
          className={`${activeTab === 'payout' ? 'flex-[1.7]' : 'flex-[0.55]'} ml-1.5`}
        >
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setActiveTab('payout')}
            className={`rounded-xl py-2 px-2.5 border ${activeTab === 'payout' ? 'bg-white border-white' : 'bg-transparent border-gray-700'}`}
          >
            <View className="flex-row items-center justify-center">
              <Ionicons
                name="cash-outline"
                size={18}
                color={activeTab === 'payout' ? '#111827' : '#d1d5db'}
                className={activeTab === 'payout' ? 'mr-1.5' : ''}
              />
              {activeTab === 'payout' ? (
                <Text className="text-[13px] font-extrabold text-gray-900">
                  Delivery Earnings
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View
          layout={Layout.duration(240)}
          className={`${activeTab === 'payoutSoon' ? 'flex-[1.7]' : 'flex-[0.55]'} ml-1.5`}
        >
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setActiveTab('payoutSoon')}
            className={`rounded-xl py-2 px-2.5 border ${activeTab === 'payoutSoon' ? 'bg-white border-white' : 'bg-transparent border-gray-700'}`}
          >
            <View className="flex-row items-center justify-center">
              <Ionicons
                name="wallet-outline"
                size={18}
                color={activeTab === 'payoutSoon' ? '#111827' : '#d1d5db'}
                className={activeTab === 'payoutSoon' ? 'mr-1.5' : ''}
              />
              {activeTab === 'payoutSoon' ? (
                <Text className="text-[13px] font-extrabold text-gray-900">
                  Payout
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  );
}
