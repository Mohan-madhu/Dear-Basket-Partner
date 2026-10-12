import React from 'react';
import { Text, TouchableOpacity, View, ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';

export default function TestPartnerLanding() {
  const navigation = useNavigation();

  const Btn = ({ n, type }) => (
    <View className="w-[48%] mb-4">
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => navigation.navigate(`${type}${n}`)}
        className="items-center justify-center rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 h-16"
      >
        <Text className="text-lg font-medium text-neutral-900 dark:text-neutral-100">
          {type} {n}
        </Text>
        <Text className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
          Go to Step {n}
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1 }}
      className="bg-white dark:bg-neutral-900 px-5 pt-14"
    >
      <Text className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100 mb-6">
        Test Partner — Landing
      </Text>

      {/* PartnerLanding buttons */}
      <Text className="text-xl font-semibold text-neutral-800 dark:text-neutral-200 mb-3">
        Partner Landing
      </Text>
      <View className="flex-row flex-wrap justify-between">
        <Btn type="PartnerLanding" n={4} />

      </View>

      {/* HotelRegistration buttons */}
      <Text className="text-xl font-semibold text-neutral-800 dark:text-neutral-200 mb-3 mt-6">
        Hotel Registration
      </Text>
      <View className="flex-row flex-wrap justify-between">
        <Btn type="HotelRegistration" n={1} />
     
      </View>
    </ScrollView>
  );
}
