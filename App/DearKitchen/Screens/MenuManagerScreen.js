import React, { useCallback, useMemo, useRef, useState } from "react";
import { Alert, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Image } from "expo-image";
import { useFocusEffect, useRoute } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import Toaster from "../../../App_Utils/Services/ToastService";
import { DearKitchenAPI, getKitchenImageUrl } from "../Services/DearKitchenAPI";
import { useDearKitchen } from "../Contexts/DearKitchenContext";
import { resetToDearKitchenLogin } from "../../../App_Utils/Services/AuthNavigationService";

const MenuManagerScreen = ({ navigation }) => {
  const route = useRoute();
  const { kitchenId, partnerId, hydrating, isAuthenticated } = useDearKitchen();
  const { setLoading } = useLoading();
  const [mealTypes, setMealTypes] = useState([]);
  const [selectedMealTypeId, setSelectedMealTypeId] = useState(null);
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [mealTypeLoadingId, setMealTypeLoadingId] = useState(null);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [sortOrder, setSortOrder] = useState("1");
  const loginAlertShown = useRef(false);
  const handledRefreshTokenRef = useRef(null);
  const activeMealTypeIdRef = useRef(null);
  const foregroundRequestRef = useRef(0);

  const requireLoginAgain = useCallback(() => {
    if (loginAlertShown.current) return;
    loginAlertShown.current = true;
    Alert.alert("Login Required", "Your kitchen session is missing. Please login again.", [
      { text: "OK", onPress: () => resetToDearKitchenLogin(navigation) },
    ]);
  }, [navigation]);

  const selectedMealType = useMemo(
    () => mealTypes.find((meal) => String(meal?.mealtypeid || meal?.transid) === String(selectedMealTypeId)),
    [mealTypes, selectedMealTypeId]
  );

  // Cache for prefetched menus: { [mealtypeid]: { categories, items } }
  const menuCacheRef = useRef({});

  const fetchMenu = useCallback(
    async (mealtypeid, { foreground = true } = {}) => {
      if (!kitchenId) return null;
      const requestId = foreground ? foregroundRequestRef.current + 1 : null;
      if (foreground) {
        foregroundRequestRef.current = requestId;
        activeMealTypeIdRef.current = mealtypeid;
        setSelectedMealTypeId(mealtypeid);
        setMealTypeLoadingId(mealtypeid);
        setLoading(true, "Loading kitchen menu...");
      }
      try {
        const [catRes, itemRes] = await Promise.all([
          DearKitchenAPI.GET(`menucategories/${kitchenId}/${mealtypeid}`),
          DearKitchenAPI.GET(`menuitems/${kitchenId}`),
        ]);

        const cats = Array.isArray(catRes?.Response) ? catRes.Response : [];
        const its = Array.isArray(itemRes?.Response) ? itemRes.Response : [];

        // store in cache
        menuCacheRef.current[mealtypeid] = { categories: cats, items: its };

        const isCurrentForegroundRequest =
          foreground &&
          foregroundRequestRef.current === requestId &&
          String(activeMealTypeIdRef.current) === String(mealtypeid);

        if (isCurrentForegroundRequest) {
          setCategories(cats);
          setItems(its);
        }

        return { categories: cats, items: its };
      } catch (error) {
        if (foreground && foregroundRequestRef.current === requestId) {
          console.error("Menu load error:", error);
          Alert.alert("Error", "Failed to load menu");
        }
        return null;
      } finally {
        if (foreground && foregroundRequestRef.current === requestId) {
          setLoading(false);
          setMealTypeLoadingId(null);
        }
      }
    },
    [kitchenId, setLoading]
  );

  const loadMealTypes = useCallback(async () => {
    const res = await DearKitchenAPI.GET("mealtypes");
    const rows = Array.isArray(res?.Response) ? res.Response : [];
    setMealTypes(rows);
    if (!selectedMealTypeId && rows[0]) {
      const firstMealTypeId = rows[0]?.mealtypeid || rows[0]?.transid;
      activeMealTypeIdRef.current = firstMealTypeId;
      setSelectedMealTypeId(firstMealTypeId);
    }
    return rows;
  }, [selectedMealTypeId]);

  const loadMenu = useCallback(
    async (mealtypeid = selectedMealTypeId, { forceRefresh = false } = {}) => {
      if (!kitchenId) {
        if (!hydrating) {
          requireLoginAgain();
        }
        return;
      }

      // Ensure we have meal types first
      const ensuredMeals = mealTypes.length ? mealTypes : await loadMealTypes();
      const activeMealTypeId = mealtypeid || ensuredMeals[0]?.mealtypeid || ensuredMeals[0]?.transid;
      if (!activeMealTypeId) return;

      if (forceRefresh) {
        delete menuCacheRef.current[activeMealTypeId];
      }

      // If cached, use immediately in foreground
      const cached = menuCacheRef.current[activeMealTypeId];
      if (cached) {
        foregroundRequestRef.current += 1;
        activeMealTypeIdRef.current = activeMealTypeId;
        setSelectedMealTypeId(activeMealTypeId);
        setCategories(cached.categories);
        setItems(cached.items);
        setMealTypeLoadingId(null);
        setLoading(false);
      } else {
        // fetch active in foreground
        await fetchMenu(activeMealTypeId, { foreground: true });
      }

      // Prefetch other meal types in background
      ensuredMeals.forEach((meal) => {
        const id = meal?.mealtypeid || meal?.transid;
        if (!id || id === activeMealTypeId) return;
        if (!menuCacheRef.current[id]) {
          // fire-and-forget background fetch
          fetchMenu(id, { foreground: false });
        }
      });
    },
    [hydrating, kitchenId, loadMealTypes, mealTypes, requireLoginAgain, selectedMealTypeId, fetchMenu]
  );

  useFocusEffect(
    useCallback(() => {
      if (!hydrating && !isAuthenticated) {
        requireLoginAgain();
        return;
      }
      const refreshToken = route.params?.refreshMenuAt;
      const shouldForceRefresh = !!refreshToken && handledRefreshTokenRef.current !== refreshToken;
      const requestedMealTypeId = shouldForceRefresh
        ? route.params?.refreshMealTypeId || selectedMealTypeId
        : selectedMealTypeId;

      if (shouldForceRefresh) {
        handledRefreshTokenRef.current = refreshToken;
        navigation.setParams({
          refreshMenuAt: undefined,
          refreshMealTypeId: undefined,
        });
      }

      loadMenu(requestedMealTypeId, { forceRefresh: shouldForceRefresh });
    }, [
      hydrating,
      isAuthenticated,
      loadMenu,
      navigation,
      requireLoginAgain,
      route.params?.refreshMealTypeId,
      route.params?.refreshMenuAt,
      selectedMealTypeId,
    ])
  );

  const categoryItems = (category) => {
    const categoryId = category?.categoryid || category?.transid;
    return items.filter((item) => {
      return String(item?.categoryid || "") === String(categoryId);
    });
  };

  const addCategory = async () => {
    if (!categoryName.trim()) {
      Toaster.errortop("Category name is required");
      return;
    }
    setLoading(true, "Adding category...");
    try {
      await DearKitchenAPI.POST("menucategories", {
        kitchenid: kitchenId,
        mealtypeid: selectedMealTypeId,
        categoryname: categoryName.trim(),
        sortorder: Number(sortOrder || 0),
        isactive: 1,
        rcu: partnerId,
      });
      setCategoryName("");
      setSortOrder("1");
      setCategoryModalVisible(false);
      await loadMenu(selectedMealTypeId, { forceRefresh: true });
    } catch (error) {
      Alert.alert("Error", error?.message || "Failed to add category");
    } finally {
      setLoading(false);
    }
  };

  const deleteCategory = (category) => {
    Alert.alert("Delete Category", "Delete this category?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setLoading(true, "Deleting category...");
          try {
            await DearKitchenAPI.DELETE("menucategories", {
              categoryid: category?.categoryid || category?.transid,
              kitchenid: kitchenId,
              luu: partnerId,
            });
            await loadMenu(selectedMealTypeId, { forceRefresh: true });
          } catch (error) {
            Alert.alert("Error", error?.message || "Failed to delete category");
          } finally {
            setLoading(false);
          }
        },
      },
    ]);
  };

  const deleteItem = (item) => {
    Alert.alert("Delete Item", "Delete this menu item?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setLoading(true, "Deleting item...");
          try {
            await DearKitchenAPI.DELETE("menuitems", {
              itemid: item?.itemid || item?.transid,
              kitchenid: kitchenId,
              luu: partnerId,
            });
            await loadMenu(selectedMealTypeId, { forceRefresh: true });
          } catch (error) {
            Alert.alert("Error", error?.message || "Failed to delete item");
          } finally {
            setLoading(false);
          }
        },
      },
    ]);
  };

  const toggleAvailability = async (item) => {
    setLoading(true, "Updating availability...");
    try {
      await DearKitchenAPI.PUT("menuitems", {
        ...item,
        itemid: item?.itemid || item?.transid,
        isavailable: Number(item?.isavailable || 0) === 1 ? 0 : 1,
        luu: partnerId,
      });
      await loadMenu(selectedMealTypeId, { forceRefresh: true });
    } catch (error) {
      Alert.alert("Error", error?.message || "Failed to update item");
    } finally {
      setLoading(false);
    }
  };

  const openAddItem = (category, item = null) => {
    navigation.navigate("AddMenuItem", {
      mealtype: selectedMealType,
      category,
      item,
    });
  };

  // Detail modal state
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [detailItem, setDetailItem] = useState(null);

  const openDetail = (item) => {
    setDetailItem(item);
    setDetailModalVisible(true);
  };

  const closeDetail = () => {
    setDetailModalVisible(false);
    setDetailItem(null);
  };

  return (
    <View className="flex-1 bg-orange-50">
      <View className="bg-orange-500 px-5 pt-7 pb-3 rounded-b-xl flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <TouchableOpacity onPress={() => navigation.goBack()} className="mr-3">
            <MaterialCommunityIcons name="chevron-left" size={30} color="#fff7ed" />
          </TouchableOpacity>
          <Text className="text-2xl font-extrabold text-white">Menu</Text>
        </View>
        <TouchableOpacity onPress={() => setCategoryModalVisible(true)} className="bg-white/20 rounded-full p-2">
          <MaterialCommunityIcons name="plus" size={22} color="#fff7ed" />
        </TouchableOpacity>
      </View>

      <View className="px-5 pt-4">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {mealTypes.map((meal) => {
            const id = meal?.mealtypeid || meal?.transid;
            const active = String(id) === String(selectedMealTypeId);
            return (
              <TouchableOpacity
                key={id}
                onPress={async () => {
                  // If cached, apply immediately; otherwise load in foreground
                  const cached = menuCacheRef.current[id];
                  if (cached) {
                    foregroundRequestRef.current += 1;
                    activeMealTypeIdRef.current = id;
                    setSelectedMealTypeId(id);
                    setCategories(cached.categories);
                    setItems(cached.items);
                    setMealTypeLoadingId(null);
                    setLoading(false);
                  } else {
                    await loadMenu(id);
                  }
                }}
                className={`mr-2 px-4 py-2 rounded-full border ${active ? "bg-orange-500 border-orange-500" : "bg-white border-orange-100"}`}
              >
                <View className="flex-row items-center">
                  <Text className={`text-sm font-bold ${active ? "text-white" : "text-orange-800"}`}>
                    {meal?.mealtypename || meal?.name || "Meal"}
                  </Text>
                  {mealTypeLoadingId === id ? (
                    <Text className={`ml-2 text-xs font-bold ${active ? "text-white" : "text-orange-600"}`}>
                      Loading...
                    </Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView className="flex-1 px-5 pt-4" contentContainerClassName="pb-8">
        {categories.length === 0 ? (
          <View className="bg-white rounded-3xl p-8 items-center border border-orange-100">
            <MaterialCommunityIcons name="food-off" size={42} color="#fb923c" />
            <Text className="text-stone-600 font-bold mt-3">No categories in this meal type</Text>
          </View>
        ) : (
          categories.map((category) => {
            const rows = categoryItems(category);
            return (
              <View key={category?.categoryid || category?.transid} className="bg-white rounded-3xl p-4 mb-4 border border-orange-100">
                <View className="flex-row items-center justify-between mb-3">
                  <View>
                    <Text className="text-lg font-extrabold text-stone-900">{category?.categoryname}</Text>
                    <Text className="text-xs text-stone-400">{rows.length} items</Text>
                  </View>
                  <View className="flex-row">
                    <TouchableOpacity onPress={() => openAddItem(category)} className="bg-lime-100 rounded-full p-2 mr-2">
                      <MaterialCommunityIcons name="plus" size={18} color="#3f6212" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteCategory(category)} className="bg-red-50 rounded-full p-2">
                      <MaterialCommunityIcons name="delete" size={18} color="#dc2626" />
                    </TouchableOpacity>
                  </View>
                </View>

                {rows.length === 0 ? (
                  <Text className="text-xs text-stone-400">No items yet</Text>
                ) : (
                  rows.map((item) => {
                    const available = Number(item?.isavailable || 0) === 1;
                    return (
                      <TouchableOpacity key={item?.itemid || item?.transid} onPress={() => openDetail(item)} activeOpacity={0.9}>
                        <View className="bg-orange-50 rounded-2xl p-3 mb-2">
                          <View className="flex-row justify-between">
                            <View className="flex-row items-center flex-1 pr-3">
                              {(() => {
                                const uri = getKitchenImageUrl(item?.imageurl);
                                if (uri) {
                                  return (
                                    <Image
                                      cachePolicy="memory-disk"
                                      source={{ uri }}
                                      style={{ width: 72, height: 72, borderRadius: 12, marginRight: 12 }}
                                      contentFit="cover"
                                    />
                                  );
                                }
                                return (
                                  <View style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: '#fff7ed', marginRight: 12 }} />
                                );
                              })()}

                              <View className="flex-1">
                                <Text className="text-sm font-extrabold text-stone-900">
                                  {item?.itemname || item?.name || item?.itemtitle || 'Untitled'}
                                </Text>
                                <Text className="text-xs text-stone-500 mt-1" numberOfLines={2}>
                                  {item?.description || item?.desc || item?.details || 'No description'}
                                </Text>
                                <Text className="text-sm font-extrabold text-orange-700 mt-2">
                                  ₹{Number(item?.price ?? item?.amount ?? 0).toFixed(2)}
                                </Text>
                              </View>
                            </View>

                            <View className="items-end">
                              <TouchableOpacity onPress={() => toggleAvailability(item)} className={`px-3 py-1.5 rounded-full ${available ? 'bg-emerald-100' : 'bg-stone-200'}`}>
                                <Text className={`text-xs font-bold ${available ? 'text-emerald-700' : 'text-stone-500'}`}>
                                  {available ? 'Available' : 'Off'}
                                </Text>
                              </TouchableOpacity>
                              <View className="flex-row mt-3">
                                <TouchableOpacity onPress={() => openAddItem(category, item)} className="mr-2">
                                  <MaterialCommunityIcons name="pencil" size={20} color="#f97316" />
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => deleteItem(item)}>
                                  <MaterialCommunityIcons name="delete" size={20} color="#dc2626" />
                                </TouchableOpacity>
                              </View>
                            </View>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={categoryModalVisible} transparent animationType="slide" onRequestClose={() => setCategoryModalVisible(false)}>
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-orange-50 rounded-t-[32px] p-5">
            <Text className="text-xl font-extrabold text-stone-900 mb-4">Add Category</Text>
            <TextInput
              value={categoryName}
              onChangeText={setCategoryName}
              placeholder="Category name"
              placeholderTextColor="#a8a29e"
              className="bg-white border border-orange-100 rounded-2xl px-3 py-3 mb-3 text-stone-900"
            />
            <TextInput
              value={sortOrder}
              onChangeText={setSortOrder}
              placeholder="Sort order"
              placeholderTextColor="#a8a29e"
              keyboardType="numeric"
              className="bg-white border border-orange-100 rounded-2xl px-3 py-3 text-stone-900"
            />
            <View className="flex-row mt-4">
              <TouchableOpacity onPress={() => setCategoryModalVisible(false)} className="flex-1 bg-white py-4 rounded-2xl mr-2">
                <Text className="text-stone-700 text-center font-bold">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={addCategory} className="flex-1 bg-orange-500 py-4 rounded-2xl ml-2">
                <Text className="text-white text-center font-bold">Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={detailModalVisible} transparent animationType="fade" onRequestClose={closeDetail}>
        <View className="flex-1 bg-black/60 justify-center px-5">
          <View className="bg-white rounded-[28px] overflow-hidden border border-orange-100">
            {(() => {
              const uri = getKitchenImageUrl(detailItem?.imageurl);
              return uri ? (
                <Image
                  cachePolicy="memory-disk"
                  source={{ uri }}
                  style={{ width: '100%', height: 220 }}
                  contentFit="cover"
                />
              ) : (
                <View style={{ width: '100%', height: 220, backgroundColor: '#fff7ed' }} />
              );
            })()}

            <View className="p-5">
              <Text className="text-2xl font-extrabold text-stone-900">
                {detailItem?.itemname || detailItem?.name || detailItem?.itemtitle || 'Untitled'}
              </Text>
              <Text className="text-sm text-stone-500 mt-2">
                {detailItem?.description || detailItem?.desc || detailItem?.details || 'No description'}
              </Text>

              <View className="flex-row items-center justify-between mt-4">
                <Text className="text-xl font-extrabold text-orange-700">
                  ₹{Number(detailItem?.price ?? detailItem?.amount ?? 0).toFixed(2)}
                </Text>
                <Text className={`text-xs font-bold px-3 py-1.5 rounded-full ${Number(detailItem?.isavailable || 0) === 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-200 text-stone-600'}`}>
                  {Number(detailItem?.isavailable || 0) === 1 ? 'Available' : 'Off'}
                </Text>
              </View>

              <View className="flex-row mt-5">
                <TouchableOpacity onPress={() => { closeDetail(); if (detailItem) openAddItem(categories.find((c) => String(c?.categoryid || c?.transid) === String(detailItem?.categoryid)), detailItem); }} className="flex-1 bg-orange-500 py-4 rounded-2xl mr-2">
                  <Text className="text-white text-center font-bold">Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { if (detailItem) toggleAvailability(detailItem); closeDetail(); }} className="flex-1 bg-lime-100 py-4 rounded-2xl ml-2">
                  <Text className="text-lime-800 text-center font-bold">{Number(detailItem?.isavailable || 0) === 1 ? 'Deactivate' : 'Activate'}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity onPress={closeDetail} className="mt-3 py-3 items-center">
                <Text className="text-stone-500 font-bold">Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default MenuManagerScreen;
