import { loadDashboard } from "../../../App_Utils/Utils/partnerMilkDashboard";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import Icon from "react-native-vector-icons/MaterialIcons";
import { isDailyMilkCancelled } from "../../../App_Utils/Utils/dailyMilkCancellation";
import { getBottleCounts, getBottleLabel } from "../../../App_Utils/Utils/dailyMilkBottles";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import { API } from "../../../App_Utils/Services/APIService";
import Storage from "../../../App_Utils/Services/StorageService";

const formatDate = (dateString) => {
  if (!dateString) return "N/A";
  try {
    return new Date(dateString).toLocaleDateString();
  } catch {
    return dateString;
  }
};

const toISODate = (date) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const litresText = (value) => `${Number(value || 0).toFixed(2)}L`;
const amountText = (value) => `₹${Number(value || 0).toFixed(2)}`;
const toNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const getRegularQty = (row) => toNumber(row?.regular_quantity ?? row?.quantity);
const getExtraQty = (row) => toNumber(row?.extra_quantity ?? row?.extra);
const getPregnancyQty = (row) => toNumber(row?.pregnancy_quantity);
const getCancelledQty = (row) => toNumber(row?.cancelled_quantity);
const isCancelledRow = (row) => isDailyMilkCancelled(row?.cancelled) || getCancelledQty(row) > 0;
const hasExtraQty = (row) => getExtraQty(row) > 0;
const hasPregnancyQty = (row) => getPregnancyQty(row) > 0;
const hasRegularQty = (row) => getRegularQty(row) > 0;

const getTotalQty = (row) => {
  const total = toNumber(row?.total_quantity);
  if (total > 0 || getCancelledQty(row) > 0 || isDailyMilkCancelled(row?.cancelled)) {
    return total;
  }
  return getRegularQty(row) + getExtraQty(row) + getPregnancyQty(row);
};

const getUnitPrice = (row) => {
  if (row.unitPrice != null) return row.unitPrice;
  const regularQty = getRegularQty(row);
  const amount = toNumber(row?.amount);
  return regularQty > 0 ? amount / regularQty : 0;
};

const getEffectiveAmount = (row) => getUnitPrice(row) * getTotalQty(row);

const getQtyByFilter = (row, filterType) => {
  if (filterType === "daily") return isCancelledRow(row) ? 0 : getRegularQty(row);
  if (filterType === "extra") return isCancelledRow(row) ? 0 : getExtraQty(row);
  if (filterType === "pregnancy") return isCancelledRow(row) ? 0 : getPregnancyQty(row);
  if (filterType === "cancelled") return getCancelledQty(row);
  return getTotalQty(row);
};

const getAmountByFilter = (row, filterType) => {
  if (isCancelledRow(row) && filterType !== "cancelled") return 0;
  if (filterType === "pregnancy") return 0;
  if (filterType === "all") {
    return getUnitPrice(row) * (getRegularQty(row) + getExtraQty(row));
  }
  return getUnitPrice(row) * getQtyByFilter(row, filterType);
};

const getDateRangeByType = (type) => {
  const today = new Date();
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const yesterday = new Date(base);
  yesterday.setDate(base.getDate() - 1);
  const tomorrow = new Date(base);
  tomorrow.setDate(base.getDate() + 1);
  const next2 = new Date(base);
  next2.setDate(base.getDate() + 2);
  const last7Start = new Date(base);
  last7Start.setDate(base.getDate() - 6);

  switch (type) {
    case "yesterday":
      return { from: toISODate(yesterday), to: toISODate(yesterday), label: "Yesterday" };
    case "today":
      return { from: toISODate(base), to: toISODate(base), label: "Today" };
    case "tomorrow":
      return { from: toISODate(tomorrow), to: toISODate(tomorrow), label: "Tomorrow" };
    case "next2days":
      return { from: toISODate(base), to: toISODate(next2), label: "Next 2 Days" };
    case "last7days":
      return { from: toISODate(last7Start), to: toISODate(base), label: "Last 7 Days" };
    default:
      return { from: toISODate(base), to: toISODate(base), label: "Today" };
  }
};

