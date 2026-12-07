import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as DocumentPicker from "expo-document-picker";
import * as Location from "expo-location";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import { API } from "../../../App_Utils/Services/APIService";
import Toaster from "../../../App_Utils/Services/ToastService";
import { DearKitchenAPI, getKitchenImageUrl } from "../Services/DearKitchenAPI";
import { useDearKitchen } from "../Contexts/DearKitchenContext";
import { resetToDearKitchenLogin } from "../../../App_Utils/Services/AuthNavigationService";

// QA PARTNER-003: cook gender is a fixed choice (same options as the Admin app),
// rendered as buttons instead of a free-text field.
const cookGenderOptions = ["Male", "Female", "Other"];

const fields = [
  ["kitchenname", "Kitchen Name"],
  ["description", "Description", true],
  ["cuisinetype", "Cuisine Type"],
  ["fssainumber", "FSSAI Number"],
  ["address", "Address", true],
  ["city", "City"],
  ["state", "State"],
  ["pincode", "Pincode"],
  ["latitude", "Latitude"],
  ["longitude", "Longitude"],
];

const payoutFields = [
  ["payoutaccountname", "Account Holder Name"],
  ["payoutgpaynumber", "GPay Number"],
  ["payoutbankname", "Bank Name"],
  ["payoutaccountnumber", "Account Number"],
  ["payoutifsc", "IFSC Code"],
];

const getKitchenForm = (kitchen = {}) => ({
  kitchenname: kitchen?.kitchenname || "",
  description: kitchen?.description || "",
  cuisinetype: kitchen?.cuisinetype || "",
  cookgender: kitchen?.cookgender || "",
  fssainumber: kitchen?.fssainumber || "",
  profileimage: kitchen?.profileimage || "",
  coverimage: kitchen?.coverimage || "",
  address: kitchen?.address || kitchen?.addressline1 || "",
  city: kitchen?.city || "",
  state: kitchen?.state || "",
  pincode: kitchen?.pincode || "",
  latitude: kitchen?.latitude?.toString?.() || "",
  longitude: kitchen?.longitude?.toString?.() || "",
  isopen: Number(kitchen?.isopen || 0) === 1,
  allowprebooking: Number(kitchen?.allowprebooking || 0) === 1,
  ishalal: Number(kitchen?.ishalal || 0) === 1,
  ispureveg: Number(kitchen?.ispureveg || 0) === 1,
  payoutaccountname: kitchen?.payoutaccountname || "",
  payoutgpaynumber: kitchen?.payoutgpaynumber || "",
  payoutbankname: kitchen?.payoutbankname || "",
  payoutaccountnumber: kitchen?.payoutaccountnumber || "",
  payoutifsc: kitchen?.payoutifsc || "",
});

// QA PARTNER-003: defined outside EditKitchenScreen. When it was declared inside
// the screen, every keystroke created a new component type, so React remounted
// both image cards and the images reloaded (flicker).
const KitchenImageField = React.memo(({ title, uri, onPress }) => (
  <View className="bg-white rounded-3xl p-4 border border-orange-100 mb-3">
    <Text className="text-sm font-extrabold text-stone-800 mb-3">{title}</Text>
    <TouchableOpacity
      onPress={onPress}
      className="h-36 rounded-2xl bg-orange-50 border border-dashed border-orange-300 items-center justify-center overflow-hidden"
    >
      {uri ? (
        <Image
          cachePolicy="memory-disk"
          source={{ uri }}
          className="h-full w-full"
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
        />
      ) : (
        <>
          <MaterialCommunityIcons name="image-plus" size={34} color="#f97316" />
          <Text className="text-xs font-semibold text-orange-700 mt-2">Upload image</Text>
        </>
      )}
    </TouchableOpacity>
  </View>
));

