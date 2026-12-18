import { canFulfill } from "../../../App_Utils/Utils/fulfillment";
import React, { useCallback, useMemo, useState } from "react";
import { Alert, ActivityIndicator, Linking, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import Storage from "../../../App_Utils/Services/StorageService";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import { DearKitchenAPI } from "../Services/DearKitchenAPI";
import { useDearKitchen } from "../Contexts/DearKitchenContext";
import { resetToDearKitchenLogin } from "../../../App_Utils/Services/AuthNavigationService";
import { matchesCustomerPhone } from "../../../App_Utils/Utils/orderSearch";
import { formatCustomerOrderId } from "../../../App_Utils/Utils/orderDisplayId";

const STATUS_FILTERS = ["All", "Placed", "Accepted", "Preparing", "Ready", "Assigned", "Picked", "Delivered", "Cancelled", "Rejected"];

const NEXT_STATUS = {
  Placed: "Accepted",
  Accepted: "Preparing",
  Preparing: "Ready",
};

const statusStyle = (status) => {
  const normalized = String(status || "").toLowerCase();
  if (normalized === "assigned") return { wrap: "bg-indigo-50 border-indigo-200", text: "text-indigo-700", icon: "account-check-outline" };
  if (normalized === "ready") return { wrap: "bg-emerald-50 border-emerald-200", text: "text-emerald-700", icon: "check-circle-outline" };
  if (normalized === "preparing") return { wrap: "bg-amber-50 border-amber-200", text: "text-amber-700", icon: "pot-steam-outline" };
  if (normalized === "accepted") return { wrap: "bg-blue-50 border-blue-200", text: "text-blue-700", icon: "clipboard-check-outline" };
  if (normalized === "picked") return { wrap: "bg-purple-50 border-purple-200", text: "text-purple-700", icon: "truck-delivery-outline" };
  if (normalized === "delivered") return { wrap: "bg-green-50 border-green-200", text: "text-green-700", icon: "check-decagram-outline" };
  if (normalized === "cancelled" || normalized === "rejected") return { wrap: "bg-red-50 border-red-200", text: "text-red-700", icon: "close-circle-outline" };
  return { wrap: "bg-orange-50 border-orange-200", text: "text-orange-700", icon: "clock-outline" };
};

const statusLabel = (status) => {
  const normalized = String(status || "Placed");
  const lower = normalized.trim().toLowerCase();
  if (lower === "ready" || lower === "ready for pickup") return "Ready for Pickup";
  if (lower === "assigned" || lower === "pickup confirmed") return "Pickup Confirmed";
  if (lower === "picked" || lower === "picked up") return "Picked Up";
  if (lower === "delivered") return "Delivered";
  return normalized;
};

const formatDate = (value) => {
  if (!value) return "N/A";
  const raw = String(value).trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (match) {
    const [, year, month, day, rawHour, minute] = match;
    const hour = Number(rawHour);
    const period = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;
    const monthLabel = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(month) - 1];
    return `${Number(day)} ${monthLabel} ${year}, ${String(displayHour).padStart(2, "0")}:${minute} ${period}`;
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "N/A";
  return date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const formatDeliveryDate = (value) => {
  if (!value) return "N/A";
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(value);
  const [, year, month, day] = match;
  const monthLabel = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(month) - 1];
  return `${Number(day)} ${monthLabel} ${year}`;
};

const parseOrderData = (value) => {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
  } catch {
    return [];
  }
};

const normalizeOrderItem = (item, index) => {
  const product = item?.product || {};
  const quantity = Number(item?.quantity ?? item?.orderquantity ?? 1) || 1;
  const price = Number(item?.price ?? item?.sellingprice ?? product?.price ?? 0) || 0;
  return {
    ...item,
    key: item?.orderitemid || item?.itemid || item?.productid || `${index}`,
    name: item?.itemname || item?.variantname || item?.productname || product?.itemname || product?.name || "Item",
    description: item?.description || item?.shortdescription || product?.description || product?.shortdescription || "",
    image: item?.imageurl || item?.image || product?.imageurl || product?.image || null,
    quantity,
    price,
    amount: Number(item?.totalamount ?? item?.lineamount ?? item?.amount) || price * quantity,
    isVeg: item?.isveg ?? product?.isveg,
  };
};

