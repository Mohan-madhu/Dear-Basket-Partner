import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  RefreshControl,
  Alert
} from 'react-native';
import Animated, { 
  FadeIn, 
  FadeInDown, 
  SlideInDown 
} from 'react-native-reanimated';

const PartnerLanding3 = () => {
  // State management
  const [isOnline, setIsOnline] = useState(false);
  const [workType, setWorkType] = useState(null);
  const [selectedFilters, setSelectedFilters] = useState([]);
  const [orders, setOrders] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Part-time slots configuration
  const partTimeSlots = [
    {
      id: 'morning',
      name: 'Morning Shift',
      startTime: '07:00',
      endTime: '10:00',
      display: '7:00 AM - 10:00 AM'
    },
    {
      id: 'evening',
      name: 'Evening Shift',
      startTime: '16:00',
      endTime: '21:00',
      display: '4:00 PM - 9:00 PM'
    }
  ];

  // Update current time every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  // Check if current time is within a part-time slot
  const isWithinPartTimeSlot = (slot) => {
    const now = currentTime;
    const currentHours = now.getHours();
    const currentMinutes = now.getMinutes();
    const currentTotalMinutes = currentHours * 60 + currentMinutes;

    const [startHours, startMinutes] = slot.startTime.split(':').map(Number);
    const [endHours, endMinutes] = slot.endTime.split(':').map(Number);
    
    const startTotalMinutes = startHours * 60 + startMinutes;
    const endTotalMinutes = endHours * 60 + endMinutes;

    return currentTotalMinutes >= startTotalMinutes && currentTotalMinutes <= endTotalMinutes;
  };

  // Get available part-time slots based on current time
  const getAvailablePartTimeSlots = () => {
    return partTimeSlots.filter(slot => isWithinPartTimeSlot(slot));
  };

  // Check if any part-time slot is currently available
  const isPartTimeAvailable = () => {
    return getAvailablePartTimeSlots().length > 0;
  };

  // Mock data for orders
  const mockOrders = [
    {
      id: 1,
      type: 'Daily Milk',
      customerName: 'John Doe',
      address: '123 Main St',
      amount: '$25.50',
      status: 'pending',
      time: '30 min'
    },
    {
      id: 2,
      type: 'Fast Grocery Delivery',
      customerName: 'Jane Smith',
      address: '456 Oak Ave',
      amount: '$45.75',
      status: 'in_progress',
      time: '15 min'
    },
    {
      id: 3,
      type: 'Food Delivery',
      customerName: 'Mike Johnson',
      address: '789 Pine Rd',
      amount: '$32.99',
      status: 'completed',
      time: '5 min'
    },
    {
      id: 4,
      type: 'Daily Milk',
      customerName: 'Sarah Wilson',
      address: '321 Elm St',
      amount: '$18.25',
      status: 'pending',
      time: '45 min'
    }
  ];

  // Filter options
  const filterOptions = ['Daily Milk', 'Fast Grocery Delivery', 'Food Delivery'];

  // API call simulation
  const fetchOrders = useCallback(async () => {
    try {
      setRefreshing(true);
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Filter orders based on selected filters
      let filteredOrders = mockOrders;
      if (selectedFilters.length > 0) {
        filteredOrders = mockOrders.filter(order => 
          selectedFilters.includes(order.type)
        );
      }
      
      setOrders(filteredOrders);
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch orders');
    } finally {
      setRefreshing(false);
    }
  }, [selectedFilters]);

  // Auto-refresh every minute when online
  useEffect(() => {
    if (isOnline && workType) {
      fetchOrders();
      const interval = setInterval(fetchOrders, 60000); // 1 minute
      return () => clearInterval(interval);
    }
  }, [isOnline, workType, fetchOrders]);

  // Handle online status change
  const handleOnlineToggle = (value) => {
    setIsOnline(value);
    if (value) {
      // Add todo for API call when going online
      console.log('TODO: Call availability API');
    } else {
      setWorkType(null);
      setOrders([]);
    }
  };

  // Handle work type selection
  const handleWorkTypeSelect = (type) => {
    if (type === 'part_time') {
      const availableSlots = getAvailablePartTimeSlots();
      if (availableSlots.length === 0) {
        Alert.alert(
          'Part Time Not Available',
          `Part time shifts are only available during:\n\n• ${partTimeSlots[0].display}\n• ${partTimeSlots[1].display}\n\nCurrent time: ${currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          [{ text: 'OK' }]
        );
        return;
      }
    }
    setWorkType(type);
  };

  // Handle filter selection
  const toggleFilter = (filter) => {
    setSelectedFilters(prev => 
      prev.includes(filter) 
        ? prev.filter(f => f !== filter)
        : [...prev, filter]
    );
  };

  // Get pill color based on order type
  const getPillColor = (type) => {
    switch (type) {
      case 'Daily Milk':
        return 'bg-blue-500';
      case 'Fast Grocery Delivery':
        return 'bg-green-500';
      case 'Food Delivery':
        return 'bg-orange-500';
      default:
        return 'bg-gray-500';
    }
  };

  // Get status color
  const getStatusColor = (status) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-500';
      case 'in_progress':
        return 'bg-blue-500';
      case 'completed':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  // Format time for display
  const formatTime = (date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView 
        className="flex-1"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={fetchOrders}
            colors={['#3B82F6']}
            tintColor="#3B82F6"
          />
        }
      >
        {/* Header Section */}
        <Animated.View 
          entering={FadeIn.duration(500)}
          className="bg-white p-6 shadow-sm"
        >
          <View className="flex-row justify-between items-center">
            <View>
              <Text className="text-2xl font-bold text-gray-900">
                Partner Dashboard
              </Text>
              <Text className="text-gray-500 text-sm mt-1">
                {formatTime(currentTime)}
              </Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-gray-700 mr-2 font-medium">
                {isOnline ? 'Online' : 'Offline'}
              </Text>
              <Switch
                value={isOnline}
                onValueChange={handleOnlineToggle}
                trackColor={{ false: '#D1D5DB', true: '#93C5FD' }}
                thumbColor={isOnline ? '#3B82F6' : '#9CA3AF'}
              />
            </View>
          </View>
        </Animated.View>

        {/* Work Type Selection */}
        {isOnline && (
          <Animated.View 
            entering={FadeInDown.duration(500).delay(200)}
            className="bg-white mx-4 mt-4 p-6 rounded-xl shadow-sm"
          >
            <Text className="text-lg font-semibold text-gray-900 mb-4">
              Select Work Type
            </Text>
            <View className="space-y-4">
              {/* Full Time Option */}
              <TouchableOpacity
                onPress={() => handleWorkTypeSelect('full_time')}
                className={`p-4 rounded-lg border-2 ${
                  workType === 'full_time' 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-300 bg-white'
                }`}
              >
                <View className="flex-row justify-between items-center">
                  <View>
                    <Text 
                      className={`text-lg font-medium ${
                        workType === 'full_time' ? 'text-blue-700' : 'text-gray-700'
                      }`}
                    >
                      Full Time
                    </Text>
                    <Text className="text-gray-500 text-sm mt-1">
                      8 hours - Available anytime
                    </Text>
                  </View>
                  <View className={`w-4 h-4 rounded-full border-2 ${
                    workType === 'full_time' ? 'bg-blue-500 border-blue-500' : 'border-gray-400'
                  }`} />
                </View>
              </TouchableOpacity>

              {/* Part Time Option */}
              <TouchableOpacity
                onPress={() => handleWorkTypeSelect('part_time')}
                disabled={!isPartTimeAvailable()}
                className={`p-4 rounded-lg border-2 ${
                  workType === 'part_time' 
                    ? 'border-green-500 bg-green-50' 
                    : !isPartTimeAvailable()
                    ? 'border-gray-200 bg-gray-100'
                    : 'border-gray-300 bg-white'
                }`}
              >
                <View className="flex-row justify-between items-center">
                  <View className="flex-1">
                    <Text 
                      className={`text-lg font-medium ${
                        workType === 'part_time' 
                          ? 'text-green-700' 
                          : !isPartTimeAvailable()
                          ? 'text-gray-400'
                          : 'text-gray-700'
                      }`}
                    >
                      Part Time
                    </Text>
                    <Text className={`text-sm mt-1 ${
                      !isPartTimeAvailable() ? 'text-gray-400' : 'text-gray-500'
                    }`}>
                      Fixed shifts only
                    </Text>
                    
                    {/* Part Time Slots Display */}
                    <View className="mt-2 space-y-2">
                      {partTimeSlots.map((slot, index) => {
                        const isAvailable = isWithinPartTimeSlot(slot);
                        const isCurrentSlot = workType === 'part_time' && isAvailable;
                        
                        return (
                          <View 
                            key={slot.id}
                            className={`flex-row items-center p-2 rounded-lg ${
                              isCurrentSlot 
                                ? 'bg-green-100 border border-green-300' 
                                : isAvailable
                                ? 'bg-gray-50 border border-gray-200'
                                : 'bg-gray-100 border border-gray-200 opacity-60'
                            }`}
                          >
                            <View className={`w-2 h-2 rounded-full mr-2 ${
                              isAvailable ? 'bg-green-500' : 'bg-gray-400'
                            }`} />
                            <Text className={`text-sm ${
                              isCurrentSlot ? 'text-green-800 font-medium' : 'text-gray-600'
                            }`}>
                              {slot.display}
                            </Text>
                            {isAvailable && (
                              <Text className="text-green-600 text-xs font-medium ml-2">
                                • Available
                              </Text>
                            )}
                          </View>
                        );
                      })}
                    </View>

                    {!isPartTimeAvailable() && (
                      <Text className="text-red-500 text-xs mt-2 font-medium">
                        Part time not available at current time
                      </Text>
                    )}
                  </View>
                  
                  <View className={`w-4 h-4 rounded-full border-2 ml-2 ${
                    workType === 'part_time' 
                      ? 'bg-green-500 border-green-500' 
                      : !isPartTimeAvailable()
                      ? 'border-gray-300'
                      : 'border-gray-400'
                  }`} />
                </View>
              </TouchableOpacity>
            </View>

            {/* Current Active Shift Display */}
            {workType === 'part_time' && (
              <Animated.View 
                entering={FadeInDown.duration(300)}
                className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg"
              >
                <Text className="text-green-800 font-medium text-center">
                  🕒 Active in {getAvailablePartTimeSlots()[0]?.name}
                </Text>
                <Text className="text-green-600 text-sm text-center mt-1">
                  {getAvailablePartTimeSlots()[0]?.display}
                </Text>
              </Animated.View>
            )}
          </Animated.View>
        )}

        {/* Main Content Area */}
        <View className="flex-1 p-4">
          {isOnline && workType ? (
            <Animated.View 
              entering={SlideInDown.duration(500)}
              className="flex-1"
            >
              {/* Filter Section */}
              <View className="bg-white p-4 rounded-xl shadow-sm mb-4">
                <Text className="text-lg font-semibold text-gray-900 mb-3">
                  Filter Orders
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {filterOptions.map((filter) => (
                    <TouchableOpacity
                      key={filter}
                      onPress={() => toggleFilter(filter)}
                      className={`px-4 py-2 rounded-full border ${
                        selectedFilters.includes(filter)
                          ? 'bg-blue-500 border-blue-500'
                          : 'bg-white border-gray-300'
                      }`}
                    >
                      <Text 
                        className={`font-medium ${
                          selectedFilters.includes(filter)
                            ? 'text-white'
                            : 'text-gray-700'
                        }`}
                      >
                        {filter}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Orders Section */}
              <View className="flex-1">
                <View className="flex-row justify-between items-center mb-4">
                  <Text className="text-xl font-bold text-gray-900">
                    All Orders ({orders.length})
                  </Text>
                  <TouchableOpacity 
                    onPress={fetchOrders}
                    className="bg-blue-500 px-4 py-2 rounded-lg"
                  >
                    <Text className="text-white font-medium">Refresh</Text>
                  </TouchableOpacity>
                </View>

                {orders.length > 0 ? (
                  <View className="space-y-3">
                    {orders.map((order, index) => (
                      <Animated.View
                        key={order.id}
                        entering={FadeInDown.duration(400).delay(index * 100)}
                        className="bg-white p-4 rounded-xl shadow-sm border border-gray-200"
                      >
                        {/* Order Header */}
                        <View className="flex-row justify-between items-start mb-3">
                          <View className="flex-1">
                            <View className="flex-row items-center mb-2">
                              <View className={`px-3 py-1 rounded-full ${getPillColor(order.type)}`}>
                                <Text className="text-white text-xs font-medium">
                                  {order.type}
                                </Text>
                              </View>
                              <View className={`ml-2 px-2 py-1 rounded-full ${getStatusColor(order.status)}`}>
                                <Text className="text-white text-xs">
                                  {order.status.replace('_', ' ')}
                                </Text>
                              </View>
                            </View>
                            <Text className="text-lg font-semibold text-gray-900">
                              {order.customerName}
                            </Text>
                            <Text className="text-gray-600 text-sm mt-1">
                              {order.address}
                            </Text>
                          </View>
                          <Text className="text-lg font-bold text-gray-900">
                            {order.amount}
                          </Text>
                        </View>

                        {/* Order Footer */}
                        <View className="flex-row justify-between items-center pt-3 border-t border-gray-100">
                          <Text className="text-gray-500 text-sm">
                            Delivery in: {order.time}
                          </Text>
                          <TouchableOpacity className="bg-green-500 px-4 py-2 rounded-lg">
                            <Text className="text-white font-medium text-sm">
                              Accept
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </Animated.View>
                    ))}
                  </View>
                ) : (
                  <View className="bg-white p-8 rounded-xl shadow-sm items-center">
                    <Text className="text-gray-500 text-lg font-medium">
                      No orders available
                    </Text>
                    <Text className="text-gray-400 text-center mt-2">
                      {selectedFilters.length > 0 
                        ? 'Try changing your filters' 
                        : 'New orders will appear here soon'
                      }
                    </Text>
                  </View>
                )}
              </View>
            </Animated.View>
          ) : (
            /* Offline/Inactive State */
            <Animated.View 
              entering={FadeIn.duration(500)}
              className="bg-white p-8 rounded-xl shadow-sm items-center justify-center flex-1"
            >
              <Text className="text-gray-400 text-6xl mb-4">🚴‍♂️</Text>
              <Text className="text-gray-500 text-xl font-medium text-center mb-2">
                {isOnline ? 'Select your work type to start' : 'Go Online to Receive Orders'}
              </Text>
              <Text className="text-gray-400 text-center">
                {isOnline 
                  ? `Choose between full-time or part-time to see available orders\n\nPart time available: ${partTimeSlots[0].display} & ${partTimeSlots[1].display}` 
                  : 'Toggle the online switch to start receiving delivery requests'
                }
              </Text>
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

export default PartnerLanding3;