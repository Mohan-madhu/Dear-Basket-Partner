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

import Storage from "../../../App_Utils/Services/StorageService";
import { API } from "../../../App_Utils/Services/APIService";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";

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
  const palette =
    tone === "success"
      ? { bg: "#ecfdf5", text: "#047857", iconBg: "#d1fae5", icon: "#047857" }
      : tone === "warning"
        ? { bg: "#fffbeb", text: "#b45309", iconBg: "#fef3c7", icon: "#b45309" }
        : tone === "primary"
          ? { bg: "#eff6ff", text: "#1d4ed8", iconBg: "#dbeafe", icon: "#1d4ed8" }
          : { bg: "#ffffff", text: "#111827", iconBg: "#f3f4f6", icon: "#4b5563" };

  return (
    <View
      style={{
        width: "48.5%",
        backgroundColor: palette.bg,
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 12,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: "#e5e7eb",
      }}
    >
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 999,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: palette.iconBg,
          marginBottom: 8,
        }}
      >
        <Icon name={icon} size={16} color={palette.icon} />
      </View>
      <Text style={{ fontSize: 11, color: "#6b7280", fontWeight: "700" }}>
        {label}
      </Text>
      <Text
        style={{
          fontSize: 18,
          color: palette.text,
          fontWeight: "900",
          marginTop: 4,
        }}
      >
        {value}
      </Text>
    </View>
  );
};

