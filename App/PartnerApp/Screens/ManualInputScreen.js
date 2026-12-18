import React, { useState } from 'react';
import { Alert, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { isCustomerQrId, normalizeCustomerQrId } from '../../../App_Utils/Utils/customerQr';

export default function ManualInputScreen({ navigation }) {
  const [value, setValue] = useState('');
  const submit = () => {
    const customerId = normalizeCustomerQrId(value);
    if (!isCustomerQrId(customerId)) {
      Alert.alert('Invalid customer ID', 'Enter a valid Dear Basket customer ID.');
      return;
    }
    navigation.replace('QRUserOrders', { qrData: customerId, scanneduser: customerId });
  };
  return (
    <View className="flex-1 bg-gray-100 justify-center px-6">
      <TouchableOpacity onPress={() => navigation.goBack()} className="mb-8">
        <Text className="text-blue-700 font-bold">‹ Back</Text>
      </TouchableOpacity>
      <Text className="text-2xl font-bold text-gray-900 mb-2">Enter customer code</Text>
      <Text className="text-gray-500 mb-5">Use the customer ID shown in the Dear Basket QR code.</Text>
      <TextInput value={value} onChangeText={setValue} autoCapitalize="characters" className="bg-white border border-gray-300 rounded-xl px-4 py-4 mb-4 text-gray-900" placeholder="e.g. 369DU-N" />
      <TouchableOpacity onPress={submit} className="bg-blue-600 rounded-xl py-4">
        <Text className="text-white text-center font-bold">Load Orders</Text>
      </TouchableOpacity>
    </View>
  );
}
