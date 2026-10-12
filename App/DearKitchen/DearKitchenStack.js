import React from "react";
import { View } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { DearKitchenProvider, useDearKitchen } from "./Contexts/DearKitchenContext";
import DearKitchenLoginScreen from "./Screens/DearKitchenLoginScreen";
import DearKitchenDashboardScreen from "./Screens/DearKitchenDashboardScreen";
import EditKitchenScreen from "./Screens/EditKitchenScreen";
import KitchenImagesScreen from "./Screens/KitchenImagesScreen";
import TimeslotsScreen from "./Screens/TimeslotsScreen";
import MenuManagerScreen from "./Screens/MenuManagerScreen";
import AddMenuItemScreen from "./Screens/AddMenuItemScreen";
import MyKitchenOrdersScreen from "./Screens/MyKitchenOrdersScreen";

const Stack = createNativeStackNavigator();

const DearKitchenEntryScreen = ({ navigation }) => {
  const { hydrating, isAuthenticated } = useDearKitchen();

  React.useEffect(() => {
    if (hydrating) return;
    navigation.replace(isAuthenticated ? "DearKitchenDashboard" : "DearKitchenLogin");
  }, [hydrating, isAuthenticated, navigation]);

  return <View className="flex-1 bg-orange-50" />;
};

const DearKitchenStack = () => {
  return (
    <DearKitchenProvider>
      <Stack.Navigator
        initialRouteName="DearKitchenEntry"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#fff7ed" },
        }}
      >
        <Stack.Screen name="DearKitchenEntry" component={DearKitchenEntryScreen} />
        <Stack.Screen name="DearKitchenLogin" component={DearKitchenLoginScreen} />
        <Stack.Screen name="DearKitchenDashboard" component={DearKitchenDashboardScreen} />
        <Stack.Screen name="EditKitchen" component={EditKitchenScreen} />
        <Stack.Screen name="KitchenImages" component={KitchenImagesScreen} />
        <Stack.Screen name="Timeslots" component={TimeslotsScreen} />
        <Stack.Screen name="MenuManager" component={MenuManagerScreen} />
        <Stack.Screen name="AddMenuItem" component={AddMenuItemScreen} />
        <Stack.Screen name="MyKitchenOrders" component={MyKitchenOrdersScreen} />
      </Stack.Navigator>
    </DearKitchenProvider>
  );
};

export default DearKitchenStack;
