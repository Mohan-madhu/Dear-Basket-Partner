import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, ScrollView, RefreshControl, Animated, Alert } from 'react-native';

const PartnerLanding2 = () => {
  const [isOnline, setIsOnline] = useState(false);
  const [shiftType, setShiftType] = useState(null); // 'full' or 'part'
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [selectedFilters, setSelectedFilters] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [orders, setOrders] = useState([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  const toggleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Part-time slots with strict timings
  const partTimeSlots = [
    { id: 1, label: 'Morning Shift', from: '7:00 AM', to: '10:00 AM', startHour: 7, endHour: 10 },
    { id: 2, label: 'Evening Shift', from: '4:00 PM', to: '9:00 PM', startHour: 16, endHour: 21 }
  ];

  // Mock order data
  const mockOrders = [
    { id: 1, type: 'Daily Milk', customer: 'John Doe', amount: '₹150', address: '123 Main St', time: '8:30 AM' },
    { id: 2, type: 'Fast Grocery Delivery', customer: 'Jane Smith', amount: '₹450', address: '456 Park Ave', time: '9:15 AM' },
    { id: 3, type: 'Food Delivery', customer: 'Bob Wilson', amount: '₹320', address: '789 Oak Rd', time: '10:00 AM' },
    { id: 4, type: 'Daily Milk', customer: 'Alice Brown', amount: '₹180', address: '321 Elm St', time: '8:45 AM' },
    { id: 5, type: 'Food Delivery', customer: 'Charlie Davis', amount: '₹550', address: '654 Pine Ln', time: '11:30 AM' },
  ];

  const filterOptions = ['Daily Milk', 'Fast Grocery Delivery', 'Food Delivery'];

  const getOrderColor = (type) => {
    switch(type) {
      case 'Daily Milk': return { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-300' };
      case 'Fast Grocery Delivery': return { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-300' };
      case 'Food Delivery': return { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-300' };
      default: return { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300' };
    }
  };

  // Update current time every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // Update every minute
    return () => clearInterval(interval);
  }, []);

  // Check if current time is within the slot's allowed time range
  const isTimeSlotAvailable = (slot) => {
    const currentHour = currentTime.getHours();
    return currentHour >= slot.startHour && currentHour < slot.endHour;
  };

  // TODO: API call function
  const fetchOrders = async () => {
    console.log('TODO: Call API to fetch orders');
    // Simulate API call
    // Replace this with actual API call:
    // const response = await fetch('YOUR_API_ENDPOINT');
    // const data = await response.json();
    // setOrders(data);
    setOrders(mockOrders);
  };

  // Auto-refresh every 1 minute
  useEffect(() => {
    let interval;
    if (isOnline && (shiftType === 'full' || (shiftType === 'part' && selectedTimeSlot))) {
      fetchOrders();
      interval = setInterval(fetchOrders, 60000); // 60000ms = 1 minute
    }
    return () => clearInterval(interval);
  }, [isOnline, shiftType, selectedTimeSlot]);

  const handleOnlineToggle = () => {
    const newValue = !isOnline;
    setIsOnline(newValue);
    
    Animated.timing(toggleAnim, {
      toValue: newValue ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();

    if (!newValue) {
      setShiftType(null);
      setSelectedTimeSlot(null);
      setOrders([]);
    }
    
    // TODO: Call API to update online status
    console.log(`TODO: Call API - Partner is now ${newValue ? 'ONLINE' : 'OFFLINE'}`);
    // Replace with actual API call:
    // fetch('YOUR_API_ENDPOINT/status', {
    //   method: 'POST',
    //   body: JSON.stringify({ isOnline: newValue })
    // });
  };

  const handleShiftSelect = (type) => {
    setShiftType(type);
    setSelectedTimeSlot(null);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  };

  const handleTimeSlotSelect = (slot) => {
    if (!isTimeSlotAvailable(slot)) {
      Alert.alert(
        'Time Slot Not Available',
        `This shift is only available between ${slot.from} and ${slot.to}. Please select this slot during the allowed time.`,
        [{ text: 'OK' }]
      );
      return;
    }
    setSelectedTimeSlot(slot);
    // TODO: Call API to register the time slot
    console.log(`TODO: Call API - Selected time slot: ${slot.label} (${slot.from} - ${slot.to})`);
  };

  const handleFilterToggle = (filter) => {
    setSelectedFilters(prev => 
      prev.includes(filter) 
        ? prev.filter(f => f !== filter)
        : [...prev, filter]
    );
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchOrders();
    setTimeout(() => setRefreshing(false), 1000);
  };

  const filteredOrders = selectedFilters.length === 0 
    ? orders 
    : orders.filter(order => selectedFilters.includes(order.type));

  const toggleTranslate = toggleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [2, 34],
  });

  const canShowOrders = isOnline && (shiftType === 'full' || (shiftType === 'part' && selectedTimeSlot));

  return (
    <View className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="bg-white px-6 pt-12 pb-6 border-b border-gray-200">
        <Text className="text-2xl font-bold text-gray-800 mb-6">Partner Dashboard</Text>
        
        {/* Online/Offline Toggle */}
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-lg font-semibold text-gray-700">
            Status: {isOnline ? 'Online' : 'Offline'}
          </Text>
          <TouchableOpacity
            onPress={handleOnlineToggle}
            className={`w-16 h-8 rounded-full p-1 ${isOnline ? 'bg-green-500' : 'bg-gray-300'}`}
          >
            <Animated.View
              className="w-6 h-6 rounded-full bg-white shadow-md"
              style={{ transform: [{ translateX: toggleTranslate }] }}
            />
          </TouchableOpacity>
        </View>

        {/* Shift Selection */}
        {isOnline && !shiftType && (
          <View className="mt-4">
            <Text className="text-base font-semibold text-gray-700 mb-3">Select Your Shift</Text>
            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => handleShiftSelect('full')}
                className="flex-1 bg-blue-500 py-4 rounded-xl"
              >
                <Text className="text-white text-center font-semibold text-base">Full Time</Text>
                <Text className="text-white text-center text-sm mt-1">8 Hours</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleShiftSelect('part')}
                className="flex-1 bg-purple-500 py-4 rounded-xl"
              >
                <Text className="text-white text-center font-semibold text-base">Part Time</Text>
                <Text className="text-white text-center text-sm mt-1">Fixed Slots</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Part-Time Slot Selection */}
        {isOnline && shiftType === 'part' && !selectedTimeSlot && (
          <Animated.View style={{ opacity: fadeAnim }} className="mt-4">
            <Text className="text-base font-semibold text-gray-700 mb-3">Select Your Time Slot</Text>
            <Text className="text-sm text-gray-500 mb-3">
              Current Time: {currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            </Text>
            {partTimeSlots.map((slot) => {
              const isAvailable = isTimeSlotAvailable(slot);
              return (
                <TouchableOpacity
                  key={slot.id}
                  onPress={() => handleTimeSlotSelect(slot)}
                  className={`mb-3 p-4 rounded-xl border-2 ${
                    isAvailable 
                      ? 'bg-purple-50 border-purple-400' 
                      : 'bg-gray-100 border-gray-300'
                  }`}
                >
                  <View className="flex-row justify-between items-center">
                    <View>
                      <Text className={`font-bold text-base mb-1 ${isAvailable ? 'text-purple-700' : 'text-gray-400'}`}>
                        {slot.label}
                      </Text>
                      <Text className={`text-sm ${isAvailable ? 'text-purple-600' : 'text-gray-400'}`}>
                        {slot.from} - {slot.to}
                      </Text>
                    </View>
                    <View className={`px-3 py-1 rounded-full ${
                      isAvailable ? 'bg-green-500' : 'bg-gray-400'
                    }`}>
                      <Text className="text-white text-xs font-semibold">
                        {isAvailable ? 'Available' : 'Not Available'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </Animated.View>
        )}

        {/* Selected Part-Time Slot Display */}
        {isOnline && shiftType === 'part' && selectedTimeSlot && (
          <Animated.View style={{ opacity: fadeAnim }} className="mt-4 bg-purple-50 p-4 rounded-xl border-2 border-purple-400">
            <View className="flex-row justify-between items-center">
              <View>
                <Text className="text-base font-semibold text-gray-700">{selectedTimeSlot.label}</Text>
                <Text className="text-sm text-purple-600 mt-1">
                  {selectedTimeSlot.from} - {selectedTimeSlot.to}
                </Text>
              </View>
              <TouchableOpacity 
                onPress={() => setSelectedTimeSlot(null)}
                className="bg-red-500 px-3 py-2 rounded-lg"
              >
                <Text className="text-white text-xs font-semibold">Change</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* Full-Time Display */}
        {isOnline && shiftType === 'full' && (
          <Animated.View style={{ opacity: fadeAnim }} className="mt-4 bg-blue-50 p-4 rounded-xl border-2 border-blue-400">
            <Text className="text-base font-semibold text-gray-700">Full Time Shift</Text>
            <Text className="text-sm text-blue-600 mt-1">8 Hours Active Duty</Text>
          </Animated.View>
        )}
      </View>

      {/* Orders Section */}
      <ScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {canShowOrders ? (
          <View className="p-6">
            {/* Filters */}
            <View className="mb-4">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-lg font-bold text-gray-800">All Orders</Text>
                <TouchableOpacity onPress={handleRefresh} className="bg-blue-500 px-4 py-2 rounded-lg">
                  <Text className="text-white font-semibold text-sm">Refresh</Text>
                </TouchableOpacity>
              </View>
              
              <View className="flex-row flex-wrap gap-2">
                {filterOptions.map((filter) => (
                  <TouchableOpacity
                    key={filter}
                    onPress={() => handleFilterToggle(filter)}
                    className={`px-4 py-2 rounded-full border-2 ${
                      selectedFilters.includes(filter)
                        ? 'bg-blue-500 border-blue-500'
                        : 'bg-white border-gray-300'
                    }`}
                  >
                    <Text
                      className={`font-semibold text-sm ${
                        selectedFilters.includes(filter) ? 'text-white' : 'text-gray-700'
                      }`}
                    >
                      {filter}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Orders List */}
            {filteredOrders.length > 0 ? (
              filteredOrders.map((order) => {
                const colors = getOrderColor(order.type);
                return (
                  <View
                    key={order.id}
                    className={`bg-white rounded-xl p-4 mb-3 border-2 ${colors.border} shadow-sm`}
                  >
                    <View className="flex-row justify-between items-start mb-3">
                      <View className={`${colors.bg} px-3 py-1 rounded-full`}>
                        <Text className={`${colors.text} font-semibold text-xs`}>
                          {order.type}
                        </Text>
                      </View>
                      <Text className="text-gray-500 text-sm">{order.time}</Text>
                    </View>
                    
                    <Text className="text-lg font-bold text-gray-800 mb-1">{order.customer}</Text>
                    <Text className="text-gray-600 text-sm mb-2">{order.address}</Text>
                    
                    <View className="flex-row justify-between items-center">
                      <Text className="text-xl font-bold text-green-600">{order.amount}</Text>
                      <TouchableOpacity className="bg-blue-500 px-4 py-2 rounded-lg">
                        <Text className="text-white font-semibold text-sm">Accept</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            ) : (
              <View className="bg-white rounded-xl p-8 items-center">
                <Text className="text-gray-400 text-center text-base">
                  No orders available at the moment
                </Text>
              </View>
            )}
          </View>
        ) : (
          <View className="flex-1 items-center justify-center p-8 mt-20">
            <View className="bg-white rounded-2xl p-8 items-center shadow-sm">
              <Text className="text-6xl mb-4">📦</Text>
              <Text className="text-xl font-bold text-gray-800 mb-2 text-center">
                {!isOnline 
                  ? 'You are Offline' 
                  : !shiftType 
                    ? 'Select Your Shift'
                    : 'Select a Time Slot'}
              </Text>
              <Text className="text-gray-500 text-center text-base">
                {!isOnline 
                  ? 'Go online and select your shift to start receiving orders' 
                  : !shiftType
                    ? 'Choose full-time or part-time to view available orders'
                    : 'Select an available time slot to start receiving orders'}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

export default PartnerLanding2;