import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import Storage from "../../../App_Utils/Services/StorageService";
import Toaster from "../../../App_Utils/Services/ToastService";
import { API } from "../../../App_Utils/Services/APIService";
import { getKitchenForPartner } from "../Services/DearKitchenAPI";
import { useDearKitchen } from "../Contexts/DearKitchenContext";

const DearKitchenLoginScreen = ({ navigation }) => {
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { setLoading } = useLoading();
  const { hydrating, isAuthenticated, setSession } = useDearKitchen();
  const mobileRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => {
    if (!hydrating && isAuthenticated) {
      navigation.replace("DearKitchenDashboard");
    }
  }, [hydrating, isAuthenticated, navigation]);

  if (hydrating) {
    return <View className="flex-1 bg-orange-50" />;
  }

  const handleMobileChange = (value) => {
    const digitsOnly = value.replace(/[^0-9]/g, "");
    if (digitsOnly.length <= 10) setMobile(digitsOnly);
  };

  const validate = () => {
    if (!mobile || !password) {
      Alert.alert("Error", "Please enter mobile number and password");
      setTimeout(() => (!mobile ? mobileRef.current : passwordRef.current)?.focus(), 0);
      return false;
    }
    if (mobile.length !== 10) {
      Alert.alert("Error", "Please enter a valid 10-digit mobile number");
      setTimeout(() => mobileRef.current?.focus(), 0);
      return false;
    }
    return true;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    Keyboard.dismiss();
    setLoading(true, "Checking the Credentials");

    try {
      const payload = {
        username: mobile,
        password,
      };

      const loginRes = await API.POST("Login", payload);
      const message = String(loginRes?.Message || "");
      const matchedUser = Array.isArray(loginRes?.Response) ? loginRes.Response[0] : null;

      if (message.toLowerCase() !== "login successful" || !matchedUser) {
        Toaster.errortop(message || "Invalid Dear Kitchen login");
        setTimeout(() => passwordRef.current?.focus(), 0);
        return;
      }

      if (String(matchedUser?.usertype || "").toLowerCase() !== "kitchenpartner") {
        Alert.alert("Info", "This login is only for Dear Kitchen partners.");
        setTimeout(() => mobileRef.current?.focus(), 0);
        return;
      }

      if (!loginRes?.accessToken) {
        throw new Error("Login response did not include a secure access token.");
      }
      // QA PARTNER-002: store this user's token before any authenticated
      // Dear Kitchen call (previously none was stored, or a stale one was reused).
      await Storage.storeData("ACCESS_TOKEN", loginRes.accessToken);
      const kitchen = await getKitchenForPartner(matchedUser?.transid);

      if (!kitchen) {
        await Storage.removeData("ACCESS_TOKEN");
        Alert.alert("No Kitchen Found", "No kitchen is mapped to this kitchen partner account.");
        return;
      }

      await setSession({ partner: matchedUser, kitchen });
      await Storage.storeData("USER", matchedUser?.name || matchedUser?.username || "");
      await Storage.storeData("USERID", matchedUser?.transid);
      await Storage.storeData("ROLE", matchedUser?.usertype);
      await Storage.storeData("DATA", matchedUser);
      Toaster.successtop("Welcome to Dear Kitchen");
      navigation.replace("DearKitchenDashboard");
    } catch (error) {
      console.error("Dear Kitchen login error:", error);
      await Storage.removeData("ACCESS_TOKEN");
      Alert.alert("Error", error?.message || "Failed to login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-orange-50"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View className="absolute -top-20 -right-20 h-56 w-56 rounded-full bg-orange-200 opacity-70" />
      <View className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-lime-100 opacity-80" />

      <TouchableOpacity
        onPress={() => navigation.getParent()?.navigate("Login")}
        className="absolute top-8 left-5 z-10 h-10 w-10 items-center justify-center rounded-full bg-white border border-orange-100"
      >
        <Ionicons name="chevron-back" size={22} color="#f97316" />
      </TouchableOpacity>

      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow justify-center px-6 py-24"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center mb-8">
          <View className="h-20 w-20 rounded-3xl bg-orange-500 items-center justify-center shadow shadow-orange-900/20">
            <MaterialCommunityIcons name="chef-hat" size={42} color="#fff7ed" />
          </View>
          <Text className="text-4xl font-extrabold text-orange-900 mt-5 text-center">
            Dear Kitchen
          </Text>
          <Text className="text-sm text-orange-700 mt-2 text-center">
            Kitchen partner workspace
          </Text>
        </View>

        <View className="bg-white rounded-3xl p-5 border border-orange-100 shadow shadow-orange-900/10">
          <Text className="text-lg font-extrabold text-stone-900 mb-1">Sign in</Text>
          <Text className="text-xs text-stone-500 mb-5">Manage menus, slots, kitchen photos, and details.</Text>

          <View className="flex-row items-center bg-orange-50 border border-orange-100 px-3 py-3 rounded-2xl mb-3">
            <Ionicons name="call-outline" size={20} color="#f97316" />
            <TextInput
              ref={mobileRef}
              value={mobile}
              onChangeText={handleMobileChange}
              placeholder="Mobile number"
              placeholderTextColor="#a8a29e"
              keyboardType="phone-pad"
              maxLength={10}
              className="ml-3 flex-1 text-stone-900"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            {mobile ? <Text className="text-xs text-stone-400">{mobile.length}/10</Text> : null}
          </View>

          <View className="flex-row items-center bg-orange-50 border border-orange-100 px-3 py-3 rounded-2xl mb-5">
            <Ionicons name="lock-closed-outline" size={20} color="#f97316" />
            <TextInput
              ref={passwordRef}
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor="#a8a29e"
              secureTextEntry={!showPassword}
              className="ml-3 flex-1 text-stone-900"
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity
              onPress={() => setShowPassword((current) => !current)}
              className="pl-3 py-1"
              activeOpacity={0.75}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={21}
                color="#f97316"
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={handleLogin} className="bg-orange-500 py-4 rounded-2xl">
            <Text className="text-white text-center text-base font-extrabold">Enter Kitchen</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.getParent()?.navigate("ForgotPassword", { source: "Dear Kitchen" })}
            className="mt-4"
          >
            <Text className="text-orange-700 text-right font-semibold">Forgot Password?</Text>
          </TouchableOpacity>
        </View>

        {/* QA PARTNER-008: matches "Switch to Dear Kitchen" on the Partner login.
            Before, the only way back was an unlabelled arrow at the top left. */}
        <View className="mt-6 items-center">
          <Text className="text-xs text-stone-400 mb-3">Delivery partner account?</Text>
          <TouchableOpacity
            onPress={() => navigation.getParent()?.navigate("Login")}
            className="w-full border border-blue-300 bg-blue-50 py-4 rounded-2xl flex-row items-center justify-center"
          >
            <Ionicons name="bicycle-outline" size={20} color="#1d4ed8" />
            <Text className="text-blue-700 text-center text-base font-bold ml-2">
              Switch to Delivery Partner
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default DearKitchenLoginScreen;

