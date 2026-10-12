import React, { useCallback, useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useDearKitchen } from "../Contexts/DearKitchenContext";
import { resetToDearKitchenLogin } from "../../../App_Utils/Services/AuthNavigationService";

const cards = [
  {
    title: "My Orders",
    subtitle: "Accept, prepare and mark kitchen orders ready",
    icon: "clipboard-text-clock",
    route: "MyKitchenOrders",
    color: "bg-rose-600",
  },
  {
    title: "Kitchen Details",
    subtitle: "Profile, address, cuisine, veg/halal settings",
    icon: "store-edit",
    route: "EditKitchen",
    color: "bg-orange-500",
  },
  {
    title: "Kitchen Images",
    subtitle: "Shop, food, interior and gallery photos",
    icon: "image-multiple",
    route: "KitchenImages",
    color: "bg-emerald-700",
  },
  {
    title: "Meal Types & Timeslots",
    subtitle: "Breakfast, lunch, snacks and dinner slots",
    icon: "clock-time-four",
    route: "Timeslots",
    color: "bg-amber-600",
  },
  {
    title: "Menu Management",
    subtitle: "Categories, items, prices and availability",
    icon: "silverware-fork-knife",
    route: "MenuManager",
    color: "bg-lime-700",
  },
];

const DearKitchenDashboardScreen = ({ navigation }) => {
  const { kitchen, partner, partnerId, hydrating, isAuthenticated, refreshKitchen, clearSession } = useDearKitchen();
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  React.useEffect(() => {
    if (!loggingOut && !hydrating && !isAuthenticated) {
      resetToDearKitchenLogin(navigation);
    }
  }, [hydrating, isAuthenticated, loggingOut, navigation]);

  const loadKitchen = useCallback(async () => {
    if (!partnerId || loggingOut) return;
    setRefreshing(true);
    try {
      await refreshKitchen(partnerId);
    } catch (error) {
      Alert.alert("Error", error?.message || "Failed to refresh kitchen details");
    } finally {
      setRefreshing(false);
    }
  }, [loggingOut, partnerId, refreshKitchen]);

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) {
        loadKitchen();
      }
    }, [isAuthenticated, loadKitchen])
  );

  const completionHints = useMemo(() => {
    if (!kitchen) return [];

    const checks = [
      ["Kitchen name", kitchen?.kitchenname],
      ["Description", kitchen?.description],
      ["Cuisine type", kitchen?.cuisinetype],
      ["FSSAI number", kitchen?.fssainumber],
      ["Profile image", kitchen?.profileimage],
      ["Cover image", kitchen?.coverimage],
      ["Address", kitchen?.address],
      ["City", kitchen?.city],
      ["State", kitchen?.state],
      ["Pincode", kitchen?.pincode],
      ["Latitude", kitchen?.latitude],
      ["Longitude", kitchen?.longitude],
      ["Payout account name", kitchen?.payoutaccountname],
      ["Payout GPay number", kitchen?.payoutgpaynumber],
    ];

    return checks
      .filter(([, value]) => !String(value || "").trim() || String(value || "").trim() === "No Image Uploaded")
      .map(([label]) => label);
  }, [kitchen]);

  const logout = () => {
    if (loggingOut) return;
    Alert.alert("Logout", "Leave Dear Kitchen?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          setLoggingOut(true);
          try {
            await clearSession();
            resetToDearKitchenLogin(navigation);
          } catch (error) {
            setLoggingOut(false);
            Alert.alert("Logout Failed", error?.message || "Could not clear the saved session. Please try again.");
          }
        },
      },
    ]);
  };

  if (hydrating || !isAuthenticated) {
    return <View className="flex-1 bg-orange-50" />;
  }

  const approved = Number(kitchen?.isapproved || 0) === 1;
  const active = Number(kitchen?.isactive || 0) === 1;
  const open = Number(kitchen?.isopen || 0) === 1;
  const prebooking = Number(kitchen?.allowprebooking || 0) === 1;

  return (
    <View className="flex-1 bg-orange-50">
      <View className="bg-orange-500 px-4 pt-7 pb-3 rounded-b-xl">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-[14px] font-bold text-orange-100 uppercase tracking-widest">
              Dear Kitchen
            </Text>
            <Text className="text-[30px] leading-[34px] font-extrabold text-white mt-0.5" numberOfLines={1}>
              {kitchen?.kitchenname || "Kitchen Dashboard"}
            </Text>
            <Text className="text-xs text-orange-100 mt-1" numberOfLines={1}>
              {partner?.name || partner?.username || "Kitchen Partner"}
            </Text>
          </View>
          <View className="items-end">
            <TouchableOpacity
              onPress={logout}
              disabled={loggingOut}
              className="h-10 w-10 rounded-full bg-white/20 items-center justify-center mb-2"
            >
              <MaterialCommunityIcons name={loggingOut ? "progress-clock" : "logout"} size={20} color="#fff7ed" />
            </TouchableOpacity>
            <View className="bg-white/15 rounded-full px-2.5 py-1 mb-1">
              <Text className="text-[10px] font-bold text-white">{approved ? "Approved" : "Pending"}</Text>
            </View>
            <View className="bg-white/15 rounded-full px-2.5 py-1">
              <Text className="text-[10px] font-bold text-white">{open ? "Open" : "Closed"}</Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-5 pt-5"
        contentContainerClassName="pb-8"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadKitchen} colors={["#f97316"]} tintColor="#f97316" />
        }
      >
        <View className="bg-white rounded-3xl p-4 mb-4 border border-orange-100">
          <Text className="text-lg font-extrabold text-stone-900 mb-3">Kitchen Status</Text>
          <View className="flex-row mb-2">
            <View className="bg-orange-50 rounded-2xl px-3 py-3 mr-2 flex-1">
              <Text className="text-[11px] text-stone-500">Admin Approval</Text>
              <Text className="text-sm font-extrabold text-stone-900 mt-1">{approved ? "Approved" : "Pending"}</Text>
            </View>
            <View className="bg-orange-50 rounded-2xl px-3 py-3 flex-1">
              <Text className="text-[11px] text-stone-500">Admin Status</Text>
              <Text className="text-sm font-extrabold text-stone-900 mt-1">{active ? "Active" : "Inactive"}</Text>
            </View>
          </View>
          <View className="flex-row">
            <View className="bg-orange-50 rounded-2xl px-3 py-3 mr-2 flex-1">
              <Text className="text-[11px] text-stone-500">Prebooking</Text>
              <Text className="text-sm font-extrabold text-stone-900 mt-1">{prebooking ? "Enabled" : "Disabled"}</Text>
            </View>
            <View className="bg-orange-50 rounded-2xl px-3 py-3 flex-1">
              <Text className="text-[11px] text-stone-500">Rating / Orders</Text>
              <Text className="text-sm font-extrabold text-stone-900 mt-1">
                {Number(kitchen?.rating || 0).toFixed(1)} / {Number(kitchen?.totalorders || 0)}
              </Text>
            </View>
          </View>
        </View>

        {completionHints.length > 0 ? (
          <View className="bg-white rounded-3xl p-4 mb-4 border border-amber-200">
            <View className="flex-row items-start">
              <View className="h-10 w-10 rounded-2xl bg-amber-100 items-center justify-center mr-3">
                <MaterialCommunityIcons name="alert-circle-outline" size={22} color="#b45309" />
              </View>
              <View className="flex-1">
                <Text className="text-base font-extrabold text-stone-900">Complete your profile</Text>
                <Text className="text-xs text-stone-500 mt-1">
                  Missing: {completionHints.slice(0, 5).join(", ")}
                  {completionHints.length > 5 ? ` +${completionHints.length - 5} more` : ""}
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate("EditKitchen")}
                  className="bg-orange-500 rounded-2xl py-3 mt-3"
                >
                  <Text className="text-white text-center font-bold">Update Kitchen Profile</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}

        <Text className="text-lg font-extrabold text-stone-900 mb-3">Kitchen Management</Text>
        {cards.map((card) => (
          <TouchableOpacity
            key={card.route}
            onPress={() => navigation.navigate(card.route)}
            className="bg-white rounded-3xl p-4 mb-3 border border-orange-100 flex-row items-center"
          >
            <View className={`h-14 w-14 rounded-2xl ${card.color} items-center justify-center`}>
              <MaterialCommunityIcons name={card.icon} size={28} color="#fff7ed" />
            </View>
            <View className="flex-1 px-4">
              <Text className="text-base font-extrabold text-stone-900">{card.title}</Text>
              <Text className="text-xs text-stone-500 mt-1" numberOfLines={2}>
                {card.subtitle}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={24} color="#f97316" />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

export default DearKitchenDashboardScreen;


