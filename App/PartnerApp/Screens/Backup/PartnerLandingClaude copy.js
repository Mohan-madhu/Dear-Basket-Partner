import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  RefreshControl, 
  Animated, 
  Alert,
  Dimensions,
  StatusBar
} from 'react-native';

const { width, height } = Dimensions.get('window');

const PartnerLanding1 = () => {
  const [isOnline, setIsOnline] = useState(false);
  const [shiftType, setShiftType] = useState(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [selectedFilters, setSelectedFilters] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [orders, setOrders] = useState([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  const toggleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  const partTimeSlots = [
    { id: 1, label: 'Morning Shift', from: '7:00 AM', to: '10:00 AM', startHour: 7, endHour: 10, icon: '🌅' },
    { id: 2, label: 'Evening Shift', from: '4:00 PM', to: '9:00 PM', startHour: 16, endHour: 21, icon: '🌇' }
  ];

  const mockOrders = [
    { id: 1, type: 'Daily Milk', customer: 'John Doe', amount: '₹150', address: '123 Main St', time: '8:30 AM', distance: '1.2 km' },
    { id: 2, type: 'Fast Grocery Delivery', customer: 'Jane Smith', amount: '₹450', address: '456 Park Ave', time: '9:15 AM', distance: '0.8 km' },
    { id: 3, type: 'Food Delivery', customer: 'Bob Wilson', amount: '₹320', address: '789 Oak Rd', time: '10:00 AM', distance: '2.1 km' },
    { id: 4, type: 'Daily Milk', customer: 'Alice Brown', amount: '₹180', address: '321 Elm St', time: '8:45 AM', distance: '1.5 km' },
    { id: 5, type: 'Food Delivery', customer: 'Charlie Davis', amount: '₹550', address: '654 Pine Ln', time: '11:30 AM', distance: '3.2 km' },
  ];

  const filterOptions = [
    { label: 'Daily Milk', icon: '🥛' },
    { label: 'Fast Grocery Delivery', icon: '🛒' },
    { label: 'Food Delivery', icon: '🍕' }
  ];

  const getOrderColor = (type) => {
    switch(type) {
      case 'Daily Milk': return { 
        bg: 'bg-blue-50', 
        text: 'text-blue-800', 
        border: 'border-blue-200',
        accent: 'bg-blue-500',
        light: 'bg-blue-100'
      };
      case 'Fast Grocery Delivery': return { 
        bg: 'bg-green-50', 
        text: 'text-green-800', 
        border: 'border-green-200',
        accent: 'bg-green-500',
        light: 'bg-green-100'
      };
      case 'Food Delivery': return { 
        bg: 'bg-orange-50', 
        text: 'text-orange-800', 
        border: 'border-orange-200',
        accent: 'bg-orange-500',
        light: 'bg-orange-100'
      };
      default: return { 
        bg: 'bg-gray-50', 
        text: 'text-gray-800', 
        border: 'border-gray-200',
        accent: 'bg-gray-500',
        light: 'bg-gray-100'
      };
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const isTimeSlotAvailable = (slot) => {
    const currentHour = currentTime.getHours();
    return currentHour >= slot.startHour && currentHour < slot.endHour;
  };

  const fetchOrders = async () => {
    setOrders(mockOrders);
    // Animate orders in
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 500,
      useNativeDriver: true,
    }).start();
  };

  useEffect(() => {
    let interval;
    if (isOnline && (shiftType === 'full' || (shiftType === 'part' && selectedTimeSlot))) {
      fetchOrders();
      interval = setInterval(fetchOrders, 60000);
    }
    return () => clearInterval(interval);
  }, [isOnline, shiftType, selectedTimeSlot]);

  const handleOnlineToggle = () => {
    const newValue = !isOnline;
    setIsOnline(newValue);
    
    Animated.parallel([
      Animated.timing(toggleAnim, {
        toValue: newValue ? 1 : 0,
        duration: 300,
        useNativeDriver: false,
      }),
      Animated.spring(slideAnim, {
        toValue: newValue ? 0 : 50,
        duration: 500,
        useNativeDriver: true,
      })
    ]).start();

    if (!newValue) {
      setShiftType(null);
      setSelectedTimeSlot(null);
      setOrders([]);
    }
  };

  const handleShiftSelect = (type) => {
    setShiftType(type);
    setSelectedTimeSlot(null);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      })
    ]).start();
  };

  const handleTimeSlotSelect = (slot) => {
    if (!isTimeSlotAvailable(slot)) {
      Alert.alert(
        'Time Slot Not Available',
        `This shift is only available between ${slot.from} and ${slot.to}. Please select this slot during the allowed time.`,
        [{ text: 'OK', style: 'default' }]
      );
      return;
    }
    setSelectedTimeSlot(slot);
  };

  const handleFilterToggle = (filterLabel) => {
    setSelectedFilters(prev => 
      prev.includes(filterLabel) 
        ? prev.filter(f => f !== filterLabel)
        : [...prev, filterLabel]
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
    outputRange: [2, 26],
  });

  const toggleBackgroundColor = toggleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#9CA3AF', '#10B981']
  });

  const canShowOrders = isOnline && (shiftType === 'full' || (shiftType === 'part' && selectedTimeSlot));

  return (
    <View className="flex-1 bg-slate-50">
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      
      {/* Enhanced Header */}
      <View className="bg-white px-6 pt-16 pb-6 border-b border-slate-200 shadow-sm">
        <View className="flex-row justify-between items-center mb-6">
          <View>
            <Text className="text-2xl font-bold text-slate-800">Partner Dashboard</Text>
            <Text className="text-slate-500 text-sm mt-1">
              {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
            </Text>
          </View>
          
          {/* Enhanced Status Toggle */}
          <View className="items-end">
            <Text className="text-slate-600 text-sm mb-1">Status</Text>
            <TouchableOpacity
              onPress={handleOnlineToggle}
              className="flex-row items-center"
            >
              <View className="w-14 h-8 rounded-full justify-center px-1"
                style={{ backgroundColor: toggleBackgroundColor }}
              >
                <Animated.View
                  className="w-6 h-6 rounded-full bg-white shadow-lg"
                  style={{ 
                    transform: [{ translateX: toggleTranslate }],
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 3,
                  }}
                />
              </View>
              <Text className="ml-2 font-semibold text-slate-700">
                {isOnline ? 'Online' : 'Offline'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Shift Selection Cards */}
        {isOnline && !shiftType && (
          <Animated.View 
            style={{ opacity: fadeAnim }}
            className="mt-4"
          >
            <Text className="text-lg font-bold text-slate-800 mb-4">Select Your Shift</Text>
            <View className="flex-row gap-4">
              <TouchableOpacity
                onPress={() => handleShiftSelect('full')}
                className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 p-5 rounded-2xl shadow-lg"
              >
                <Text className="text-white text-lg font-bold text-center">Full Time</Text>
                <Text className="text-blue-100 text-center text-sm mt-2">8 Hours • Flexible</Text>
                <View className="items-center mt-3">
                  <Text className="text-3xl">⏰</Text>
                </View>
              </TouchableOpacity>
              
              <TouchableOpacity
                onPress={() => handleShiftSelect('part')}
                className="flex-1 bg-gradient-to-r from-purple-500 to-purple-600 p-5 rounded-2xl shadow-lg"
              >
                <Text className="text-white text-lg font-bold text-center">Part Time</Text>
                <Text className="text-purple-100 text-center text-sm mt-2">Fixed Slots</Text>
                <View className="items-center mt-3">
                  <Text className="text-3xl">📅</Text>
                </View>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* Enhanced Part-Time Slot Selection */}
        {isOnline && shiftType === 'part' && !selectedTimeSlot && (
          <Animated.View 
            style={{ opacity: fadeAnim }} 
            className="mt-6"
          >
            <Text className="text-lg font-bold text-slate-800 mb-3">Available Time Slots</Text>
            <View className="bg-slate-100 p-3 rounded-xl mb-4">
              <Text className="text-slate-600 text-sm text-center">
                Current Time: {currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
            
            {partTimeSlots.map((slot) => {
              const isAvailable = isTimeSlotAvailable(slot);
              return (
                <TouchableOpacity
                  key={slot.id}
                  onPress={() => handleTimeSlotSelect(slot)}
                  className={`mb-4 p-5 rounded-2xl border-2 ${
                    isAvailable 
                      ? 'bg-white border-purple-300 shadow-sm' 
                      : 'bg-slate-100 border-slate-200'
                  }`}
                  disabled={!isAvailable}
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center flex-1">
                      <Text className="text-2xl mr-4">{slot.icon}</Text>
                      <View className="flex-1">
                        <Text className={`font-bold text-base mb-1 ${
                          isAvailable ? 'text-slate-800' : 'text-slate-400'
                        }`}>
                          {slot.label}
                        </Text>
                        <Text className={`text-sm ${
                          isAvailable ? 'text-slate-600' : 'text-slate-400'
                        }`}>
                          {slot.from} - {slot.to}
                        </Text>
                      </View>
                    </View>
                    <View className={`px-4 py-2 rounded-full ${
                      isAvailable 
                        ? 'bg-green-500 shadow-sm' 
                        : 'bg-slate-300'
                    }`}>
                      <Text className="text-white text-xs font-semibold">
                        {isAvailable ? 'Available' : 'Closed'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </Animated.View>
        )}

        {/* Selected Shift Display */}
        {(isOnline && shiftType === 'full') || (isOnline && shiftType === 'part' && selectedTimeSlot) && (
          <Animated.View 
            style={{ opacity: fadeAnim }} 
            className={`mt-4 p-5 rounded-2xl border-2 ${
              shiftType === 'full' 
                ? 'bg-blue-50 border-blue-300' 
                : 'bg-purple-50 border-purple-300'
            } shadow-sm`}
          >
            <View className="flex-row justify-between items-center">
              <View className="flex-1">
                <Text className="text-lg font-bold text-slate-800">
                  {shiftType === 'full' ? 'Full Time Shift' : selectedTimeSlot.label}
                </Text>
                <Text className={`text-sm mt-1 ${
                  shiftType === 'full' ? 'text-blue-600' : 'text-purple-600'
                }`}>
                  {shiftType === 'full' 
                    ? '8 Hours Active Duty • Flexible Timing' 
                    : `${selectedTimeSlot.from} - ${selectedTimeSlot.to}`
                  }
                </Text>
              </View>
              {shiftType === 'part' && (
                <TouchableOpacity 
                  onPress={() => setSelectedTimeSlot(null)}
                  className="bg-red-500 px-4 py-2 rounded-xl shadow-sm"
                >
                  <Text className="text-white text-sm font-semibold">Change</Text>
                </TouchableOpacity>
              )}
            </View>
          </Animated.View>
        )}
      </View>

      {/* Enhanced Orders Section */}
      <ScrollView
        className="flex-1"
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={handleRefresh}
            colors={['#3B82F6']}
            tintColor="#3B82F6"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {canShowOrders ? (
          <View className="p-6">
            {/* Enhanced Filters */}
            <View className="mb-6">
              <View className="flex-row items-center justify-between mb-4">
                <View>
                  <Text className="text-2xl font-bold text-slate-800">Available Orders</Text>
                  <Text className="text-slate-500 text-sm mt-1">
                    {filteredOrders.length} order{filteredOrders.length !== 1 ? 's' : ''} found
                  </Text>
                </View>
                <TouchableOpacity 
                  onPress={handleRefresh} 
                  className="bg-blue-500 px-5 py-3 rounded-xl shadow-sm"
                >
                  <Text className="text-white font-semibold text-sm">Refresh</Text>
                </TouchableOpacity>
              </View>
              
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                className="mb-2"
              >
                <View className="flex-row gap-3">
                  {filterOptions.map((filter) => {
                    const isSelected = selectedFilters.includes(filter.label);
                    return (
                      <TouchableOpacity
                        key={filter.label}
                        onPress={() => handleFilterToggle(filter.label)}
                        className={`flex-row items-center px-4 py-3 rounded-xl border-2 ${
                          isSelected
                            ? 'bg-blue-500 border-blue-500 shadow-sm'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <Text className="mr-2">{filter.icon}</Text>
                        <Text
                          className={`font-semibold text-sm ${
                            isSelected ? 'text-white' : 'text-slate-700'
                          }`}
                        >
                          {filter.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            {/* Enhanced Orders List */}
            <Animated.View style={{ transform: [{ translateY: slideAnim }] }}>
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order, index) => {
                  const colors = getOrderColor(order.type);
                  return (
                    <Animated.View
                      key={order.id}
                      style={{
                        transform: [{
                          translateY: slideAnim.interpolate({
                            inputRange: [0, 50],
                            outputRange: [0, index * 20]
                          })
                        }]
                      }}
                      className={`bg-white rounded-2xl p-5 mb-4 border-2 ${colors.border} shadow-sm`}
                    >
                      <View className="flex-row justify-between items-start mb-4">
                        <View className="flex-row items-center">
                          <View className={`${colors.light} p-2 rounded-lg mr-3`}>
                            <Text className={`${colors.text} font-bold`}>
                              {filterOptions.find(f => f.label === order.type)?.icon}
                            </Text>
                          </View>
                          <View>
                            <Text className={`${colors.text} font-bold text-sm`}>
                              {order.type}
                            </Text>
                            <Text className="text-slate-500 text-xs mt-1">
                              {order.distance} away
                            </Text>
                          </View>
                        </View>
                        <View className="bg-slate-100 px-3 py-1 rounded-full">
                          <Text className="text-slate-600 text-xs font-semibold">
                            {order.time}
                          </Text>
                        </View>
                      </View>
                      
                      <Text className="text-lg font-bold text-slate-800 mb-2">{order.customer}</Text>
                      <Text className="text-slate-600 text-sm mb-4">{order.address}</Text>
                      
                      <View className="flex-row justify-between items-center">
                        <Text className="text-2xl font-bold text-green-600">{order.amount}</Text>
                        <View className="flex-row gap-3">
                          <TouchableOpacity className="bg-slate-100 px-4 py-3 rounded-xl">
                            <Text className="text-slate-700 font-semibold text-sm">Decline</Text>
                          </TouchableOpacity>
                          <TouchableOpacity className={`${colors.accent} px-5 py-3 rounded-xl shadow-sm`}>
                            <Text className="text-white font-semibold text-sm">Accept</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </Animated.View>
                  );
                })
              ) : (
                <View className="bg-white rounded-2xl p-12 items-center shadow-sm">
                  <Text className="text-6xl mb-6">📭</Text>
                  <Text className="text-xl font-bold text-slate-700 mb-3 text-center">
                    No Orders Available
                  </Text>
                  <Text className="text-slate-500 text-center text-base">
                    There are no orders matching your current filters
                  </Text>
                </View>
              )}
            </Animated.View>
          </View>
        ) : (
          <View className="flex-1 items-center justify-center p-8 mt-12">
            <View className="bg-white rounded-3xl p-10 items-center shadow-sm w-full max-w-sm">
              <Text className="text-7xl mb-8">🚗</Text>
              <Text className="text-2xl font-bold text-slate-800 mb-4 text-center">
                {!isOnline 
                  ? 'You are Offline' 
                  : !shiftType 
                    ? 'Select Your Shift'
                    : 'Choose Time Slot'}
              </Text>
              <Text className="text-slate-500 text-center text-base leading-6">
                {!isOnline 
                  ? 'Go online and select your shift to start receiving delivery orders' 
                  : !shiftType
                    ? 'Choose between full-time or part-time shifts to begin'
                    : 'Select an available time slot to start receiving orders'}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

export default PartnerLanding1;