const FilterBar = ({ selected, onChange }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={{ marginBottom: 14 }}
    contentContainerStyle={{ paddingRight: 8 }}
  >
    {DURATION_FILTERS.map((filter) => {
      const active = selected === filter.key;
      return (
        <TouchableOpacity
          key={filter.key}
          activeOpacity={0.85}
          onPress={() => onChange(filter.key)}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 999,
            backgroundColor: active ? "#111827" : "#ffffff",
            borderWidth: 1,
            borderColor: active ? "#111827" : "#e5e7eb",
            marginRight: 8,
          }}
        >
          <Text
            style={{
              color: active ? "#ffffff" : "#374151",
              fontSize: 12,
              fontWeight: "800",
            }}
          >
            {filter.label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </ScrollView>
);

const OrderRow = ({ order }) => {
  const items = safeParseOrderData(order?.orderdata);

  return (
    <View
      style={{
        backgroundColor: "#f8fafc",
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        padding: 12,
        marginTop: 10,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 10,
          gap: 10,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, fontWeight: "900", color: "#111827" }}>
            {order?.productorderid || "-"}
          </Text>
          <Text style={{ fontSize: 11, color: "#6b7280", marginTop: 3 }}>
            Delivered on {formatDateTime(order?.orderdeliveredtime || order?.ordertime)}
          </Text>
        </View>
        <View
          style={{
            borderRadius: 999,
            borderWidth: 1,
            borderColor: order?.paymentmeta?.border,
            backgroundColor: order?.paymentmeta?.bg,
            paddingHorizontal: 10,
            paddingVertical: 6,
          }}
        >
          <Text
            style={{
              fontSize: 11,
              color: order?.paymentmeta?.text,
              fontWeight: "800",
            }}
          >
            {order?.paymentmeta?.label || "Not Applied"}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 4 }}>
        <View style={{ width: "33.33%", marginBottom: 8 }}>
          <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>Order Value</Text>
          <Text style={{ fontSize: 13, color: "#111827", fontWeight: "800", marginTop: 2 }}>
            {formatCurrency(order?.ordergrandtotal)}
          </Text>
        </View>
        <View style={{ width: "33.33%", marginBottom: 8 }}>
          <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>Payable</Text>
          <Text style={{ fontSize: 13, color: "#111827", fontWeight: "800", marginTop: 2 }}>
            {formatCurrency(order?.payoutamount)}
          </Text>
        </View>
        <View style={{ width: "33.33%", marginBottom: 8 }}>
          <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>Pending</Text>
          <Text style={{ fontSize: 13, color: "#b45309", fontWeight: "800", marginTop: 2 }}>
            {formatCurrency(order?.pendingpayoutamount)}
          </Text>
        </View>
      </View>

      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: "#e5e7eb",
          paddingTop: 10,
          marginTop: 4,
        }}
      >
        <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>
          Payout Application
        </Text>
        <Text style={{ fontSize: 12, color: "#111827", fontWeight: "700", marginTop: 3 }}>
          {order?.partnerpayoutapplicationstatus || "Partner Not Applied for Payout"}
        </Text>
        <Text style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>
          {formatApplicationId(order?.partnerpayoutapplicationid)}
        </Text>
      </View>

      <View style={{ marginTop: 10 }}>
        <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>
          Delivery Address
        </Text>
        <Text style={{ fontSize: 12, color: "#374151", marginTop: 3, lineHeight: 18 }}>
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
        <View style={{ marginTop: 10 }}>
          <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>Order Items</Text>
          {items.map((item, index) => (
            <View
              key={`${order?.productorderid || "ORDER"}_${index}`}
              style={{
                marginTop: 8,
                backgroundColor: "#ffffff",
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#e5e7eb",
                paddingHorizontal: 10,
                paddingVertical: 9,
              }}
            >
              <Text style={{ fontSize: 12, color: "#111827", fontWeight: "800" }}>
                {item?.productname || item?.variantname || "Product"}
              </Text>
              <Text style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>
                Qty: {parseNumber(item?.orderquantity || 0)} | Price: {formatCurrency(item?.price || 0)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ marginTop: 10 }}>
        <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>Order Date</Text>
        <Text style={{ fontSize: 12, color: "#374151", marginTop: 3 }}>
          {formatDateOnly(order?.orderdate || order?.ordertime)}
        </Text>
      </View>
    </View>
  );
};

const ClientCard = ({ user, expanded, onToggle }) => (
  <View
    style={{
      backgroundColor: "#ffffff",
      borderRadius: 18,
      borderWidth: 1,
      borderColor: "#e5e7eb",
      padding: 14,
      marginBottom: 12,
    }}
  >
    <TouchableOpacity activeOpacity={0.8} onPress={onToggle}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            backgroundColor: "#eff6ff",
            alignItems: "center",
            justifyContent: "center",
            marginRight: 12,
          }}
        >
          <Icon name="person" size={20} color="#2563eb" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, color: "#111827", fontWeight: "900" }}>
            {user?.username || "Client"}
          </Text>
          <Text style={{ fontSize: 12, color: "#6b7280", marginTop: 3 }}>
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

    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "#f1f5f9",
      }}
    >
      <View style={{ width: "25%" }}>
        <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>Orders</Text>
        <Text style={{ fontSize: 13, color: "#111827", fontWeight: "800", marginTop: 3 }}>
          {user?.userordercount || 0}
        </Text>
      </View>
      <View style={{ width: "25%" }}>
        <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>Payable</Text>
        <Text style={{ fontSize: 13, color: "#111827", fontWeight: "800", marginTop: 3 }}>
          {formatCurrency(user?.payoutamount)}
        </Text>
      </View>
      <View style={{ width: "25%" }}>
        <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>Paid</Text>
        <Text style={{ fontSize: 13, color: "#047857", fontWeight: "800", marginTop: 3 }}>
          {formatCurrency(user?.paidpayoutamount)}
        </Text>
      </View>
      <View style={{ width: "25%" }}>
        <Text style={{ fontSize: 10, color: "#9ca3af", fontWeight: "700" }}>Pending</Text>
        <Text style={{ fontSize: 13, color: "#b45309", fontWeight: "800", marginTop: 3 }}>
          {formatCurrency(user?.pendingpayoutamount)}
        </Text>
      </View>
    </View>

    {expanded ? (
      <View style={{ marginTop: 2 }}>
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
    return `ProductOrder/GroceryOrdersDashboard?${params.toString()}`;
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

        const response = await API.GET(buildUrl());
        const partners = Array.isArray(response?.partners) ? response.partners : [];
        const matchedPartner =
          partners.find(
            (partner) =>
              String(partner?.mappedpartnerid || "") === String(partnerId)
          ) || null;

        setRawPartner(matchedPartner);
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
    [buildUrl, filterType, fromDate, partnerId, toDate]
  );

  useEffect(() => {
    if (!partnerId) return;
    if (filterType === "CUSTOM") return;
    fetchAnalytics(true);
  }, [fetchAnalytics, filterType, partnerId]);

  const onRefresh = useCallback(async () => {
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
            navigation.navigate("Login");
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
    <View style={{ flex: 1, backgroundColor: "#f8fafc" }}>
      {!usingParentNavbar && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 20,
            backgroundColor: "#ffffff",
            borderBottomWidth: 1,
            borderBottomColor: "#e5e7eb",
            paddingHorizontal: 12,
            paddingTop: 6,
            paddingBottom: 6,
            minHeight: LOCAL_TOP_NAV_HEIGHT,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontSize: 14, fontWeight: "800", color: "#111827" }} numberOfLines={1}>
                {partnerName}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#e5e7eb",
                    backgroundColor: "#f9fafb",
                    borderRadius: 999,
                    paddingHorizontal: 7,
                    paddingVertical: 2,
                    marginRight: 5,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: "700", color: "#6b7280" }} numberOfLines={1}>
                    ID: {partnerId || "N/A"}
                  </Text>
                </View>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: onlineValue ? "#bbf7d0" : "#e5e7eb",
                    backgroundColor: onlineValue ? "#f0fdf4" : "#f9fafb",
                    borderRadius: 999,
                    paddingHorizontal: 7,
                    paddingVertical: 2,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: "700", color: onlineValue ? "#15803d" : "#6b7280" }}>
                    {onlineValue ? "Online" : "Offline"}
                  </Text>
                </View>
              </View>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: "#eff6ff",
                  borderWidth: 1,
                  borderColor: "#bfdbfe",
                  borderRadius: 8,
                  paddingHorizontal: 7,
                  paddingVertical: 3,
                }}
              >
                <Icon name="account-balance-wallet" size={12} color="#1d4ed8" />
                <Text style={{ fontSize: 11, fontWeight: "800", color: "#1e3a8a", marginLeft: 3 }}>
                  {formatCurrency(navbarWallet)}
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", marginTop: 5 }}>
                <TouchableOpacity
                  onPress={handleNavbarRefresh}
                  style={{ backgroundColor: "#f3f4f6", borderRadius: 999, padding: 6, marginHorizontal: 4 }}
                >
                  <Icon name="refresh" size={16} color="#374151" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleNavbarLogout}
                  style={{
                    backgroundColor: "#fef2f2",
                    borderRadius: 999,
                    padding: 6,
                    marginHorizontal: 4,
                    borderWidth: 1,
                    borderColor: "#fecaca",
                  }}
                >
                  <Icon name="logout" size={16} color="#dc2626" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      )}

      <ScrollView
        style={{ flex: 1, backgroundColor: "#f8fafc" }}
        contentContainerStyle={{ padding: 14, paddingTop: contentTopPadding, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            progressViewOffset={contentTopPadding}
          />
        }
      >
      {/* <View style={{ marginBottom: 14 }}>
        
        <Text style={{ fontSize: 13, color: "#6b7280", marginTop: 6, lineHeight: 18 }}>
          Delivered fast-delivery orders for {partnerName} only.
        </Text>
      </View> */}

      <View
        style={{
          backgroundColor: "#ecfdf5",
          borderRadius: 18,
          borderWidth: 1,
          borderColor: "#a7f3d0",
          padding: 14,
          marginBottom: 14,
        }}
      >
        <Text style={{ fontSize: 12, color: "#047857", fontWeight: "800" }}>
          Per delivered order
        </Text>
        <Text style={{ fontSize: 26, color: "#065f46", fontWeight: "900", marginTop: 4 }}>
          {formatCurrency(FAST_DELIVERY_PARTNER_PAYOUT_PER_ORDER)}
        </Text>
      </View>

      <FilterBar selected={pendingFilterType} onChange={setPendingFilterType} />

      {filterType === "CUSTOM" ? (
        <View
          style={{
            backgroundColor: "#ffffff",
            borderRadius: 18,
            borderWidth: 1,
            borderColor: "#e5e7eb",
            padding: 14,
            marginBottom: 14,
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: "900", color: "#111827", marginBottom: 10 }}>
            Custom Range
          </Text>
          <TextInput
            value={fromDate}
            onChangeText={setFromDate}
            placeholder="From Date (YYYY-MM-DD)"
            placeholderTextColor="#9ca3af"
            style={{
              borderWidth: 1,
              borderColor: "#d1d5db",
              borderRadius: 12,
              paddingHorizontal: 12,
              paddingVertical: 10,
              color: "#111827",
              marginBottom: 10,
            }}
          />
          <TextInput
            value={toDate}
            onChangeText={setToDate}
            placeholder="To Date (YYYY-MM-DD)"
            placeholderTextColor="#9ca3af"
            style={{
              borderWidth: 1,
              borderColor: "#d1d5db",
              borderRadius: 12,
              paddingHorizontal: 12,
              paddingVertical: 10,
              color: "#111827",
            }}
          />
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => fetchAnalytics(true)}
            style={{
              marginTop: 12,
              backgroundColor: "#111827",
              borderRadius: 12,
              alignItems: "center",
              paddingVertical: 12,
            }}
          >
            <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "800" }}>
              Apply Range
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          flexWrap: "wrap",
          marginBottom: 8,
        }}
      >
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

      <View style={{ marginBottom: 10 }}>
        <Text style={{ fontSize: 16, fontWeight: "900", color: "#111827", marginBottom: 10 }}>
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
          <View
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 18,
              borderWidth: 1,
              borderColor: "#e5e7eb",
              paddingVertical: 28,
              paddingHorizontal: 16,
              alignItems: "center",
            }}
          >
            <Icon name="inventory-2" size={28} color="#9ca3af" />
            <Text style={{ fontSize: 15, fontWeight: "800", color: "#111827", marginTop: 10 }}>
              No delivered orders found
            </Text>
            <Text
              style={{
                fontSize: 12,
                color: "#6b7280",
                marginTop: 6,
                textAlign: "center",
                lineHeight: 18,
              }}
            >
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