const getImageUrl = (value) => {
  if (!value || typeof value !== "string") return null;
  if (/^(https?:|file:)/i.test(value)) return value;
  return `https://git-pipeline.metatronhost.in/node/${value.replace(/^\/+/, "").replace("~/", "")}`;
};

const KITCHEN_TIMELINE = [
  { status: "Placed", label: "Order Placed", flag: "orderplaced", actor: "orderplacedby", time: "orderplacedtime", icon: "receipt-text-check-outline", color: "#f97316" },
  { status: "Accepted", label: "Accepted by Kitchen", flag: "orderaccepted", actor: "orderacceptedby", time: "orderacceptedtime", icon: "clipboard-check-outline", color: "#2563eb" },
  { status: "Preparing", label: "Preparing", flag: "orderpreparing", actor: "orderpreparingby", time: "orderpreparingtime", icon: "pot-steam-outline", color: "#d97706" },
  { status: "Ready", label: "Ready for Pickup", flag: "orderready", actor: "orderreadyby", time: "orderreadytime", icon: "package-variant-closed-check", color: "#059669" },
  { status: "Assigned", label: "Pickup Confirmed", flag: "orderassigned", actor: "orderassignedby", time: "orderassignedtime", icon: "account-check-outline", color: "#4f46e5" },
  { status: "Picked", label: "Picked Up", flag: "orderpicked", actor: "orderpickedby", time: "orderpickedtime", icon: "truck-check-outline", color: "#7c3aed" },
  { status: "Delivered", label: "Delivered", flag: "orderdelivered", actor: "orderdeliveredby", time: "orderdeliveredtime", icon: "check-decagram-outline", color: "#16a34a" },
];

const getOrderTime = (order) => new Date(order?.orderedat || order?.rcm || order?.deliverydate || 0).getTime() || 0;

const getTimelineStageState = (order, stage, index) => {
  const current = String(order?.orderstatus || "Placed").trim().toLowerCase();
  const currentIndex = KITCHEN_TIMELINE.findIndex((item) => item.status.toLowerCase() === current);
  const completed = Number(order?.[stage.flag] || 0) === 1 || (currentIndex >= 0 && currentIndex >= index);
  const active = current === stage.status.toLowerCase();
  return { completed, active };
};

const PriceRow = ({ label, value, strong = false }) => (
  <View className={`flex-row items-center justify-between ${strong ? "border-t border-stone-200 pt-3 mt-1" : "mb-2"}`}>
    <Text className={`${strong ? "text-base font-extrabold text-stone-900" : "text-sm text-stone-600"}`}>{label}</Text>
    <Text className={`${strong ? "text-lg font-extrabold text-stone-900" : "text-sm font-bold text-stone-800"}`}>
      ₹{Number(value || 0).toFixed(2).replace(/\.00$/, "")}
    </Text>
  </View>
);

