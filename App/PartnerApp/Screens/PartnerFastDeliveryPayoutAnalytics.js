import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  TextInput,
  Alert,
} from "react-native";
import Icon from "react-native-vector-icons/MaterialIcons";
import { useNavigation } from "@react-navigation/native";
import { useFocusEffect } from "@react-navigation/native";
import { loadPartnerMilk, collectionTotals, money } from "../../../App_Utils/Utils/milkCollections";

import Storage from "../../../App_Utils/Services/StorageService";
import { API } from "../../../App_Utils/Services/APIService";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import { resetToLogin } from "../../../App_Utils/Services/AuthNavigationService";
import { formatCustomerOrderId } from "../../../App_Utils/Utils/orderDisplayId";

const FAST_DELIVERY_PARTNER_PAYOUT_PER_ORDER = 50;
const LOCAL_TOP_NAV_HEIGHT = 82;

const DURATION_FILTERS = [
  { key: "TODAY", label: "Today" },
  { key: "TOMORROW", label: "Tomorrow" },
  { key: "WEEK", label: "Week" },
  { key: "MONTH", label: "Month" },
  { key: "YEAR", label: "Year" },
  { key: "ALL", label: "All" },
  { key: "CUSTOM", label: "Custom" },
];

const parseNumber = (value) => Number(value || 0);
const formatCurrency = (value) => `₹${parseNumber(value).toFixed(2)}`;
const formatApplicationId = (value, fallback = "Partner Not Applied for Payout") => {
  const id = String(value || "").trim();
  if (!id || id === "0" || id.toLowerCase().includes("not applied")) return fallback;
  return `#${id.slice(0, 5)}`;
};

const formatDateOnly = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString();
};

const formatDateTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
};

const safeParseOrderData = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const buildKitchenPayoutPartner = (rows = [], partnerId, partnerName) => {
  const users = [];

  rows.forEach((row) => {
    const userId = String(row?.userid || "NO_USER").trim();
    let user = users.find((item) => String(item?.userid || "") === userId);

    if (!user) {
      user = {
        userid: userId,
        username: row?.username || row?.name || "Client",
        name: row?.username || row?.name || "Client",
        mobile: row?.usermobile || row?.user_mobile || "",
        orders: [],
      };
      users.push(user);
    }

    user.orders.push({
      ...row,
      productorderid: row?.productorderid || row?.orderid,
      orderid: row?.orderid || row?.productorderid,
      isdailymilkuser: 4,
      order_type: "kitchen_order",
      type: "Food Delivery",
      orderdelivered: Number(row?.orderdelivered ?? 1),
      ordergrandtotal: parseNumber(row?.ordergrandtotal ?? row?.totalamount),
    });
  });

  if (!users.length) return null;

  return {
    mappedpartnerid: partnerId,
    partnername: partnerName || partnerId || "Partner",
    users,
  };
};

const isDeliveredOrder = (order) => {
  const status = String(order?.orderstatus || "").toLowerCase();
  return Boolean(order?.orderdelivered) || status.includes("delivered");
};

const getOrderPayoutAmount = (order) =>
  parseNumber(
    order?.partnerpaymentamount ??
      order?.partnerpayoutamount ??
      order?.orderpartnerpaymentamount ??
      order?.orderpayoutamount ??
      order?.payoutamount ??
      FAST_DELIVERY_PARTNER_PAYOUT_PER_ORDER
  );

const getPaymentMeta = (order) => {
  const totalPayout = getOrderPayoutAmount(order);
  const isPaid = String(order?.partnerpayoutpaid ?? "0") === "1";

  if (isPaid) {
    return {
      label: "Paid",
      icon: "paid",
      bg: "#ecfdf5",
      text: "#047857",
      border: "#a7f3d0",
      paidAmount: totalPayout,
      pendingAmount: 0,
    };
  }

  const applicationId = String(order?.partnerpayoutapplicationid || "").trim();
  const applicationStatus = String(
    order?.partnerpayoutapplicationstatus || ""
  ).trim();

  const normalizedId = applicationId.toLowerCase();
  const normalizedStatus = applicationStatus.toLowerCase();
  const hasApplied =
    (applicationId.length > 0 &&
      !normalizedId.includes("not applied") &&
      normalizedId !== "0") ||
    (applicationStatus.length > 0 &&
      !normalizedStatus.includes("not applied") &&
      normalizedStatus !== "0");

  if (hasApplied) {
    return {
      label: "Applied",
      icon: "assignment-turned-in",
      bg: "#eff6ff",
      text: "#1d4ed8",
      border: "#bfdbfe",
      paidAmount: 0,
      pendingAmount: totalPayout,
    };
  }

  return {
    label: "Not Applied",
    icon: "hourglass-top",
    bg: "#fefce8",
    text: "#a16207",
    border: "#fde68a",
    paidAmount: 0,
    pendingAmount: totalPayout,
  };
};