const matchesEntryFilter = (row, filterType) => {
  if (filterType === "all") return true;
  if (filterType === "cancelled") return isCancelledRow(row);
  if (filterType === "extra") return !isCancelledRow(row) && hasExtraQty(row);
  if (filterType === "pregnancy") return !isCancelledRow(row) && hasPregnancyQty(row);
  if (filterType === "daily") return !isCancelledRow(row) && hasRegularQty(row);
  return true;
};

const normalizeDeliveryType = (value) =>
  `${value || ""}`.trim().toLowerCase().replace(/[\s_-]+/g, "");

const matchesSessionFilter = (row, filterType) => {
  if (filterType === "all") return true;
  const deliveryType = normalizeDeliveryType(row?.milkdeliverytype);
  if (filterType === "other") return deliveryType === "other";
  return deliveryType === filterType;
};

const getStatusMetaByType = (entryType) => {
  if (entryType === "cancelled") {
    return {
      text: "Cancelled",
      wrap: "bg-red-50 border-red-100",
      textColor: "text-red-700",
    };
  }
  if (entryType === "extra") {
    return {
      text: "Extra Milk",
      wrap: "bg-amber-50 border-amber-100",
      textColor: "text-amber-700",
    };
  }
  if (entryType === "pregnancy") {
    return {
      text: "Pregnancy Free",
      wrap: "bg-pink-50 border-pink-100",
      textColor: "text-pink-700",
    };
  }
  return {
    text: "Karava paal",
    wrap: "bg-emerald-50 border-emerald-100",
    textColor: "text-emerald-700",
  };
};

const splitRowToEntries = (row) => {
  const entries = [];
  const regularQty = getRegularQty(row);
  const extraQty = getExtraQty(row);
  const pregnancyQty = getPregnancyQty(row);
  const cancelledQty = getCancelledQty(row);
  const unitPrice = getUnitPrice(row);

  if (isCancelledRow(row)) {
    if (cancelledQty > 0) {
      entries.push({ ...row, entryType: "cancelled", displayQuantity: cancelledQty, displayAmount: unitPrice * cancelledQty });
    }
    return entries;
  }
  if (regularQty > 0) entries.push({ ...row, entryType: "daily", displayQuantity: regularQty, displayAmount: unitPrice * regularQty });
  if (extraQty > 0) entries.push({ ...row, entryType: "extra", displayQuantity: extraQty, displayAmount: unitPrice * extraQty });
  if (pregnancyQty > 0) entries.push({ ...row, entryType: "pregnancy", displayQuantity: pregnancyQty, displayAmount: 0 });
  if (!entries.length) entries.push({ ...row, entryType: "daily", displayQuantity: getTotalQty(row), displayAmount: getEffectiveAmount(row) });
  return entries;
};

const DATE_FILTERS = [
  { key: "yesterday", label: "Yesterday", icon: "history" },
  { key: "today", label: "Today", icon: "today" },
  { key: "tomorrow", label: "Tomorrow", icon: "event" },
  { key: "next2days", label: "Next 2 Days", icon: "date-range" },
  { key: "last7days", label: "Last 7 Days", icon: "view-week" },
];

const ENTRY_FILTERS = [
  { key: "all", label: "All", icon: "apps" },
  { key: "daily", label: "Daily", icon: "local-drink" },
  { key: "extra", label: "Extra", icon: "add-circle" },
  { key: "pregnancy", label: "Pregnancy", icon: "favorite" },
  { key: "cancelled", label: "Cancelled", icon: "cancel" },
];

const SESSION_FILTERS = [
  { key: "all", label: "All", icon: "apps" },
  { key: "morning", label: "Morning", icon: "wb-sunny" },
  { key: "evening", label: "Evening", icon: "nights-stay" },
  { key: "other", label: "Other", icon: "more-horiz" },
];

