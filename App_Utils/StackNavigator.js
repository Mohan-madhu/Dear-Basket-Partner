import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import "../global.css";
import Splash from "../App/Screens/Common/Splash";

import UserDashboard from "../App/Screens/UserDashboard";
import PartnerDashboard from "../App/Screens/PartnerDashboard";
import AdminDashboard from "../App/Screens/AdminDashboard";
import BottomTabNavigator from "./BottomTabNavigator";
import SidebarScreen from "../App/Screens/SideBarForHomeScreen";
import ProductScreen from "../App/Components/ProductScreen";
import NewProduct from "../App/Screens/NewProduct";
import NewUser from "../App/Screens/NewUser";
import DailyMilkRegistrationScreen from "../App/Screens/DailyMilkRegistrationScreen";
import QR_Popup from "../App/Components/QR_PopupComponent";
import EachOrderDetails from "../App/Components/EachOrderDetails";
import AdminDashboardScreen from "../App/Screens/AdminDashboardScreen";
import DailyMilkRegistrationApprovalScreen from "../App/Screens/DailyMilkRegistrationApprovalScreen";
import ManageDailyMilkRegistrationScreen from "../App/Screens/ManageDailyMilkRegistrationScreen";
import ManageUsersScreen from "../App/Screens/ManageUsersScreen";
import PartnerUserMappingScreen from "../App/Screens/PartnerUserMappingScreen";
import ViewPartnerUserMappingScreen from "../App/Screens/ViewPartnerUserMappingScreen";
import ViewDailyMilkUsers from "../App/Screens/ViewDailyMilkUsers";
import ViewFastDeliveryOrdersScreen from "../App/Screens/ViewFastDeliveryOrdersScreen";
import ViewDailyMilkDeliveryOrdersScreen from "../App/Screens/ViewDailyMilkDeliveryOrdersScreen";
import ViewCartScreen from "../App/Screens/ViewCartScreen";
import Products_New_Screen from "../App/Screens/Products_New_Screen";
import Products_List_Screen from "../App/Screens/Products_List_Screen";
import OfferCreationPage from "../App/Screens/OfferCreate";
import ViewOffersPage from "../App/Screens/OffersView";
import ProductViewMain from "../App/Screens/ProductView";
import ProductAndVariantScreen from "../App/Screens/ProductAndVariantViewScreen";
import VariantEditScreen from "../App/Screens/ProductVariantEditScreen";
import MyOrdersScreen from "../App/Screens/UserOrdersScreen";
import Signup from "../App/Screens/SignUp";

import PartnerLanding4 from "../App/PartnerApp/Screens/PartnerLanding";

import TestPartnerLanding from "../App/PartnerApp/Screens/TestPartnerLanding";
import HotelRegistration1 from "../App/PartnerApp/Screens/HotelSignUp";
import QRScannerScreen from "../App/PartnerApp/Screens/QRScreen";
import QRUserOrders from "../App/PartnerApp/Screens/QRUserOrders";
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
      <Stack.Screen name="PartnerLandingTest" component={TestPartnerLanding} />

      <Stack.Screen name="PartnerLanding4" component={PartnerLanding4} />
      <Stack.Screen name="PartnerProfile" component={PartnerProfileScreen} />
      <Stack.Screen name="QRScanner" component={QRScannerScreen} />
      <Stack.Screen name="QRUserOrders" component={QRUserOrders} />




      <Stack.Screen name="HotelRegistration1" component={HotelRegistration1} />













      <Stack.Screen
        name="DailyMilkActiveBookingScreen"
        component={DailyMilkActiveBookings  }
        options={{ title: 'Daily Milk Active Bookings' }}
      />

      <Stack.Screen
        name="DailyMilkDashboard"
        component={DailyMilkDashboard}
        options={{ title: 'Daily Milk Dashboard' }}
      />






      <Stack.Screen name="Main" component={BottomTabNavigator} />

      {/* Common Screens */}
      <Stack.Screen name="Splash" component={Splash} />

      <Stack.Screen name="NewUser" component={NewUser} />
      <Stack.Screen name="Signup" component={Signup} />
      <Stack.Screen name="TypeListScreen" component={SidebarScreen} />
      <Stack.Screen name="ProductScreen" component={ProductScreen} />
      <Stack.Screen name="NewProduct" component={NewProduct} />

      <Stack.Screen name="QR_Popup" component={QR_Popup} />
      <Stack.Screen name="EachOrderDetails" component={EachOrderDetails} />

      <Stack.Screen
        name="DailyMilkRegistration"
        component={DailyMilkRegistrationScreen}
      />

      {/* Screens */}
      <Stack.Screen name="UserDashboard" component={UserDashboard} />
      <Stack.Screen name="PartnerDashboard" component={PartnerDashboard} />
      <Stack.Screen name="AdminDashboard" component={AdminDashboard} />

      <Stack.Screen
        name="AdminDashboardScreen"
        component={AdminDashboardScreen}
      />

      <Stack.Screen
        name="DailyMilkRegistrationApprovalScreen"
        component={DailyMilkRegistrationApprovalScreen}
      />

      <Stack.Screen
        name="ManageDailyMilkRegistrationScreen"
        component={ManageDailyMilkRegistrationScreen}
      />

      <Stack.Screen name="ManageUsersScreen" component={ManageUsersScreen} />
      <Stack.Screen
        name="PartnerUserMappingScreen"
        component={PartnerUserMappingScreen}
      />

      <Stack.Screen
        name="ViewPartnerUserMappingScreen"
        component={ViewPartnerUserMappingScreen}
      />

      <Stack.Screen
        name="ViewDailyMilkRegisteredUsersScreen"
        component={ViewDailyMilkUsers}
      />

      <Stack.Screen
        name="ViewDailyMilkDeliveryOrdersScreen"
        component={ViewDailyMilkDeliveryOrdersScreen}
      />

      <Stack.Screen
        name="ViewFastDeliveryOrdersScreen"
        component={ViewFastDeliveryOrdersScreen}
      />

      <Stack.Screen
        name="ViewCartScreen"
        component={ViewCartScreen}
      />



      <Stack.Screen
        name="OfferCreateScreen"
        component={OfferCreationPage}
      />

      <Stack.Screen
        name="OfferViewScreen"
        component={ViewOffersPage}
      />



      <Stack.Screen
        name="Products_New"
        component={Products_New_Screen}
      />

      <Stack.Screen
        name="Products_List_Screen"
        component={Products_List_Screen}
      />



      <Stack.Screen
        name="Prod"
        component={ProductViewMain}
      />

      <Stack.Screen name="ProductAndVariantScreen" component={ProductAndVariantScreen} />

      <Stack.Screen name="ProductVariantEditScreen" component={VariantEditScreen} />
      <Stack.Screen name="MyOrdersScreen" component={MyOrdersScreen} />

    </Stack.Navigator>
  );
};


export default StackNavigator;