const normalizePartnerData = (partner, partnerId, partnerName) => {
  const users = Array.isArray(partner?.users)
    ? partner.users
        .map((user, userIndex) => {
          const orders = Array.isArray(user?.orders)
            ? user.orders
                .filter(isDeliveredOrder)
                .map((order) => {
                  const payoutAmount = getOrderPayoutAmount(order);
                  const paymentmeta = getPaymentMeta(order);
                  return {
                    ...order,
                    payoutamount: payoutAmount,
                    paidpayoutamount: paymentmeta.paidAmount,
                    pendingpayoutamount: paymentmeta.pendingAmount,
                    paymentmeta,
                  };
                })
            : [];

          if (!orders.length) {
            return null;
          }

          return {
            ...user,
            userid: user?.userid || `USER_${userIndex}`,
            username: user?.username || "Client",
            orders,
            userordercount: orders.length,
            usergrandtotal: orders.reduce(
              (sum, order) => sum + parseNumber(order?.ordergrandtotal),
              0
            ),
            payoutamount: orders.reduce(
              (sum, order) => sum + parseNumber(order?.payoutamount),
              0
            ),
            paidpayoutamount: orders.reduce(
              (sum, order) => sum + parseNumber(order?.paidpayoutamount),
              0
            ),
            pendingpayoutamount: orders.reduce(
              (sum, order) => sum + parseNumber(order?.pendingpayoutamount),
              0
            ),
          };
        })
        .filter(Boolean)
    : [];

  return {
    mappedpartnerid: partner?.mappedpartnerid || partnerId || "",
    partnername: partner?.partnername || partnerName || "Partner",
    users,
    totalusers: users.length,
    totalorders: users.reduce(
      (sum, user) => sum + parseNumber(user?.userordercount),
      0
    ),
    totalamount: users.reduce(
      (sum, user) => sum + parseNumber(user?.usergrandtotal),
      0
    ),
    totalpayout: users.reduce(
      (sum, user) => sum + parseNumber(user?.payoutamount),
      0
    ),
    paidpayoutamount: users.reduce(
      (sum, user) => sum + parseNumber(user?.paidpayoutamount),
      0
    ),
    pendingpayoutamount: users.reduce(
      (sum, user) => sum + parseNumber(user?.pendingpayoutamount),
      0
    ),
  };
};

const SummaryCard = ({ icon, label, value, tone = "default" }) => {
  const cardClass =
    tone === "success"
      ? "bg-emerald-50"
      : tone === "warning"
        ? "bg-amber-50"
        : tone === "primary"
          ? "bg-blue-50"
          : "bg-white";
  const iconWrapClass =
    tone === "success"
      ? "bg-emerald-100"
      : tone === "warning"
        ? "bg-amber-100"
        : tone === "primary"
          ? "bg-blue-100"
          : "bg-gray-100";
  const valueTextClass =
    tone === "success"
      ? "text-emerald-700"
      : tone === "warning"
        ? "text-amber-700"
        : tone === "primary"
          ? "text-blue-700"
          : "text-gray-900";
  const iconColor =
    tone === "success"
      ? "#047857"
      : tone === "warning"
        ? "#b45309"
        : tone === "primary"
          ? "#1d4ed8"
          : "#4b5563";

  return (
    <View className={`w-[48.5%] rounded-2xl px-3 py-3 mb-2.5 border border-gray-200 ${cardClass}`}>
      <View className={`w-[30px] h-[30px] rounded-full items-center justify-center mb-2 ${iconWrapClass}`}>
        <Icon name={icon} size={16} color={iconColor} />
      </View>
      <Text className="text-[11px] text-gray-500 font-bold">{label}</Text>
      <Text className={`text-lg font-black mt-1 ${valueTextClass}`}>{value}</Text>
    </View>
  );
};

