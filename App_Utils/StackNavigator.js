import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import "../global.css";
import Splash from "../App/Screens/Common/Splash";

import PartnerLanding4 from "../App/PartnerApp/Screens/PartnerLanding";
import QRScannerScreen from "../App/PartnerApp/Screens/QRScreen";
import QRUserOrders from "../App/PartnerApp/Screens/QRUserOrders";
import ManualInputScreen from "../App/PartnerApp/Screens/ManualInputScreen";
import LoginScreen from "../App/PartnerApp/Screens/Login";
import ForgotPasswordScreen from "../App/PartnerApp/Screens/ForgotPassword";
import DailyMilkActiveBookings from "../App/PartnerApp/Screens/DailyMilkActiveBookings";
import DailyMilkDashboard from "../App/PartnerApp/Screens/DailyMilkDashboard";
import PartnerProfileScreen from "../App/PartnerApp/Screens/PartnerProfileScreen";
import PartnerApplicationScreen from "../App/Screens/Common/PartnerApplicationScreen";
import DearKitchenStack from "../App/DearKitchen/DearKitchenStack";

const StackNavigator = () => {
  const Stack = createNativeStackNavigator();

  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{
        headerShown: false, // Hide header if not needed
        gestureEnabled: true, // Enable swipe gestures
        animationEnabled: true, // Enable animations
      }}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="PartnerApplication" component={PartnerApplicationScreen} />
      <Stack.Screen name="DearKitchen" component={DearKitchenStack} />
      <Stack.Screen name="PartnerLanding4" component={PartnerLanding4} />
      <Stack.Screen name="PartnerProfile" component={PartnerProfileScreen} />
      <Stack.Screen name="QRScanner" component={QRScannerScreen} />
      <Stack.Screen name="QRUserOrders" component={QRUserOrders} />
      {/* QRScanner's manual-entry control targets this registered stack route. */}
      <Stack.Screen
        name="ManualInput"
        component={ManualInputScreen}
        options={{ title: "Enter customer code" }}
      />

      <Stack.Screen
        name="DailyMilkActiveBookingScreen"
        component={DailyMilkActiveBookings}
        options={{ title: "Daily Milk Active Bookings" }}
      />

      <Stack.Screen
        name="DailyMilkDashboard"
        component={DailyMilkDashboard}
        options={{ title: "Daily Milk Dashboard" }}
      />

      <Stack.Screen name="Splash" component={Splash} />
    </Stack.Navigator>
  );
};

export default StackNavigator;
