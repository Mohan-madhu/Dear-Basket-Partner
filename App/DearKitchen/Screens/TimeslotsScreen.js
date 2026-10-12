import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Platform, ScrollView, Text, TouchableOpacity, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import Toaster from "../../../App_Utils/Services/ToastService";
import { DearKitchenAPI } from "../Services/DearKitchenAPI";
import { useDearKitchen } from "../Contexts/DearKitchenContext";
import { resetToDearKitchenLogin } from "../../../App_Utils/Services/AuthNavigationService";

const formatSlotTime = (date) => {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
};

const TimeslotsScreen = ({ navigation }) => {
  const { kitchenId, partnerId, hydrating, isAuthenticated } = useDearKitchen();
  const { setLoading } = useLoading();
  const [mealTypes, setMealTypes] = useState([]);
  const [timeslots, setTimeslots] = useState([]);
  const [selectedMealType, setSelectedMealType] = useState(null);
  const [showPicker, setShowPicker] = useState(false);
  const loginAlertShown = useRef(false);

  const requireLoginAgain = useCallback(() => {
    if (loginAlertShown.current) return;
    loginAlertShown.current = true;
    Alert.alert("Login Required", "Your kitchen session is missing. Please login again.", [
      { text: "OK", onPress: () => resetToDearKitchenLogin(navigation) },
    ]);
  }, [navigation]);

  const loadData = useCallback(async () => {
    if (!kitchenId) {
      if (!hydrating) {
        requireLoginAgain();
      }
      return;
    }
      setLoading(true, "Loading meal slots...");
    try {
      // Request meal types and timeslots. Backend expects kitchenid as a path param.
      let timeslotUrl = `timeslots/${encodeURIComponent(kitchenId)}`;
      // If a meal type is selected, pass it as a query param (backend reads req.query.mealtypeid)
      if (selectedMealType) {
        const mtid = selectedMealType?.mealtypeid || selectedMealType?.transid;
        timeslotUrl += `?mealtypeid=${encodeURIComponent(mtid)}`;
      }
      const [mealRes, slotRes] = await Promise.all([
        DearKitchenAPI.GET("mealtypes"),
        DearKitchenAPI.GET(timeslotUrl),
      ]);
      
      console.log("Meal types response:", mealRes);
      console.log("Timeslots response:", slotRes);

      // responses handled below
      setMealTypes(Array.isArray(mealRes?.Response) ? mealRes.Response : []);
      setTimeslots(Array.isArray(slotRes?.Response) ? slotRes.Response : []);
    } catch (error) {
      console.error("Timeslots load error:", error);
      Alert.alert("Error", "Failed to load meal timeslots");
    } finally {
      setLoading(false);
    }
  }, [hydrating, kitchenId, requireLoginAgain, setLoading]);

  useEffect(() => {
    if (!hydrating && !isAuthenticated) {
      requireLoginAgain();
      return;
    }
    loadData();
  }, [hydrating, isAuthenticated, loadData, requireLoginAgain]);

  const groupedSlots = useMemo(() => {
    return timeslots.reduce((acc, slot) => {
      const key = String(slot?.mealtypeid || "");
      acc[key] = acc[key] || [];
      acc[key].push(slot);
      return acc;
    }, {});
  }, [timeslots]);

  const addSlot = async (date) => {
    if (!selectedMealType) return;
    setShowPicker(false);
    setLoading(true, "Adding timeslot...");
    try {
      await DearKitchenAPI.POST("timeslots", {
        kitchenid: kitchenId,
        mealtypeid: selectedMealType?.mealtypeid || selectedMealType?.transid,
        slottime: formatSlotTime(date),
        rcu: partnerId,
      });
      Toaster.successtop("Timeslot added");
      loadData();
    } catch (error) {
      Alert.alert("Error", error?.message || "Failed to add timeslot");
    } finally {
      setLoading(false);
    }
  };

  const deleteSlot = (slot) => {
    Alert.alert("Delete Timeslot", "Remove this timeslot?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setLoading(true, "Deleting timeslot...");
          try {
            await DearKitchenAPI.DELETE("timeslots", {
              timeslotid: slot?.timeslotid || slot?.transid,
              kitchenid: kitchenId,
              luu: partnerId,
            });
            loadData();
          } catch (error) {
            Alert.alert("Error", error?.message || "Failed to delete timeslot");
          } finally {
            setLoading(false);
          }
        },
      },
    ]);
  };

  return (
    <View className="flex-1 bg-orange-50">
      <View className="bg-orange-500 px-5 pt-7 pb-3 rounded-b-xl flex-row items-center">
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-3">
          <MaterialCommunityIcons name="chevron-left" size={30} color="#fff7ed" />
        </TouchableOpacity>
        <View>
          <Text className="text-2xl font-extrabold text-white">Meal Timeslots</Text>
          <Text className="text-xs text-orange-100 mt-1">Set serving times by meal type</Text>
        </View>
      </View>

      <ScrollView className="flex-1 px-5 pt-5" contentContainerClassName="pb-8">
        {mealTypes.map((meal) => {
          const mealTypeId = meal?.mealtypeid || meal?.transid;
          const slots = groupedSlots[String(mealTypeId)] || [];
          return (
            <View key={mealTypeId} className="bg-white rounded-3xl p-4 mb-4 border border-orange-100">
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center">
                  <View className="h-10 w-10 rounded-2xl bg-orange-100 items-center justify-center mr-3">
                    <MaterialCommunityIcons name="silverware-fork-knife" size={20} color="#f97316" />
                  </View>
                  <Text className="text-lg font-extrabold text-stone-900">
                    {meal?.mealtypename || meal?.name || "Meal Type"}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setSelectedMealType(meal);
                    setShowPicker(true);
                  }}
                  className="bg-orange-500 rounded-full p-2"
                >
                  <MaterialCommunityIcons name="plus" size={18} color="#fff7ed" />
                </TouchableOpacity>
              </View>

              {slots.length === 0 ? (
                <Text className="text-xs text-stone-400">No timeslots added</Text>
              ) : (
                <View className="flex-row flex-wrap">
                  {slots.map((slot, index) => (
                    <TouchableOpacity
                      key={slot?.timeslotid || slot?.transid || index}
                      onLongPress={() => deleteSlot(slot)}
                      className="bg-orange-50 border border-orange-100 rounded-full px-3 py-2 mr-2 mb-2 flex-row items-center"
                    >
                      <Text className="text-sm font-bold text-orange-800">{slot?.slottime}</Text>
                      <MaterialCommunityIcons name="close" size={14} color="#f97316" style={{ marginLeft: 6 }} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

      {showPicker ? (
        <DateTimePicker
          mode="time"
          value={new Date()}
          is24Hour
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(event, selectedDate) => {
            if (event.type === "dismissed") {
              setShowPicker(false);
              return;
            }
            if (selectedDate) addSlot(selectedDate);
          }}
        />
      ) : null}
    </View>
  );
};

export default TimeslotsScreen;

