import React, { useState } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { API } from '../../../App_Utils/Services/APIService';

const HotelRegistration1 = () => {
  const [formData, setFormData] = useState({
    hotelName: '',
    mobileNumber: '',
    address: '',
    hotelImage: null,
    ownerName: '',
    paymentMethod: 'upi', // 'upi' or 'bank'
    upiId: '',
    accountNumber: '',
    ifscCode: '',
    branchName: '',
    aadharNumber: '',
    fssaiNumber: ''
  });



  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleImagePick = () => {
    Alert.alert('Image upload unavailable', 'Hotel registration cannot be submitted until an image is selected.');
  };

  const handleSubmit = () => {
    if (!formData.hotelName.trim() || !formData.ownerName.trim() || !formData.address.trim()) {
      Alert.alert('Missing details', 'Hotel name, owner name, and address are required.');
      return;
    }
    if (!/^\d{10}$/.test(formData.mobileNumber.trim())) {
      Alert.alert('Invalid mobile number', 'Enter a valid 10-digit mobile number.');
      return;
    }
    if (!formData.hotelImage) {
      Alert.alert('Image required', 'Please select a hotel image before submitting.');
      return;
    }
    Alert.alert('Unavailable', 'Hotel registration is not yet connected to the registration service. No data was submitted.');
  };

  const handleCancel = () => {
    Alert.alert(
      'Cancel Registration',
      'Are you sure you want to cancel? All entered data will be lost.',
      [
        { text: 'No', style: 'cancel' },
        { text: 'Yes', onPress: () => console.log('Registration cancelled') }
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-orange-50"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
    <ScrollView
      className="flex-1 bg-gradient-to-b from-orange-50 to-white"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 180 }}
    >
      {/* Header */}
      <View className="bg-orange-500 px-6 pt-12 pb-8 rounded-b-3xl shadow-lg">
        <Text className="text-3xl font-bold text-white mb-2">🏨 Hotel Registration</Text>
        <Text className="text-orange-100 text-sm">Complete your registration to get started</Text>
      </View>

      <View className="px-6 py-6">
        {/* Hotel Information Section */}
        <View className="bg-white rounded-2xl p-5 mb-4 shadow-sm border border-orange-100">
          <Text className="text-lg font-bold text-gray-800 mb-4">🏪 Hotel Information</Text>
          
          {/* Hotel Name */}
          <View className="mb-4">
            <Text className="text-sm font-semibold text-gray-700 mb-2">Hotel Name *</Text>
            <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
              <Text className="text-lg mr-2">🏨</Text>
              <TextInput
                className="flex-1 text-gray-800"
                placeholder="Enter hotel name"
                value={formData.hotelName}
                onChangeText={(text) => updateField('hotelName', text)}
              />
            </View>
          </View>

          {/* Mobile Number */}
          <View className="mb-4">
            <Text className="text-sm font-semibold text-gray-700 mb-2">Mobile Number *</Text>
            <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
              <Text className="text-lg mr-2">📱</Text>
              <TextInput
                className="flex-1 text-gray-800"
                placeholder="Enter mobile number"
                keyboardType="phone-pad"
                maxLength={10}
                value={formData.mobileNumber}
                onChangeText={(text) => updateField('mobileNumber', text)}
              />
            </View>
          </View>

          {/* Address */}
          <View className="mb-4">
            <Text className="text-sm font-semibold text-gray-700 mb-2">Address *</Text>
            <View className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
              <View className="flex-row items-start mb-2">
                <Text className="text-lg mr-2">📍</Text>
                <Text className="text-gray-500 text-xs flex-1">Full address with landmark</Text>
              </View>
              <TextInput
                className="text-gray-800 min-h-20"
                placeholder="Enter complete address"
                multiline
                numberOfLines={3}
                value={formData.address}
                onChangeText={(text) => updateField('address', text)}
              />
            </View>
          </View>

          {/* Hotel Image */}
          <View className="mb-4">
            <Text className="text-sm font-semibold text-gray-700 mb-2">Hotel Image *</Text>
            <TouchableOpacity
              onPress={handleImagePick}
              className="bg-orange-50 border-2 border-dashed border-orange-300 rounded-xl p-6 items-center"
            >
              {formData.hotelImage ? (
                <Image source={{ uri: formData.hotelImage }} className="w-full h-40 rounded-lg" />
              ) : (
                <>
                  <Text className="text-5xl mb-2">📸</Text>
                  <Text className="text-orange-600 font-semibold">Upload Hotel Photo</Text>
                  <Text className="text-gray-500 text-xs mt-1">Tap to select image</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Owner Name */}
          <View className="mb-0">
            <Text className="text-sm font-semibold text-gray-700 mb-2">Owner Name *</Text>
            <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
              <Text className="text-lg mr-2">👤</Text>
              <TextInput
                className="flex-1 text-gray-800"
                placeholder="Enter owner name"
                value={formData.ownerName}
                onChangeText={(text) => updateField('ownerName', text)}
              />
            </View>
          </View>
        </View>

        {/* Bank Details Section */}
        <View className="bg-white rounded-2xl p-5 mb-4 shadow-sm border border-green-100">
          <Text className="text-lg font-bold text-gray-800 mb-4">💳 Payment Details</Text>
          
          {/* Payment Method Toggle */}
          <View className="flex-row mb-4 bg-gray-100 rounded-xl p-1">
            <TouchableOpacity
              onPress={() => updateField('paymentMethod', 'upi')}
              className={`flex-1 py-3 rounded-lg ${formData.paymentMethod === 'upi' ? 'bg-green-500' : 'bg-transparent'}`}
            >
              <Text className={`text-center font-semibold ${formData.paymentMethod === 'upi' ? 'text-white' : 'text-gray-600'}`}>
                📱 UPI
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => updateField('paymentMethod', 'bank')}
              className={`flex-1 py-3 rounded-lg ${formData.paymentMethod === 'bank' ? 'bg-green-500' : 'bg-transparent'}`}
            >
              <Text className={`text-center font-semibold ${formData.paymentMethod === 'bank' ? 'text-white' : 'text-gray-600'}`}>
                🏦 Bank Account
              </Text>
            </TouchableOpacity>
          </View>

          {/* UPI Details */}
          {formData.paymentMethod === 'upi' && (
            <View className="mb-0">
              <Text className="text-sm font-semibold text-gray-700 mb-2">UPI ID *</Text>
              <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
                <Text className="text-lg mr-2">💰</Text>
                <TextInput
                  className="flex-1 text-gray-800"
                  placeholder="yourname@upi"
                  value={formData.upiId}
                  onChangeText={(text) => updateField('upiId', text)}
                />
              </View>
            </View>
          )}

          {/* Bank Account Details */}
          {formData.paymentMethod === 'bank' && (
            <>
              <View className="mb-4">
                <Text className="text-sm font-semibold text-gray-700 mb-2">Account Number *</Text>
                <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
                  <Text className="text-lg mr-2">🔢</Text>
                  <TextInput
                    className="flex-1 text-gray-800"
                    placeholder="Enter account number"
                    keyboardType="number-pad"
                    value={formData.accountNumber}
                    onChangeText={(text) => updateField('accountNumber', text)}
                  />
                </View>
              </View>

              <View className="mb-4">
                <Text className="text-sm font-semibold text-gray-700 mb-2">IFSC Code *</Text>
                <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
                  <Text className="text-lg mr-2">🏦</Text>
                  <TextInput
                    className="flex-1 text-gray-800"
                    placeholder="Enter IFSC code"
                    autoCapitalize="characters"
                    value={formData.ifscCode}
                    onChangeText={(text) => updateField('ifscCode', text.toUpperCase())}
                  />
                </View>
              </View>

              <View className="mb-0">
                <Text className="text-sm font-semibold text-gray-700 mb-2">Branch Name *</Text>
                <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
                  <Text className="text-lg mr-2">🏢</Text>
                  <TextInput
                    className="flex-1 text-gray-800"
                    placeholder="Enter branch name"
                    value={formData.branchName}
                    onChangeText={(text) => updateField('branchName', text)}
                  />
                </View>
              </View>
            </>
          )}
        </View>

        {/* Legal Documents Section */}
        <View className="bg-white rounded-2xl p-5 mb-6 shadow-sm border border-blue-100">
          <Text className="text-lg font-bold text-gray-800 mb-4">📄 Legal Documents</Text>
          
          {/* Aadhar Number */}
          <View className="mb-4">
            <Text className="text-sm font-semibold text-gray-700 mb-2">Aadhar Number *</Text>
            <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
              <Text className="text-lg mr-2">🆔</Text>
              <TextInput
                className="flex-1 text-gray-800"
                placeholder="Enter 12-digit Aadhar number"
                keyboardType="number-pad"
                maxLength={12}
                value={formData.aadharNumber}
                onChangeText={(text) => updateField('aadharNumber', text)}
              />
            </View>
          </View>

          {/* FSSAI Certificate */}
          <View className="mb-0">
            <Text className="text-sm font-semibold text-gray-700 mb-2">FSSAI Certificate Number *</Text>
            <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
              <Text className="text-lg mr-2">🍽️</Text>
              <TextInput
                className="flex-1 text-gray-800"
                placeholder="Enter FSSAI certificate number"
                keyboardType="number-pad"
                maxLength={14}
                value={formData.fssaiNumber}
                onChangeText={(text) => updateField('fssaiNumber', text)}
              />
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View className="flex-row gap-3 mb-8">
          <TouchableOpacity
            onPress={handleCancel}
            className="flex-1 bg-gray-200 py-4 rounded-xl border-2 border-gray-300"
          >
            <Text className="text-gray-700 text-center font-bold text-base">❌ Cancel</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            onPress={handleSubmit}
            className="flex-1 bg-gradient-to-r from-orange-500 to-orange-600 py-4 rounded-xl shadow-lg"
          >
            <Text className="text-white text-center font-bold text-base">✅ Submit</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default HotelRegistration1;
