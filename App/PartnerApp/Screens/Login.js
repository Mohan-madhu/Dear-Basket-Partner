import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Keyboard
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";
import Storage from "../../../App_Utils/Services/StorageService";
import { API, getUserFacingErrorMessage } from "../../../App_Utils/Services/APIService";
import Toaster from "../../../App_Utils/Services/ToastService";
import { useDispatch } from "react-redux";
import { clearCart } from "../../Redux/CartReducer";
import { getKitchenForPartner } from "../../DearKitchen/Services/DearKitchenAPI";

export default function LoginScreen({ navigation }) {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const { setLoading } = useLoading();
  const dispatch = useDispatch();
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);

  const handlePhoneChange = (text) => {
    // Remove non-numeric characters
    const numericText = text.replace(/[^0-9]/g, '');
    // Limit to 10 digits
    if (numericText.length <= 10) {
      setPhone(numericText);
    }
  };

  const handleLogin = async () => {
    let previousAccessToken = null;
    let hasTemporaryToken = false;
    try {
      Keyboard.dismiss();
      setLoading(true, "Checking the Credentials");

      if (!phone || !password) {
        Toaster.errortop("Please enter phone number and password");
        setLoading(false);
        if (!phone) {
          setTimeout(() => phoneRef.current?.focus(), 0);
        } else {
          setTimeout(() => passwordRef.current?.focus(), 0);
        }
        return;
      }

      // Validate phone number length
      if (phone.length !== 10) {
        Toaster.errortop("Please enter a valid 10-digit phone number");
        setLoading(false);
        setTimeout(() => phoneRef.current?.focus(), 0);
        return;
      }

      const payload = {
        username: phone,
        password: password,
      };

      var res = await API.POST("Login", payload);
        const message = String(res?.Message || "");
        const loggedInUser = res?.Response?.[0];
        if (message.toLowerCase() === "login successful") {
          if (!res?.accessToken || !loggedInUser) {
            throw new Error("Login response did not include a secure access token.");
          }
          dispatch(clearCart());
          // The Kitchen lookup uses the authenticated API client. Keep only
          // the token until the role and Kitchen mapping have been validated.
          previousAccessToken = await Storage.getData("ACCESS_TOKEN");
          await Storage.storeData("ACCESS_TOKEN", res.accessToken);
          hasTemporaryToken = true;
          const saveValidatedSession = async () => {
            await Storage.storeData("USER", loggedInUser.name);
            await Storage.storeData("USERID", loggedInUser.transid);
            await Storage.storeData("ROLE", loggedInUser.usertype);
            await Storage.storeData("DATA", loggedInUser);
          };

          switch (String(loggedInUser?.usertype || "").toUpperCase()) {
            case "ADMIN":
              await saveValidatedSession();
            await Storage.removeData("DEARKITCHEN_PARTNER");
            await Storage.removeData("DEARKITCHEN_KITCHEN");
            Toaster.successtop(res.Message);
            navigation.replace("PartnerLanding4");
            break;
            case "PARTNER":
              await saveValidatedSession();
            await Storage.removeData("DEARKITCHEN_PARTNER");
            await Storage.removeData("DEARKITCHEN_KITCHEN");
            Toaster.successtop(res.Message);
            navigation.replace("PartnerLanding4");
            break;
            case "KITCHENPARTNER": {
              const kitchen = await getKitchenForPartner(loggedInUser.transid);
              if (!kitchen) {
                await Promise.all([
                Storage.removeData("USER"),
                Storage.removeData("USERID"),
                Storage.removeData("ROLE"),
                Storage.removeData("DATA"),
                  Storage.removeData("ACCESS_TOKEN"),
                  Storage.removeDataByPrefixes(["DEARKITCHEN_", "DK_"]),
                ]);
              Toaster.errortop("No kitchen is mapped to this kitchen partner account.");
              navigation.replace("Login");
              break;
              }
              await saveValidatedSession();
              await Storage.storeData("DEARKITCHEN_PARTNER", loggedInUser);
            await Storage.storeData("DEARKITCHEN_KITCHEN", kitchen);
            Toaster.successtop(res.Message);
            navigation.replace("DearKitchen");
            break;
          }
          default:
            await Promise.all([
              Storage.removeData("USER"),
              Storage.removeData("USERID"),
              Storage.removeData("ROLE"),
              Storage.removeData("DATA"),
                Storage.removeData("ACCESS_TOKEN"),
                Storage.removeDataByPrefixes(["DEARKITCHEN_", "DK_"]),
            ]);
            Toaster.errortop("Unrecognized role, please login again.");
            navigation.replace("Login");
            break;  
        }
      } else {
        Toaster.errortop(message || "Login failed. Please try again.");
        setTimeout(() => passwordRef.current?.focus(), 0);
      }
    } catch (err) {
      // A lookup failure must not replace an existing usable session with a
      // token-only session. A confirmed empty lookup is handled separately
      // above and clears the session as unusable.
      if (hasTemporaryToken) {
        if (previousAccessToken) {
          await Storage.storeData("ACCESS_TOKEN", previousAccessToken);
        } else {
          await Storage.removeData("ACCESS_TOKEN");
        }
      }
      setLoading(false);
      const errorMessage = getUserFacingErrorMessage(
        err,
        "Unable to connect to the server. Please try again."
      );
      const isConnectionFailure = /connect|internet|timed out|network/i.test(errorMessage);
      console.error("Partner login request failed:", errorMessage);
      Toaster.errortop(
        isConnectionFailure ? "Network error" : "Login failed",
        errorMessage
      );
      setTimeout(() => phoneRef.current?.focus(), 0);
    } finally {
      setLoading(false);
    }

    setLoading(false);
  };

  return (
    <View className="flex-1 bg-gray-100 justify-center px-6">
      <Text className="text-3xl font-bold text-gray-800 text-center mb-2">
        Welcome Back Partner!
      </Text>
      <Text className="text-sm text-gray-500 text-center mb-6">
        Login to continue
      </Text>

      {/* Phone Input */}
      <View className="flex-row items-center bg-gray-200 p-3 rounded-xl mb-4">
        <Ionicons name="call-outline" size={20} color="#6B7280" />
        <TextInput
          ref={phoneRef}
          placeholder="Phone Number"
          placeholderTextColor="#6B7280"
          keyboardType="phone-pad"
          className="ml-3 flex-1 text-black"
          value={phone}
          onChangeText={handlePhoneChange}
          maxLength={10}
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        {phone.length > 0 && (
          <Text className="text-gray-500 text-sm">
            {phone.length}/10
          </Text>
        )}
      </View>

      {/* Password Input */}
      <View className="flex-row items-center bg-gray-200 p-3 rounded-xl mb-2">
        <Ionicons name="lock-closed-outline" size={20} color="#6B7280" />
        <TextInput
          ref={passwordRef}
          placeholder="Password"
          placeholderTextColor="#6B7280"
          secureTextEntry={!showPassword}
          className="ml-3 flex-1 text-black"
          value={password}
          onChangeText={setPassword}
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
            color="#6B7280"
          />
        </TouchableOpacity>
      </View>

      {/* Forgot Password */}
      <TouchableOpacity
        onPress={() => navigation.navigate("ForgotPassword", { source: "Partner" })}
        className="mb-6"
      >
        <Text className="text-blue-500 text-right">
          Forgot Password?
        </Text>
      </TouchableOpacity>

      {/* Login Button */}
      <TouchableOpacity
        onPress={handleLogin}
        className="bg-blue-600 py-4 rounded-xl shadow shadow-black/10 elevation-4"
      >
        <Text className="text-white text-center text-lg font-bold">
          Login
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => navigation.navigate("PartnerApplication")}
        className="mt-5 border border-blue-300 bg-blue-50 py-4 rounded-xl flex-row items-center justify-center"
        activeOpacity={0.85}
      >
        <Ionicons name="person-add-outline" size={20} color="#1d4ed8" />
        <Text className="text-blue-700 text-center text-base font-bold ml-2">
          Apply as Delivery Partner
        </Text>
      </TouchableOpacity>

      <View className="mt-5 items-center">
        <Text className="text-xs text-gray-400 mb-3">Kitchen partner account?</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate("DearKitchen")}
          className="w-full border border-orange-300 bg-orange-50 py-4 rounded-xl flex-row items-center justify-center"
        >
          <Ionicons name="restaurant-outline" size={20} color="#c2410c" />
          <Text className="text-orange-700 text-center text-base font-bold ml-2">
            Switch to Dear Kitchen
          </Text>
        </TouchableOpacity>
      </View>


    </View>
  );
}