const EditKitchenScreen = ({ navigation }) => {
  const { kitchen, partnerId, hydrating, isAuthenticated, setKitchen, refreshKitchen } = useDearKitchen();
  const { setLoading } = useLoading();
  const [form, setForm] = useState(() => getKitchenForm(kitchen));
  const [files, setFiles] = useState({ profileimage: null, coverimage: null });
  const loginAlertShown = useRef(false);

  const requireLoginAgain = useCallback(() => {
    if (loginAlertShown.current) return;
    loginAlertShown.current = true;
    Alert.alert("Login Required", "Your kitchen session is missing. Please login again.", [
      { text: "OK", onPress: () => resetToDearKitchenLogin(navigation) },
    ]);
  }, [navigation]);

  useEffect(() => {
    if (!hydrating && (!isAuthenticated || !partnerId)) {
      requireLoginAgain();
      return;
    }
    if (!partnerId) return;

    let mounted = true;
    const loadFreshKitchen = async () => {
      setLoading(true, "Loading kitchen profile...");
      try {
        const freshKitchen = await refreshKitchen(partnerId);
        if (mounted && freshKitchen) {
          setForm(getKitchenForm(freshKitchen));
        }
      } catch (error) {
        Alert.alert("Error", error?.message || "Failed to load kitchen profile");
      } finally {
        setLoading(false);
      }
    };

    loadFreshKitchen();

    return () => {
      mounted = false;
    };
  }, [hydrating, isAuthenticated, partnerId, refreshKitchen, requireLoginAgain, setLoading]);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const pickImage = async (key) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "image/jpg"],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      setFiles((prev) => ({
        ...prev,
        [key]: { uri: asset.uri, name: asset.name, type: asset.mimeType },
      }));
      // Do not write local file URI into the form field. Keep preview in `files`
      // and only set the form field when upload completes.
    } catch (error) {
      console.error("Kitchen image pick error:", error);
      Toaster.errortop("Failed to select image");
    }
  };

  const uploadIfNeeded = async (key, path) => {
    if (!files[key]) return form[key];
    const uploadRes = await API.UPLOAD("FileUpload", files[key], { path });
    return uploadRes?.virtualPath || form[key];
  };

  const useCurrentLocation = async () => {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        Toaster.errortop("Location permission is required");
        return;
      }

      setLoading(true, "Getting current location...");
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      update("latitude", String(position.coords.latitude));
      update("longitude", String(position.coords.longitude));
      Toaster.successtop("Location updated");
    } catch (error) {
      Alert.alert("Error", error?.message || "Failed to get current location");
    } finally {
      setLoading(false);
    }
  };

  const openGoogleMaps = () => {
    if (!form.latitude || !form.longitude) {
      Toaster.errortop("Latitude and longitude are required");
      return;
    }
    Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${form.latitude},${form.longitude}`)}`
    );
  };

  const saveKitchen = async () => {
    const kitchenid = kitchen?.kitchenid || kitchen?.transid;
    if (!kitchenid) {
      requireLoginAgain();
      return;
    }
    if (!form.kitchenname.trim()) {
      Toaster.errortop("Kitchen name is required");
      return;
    }
    if (!form.address.trim() || !form.city.trim() || !form.state.trim() || !form.pincode.trim()) {
      Toaster.errortop("Address, city, state, and pincode are required");
      return;
    }

    setLoading(true, "Saving kitchen details...");
    try {
      const profileimage = await uploadIfNeeded("profileimage", "DearKitchen/Profile");
      const coverimage = await uploadIfNeeded("coverimage", "DearKitchen/Cover");
      const payload = {
        kitchenid,
        kitchenname: form.kitchenname,
        description: form.description,
        cuisinetype: form.cuisinetype,
        cookgender: form.cookgender,
        fssainumber: form.fssainumber,
        profileimage,
        coverimage,
        address: form.address,
        city: form.city,
        state: form.state,
        pincode: form.pincode,
        latitude: form.latitude,
        longitude: form.longitude,
        isopen: form.isopen ? 1 : 0,
        allowprebooking: form.allowprebooking ? 1 : 0,
        ishalal: form.ishalal ? 1 : 0,
        ispureveg: form.ispureveg ? 1 : 0,
        payoutaccountname: form.payoutaccountname,
        payoutgpaynumber: form.payoutgpaynumber,
        payoutbankname: form.payoutbankname,
        payoutaccountnumber: form.payoutaccountnumber,
        payoutifsc: form.payoutifsc,
        luu: partnerId,
      };

      const res = await DearKitchenAPI.PUT("Kitchens", payload);
      const responseKitchen = Array.isArray(res?.Response) && res.Response[0] ? res.Response[0] : null;
      if (responseKitchen) {
        await setKitchen({ ...kitchen, ...responseKitchen });
      } else {
        await refreshKitchen(partnerId);
      }
      Toaster.successtop("Kitchen updated");
      navigation.goBack();
    } catch (error) {
      console.error("Kitchen update error:", error);
      Alert.alert("Error", error?.message || "Failed to update kitchen");
    } finally {
      setLoading(false);
    }
  };

  const profileImageUri = files.profileimage?.uri || getKitchenImageUrl(form.profileimage);
  const coverImageUri = files.coverimage?.uri || getKitchenImageUrl(form.coverimage);
  const pickProfileImage = useCallback(() => pickImage("profileimage"), []);
  const pickCoverImage = useCallback(() => pickImage("coverimage"), []);

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-orange-50"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View className="bg-orange-500 px-5 pt-7 pb-3 rounded-b-xl flex-row items-center">
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-3">
          <MaterialCommunityIcons name="chevron-left" size={30} color="#fff7ed" />
        </TouchableOpacity>
        <View>
          <Text className="text-2xl font-extrabold text-white">Kitchen Details</Text>
          <Text className="text-xs text-orange-100 mt-1">Edit kitchen profile and address</Text>
        </View>
      </View>

      <ScrollView className="flex-1 px-5 pt-5" contentContainerClassName="pb-8">
        <KitchenImageField title="Profile Image" uri={profileImageUri} onPress={pickProfileImage} />
        <KitchenImageField title="Cover Image" uri={coverImageUri} onPress={pickCoverImage} />

        <View className="bg-white rounded-3xl p-4 border border-orange-100">
          {fields.map(([key, label, multiline]) => (
            <View key={key} className="mb-4">
              <Text className="text-xs font-bold text-stone-600 mb-1.5">{label}</Text>
              <TextInput
                value={form[key]}
                onChangeText={(value) => update(key, value)}
                multiline={!!multiline}
                keyboardType={["pincode", "latitude", "longitude"].includes(key) ? "numeric" : "default"}
                className={`bg-orange-50 border border-orange-100 rounded-2xl px-3 text-stone-900 ${multiline ? "min-h-[88px] py-3" : "py-3"}`}
                placeholder={label}
                placeholderTextColor="#a8a29e"
              />
            </View>
          ))}

          <View className="mb-4">
            <Text className="text-xs font-bold text-stone-600 mb-1.5">Cook Gender</Text>
            <View className="flex-row">
              {cookGenderOptions.map((gender) => {
                const selected = form.cookgender.trim().toLowerCase() === gender.toLowerCase();
                return (
                  <TouchableOpacity
                    key={gender}
                    onPress={() => update("cookgender", selected ? "" : gender)}
                    className={`flex-1 py-3 rounded-2xl border mr-2 ${selected ? "bg-orange-500 border-orange-500" : "bg-orange-50 border-orange-100"}`}
                  >
                    <Text className={`text-center font-bold ${selected ? "text-white" : "text-stone-700"}`}>{gender}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View className="flex-row mb-4">
            <TouchableOpacity onPress={useCurrentLocation} className="flex-1 bg-orange-500 rounded-2xl py-3 mr-2">
              <Text className="text-white text-center font-bold">Use Current Location</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={openGoogleMaps} className="flex-1 bg-stone-900 rounded-2xl py-3 ml-2">
              <Text className="text-white text-center font-bold">Open Maps</Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row items-center justify-between py-3 border-t border-orange-100">
            <View className="flex-1 pr-3">
              <Text className="text-sm font-bold text-stone-800">Kitchen Open</Text>
              <Text className="text-xs text-stone-500 mt-1">Allow customers to see the kitchen as open.</Text>
            </View>
            <Switch value={form.isopen} onValueChange={(value) => update("isopen", value)} />
          </View>
          <View className="flex-row items-center justify-between py-3 border-t border-orange-100">
            <View className="flex-1 pr-3">
              <Text className="text-sm font-bold text-stone-800">Allow Prebooking</Text>
              <Text className="text-xs text-stone-500 mt-1">Accept scheduled/prebooked food orders.</Text>
            </View>
            <Switch value={form.allowprebooking} onValueChange={(value) => update("allowprebooking", value)} />
          </View>
          <View className="flex-row items-center justify-between py-3 border-t border-orange-100">
            <Text className="text-sm font-bold text-stone-800">Halal Kitchen</Text>
            <Switch value={form.ishalal} onValueChange={(value) => update("ishalal", value)} />
          </View>
          <View className="flex-row items-center justify-between py-3 border-t border-orange-100">
            <Text className="text-sm font-bold text-stone-800">Pure Veg</Text>
            <Switch value={form.ispureveg} onValueChange={(value) => update("ispureveg", value)} />
          </View>
        </View>

        <View className="bg-white rounded-3xl p-4 border border-orange-100 mt-4">
          <Text className="text-base font-extrabold text-stone-900 mb-1">Payout Details</Text>
          <Text className="text-xs text-stone-500 mb-4">Used by admin/accounts for partner settlement.</Text>

          {payoutFields.map(([key, label]) => (
            <View key={key} className="mb-4">
              <Text className="text-xs font-bold text-stone-600 mb-1.5">{label}</Text>
              <TextInput
                value={form[key]}
                onChangeText={(value) => update(key, key === "payoutifsc" ? value.toUpperCase() : value)}
                keyboardType={key === "payoutgpaynumber" ? "phone-pad" : "default"}
                className="bg-orange-50 border border-orange-100 rounded-2xl px-3 py-3 text-stone-900"
                placeholder={label}
                placeholderTextColor="#a8a29e"
              />
            </View>
          ))}
        </View>

        <TouchableOpacity onPress={saveKitchen} className="bg-orange-500 rounded-2xl py-4 mt-5">
          <Text className="text-white text-center font-extrabold text-base">Save Kitchen</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default EditKitchenScreen;

