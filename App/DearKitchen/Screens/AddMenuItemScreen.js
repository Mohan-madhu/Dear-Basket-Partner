import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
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
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRoute } from "@react-navigation/native";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import { API } from "../../../App_Utils/Services/APIService";
import Toaster from "../../../App_Utils/Services/ToastService";
import { DearKitchenAPI, getKitchenImageUrl } from "../Services/DearKitchenAPI";
import { useDearKitchen } from "../Contexts/DearKitchenContext";
import { resetToDearKitchenLogin } from "../../../App_Utils/Services/AuthNavigationService";

const AddMenuItemScreen = ({ navigation }) => {
  const route = useRoute();
  const { mealtype, category, item } = route.params || {};
  const isEdit = !!item;
  const { kitchenId, partnerId, hydrating, isAuthenticated } = useDearKitchen();
  const { setLoading } = useLoading();
  const [form, setForm] = useState({
    itemname: item?.itemname || "",
    description: item?.description || "",
    price: item?.price?.toString?.() || "",
    imageurl: item?.imageurl || "",
    isveg: Number(item?.isveg ?? 1) === 1,
    isavailable: Number(item?.isavailable ?? 1) === 1,
    isnew: Number(item?.isnew || 0) === 1,
  });
  const [fileInfo, setFileInfo] = useState(null);
  const loginAlertShown = useRef(false);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const requireLoginAgain = useCallback(() => {
    if (loginAlertShown.current) return;
    loginAlertShown.current = true;
    Alert.alert("Login Required", "Your kitchen session is missing. Please login again.", [
      { text: "OK", onPress: () => resetToDearKitchenLogin(navigation) },
    ]);
  }, [navigation]);

  useEffect(() => {
    if (!hydrating && (!isAuthenticated || !kitchenId)) {
      requireLoginAgain();
    }
  }, [hydrating, isAuthenticated, kitchenId, requireLoginAgain]);

  const pickImage = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "image/jpg"],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      // Keep picked file in `fileInfo` only for preview/upload. Do not write
      // the local file URI into `form.imageurl` (server path) until upload.
      setFileInfo({ uri: asset.uri, name: asset.name, type: asset.mimeType });
    } catch (error) {
      console.error("Menu item image pick error:", error);
      Toaster.errortop("Failed to select image");
    }
  };

  const saveItem = async () => {
    if (!kitchenId) {
      requireLoginAgain();
      return;
    }
    if (!form.itemname.trim()) {
      Toaster.errortop("Item name is required");
      return;
    }
    if (!form.price || Number.isNaN(Number(form.price))) {
      Toaster.errortop("Valid price is required");
      return;
    }

    setLoading(true, isEdit ? "Updating menu item..." : "Adding menu item...");
    try {
      let imageurl = form.imageurl;
      if (fileInfo) {
        const uploadRes = await API.UPLOAD("FileUpload", fileInfo, { path: "DearKitchen/MenuItems" });
        imageurl = uploadRes?.virtualPath || imageurl;
      }

      const payload = {
        itemid: item?.itemid || item?.transid,
        kitchenid: kitchenId,
        mealtypeid: mealtype?.mealtypeid || mealtype?.transid,
        categoryid: category?.categoryid || category?.transid,
        itemname: form.itemname,
        description: form.description,
        price: Number(form.price),
        imageurl: imageurl || "No Image Uploaded",
        isveg: form.isveg ? 1 : 0,
        isavailable: form.isavailable ? 1 : 0,
        isnew: form.isnew ? 1 : 0,
        isactive: 1,
        rcu: partnerId,
        luu: partnerId,
      };

      if (isEdit) {
        await DearKitchenAPI.PUT("menuitems", payload);
      } else {
        await DearKitchenAPI.POST("menuitems", payload);
      }
      Toaster.successtop(isEdit ? "Item updated" : "Item added");
      navigation.navigate({
        name: "MenuManager",
        params: {
          refreshMenuAt: Date.now(),
          refreshMealTypeId: mealtype?.mealtypeid || mealtype?.transid,
        },
        merge: true,
      });
    } catch (error) {
      console.error("Save menu item error:", error);
      Alert.alert("Error", error?.message || "Failed to save item");
    } finally {
      setLoading(false);
    }
  };

  const imageUri = fileInfo?.uri || getKitchenImageUrl(form.imageurl);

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
          <Text className="text-2xl font-extrabold text-white">{isEdit ? "Edit Item" : "Add Item"}</Text>
          <Text className="text-xs text-orange-100 mt-1" numberOfLines={1}>
            {category?.categoryname || "Menu category"}
          </Text>
        </View>
      </View>

      <ScrollView className="flex-1 px-5 pt-5" contentContainerClassName="pb-8">
        <View className="bg-white rounded-3xl p-4 border border-orange-100">
          <TouchableOpacity
            onPress={pickImage}
            className="h-40 rounded-2xl bg-orange-50 border border-dashed border-orange-300 items-center justify-center overflow-hidden mb-4"
          >
            {imageUri ? (
              <Image
                cachePolicy="memory-disk"
                source={{ uri: imageUri }}
                className="h-full w-full"
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            ) : (
              <>
                <MaterialCommunityIcons name="food-variant" size={38} color="#f97316" />
                <Text className="text-orange-700 font-bold mt-2">Upload item image</Text>
              </>
            )}
          </TouchableOpacity>

          <Text className="text-xs font-bold text-stone-600 mb-1.5">Item Name</Text>
          <TextInput
            value={form.itemname}
            onChangeText={(value) => update("itemname", value)}
            placeholder="Paneer meal, veg thali..."
            placeholderTextColor="#a8a29e"
            className="bg-orange-50 border border-orange-100 rounded-2xl px-3 py-3 mb-4 text-stone-900"
          />

          <Text className="text-xs font-bold text-stone-600 mb-1.5">Description</Text>
          <TextInput
            value={form.description}
            onChangeText={(value) => update("description", value)}
            placeholder="Short item description"
            placeholderTextColor="#a8a29e"
            multiline
            className="bg-orange-50 border border-orange-100 rounded-2xl px-3 py-3 mb-4 min-h-[90px] text-stone-900"
          />

          <Text className="text-xs font-bold text-stone-600 mb-1.5">Price</Text>
          <TextInput
            value={form.price}
            onChangeText={(value) => update("price", value.replace(/[^0-9.]/g, ""))}
            placeholder="0.00"
            placeholderTextColor="#a8a29e"
            keyboardType="numeric"
            className="bg-orange-50 border border-orange-100 rounded-2xl px-3 py-3 mb-4 text-stone-900"
          />

          {[
            ["isveg", "Vegetarian"],
            ["isavailable", "Available"],
            ["isnew", "New Item"],
          ].map(([key, label]) => (
            <View key={key} className="flex-row items-center justify-between py-3 border-t border-orange-100">
              <Text className="text-sm font-bold text-stone-800">{label}</Text>
              <Switch value={form[key]} onValueChange={(value) => update(key, value)} />
            </View>
          ))}
        </View>

        <TouchableOpacity onPress={saveItem} className="bg-orange-500 rounded-2xl py-4 mt-5">
          <Text className="text-white text-center font-extrabold text-base">
            {isEdit ? "Update Item" : "Add Item"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default AddMenuItemScreen;
