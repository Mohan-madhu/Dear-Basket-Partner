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
import { Ionicons, MaterialIcons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';

const HotelRegistration3 = () => {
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
        { 
          text: 'Yes', 
          onPress: () => setFormData({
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
          }) 
        }
      ]
    );
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-gray-50"
    >
      <ScrollView 
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Header Section */}
        <Animated.View 
          entering={FadeIn.duration(800)}
          className="bg-gradient-to-r from-blue-600 to-purple-700 px-6 pt-16 pb-8 rounded-b-3xl shadow-2xl"
        >
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-1">
              <Text className="text-3xl font-bold text-white mb-2">
                Hotel Registration
              </Text>
              <Text className="text-blue-100 text-base">
                Join our partner network and grow your business
              </Text>
            </View>
            <View className="bg-white/20 p-3 rounded-2xl">
              <Ionicons name="business" size={32} color="white" />
            </View>
          </View>
          
          {/* Progress Indicator */}
          <View className="flex-row items-center mt-4">
            <View className="flex-1 bg-white/30 rounded-full h-2">
              <View className="bg-white h-2 rounded-full w-2/3"></View>
            </View>
            <Text className="text-white font-semibold ml-3 text-sm">Step 2 of 3</Text>
          </View>
        </Animated.View>

        {/* Main Form Container */}
        <View className="px-5 mt-6">
          {/* Hotel Basic Information Card */}
          <Animated.View 
            entering={FadeInUp.duration(600).delay(200)}
            className="bg-white rounded-2xl p-6 shadow-lg mb-6 border border-gray-100"
          >
            <View className="flex-row items-center mb-6">
              <View className="bg-blue-100 p-3 rounded-xl mr-3">
                <Ionicons name="business-outline" size={24} color="#3B82F6" />
              </View>
              <View>
                <Text className="text-xl font-bold text-gray-900">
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
              className="border-2 border-dashed border-blue-300 rounded-xl p-6 items-center justify-center bg-blue-50 mb-6"
            >
              {hotelImage ? (
                <Image 
                  source={{ uri: hotelImage }} 
                  className="w-32 h-32 rounded-xl"
                />
              ) : (
                <View className="items-center">
                  <Ionicons name="camera" size={40} color="#3B82F6" />
                  <Text className="text-blue-600 font-semibold text-base mt-2">
                    Upload Hotel Image
                  </Text>
                  <Text className="text-blue-500 text-sm text-center mt-1">
                    Tap to add your hotel photo
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Hotel Name */}
            <View className="mb-4">
              <View className="flex-row items-center mb-2">
                <Ionicons name="pricetag" size={16} color="#6B7280" />
                <Text className="text-gray-700 font-semibold ml-2 text-base">
                  Hotel Name *
                </Text>
              </View>
              <TextInput
                value={formData.hotelName}
                onChangeText={(value) => handleInputChange('hotelName', value)}
                placeholder="Enter your hotel name"
                className="bg-gray-50 border border-gray-300 rounded-xl px-4 py-3 text-base"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* Mobile Number */}
            <View className="mb-4">
              <View className="flex-row items-center mb-2">
                <Ionicons name="phone-portrait" size={16} color="#6B7280" />
                <Text className="text-gray-700 font-semibold ml-2 text-base">
                  Mobile Number *
                </Text>
              </View>
              <TextInput
                value={formData.mobileNumber}
                onChangeText={(value) => handleInputChange('mobileNumber', value)}
                placeholder="Enter 10-digit mobile number"
                keyboardType="phone-pad"
                maxLength={10}
                className="bg-gray-50 border border-gray-300 rounded-xl px-4 py-3 text-base"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* Owner Name */}
            <View className="mb-4">
              <View className="flex-row items-center mb-2">
                <Ionicons name="person" size={16} color="#6B7280" />
                <Text className="text-gray-700 font-semibold ml-2 text-base">
                  Owner Name *
                </Text>
              </View>
              <TextInput
                value={formData.ownerName}
                onChangeText={(value) => handleInputChange('ownerName', value)}
                placeholder="Enter owner's full name"
                className="bg-gray-50 border border-gray-300 rounded-xl px-4 py-3 text-base"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* Address */}
            <View className="mb-2">
              <View className="flex-row items-center mb-2">
                <Ionicons name="location" size={16} color="#6B7280" />
                <Text className="text-gray-700 font-semibold ml-2 text-base">
                  Hotel Address *
                </Text>
              </View>
              <TextInput
                value={formData.address}
                onChangeText={(value) => handleInputChange('address', value)}
                placeholder="Enter complete hotel address"
                multiline
                numberOfLines={3}
                className="bg-gray-50 border border-gray-300 rounded-xl px-4 py-3 text-base min-h-[100px]"
                placeholderTextColor="#9CA3AF"
                textAlignVertical="top"
              />
            </View>
          </Animated.View>

          {/* Payment Details Card */}
          <Animated.View 
            entering={FadeInUp.duration(600).delay(400)}
            className="bg-white rounded-2xl p-6 shadow-lg mb-6 border border-gray-100"
          >
            <View className="flex-row items-center mb-6">
              <View className="bg-green-100 p-3 rounded-xl mr-3">
                <MaterialIcons name="payment" size={24} color="#10B981" />
              </View>
              <View>
                <Text className="text-xl font-bold text-gray-900">
                  Payment Details
                </Text>
                <Text className="text-gray-500 text-sm">
                  How you want to receive payments
                </Text>
              </View>
            </View>

            {/* Payment Method Selection */}
            <View className="mb-6">
              <View className="flex-row items-center mb-3">
                <MaterialIcons name="account-balance-wallet" size={16} color="#6B7280" />
                <Text className="text-gray-700 font-semibold ml-2 text-base">
                  Preferred Payment Method *
                </Text>
              </View>
              <View className="flex-row space-x-3">
                <TouchableOpacity
                  onPress={() => handleInputChange('paymentMethod', 'upi')}
                  className={`flex-1 p-4 rounded-xl border ${
                    formData.paymentMethod === 'upi' 
                      ? 'border-green-500 bg-green-50 shadow-sm' 
                      : 'border-gray-300 bg-gray-50'
                  }`}
                >
                  <View className="items-center">
                    <MaterialCommunityIcons 
                      name="qrcode" 
                      size={28} 
                      color={formData.paymentMethod === 'upi' ? '#10B981' : '#6B7280'} 
                    />
                    <Text className={`text-center font-semibold mt-2 text-sm ${
                      formData.paymentMethod === 'upi' ? 'text-green-700' : 'text-gray-700'
                    }`}>
                      UPI
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleInputChange('paymentMethod', 'bank')}
                  className={`flex-1 p-4 rounded-xl border ${
                    formData.paymentMethod === 'bank' 
                      ? 'border-blue-500 bg-blue-50 shadow-sm' 
                      : 'border-gray-300 bg-gray-50'
                  }`}
                >
                  <View className="items-center">
                    <FontAwesome5 
                      name="university" 
                      size={24} 
                      color={formData.paymentMethod === 'bank' ? '#3B82F6' : '#6B7280'} 
                    />
                    <Text className={`text-center font-semibold mt-2 text-sm ${
                      formData.paymentMethod === 'bank' ? 'text-blue-700' : 'text-gray-700'
                    }`}>
                      Bank Transfer
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            {/* UPI Details */}
            {formData.paymentMethod === 'upi' && (
              <Animated.View 
                entering={LightSpeedInRight.duration(500)}
                className="mb-4"
              >
                <View className="flex-row items-center mb-2">
                  <MaterialCommunityIcons name="link" size={16} color="#6B7280" />
                  <Text className="text-gray-700 font-semibold ml-2 text-base">
                    UPI ID *
                  </Text>
                </View>
                <TextInput
                  value={formData.upiId}
                  onChangeText={(value) => handleInputChange('upiId', value)}
                  placeholder="e.g., name@upi"
                  className="bg-green-50 border border-green-300 rounded-xl px-4 py-3 text-base"
                  placeholderTextColor="#9CA3AF"
                />
                <View className="flex-row items-center mt-2">
                  <Ionicons name="information-circle" size={16} color="#10B981" />
                  <Text className="text-green-600 text-sm ml-1">
                    We'll send payments directly to your UPI ID
                  </Text>
                </View>
              </Animated.View>
            )}

            {/* Bank Transfer Details */}
            {formData.paymentMethod === 'bank' && (
              <Animated.View 
                entering={LightSpeedInRight.duration(500)}
                className="space-y-4"
              >
                <View>
                  <View className="flex-row items-center mb-2">
                    <FontAwesome5 name="university" size={14} color="#6B7280" />
                    <Text className="text-gray-700 font-semibold ml-2 text-base">
                      Account Number *
                    </Text>
                  </View>
                  <TextInput
                    value={formData.accountNumber}
                    onChangeText={(value) => handleInputChange('accountNumber', value)}
                    placeholder="Enter bank account number"
                    keyboardType="numeric"
                    className="bg-blue-50 border border-blue-300 rounded-xl px-4 py-3 text-base"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>

                <View>
                  <View className="flex-row items-center mb-2">
                    <MaterialIcons name="code" size={16} color="#6B7280" />
                    <Text className="text-gray-700 font-semibold ml-2 text-base">
                      IFSC Code *
                    </Text>
                  </View>
                  <TextInput
                    value={formData.ifscCode}
                    onChangeText={(value) => handleInputChange('ifscCode', value)}
                    placeholder="Enter IFSC code"
                    className="bg-blue-50 border border-blue-300 rounded-xl px-4 py-3 text-base"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="characters"
                  />
                </View>

                <View>
                  <View className="flex-row items-center mb-2">
                    <MaterialIcons name="place" size={16} color="#6B7280" />
                    <Text className="text-gray-700 font-semibold ml-2 text-base">
                      Branch Name
                    </Text>
                  </View>
                  <TextInput
                    value={formData.branchName}
                    onChangeText={(value) => handleInputChange('branchName', value)}
                    placeholder="Enter branch name"
                    className="bg-blue-50 border border-blue-300 rounded-xl px-4 py-3 text-base"
                    placeholderTextColor="#9CA3AF"
                  />
                </View>
              </Animated.View>
            )}
          </Animated.View>

          {/* Verification Details Card */}
          <Animated.View 
            entering={FadeInUp.duration(600).delay(600)}
            className="bg-white rounded-2xl p-6 shadow-lg mb-6 border border-gray-100"
          >
            <View className="flex-row items-center mb-6">
              <View className="bg-purple-100 p-3 rounded-xl mr-3">
                <MaterialIcons name="verified-user" size={24} color="#8B5CF6" />
              </View>
              <View>
                <Text className="text-xl font-bold text-gray-900">
                  Verification Details
                </Text>
                <Text className="text-gray-500 text-sm">
                  Required for account verification
                </Text>
              </View>
            </View>

            {/* Aadhar Number */}
            <View className="mb-5">
              <View className="flex-row items-center mb-2">
                <MaterialIcons name="badge" size={16} color="#6B7280" />
                <Text className="text-gray-700 font-semibold ml-2 text-base">
                  Aadhar Number *
                </Text>
              </View>
              <TextInput
                value={formData.aadharNumber}
                onChangeText={(value) => handleInputChange('aadharNumber', value)}
                placeholder="Enter 12-digit Aadhar number"
                keyboardType="numeric"
                maxLength={12}
                className="bg-purple-50 border border-purple-300 rounded-xl px-4 py-3 text-base"
                placeholderTextColor="#9CA3AF"
              />
              <View className="flex-row items-center mt-2">
                <Ionicons name="shield-checkmark" size={16} color="#8B5CF6" />
                <Text className="text-purple-600 text-sm ml-1">
                  Your Aadhar details are secure and encrypted
                </Text>
              </View>
            </View>

            {/* FSSAI Certificate */}
            <View className="mb-4">
              <View className="flex-row items-center mb-2">
                <MaterialIcons name="description" size={16} color="#6B7280" />
                <Text className="text-gray-700 font-semibold ml-2 text-base">
                  FSSAI Certificate Number *
                </Text>
              </View>
              <TextInput
                value={formData.fssaiCertificate}
                onChangeText={(value) => handleInputChange('fssaiCertificate', value)}
                placeholder="Enter FSSAI certificate number"
                className="bg-purple-50 border border-purple-300 rounded-xl px-4 py-3 text-base"
                placeholderTextColor="#9CA3AF"
              />
              <View className="flex-row items-center mt-2">
                <MaterialCommunityIcons name="food-fork-drink" size={16} color="#8B5CF6" />
                <Text className="text-purple-600 text-sm ml-1">
                  Required for food business registration
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* Action Buttons */}
          <Animated.View 
            entering={SlideInDown.duration(600).delay(800)}
            className="flex-row space-x-4 mb-6"
          >
            {/* Cancel Button */}
            <TouchableOpacity
              onPress={handleCancel}
              className="flex-1 bg-gray-200 px-6 py-4 rounded-xl border border-gray-300"
            >
              <View className="flex-row items-center justify-center">
                <Ionicons name="close-circle" size={20} color="#6B7280" />
                <Text className="text-gray-700 font-semibold text-base ml-2">
                  Cancel
                </Text>
              </View>
            </TouchableOpacity>

            {/* Submit Button */}
            <TouchableOpacity
              onPress={handleSubmit}
              className="flex-1 bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-4 rounded-xl shadow-sm"
            >
              <View className="flex-row items-center justify-center">
                <Ionicons name="checkmark-circle" size={20} color="white" />
                <Text className="text-white font-semibold text-base ml-2">
                  Submit
                </Text>
              </View>
            </TouchableOpacity>
          </Animated.View>

          {/* Footer Note */}
          <Animated.View 
            entering={ZoomIn.duration(600).delay(1000)}
            className="bg-blue-50 rounded-xl p-4 border border-blue-200"
          >
            <View className="flex-row items-start">
              <Ionicons name="information-circle" size={20} color="#3B82F6" />
              <Text className="text-blue-700 text-sm ml-2 flex-1">
                By submitting, you agree to our terms and conditions. Your information will be verified within 24-48 hours.
              </Text>
            </View>
          </Animated.View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default HotelRegistration3;