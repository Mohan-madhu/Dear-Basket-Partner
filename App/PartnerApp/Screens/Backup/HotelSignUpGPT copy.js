// HotelRegistrationScreen.js
import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, Image, Alert } from 'react-native';
import Animated, { FadeInDown, FadeInUp, Layout } from 'react-native-reanimated';
import { Ionicons, MaterialIcons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';

const Label = ({ children, required = false }) => (
  <View className="flex-row items-center mb-2">
    <Text className="text-sm font-semibold text-gray-700">{children}</Text>
    {required && <Text className="text-red-500 ml-1">*</Text>}
  </View>
);

const Field = ({
  icon,
  placeholder,
  value,
  onChangeText,
  keyboardType = 'default',
  secureTextEntry = false,
  multiline = false,
  className = "",
}) => (
  <View className={`flex-row items-center bg-white border border-gray-200 rounded-xl px-4 py-3 shadow-sm ${className}`}>
    <MaterialIcons name={icon} size={20} color="#6B7280" />
    <TextInput
      className="flex-1 text-gray-800 ml-3 text-base"
      placeholder={placeholder}
      value={value}
      onChangeText={onChangeText}
      placeholderTextColor="#9CA3AF"
      keyboardType={keyboardType}
      secureTextEntry={secureTextEntry}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
    />
  </View>
);

export default function HotelRegistration5() {
  const [hotelName, setHotelName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [owner, setOwner] = useState('');
  const [aadhar, setAadhar] = useState('');
  const [fssai, setFssai] = useState('');
  const [bankMode, setBankMode] = useState('UPI'); // 'UPI' | 'BANK'
  const [upiId, setUpiId] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [branch, setBranch] = useState('');
  const [hotelImageUri, setHotelImageUri] = useState(null);

  const canSubmit = useMemo(() => {
    const base = hotelName && mobile && address && owner && aadhar && fssai;
    if (!base) return false;
    if (bankMode === 'UPI') return !!upiId;
    return accountNumber && ifsc && branch;
  }, [hotelName, mobile, address, owner, aadhar, fssai, bankMode, upiId, accountNumber, ifsc, branch]);

  const onPickImage = async () => {
    // Simulate image picker
    Alert.alert(
      'Upload Hotel Image',
      'Choose an option',
      [
        { text: 'Camera', onPress: () => setHotelImageUri('https://picsum.photos/600/400') },
        { text: 'Gallery', onPress: () => setHotelImageUri('https://picsum.photos/600/400') },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  const onSubmit = () => {
    if (!canSubmit) {
      Alert.alert('Incomplete Form', 'Please fill all required fields');
      return;
    }

    const payload = {
      hotelName,
      mobile,
      address,
      owner,
      bankDetails:
        bankMode === 'UPI'
          ? { mode: 'UPI', upiId }
          : { mode: 'BANK', accountNumber, ifsc, branch },
      aadhar,
      fssai,
      hotelImageUri,
    };
    
    Alert.alert('Success', 'Hotel registration submitted successfully!');
    console.log('Submitting:', payload);
  };

  const onCancel = () => {
    Alert.alert(
      'Cancel Registration',
      'Are you sure you want to cancel? All data will be lost.',
      [
        { text: 'No', style: 'cancel' },
        { 
          text: 'Yes', 
          onPress: () => {
            setHotelName('');
            setMobile('');
            setAddress('');
            setOwner('');
            setAadhar('');
            setFssai('');
            setBankMode('UPI');
            setUpiId('');
            setAccountNumber('');
            setIfsc('');
            setBranch('');
            setHotelImageUri(null);
          }
        }
      ]
    );
  };

  return (
    <View className="flex-1 bg-gray-50">
      {/* Header */}
      <Animated.View 
        entering={FadeInDown.duration(500)} 
        className="bg-gradient-to-r from-blue-600 to-purple-700 pt-16 pb-6 px-6 rounded-b-3xl shadow-2xl"
      >
        <View className="flex-row items-center">
          <View className="bg-white/20 p-3 rounded-2xl mr-4">
            <Ionicons name="business" size={28} color="white" />
          </View>
          <View className="flex-1">
            <Text className="text-2xl font-bold text-white">Hotel Registration</Text>
            <Text className="text-blue-100 mt-1">Complete your registration to get started</Text>
          </View>
        </View>
        
        {/* Progress Bar */}
        <View className="flex-row items-center mt-4">
          <View className="flex-1 bg-white/30 rounded-full h-2">
            <View className="bg-white h-2 rounded-full w-2/3"></View>
          </View>
          <Text className="text-white font-semibold ml-3 text-sm">Step 2 of 3</Text>
        </View>
      </Animated.View>

      <ScrollView
        className="flex-1 px-5"
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hotel Image */}
        <Animated.View entering={FadeInUp.delay(80)} layout={Layout} className="mt-6">
          <Label required>Hotel Image</Label>
          <Pressable
            onPress={onPickImage}
            className="rounded-2xl overflow-hidden border-2 border-dashed border-blue-300 bg-blue-50"
          >
            {hotelImageUri ? (
              <View className="relative">
                <Image source={{ uri: hotelImageUri }} className="w-full h-40" resizeMode="cover" />
                <View className="absolute inset-0 bg-black/20 items-center justify-center">
                  <Ionicons name="camera" size={32} color="white" />
                </View>
              </View>
            ) : (
              <View className="h-40 items-center justify-center p-4">
                <Ionicons name="camera" size={40} color="#3B82F6" />
                <Text className="text-blue-600 font-semibold text-base mt-2">Upload Hotel Image</Text>
                <Text className="text-blue-500 text-sm text-center mt-1">Tap to select from gallery</Text>
              </View>
            )}
          </Pressable>
        </Animated.View>

        {/* Hotel Information Section */}
        <Animated.View entering={FadeInUp.delay(120)} layout={Layout} className="mt-6">
          <View className="flex-row items-center mb-4">
            <Ionicons name="business-outline" size={20} color="#4B5563" />
            <Text className="text-lg font-bold text-gray-800 ml-2">Hotel Information</Text>
          </View>

          {/* Hotel Name */}
          <View className="mb-4">
            <Label required>Hotel Name</Label>
            <Field 
              icon="business" 
              placeholder="Enter hotel name" 
              value={hotelName} 
              onChangeText={setHotelName} 
            />
          </View>

          {/* Mobile Number */}
          <View className="mb-4">
            <Label required>Mobile Number</Label>
            <Field
              icon="phone"
              placeholder="10-digit mobile number"
              value={mobile}
              onChangeText={setMobile}
              keyboardType="phone-pad"
            />
          </View>

          {/* Address */}
          <View className="mb-4">
            <Label required>Address</Label>
            <Field
              icon="location-on"
              placeholder="Full address with landmark"
              value={address}
              onChangeText={setAddress}
              multiline
              className="min-h-[100px]"
            />
          </View>

          {/* Owner Name */}
          <View className="mb-2">
            <Label required>Owner Name</Label>
            <Field 
              icon="person" 
              placeholder="Owner full name" 
              value={owner} 
              onChangeText={setOwner} 
            />
          </View>
        </Animated.View>

        {/* Payment Details Section */}
        <Animated.View entering={FadeInUp.delay(200)} layout={Layout} className="mt-8">
          <View className="flex-row items-center mb-4">
            <MaterialIcons name="payment" size={20} color="#4B5563" />
            <Text className="text-lg font-bold text-gray-800 ml-2">Payment Details</Text>
          </View>

          {/* Payment Method Toggle */}
          <View className="mb-6">
            <Label required>Payment Method</Label>
            <View className="flex-row bg-gray-100 rounded-xl p-1">
              <Pressable
                onPress={() => setBankMode('UPI')}
                className={`flex-1 items-center py-3 rounded-lg ${bankMode === 'UPI' ? 'bg-green-500 shadow-sm' : 'bg-transparent'}`}
              >
                <View className="flex-row items-center">
                  <MaterialCommunityIcons 
                    name="qrcode" 
                    size={20} 
                    color={bankMode === 'UPI' ? 'white' : '#6B7280'} 
                  />
                  <Text className={`font-semibold ml-2 ${bankMode === 'UPI' ? 'text-white' : 'text-gray-600'}`}>
                    UPI
                  </Text>
                </View>
              </Pressable>
              
              <Pressable
                onPress={() => setBankMode('BANK')}
                className={`flex-1 items-center py-3 rounded-lg ${bankMode === 'BANK' ? 'bg-blue-500 shadow-sm' : 'bg-transparent'}`}
              >
                <View className="flex-row items-center">
                  <FontAwesome5 
                    name="university" 
                    size={16} 
                    color={bankMode === 'BANK' ? 'white' : '#6B7280'} 
                  />
                  <Text className={`font-semibold ml-2 ${bankMode === 'BANK' ? 'text-white' : 'text-gray-600'}`}>
                    Bank
                  </Text>
                </View>
              </Pressable>
            </View>
          </View>

          {/* Conditional UPI / Bank Fields */}
          {bankMode === 'UPI' ? (
            <Animated.View entering={FadeInUp.delay(240)} layout={Layout}>
              <Label required>UPI ID</Label>
              <Field 
                icon="link" 
                placeholder="example@upi" 
                value={upiId} 
                onChangeText={setUpiId} 
              />
              <View className="flex-row items-center mt-2">
                <Ionicons name="information-circle" size={16} color="#10B981" />
                <Text className="text-green-600 text-sm ml-1">
                  Payments will be sent directly to your UPI ID
                </Text>
              </View>
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInUp.delay(240)} layout={Layout}>
              <View className="space-y-4">
                <View>
                  <Label required>Account Number</Label>
                  <Field
                    icon="account-balance"
                    placeholder="Bank account number"
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                    keyboardType="number-pad"
                  />
                </View>

                <View>
                  <Label required>IFSC Code</Label>
                  <Field
                    icon="code"
                    placeholder="IFSC code (e.g., HDFC0001234)"
                    value={ifsc}
                    onChangeText={setIfsc}
                    autoCapitalize="characters"
                  />
                </View>

                <View>
                  <Label required>Branch Name</Label>
                  <Field 
                    icon="place" 
                    placeholder="Branch name" 
                    value={branch} 
                    onChangeText={setBranch} 
                  />
                </View>
              </View>
            </Animated.View>
          )}
        </Animated.View>

        {/* Verification Details Section */}
        <Animated.View entering={FadeInUp.delay(320)} layout={Layout} className="mt-8">
          <View className="flex-row items-center mb-4">
            <MaterialIcons name="verified-user" size={20} color="#4B5563" />
            <Text className="text-lg font-bold text-gray-800 ml-2">Verification Details</Text>
          </View>

          {/* Aadhar Number */}
          <View className="mb-4">
            <Label required>Aadhar Number</Label>
            <Field
              icon="badge"
              placeholder="12-digit Aadhar number"
              value={aadhar}
              onChangeText={setAadhar}
              keyboardType="number-pad"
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
            <Label required>FSSAI Certificate Number</Label>
            <Field
              icon="description"
              placeholder="FSSAI license number"
              value={fssai}
              onChangeText={setFssai}
            />
            <View className="flex-row items-center mt-2">
              <MaterialCommunityIcons name="food-fork-drink" size={16} color="#8B5CF6" />
              <Text className="text-purple-600 text-sm ml-1">
                Required for food business registration
              </Text>
            </View>
          </View>
        </Animated.View>

        <View className="h-8" />
      </ScrollView>

      {/* Fixed Action Bar */}
      <Animated.View
        entering={FadeInUp.delay(400)}
        className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-5 pt-4 pb-6"
      >
        {!canSubmit && (
          <View className="flex-row items-center mb-3 bg-amber-50 rounded-lg p-3 border border-amber-200">
            <Ionicons name="warning" size={16} color="#D97706" />
            <Text className="text-amber-700 text-sm ml-2 flex-1">
              Please fill all required fields {bankMode === 'UPI' ? '(including UPI ID)' : '(including bank details)'}
            </Text>
          </View>
        )}

        <View className="flex-row gap-3">
          <Pressable
            onPress={onCancel}
            className="flex-1 flex-row items-center justify-center py-4 rounded-xl border border-gray-300 bg-gray-50"
          >
            <Ionicons name="close-circle" size={20} color="#6B7280" />
            <Text className="text-gray-700 font-semibold text-base ml-2">Cancel</Text>
          </Pressable>

          <Pressable
            onPress={onSubmit}
            disabled={!canSubmit}
            className={`flex-1 flex-row items-center justify-center py-4 rounded-xl ${
              canSubmit ? 'bg-gradient-to-r from-blue-600 to-purple-600' : 'bg-gray-400'
            }`}
          >
            <Ionicons name="checkmark-circle" size={20} color="white" />
            <Text className="text-white font-semibold text-base ml-2">Submit Registration</Text>
          </Pressable>
        </View>

        <View className="flex-row items-center justify-center mt-3">
          <Ionicons name="lock-closed" size={14} color="#6B7280" />
          <Text className="text-gray-500 text-xs ml-1 text-center">
            Your information is secure and encrypted
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}