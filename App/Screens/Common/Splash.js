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
import Toaster from "../../../App_Utils/Services/ToastService";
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

      if (!role && accessToken && storedKitchenPartner?.transid) {
        if (!storedKitchen) {
          const kitchen = await getKitchenForPartner(storedKitchenPartner.transid);
          if (kitchen) {
            await Storage.storeData("DEARKITCHEN_KITCHEN", kitchen);
          }
        }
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
            if (partner) {
              await Storage.storeData("DEARKITCHEN_PARTNER", partner);
            }

            if (!storedKitchen && partner?.transid) {
              const kitchen = await getKitchenForPartner(partner.transid);
              if (kitchen) {
                await Storage.storeData("DEARKITCHEN_KITCHEN", kitchen);
              }
            }

            navigation.replace("DearKitchen");
            break;
          }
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
      Toaster.errortop("Failed to check login status");
      console.log(`CheckLoggedStatus error: ${err.message}`);
      await Promise.all([
        Storage.removeData("USER"),
        Storage.removeData("USERID"),
        Storage.removeData("ROLE"),
        Storage.removeData("DATA"),
        Storage.removeData("ACCESS_TOKEN"),
        Storage.removeDataByPrefixes(["DEARKITCHEN_", "DK_"]),
      ]);
      navigation.replace("Login");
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
