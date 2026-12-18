import React, { useEffect, useState } from "react";
import { Alert, View, Text, TouchableOpacity, Dimensions } from "react-native";
import { useNavigation } from "@react-navigation/native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import Storage from "../../../App_Utils/Services/StorageService";
import { getKitchenForPartner } from "../../DearKitchen/Services/DearKitchenAPI";

const { width, height } = Dimensions.get("window");

const emojiData = [
  { emoji: "🥦", top: 20, left: 20, speed: 2000 },
  { emoji: "🥛", top: 20, right: 20, speed: 2500 },
  { emoji: "🧺", bottom: 30, left: 25, speed: 2200 },
  { emoji: "🍚", bottom: 40, right: 30, speed: 1800 },
  { emoji: "🧼", top: "45%", left: 10, speed: 2300 },
  { emoji: "🛒", top: "45%", right: 10, speed: 2600 },
  { emoji: "📦", bottom: 100, alignSelf: "center", speed: 2000 },
];

function PositionedEmoji({ emoji, speed, ...position }) {
  const rotate = useSharedValue(0);
  const translate = useSharedValue(0);

  useEffect(() => {
    rotate.value = withRepeat(
      withTiming(10, { duration: speed, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );

    translate.value = withRepeat(
      withTiming(10, { duration: speed, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${rotate.value}deg` },
      { translateY: translate.value },
    ],
    position: "absolute",
    ...position,
  }));

  return (
    <Animated.Text style={animatedStyle} className="text-5xl p-2 opacity-95">
      {emoji}
    </Animated.Text>
  );
}

export default function Splash() {
  const navigation = useNavigation();
  const gradientOffset = useSharedValue(0);
  const [startupError, setStartupError] = useState("");
  const [isChecking, setIsChecking] = useState(false);

  // A request that never settles must not trap the app on its splash screen.
  const getKitchenWithTimeout = (partnerId) => Promise.race([
    getKitchenForPartner(partnerId),
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error("Kitchen lookup timed out.")), 10000);
    }),
  ]);

  const clearNoKitchenSession = async () => {
    await Promise.all([
      Storage.clearPartnerSession(),
      Storage.removeDataByPrefixes(["DEARKITCHEN_", "DK_"]),
    ]);
  };

  const isUnauthorizedError = (error) =>
    error?.status === 401 || error?.status === 403;

  const CheckAlreadyLoggedIn = async () => {
    console.log("Checking logged status");
    setIsChecking(true);
    setStartupError("");
    try {
      const [user, role, data, accessToken, storedKitchenPartner, storedKitchen] = await Promise.all([
        Storage.getData("USER"),
        Storage.getData("ROLE"),
        Storage.getData("DATA"),
        Storage.getData("ACCESS_TOKEN"),
        Storage.getData("DEARKITCHEN_PARTNER"),
        Storage.getData("DEARKITCHEN_KITCHEN"),
      ]);
      console.log(`Found ROLE=${role}, userdata=${!!user}`);

      if (!role && accessToken && storedKitchenPartner?.transid) {
        const kitchen = await getKitchenWithTimeout(storedKitchenPartner.transid);
        if (!kitchen) {
          await clearNoKitchenSession();
          navigation.replace("Login");
          Alert.alert("No Kitchen Found", "No kitchen is mapped to this kitchen partner account.");
          return;
        }
        await Storage.storeData("DEARKITCHEN_KITCHEN", kitchen);
        await Storage.storeData("USER", storedKitchenPartner?.name || storedKitchenPartner?.username || "");
        await Storage.storeData("USERID", storedKitchenPartner.transid);
        await Storage.storeData("ROLE", "kitchenpartner");
        await Storage.storeData("DATA", storedKitchenPartner);
        navigation.replace("DearKitchen");
        return;
      }

      if (role && accessToken && (user || data)) {
        switch (role.toUpperCase()) {
          case "ADMIN":
            navigation.replace("PartnerLanding4");
            break;
          case "PARTNER":
            navigation.replace("PartnerLanding4");
            break;
          case "KITCHENPARTNER": {
            const partner = storedKitchenPartner || data;
            if (!partner?.transid) {
              await clearNoKitchenSession();
              navigation.replace("Login");
              return;
            }

            try {
              const kitchen = await getKitchenWithTimeout(partner.transid);
              if (!kitchen) {
                await clearNoKitchenSession();
                navigation.replace("Login");
                Alert.alert("No Kitchen Found", "No kitchen is mapped to this kitchen partner account.");
                return;
              }
              await Storage.storeData("DEARKITCHEN_PARTNER", partner);
              await Storage.storeData("DEARKITCHEN_KITCHEN", kitchen);
            } catch (error) {
              // A cached kitchen remains usable offline; do not discard a valid session.
              // An explicit authorization failure is not an offline failure.
              if (!storedKitchen || isUnauthorizedError(error)) throw error;
            }

            navigation.replace("DearKitchen");
            break;
          }
            case "USER":
            case "DELIVERYPARTNER":
              navigation.replace("Login");
              await clearNoKitchenSession();
              Alert.alert("Info", "Unrecognized role, please login again.");
              break;
          // case "ACCOUNTS":
          //   navigation.replace("AccountsDashboard");
          //   break;
          // case "SALESMAN":
          //   navigation.replace("SalesmanDashboard");
          //   break;
          // case "PRODUCTION":
          //   navigation.replace("ProductionDashboard");
          //   break;
          // case "DISPATCH":
          //   navigation.replace("DispatchDashboard");
          //   break;
          // case "DELIVERY":
          //   navigation.replace("DeliveryDashboard");
          //   break;
          default:
            await clearNoKitchenSession();
            navigation.replace("Login");
            break;
        }
      } else {
        navigation.replace("Login");
      }
    } catch (err) {
      console.log(`CheckLoggedStatus error: ${err.message}`);
      if (isUnauthorizedError(err)) {
        await clearNoKitchenSession();
        navigation.replace("Login");
        Alert.alert("Session expired", "Please login again.");
        return;
      }
      // Keep the cached session. A temporary failure must not log the user out
      // or leave them trapped on the splash screen.
      setStartupError("Unable to connect. Retry when online, or login.");
    } finally {
      setIsChecking(false);
    }
  };

  // useEffect(() => {
  //   CheckAlreadyLoggedIn();
  // }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      CheckAlreadyLoggedIn()
      // navigation.replace("Login");
    }, 4000);
    return () => clearTimeout(timer);
  }, []);

  const handleLogin = () => navigation.replace("Login");

  useEffect(() => {
    gradientOffset.value = withRepeat(
      withTiming(width, {
        duration: 8000,
        easing: Easing.linear,
      }),
      -1
    );
  }, []);

  const gradientStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -gradientOffset.value }],
  }));

  return (
    <View className="flex-1">
      {/* Animated Gradient Background */}
      <Animated.View style={[{ position: "absolute", width: width * 2, height: "100%" }, gradientStyle]}>
        <LinearGradient
          colors={["#a18cd1", "#fbc2eb", "#a18cd1"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: "100%", height: "100%" }}
        />
      </Animated.View>

      <Image
        cachePolicy="memory-disk"
        source={require("../../../assets/logo.jpg")}
        style={{ position: "absolute", width: "100%", height: "100%" }}
        contentFit="cover"
      />

      {startupError ? (
        <View className="absolute bottom-16 left-6 right-6 rounded-2xl bg-white/95 p-5">
          <Text className="mb-3 text-center text-base font-semibold text-gray-800">
            {startupError}
          </Text>
          <View className="flex-row justify-center gap-3">
            <TouchableOpacity
              className="rounded-xl bg-purple-700 px-6 py-3"
              onPress={CheckAlreadyLoggedIn}
              disabled={isChecking}
            >
              <Text className="font-semibold text-white">{isChecking ? "Retrying..." : "Retry"}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="rounded-xl border border-gray-400 px-6 py-3"
              onPress={handleLogin}
              disabled={isChecking}
            >
              <Text className="font-semibold text-gray-800">Login</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );
}
