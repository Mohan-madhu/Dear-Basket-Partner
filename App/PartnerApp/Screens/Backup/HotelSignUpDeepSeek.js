import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  Platform,
  KeyboardAvoidingView
} from 'react-native';
import Animated, { 
  FadeIn, 
  FadeInUp, 
  SlideInDown,
  ZoomIn,
  LightSpeedInRight 
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

const HotelRegistration4 = () => {
  // State management
  const [formData, setFormData] = useState({
    // Hotel Basic Info
    hotelName: '',
    mobileNumber: '',
    address: '',
    ownerName: '',
    
    // Bank Details
    paymentMethod: 'upi', // 'upi' or 'bank'
    upiId: '',
    accountNumber: '',
    ifscCode: '',
    branchName: '',
    
    // Verification Details
    aadharNumber: '',
    fssaiCertificate: '',
  });

  const [hotelImage, setHotelImage] = useState(null);

  // Handle form input changes
  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Handle image upload
  const handleImageUpload = () => {
    // Simulate image picker
    Alert.alert(
      'Upload Hotel Image',
      'Choose an option',
      [
        { text: 'Camera', onPress: () => console.log('Open camera') },
        { text: 'Gallery', onPress: () => console.log('Open gallery') },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  // Handle form submission
  const handleSubmit = () => {
    // Basic validation
    if (!formData.hotelName || !formData.mobileNumber || !formData.address) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    if (formData.paymentMethod === 'upi' && !formData.upiId) {
      Alert.alert('Error', 'Please enter UPI ID');
      return;
    }

    if (formData.paymentMethod === 'bank' && (!formData.accountNumber || !formData.ifscCode)) {
      Alert.alert('Error', 'Please fill all bank details');
      return;
    }

    // Submit logic here
    Alert.alert(
      'Success!',
      'Hotel registration submitted successfully!',
      [{ text: 'OK' }]
    );
    console.log('Form Data:', formData);
  };

  // Handle cancel
  const handleCancel = () => {
    Alert.alert(
      'Cancel Registration',
      'Are you sure you want to cancel? All data will be lost.',
      [
        { text: 'No', style: 'cancel' },
        { text: 'Yes', onPress: () => setFormData({
          hotelName: '',
          mobileNumber: '',
          address: '',
          ownerName: '',
          paymentMethod: 'upi',
          upiId: '',
          accountNumber: '',
          ifscCode: '',
          branchName: '',
          aadharNumber: '',
          fssaiCertificate: '',
        }) }
      ]
    );
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1"
    >
      <ScrollView 
        className="flex-1 bg-gradient-to-b from-orange-50 to-amber-100"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Header Section */}
        <Animated.View 
          entering={FadeIn.duration(800)}
          className="bg-gradient-to-r from-amber-500 to-orange-600 px-6 py-8 rounded-b-3xl shadow-2xl shadow-orange-500/25"
        >
          <View className="items-center">
            <Text className="text-4xl mb-2">🏨</Text>
            <Text className="text-3xl font-bold text-white text-center">
              Hotel Registration
            </Text>
            <Text className="text-orange-100 text-center mt-2 text-lg">
              Join our partner network and grow your business
            </Text>
          </View>
        </Animated.View>

        {/* Main Form Container */}
        <View className="px-4 mt-6">
          {/* Hotel Basic Information Card */}
          <Animated.View 
            entering={FadeInUp.duration(600).delay(200)}
            className="bg-white rounded-3xl p-6 shadow-2xl shadow-orange-200/50 mb-6"
          >
            <View className="flex-row items-center mb-6">
              <View className="bg-amber-100 p-3 rounded-2xl mr-3">
                <Text className="text-2xl">🏢</Text>
              </View>
              <View>
                <Text className="text-2xl font-bold text-gray-900">
                  Hotel Information
                </Text>
                <Text className="text-gray-500 text-sm">
                  Basic details about your hotel
                </Text>
              </View>
            </View>

            {/* Hotel Image Upload */}
            <TouchableOpacity 
              onPress={handleImageUpload}
              className="border-2 border-dashed border-amber-300 rounded-2xl p-6 items-center justify-center bg-amber-50 mb-6"
            >
              {hotelImage ? (
                <Image 
                  source={{ uri: hotelImage }} 
                  className="w-32 h-32 rounded-2xl"
                />
              ) : (
                <View className="items-center">
                  <Text className="text-6xl mb-2">📷</Text>
                  <Text className="text-amber-600 font-semibold text-lg">
                    Upload Hotel Image
                  </Text>
                  <Text className="text-amber-500 text-sm text-center mt-1">
                    Tap to add your hotel photo
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Hotel Name */}
            <View className="mb-5">
              <Text className="text-gray-700 font-semibold mb-2 text-lg">
                🏷️ Hotel Name *
              </Text>
              <TextInput
                value={formData.hotelName}
                onChangeText={(value) => handleInputChange('hotelName', value)}
                placeholder="Enter your hotel name"
                className="bg-gray-50 border-2 border-gray-200 rounded-2xl px-4 py-4 text-lg"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* Mobile Number */}
            <View className="mb-5">
              <Text className="text-gray-700 font-semibold mb-2 text-lg">
                📱 Mobile Number *
              </Text>
              <TextInput
                value={formData.mobileNumber}
                onChangeText={(value) => handleInputChange('mobileNumber', value)}
                placeholder="Enter 10-digit mobile number"
                keyboardType="phone-pad"
                maxLength={10}
                className="bg-gray-50 border-2 border-gray-200 rounded-2xl px-4 py-4 text-lg"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* Owner Name */}
            <View className="mb-5">
              <Text className="text-gray-700 font-semibold mb-2 text-lg">
                👤 Owner Name *
              </Text>
              <TextInput
                value={formData.ownerName}
                onChangeText={(value) => handleInputChange('ownerName', value)}
                placeholder="Enter owner's full name"
                className="bg-gray-50 border-2 border-gray-200 rounded-2xl px-4 py-4 text-lg"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* Address */}
            <View className="mb-4">
              <Text className="text-gray-700 font-semibold mb-2 text-lg">
                📍 Hotel Address *
              </Text>
              <TextInput
                value={formData.address}
                onChangeText={(value) => handleInputChange('address', value)}
                placeholder="Enter complete hotel address"
                multiline
                numberOfLines={3}
                className="bg-gray-50 border-2 border-gray-200 rounded-2xl px-4 py-4 text-lg min-h-[100px]"
                placeholderTextColor="#9CA3AF"
                textAlignVertical="top"
              />
            </View>
          </Animated.View>

          {/* Payment Details Card */}
          <Animated.View 
            entering={FadeInUp.duration(600).delay(400)}
            className="bg-white rounded-3xl p-6 shadow-2xl shadow-green-200/50 mb-6"
          >
            <View className="flex-row items-center mb-6">
              <View className="bg-green-100 p-3 rounded-2xl mr-3">
                <Text className="text-2xl">💳</Text>
              </View>
              <View>
                <Text className="text-2xl font-bold text-gray-900">
                  Payment Details
                </Text>
                <Text className="text-gray-500 text-sm">
                  How you want to receive payments
                </Text>
              </View>
            </View>

            {/* Payment Method Selection */}
            <View className="mb-6">
              <Text className="text-gray-700 font-semibold mb-3 text-lg">
                💰 Preferred Payment Method *
              </Text>
              <View className="flex-row space-x-4">
                <TouchableOpacity
                  onPress={() => handleInputChange('paymentMethod', 'upi')}
                  className={`flex-1 p-4 rounded-2xl border-2 ${
                    formData.paymentMethod === 'upi' 
                      ? 'border-green-500 bg-green-50 shadow-lg shadow-green-200' 
                      : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <Text className="text-3xl text-center mb-2">📱</Text>
                  <Text className={`text-center font-semibold ${
                    formData.paymentMethod === 'upi' ? 'text-green-700' : 'text-gray-700'
                  }`}>
                    UPI
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleInputChange('paymentMethod', 'bank')}
                  className={`flex-1 p-4 rounded-2xl border-2 ${
                    formData.paymentMethod === 'bank' 
                      ? 'border-blue-500 bg-blue-50 shadow-lg shadow-blue-200' 
                      : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <Text className="text-3xl text-center mb-2">🏦</Text>
                  <Text className={`text-center font-semibold ${
                    formData.paymentMethod === 'bank' ? 'text-blue-700' : 'text-gray-700'
                  }`}>
                    Bank Transfer
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* UPI Details */}
            {formData.paymentMethod === 'upi' && (
              <Animated.View 
                entering={LightSpeedInRight.duration(500)}
                className="mb-4"
              >
                <Text className="text-gray-700 font-semibold mb-2 text-lg">
                  🔗 UPI ID *
                </Text>
                <TextInput
                  value={formData.upiId}
                  onChangeText={(value) => handleInputChange('upiId', value)}
                  placeholder="e.g., name@upi"
                  className="bg-green-50 border-2 border-green-200 rounded-2xl px-4 py-4 text-lg"
                  placeholderTextColor="#9CA3AF"
                />
                <Text className="text-green-600 text-sm mt-2">
                  💡 We'll send payments directly to your UPI ID
                </Text>
              </Animated.View>
            )}

            {/* Bank Transfer Details */}
            {formData.paymentMethod === 'bank' && (
              <Animated.View 
                entering={LightSpeedInRight.duration(500)}
                className="space-y-4"
              >
                <View>
                  <Text className="text-gray-700 font-semibold mb-2 text-lg">
                    🏦 Account Number *
                  </Text>
                  <TextInput
                    value={formData.accountNumber}
                    onChangeText={(value) => handleInputChange('accountNumber', value)}
                    placeholder="Enter bank account number"
                    keyboardType="numeric"
                    className="bg-blue-50 border-2 border-blue-200 rounded-2xl px-4 py-4 text-lg"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>

                <View>
                  <Text className="text-gray-700 font-semibold mb-2 text-lg">
                    🔢 IFSC Code *
                  </Text>
                  <TextInput
                    value={formData.ifscCode}
                    onChangeText={(value) => handleInputChange('ifscCode', value)}
                    placeholder="Enter IFSC code"
                    className="bg-blue-50 border-2 border-blue-200 rounded-2xl px-4 py-4 text-lg"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="characters"
                  />
                </View>

                <View>
                  <Text className="text-gray-700 font-semibold mb-2 text-lg">
                    🏢 Branch Name
                  </Text>
                  <TextInput
                    value={formData.branchName}
                    onChangeText={(value) => handleInputChange('branchName', value)}
                    placeholder="Enter branch name"
                    className="bg-blue-50 border-2 border-blue-200 rounded-2xl px-4 py-4 text-lg"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
              </Animated.View>
            )}
          </Animated.View>

          {/* Verification Details Card */}
          <Animated.View 
            entering={FadeInUp.duration(600).delay(600)}
            className="bg-white rounded-3xl p-6 shadow-2xl shadow-purple-200/50 mb-6"
          >
            <View className="flex-row items-center mb-6">
              <View className="bg-purple-100 p-3 rounded-2xl mr-3">
                <Text className="text-2xl">🔒</Text>
              </View>
              <View>
                <Text className="text-2xl font-bold text-gray-900">
                  Verification Details
                </Text>
                <Text className="text-gray-500 text-sm">
                  Required for account verification
                </Text>
              </View>
            </View>

            {/* Aadhar Number */}
            <View className="mb-5">
              <Text className="text-gray-700 font-semibold mb-2 text-lg">
                🆔 Aadhar Number *
              </Text>
              <TextInput
                value={formData.aadharNumber}
                onChangeText={(value) => handleInputChange('aadharNumber', value)}
                placeholder="Enter 12-digit Aadhar number"
                keyboardType="numeric"
                maxLength={12}
                className="bg-purple-50 border-2 border-purple-200 rounded-2xl px-4 py-4 text-lg"
                placeholderTextColor="#9CA3AF"
              />
              <Text className="text-purple-600 text-sm mt-2">
                🔐 Your Aadhar details are secure and encrypted
              </Text>
            </View>

            {/* FSSAI Certificate */}
            <View className="mb-4">
              <Text className="text-gray-700 font-semibold mb-2 text-lg">
                📄 FSSAI Certificate Number *
              </Text>
              <TextInput
                value={formData.fssaiCertificate}
                onChangeText={(value) => handleInputChange('fssaiCertificate', value)}
                placeholder="Enter FSSAI certificate number"
                className="bg-purple-50 border-2 border-purple-200 rounded-2xl px-4 py-4 text-lg"
                placeholderTextColor="#9CA3AF"
              />
              <Text className="text-purple-600 text-sm mt-2">
                🍽️ Required for food business registration
              </Text>
            </View>
          </Animated.View>

          {/* Action Buttons */}
          <Animated.View 
            entering={SlideInDown.duration(600).delay(800)}
            className="flex-row space-x-4"
          >
            {/* Cancel Button */}
            <TouchableOpacity
              onPress={handleCancel}
              className="flex-1 bg-gradient-to-r from-gray-400 to-gray-500 px-6 py-4 rounded-2xl shadow-lg shadow-gray-400/25"
            >
              <Text className="text-white font-bold text-lg text-center">
                ❌ Cancel
              </Text>
            </TouchableOpacity>

            {/* Submit Button */}
            <TouchableOpacity
              onPress={handleSubmit}
              className="flex-1 bg-gradient-to-r from-green-500 to-emerald-600 px-6 py-4 rounded-2xl shadow-lg shadow-green-500/25"
            >
              <Text className="text-white font-bold text-lg text-center">
                ✅ Submit Registration
              </Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Footer Note */}
          <Animated.View 
            entering={ZoomIn.duration(600).delay(1000)}
            className="mt-6 bg-amber-50 rounded-2xl p-4 border border-amber-200"
          >
            <Text className="text-amber-700 text-sm text-center">
              📋 By submitting, you agree to our terms and conditions. Your information will be verified within 24-48 hours.
            </Text>
          </Animated.View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default HotelRegistration4;