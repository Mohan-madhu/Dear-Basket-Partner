import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { API } from "../../../App_Utils/Services/APIService";
import { useLoading } from "../../../App_Utils/Contexts/LoadingContext";

const Field = ({ icon, label, ...props }) => (
  <View className="mb-4">
    <Text className="text-xs font-bold text-gray-600 mb-2">{label}</Text>
    <View className="flex-row items-center border border-gray-200 bg-white rounded-lg px-3">
      <Ionicons name={icon} size={19} color="#64748b" />
      <TextInput
        className="flex-1 py-3 ml-3 text-gray-900"
        placeholderTextColor="#94a3b8"
        {...props}
      />
    </View>
  </View>
);

export default function PartnerApplicationScreen({ navigation }) {
  const { setLoading } = useLoading();
  const [form, setForm] = useState({
    fullname: "",
    mobile: "",
    dob: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    vehicleNumber: "",
    drivingLicenseNumber: "",
    password: "",
    confirmPassword: "",
  });

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    const mobile = form.mobile.replace(/\D/g, "");
    if (!form.fullname.trim() || mobile.length !== 10 || !form.address.trim()) {
      Alert.alert("Missing details", "Enter your full name, 10-digit mobile number and address.");
      return;
    }
    if (!form.vehicleNumber.trim() || !form.drivingLicenseNumber.trim()) {
      Alert.alert("Missing details", "Vehicle number and driving licence number are required.");
      return;
    }
    if (form.dob.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(form.dob.trim())) {
      Alert.alert("Check date", "Date of birth must use YYYY-MM-DD format.");
      return;
    }
    if (form.password.length < 6 || form.password !== form.confirmPassword) {
      Alert.alert("Check password", "Use at least 6 characters and make sure both passwords match.");
      return;
    }

    try {
      setLoading(true, "Submitting partner application...");
      const response = await API.POST("PartnerApplication", {
        fullname: form.fullname.trim(),
        mobile,
        password: form.password,
        dob: form.dob.trim() || null,
        address: form.address.trim(),
        city: form.city.trim() || null,
        state: form.state.trim() || null,
        pincode: form.pincode.trim() || null,
        vehiclenumber: form.vehicleNumber.trim().toUpperCase(),
        drivinglicensenumber: form.drivingLicenseNumber.trim().toUpperCase(),
      });
      Alert.alert(
        "Application submitted",
        response?.Message || "Your delivery partner application is pending admin approval.",
        [{ text: "Back to login", onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      Alert.alert("Unable to submit", error?.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-slate-50"
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
    >
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 180 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} className="w-10 h-10 bg-white border border-gray-200 rounded-lg items-center justify-center mb-5">
          <Ionicons name="arrow-back" size={21} color="#0f172a" />
        </TouchableOpacity>
        <Text className="text-3xl font-bold text-slate-900">Become a delivery partner</Text>
        <Text className="text-sm text-slate-500 mt-2 mb-6">Submit your details. You can log in after admin approval.</Text>

        <Text className="text-base font-bold text-slate-900 mb-4">Personal details</Text>
        <Field icon="person-outline" label="FULL NAME" placeholder="Full name" value={form.fullname} onChangeText={(v) => update("fullname", v)} />
        <Field icon="call-outline" label="MOBILE NUMBER" placeholder="10-digit mobile number" keyboardType="number-pad" maxLength={10} value={form.mobile} onChangeText={(v) => update("mobile", v.replace(/\D/g, ""))} />
        <Field icon="calendar-outline" label="DATE OF BIRTH" placeholder="YYYY-MM-DD (optional)" value={form.dob} onChangeText={(v) => update("dob", v)} />
        <Field icon="location-outline" label="ADDRESS" placeholder="Full address" multiline value={form.address} onChangeText={(v) => update("address", v)} />
        <View className="flex-row gap-3"><View className="flex-1"><Field icon="business-outline" label="CITY" placeholder="City" value={form.city} onChangeText={(v) => update("city", v)} /></View><View className="flex-1"><Field icon="map-outline" label="STATE" placeholder="State" value={form.state} onChangeText={(v) => update("state", v)} /></View></View>
        <Field icon="navigate-outline" label="PINCODE" placeholder="Pincode" keyboardType="number-pad" maxLength={6} value={form.pincode} onChangeText={(v) => update("pincode", v.replace(/\D/g, ""))} />

        <Text className="text-base font-bold text-slate-900 mt-2 mb-4">Delivery details</Text>
        <Field icon="bicycle-outline" label="VEHICLE NUMBER" placeholder="TN 00 AA 0000" autoCapitalize="characters" value={form.vehicleNumber} onChangeText={(v) => update("vehicleNumber", v)} />
        <Field icon="card-outline" label="DRIVING LICENCE NUMBER" placeholder="Licence number" autoCapitalize="characters" value={form.drivingLicenseNumber} onChangeText={(v) => update("drivingLicenseNumber", v)} />

        <Text className="text-base font-bold text-slate-900 mt-2 mb-4">Login credentials</Text>
        <Field icon="lock-closed-outline" label="PASSWORD" placeholder="Minimum 6 characters" secureTextEntry value={form.password} onChangeText={(v) => update("password", v)} />
        <Field icon="shield-checkmark-outline" label="CONFIRM PASSWORD" placeholder="Repeat password" secureTextEntry value={form.confirmPassword} onChangeText={(v) => update("confirmPassword", v)} />

        <TouchableOpacity onPress={submit} className="bg-blue-600 rounded-lg py-4 mt-2" activeOpacity={0.85}>
          <Text className="text-white text-center text-base font-bold">Submit Application</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
