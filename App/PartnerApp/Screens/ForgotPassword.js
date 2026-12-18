import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

const ForgotPasswordScreen = ({ navigation, route }) => {
  const source = route?.params?.source || "Partner";

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-gray-100"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        className="absolute top-12 left-5 z-10 h-10 w-10 items-center justify-center rounded-full bg-white border border-gray-200"
      >
        <Ionicons name="chevron-back" size={22} color="#374151" />
      </TouchableOpacity>

      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow justify-center px-6 py-24"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center mb-8">
          <View className="h-20 w-20 rounded-3xl bg-blue-600 items-center justify-center shadow shadow-black/10">
            <MaterialCommunityIcons name="lock-reset" size={42} color="#ffffff" />
          </View>
          <Text className="text-3xl font-bold text-gray-800 mt-5 text-center">
            Forgot Password
          </Text>
          <Text className="text-sm text-gray-500 mt-2 text-center">
            {source} account password reset
          </Text>
        </View>

        <View className="bg-white rounded-3xl p-5 border border-gray-200 shadow shadow-black/10">
          <Text className="text-lg font-extrabold text-gray-900 mb-1">Need help signing in?</Text>
          <Text className="text-xs text-gray-500">
            Self-service password reset is not available. Contact your Dear Basket admin/support team for a verified reset. Do not enter account details here.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default ForgotPasswordScreen;