const FilterBar = ({ selected, onChange }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    className="mb-3.5"
    contentContainerClassName="pr-2"
  >
    {DURATION_FILTERS.map((filter) => {
      const active = selected === filter.key;
      return (
        <TouchableOpacity
          key={filter.key}
          activeOpacity={0.85}
          onPress={() => onChange(filter.key)}
          className={`px-3.5 py-2.5 rounded-full border mr-2 ${active ? "bg-gray-900 border-gray-900" : "bg-white border-gray-200"}`}
        >
          <Text className={`text-xs font-extrabold ${active ? "text-white" : "text-gray-700"}`}>{filter.label}</Text>
        </TouchableOpacity>
      );
    })}
  </ScrollView>
);

const OrderRow = ({ order }) => {
  const items = safeParseOrderData(order?.orderdata);
  const payoutLabel = order?.paymentmeta?.label || "Not Applied";
  const payoutBadgeClass =
    payoutLabel === "Paid"
      ? "border-emerald-300 bg-emerald-50"
      : payoutLabel === "Applied"
        ? "border-blue-300 bg-blue-50"
        : "border-amber-300 bg-amber-50";
  const payoutTextClass =
    payoutLabel === "Paid"
      ? "text-emerald-700"
      : payoutLabel === "Applied"
        ? "text-blue-700"
        : "text-amber-700";

  return (
    <View className="bg-slate-50 rounded-xl border border-gray-200 p-3 mt-2.5">
      <View className="flex-row justify-between items-start mb-2.5">
        <View className="flex-1 pr-2.5">
          <Text className="text-[13px] font-black text-gray-900">
            {formatCustomerOrderId(order, { emptyValue: "-" })}
          </Text>
          <Text className="text-[11px] text-gray-500 mt-1">
            Delivered on {formatDateTime(order?.orderdeliveredtime || order?.ordertime)}
          </Text>
        </View>
        <View className={`rounded-full border px-2.5 py-1.5 ${payoutBadgeClass}`}>
          <Text className={`text-[11px] font-extrabold ${payoutTextClass}`}>{payoutLabel}</Text>
        </View>
      </View>

      <View className="flex-row flex-wrap mb-1">
        <View className="w-1/3 mb-2">
          <Text className="text-[10px] text-gray-400 font-bold">Order Value</Text>
          <Text className="text-[13px] text-gray-900 font-extrabold mt-0.5">
            {formatCurrency(order?.ordergrandtotal)}
          </Text>
        </View>
        <View className="w-1/3 mb-2">
          <Text className="text-[10px] text-gray-400 font-bold">Payable</Text>
          <Text className="text-[13px] text-gray-900 font-extrabold mt-0.5">
            {formatCurrency(order?.payoutamount)}
          </Text>
        </View>
        <View className="w-1/3 mb-2">
          <Text className="text-[10px] text-gray-400 font-bold">Pending</Text>
          <Text className="text-[13px] text-amber-700 font-extrabold mt-0.5">
            {formatCurrency(order?.pendingpayoutamount)}
          </Text>
        </View>
      </View>

      <View className="border-t border-gray-200 pt-2.5 mt-1">
        <Text className="text-[10px] text-gray-400 font-bold">
          Payout Application
        </Text>
        <Text className="text-xs text-gray-900 font-bold mt-1">
          {order?.partnerpayoutapplicationstatus || "Partner Not Applied for Payout"}
        </Text>
        <Text className="text-[11px] text-gray-500 mt-0.5">
          {formatApplicationId(order?.partnerpayoutapplicationid)}
        </Text>
      </View>

      <View className="mt-2.5">
        <Text className="text-[10px] text-gray-400 font-bold">
          Delivery Address
        </Text>
        <Text className="text-xs text-gray-700 mt-1 leading-[18px]">
          {[
            order?.deliveryaddress,
            order?.deliverycity,
            order?.deliverystate,
            order?.deliverypincode,
          ]
            .filter(Boolean)
            .join(", ") || "-"}
        </Text>
      </View>

      {items.length ? (
        <View className="mt-2.5">
          <Text className="text-[10px] text-gray-400 font-bold">Order Items</Text>
          {items.map((item, index) => (
            <View
              key={`${order?.productorderid || "ORDER"}_${index}`}
              className="mt-2 bg-white rounded-xl border border-gray-200 px-2.5 py-2"
            >
              <Text className="text-xs text-gray-900 font-extrabold">
                {item?.productname || item?.variantname || "Product"}
              </Text>
              <Text className="text-[11px] text-gray-500 mt-0.5">
                Qty: {parseNumber(item?.orderquantity || 0)} | Price: {formatCurrency(item?.price || 0)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View className="mt-2.5">
        <Text className="text-[10px] text-gray-400 font-bold">Order Date</Text>
        <Text className="text-xs text-gray-700 mt-1">
          {formatDateOnly(order?.orderdate || order?.ordertime)}
        </Text>
      </View>
    </View>
  );
};

const ClientCard = ({ user, expanded, onToggle }) => (
  <View className="bg-white rounded-[18px] border border-gray-200 p-3.5 mb-3">
    <TouchableOpacity activeOpacity={0.8} onPress={onToggle}>
      <View className="flex-row items-center">
        <View className="w-[42px] h-[42px] rounded-[14px] bg-blue-50 items-center justify-center mr-3">
          <Icon name="person" size={20} color="#2563eb" />
        </View>
        <View className="flex-1">
          <Text className="text-[15px] text-gray-900 font-black">
            {user?.username || "Client"}
          </Text>
          <Text className="text-xs text-gray-500 mt-1">
            {user?.userordercount || 0} delivered orders
          </Text>
        </View>
        <Icon
          name={expanded ? "keyboard-arrow-up" : "keyboard-arrow-down"}
          size={22}
          color="#6b7280"
        />
      </View>
    </TouchableOpacity>

    <View className="flex-row flex-wrap mt-3 pt-3 border-t border-slate-100">
      <View className="w-1/4">
        <Text className="text-[10px] text-gray-400 font-bold">Orders</Text>
        <Text className="text-[13px] text-gray-900 font-extrabold mt-1">
          {user?.userordercount || 0}
        </Text>
      </View>
      <View className="w-1/4">
        <Text className="text-[10px] text-gray-400 font-bold">Payable</Text>
        <Text className="text-[13px] text-gray-900 font-extrabold mt-1">
          {formatCurrency(user?.payoutamount)}
        </Text>
      </View>
      <View className="w-1/4">
        <Text className="text-[10px] text-gray-400 font-bold">Paid</Text>
        <Text className="text-[13px] text-emerald-700 font-extrabold mt-1">
          {formatCurrency(user?.paidpayoutamount)}
        </Text>
      </View>
      <View className="w-1/4">
        <Text className="text-[10px] text-gray-400 font-bold">Pending</Text>
        <Text className="text-[13px] text-amber-700 font-extrabold mt-1">
          {formatCurrency(user?.pendingpayoutamount)}
        </Text>
      </View>
    </View>

    {expanded ? (
      <View className="mt-0.5">
        {user?.orders?.map((order, index) => (
          <OrderRow
            key={`${order?.productorderid || "ORDER"}_${index}`}
            order={order}
          />
        ))}
      </View>
    ) : null}
  </View>
);

const PartnerFastDeliveryPayoutAnalytics = ({
  fixedTopOffset = 0,
  partnerid,
  partnername,
  walletBalance,
  online,
  onRefreshNavbar,
  onLogoutNavbar,
}) => {
  const { setLoading } = useLoading();
  const navigation = useNavigation();
  const [filterType, setFilterType] = useState("TODAY");
  const [pendingFilterType, setPendingFilterType] = useState("TODAY");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [partnerProfile, setPartnerProfile] = useState(null);
  const [rawPartner, setRawPartner] = useState(null);
  const [expandedUsers, setExpandedUsers] = useState({});
  const isFetchingRef = useRef(false);
  const filterDebounceRef = useRef(null);

  const partnerId = partnerid || partnerProfile?.transid || "";
  const [milk, setMilk] = useState(null);
  const [milkRefresh, setMilkRefresh] = useState(0);
  useFocusEffect(useCallback(() => {
    let current = true;
    setMilk(null);
    if (partnerId) {
      loadPartnerMilk(API, partnerId).then(rows => {
        if (current) setMilk(collectionTotals(rows));
      }).catch(() => {
        if (current) setMilk({ totalRevenue: null });
      });
    }
    return () => { current = false; };
  }, [partnerId, milkRefresh]));
  const partnerName =
    partnername || partnerProfile?.name || partnerProfile?.username || "Partner";

  const normalizedPartner = useMemo(
    () => normalizePartnerData(rawPartner, partnerId, partnerName),
    [partnerId, partnerName, rawPartner]
  );

  const summary = useMemo(
    () => ({
      deliveredorders: normalizedPartner?.totalorders || 0,
      totalclients: normalizedPartner?.totalusers || 0,
      totalpayout: normalizedPartner?.totalpayout || 0,
      paidpayoutamount: normalizedPartner?.paidpayoutamount || 0,
      pendingpayoutamount: normalizedPartner?.pendingpayoutamount || 0,
      deliveredamount: normalizedPartner?.totalamount || 0,
    }),
    [normalizedPartner]
  );

  const loadPartnerProfile = useCallback(async () => {
    const storedData = await Storage.getData("DATA");
    setPartnerProfile(storedData || null);
  }, []);

  useEffect(() => {
    loadPartnerProfile();
  }, [loadPartnerProfile]);

  useEffect(() => {
    if (filterDebounceRef.current) {
      clearTimeout(filterDebounceRef.current);
    }

    filterDebounceRef.current = setTimeout(() => {
      setFilterType(pendingFilterType);
    }, 250);

    return () => {
      if (filterDebounceRef.current) {
        clearTimeout(filterDebounceRef.current);
      }
    };
  }, [pendingFilterType]);

  useEffect(() => {
    if (filterType !== "CUSTOM") {
      setFromDate("");
      setToDate("");
    }
  }, [filterType]);

  useEffect(() => {
    const defaults = {};
    (normalizedPartner?.users || []).forEach((user, index) => {
      if (index === 0) {
        defaults[user.userid] = true;
      }
    });
    setExpandedUsers(defaults);
  }, [normalizedPartner]);

  const buildUrl = useCallback(() => {
    const params = new URLSearchParams();
    params.append("orderType", "FASTDELIVERY");
    params.append("filterType", filterType);
    if (partnerId) {
      params.append("mappedPartnerId", partnerId);
    }
    if (filterType === "CUSTOM") {
      if (fromDate) params.append("fromDate", fromDate);
      if (toDate) params.append("toDate", toDate);
    }
    return `ProductOrder/PayoutOrdersDashboard?${params.toString()}`;
  }, [filterType, fromDate, partnerId, toDate]);

  const buildKitchenPayoutUrl = useCallback(() => {
    const params = new URLSearchParams();
    params.append("payout", "1");
    params.append("filterType", filterType);
    if (partnerId) {
      params.append("mappedpartnerid", partnerId);
    }
    if (filterType === "CUSTOM") {
      if (fromDate) params.append("fromDate", fromDate);
      if (toDate) params.append("toDate", toDate);
    }
    return `DearKitchen/Orders?${params.toString()}`;
  }, [filterType, fromDate, partnerId, toDate]);

  const fetchAnalytics = useCallback(
    async (showLoader = true) => {
      if (!partnerId) {
        setRefreshing(false);
        return;
      }

      if (filterType === "CUSTOM" && (!fromDate || !toDate)) {
        setRawPartner(null);
        setRefreshing(false);
        return;
      }

      if (isFetchingRef.current) {
        return;
      }

      try {
        isFetchingRef.current = true;
        if (showLoader) {
          setLoading(true, "Fetching payout analytics...");
        }

        const [response, kitchenResponse] = await Promise.all([
          API.GET(buildUrl()),
          API.GET(buildKitchenPayoutUrl()),
        ]);
        console.log("Partner payout analytics response", buildUrl());
        const partners = Array.isArray(response?.partners) ? response.partners : [];
        const matchedPartner =
          partners.find(
            (partner) =>
              String(partner?.mappedpartnerid || "") === String(partnerId)
          ) || null;
        const kitchenPartner = buildKitchenPayoutPartner(
          kitchenResponse?.Response || [],
          partnerId,
          partnerName
        );

        setRawPartner({
          ...(matchedPartner || {}),
          mappedpartnerid: matchedPartner?.mappedpartnerid || partnerId,
          partnername: matchedPartner?.partnername || partnerName,
          users: [
            ...((matchedPartner && Array.isArray(matchedPartner?.users)) ? matchedPartner.users : []),
            ...((kitchenPartner && Array.isArray(kitchenPartner?.users)) ? kitchenPartner.users : []),
          ],
        });
      } catch (error) {
        console.log("Partner payout analytics error", error);
        setRawPartner(null);
      } finally {
        isFetchingRef.current = false;
        if (showLoader) {
          setLoading(false);
        }
        setRefreshing(false);
      }
    },
    [buildKitchenPayoutUrl, buildUrl, filterType, fromDate, partnerId, partnerName, toDate]
  );

  useEffect(() => {
    if (!partnerId) return;
    if (filterType === "CUSTOM") return;
    fetchAnalytics(true);
  }, [fetchAnalytics, filterType, partnerId]);

  const onRefresh = useCallback(async () => {
    setMilkRefresh(value => value + 1);
    setRefreshing(true);
    await fetchAnalytics(false);
  }, [fetchAnalytics]);

  const usingParentNavbar = fixedTopOffset > 0;
  const contentTopPadding = usingParentNavbar ? fixedTopOffset : LOCAL_TOP_NAV_HEIGHT + 10;
  const navbarWallet = Number.isFinite(Number(walletBalance))
    ? Number(walletBalance)
    : summary.pendingpayoutamount || 0;
  const onlineValue = typeof online === "boolean" ? online : false;

  const handleNavbarRefresh = async () => {
    if (typeof onRefreshNavbar === "function") {
      await onRefreshNavbar();
      return;
    }
    await onRefresh();
  };

  const handleNavbarLogout = () => {
    if (typeof onLogoutNavbar === "function") {
      onLogoutNavbar();
      return;
    }
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          style: "destructive",
          onPress: async () => {
            await Storage.removeData("USER");
            await Storage.removeData("ROLE");
            await Storage.removeData("DATA");
            resetToLogin(navigation);
          },
        },
      ]
    );
  };

  const toggleUser = useCallback((userId) => {
    setExpandedUsers((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  }, []);

  return (
    <View className="flex-1 bg-slate-50">
      {!usingParentNavbar && (
        <View className="absolute top-0 left-0 right-0 z-20 bg-white border-b border-gray-200 px-3 py-1.5 min-h-[82px]">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-2">
              <Text className="text-[14px] font-extrabold text-gray-900" numberOfLines={1}>
                {partnerName}
              </Text>
              <View className="flex-row items-center mt-1">
                <View className="border border-gray-200 bg-gray-50 rounded-full px-1.5 py-0.5 mr-1.5">
                  <Text className="text-[10px] font-bold text-gray-500" numberOfLines={1}>
                    ID: {partnerId || "N/A"}
                  </Text>
                </View>
                <View
                  className={`rounded-full px-1.5 py-0.5 border ${onlineValue ? "border-green-200 bg-green-50" : "border-gray-200 bg-gray-50"}`}
                >
                  <Text className={`text-[10px] font-bold ${onlineValue ? "text-green-700" : "text-gray-500"}`}>
                    {onlineValue ? "Online" : "Offline"}
                  </Text>
                </View>
              </View>
            </View>
            <View className="items-end">
              <View className="flex-row items-center bg-blue-50 border border-blue-200 rounded-lg px-1.5 py-0.5">
                <Icon name="account-balance-wallet" size={12} color="#1d4ed8" />
                <Text className="text-[11px] font-extrabold text-blue-900 ml-1">
                  {formatCurrency(navbarWallet)}
                </Text>
              </View>
              <View className="flex-row items-center mt-1">
                <TouchableOpacity
                  onPress={handleNavbarRefresh}
                  className="bg-gray-100 rounded-full p-1.5 mx-1"
                >
                  <Icon name="refresh" size={16} color="#374151" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleNavbarLogout}
                  className="bg-red-50 border border-red-200 rounded-full p-1.5 mx-1"
                >
                  <Icon name="logout" size={16} color="#dc2626" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      )}

      <ScrollView
        className="flex-1 bg-slate-50"
        contentContainerClassName="px-3.5 pb-28"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            progressViewOffset={contentTopPadding}
          />
        }
      >
      <View className="h-[88px]" />
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => navigation.navigate('DailyMilkActiveBookingScreen')}
        className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 mb-3">
        <Text className="text-sm font-bold text-blue-900">Milk payments · All assigned bookings  ›</Text>
        <Text className="text-base font-bold text-blue-900 mt-1">
          {!milk ? "Checking payments…" : milk.totalRevenue == null ? "Balance unavailable" :
            money(milk.totalRevenue - milk.pendingPayment) + " paid  •  " + money(milk.pendingPayment) + " due"}
        </Text>
        <Text className="text-xs text-blue-800 mt-1">Customer payments are separate from your delivery earnings.</Text>
      </TouchableOpacity>
      <View className="bg-emerald-50 rounded-[18px] border border-emerald-200 p-3.5 mb-3.5">
        <Text className="text-xs text-emerald-700 font-extrabold">
          Per fast delivery order
        </Text>
        <Text className="text-[26px] text-emerald-900 font-black mt-1">
          {formatCurrency(FAST_DELIVERY_PARTNER_PAYOUT_PER_ORDER)}
        </Text>
      </View>

      <FilterBar selected={pendingFilterType} onChange={setPendingFilterType} />

      {filterType === "CUSTOM" ? (
        <View className="bg-white rounded-[18px] border border-gray-200 p-3.5 mb-3.5">
          <Text className="text-sm font-black text-gray-900 mb-2.5">
            Custom Range
          </Text>
          <TextInput
            value={fromDate}
            onChangeText={setFromDate}
            placeholder="From Date (YYYY-MM-DD)"
            placeholderTextColor="#9ca3af"
            className="border border-gray-300 rounded-xl px-3 py-2.5 text-gray-900 mb-2.5"
          />
          <TextInput
            value={toDate}
            onChangeText={setToDate}
            placeholder="To Date (YYYY-MM-DD)"
            placeholderTextColor="#9ca3af"
            className="border border-gray-300 rounded-xl px-3 py-2.5 text-gray-900"
          />
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => fetchAnalytics(true)}
            className="mt-3 bg-gray-900 rounded-xl items-center py-3"
          >
            <Text className="text-white text-[13px] font-extrabold">
              Apply Range
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View className="flex-row justify-between flex-wrap mb-2">
        <SummaryCard
          icon="local-shipping"
          label="Delivered Orders"
          value={summary.deliveredorders}
          tone="primary"
        />
        <SummaryCard icon="people" label="Clients" value={summary.totalclients} />
        <SummaryCard
          icon="payments"
          label="Total Payable"
          value={formatCurrency(summary.totalpayout)}
          tone="primary"
        />
        <SummaryCard
          icon="paid"
          label="Paid Amount"
          value={formatCurrency(summary.paidpayoutamount)}
          tone="success"
        />
        <SummaryCard
          icon="hourglass-top"
          label="Pending Amount"
          value={formatCurrency(summary.pendingpayoutamount)}
          tone="warning"
        />
        <SummaryCard
          icon="receipt-long"
          label="Delivered Value"
          value={formatCurrency(summary.deliveredamount)}
        />
      </View>

      <View className="mb-2.5">
        <Text className="text-base font-black text-gray-900 mb-2.5">
          Client-wise Orders
        </Text>

        {normalizedPartner?.users?.length ? (
          normalizedPartner.users.map((user) => (
            <ClientCard
              key={user.userid}
              user={user}
              expanded={Boolean(expandedUsers[user.userid])}
              onToggle={() => toggleUser(user.userid)}
            />
          ))
        ) : (
          <View className="bg-white rounded-[18px] border border-gray-200 py-7 px-4 items-center">
            <Icon name="inventory-2" size={28} color="#9ca3af" />
            <Text className="text-[15px] font-extrabold text-gray-900 mt-2.5">
              No delivered orders found
            </Text>
            <Text className="text-xs text-gray-500 mt-1.5 text-center leading-[18px]">
              This section will show your delivered fast-delivery orders and payout analytics for the selected filter.
            </Text>
          </View>
        )}
      </View>
      </ScrollView>
    </View>
  );
};

export default PartnerFastDeliveryPayoutAnalytics;
