import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Modal, Platform, ScrollView, Text, TouchableOpacity, View } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import Toaster from "../../../App_Utils/Services/ToastService";
import { DearKitchenAPI } from "../Services/DearKitchenAPI";
import { useDearKitchen } from "../Contexts/DearKitchenContext";
import { resetToDearKitchenLogin } from "../../../App_Utils/Services/AuthNavigationService";

// QA PARTNER-005: a slot is now a From–To range, picked with a 12-hour (AM/PM) clock.
// It is still stored in the existing `slottime` column, as "HH:MM - HH:MM" in 24-hour
// time, so the database sort (ORDER BY slottime) stays correct and the customer
// checkout (which reads the first HH:MM as the start time) keeps working.
// Older single-time slots ("06:00") are still shown correctly.

// QA PARTNER-006: enabled after migration 011 widens slottime. Legacy single
// times remain readable, so this is safe only after the DB migration is live.
const SLOT_RANGE_SUPPORTED = true;

const toSlotValue = (date) => {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
};

const toMinutes = (date) => date.getHours() * 60 + date.getMinutes();

const formatTime12 = (date) => {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${minutes} ${suffix}`;
};

const hhmmTo12 = (value) => {
  const match = String(value || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return String(value || "").trim();
  const date = new Date();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return formatTime12(date);
};

export const formatSlotLabel = (slottime) => {
  const text = String(slottime || "").trim();
  if (!text) return "—";
  const parts = text.split(/\s*-\s*/);
  if (parts.length === 2) return `${hhmmTo12(parts[0])} – ${hhmmTo12(parts[1])}`;
  return hhmmTo12(text);
};

const atTime = (hours, minutes = 0) => {
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
};

const TimeslotsScreen = ({ navigation }) => {
  const { kitchenId, partnerId, hydrating, isAuthenticated } = useDearKitchen();
  const { setLoading } = useLoading();
  const [mealTypes, setMealTypes] = useState([]);
  const [timeslots, setTimeslots] = useState([]);
  const [selectedMealType, setSelectedMealType] = useState(null);
  const [fromTime, setFromTime] = useState(null);
  const [toTime, setToTime] = useState(null);
  const [iosPickerField, setIosPickerField] = useState(null);
  const [slotError, setSlotError] = useState("");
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
      const [mealRes, slotRes] = await Promise.all([
        DearKitchenAPI.GET("mealtypes"),
        DearKitchenAPI.GET(`timeslots/${encodeURIComponent(kitchenId)}`),
      ]);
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

  const openAddSlot = (meal) => {
    setSlotError("");
    setSelectedMealType(meal);
    setFromTime(null);
    setToTime(null);
    setIosPickerField(null);
  };

  const closeAddSlot = () => {
    setSelectedMealType(null);
    setFromTime(null);
    setToTime(null);
    setIosPickerField(null);
  };

  const pickTime = (field) => {
    const current = field === "from" ? fromTime : toTime;
    const fallback = field === "from" ? atTime(7) : fromTime ? new Date(fromTime.getTime() + 2 * 60 * 60 * 1000) : atTime(9);
    const apply = (date) => (field === "from" ? setFromTime(date) : setToTime(date));

    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        mode: "time",
        is24Hour: false,
        value: current || fallback,
        onChange: (event, date) => {
          if (event.type === "set" && date) apply(date);
        },
      });
      return;
    }
    if (!current) apply(fallback);
    setIosPickerField(field);
  };

  const saveSlot = async () => {
    if (!selectedMealType) return;
    if (!fromTime) {
      Toaster.errortop(SLOT_RANGE_SUPPORTED ? "Please choose both From and To times" : "Please choose a start time");
      return;
    }
    if (SLOT_RANGE_SUPPORTED) {
      if (!toTime) {
        Toaster.errortop("Please choose both From and To times");
        return;
      }
      if (toMinutes(toTime) <= toMinutes(fromTime)) {
        Toaster.errortop("To time must be after From time");
        return;
      }
    }
    const slottime = SLOT_RANGE_SUPPORTED
      ? `${toSlotValue(fromTime)} - ${toSlotValue(toTime)}`
      : toSlotValue(fromTime);
    const mealTypeId = selectedMealType?.mealtypeid || selectedMealType?.transid;
    const duplicate = (groupedSlots[String(mealTypeId)] || []).some(
      (slot) => String(slot?.slottime || "").trim() === slottime
    );
    if (duplicate) {
      Toaster.errortop("This timeslot already exists");
      return;
    }

    setLoading(true, "Adding timeslot...");
    setSlotError("");
    try {
      await DearKitchenAPI.POST("timeslots", {
        kitchenid: kitchenId,
        mealtypeid: mealTypeId,
        slottime,
        rcu: partnerId,
      });
      Toaster.successtop("Timeslot added");
      closeAddSlot();
      loadData();
    } catch (error) {
      setSlotError(error?.message || "Failed to add timeslot");
      Alert.alert("Error", error?.message || "Failed to add timeslot");
    } finally {
      setLoading(false);
    }
  };

  const deleteSlot = (slot) => {
    Alert.alert("Delete Timeslot", `Remove ${formatSlotLabel(slot?.slottime)}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setLoading(true, "Deleting timeslot...");
          try {
            // QA PARTNER-005: the API deletes by `slotid` (req.body.slotid). The app
            // used to send `timeslotid`, so every delete returned 404 "Not found".
            await DearKitchenAPI.DELETE("timeslots", {
              slotid: slot?.slotid || slot?.timeslotid || slot?.transid,
              kitchenid: kitchenId,
              luu: partnerId,
            });
            Toaster.successtop("Timeslot removed");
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

  const updateWebTime = (field, text) => {
    const match = /^(\d{2}):(\d{2})$/.exec(text);
    const next = match ? atTime(Number(match[1]), Number(match[2])) : null;
    if (field === "from") setFromTime(next);
    else setToTime(next);
  };

  const renderTimeField = (label, value, field) => Platform.OS === "web" ? (
    <View className="flex-1 bg-orange-50 border border-orange-100 rounded-2xl px-3 py-3">
      <Text className="text-xs font-bold text-stone-500">{label}</Text>
      {React.createElement("input", {
        type: "time",
        "aria-label": `${label} time`,
        value: value ? toSlotValue(value) : "",
        onChange: (event) => updateWebTime(field, event.currentTarget.value),
        onInput: (event) => updateWebTime(field, event.currentTarget.value),
        style: { width: "100%", marginTop: 6, fontSize: 18, background: "transparent", border: 0 },
      })}
      <Text className="mt-1 text-sm text-stone-700">{value ? formatTime12(value) : "Choose time"}</Text>
    </View>
  ) : (
    <TouchableOpacity
      onPress={() => pickTime(field)}
      className={`flex-1 bg-orange-50 border rounded-2xl px-3 py-3 ${iosPickerField === field ? "border-orange-500" : "border-orange-100"}`}
    >
      <Text className="text-xs font-bold text-stone-500">{label}</Text>
      <Text className={`text-lg font-extrabold mt-1 ${value ? "text-stone-900" : "text-stone-400"}`}>
        {value ? formatTime12(value) : "Select time"}
      </Text>
    </TouchableOpacity>
  );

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
                <TouchableOpacity onPress={() => openAddSlot(meal)} className="bg-orange-500 rounded-full p-2">
                  <MaterialCommunityIcons name="plus" size={18} color="#fff7ed" />
                </TouchableOpacity>
              </View>

              {slots.length === 0 ? (
                <Text className="text-xs text-stone-400">No timeslots added</Text>
              ) : (
                <>
                  <View className="flex-row flex-wrap">
                    {slots.map((slot, index) => (
                      <TouchableOpacity
                        key={slot?.slotid || slot?.timeslotid || slot?.transid || index}
                        onPress={() => deleteSlot(slot)}
                        className="bg-orange-50 border border-orange-100 rounded-full px-3 py-2 mr-2 mb-2 flex-row items-center"
                      >
                        <Text className="text-sm font-bold text-orange-800">{formatSlotLabel(slot?.slottime)}</Text>
                        <MaterialCommunityIcons name="close" size={14} color="#f97316" style={{ marginLeft: 6 }} />
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text className="text-[11px] text-stone-400 mt-1">Tap a slot to remove it</Text>
                </>
              )}
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={!!selectedMealType} transparent animationType="slide" onRequestClose={closeAddSlot}>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-[32px] p-5">
            <Text className="text-xl font-extrabold text-stone-900">Add Timeslot</Text>
            <Text className="text-xs text-stone-500 mt-1 mb-4">
              {selectedMealType?.mealtypename || selectedMealType?.name || "Meal"} • customers can order for this time window
            </Text>

            <View className="flex-row">
              {renderTimeField(SLOT_RANGE_SUPPORTED ? "From" : "Starts at", fromTime, "from")}
              {SLOT_RANGE_SUPPORTED ? (
                <>
                  <View className="w-3" />
                  {renderTimeField("To", toTime, "to")}
                </>
              ) : null}
            </View>

            {Platform.OS === "ios" && iosPickerField ? (
              <DateTimePicker
                mode="time"
                display="spinner"
                value={(iosPickerField === "from" ? fromTime : toTime) || atTime(7)}
                onChange={(event, date) => {
                  if (!date) return;
                  if (iosPickerField === "from") setFromTime(date);
                  else setToTime(date);
                }}
              />
            ) : null}

            {!!slotError && <Text accessibilityRole="alert" className="mt-3 text-red-700">{slotError}</Text>}
            <View className="flex-row mt-5">
              <TouchableOpacity onPress={closeAddSlot} className="flex-1 bg-stone-100 py-4 rounded-2xl mr-2">
                <Text className="text-stone-700 text-center font-bold">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={saveSlot} className="flex-1 bg-orange-500 py-4 rounded-2xl ml-2">
                <Text className="text-white text-center font-bold">Save Slot</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default TimeslotsScreen;
