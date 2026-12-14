import React, { useEffect } from "react";
import { Alert, View, Dimensions } from "react-native";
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



  const CheckAlreadyLoggedIn = async () => {
    console.log("Checking logged status");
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

      const accountRole = String(role || "").toUpperCase();
      const restoringKitchen = !role && storedKitchenPartner?.transid;
      if (accessToken && (restoringKitchen || accountRole === "KITCHENPARTNER")) {
        const partner = data?.transid && !restoringKitchen ? data : storedKitchenPartner;
        if (!partner?.transid) {
          navigation.replace("Login");
          return;
        }
        const cached = storedKitchen && String(storedKitchen.partneruserid) === String(partner.transid);
        if (!cached) {
          const kitchen = await getKitchenForPartner(partner.transid);
          if (!kitchen) {
            Alert.alert("Kitchen unavailable", "Contact support to check your kitchen assignment.", [
              { text: "Sign in", onPress: () => navigation.replace("Login") },
              { text: "Retry", onPress: CheckAlreadyLoggedIn },
            ], { cancelable: false });
            return;
          }
          await Storage.storeData("DEARKITCHEN_KITCHEN", kitchen);
        }
        await Storage.storeData("DEARKITCHEN_PARTNER", partner);
        if (restoringKitchen) {
          await Storage.storeData("USER", partner.name || partner.username || "");
          await Storage.storeData("USERID", partner.transid);
          await Storage.storeData("ROLE", "kitchenpartner");
          await Storage.storeData("DATA", partner);
        }
        navigation.replace("DearKitchen");
        return;
      }

      if (role && accessToken && (user || data)) {
        switch (accountRole) {
          case "ADMIN":
          case "PARTNER":
            navigation.replace("PartnerLanding4");
            break;
            case "USER":
            case "DELIVERYPARTNER":
              navigation.replace("Login");
              await Promise.all([
                Storage.removeData("USER"),
                Storage.removeData("USERID"),
                Storage.removeData("ROLE"),
                Storage.removeData("DATA"),
                Storage.removeData("ACCESS_TOKEN"),
              ]);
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
            navigation.replace("Login");
            break;
        }
      } else {
        navigation.replace("Login");
      }
    } catch (err) {
      if (err?.status === 401) {
        await Storage.clearPartnerSession();
        await Storage.removeDataByPrefixes(["DEARKITCHEN_", "DK_"]);
        navigation.replace("Login");
        return;
      }
      Alert.alert("Couldn’t load your account", "Check your connection and try again.", [
        { text: "Sign in", onPress: () => navigation.replace("Login") },
        { text: "Retry", onPress: CheckAlreadyLoggedIn },
      ], { cancelable: false });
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
    </View>
  );
}