const PillFilters = ({ items, selectedFilter, onChange, activeClass, idleClass }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    className="px-4 pt-2 pb-3"
    style={{ flexGrow: 0 }} contentContainerStyle={{ paddingRight: 16, alignItems: "center" }}
  >
    {items.map((item) => {
      const isActive = selectedFilter === item.key;
      return (
        <TouchableOpacity
          key={item.key}
          activeOpacity={0.85}
          onPress={() => onChange(item.key)}
          className={`mr-2 rounded-full border flex-row items-center ${isActive ? activeClass : idleClass}`}
        >
          <Icon name={item.icon} size={14} color={isActive ? "#fff" : "#6b7280"} />
          <Text className={`ml-2 text-xs font-semibold ${isActive ? "text-white" : "text-gray-700"}`}>
            {item.label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </ScrollView>
);

const CompactStatCard = ({ title, value, subValue, icon, tint }) => (
  <View className="bg-white border border-gray-200 rounded-2xl px-3 py-3">
    <View className="flex-row items-center justify-between mb-2">
      <Text className="flex-1 text-[11px] text-gray-500 font-medium mr-1" numberOfLines={1}>{title}</Text>
      <Icon name={icon} size={15} color={tint} />
    </View>
    <Text className="text-base font-bold text-gray-900" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{value}</Text>
    <Text className="text-[11px] text-gray-500 mt-0.5" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{subValue}</Text>
  </View>
);

const MetricChip = ({ label, value, tone = "gray", size = "sm" }) => {
  const toneClass = {
    blue: "bg-blue-50 text-blue-700",
    gray: "bg-gray-100 text-gray-700",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    pink: "bg-pink-50 text-pink-700",
    red: "bg-red-50 text-red-700",
  }[tone];

  const height = size === "md" ? 26 : 22;
  const textClass = size === "md" ? "text-[11px]" : "text-[10px]";

  return (
    <View
      className={`px-2.5 rounded-full mr-1.5 items-center justify-center ${toneClass?.split(" ")[0]}`}
      style={{ height, minHeight: height, maxHeight: height }}
    >
      <Text
        className={`${textClass} font-semibold ${toneClass?.split(" ")[1]}`}
        numberOfLines={1}
        style={{ lineHeight: size === "md" ? 14 : 12 }}
      >
        {label ? `${label} ${value}` : value}
      </Text>
    </View>
  );
};

const DashboardSummary = ({ data, entryFilter, rangeLabel, fromDate, toDate }) => {
  const summary = useMemo(() => {
    const visibleEntries = (data || [])
      .flatMap((row) => splitRowToEntries(row))
      .filter((entry) => entryFilter === "all" || entry.entryType === entryFilter);
    const entriesByType = (entryType) => visibleEntries.filter((entry) => entry.entryType === entryType);
    const uniqueCount = (entries) => new Set(entries.map((x) => x.userid)).size;
      const sumQty = (entries) => entries.reduce((sum, entry) => sum + toNumber(entry.displayQuantity), 0);
      const bottleTotals = visibleEntries
        .filter((entry) => entry.entryType !== "cancelled")
        .reduce((acc, entry) => {
          const bottles = getBottleCounts(entry.displayQuantity);
          return { full: acc.full + bottles.full, half: acc.half + bottles.half };
        }, { full: 0, half: 0 });

    const dailyEntries = entriesByType("daily");
    const extraEntries = entriesByType("extra");
    const pregnancyEntries = entriesByType("pregnancy");
    const cancelledEntries = entriesByType("cancelled");

    return {
      dailyMilkUsers: uniqueCount(dailyEntries),
      extraMilkUsers: uniqueCount(extraEntries),
      pregnancyMilkUsers: uniqueCount(pregnancyEntries),
      cancelledUsers: uniqueCount(cancelledEntries),
      dailyMilkLitres: sumQty(dailyEntries),
      extraMilkLitres: sumQty(extraEntries),
      pregnancyMilkLitres: sumQty(pregnancyEntries),
      cancelledLitres: sumQty(cancelledEntries),
      totalFinalLitres: sumQty(visibleEntries.filter((entry) => entry.entryType !== "cancelled")),
      fullBottles: bottleTotals.full,
      halfBottles: bottleTotals.half,
    };
  }, [data, entryFilter]);

  return (
    <View className="px-4 pt-2 pb-2">
      <View className="bg-white border border-gray-200 rounded-3xl p-4">
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-1 pr-2">
            <Text className="text-base font-bold text-gray-900">Karava paal Dashboard</Text>
            <Text className="text-xs text-gray-500 mt-1">{rangeLabel}: {fromDate} to {toDate}</Text>
          </View>
          <View className="bg-blue-50 px-3 py-2 rounded-2xl border border-blue-100">
            <Text className="text-[11px] text-blue-600 font-medium">Total</Text>
            <Text className="text-base font-bold text-blue-800">{litresText(summary.totalFinalLitres)}</Text>
          </View>
        </View>

        <View className="flex-row mb-2">
          <View className="flex-1 mr-2">
            <CompactStatCard title="Daily" value={summary.dailyMilkUsers} subValue={litresText(summary.dailyMilkLitres)} icon="local-drink" tint="#10b981" />
          </View>
          <View className="flex-1">
            <CompactStatCard title="Extra" value={summary.extraMilkUsers} subValue={litresText(summary.extraMilkLitres)} icon="add-circle" tint="#f59e0b" />
          </View>
        </View>

        <View className="flex-row">
          <View className="flex-1 mr-2">
            <CompactStatCard title="Pregnancy" value={summary.pregnancyMilkUsers} subValue={`${litresText(summary.pregnancyMilkLitres)} free`} icon="favorite" tint="#ec4899" />
          </View>
          <View className="flex-1">
            <CompactStatCard title="Cancelled" value={summary.cancelledUsers} subValue={litresText(summary.cancelledLitres)} icon="cancel" tint="#ef4444" />
          </View>
        </View>
        <View className="mt-2 bg-blue-50 border border-blue-100 rounded-xl px-3 py-2">
          <Text className="text-[11px] text-blue-700 font-semibold">Required bottles (cancelled excluded)</Text>
          <Text className="text-sm text-blue-900 font-bold mt-1">1L: {summary.fullBottles} • ½L: {summary.halfBottles} • Total: {summary.fullBottles + summary.halfBottles}</Text>
        </View>
      </View>
    </View>
  );
};

const DailyEntryCard = ({ entry, showMeta = true }) => {
  const status = getStatusMetaByType(entry.entryType);
  return (
    <View className="bg-white border border-gray-100 rounded-xl px-2.5 py-2 mb-2">
      {showMeta ? (
        <View className="flex-row justify-between items-center mb-2">
          <View className="flex-1 pr-3">
            <Text className="text-xs font-bold text-gray-900">{formatDate(entry.date)}</Text>
            <Text className="text-[10px] text-gray-500 mt-0.5">{entry.orderid || "N/A"}{entry.deliveryState ? " • " + entry.deliveryState : ""}</Text>
          </View>
          <View className={`px-2.5 py-1 rounded-full border ${status.wrap}`}>
            <Text className={`text-[10px] font-semibold ${status.textColor}`}>{status.text}</Text>
          </View>
        </View>
      ) : (
        <View className="items-end mb-1.5">
          <View className={`px-2.5 py-1 rounded-full border ${status.wrap}`}>
            <Text className={`text-[10px] font-semibold ${status.textColor}`}>{status.text}</Text>
          </View>
        </View>
      )}
      <View className="flex-row items-center justify-between">
        <Text className="text-[11px] text-gray-600">Qty <Text className="font-bold text-gray-900">{litresText(entry.displayQuantity)}</Text></Text>
        <Text className="text-[11px] text-gray-600">
          Amt <Text className={`font-bold ${entry.entryType === "pregnancy" ? "text-pink-700" : "text-gray-900"}`}>
            {entry.entryType === "pregnancy" ? "Free" : amountText(entry.displayAmount)}
          </Text>
        </Text>
      </View>
      {entry.entryType === "cancelled" ? (
        <Text className="text-[10px] text-red-600 mt-1">Cancelled • excluded from bottle totals</Text>
      ) : (
        <Text className="text-[10px] text-blue-700 mt-1">Bottles: {getBottleLabel(entry.displayQuantity)}</Text>
      )}
    </View>
  );
};

const UserDetailsCard = ({ userData, entryFilter }) => {
  const filteredEntries = useMemo(() => {
    const allEntries = (userData.rows || []).flatMap((row) => splitRowToEntries(row));
    if (entryFilter === "all") return allEntries;
    return allEntries.filter((entry) => entry.entryType === entryFilter);
  }, [userData.rows, entryFilter]);

  const summary = useMemo(() => {
    const litresFor = (type) =>
      filteredEntries.filter((x) => x.entryType === type).reduce((sum, x) => sum + toNumber(x.displayQuantity), 0);
    return {
      regularLitres: litresFor("daily"),
      extraLitres: litresFor("extra"),
      pregnancyLitres: litresFor("pregnancy"),
      cancelledLitres: litresFor("cancelled"),
      totalAmount: filteredEntries.reduce((sum, x) => sum + toNumber(x.displayAmount), 0),
    };
  }, [filteredEntries]);

  const isSameEntryGroup = (current, previous) => {
    if (!current || !previous) return false;
    if (current.transid && previous.transid) return current.transid === previous.transid;
    return current.userid === previous.userid && current.orderid === previous.orderid && current.date === previous.date;
  };

  return (
    <View className="mx-3 mb-3 mt-1 bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <View className="p-2.5">
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-1 pr-2">
            <Text className="text-sm font-semibold text-gray-900">{userData.username || "Unknown User"}</Text>
            <Text className="text-[10px] text-gray-500 mt-0.5">
              {userData.userid || "N/A"} • {userData.partnername || "Unknown Partner"} ({userData.mappedpartnerid || "N/A"})
            </Text>
          </View>
          <Text className="text-[11px] font-bold text-blue-700">{amountText(summary.totalAmount)}</Text>
        </View>

        <View className="flex-row flex-wrap items-center mb-2" style={{ rowGap: 6 }}>
          <MetricChip label="D" value={litresText(summary.regularLitres)} tone="emerald" />
          <MetricChip label="E" value={litresText(summary.extraLitres)} tone="amber" />
          <MetricChip label="P" value={litresText(summary.pregnancyLitres)} tone="pink" />
          <MetricChip label="C" value={litresText(summary.cancelledLitres)} tone="red" />
        </View>

        {filteredEntries.length === 0 ? (
          <View className="bg-gray-50 border border-gray-100 rounded-xl py-4 items-center">
            <Text className="text-gray-500 text-xs">No entries in this filter</Text>
          </View>
        ) : (
          filteredEntries.map((entry, index) => (
            <DailyEntryCard
              key={`${entry.orderid}-${entry.date}-${entry.entryType}-${index}`}
              entry={entry}
              showMeta={index === 0 || !isSameEntryGroup(entry, filteredEntries[index - 1])}
            />
          ))
        )}
      </View>
    </View>
  );
};

const PartnerWiseDashboardList = ({ rows, entryFilter }) => {
  const [expandedUser, setExpandedUser] = useState(null);

  const filteredRows = useMemo(() => (rows || []).filter((row) => matchesEntryFilter(row, entryFilter)), [rows, entryFilter]);

  const groupedUsers = useMemo(() => {
    const usersMap = {};

    filteredRows.forEach((row) => {
      const userKey = row.userid || "NO_USER";
      if (!usersMap[userKey]) {
        usersMap[userKey] = {
          userid: row.userid,
          username: row.username || "Unknown User",
          mappedpartnerid: row.mappedpartnerid,
          partnername: row.partnername || "Unknown Partner",
          rows: [],
        };
      }
      usersMap[userKey].rows.push(row);
    });

    return Object.values(usersMap)
      .map((user) => {
        const totals = (user.rows || []).reduce((acc, row) => {
          acc.totalLitres += getQtyByFilter(row, entryFilter);
          acc.totalAmount += getAmountByFilter(row, entryFilter);
          return acc;
        }, { totalLitres: 0, totalAmount: 0 });
        const visibleEntries = (user.rows || [])
          .flatMap((row) => splitRowToEntries(row))
          .filter((entry) => entryFilter === "all" || entry.entryType === entryFilter);
        const litresFor = (getter) =>
          (user.rows || []).reduce((sum, row) => sum + getter(row), 0);

        return {
          ...user,
          totalLitres: totals.totalLitres,
          totalAmount: totals.totalAmount,
          entriesCount: visibleEntries.length,
          dailyLitres: litresFor((row) => (isCancelledRow(row) ? 0 : getRegularQty(row))),
          extraLitres: litresFor((row) => (isCancelledRow(row) ? 0 : getExtraQty(row))),
          pregnancyLitres: litresFor((row) => (isCancelledRow(row) ? 0 : getPregnancyQty(row))),
          cancelledLitres: litresFor((row) => getCancelledQty(row)),
        };
      })
      .sort((a, b) => String(a.username || "").localeCompare(String(b.username || "")));
  }, [filteredRows, entryFilter]);

  if (!groupedUsers.length) {
    return (
      <View className="px-4 pb-10">
        <View className="bg-white border border-gray-200 rounded-3xl py-10 items-center mt-2">
          <View className="bg-gray-100 p-5 rounded-full">
            <Icon name="inventory-2" size={38} color="#9ca3af" />
          </View>
          <Text className="text-gray-700 text-base mt-4 font-semibold">No dashboard data found</Text>
          <Text className="text-gray-400 text-sm mt-1">Try changing date or type filter</Text>
        </View>
      </View>
    );
  }

  return (
    <View className="px-4 pb-10">
      {groupedUsers.map((user, userIndex) => {
        const isUserExpanded = expandedUser === user.userid;

        return (
          <View
            key={user.userid || `user-${userIndex}`}
            className="bg-white border border-gray-200 rounded-3xl mb-4 overflow-hidden"
          >
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setExpandedUser(isUserExpanded ? null : user.userid)}
              className="px-4 py-4"
            >
              <View>
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-sm font-bold text-gray-900" numberOfLines={1}>
                      {user.username || "Unknown User"}
                    </Text>
                    <Text className="text-[11px] text-gray-500 mt-1" numberOfLines={1}>{user.userid || "N/A"}</Text>
                    <Text className="text-[11px] text-gray-500 mt-1">{user.entriesCount} entries</Text>
                  </View>
                  <Icon name={isUserExpanded ? "expand-less" : "expand-more"} size={24} color="#4b5563" />
                </View>

                <View className="mt-3">
                  <View className="flex-row flex-wrap items-center" style={{ rowGap: 6 }}>
                    <MetricChip value={litresText(user.totalLitres)} tone="blue" size="md" />
                    <MetricChip value={amountText(user.totalAmount)} tone="gray" size="md" />
                    <MetricChip label="D" value={litresText(user.dailyLitres)} tone="emerald" />
                    <MetricChip label="E" value={litresText(user.extraLitres)} tone="amber" />
                    <MetricChip label="P" value={litresText(user.pregnancyLitres)} tone="pink" />
                    <MetricChip label="C" value={litresText(user.cancelledLitres)} tone="red" />
                  </View>
                </View>
              </View>
            </TouchableOpacity>

            {isUserExpanded && (
              <UserDetailsCard userData={user} entryFilter={entryFilter} />
            )}
          </View>
        );
      })}
    </View>
  );
};

const DailyMilkDashboard = () => {
  const requestId = useRef(0);
  const [schedule, setSchedule] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dashboardRows, setDashboardRows] = useState([]);
  const [selectedDateFilter, setSelectedDateFilter] = useState("today");
  const [selectedEntryFilter, setSelectedEntryFilter] = useState("all");
  const [selectedSessionFilter, setSelectedSessionFilter] = useState("all");
  const [selectedRange, setSelectedRange] = useState(getDateRangeByType("today"));
  const { setLoading } = useLoading();

  const fetchDashboardData = async (filterType) => {
    const request = ++requestId.current;
    try {
      const range = getDateRangeByType(filterType);
      setSelectedRange(range);
      setLoading(true, `Fetching dashboard (${range.label})...`);

      const userData = await Storage.getData("DATA");
      const partnerId = `${userData?.transid || ""}`.trim();
      const result = await loadDashboard(API, partnerId, range, isDailyMilkCancelled);
      if (request !== requestId.current) return;
      setFailed(false);
      setSchedule(result.schedule);
      if (result.schedule && selectedEntryFilter === "pregnancy") setSelectedEntryFilter("all");
      setDashboardRows(result.rows);
    } catch (error) {
      if (request !== requestId.current) return;
      setDashboardRows([]);
      setFailed(true);
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(selectedDateFilter);
  }, []);

  const sessionFilteredRows = useMemo(() => (
    (dashboardRows || []).filter((row) => matchesSessionFilter(row, selectedSessionFilter))
  ), [dashboardRows, selectedSessionFilter]);

  return (
    <View className="flex-1 bg-gray-50">
      {failed ? (
        <TouchableOpacity className="p-6" onPress={() => fetchDashboardData(selectedDateFilter)}>
          <Text className="text-blue-700 font-bold">Couldn’t load the milk schedule. Tap to retry.</Text>
        </TouchableOpacity>
      ) : <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
        <View className="px-4 pt-5 pb-2">
          <View className="bg-white border border-gray-200 rounded-3xl px-4 py-4 flex-row items-center justify-between">
            <View className="flex-row items-center flex-1 pr-3">
              <View className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 items-center justify-center">
                <Icon name="analytics" size={22} color="#2563eb" />
              </View>
              <View className="ml-3 flex-1">
                <Text className="text-lg font-bold text-gray-900">Karava paal Dashboard</Text>
                <Text className="text-xs text-gray-500 mt-1">{schedule ? "Assigned milk schedule • Pregnancy data unavailable" : "Partner overview by date and entry type"}</Text>
              </View>
            </View>
          </View>
        </View>

        <PillFilters
          items={DATE_FILTERS}
          selectedFilter={selectedDateFilter}
          onChange={(filterType) => {
            setSelectedDateFilter(filterType);
            fetchDashboardData(filterType);
          }}
          activeClass="bg-blue-600 border-blue-600 px-4 py-2.5"
          idleClass="bg-white border-gray-200 px-4 py-2.5"
        />

        <DashboardSummary
          data={sessionFilteredRows}
          entryFilter={selectedEntryFilter}
          rangeLabel={selectedRange.label}
          fromDate={selectedRange.from}
          toDate={selectedRange.to}
        />

        <PillFilters
          items={schedule ? ENTRY_FILTERS.filter(item => item.key !== "pregnancy") : ENTRY_FILTERS}
          selectedFilter={selectedEntryFilter}
          onChange={setSelectedEntryFilter}
          activeClass="bg-gray-900 border-gray-900 px-4 py-2.5"
          idleClass="bg-gray-50 border-gray-200 px-4 py-2.5"
        />

        <PillFilters
          items={SESSION_FILTERS}
          selectedFilter={selectedSessionFilter}
          onChange={setSelectedSessionFilter}
          activeClass="bg-indigo-600 border-indigo-600 px-4 py-2.5"
          idleClass="bg-white border-gray-200 px-4 py-2.5"
        />

        <PartnerWiseDashboardList rows={sessionFilteredRows} entryFilter={selectedEntryFilter} />
      </ScrollView>}
    </View>
  );
};

export default DailyMilkDashboard;
