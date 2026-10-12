// HotelRegistrationScreen.js
import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, Image } from 'react-native';
import Animated, { FadeInDown, FadeInUp, Layout } from 'react-native-reanimated';
// If you're on Expo and want gradient buttons, you can use:
// import { LinearGradient } from 'expo-linear-gradient';

const Label = ({ children }) => (
  <Text className="text-sm font-semibold text-slate-600 mb-1">{children}</Text>
);

const Field = ({
  emoji,
  placeholder,
  value,
  onChangeText,
  keyboardType = 'default',
  secureTextEntry = false,
  multiline = false,
}) => (
  <View className="flex-row items-center gap-2 bg-white/70 border border-slate-200 rounded-xl px-3 py-2">
    <Text className="text-lg">{emoji}</Text>
    <TextInput
      className="flex-1 text-slate-800"
      placeholder={placeholder}
      value={value}
      onChangeText={onChangeText}
      placeholderTextColor="#94a3b8"
      keyboardType={keyboardType}
      secureTextEntry={secureTextEntry}
      multiline={multiline}
    />
  </View>
);

export default function HotelRegistration6() {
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
    // plug your image picker here (expo-image-picker or react-native-image-picker).
    setHotelImageUri('https://picsum.photos/600/400');
  };

  const onSubmit = () => {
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
    console.log('Submitting:', payload);
    // call your API here
  };

  const onCancel = () => {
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
  };

  return (
    <View className="flex-1 bg-gradient-to-b from-sky-50 to-indigo-50">
      <Animated.View entering={FadeInDown.duration(500)} className="pt-12 pb-4 px-5">
        <Text className="text-2xl font-extrabold text-slate-800">🏨 Hotel Registration</Text>
        <Text className="text-slate-500 mt-1">Fill the details below to get onboarded ✅</Text>
      </Animated.View>

      <ScrollView
        className="flex-1 px-5"
        contentContainerClassName="pb-32"
        keyboardShouldPersistTaps="handled"
      >
        {/* Hotel Image */}
        <Animated.View entering={FadeInUp.delay(80)} layout={Layout}>
          <Label>Hotel Image 🖼️</Label>
          <Pressable
            onPress={onPickImage}
            className="rounded-2xl overflow-hidden border border-dashed border-slate-300 bg-white/70"
          >
            {hotelImageUri ? (
              <Image source={{ uri: hotelImageUri }} className="w-full h-40" resizeMode="cover" />
            ) : (
              <View className="h-40 items-center justify-center">
                <Text className="text-slate-500">Tap to upload an image</Text>
              </View>
            )}
          </Pressable>
        </Animated.View>

        {/* Hotel Name */}
        <Animated.View entering={FadeInUp.delay(120)} layout={Layout} className="mt-4">
          <Label>Hotel Name 🏷️</Label>
          <Field emoji="🏷️" placeholder="Hotel name" value={hotelName} onChangeText={setHotelName} />
        </Animated.View>

        {/* Mobile Number */}
        <Animated.View entering={FadeInUp.delay(160)} layout={Layout} className="mt-4">
          <Label>Mobile Number 📱</Label>
          <Field
            emoji="📱"
            placeholder="10-digit mobile number"
            value={mobile}
            onChangeText={setMobile}
            keyboardType="phone-pad"
          />
        </Animated.View>

        {/* Address */}
        <Animated.View entering={FadeInUp.delay(200)} layout={Layout} className="mt-4">
          <Label>Address 📍</Label>
          <Field
            emoji="📍"
            placeholder="Full address"
            value={address}
            onChangeText={setAddress}
            multiline
          />
        </Animated.View>

        {/* Owner Name */}
        <Animated.View entering={FadeInUp.delay(240)} layout={Layout} className="mt-4">
          <Label>Owner Name 👤</Label>
          <Field emoji="👤" placeholder="Owner full name" value={owner} onChangeText={setOwner} />
        </Animated.View>

        {/* Bank Mode Toggle */}
        <Animated.View entering={FadeInUp.delay(280)} layout={Layout} className="mt-6">
          <Label>Payment Method 💳</Label>
          <View className="flex-row gap-2">
            <Pressable
              onPress={() => setBankMode('UPI')}
              className={`flex-1 items-center py-2 rounded-xl border ${
                bankMode === 'UPI' ? 'bg-sky-100 border-sky-300' : 'bg-white/70 border-slate-200'
              }`}
            >
              <Text className={`font-semibold ${bankMode === 'UPI' ? 'text-sky-700' : 'text-slate-600'}`}>🪙 UPI</Text>
            </Pressable>
            <Pressable
              onPress={() => setBankMode('BANK')}
              className={`flex-1 items-center py-2 rounded-xl border ${
                bankMode === 'BANK' ? 'bg-indigo-100 border-indigo-300' : 'bg-white/70 border-slate-200'
              }`}
            >
              <Text className={`font-semibold ${bankMode === 'BANK' ? 'text-indigo-700' : 'text-slate-600'}`}>🏦 Bank</Text>
            </Pressable>
          </View>
        </Animated.View>

        {/* Conditional UPI / Bank Fields */}
        {bankMode === 'UPI' ? (
          <Animated.View entering={FadeInUp.delay(320)} layout={Layout} className="mt-4">
            <Label>UPI ID 🆔</Label>
            <Field emoji="🆔" placeholder="example@upi" value={upiId} onChangeText={setUpiId} />
          </Animated.View>
        ) : (
          <>
            <Animated.View entering={FadeInUp.delay(320)} layout={Layout} className="mt-4">
              <Label>Account Number #️⃣</Label>
              <Field
                emoji="🏦"
                placeholder="Account number"
                value={accountNumber}
                onChangeText={setAccountNumber}
                keyboardType="number-pad"
              />
            </Animated.View>
            <Animated.View entering={FadeInUp.delay(360)} layout={Layout} className="mt-4">
              <Label>IFSC Code 🔠</Label>
              <Field
                emoji="🔠"
                placeholder="IFSC (e.g., HDFC0001234)"
                value={ifsc}
                onChangeText={setIfsc}
              />
            </Animated.View>
            <Animated.View entering={FadeInUp.delay(400)} layout={Layout} className="mt-4">
              <Label>Branch Name 🏣</Label>
              <Field emoji="🏣" placeholder="Branch name" value={branch} onChangeText={setBranch} />
            </Animated.View>
          </>
        )}

        {/* Aadhar & FSSAI */}
        <Animated.View entering={FadeInUp.delay(440)} layout={Layout} className="mt-6">
          <Label>Aadhar Number 🪪</Label>
          <Field
            emoji="🪪"
            placeholder="12-digit Aadhar number"
            value={aadhar}
            onChangeText={setAadhar}
            keyboardType="number-pad"
          />
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(480)} layout={Layout} className="mt-4">
          <Label>FSSAI Certificate Number 🧾</Label>
          <Field
            emoji="🧾"
            placeholder="FSSAI license/certificate number"
            value={fssai}
            onChangeText={setFssai}
          />
        </Animated.View>

        <View className="h-8" />
      </ScrollView>

      {/* Action Bar */}
      <Animated.View
        entering={FadeInUp.delay(520)}
        className="absolute bottom-0 left-0 right-0 px-5 pb-6 pt-3 bg-white/80 border-t border-slate-200"
      >
        <View className="flex-row gap-3">
          <Pressable
            onPress={onCancel}
            className="flex-1 items-center justify-center py-3 rounded-xl border border-slate-300 bg-slate-50"
          >
            <Text className="font-semibold text-slate-700">✖️ Cancel</Text>
          </Pressable>

          <Pressable
            onPress={onSubmit}
            disabled={!canSubmit}
            className={`flex-1 items-center justify-center py-3 rounded-xl ${
              canSubmit ? 'bg-indigo-600' : 'bg-indigo-300'
            }`}
          >
            <Text className="font-semibold text-white">✅ Submit</Text>
          </Pressable>

          {/*
          // Fancy gradient (optional with expo-linear-gradient):
          <LinearGradient
            colors={canSubmit ? ['#4f46e5', '#06b6d4'] : ['#a5b4fc', '#93c5fd']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ borderRadius: 12, flex: 1 }}
          >
            <Pressable onPress={onSubmit} disabled={!canSubmit} className="flex-1 items-center justify-center py-3">
              <Text className="font-semibold text-white">✅ Submit</Text>
            </Pressable>
          </LinearGradient>
          */}
        </View>

        {!canSubmit && (
          <Text className="text-xs text-slate-500 mt-2">
            Please fill all required fields {bankMode === 'UPI' ? '(incl. UPI ID)' : '(incl. account, IFSC, branch)'}.
          </Text>
        )}
      </Animated.View>
    </View>
  );
}