const KitchenOrderTimeline = ({ order }) => {
  const terminalStatus = String(order?.orderstatus || "").trim().toLowerCase();
  const terminalStage = terminalStatus === "cancelled"
    ? { label: "Cancelled", actor: "ordercancelledby", time: "ordercancelledtime", icon: "close-circle-outline" }
    : terminalStatus === "rejected"
      ? { label: "Rejected", actor: "orderrejectedby", time: "orderrejectedtime", icon: "close-octagon-outline" }
      : null;

  return (
    <View className="bg-white rounded-2xl border border-orange-100 p-4 mt-3">
      <View className="flex-row items-center mb-4">
        <View className="w-9 h-9 rounded-xl bg-stone-900 items-center justify-center">
          <MaterialCommunityIcons name="timeline-clock-outline" size={19} color="#ffffff" />
        </View>
        <View className="ml-3">
          <Text className="text-sm font-extrabold text-stone-900">Order Timeline</Text>
          <Text className="text-[11px] text-stone-500">Complete preparation and delivery progress</Text>
        </View>
      </View>

      {KITCHEN_TIMELINE.map((stage, index) => {
        const state = getTimelineStageState(order, stage, index);
        const time = stage.status === "Placed"
          ? order?.[stage.time] || order?.orderedat || order?.rcm
          : order?.[stage.time];
        const actor = order?.[stage.actor];
        return (
          <View key={stage.status} className="flex-row min-h-[62px]">
            <View className="w-9 items-center">
              <View
                className={`w-8 h-8 rounded-full items-center justify-center border-2 ${state.completed ? "bg-white" : "bg-stone-50 border-stone-200"}`}
                style={state.completed ? { borderColor: stage.color } : undefined}
              >
                <MaterialCommunityIcons
                  name={state.completed ? stage.icon : "circle-outline"}
                  size={16}
                  color={state.completed ? stage.color : "#a8a29e"}
                />
              </View>
              {index < KITCHEN_TIMELINE.length - 1 ? (
                <View className={`w-0.5 flex-1 ${state.completed ? "bg-orange-200" : "bg-stone-200"}`} />
              ) : null}
            </View>
            <View className="flex-1 ml-3 pb-4">
              <View className="flex-row items-center">
                <Text className={`text-sm font-bold ${state.completed ? "text-stone-900" : "text-stone-400"}`}>{stage.label}</Text>
                {state.active ? (
                  <View className="bg-orange-50 border border-orange-200 rounded-full px-2 py-0.5 ml-2">
                    <Text className="text-[9px] font-extrabold text-orange-700 uppercase">Current</Text>
                  </View>
                ) : null}
              </View>
              <Text className={`text-xs mt-0.5 ${state.completed ? "text-stone-600" : "text-stone-400"}`}>
                {time ? formatDate(time) : "Pending"}
              </Text>
              {actor ? <Text className="text-[10px] text-stone-500 mt-0.5">Updated by {actor}</Text> : null}
            </View>
          </View>
        );
      })}

      {terminalStage ? (
        <View className="flex-row items-center bg-red-50 border border-red-200 rounded-xl p-3 mt-1">
          <MaterialCommunityIcons name={terminalStage.icon} size={20} color="#dc2626" />
          <View className="flex-1 ml-3">
            <Text className="text-sm font-extrabold text-red-700">{terminalStage.label}</Text>
            <Text className="text-xs text-red-600 mt-0.5">{formatDate(order?.[terminalStage.time])}</Text>
            {order?.[terminalStage.actor] ? <Text className="text-[10px] text-red-600 mt-0.5">By {order[terminalStage.actor]}</Text> : null}
            {order?.rejectionreason ? <Text className="text-xs text-red-700 mt-1">Reason: {order.rejectionreason}</Text> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
};

const MyKitchenOrdersScreen = ({ navigation }) => {
  const { kitchenId, kitchen, partner, partnerId, hydrating, isAuthenticated } = useDearKitchen();
  const { setLoading } = useLoading();
  const [orders, setOrders] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [phoneSearch, setPhoneSearch] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [detailsByOrderId, setDetailsByOrderId] = useState({});
  const [detailLoadingId, setDetailLoadingId] = useState(null);

  const cacheKey = kitchenId ? `DK_KITCHEN_ORDERS_${kitchenId}` : "DK_KITCHEN_ORDERS_UNKNOWN";

  const loadCachedOrders = useCallback(async () => {
    const cached = await Storage.getData(cacheKey);
    const cachedOrders = Array.isArray(cached?.orders) ? cached.orders : [];
    if (cachedOrders.length) setOrders(cachedOrders);
    return cachedOrders;
  }, [cacheKey]);

  const fetchOrders = useCallback(async ({ foreground = false } = {}) => {
    if (!kitchenId) return;
    if (foreground) setLoading(true, "Loading kitchen orders...");
    try {
      const response = await DearKitchenAPI.GET(`Orders?kitchenid=${encodeURIComponent(kitchenId)}`);
      const nextOrders = Array.isArray(response?.Response) ? response.Response : [];
      const sorted = [...nextOrders].sort((a, b) => getOrderTime(b) - getOrderTime(a));
      setOrders(sorted);
      await Storage.storeData(cacheKey, { orders: sorted, updatedAt: new Date().toISOString() });
    } catch (error) {
      Alert.alert("Error", error?.message || "Failed to load kitchen orders");
    } finally {
      if (foreground) setLoading(false);
      setRefreshing(false);
    }
  }, [cacheKey, kitchenId, setLoading]);

  const loadOrderDetail = useCallback(async (orderid) => {
    if (!orderid || detailsByOrderId[orderid]) return;
    setDetailLoadingId(orderid);
    try {
      const response = await DearKitchenAPI.GET(`Orders/${orderid}`);
      setDetailsByOrderId((prev) => ({
        ...prev,
        [orderid]: response?.Response || null,
      }));
    } catch (error) {
      Alert.alert("Error", error?.message || "Failed to load order details");
    } finally {
      setDetailLoadingId(null);
    }
  }, [detailsByOrderId]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const hydrate = async () => {
        if (hydrating) return;
        if (!isAuthenticated || !kitchenId) {
          resetToDearKitchenLogin(navigation);
          return;
        }
        const cached = await loadCachedOrders();
        if (active) {
          fetchOrders({ foreground: cached.length === 0 });
        }
      };
      hydrate();
      return () => {
        active = false;
      };
    }, [fetchOrders, hydrating, isAuthenticated, kitchenId, loadCachedOrders, navigation])
  );

  const filteredOrders = useMemo(() => {
    let list = selectedStatus === "All"
      ? orders
      : orders.filter((order) => String(order?.orderstatus || "") === selectedStatus);
    if (phoneSearch.trim()) {
      list = list.filter((order) => matchesCustomerPhone(order, phoneSearch));
    }
    return [...list].sort((a, b) => getOrderTime(b) - getOrderTime(a));
  }, [orders, phoneSearch, selectedStatus]);

  const updateOrderStatus = async (order, nextStatus) => {
    if (!order?.orderid || !nextStatus) return;
    const actorName = partner?.name || partner?.username || kitchen?.kitchenname || "Kitchen Partner";
    try {
      setLoading(true, `Marking order as ${nextStatus}...`);
      await DearKitchenAPI.PUT("Orders", {
        orderid: order.orderid,
        orderstatus: nextStatus,
        statusactorrole: "KITCHENPARTNER",
        statusactorid: partnerId,
        statusactorname: actorName,
        luu: partnerId || actorName,
      });
      setOrders((prevOrders) => prevOrders.map((existingOrder) => (
        String(existingOrder?.orderid || "") === String(order.orderid)
          ? { ...existingOrder, orderstatus: nextStatus }
          : existingOrder
      )));
      await fetchOrders({ foreground: false });
    } catch (error) {
      Alert.alert("Error", error?.message || "Failed to update order");
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOrders({ foreground: false });
  };

  return (
    <View className="flex-1 bg-orange-50">
      <View className="bg-orange-500 px-4 pt-7 pb-4 rounded-b-xl">
        <View className="flex-row items-center">
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            className="h-10 w-10 rounded-full bg-white/20 items-center justify-center mr-3"
          >
            <MaterialCommunityIcons name="arrow-left" size={22} color="#fff7ed" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-xs font-bold text-orange-100 uppercase">Dear Kitchen</Text>
            <Text className="text-2xl font-extrabold text-white" numberOfLines={1}>My Orders</Text>
            <Text className="text-xs text-orange-100 mt-0.5" numberOfLines={1}>
              {kitchen?.kitchenname || "Kitchen Orders"}
            </Text>
          </View>
        </View>
      </View>

      <View className="px-4 pt-4">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {STATUS_FILTERS.map((status) => {
            const active = selectedStatus === status;
            return (
              <TouchableOpacity
                key={status}
                onPress={() => setSelectedStatus(status)}
                className={`mr-2 px-3 py-1.5 rounded-full border ${active ? "bg-stone-900 border-stone-900" : "bg-white border-orange-100"}`}
              >
                <Text className={`text-xs font-bold ${active ? "text-white" : "text-stone-700"}`}>{status}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <View className="mt-3 bg-white rounded-xl border border-orange-100 px-3 py-2 flex-row items-center">
          <MaterialCommunityIcons name="phone-outline" size={18} color="#ea580c" />
          <TextInput
            value={phoneSearch}
            onChangeText={setPhoneSearch}
            placeholder="Search by customer phone number"
            placeholderTextColor="#a8a29e"
            keyboardType="phone-pad"
            className="flex-1 ml-2 text-sm text-stone-900"
          />
          {phoneSearch ? (
            <TouchableOpacity onPress={() => setPhoneSearch("")} className="h-8 w-8 items-center justify-center">
              <MaterialCommunityIcons name="close" size={18} color="#78716c" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <ScrollView
        className="flex-1 px-4 pt-3"
        contentContainerClassName="pb-8"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#f97316"]} tintColor="#f97316" />}
      >
        <View className="bg-white rounded-2xl p-3 border border-orange-100 mb-3">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-xs text-stone-500">
                {selectedStatus === "All" ? "Showing all orders" : `Showing ${statusLabel(selectedStatus)} orders`}
              </Text>
              <Text className="text-lg font-extrabold text-stone-900">
                {filteredOrders.length} of {orders.length} order{orders.length === 1 ? "" : "s"}
              </Text>
            </View>
            {selectedStatus !== "All" ? (
              <View className="bg-orange-50 border border-orange-100 rounded-full px-3 py-1">
                <Text className="text-[11px] font-bold text-orange-700">{statusLabel(selectedStatus)}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {filteredOrders.length === 0 ? (
          <View className="bg-white rounded-3xl p-8 border border-orange-100 items-center">
            <MaterialCommunityIcons name="clipboard-text-outline" size={42} color="#f97316" />
            <Text className="text-base font-extrabold text-stone-900 mt-3">No Orders</Text>
            <Text className="text-xs text-stone-500 text-center mt-1">
              {phoneSearch ? "No order matches this customer phone number." : "Orders for this kitchen will appear here."}
            </Text>
          </View>
        ) : filteredOrders.map((order) => {
          const expanded = expandedId === order?.orderid;
          const detail = detailsByOrderId[order?.orderid];
          const fullOrder = { ...(detail?.order || {}), ...order };
          const detailItems = Array.isArray(detail?.items) ? detail.items : [];
          const snapshotItems = parseOrderData(fullOrder?.orderdata);
          const items = (detailItems.length ? detailItems : snapshotItems).map(normalizeOrderItem);
          const style = statusStyle(fullOrder?.orderstatus);
          const nextStatus = NEXT_STATUS[fullOrder?.orderstatus];
          const itemCount = items.length || Number(fullOrder?.itemcount || 0);
          const addressLine = [fullOrder?.deliveryaddress, fullOrder?.deliverycity, fullOrder?.deliverystate, fullOrder?.deliverypincode]
            .filter(Boolean)
            .join(", ");

          return (
            <View key={order?.orderid} className="bg-white rounded-3xl border border-orange-100 mb-3 overflow-hidden">
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  const nextExpanded = expanded ? null : order?.orderid;
                  setExpandedId(nextExpanded);
                  if (!expanded) loadOrderDetail(order?.orderid);
                }}
                className="p-4"
              >
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-xs text-stone-500">Order ID</Text>
                    <Text className="text-sm font-extrabold text-stone-900" numberOfLines={1}>
                      {formatCustomerOrderId({ ...fullOrder, isdailymilkuser: 4, order_type: "kitchen_order" })}
                    </Text>
                    <Text className="text-sm font-bold text-stone-900 mt-2" numberOfLines={1}>
                      {fullOrder?.username || fullOrder?.name || "Customer"}
                    </Text>
                    <Text className="text-xs text-stone-500 mt-0.5">
                      {fullOrder?.mealtypename || "Meal"} • {fullOrder?.slottime || "Slot"}
                    </Text>
                  </View>
                  <View className={`px-2.5 py-1 rounded-full border flex-row items-center ${style.wrap}`}>
                    <MaterialCommunityIcons name={style.icon} size={13} color="#9a3412" />
                    <Text className={`text-[10px] font-bold ml-1 ${style.text}`}>{statusLabel(fullOrder?.orderstatus)}</Text>
                  </View>
                </View>

                <View className="bg-orange-50 border border-orange-100 rounded-2xl px-3 py-2.5 mt-3">
                  <View className="flex-row items-center">
                    <MaterialCommunityIcons name="calendar-clock-outline" size={17} color="#c2410c" />
                    <View className="flex-1 ml-2">
                      <Text className="text-[10px] font-extrabold text-orange-700 uppercase">Delivery Schedule</Text>
                      <Text className="text-xs font-bold text-stone-800 mt-0.5">
                        {formatDeliveryDate(fullOrder?.deliverydate)} • {fullOrder?.slottime || "Time slot not provided"}
                      </Text>
                    </View>
                  </View>
                </View>

                <View className="flex-row items-center justify-between mt-3">
                  <View className="flex-row items-center">
                    <MaterialCommunityIcons name="silverware-fork-knife" size={15} color="#78716c" />
                    <Text className="text-xs text-stone-500 ml-1.5">
                      {itemCount} item{itemCount === 1 ? "" : "s"}
                    </Text>
                  </View>
                  <Text className="text-base font-extrabold text-stone-900">₹{Number(fullOrder?.totalamount || 0)}</Text>
                </View>

                {nextStatus && !canFulfill(fullOrder) ? (
                  <Text className="text-amber-800 font-bold mt-3">Payment unconfirmed. Refresh before preparing this order.</Text>
                ) : nextStatus ? (
                  <TouchableOpacity
                    onPress={(event) => {
                      event.stopPropagation?.();
                      updateOrderStatus(fullOrder, nextStatus);
                    }}
                    className="bg-orange-500 rounded-2xl py-3 mt-3"
                  >
                    <Text className="text-white text-center font-bold">Mark as {nextStatus}</Text>
                  </TouchableOpacity>
                ) : null}

                <View className="flex-row items-center justify-center mt-3 pt-3 border-t border-stone-100">
                  <Text className="text-xs font-bold text-orange-700 mr-1">{expanded ? "Hide full details" : "View full details"}</Text>
                  <MaterialCommunityIcons name={expanded ? "chevron-up" : "chevron-down"} size={18} color="#c2410c" />
                </View>
              </TouchableOpacity>

              {expanded ? (
                <View className="bg-orange-50 border-t border-orange-100 p-3">
                  {detailLoadingId === order?.orderid ? (
                    <View className="bg-white rounded-2xl border border-orange-100 px-4 py-3 flex-row items-center mb-3">
                      <ActivityIndicator size="small" color="#f97316" />
                      <Text className="text-xs font-semibold text-stone-600 ml-2">Loading complete order details...</Text>
                    </View>
                  ) : null}

                  <View className="bg-white rounded-2xl border border-orange-100 p-4">
                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center flex-1">
                        <View className="w-9 h-9 rounded-xl bg-blue-50 items-center justify-center">
                          <MaterialCommunityIcons name="account-outline" size={20} color="#2563eb" />
                        </View>
                        <View className="flex-1 ml-3">
                          <Text className="text-[10px] font-bold text-stone-500 uppercase">Customer</Text>
                          <Text className="text-sm font-extrabold text-stone-900" numberOfLines={1}>
                            {fullOrder?.username || fullOrder?.name || "Customer"}
                          </Text>
                          {fullOrder?.usermobile ? <Text className="text-xs text-stone-500 mt-0.5">{fullOrder.usermobile}</Text> : null}
                        </View>
                      </View>
                      {fullOrder?.usermobile ? (
                        <TouchableOpacity
                          onPress={() => Linking.openURL(`tel:${fullOrder.usermobile}`)}
                          className="w-10 h-10 rounded-xl bg-green-50 border border-green-200 items-center justify-center ml-2"
                        >
                          <MaterialCommunityIcons name="phone-outline" size={19} color="#16a34a" />
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    <View className="border-t border-stone-100 mt-3 pt-3 flex-row items-start">
                      <MaterialCommunityIcons name="map-marker-outline" size={19} color="#ea580c" />
                      <View className="flex-1 ml-2">
                        <Text className="text-[10px] font-bold text-stone-500 uppercase">Delivery Address</Text>
                        <Text className="text-sm text-stone-700 mt-0.5">{addressLine || "Address not available"}</Text>
                      </View>
                      {fullOrder?.latitude && fullOrder?.longitude ? (
                        <TouchableOpacity
                          onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${fullOrder.latitude},${fullOrder.longitude}`)}
                          className="bg-orange-50 border border-orange-200 rounded-lg px-2.5 py-2 ml-2"
                        >
                          <Text className="text-[10px] font-extrabold text-orange-700">MAP</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>

                  <View className="bg-white rounded-2xl border border-orange-100 p-4 mt-3">
                    <View className="flex-row items-center justify-between mb-3">
                      <Text className="text-sm font-extrabold text-stone-900">Order Items</Text>
                      <View className="bg-stone-100 rounded-full px-2.5 py-1">
                        <Text className="text-[10px] font-extrabold text-stone-600">{itemCount} ITEMS</Text>
                      </View>
                    </View>

                    {items.length ? items.map((item) => (
                      <View key={item.key} className="flex-row bg-stone-50 rounded-2xl p-3 mb-2 border border-stone-100">
                        {getImageUrl(item.image) ? (
                          <Image
                            source={{ uri: getImageUrl(item.image) }}
                            style={{ width: 58, height: 58, borderRadius: 10 }}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                          />
                        ) : (
                          <View className="w-[58px] h-[58px] rounded-xl bg-orange-100 items-center justify-center">
                            <MaterialCommunityIcons name="food-outline" size={24} color="#c2410c" />
                          </View>
                        )}
                        <View className="flex-1 ml-3">
                          <View className="flex-row items-start">
                            <Text className="text-sm font-extrabold text-stone-900 flex-1" numberOfLines={2}>{item.name}</Text>
                            {item.isVeg !== undefined && item.isVeg !== null ? (
                              <View className={`w-4 h-4 border items-center justify-center ml-2 ${Number(item.isVeg) === 1 ? "border-green-600" : "border-red-600"}`}>
                                <View className={`w-2 h-2 rounded-full ${Number(item.isVeg) === 1 ? "bg-green-600" : "bg-red-600"}`} />
                              </View>
                            ) : null}
                          </View>
                          {item.description ? <Text className="text-[11px] text-stone-500 mt-0.5" numberOfLines={2}>{item.description}</Text> : null}
                          <View className="flex-row items-center justify-between mt-2">
                            <Text className="text-xs text-stone-600">₹{item.price} × {item.quantity}</Text>
                            <Text className="text-sm font-extrabold text-stone-900">₹{Number(item.amount || 0)}</Text>
                          </View>
                        </View>
                      </View>
                    )) : (
                      <View className="bg-stone-50 rounded-xl p-4 items-center">
                        <Text className="text-xs text-stone-500">No item details available.</Text>
                      </View>
                    )}
                  </View>

                  {fullOrder?.specialinstructions ? (
                    <View className="bg-amber-50 rounded-2xl border border-amber-200 p-4 mt-3 flex-row items-start">
                      <MaterialCommunityIcons name="message-text-outline" size={20} color="#b45309" />
                      <View className="flex-1 ml-3">
                        <Text className="text-xs font-extrabold text-amber-800 uppercase">Special Instructions</Text>
                        <Text className="text-sm text-amber-900 mt-1">{fullOrder.specialinstructions}</Text>
                      </View>
                    </View>
                  ) : null}

                  <View className="bg-white rounded-2xl border border-orange-100 p-4 mt-3">
                    <View className="flex-row items-center justify-between mb-3">
                      <Text className="text-sm font-extrabold text-stone-900">Payment Details</Text>
                      <View className="bg-green-50 border border-green-200 rounded-full px-2.5 py-1">
                        <Text className="text-[10px] font-extrabold text-green-700">
                          {fullOrder?.paymentmode || "Unknown"} • {fullOrder?.paymentstatus || "Pending"}
                        </Text>
                      </View>
                    </View>
                    <PriceRow label="Item Total" value={fullOrder?.itemtotal} />
                    <PriceRow label="Delivery Charge" value={fullOrder?.deliverycharge} />
                    <PriceRow label="Tax" value={fullOrder?.tax} />
                    <PriceRow label="Total Amount" value={fullOrder?.totalamount} strong />
                  </View>

                  <KitchenOrderTimeline order={fullOrder} />
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

export default MyKitchenOrdersScreen;
