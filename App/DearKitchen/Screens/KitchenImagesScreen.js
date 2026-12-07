import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Image } from "expo-image";
import * as DocumentPicker from "expo-document-picker";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import { API } from "../../../App_Utils/Services/APIService";
import Toaster from "../../../App_Utils/Services/ToastService";
import { DearKitchenAPI, getKitchenImageUrl } from "../Services/DearKitchenAPI";
import { useDearKitchen } from "../Contexts/DearKitchenContext";
import { resetToDearKitchenLogin } from "../../../App_Utils/Services/AuthNavigationService";

const imageTypes = ["shop", "food", "interior", "other"];

const KitchenImagesScreen = ({ navigation }) => {
  const { kitchenId, partnerId, hydrating, isAuthenticated } = useDearKitchen();
  const { setLoading } = useLoading();
  const [images, setImages] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState({ imagetype: "food", imagedesc: "", imageurl: "" });
  const [fileInfo, setFileInfo] = useState(null);
  const loginAlertShown = useRef(false);

  const requireLoginAgain = useCallback(() => {
    if (loginAlertShown.current) return;
    loginAlertShown.current = true;
    Alert.alert("Login Required", "Your kitchen session is missing. Please login again.", [
      { text: "OK", onPress: () => resetToDearKitchenLogin(navigation) },
    ]);
  }, [navigation]);

  const loadImages = useCallback(async () => {
    if (!kitchenId) {
      if (!hydrating) {
        requireLoginAgain();
      }
      return;
    }
    setLoading(true, "Loading kitchen images...");
    try {
      const res = await DearKitchenAPI.GET(`kitchenimages/${kitchenId}`);
      setImages(Array.isArray(res?.Response) ? res.Response : []);
    } catch (error) {
      console.error("Kitchen images error:", error);
      Alert.alert("Error", "Failed to load kitchen images");
    } finally {
      setLoading(false);
    }
  }, [hydrating, kitchenId, requireLoginAgain, setLoading]);

  useEffect(() => {
    if (!hydrating && !isAuthenticated) {
      requireLoginAgain();
      return;
    }
    loadImages();
  }, [hydrating, isAuthenticated, loadImages, requireLoginAgain]);

  const pickImage = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "image/jpg"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) return;
      // Keep the picked file info in `fileInfo` for preview and upload.
      // Do NOT overwrite `form.imageurl` with local file:// URI to avoid leaking
      // the local path into saved data; `form.imageurl` should hold server paths.
      setFileInfo({ uri: asset.uri, name: asset.name, type: asset.mimeType });
      setForm((prev) => ({ ...prev }));
    } catch (error) {
      console.error("Kitchen image pick error:", error);
      Alert.alert("Error", "Failed to select image");
    }
  };

  const pickMultipleImages = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "image/jpg"],
        copyToCacheDirectory: true,
        multiple: true,
      });
      if (result.canceled) return;
      const assets = result.assets || [];
      if (!assets.length) return;

      setLoading(true, `Uploading ${assets.length} images...`);
      let uploaded = 0;
      for (const asset of assets) {
        const uri = asset.uri;
        const name = asset.name || uri.split('/').pop() || `image_${Date.now()}.jpg`;
        const type = asset.mimeType || asset.type || 'image/jpeg';
        const file = { uri, name, type };

        // Retry logic for transient network issues
        let attempt = 0;
        let success = false;
        while (attempt < 3 && !success) {
          attempt++;
          try {
            const uploadRes = await API.UPLOAD("FileUpload", file, { path: "DearKitchen/Gallery" });
            await DearKitchenAPI.POST("kitchenimages", {
              kitchenid: kitchenId,
              imagetype: form.imagetype,
              imagedesc: form.imagedesc,
              imageurl: uploadRes?.virtualPath || asset.uri || '',
              rcu: partnerId,
            });
            uploaded++;
            success = true;
          } catch (err) {
            console.warn(`Upload attempt ${attempt} failed for ${name}:`, err?.message || err);
            if (attempt < 3) {
              // small backoff before retrying
              await new Promise((r) => setTimeout(r, 500 * attempt));
            }
          }
        }
        if (!success) {
          console.error('Failed to upload file after retries:', name);
          Toaster.errortop(`Failed: ${name}`);
        }

        // small pause between uploads to avoid overwhelming network/server
        await new Promise((r) => setTimeout(r, 300));
      }
      Toaster.successtop(`${uploaded} images uploaded`);
      setModalVisible(false);
      resetForm();
      loadImages();
    } catch (err) {
      console.error('Multiple upload error:', err);
      Alert.alert('Error', err?.message || 'Failed to upload images');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setForm({ imagetype: "food", imagedesc: "", imageurl: "" });
    setFileInfo(null);
  };

  const addImage = async () => {
    if (!fileInfo) {
      Toaster.errortop("Please upload an image");
      return;
    }
    setLoading(true, "Adding kitchen image...");
    try {
      const uploadRes = await API.UPLOAD("FileUpload", fileInfo, { path: "DearKitchen/Gallery" });
      await DearKitchenAPI.POST("kitchenimages", {
        kitchenid: kitchenId,
        imagetype: form.imagetype,
        imagedesc: form.imagedesc,
        imageurl: uploadRes?.virtualPath || form.imageurl,
        rcu: partnerId,
      });
      Toaster.successtop("Image added");
      setModalVisible(false);
      resetForm();
      loadImages();
    } catch (error) {
      console.error("Add kitchen image error:", error);
      Alert.alert("Error", error?.message || "Failed to add image");
    } finally {
      setLoading(false);
    }
  };

  const deleteImage = (image) => {
    Alert.alert("Delete Image", "Remove this kitchen image?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setLoading(true, "Deleting image...");
          try {
            await DearKitchenAPI.DELETE("kitchenimages", {
              imageid: image?.imageid || image?.transid,
              kitchenid: kitchenId,
              luu: partnerId,
            });
            loadImages();
          } catch (error) {
            Alert.alert("Error", error?.message || "Failed to delete image");
          } finally {
            setLoading(false);
          }
        },
      },
    ]);
  };

  const toggleImage = (image) => {
    const isActive = image?.isactive == null ? true : Number(image.isactive) === 1;
    if (!isActive) {
      saveImageStatus(image, 1);
      return;
    }
    // QA PARTNER-007: the list API only returns active images, so a deactivated
    // image disappears from this screen and cannot be re-activated from the app.
    Alert.alert(
      "Hide this image?",
      "Customers will no longer see it, and it will be removed from this list. It cannot be shown again from the app.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Hide", style: "destructive", onPress: () => saveImageStatus(image, 0) },
      ]
    );
  };

  const saveImageStatus = async (image, isactive) => {
    setLoading(true, "Updating image status...");
    try {
      await DearKitchenAPI.PUT("kitchenimages", {
        ...image,
        imageid: image?.imageid || image?.transid,
        isactive,
        luu: partnerId,
      });
      loadImages();
    } catch (error) {
      Alert.alert("Error", error?.message || "Failed to update image");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-orange-50">
      <View className="bg-orange-500 px-5 pt-7 pb-3 rounded-b-xl flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <TouchableOpacity onPress={() => navigation.goBack()} className="mr-3">
            <MaterialCommunityIcons name="chevron-left" size={30} color="#fff7ed" />
          </TouchableOpacity>
          <Text className="text-2xl font-extrabold text-white">Kitchen Images</Text>
        </View>
        <TouchableOpacity onPress={() => setModalVisible(true)} className="bg-white/20 rounded-full p-2">
          <MaterialCommunityIcons name="plus" size={22} color="#fff7ed" />
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1 px-5 pt-5" contentContainerClassName="pb-8">
        {images.length === 0 ? (
          <View className="bg-white rounded-3xl p-8 items-center border border-orange-100">
            <MaterialCommunityIcons name="image-off" size={42} color="#fb923c" />
            <Text className="text-stone-600 font-bold mt-3">No kitchen images yet</Text>
          </View>
        ) : (
          images.map((image, index) => {
            const uri = getKitchenImageUrl(image?.imageurl);
            // QA PARTNER-007: sp_dk_GetKitchenImages returns only active images and
            // does not return `isactive`, so a missing value means "active".
            const active = image?.isactive == null ? true : Number(image.isactive) === 1;
            return (
              <View key={image?.imageid || image?.transid || index} className="bg-white rounded-3xl mb-4 overflow-hidden border border-orange-100">
                {uri ? (
                  <Image
                    cachePolicy="memory-disk"
                    source={{ uri }}
                    className="h-44 w-full"
                    style={{ width: '100%', height: 176 }}
                    contentFit="cover"
                  />
                ) : null}
                <View className="p-4">
                  <View className="flex-row justify-between">
                    <Text className="text-base font-extrabold text-stone-900 capitalize">{image?.imagetype || "Image"}</Text>
                    <Text className={`text-xs font-bold ${active ? "text-emerald-700" : "text-stone-400"}`}>
                      {active ? "Active" : "Inactive"}
                    </Text>
                  </View>
                  <Text className="text-xs text-stone-500 mt-1">{image?.imagedesc || "No description"}</Text>
                  <View className="flex-row mt-4">
                    {/* QA PARTNER-007: only offer Activate/Deactivate when the API returns
                        `isactive`. Today it doesn't, and a deactivated image vanishes for good,
                        so the button is hidden until the backend lists inactive images. */}
                    {image?.isactive != null ? (
                      <TouchableOpacity onPress={() => toggleImage(image)} className="flex-1 bg-lime-100 py-3 rounded-2xl mr-2">
                        <Text className="text-lime-800 text-center font-bold">{active ? "Deactivate" : "Activate"}</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity onPress={() => deleteImage(image)} className={`flex-1 bg-red-50 py-3 rounded-2xl ${image?.isactive != null ? "ml-2" : ""}`}>
                      <Text className="text-red-600 text-center font-bold">Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-orange-50 rounded-t-[32px] p-5">
            <Text className="text-xl font-extrabold text-stone-900 mb-4">Add Kitchen Image</Text>
            <View className="bg-white rounded-3xl p-4 border border-orange-100">
              <Text className="text-xs font-bold text-stone-600 mb-1">Image Type</Text>
              {/* QA PARTNER-004: buttons instead of the native Picker, whose text was
                  white on this light background when the phone is in dark mode. */}
              <View className="flex-row flex-wrap mb-3">
                {imageTypes.map((type) => {
                  const selected = form.imagetype === type;
                  return (
                    <TouchableOpacity
                      key={type}
                      onPress={() => setForm((prev) => ({ ...prev, imagetype: type }))}
                      className={`px-4 py-2 rounded-full border mr-2 mb-2 ${selected ? "bg-orange-500 border-orange-500" : "bg-orange-50 border-orange-200"}`}
                    >
                      <Text className={`font-bold capitalize ${selected ? "text-white" : "text-stone-700"}`}>{type}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                value={form.imagedesc}
                onChangeText={(value) => setForm((prev) => ({ ...prev, imagedesc: value }))}
                placeholder="Image description"
                placeholderTextColor="#a8a29e"
                className="bg-orange-50 border border-orange-100 rounded-2xl px-3 py-3 mb-3 text-stone-900"
              />
              <TouchableOpacity onPress={pickImage} className="h-36 bg-orange-50 rounded-2xl border border-dashed border-orange-300 items-center justify-center overflow-hidden">
                {fileInfo?.uri ? (
                    <Image
                      cachePolicy="memory-disk"
                      source={{ uri: fileInfo.uri }}
                      className="h-full w-full"
                      style={{ width: '100%', height: '100%' }}
                      contentFit="cover"
                    />
                  ) : form.imageurl ? (
                    <Image
                      cachePolicy="memory-disk"
                      source={{ uri: form.imageurl }}
                      className="h-full w-full"
                      style={{ width: '100%', height: '100%' }}
                      contentFit="cover"
                    />
                  ) : (
                  <Text className="text-orange-700 font-bold">Upload Image</Text>
                )}
              </TouchableOpacity>
                <View className="mt-3">
                  <TouchableOpacity onPress={pickMultipleImages} className="w-full bg-emerald-600 py-3 rounded-2xl items-center">
                    <Text className="text-white font-bold">Upload Multiple Images</Text>
                  </TouchableOpacity>
                </View>
            </View>
            <View className="flex-row mt-4">
              <TouchableOpacity onPress={() => setModalVisible(false)} className="flex-1 bg-white py-4 rounded-2xl mr-2">
                <Text className="text-stone-700 text-center font-bold">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={addImage} className="flex-1 bg-orange-500 py-4 rounded-2xl ml-2">
                <Text className="text-white text-center font-bold">Add Image</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default KitchenImagesScreen;

