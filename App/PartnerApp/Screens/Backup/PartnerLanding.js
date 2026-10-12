import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  RefreshControl,
  Alert,
  Dimensions
} from 'react-native';
import Animated, { 
  FadeIn, 
  FadeInDown, 
  SlideInDown,
  SlideInRight,
  ZoomIn,
  LightSpeedInLeft
} from 'react-native-reanimated';

const { width } = Dimensions.get('window');

const PartnerLanding = () => {
  // State management
  const [isOnline, setIsOnline] = useState(false);
  const [workType, setWorkType] = useState(null);
  const [selectedFilters, setSelectedFilters] = useState([]);
  const [orders, setOrders] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [stats, setStats] = useState({
    todayEarnings: '₹0',
    completedOrders: 0,
    rating: '4.8'
  });

  // Part-time slots configuration
  const partTimeSlots = [
    {
      id: 'morning',
      name: 'Morning Shift',
      startTime: '07:00',
      endTime: '10:00',
      display: '7:00 AM - 10:00 AM',
      icon: '🌅',
      earnings: '+₹350 avg.'
    },
    {
      id: 'evening',
      name: 'Evening Shift',
      startTime: '16:00',
      endTime: '21:00',
      display: '4:00 PM - 9:00 PM',
      icon: '🌇',
      earnings: '+₹550 avg.'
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
      address: '123 Main St, Sector 15',
      amount: '₹150',
      status: 'pending',
      time: '25 min',
      distance: '1.2 km',
      items: 8,
      priority: 'high'
    },
    {
      id: 2,
      type: 'Fast Grocery Delivery',
      customerName: 'Jane Smith',
      address: '456 Oak Avenue, Near Metro',
      amount: '₹450',
      status: 'pending',
      time: '35 min',
      distance: '2.8 km',
      items: 15,
      priority: 'medium'
    },
    {
      id: 3,
      type: 'Food Delivery',
      customerName: 'Mike Johnson',
      address: '789 Pine Road, City Center',
      amount: '₹320',
      status: 'pending',
      time: '18 min',
      distance: '0.8 km',
      items: 3,
      priority: 'high'
    },
    {
      id: 4,
      type: 'Daily Milk',
      customerName: 'Sarah Wilson',
      address: '321 Elm Street, West End',
      amount: '₹180',
      status: 'pending',
      time: '42 min',
      distance: '3.2 km',
      items: 12,
      priority: 'low'
    }
  ];

  // Filter options with icons
  const filterOptions = [
    { label: 'Daily Milk', icon: '🥛', color: 'blue' },
    { label: 'Fast Grocery Delivery', icon: '🛒', color: 'green' },
    { label: 'Food Delivery', icon: '🍕', color: 'orange' }
  ];

  // API call simulation
  const fetchOrders = useCallback(async () => {
    try {
      setRefreshing(true);
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Filter orders based on selected filters
      let filteredOrders = mockOrders;
      if (selectedFilters.length > 0) {
        filteredOrders = mockOrders.filter(order => 
          selectedFilters.includes(order.type)
        );
      }
      
      setOrders(filteredOrders);
      
      // Update stats
      setStats({
        todayEarnings: '₹1,150',
        completedOrders: 8,
        rating: '4.8'
      });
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
      const interval = setInterval(fetchOrders, 60000);
      return () => clearInterval(interval);
    }
  }, [isOnline, workType, fetchOrders]);

  // Handle online status change
  const handleOnlineToggle = (value) => {
    setIsOnline(value);
    if (value) {
      console.log('TODO: Call availability API');
    } else {
      setWorkType(null);
      setOrders([]);
      setStats({
        todayEarnings: '₹0',
        completedOrders: 0,
        rating: '4.8'
      });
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
          [{ text: 'OK', style: 'default' }]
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

  // Get color scheme based on order type
  const getOrderColorScheme = (type) => {
    switch (type) {
      case 'Daily Milk':
        return {
          primary: 'bg-blue-500',
          light: 'bg-blue-50',
          text: 'text-blue-700',
          border: 'border-blue-200',
          accent: 'bg-blue-100'
        };
      case 'Fast Grocery Delivery':
        return {
          primary: 'bg-green-500',
          light: 'bg-green-50',
          text: 'text-green-700',
          border: 'border-green-200',
          accent: 'bg-green-100'
        };
      case 'Food Delivery':
        return {
          primary: 'bg-orange-500',
          light: 'bg-orange-50',
          text: 'text-orange-700',
          border: 'border-orange-200',
          accent: 'bg-orange-100'
        };
      default:
        return {
          primary: 'bg-gray-500',
          light: 'bg-gray-50',
          text: 'text-gray-700',
          border: 'border-gray-200',
          accent: 'bg-gray-100'
        };
    }
  };

  // Get priority color
  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-700 border-red-300';
      case 'medium':
        return 'bg-yellow-100 text-yellow-700 border-yellow-300';
      case 'low':
        return 'bg-green-100 text-green-700 border-green-300';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-300';
    }
  };

  // Format time for display
  const formatTime = (date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Handle order acceptance
  const handleAcceptOrder = (orderId) => {
    Alert.alert(
      'Accept Order',
      'Are you sure you want to accept this delivery?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Accept', 
          style: 'default',
          onPress: () => {
            // TODO: API call to accept order
            console.log('Order accepted:', orderId);
          }
        }
      ]
    );
  };

  return (
    <View className="flex-1 bg-slate-50">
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
        showsVerticalScrollIndicator={false}
      >
        {/* Enhanced Header Section */}
        <Animated.View 
          entering={FadeIn.duration(600)}
          className="bg-gradient-to-r from-blue-600 to-purple-700 px-6 pt-16 pb-6 shadow-xl"
        >
          <View className="flex-row justify-between items-center mb-6">
            <View>
              <Text className="text-2xl font-bold text-white">
                Partner Dashboard
              </Text>
              <Text className="text-blue-100 text-sm mt-1">
                {currentTime.toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </Text>
            </View>
            <View className="flex-row items-center bg-white/10 px-4 py-2 rounded-full">
              <Text className="text-white font-medium mr-3">
                {isOnline ? '🟢 Online' : '⚫ Offline'}
              </Text>
              <Switch
                value={isOnline}
                onValueChange={handleOnlineToggle}
                trackColor={{ false: '#6B7280', true: '#34D399' }}
                thumbColor={isOnline ? '#FFFFFF' : '#F3F4F6'}
                ios_backgroundColor="#6B7280"
              />
            </View>
          </View>

          {/* Stats Overview */}
          {isOnline && workType && (
            <Animated.View 
              entering={SlideInRight.duration(500)}
              className="bg-white/10 rounded-2xl p-4 mt-2"
            >
              <View className="flex-row justify-between">
                <View className="items-center flex-1">
                  <Text className="text-white text-lg font-bold">{stats.todayEarnings}</Text>
                  <Text className="text-blue-100 text-xs">Today's Earnings</Text>
                </View>
                <View className="h-8 w-px bg-white/20" />
                <View className="items-center flex-1">
                  <Text className="text-white text-lg font-bold">{stats.completedOrders}</Text>
                  <Text className="text-blue-100 text-xs">Completed</Text>
                </View>
                <View className="h-8 w-px bg-white/20" />
                <View className="items-center flex-1">
                  <Text className="text-white text-lg font-bold">{stats.rating}</Text>
                  <Text className="text-blue-100 text-xs">Rating</Text>
                </View>
              </View>
            </Animated.View>
          )}
        </Animated.View>

        {/* Work Type Selection */}
        {isOnline && (
          <Animated.View 
            entering={FadeInDown.duration(500).delay(200)}
            className="mx-4 mt-4"
          >
            <View className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
              <Text className="text-xl font-bold text-slate-800 mb-1">
                Select Work Type
              </Text>
              <Text className="text-slate-500 text-sm mb-6">
                Choose your preferred working hours
              </Text>
              
              <View className="space-y-4">
                {/* Full Time Option */}
                <TouchableOpacity
                  onPress={() => handleWorkTypeSelect('full_time')}
                  className={`p-5 rounded-xl border-2 ${
                    workType === 'full_time' 
                      ? 'border-blue-500 bg-blue-50 shadow-sm' 
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  <View className="flex-row justify-between items-center">
                    <View className="flex-1">
                      <View className="flex-row items-center mb-2">
                        <Text className="text-2xl mr-3">⏰</Text>
                        <View>
                          <Text 
                            className={`text-lg font-bold ${
                              workType === 'full_time' ? 'text-blue-700' : 'text-slate-800'
                            }`}
                          >
                            Full Time
                          </Text>
                          <Text className="text-slate-500 text-sm">
                            8 hours • Flexible timing
                          </Text>
                        </View>
                      </View>
                      <View className="bg-blue-100 px-3 py-1 rounded-full self-start">
                        <Text className="text-blue-700 text-xs font-medium">
                          +₹1200 avg. daily
                        </Text>
                      </View>
                    </View>
                    <View className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                      workType === 'full_time' 
                        ? 'bg-blue-500 border-blue-500' 
                        : 'border-slate-300'
                    }`}>
                      {workType === 'full_time' && (
                        <Text className="text-white text-xs">✓</Text>
                      )}
                    </View>
                  </View>
                </TouchableOpacity>

                {/* Part Time Option */}
                <TouchableOpacity
                  onPress={() => handleWorkTypeSelect('part_time')}
                  disabled={!isPartTimeAvailable()}
                  className={`p-5 rounded-xl border-2 ${
                    workType === 'part_time' 
                      ? 'border-green-500 bg-green-50 shadow-sm' 
                      : !isPartTimeAvailable()
                      ? 'border-gray-100 bg-gray-50'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  <View className="flex-row justify-between items-center">
                    <View className="flex-1">
                      <View className="flex-row items-center mb-2">
                        <Text className="text-2xl mr-3">📅</Text>
                        <View>
                          <Text 
                            className={`text-lg font-bold ${
                              workType === 'part_time' 
                                ? 'text-green-700' 
                                : !isPartTimeAvailable()
                                ? 'text-slate-400'
                                : 'text-slate-800'
                            }`}
                          >
                            Part Time
                          </Text>
                          <Text className={`text-sm ${
                            !isPartTimeAvailable() ? 'text-slate-400' : 'text-slate-500'
                          }`}>
                            Fixed time slots
                          </Text>
                        </View>
                      </View>

                      {/* Part Time Slots Display */}
                      <View className="space-y-2 mt-3">
                        {partTimeSlots.map((slot) => {
                          const isAvailable = isWithinPartTimeSlot(slot);
                          const isCurrentSlot = workType === 'part_time' && isAvailable;
                          
                          return (
                            <View 
                              key={slot.id}
                              className={`flex-row items-center p-3 rounded-lg border ${
                                isCurrentSlot 
                                  ? 'bg-green-100 border-green-300' 
                                  : isAvailable
                                  ? 'bg-slate-50 border-slate-200'
                                  : 'bg-slate-100 border-slate-200'
                              }`}
                            >
                              <Text className="text-lg mr-3">{slot.icon}</Text>
                              <View className="flex-1">
                                <Text className={`font-medium ${
                                  isCurrentSlot ? 'text-green-800' : 'text-slate-700'
                                }`}>
                                  {slot.name}
                                </Text>
                                <Text className={`text-sm ${
                                  isCurrentSlot ? 'text-green-600' : 'text-slate-500'
                                }`}>
                                  {slot.display}
                                </Text>
                              </View>
                              <View className="items-end">
                                <Text className="text-slate-600 text-xs font-medium">
                                  {slot.earnings}
                                </Text>
                                <View className={`flex-row items-center mt-1 ${
                                  isAvailable ? 'text-green-600' : 'text-slate-400'
                                }`}>
                                  <View className={`w-2 h-2 rounded-full mr-1 ${
                                    isAvailable ? 'bg-green-500' : 'bg-slate-400'
                                  }`} />
                                  <Text className="text-xs">
                                    {isAvailable ? 'Available' : 'Closed'}
                                  </Text>
                                </View>
                              </View>
                            </View>
                          );
                        })}
                      </View>

                      {!isPartTimeAvailable() && (
                        <View className="bg-red-50 border border-red-200 rounded-lg p-3 mt-3">
                          <Text className="text-red-700 text-sm font-medium text-center">
                            ⚠️ Part time not available at current time
                          </Text>
                        </View>
                      )}
                    </View>
                    
                    <View className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ml-2 ${
                      workType === 'part_time' 
                        ? 'bg-green-500 border-green-500' 
                        : !isPartTimeAvailable()
                        ? 'border-slate-300'
                        : 'border-slate-300'
                    }`}>
                      {workType === 'part_time' && (
                        <Text className="text-white text-xs">✓</Text>
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              </View>

              {/* Current Active Shift Display */}
              {workType === 'part_time' && (
                <Animated.View 
                  entering={ZoomIn.duration(400)}
                  className="mt-4 p-4 bg-gradient-to-r from-green-500 to-emerald-600 rounded-xl shadow-lg"
                >
                  <View className="flex-row items-center justify-between">
                    <View>
                      <Text className="text-white font-bold text-lg">
                        🕒 Active Shift
                      </Text>
                      <Text className="text-green-100 text-sm mt-1">
                        {getAvailablePartTimeSlots()[0]?.display}
                      </Text>
                    </View>
                    <View className="bg-white/20 px-3 py-1 rounded-full">
                      <Text className="text-white text-sm font-medium">
                        Earning: {getAvailablePartTimeSlots()[0]?.earnings}
                      </Text>
                    </View>
                  </View>
                </Animated.View>
              )}
            </View>
          </Animated.View>
        )}

        {/* Main Content Area */}
        <View className="flex-1 p-4 pb-8">
          {isOnline && workType ? (
            <Animated.View 
              entering={SlideInDown.duration(500)}
              className="flex-1"
            >
              {/* Enhanced Filter Section */}
              <View className="bg-white rounded-2xl p-5 shadow-lg border border-gray-100 mb-6">
                <View className="flex-row justify-between items-center mb-4">
                  <View>
                    <Text className="text-lg font-bold text-slate-800">
                      Filter Orders
                    </Text>
                    <Text className="text-slate-500 text-sm mt-1">
                      {selectedFilters.length > 0 
                        ? `${selectedFilters.length} filter${selectedFilters.length !== 1 ? 's' : ''} active`
                        : 'Show all order types'
                      }
                    </Text>
                  </View>
                  {selectedFilters.length > 0 && (
                    <TouchableOpacity 
                      onPress={() => setSelectedFilters([])}
                      className="bg-slate-100 px-3 py-2 rounded-lg"
                    >
                      <Text className="text-slate-700 text-sm font-medium">
                        Clear All
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
                
                <ScrollView 
                  horizontal 
                  showsHorizontalScrollIndicator={false}
                  className="flex-row"
                >
                  <View className="flex-row gap-3">
                    {filterOptions.map((filter) => {
                      const isSelected = selectedFilters.includes(filter.label);
                      const colorScheme = getOrderColorScheme(filter.label);
                      
                      return (
                        <TouchableOpacity
                          key={filter.label}
                          onPress={() => toggleFilter(filter.label)}
                          className={`flex-row items-center px-4 py-3 rounded-xl border-2 ${
                            isSelected
                              ? `${colorScheme.primary} border-transparent shadow-sm`
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <Text className="text-lg mr-2">{filter.icon}</Text>
                          <Text 
                            className={`font-semibold ${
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

              {/* Enhanced Orders Section */}
              <View className="flex-1">
                <View className="flex-row justify-between items-center mb-6">
                  <View>
                    <Text className="text-2xl font-bold text-slate-800">
                      Available Orders
                    </Text>
                    <Text className="text-slate-500 text-sm mt-1">
                      {orders.length} order{orders.length !== 1 ? 's' : ''} • Sorted by priority
                    </Text>
                  </View>
                  <TouchableOpacity 
                    onPress={fetchOrders}
                    className="bg-blue-500 px-5 py-3 rounded-xl shadow-sm flex-row items-center"
                  >
                    <Text className="text-white font-semibold mr-2">🔄</Text>
                    <Text className="text-white font-semibold">Refresh</Text>
                  </TouchableOpacity>
                </View>

                {orders.length > 0 ? (
                  <View className="space-y-4">
                    {orders.map((order, index) => {
                      const colors = getOrderColorScheme(order.type);
                      
                      return (
                        <Animated.View
                          key={order.id}
                          entering={LightSpeedInLeft.duration(500).delay(index * 150)}
                          className="bg-white rounded-2xl p-5 shadow-lg border border-gray-100"
                        >
                          {/* Order Header */}
                          <View className="flex-row justify-between items-start mb-4">
                            <View className="flex-1">
                              <View className="flex-row items-center mb-3">
                                <View className={`px-3 py-2 rounded-xl ${colors.primary} shadow-sm`}>
                                  <Text className="text-white text-xs font-bold">
                                    {order.type.toUpperCase()}
                                  </Text>
                                </View>
                                <View className={`ml-2 px-3 py-1 rounded-full border ${getPriorityColor(order.priority)}`}>
                                  <Text className="text-xs font-medium">
                                    {order.priority} priority
                                  </Text>
                                </View>
                              </View>
                              
                              <Text className="text-xl font-bold text-slate-800 mb-1">
                                {order.customerName}
                              </Text>
                              <Text className="text-slate-600 text-sm mb-2">
                                📍 {order.address}
                              </Text>
                              
                              <View className="flex-row items-center space-x-4 mt-3">
                                <View className="flex-row items-center">
                                  <Text className="text-slate-500 text-sm">📦</Text>
                                  <Text className="text-slate-600 text-sm ml-1">
                                    {order.items} items
                                  </Text>
                                </View>
                                <View className="flex-row items-center">
                                  <Text className="text-slate-500 text-sm">📍</Text>
                                  <Text className="text-slate-600 text-sm ml-1">
                                    {order.distance}
                                  </Text>
                                </View>
                                <View className="flex-row items-center">
                                  <Text className="text-slate-500 text-sm">⏱️</Text>
                                  <Text className="text-slate-600 text-sm ml-1">
                                    {order.time}
                                  </Text>
                                </View>
                              </View>
                            </View>
                          </View>

                          {/* Order Footer */}
                          <View className="flex-row justify-between items-center pt-4 border-t border-slate-100">
                            <Text className="text-2xl font-bold text-green-600">
                              {order.amount}
                            </Text>
                            <View className="flex-row gap-3">
                              <TouchableOpacity className="bg-slate-100 px-5 py-3 rounded-xl">
                                <Text className="text-slate-700 font-semibold">
                                  Decline
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity 
                                onPress={() => handleAcceptOrder(order.id)}
                                className={`${colors.primary} px-6 py-3 rounded-xl shadow-sm`}
                              >
                                <Text className="text-white font-semibold">
                                  Accept
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </Animated.View>
                      );
                    })}
                  </View>
                ) : (
                  <Animated.View 
                    entering={FadeIn.duration(500)}
                    className="bg-white rounded-2xl p-12 items-center shadow-lg border border-gray-100"
                  >
                    <Text className="text-6xl mb-6">📭</Text>
                    <Text className="text-xl font-bold text-slate-700 mb-3 text-center">
                      No Orders Available
                    </Text>
                    <Text className="text-slate-500 text-center text-base leading-6">
                      {selectedFilters.length > 0 
                        ? 'No orders match your current filters. Try adjusting your filters to see more orders.' 
                        : 'Great job! All current orders have been accepted. New orders will appear here soon.'
                      }
                    </Text>
                  </Animated.View>
                )}
              </View>
            </Animated.View>
          ) : (
            /* Enhanced Offline/Inactive State */
            <Animated.View 
              entering={FadeIn.duration(600)}
              className="bg-white rounded-2xl p-12 items-center justify-center shadow-lg border border-gray-100"
            >
              <Text className="text-7xl mb-8">🚀</Text>
              <Text className="text-2xl font-bold text-slate-800 text-center mb-4">
                {isOnline ? 'Ready to Start?' : 'Welcome Back!'}
              </Text>
              <Text className="text-slate-500 text-center text-base leading-7 mb-8">
                {isOnline 
                  ? `Choose your work type to begin accepting delivery orders and start earning.\n\nPart time slots available at specific hours for your convenience.` 
                  : 'Go online to start receiving delivery requests and maximize your earnings potential.'
                }
              </Text>
              
              {!isOnline && (
                <TouchableOpacity 
                  onPress={() => handleOnlineToggle(true)}
                  className="bg-gradient-to-r from-blue-500 to-purple-600 px-8 py-4 rounded-xl shadow-lg"
                >
                  <Text className="text-white font-bold text-lg">
                    Go Online Now
                  </Text>
                </TouchableOpacity>
              )}
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

export default PartnerLanding;