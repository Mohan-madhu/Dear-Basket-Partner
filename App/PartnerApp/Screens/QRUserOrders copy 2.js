// PartnerLanding.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    View,
    Text,
    Switch,
    Pressable,
    FlatList,
    RefreshControl,
    ScrollView,
    Dimensions,
    TouchableOpacity,
    Image,
    Linking,
    Alert,
    Modal,
    TextInput,
} from 'react-native';
import Animated, { BounceIn, FadeIn, FadeOut, Layout } from 'react-native-reanimated';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import Storage from '../../../App_Utils/Services/StorageService';
import { API } from '../../../App_Utils/Services/APIService';
import { createLogger } from '../../../App_Utils/Utils/logger';
import { useLoading } from '../../../App_Utils/Contexts/LoadingContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import { QrCode } from 'lucide-react-native';


const BirthdayOverlay = ({ userName, onClose }) => {
    return (
        <Modal
            visible={true}
            transparent={true}
            animationType="fade"
            onRequestClose={onClose}
        >
            <View className="flex-1 bg-black/50 justify-center items-center p-6">
                <Animated.View
                    entering={BounceIn.duration(600)}
                    className="bg-white rounded-3xl p-8 mx-4 items-center shadow-2xl"
                >
                    {/* Confetti/Party Animation */}
                    <View className="absolute -top-10">
                        <Text className="text-4xl">🎉</Text>
                    </View>

                    {/* Birthday Icon */}
                    <View className="bg-yellow-100 rounded-full p-6 mb-4">
                        <Text className="text-4xl">🎂</Text>
                    </View>

                    {/* Birthday Message */}
                    <Text className="text-2xl font-bold text-gray-900 text-center mb-2">
                        Happy Birthday!
                    </Text>

                    <Text className="text-lg text-gray-700 text-center mb-1">
                        {userName || 'Valued Customer'}
                    </Text>

                    <Text className="text-gray-500 text-center mb-6">
                        Wishing you a wonderful day filled with joy! 🎈
                    </Text>

                    {/* Close Button */}
                    <TouchableOpacity
                        onPress={onClose}
                        className="bg-blue-500 px-8 py-3 rounded-full"
                    >
                        <Text className="text-white font-semibold text-base">
                            Continue
                        </Text>
                    </TouchableOpacity>
                </Animated.View>
            </View>
        </Modal>
    );
};

// Enhanced version with celebration effects
const EnhancedBirthdayOverlay = ({ userName, onClose }) => {
    const [confetti, setConfetti] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => {
            setConfetti(false);
        }, 3000);

        return () => clearTimeout(timer);
    }, []);

    return (
        <Modal
            visible={true}
            transparent={true}
            animationType="fade"
            onRequestClose={onClose}
        >
            <View className="flex-1 bg-black/60 justify-center items-center p-6">
                {/* Confetti Effect */}
                {confetti && (
                    <View className="absolute top-0 left-0 right-0 bottom-0 pointer-events-none">
                        {[...Array(20)].map((_, i) => (
                            <Animated.Text
                                key={i}
                                entering={FadeIn.delay(i * 100)}
                                exiting={FadeOut.delay(2000)}
                                style={{
                                    position: 'absolute',
                                    top: Math.random() * 100,
                                    left: Math.random() * 100,
                                    fontSize: 20 + Math.random() * 15,
                                }}
                            >
                                {['🎉', '🎊', '🎈', '⭐', '✨'][Math.floor(Math.random() * 5)]}
                            </Animated.Text>
                        ))}
                    </View>
                )}

                <Animated.View
                    entering={BounceIn.duration(800)}
                    className="bg-gradient-to-br from-yellow-400 to-orange-500 rounded-3xl p-8 mx-4 items-center shadow-2xl border-4 border-white"
                >
                    {/* Main Content */}
                    <View className="items-center">
                        <View className="bg-white/20 rounded-full p-4 mb-4">
                            <Text className="text-5xl">🎂</Text>
                        </View>

                        <Text className="text-3xl font-bold text-white text-center mb-3">
                            Happy Birthday!
                        </Text>

                        <View className="bg-white/20 rounded-xl px-4 py-2 mb-4">
                            <Text className="text-xl text-white font-semibold text-center">
                                {userName || 'Dear Customer'}
                            </Text>
                        </View>

                        <Text className="text-white/90 text-center text-lg mb-6">
                            May your special day be filled with{'\n'}happiness and wonderful surprises! 🎁
                        </Text>

                        <TouchableOpacity
                            onPress={onClose}
                            className="bg-white px-10 py-4 rounded-full shadow-lg"
                        >
                            <Text className="text-orange-500 font-bold text-lg">
                                Let's Celebrate! 🎊
                            </Text>
                        </TouchableOpacity>
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );
};



const { width: SCREEN_WIDTH } = Dimensions.get('window');
const log = createLogger("PartnerLanding");

// Enhanced type styles with better visual hierarchy
const TYPE_STYLES = {
    'Demo Daily Milk': {
        bg: 'bg-amber-50',
        text: 'text-amber-700',
        border: 'border-amber-200',
        bgColor: '#fffbeb',
        textColor: '#b45309',
        borderColor: '#fde68a',
        icon: 'cow'
    },
    'Daily Milk': {
        bg: 'bg-blue-50',
        text: 'text-blue-700',
        border: 'border-blue-200',
        bgColor: '#eff6ff',
        textColor: '#1d4ed8',
        borderColor: '#bfdbfe',
        icon: 'cup'
    },
    'Fast Grocery Delivery': {
        bg: 'bg-green-50',
        text: 'text-green-700',
        border: 'border-green-200',
        bgColor: '#f0fdf4',
        textColor: '#15803d',
        borderColor: '#bbf7d0',
        icon: 'cart'
    },
    'Food Delivery': {
        bg: 'bg-orange-50',
        text: 'text-orange-700',
        border: 'border-orange-200',
        bgColor: '#fff7ed',
        textColor: '#c2410c',
        borderColor: '#fed7aa',
        icon: 'food'
    }
};


const ORDER_STATUS_FLOW = [
    'Order Placed',
    'Confirmed',
    'Packed',
    'Out for Delivery',
    'Delivered'
];

// Helper functions
const getISTMinutes = () => {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const ist = new Date(utcMs + 5.5 * 3600000);
    return ist.getHours() * 60 + ist.getMinutes();
};

const inRange = (m, start, end) => m >= start && m < end;

// Status Badge Component
const StatusBadge = ({ online, timingChosen }) => {
    if (!online) {
        return (
            <View className="flex-row items-center">
                <View className="w-2 h-2 bg-gray-400 rounded-full mr-2" />
                <Text className="text-sm text-gray-600">Offline</Text>
            </View>
        );
    }

    if (!timingChosen) {
        return (
            <View className="flex-row items-center">
                <View className="w-2 h-2 bg-amber-400 rounded-full mr-2" />
                <Text className="text-sm text-amber-700">Choose Timing</Text>
            </View>
        );
    }

    return (
        <View className="flex-row items-center">
            <View className="w-2 h-2 bg-green-400 rounded-full mr-2" />
            <Text className="text-sm text-green-700">Active & Receiving Orders</Text>
        </View>
    );
};

export default function QRUserOrders() {
    // State declarations
    const [online, setOnline] = useState(false);
    const [mode, setMode] = useState(null);
    const [partSlot, setPartSlot] = useState(null);
    const [nowTick, setNowTick] = useState(0);
    const [selectedFilters, setSelectedFilters] = useState(new Set());
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [ROLE, setROLE] = useState('');
    const [USER, setUSER] = useState('');
    const { setLoading: setGlobalLoading } = useLoading();

    const route = useRoute();

    const scanneduser = route.params?.scanneduser || '';


    useEffect(() => {
        if (scanneduser) {
            setOnline(true);
            setMode('full');
        }
    }, [scanneduser]);

    const navigation = useNavigation();

    const handleScanPress = () => {
        navigation.navigate('QRScanner');
    };


    const allFilterOptions = useMemo(
        () => ['Daily Milk', 'Fast Grocery Delivery', 'Food Delivery', 'Demo Daily Milk'],
        []
    );

    const getOrderColor = (type) => {
        return TYPE_STYLES[type] || TYPE_STYLES['Demo Daily Milk'];
    };

    const intervalRef = useRef(null);
    const pollRef = useRef(null);


    const [isBirthday, setIsBirthday] = useState(false);
    const [birthdayName, setBirthdayName] = useState('');

    // Get user role
    useEffect(() => {
        const getUserRole = async () => {
            try {
                const role = await Storage.getData("ROLE");
                const user = await Storage.getData("USER");
                setROLE("ADMIN");
                console.log("User role:", role);
                setUSER(user);
            } catch (error) {
                log("Error getting user role:", error);
            }
        };
        getUserRole();
    }, []);

    // Time-based logic
    useEffect(() => {
        intervalRef.current = setInterval(() => setNowTick((x) => x + 1), 30_000);
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, []);

    const istMin = getISTMinutes();
    const morningActive = inRange(istMin, 7 * 60, 10 * 60);
    const eveningActive = inRange(istMin, 16 * 60, 21 * 60);
    const canUsePartNow = morningActive || eveningActive;

    const onChoosePartMode = useCallback(() => {
        if (!canUsePartNow) return;
        setMode('part');
        setPartSlot(morningActive ? 'morning' : 'evening');
    }, [canUsePartNow, morningActive]);

    const onToggleOnline = useCallback((value) => {
        setOnline(value);
        if (!value) {
            setMode(null);
            setPartSlot(null);
        }
    }, []);

    const isTodayBirthday = (dobString) => {
        if (!dobString) return false;

        try {
            const dob = new Date(dobString);
            const today = new Date();

            // Compare month and day only
            return dob.getMonth() === today.getMonth() &&
                dob.getDate() === today.getDate();
        } catch (error) {
            console.log("Error parsing DOB:", error);
            return false;
        }
    };

    // const fetchOrders = useCallback(async () => {
    //     try {
    //         setLoading(true);
    //         const USERDATA = await Storage.getData("DATA");
    //         const USER = USERDATA?.transid;

    //         log("Fetching orders from endpoint: ProductOrder");
    //         const res = await API.GET(`ProductOrder/user/${scanneduser}`);

    //         const apiresponse = res.Response;
    //         const updatedData = apiresponse.map(order => {
    //             let type = '';

    //             switch (order.isdailymilkuser) {
    //                 case 1:
    //                     type = 'Daily Milk';
    //                     break;
    //                 case 0:
    //                     type = 'Fast Grocery Delivery';
    //                     break;
    //                 case 2:
    //                     type = 'Demo Daily Milk';
    //                     break;
    //                 default:
    //                     type = 'Unknown';
    //             }

    //             return { ...order, type };
    //         });

    //         log("Fetched orders:", updatedData);
    //         setOrders(updatedData || []);
    //     } catch (error) {
    //         log("Error fetching orders:", error);
    //         Alert.alert("Error", "Failed to load orders");
    //     } finally {
    //         setLoading(false);
    //         setRefreshing(false);
    //     }
    // }, []);

    const fetchOrders = useCallback(async () => {
        try {
            setLoading(true);
            const USERDATA = await Storage.getData("DATA");
            const USER = USERDATA?.transid;

            log("Fetching orders from endpoint: ProductOrder");
            const res = await API.GET(`ProductOrder/user/${scanneduser}`);

            const apiresponse = res.Response;
            const updatedData = apiresponse.map(order => {
                let type = '';

                switch (order.isdailymilkuser) {
                    case 1:
                        type = 'Daily Milk';
                        break;
                    case 0:
                        type = 'Fast Grocery Delivery';
                        break;
                    case 2:
                        type = 'Demo Daily Milk';
                        break;
                    default:
                        type = 'Unknown';
                }

                return { ...order, type };
            });

            // ✅ BIRTHDAY CHECK (take first record)
            if (updatedData && updatedData.length > 0 && updatedData[0].DOB) {
                const dob = new Date(updatedData[0].DOB);
                const today = new Date();

                const isSameDay =
                    dob.getDate() === today.getDate() &&
                    dob.getMonth() === today.getMonth(); // month is 0-based

                if (isSameDay) {
                    setIsBirthday(true);
                    setBirthdayName(updatedData[0].name || '');
                } else {
                    setIsBirthday(false);
                    setBirthdayName('');
                }
            } else {
                setIsBirthday(false);
                setBirthdayName('');
            }


            // setIsBirthday(true);
            // setBirthdayName(updatedData[0].name || '');

            log("Fetched orders:", updatedData);
            setOrders(updatedData || []);
        } catch (error) {
            log("Error fetching orders:", error);
            Alert.alert("Error", "Failed to load orders");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [scanneduser]);


    const onManualRefresh = useCallback(async () => {
        setRefreshing(true);
        await fetchOrders();
    }, [fetchOrders]);

    const partSlotIsValidNow =
        (partSlot === 'morning' && morningActive) || (partSlot === 'evening' && eveningActive);

    const timingChosen =
        mode === 'full' || (mode === 'part' && partSlot && partSlotIsValidNow);

    useEffect(() => {
        const shouldPoll = online && timingChosen;
        if (shouldPoll) {
            fetchOrders();
            pollRef.current = setInterval(fetchOrders, 60_000);
        }
        return () => {
            if (pollRef.current) {
                clearInterval(pollRef.current);
                pollRef.current = null;
            }
        };
    }, [online, timingChosen, fetchOrders, nowTick]);

    const filteredOrders = useMemo(() => {
        if (selectedFilters.size === 0) return orders;
        return orders.filter((o) => selectedFilters.has(o.type));
    }, [orders, selectedFilters]);

    const toggleFilter = (f) => {
        setSelectedFilters((prev) => {
            const next = new Set(prev);
            if (next.has(f)) next.delete(f);
            else next.add(f);
            return next;
        });
    };

    const showOrders = online && timingChosen;

    useEffect(() => {
        fetchOrders();
    }, []);



    const [showBirthdayOverlay, setShowBirthdayOverlay] = useState(false);
    const [birthdayUser, setBirthdayUser] = useState('');

    // Add this useEffect to check for birthday when orders are loaded
    useEffect(() => {
        if (orders && orders.length > 0) {
            checkForBirthday(orders[0]); // Check the first order for birthday
        }
    }, [orders]);

    // Function to check if today is birthday for the user
    const checkForBirthday = (order) => {
        if (!order) return;

        const isBirthday = isTodayBirthday(order.DOB);
        if (isBirthday) {
            setBirthdayUser(order.name || 'Customer');
            setShowBirthdayOverlay(true);

            // Optional: Log birthday event
            log("Birthday detected for user:", order.name);
        }

          setBirthdayUser(order.name || 'Customer');
            setShowBirthdayOverlay(true);

    };

    // Add this function to handle overlay close
    const handleCloseBirthdayOverlay = () => {
        setShowBirthdayOverlay(false);
        setBirthdayUser('');
    };


    // Enhanced TimingSelector with better visual design
    const TimingSelector = () => (
        <Animated.View
            entering={FadeIn.duration(300)}
            exiting={FadeOut.duration(200)}
            layout={Layout.springify()}
        >
            <View className="mt-4">
                <Text className="text-sm font-medium text-gray-700 mb-3">Select Availability</Text>

                <View className="flex-row items-center rounded-2xl border border-gray-200 bg-white p-1">
                    <Pressable
                        onPress={() => { setMode('full'); setPartSlot(null); }}
                        className={`flex-1 rounded-xl px-4 py-3 ${mode === 'full' ? 'bg-gray-900' : ''}`}
                    >
                        <Text className={`text-center font-medium ${mode === 'full' ? 'text-white' : 'text-gray-700'}`}>
                            Full Time
                        </Text>
                        <Text className={`text-center text-xs mt-1 ${mode === 'full' ? 'text-gray-300' : 'text-gray-500'}`}>
                            8 hours
                        </Text>
                    </Pressable>

                    <Pressable
                        onPress={onChoosePartMode}
                        disabled={!canUsePartNow}
                        className={`flex-1 rounded-xl px-4 py-3 ${mode === 'part' ? 'bg-gray-900' : ''} ${!canUsePartNow ? 'opacity-50' : ''}`}
                    >
                        <Text className={`text-center font-medium ${mode === 'part' ? 'text-white' : 'text-gray-700'}`}>
                            Part Time
                        </Text>
                        <Text className={`text-center text-xs mt-1 ${mode === 'part' ? 'text-gray-300' : 'text-gray-500'}`}>
                            Flexible slots
                        </Text>
                    </Pressable>
                </View>

                {mode === 'full' && (
                    <Animated.View
                        entering={FadeIn.duration(250)}
                        exiting={FadeOut.duration(150)}
                        layout={Layout.springify()}
                        className="mt-3 rounded-2xl border border-gray-200 bg-white p-4"
                    >
                        <View className="flex-row items-start">
                            <View className="bg-blue-50 rounded-lg p-2 mr-3">
                                <Icon name="information" size={16} color="#2563eb" />
                            </View>
                            <View className="flex-1">
                                <Text className="text-gray-800 font-medium">
                                    Full Time Commitment
                                </Text>
                                <Text className="mt-1 text-sm text-gray-600">
                                    You're committing to 8 hours of availability today. The system will assign you optimal time slots.
                                </Text>
                            </View>
                        </View>
                    </Animated.View>
                )}

                {mode === 'part' && (
                    <Animated.View
                        entering={FadeIn.duration(250)}
                        exiting={FadeOut.duration(150)}
                        layout={Layout.springify()}
                        className="mt-3 rounded-2xl border border-gray-200 bg-white p-4"
                    >
                        <Text className="text-sm font-medium text-gray-800 mb-3">Available Time Slots (IST)</Text>

                        <View className="gap-3">
                            <Pressable
                                disabled={!morningActive}
                                onPress={() => setPartSlot('morning')}
                                style={{
                                    borderRadius: 12,
                                    borderWidth: 2,
                                    padding: 16,
                                    backgroundColor: partSlot === 'morning' ? '#111827' : '#ffffff',
                                    borderColor: partSlot === 'morning' ? '#111827' : '#e5e7eb',
                                    opacity: !morningActive ? 0.6 : 1,
                                }}
                            >
                                <View className="flex-row items-center justify-between">
                                    <View className="flex-1">
                                        <Text style={{ fontWeight: '500', color: partSlot === 'morning' ? '#ffffff' : '#1f2937' }}>
                                            Morning Slot
                                        </Text>
                                        <Text style={{ fontSize: 14, marginTop: 4, color: partSlot === 'morning' ? '#d1d5db' : '#6b7280' }}>
                                            7:00 AM - 10:00 AM
                                        </Text>
                                    </View>
                                    <View style={{
                                        paddingHorizontal: 12,
                                        paddingVertical: 4,
                                        borderRadius: 999,
                                        backgroundColor: partSlot === 'morning' ? '#374151' : morningActive ? '#d1fae5' : '#f3f4f6'
                                    }}>
                                        <Text style={{
                                            fontSize: 12,
                                            fontWeight: '500',
                                            color: partSlot === 'morning' ? '#ffffff' : morningActive ? '#065f46' : '#6b7280'
                                        }}>
                                            {morningActive ? 'Available Now' : 'Closed'}
                                        </Text>
                                    </View>
                                </View>
                            </Pressable>

                            <Pressable
                                disabled={!eveningActive}
                                onPress={() => setPartSlot('evening')}
                                style={{
                                    borderRadius: 12,
                                    borderWidth: 2,
                                    padding: 16,
                                    backgroundColor: partSlot === 'evening' ? '#111827' : '#ffffff',
                                    borderColor: partSlot === 'evening' ? '#111827' : '#e5e7eb',
                                    opacity: !eveningActive ? 0.6 : 1,
                                }}
                            >
                                <View className="flex-row items-center justify-between">
                                    <View className="flex-1">
                                        <Text style={{ fontWeight: '500', color: partSlot === 'evening' ? '#ffffff' : '#1f2937' }}>
                                            Evening Slot
                                        </Text>
                                        <Text style={{ fontSize: 14, marginTop: 4, color: partSlot === 'evening' ? '#d1d5db' : '#6b7280' }}>
                                            4:00 PM - 9:00 PM
                                        </Text>
                                    </View>
                                    <View style={{
                                        paddingHorizontal: 12,
                                        paddingVertical: 4,
                                        borderRadius: 999,
                                        backgroundColor: partSlot === 'evening' ? '#374151' : eveningActive ? '#d1fae5' : '#f3f4f6'
                                    }}>
                                        <Text style={{
                                            fontSize: 12,
                                            fontWeight: '500',
                                            color: partSlot === 'evening' ? '#ffffff' : eveningActive ? '#065f46' : '#6b7280'
                                        }}>
                                            {eveningActive ? 'Available Now' : 'Closed'}
                                        </Text>
                                    </View>
                                </View>
                            </Pressable>
                        </View>

                        {!canUsePartNow && (
                            <View className="mt-3 bg-amber-50 rounded-lg p-3 border border-amber-200">
                                <Text className="text-amber-700 text-sm">
                                    Part-time is only available from 7–10 AM or 4–9 PM (IST).
                                </Text>
                            </View>
                        )}
                    </Animated.View>
                )}
            </View>
        </Animated.View>
    );

    // Enhanced Filters with better visual design
    const Filters = () => (
        <Animated.View
            entering={FadeIn.duration(250)}
            exiting={FadeOut.duration(150)}
            layout={Layout.springify()}
            className="mt-4"
        >
            <Text className="text-sm font-medium text-gray-700 mb-3">Filter Orders</Text>
            <View className="flex-row flex-wrap">
                {allFilterOptions.map((f) => {
                    const active = selectedFilters.has(f);
                    const style = getOrderColor(f);
                    return (
                        <Pressable
                            key={f}
                            onPress={() => toggleFilter(f)}
                            style={{
                                borderRadius: 999,
                                borderWidth: 1,
                                paddingHorizontal: 16,
                                paddingVertical: 8,
                                marginRight: 8,
                                marginBottom: 8,
                                flexDirection: 'row',
                                alignItems: 'center',
                                backgroundColor: active ? style.bgColor : '#ffffff',
                                borderColor: active ? style.borderColor : '#d1d5db',
                            }}
                        >
                            <View
                                style={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: 999,
                                    marginRight: 8,
                                    backgroundColor: active ? '#ffffff' : style.textColor,
                                }}
                            />
                            <Text style={{
                                fontSize: 14,
                                fontWeight: '500',
                                color: active ? style.textColor : '#374151'
                            }}>
                                {f}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
        </Animated.View>
    );

    // Enhanced OrderCard Component
    const OrderCard = ({ order, onOrderUpdate }) => {
        const [expanded, setExpanded] = useState(false);
        const [showCancelModal, setShowCancelModal] = useState(false);
        const [cancelReason, setCancelReason] = useState('');

        const style = getOrderColor(order?.type);

        const formatDate = (dateString) => {
            if (!dateString) return 'N/A';
            const date = new Date(dateString);
            return date.toLocaleString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        };

        const getTimeDifference = (startDate, endDate) => {
            if (!startDate || !endDate) return null;

            const start = new Date(startDate);
            const end = new Date(endDate);
            const diffMs = end - start;

            const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

            let result = [];
            if (days > 0) result.push(`${days}d`);
            if (hours > 0) result.push(`${hours}h`);
            if (minutes > 0) result.push(`${minutes}m`);

            return result.join(' ') || '0m';
        };

        const getCurrentStatus = () => {
            if (order?.ordercancelled === 1) return 'Cancelled';
            if (order?.orderdelivered === 1) return 'Delivered';
            if (order?.orderoutofdelivery === 1) return 'Out for Delivery';
            if (order?.orderpacked === 1) return 'Packed';
            if (order?.orderconfirmed === 1) return 'Confirmed';
            if (order?.orderplaced === 1) return 'Order Placed';
            return 'Pending';
        };

        const isStatusCompleted = (status) => {
            switch (status) {
                case 'Order Placed':
                    return order?.orderplaced === 1;
                case 'Confirmed':
                    return order?.orderconfirmed === 1;
                case 'Packed':
                    return order?.orderpacked === 1;
                case 'Out for Delivery':
                    return order?.orderoutofdelivery === 1;
                case 'Delivered':
                    return order?.orderdelivered === 1;
                case 'Cancelled':
                    return order?.ordercancelled === 1;
                default:
                    return false;
            }
        };

        const getNextStatus = () => {
            const currentStatus = getCurrentStatus();

            if (currentStatus === 'Cancelled' || currentStatus === 'Delivered') {
                return null;
            }

            const currentIndex = ORDER_STATUS_FLOW.indexOf(currentStatus);

            if (currentIndex === -1 || currentIndex >= ORDER_STATUS_FLOW.length - 1) {
                return null;
            }

            return ORDER_STATUS_FLOW[currentIndex + 1];
        };

        const getStatusButtonConfig = (status) => {
            switch (status) {
                case 'Confirmed':
                    return { icon: 'check-circle-outline', color: '#3b82f6', text: 'Confirm Order' };
                case 'Packed':
                    return { icon: 'package-variant', color: '#f59e0b', text: 'Mark as Packed' };
                case 'Out for Delivery':
                    return { icon: 'truck-delivery', color: '#a855f7', text: 'Out for Delivery' };
                case 'Delivered':
                    return { icon: 'check-circle', color: '#10b981', text: 'Mark as Delivered' };
                default:
                    return { icon: 'update', color: '#6b7280', text: 'Update Status' };
            }
        };

        const updateOrderStatus = async (newStatus) => {
            if (!newStatus) return;

            try {
                setGlobalLoading(true, `Updating order to ${newStatus}...`);

                let endpoint = '';
                let payload = {
                    productorderid: order.productorderid,
                    luu: USER
                };

                switch (newStatus) {
                    case 'Confirmed':
                        endpoint = 'confirm';
                        payload.orderconfirmedby = USER;
                        break;
                    case 'Packed':
                        endpoint = 'pack';
                        payload.orderpackedby = USER;
                        break;
                    case 'Out for Delivery':
                        endpoint = 'outfordelivery';
                        payload.orderoutofdeliveryby = USER;
                        break;
                    case 'Delivered':
                        endpoint = 'deliver';
                        payload.orderdeliveredby = USER;
                        break;
                    default:
                        endpoint = 'status';
                        payload.orderstatus = newStatus;
                }

                const response = await API.PUT(`ProductOrder/${endpoint}`, payload);

                Alert.alert("Success", response.message || `Order status updated to ${newStatus}`);

                if (onOrderUpdate) {
                    onOrderUpdate();
                }
            } catch (error) {
                log("Error updating order status:", error);
                Alert.alert("Error", "Failed to update order status");
            } finally {
                setGlobalLoading(false);
            }
        };

        const cancelOrder = async () => {
            if (!cancelReason.trim()) {
                Alert.alert("Error", "Please provide a cancellation reason");
                return;
            }

            try {
                setGlobalLoading(true, "Cancelling order...");

                const payload = {
                    productorderid: order.productorderid,
                    ordercalcelledby: USER,
                    ordercancelledreason: cancelReason,
                    luu: USER
                };

                const response = await API.PUT('ProductOrder/cancel', payload);

                Alert.alert("Success", response.message || "Order cancelled successfully");
                setShowCancelModal(false);
                setCancelReason('');

                if (onOrderUpdate) {
                    onOrderUpdate();
                }
            } catch (error) {
                log("Error cancelling order:", error);
                Alert.alert("Error", "Failed to cancel order");
            } finally {
                setGlobalLoading(false);
            }
        };

        const getImageUri = (imagePath) => {
            if (!imagePath) return null;
            if (imagePath.startsWith("file://")) return imagePath;
            if (imagePath.startsWith("http")) return imagePath;
            return "https://git-pipeline.metatronhost.in/node/" + imagePath.replace(/^\/+/, "").replace("~/", "");
        };


        const parseOrderData = () => {
            try {
                if (typeof order?.orderdata === 'string') {
                    return JSON.parse(order.orderdata);
                }
                return order?.orderdata || [];
            } catch (error) {
                return [];
            }
        };

        const parseDailyMilkData = () => {
            try {
                if (typeof order?.dailymilk_json === 'string') {
                    return JSON.parse(order.dailymilk_json);
                }
                return order?.dailymilk_json || [];
            } catch (error) {
                return [];
            }
        };

        const calculateItemTotal = (item) => {
            if (item.price !== undefined && item.orderquantity !== undefined) {
                return item.price * item.orderquantity;
            }
            if (item.amount !== undefined && item.quantity !== undefined) {
                return item.amount * item.quantity;
            }
            return 0;
        };


        const orderItems = parseOrderData();
        const dailyMilkItems = parseDailyMilkData();
        const totalItems = orderItems.length + dailyMilkItems.length;



        const totalAmount = (order?.itemtotal || 0) + (order?.deliverycharge || 0) + (order?.tax || 0);

        const openMaps = (lat, lng) => {
            if (!lat || !lng) {
                Alert.alert("Location not available");
                return;
            }
            const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
            Linking.openURL(url).catch((err) => {
                log("Error opening maps:", err);
                Alert.alert("Error", "Could not open maps app");
            });
        };

        const AdminActions = () => {
            if (ROLE !== 'ADMIN') {
                return null;
            }

            const currentStatus = getCurrentStatus();
            const nextStatus = getNextStatus();

            if (currentStatus === 'Cancelled' || currentStatus === 'Delivered') {
                return null;
            }

            const buttonConfig = nextStatus ? getStatusButtonConfig(nextStatus) : null;

            return (
                <View className="flex-row mt-3" style={{ gap: 8 }}>
                    {buttonConfig && (
                        <TouchableOpacity
                            onPress={() => updateOrderStatus(nextStatus)}
                            style={{
                                flex: 1,
                                backgroundColor: buttonConfig.color,
                                paddingVertical: 8,
                                paddingHorizontal: 12,
                                borderRadius: 12,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Icon name={buttonConfig.icon} size={16} color="white" />
                            <Text className="text-white text-sm font-medium ml-1">{buttonConfig.text}</Text>
                        </TouchableOpacity>
                    )}

                    <TouchableOpacity
                        onPress={() => setShowCancelModal(true)}
                        style={{
                            flex: buttonConfig ? 1 : 1,
                            backgroundColor: '#ef4444',
                            paddingVertical: 8,
                            paddingHorizontal: 12,
                            borderRadius: 12,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Icon name="cancel" size={16} color="white" />
                        <Text className="text-white text-sm font-medium ml-1">Cancel Order</Text>
                    </TouchableOpacity>
                </View>
            );
        };

        const renderOrderTimeline = () => (
            <View className="mt-4">
                <Text className="text-sm font-semibold text-gray-800 mb-3">Order Timeline</Text>
                <View style={{ gap: 16 }}>
                    {/* Order Placed */}
                    {isStatusCompleted('Order Placed') && (
                        <View className="flex-row">
                            <Icon name="check-circle" size={16} color="#10B981" style={{ marginTop: 2 }} />
                            <View className="ml-2 flex-1">
                                <Text className="text-sm text-gray-700">Order Placed</Text>
                                <Text className="text-xs text-gray-500">{formatDate(order?.orderpalcedtime)}</Text>
                                <Text className="text-xs text-green-600">✓ Completed</Text>
                            </View>
                        </View>
                    )}

                    {/* Order Confirmed */}
                    {isStatusCompleted('Confirmed') && (
                        <View className="flex-row">
                            <Icon name="check-circle" size={16} color="#10B981" style={{ marginTop: 2 }} />
                            <View className="ml-2 flex-1">
                                <Text className="text-sm text-gray-700">Order Confirmed</Text>
                                <Text className="text-xs text-gray-500">{formatDate(order?.orderconfirmedtime)}</Text>
                                {isStatusCompleted('Order Placed') && (
                                    <Text className="text-xs text-blue-600">
                                        Time taken: {getTimeDifference(order?.orderpalcedtime, order?.orderconfirmedtime)}
                                    </Text>
                                )}
                            </View>
                        </View>
                    )}

                    {/* Order Packed */}
                    {isStatusCompleted('Packed') && (
                        <View className="flex-row">
                            <Icon name="check-circle" size={16} color="#10B981" style={{ marginTop: 2 }} />
                            <View className="ml-2 flex-1">
                                <Text className="text-sm text-gray-700">Packed</Text>
                                <Text className="text-xs text-gray-500">{formatDate(order?.orderpackedtime)}</Text>
                                {isStatusCompleted('Confirmed') && (
                                    <Text className="text-xs text-blue-600">
                                        Time taken: {getTimeDifference(order?.orderconfirmedtime, order?.orderpackedtime)}
                                    </Text>
                                )}
                            </View>
                        </View>
                    )}

                    {/* Out for Delivery */}
                    {isStatusCompleted('Out for Delivery') && (
                        <View className="flex-row">
                            <Icon name="truck" size={16} color="#3B82F6" style={{ marginTop: 2 }} />
                            <View className="ml-2 flex-1">
                                <Text className="text-sm text-gray-700">Out for Delivery</Text>
                                <Text className="text-xs text-gray-500">{formatDate(order?.orderoutofdeliverytime)}</Text>
                                {isStatusCompleted('Packed') && (
                                    <Text className="text-xs text-blue-600">
                                        Time taken: {getTimeDifference(order?.orderpackedtime, order?.orderoutofdeliverytime)}
                                    </Text>
                                )}
                            </View>
                        </View>
                    )}

                    {/* Delivered */}
                    {isStatusCompleted('Delivered') && (
                        <View className="flex-row">
                            <Icon name="check-circle" size={16} color="#10B981" style={{ marginTop: 2 }} />
                            <View className="ml-2 flex-1">
                                <Text className="text-sm text-gray-700">Delivered</Text>
                                <Text className="text-xs text-gray-500">{formatDate(order?.orderdeliveredtime)}</Text>
                                {isStatusCompleted('Out for Delivery') && (
                                    <Text className="text-xs text-green-600">
                                        Delivered in: {getTimeDifference(order?.orderoutofdeliverytime, order?.orderdeliveredtime)}
                                    </Text>
                                )}
                            </View>
                        </View>
                    )}

                    {/* Cancelled */}
                    {isStatusCompleted('Cancelled') && (
                        <View className="flex-row">
                            <Icon name="close-circle" size={16} color="#EF4444" style={{ marginTop: 2 }} />
                            <View className="ml-2 flex-1">
                                <Text className="text-sm text-gray-700">Cancelled</Text>
                                <Text className="text-xs text-gray-500">{formatDate(order?.ordercancelledtime)}</Text>
                                {order?.ordercancelledreason && (
                                    <Text className="text-xs text-red-500">
                                        Reason: {order?.ordercancelledreason}
                                    </Text>
                                )}
                            </View>
                        </View>
                    )}
                </View>
            </View>
        );

        return (
            <Animated.View
                entering={FadeIn.duration(300)}
                layout={Layout.springify()}
                style={{
                    backgroundColor: '#ffffff',
                    borderRadius: 16,
                    marginBottom: 12,
                    borderWidth: 2,
                    borderColor: style.borderColor,
                    overflow: 'hidden',
                }}
            >
                {/* Order Header */}
                <TouchableOpacity
                    onPress={() => setExpanded(!expanded)}
                    className="p-4 border-b border-gray-100"
                >
                    <View className="flex-row justify-between items-start mb-2">
                        <View className="flex-1">
                            <Text className="text-sm text-gray-500">Order ID</Text>
                            <Text className="text-base font-semibold text-gray-900">
                                #{order?.productorderid?.slice(-5).toUpperCase()}
                            </Text>
                        </View>

                        <View className="flex-row items-center">
                            <View style={{
                                paddingHorizontal: 12,
                                paddingVertical: 4,
                                borderRadius: 999,
                                borderWidth: 1,
                                backgroundColor: style.bgColor,
                                borderColor: style.borderColor,
                                marginRight: 8,
                            }}>
                                <Text style={{ fontSize: 12, fontWeight: '500', color: style.textColor, textTransform: 'capitalize' }}>
                                    {getCurrentStatus()}
                                </Text>
                            </View>

                            {order?.isdailymilkuser === 1 && (
                                <Icon name="cow" size={20} color="#8B4513" />
                            )}
                        </View>
                    </View>

                    {/* Customer Info with Call Button */}
                    <View className="flex-row justify-between items-center mb-3">
                        <View className="flex-1">
                            <View className="flex-row items-center mb-1">
                                <Icon name="account" size={16} color="#6B7280" />
                                <Text className="text-sm font-medium text-gray-900 ml-2">
                                    {order?.name}
                                </Text>
                            </View>
                            {order?.user_mobile && (
                                <View className="flex-row items-center">
                                    <Icon name="phone" size={14} color="#6B7280" />
                                    <Text className="text-sm text-gray-600 ml-2">
                                        {order.user_mobile}
                                    </Text>
                                </View>
                            )}
                        </View>

                        {order?.user_mobile && (
                            <TouchableOpacity
                                onPress={() => Linking.openURL(`tel:${order.user_mobile}`)}
                                className="flex-row items-center bg-green-500 px-3 py-2 rounded-lg ml-2"
                            >
                                <Icon name="phone" size={16} color="#ffffff" />
                                <Text className="text-white font-medium ml-1">Call</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    <View className="flex-row justify-between items-center mb-2">
                        <Text className="text-sm text-gray-600">
                            {formatDate(order?.ordertime)}
                        </Text>

                        {order?.isdailymilkuser === 2 ? (
                            <View className="flex-row items-center bg-blue-100 px-2 py-1 rounded-full">
                                <Text className="text-sm text-gray-900">
                                    Daily Milk Demo
                                </Text>
                            </View>
                        ) : (
                            <Text className="text-lg font-bold text-gray-900">
                                ₹{order?.itemtotal || 0}
                            </Text>
                        )}
                    </View>

                    {/* Order Preview */}
                    <View className="mt-1">
                        <View className="flex-row items-center justify-between mb-2">
                            <View className="flex-row items-center">
                                <Icon name="package-variant" size={16} color="#6B7280" />
                                {order?.isdailymilkuser === 2 ? (
                                    <Text className="text-sm text-gray-600 ml-2">
                                        0.5L Milk ({order?.orderdata})
                                    </Text>
                                ) : (
                                    <Text className="text-sm text-gray-600 ml-2">
                                        {totalItems} item{totalItems !== 1 ? 's' : ''}
                                    </Text>
                                )}
                            </View>

                            {/* Maps Button */}
                            {order?.latitude && order?.longitude && order?.orderdelivered !== 1 && ROLE === "ADMIN" && (
                                <TouchableOpacity
                                    onPress={() => openMaps(order.latitude, order.longitude)}
                                    className="flex-row items-center bg-blue-100 px-3 py-1.5 rounded-full"
                                >
                                    <Icon name="map-marker" size={14} color="#3B82F6" />
                                    <Text className="text-xs text-blue-600 ml-1">View on Map</Text>
                                </TouchableOpacity>
                            )}
                        </View>

                        {/* Product Images Preview */}
                        {/* {orderItems.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mt-2"
              >
                {orderItems.slice(0, 5).map((item, index) => (
                  <View key={index} className="relative mr-2">
                    <Image
                      source={{
                        uri: getImageUri(item.imageurl) || getImageUri(item.product?.imageurl) || 'https://placehold.co/100x100/png?text=No+Image'
                      }}
                      style={{ width: 64, height: 64, borderRadius: 12 }}
                      resizeMode="cover"
                    />
                    {index === 4 && totalItems > 5 && (
                      <View style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        borderRadius: 12,
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}>
                        <Text className="text-white text-xs font-bold">+{totalItems - 5}</Text>
                      </View>
                    )}
                  </View>
                ))}
              </ScrollView>
            )} */}
                    </View>

                    {/* Admin Actions */}
                    <AdminActions />
                </TouchableOpacity>

                {/* Expanded Details */}
                {expanded && (
                    <View className="p-4 bg-gray-50">
                        {/* Delivery Address */}
                        <View className="mb-4">
                            <Text className="text-sm font-semibold text-gray-800 mb-2">Delivery Address</Text>
                            <View className="bg-white p-3 rounded-lg border border-gray-200">
                                <Text className="text-sm text-gray-700">{order?.deliveryaddress}</Text>
                                <Text className="text-sm text-gray-700">
                                    {order?.deliverycity}, {order?.deliverystate} - {order?.deliverypincode}
                                </Text>
                                {order?.latitude && order?.longitude && (
                                    <TouchableOpacity
                                        onPress={() => openMaps(order.latitude, order.longitude)}
                                        className="flex-row items-center mt-2"
                                    >
                                        <Icon name="map-marker" size={14} color="#3B82F6" />
                                        <Text className="text-xs text-blue-600 ml-1">Open in Google Maps</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>

                        {/* Customer Contact in Expanded View */}
                        <View className="mb-4">
                            <Text className="text-sm font-semibold text-gray-800 mb-2">Customer Contact</Text>
                            <View className="bg-white p-3 rounded-lg border border-gray-200">
                                <View className="flex-row items-center justify-between">
                                    <View>
                                        <View className="flex-row items-center mb-2">
                                            <Icon name="account" size={16} color="#6B7280" />
                                            <Text className="text-sm font-medium text-gray-900 ml-2">
                                                {order?.name}
                                            </Text>
                                        </View>
                                        {order?.user_mobile && (
                                            <View className="flex-row items-center">
                                                <Icon name="phone" size={16} color="#6B7280" />
                                                <Text className="text-sm text-gray-700 ml-2">
                                                    {order.user_mobile}
                                                </Text>
                                            </View>
                                        )}
                                    </View>

                                    {order?.user_mobile && (
                                        <TouchableOpacity
                                            onPress={() => Linking.openURL(`tel:${order.user_mobile}`)}
                                            className="flex-row items-center bg-green-500 px-4 py-2 rounded-lg"
                                        >
                                            <Icon name="phone" size={18} color="#ffffff" />
                                            <Text className="text-white font-medium ml-2">Call Customer</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            </View>
                        </View>

                        {/* Order Items with Detailed Pricing */}
                        {order?.isdailymilkuser === 2 ? (
                            <>
                                {renderOrderTimeline()}
                            </>
                        ) : (
                            <>
                                {/* <View className="mb-4">
                  <Text className="text-sm font-semibold text-gray-800 mb-2">Order Items</Text>
                  {orderItems.map((item, index) => {
                    const itemTotal = calculateItemTotal(item);
                    return (
                      <View key={index} className="bg-white p-3 rounded-lg border border-gray-200 mb-2">
                        <View className="flex-row items-center">
                          <Image
                            source={{
                              uri: getImageUri(item.imageurl) || getImageUri(item.product?.imageurl) || 'https://placehold.co/60x60/png?text=No+Image'
                            }}
                            style={{ width: 48, height: 48, borderRadius: 8, marginRight: 12 }}
                            resizeMode="cover"
                          />
                          <View className="flex-1">
                            <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
                              {item.productname}
                            </Text>
                            {item.variantname && (
                              <Text className="text-xs text-gray-500">Variant: {item.variantname}</Text>
                            )}
                            <View className="flex-row justify-between mt-1">
                              <Text className="text-xs text-gray-500">₹{item.price} × {item.orderquantity}</Text>
                              <Text className="text-sm font-semibold text-gray-900">₹{itemTotal}</Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View> */}

                                <View className="mb-4">
                                    <Text className="text-sm font-semibold text-gray-800 mb-2">
                                        Order Items ({totalItems})
                                    </Text>

                                    {/* Render regular order items */}
                                    {orderItems.map((item, index) => {
                                        const itemTotal = calculateItemTotal(item);
                                        return (
                                            <View key={`order-${index}`} className="bg-white p-3 rounded-lg border border-gray-200 mb-2">
                                                <View className="flex-row items-center">
                                                    <Image
                                                        source={{
                                                            uri: getImageUri(item.imageurl) || getImageUri(item.product?.imageurl) || 'https://placehold.co/60x60/png?text=No+Image'
                                                        }}
                                                        style={{ width: 48, height: 48, borderRadius: 8, marginRight: 12 }}
                                                        resizeMode="cover"
                                                    />
                                                    <View className="flex-1">
                                                        <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
                                                            {item.productname}
                                                        </Text>
                                                        {item.variantname && (
                                                            <Text className="text-xs text-gray-500">Variant: {item.variantname}</Text>
                                                        )}
                                                        <View className="flex-row justify-between mt-1">
                                                            <Text className="text-xs text-gray-500">₹{item.price} × {item.orderquantity}</Text>
                                                            <Text className="text-sm font-semibold text-gray-900">₹{itemTotal}</Text>
                                                        </View>
                                                    </View>
                                                </View>
                                            </View>
                                        );
                                    })}

                                    {/* Render daily milk items */}
                                    {dailyMilkItems.map((item, index) => {
                                        const itemTotal = calculateItemTotal(item);
                                        return (
                                            <View key={`milk-${index}`} className="bg-white p-3 rounded-lg border border-gray-200 mb-2">
                                                <View className="flex-row items-center">
                                                    <Image
                                                        source={{
                                                            uri: getImageUri(item.imageurl) || 'https://placehold.co/60x60/png?text=Milk'
                                                        }}
                                                        style={{ width: 48, height: 48, borderRadius: 8, marginRight: 12 }}
                                                        resizeMode="cover"
                                                    />
                                                    <View className="flex-1">
                                                        <Text className="text-sm font-medium text-gray-900" numberOfLines={1}>
                                                            Daily Milk
                                                        </Text>
                                                        <Text className="text-xs text-gray-500">
                                                            Date: {item.date} • Qty: {item.quantity}L
                                                        </Text>
                                                        {item.cancelled && (
                                                            <Text className="text-xs text-red-500">Cancelled</Text>
                                                        )}
                                                        <View className="flex-row justify-between mt-1">
                                                            <Text className="text-xs text-gray-500">₹{item.amount} × {item.quantity}L</Text>
                                                            <Text className="text-sm font-semibold text-gray-900">₹{itemTotal}</Text>
                                                        </View>
                                                    </View>
                                                </View>
                                            </View>
                                        );
                                    })}
                                </View>

                                {/* Price Breakdown */}
                                <View className="bg-white p-3 rounded-lg border border-gray-200 mb-4">
                                    <Text className="text-sm font-semibold text-gray-800 mb-2">Price Details</Text>
                                    <View className="flex-row justify-between mb-1">
                                        <Text className="text-sm text-gray-600">Item Total</Text>
                                        <Text className="text-sm text-gray-600">₹{order?.itemtotal || 0}</Text>
                                    </View>
                                    <View className="flex-row justify-between mb-1">
                                        <Text className="text-sm text-gray-600">Delivery Charge</Text>
                                        <Text className="text-sm text-gray-600">₹{order?.deliverycharge || 0}</Text>
                                    </View>
                                    <View className="flex-row justify-between mb-1">
                                        <Text className="text-sm text-gray-600">Tax</Text>
                                        <Text className="text-sm text-gray-600">₹{order?.tax || 0}</Text>
                                    </View>
                                    <View className="border-t border-gray-200 pt-2 mt-2">
                                        <View className="flex-row justify-between">
                                            <Text className="text-base font-semibold text-gray-900">Total Amount</Text>
                                            <Text className="text-base font-semibold text-gray-900">
                                                ₹{totalAmount}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                                {renderOrderTimeline()}
                            </>
                        )}
                    </View>
                )}

                {/* Cancel Order Modal */}
                <Modal visible={showCancelModal} transparent animationType="slide">
                    <View style={{
                        flex: 1,
                        justifyContent: 'center',
                        alignItems: 'center',
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        padding: 16,
                    }}>
                        <View className="bg-white w-full rounded-xl p-6" style={{ maxWidth: 400 }}>
                            <Text className="text-xl font-bold text-gray-800 mb-4">Cancel Order</Text>

                            <Text className="text-sm text-gray-600 mb-4">
                                Are you sure you want to cancel this order? This action cannot be undone.
                            </Text>

                            <Text className="text-sm font-medium text-gray-700 mb-2">Cancellation Reason:</Text>
                            <TextInput
                                value={cancelReason}
                                onChangeText={setCancelReason}
                                placeholder="Enter reason for cancellation"
                                multiline
                                numberOfLines={3}
                                style={{
                                    borderWidth: 1,
                                    borderColor: '#d1d5db',
                                    borderRadius: 12,
                                    padding: 12,
                                    color: '#1f2937',
                                    marginBottom: 16,
                                    textAlignVertical: 'top',
                                }}
                            />

                            <View className="flex-row" style={{ gap: 12 }}>
                                <TouchableOpacity
                                    onPress={() => setShowCancelModal(false)}
                                    className="flex-1 bg-gray-300 p-3 rounded-lg"
                                >
                                    <Text className="text-gray-800 font-medium text-center">Back</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    onPress={cancelOrder}
                                    className="flex-1 bg-red-600 p-3 rounded-lg"
                                >
                                    <Text className="text-white font-medium text-center">Confirm Cancel</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>

                {/* Footer Actions */}
                <View className="p-4 bg-gray-50 border-t border-gray-100">
                    <TouchableOpacity
                        onPress={() => setExpanded(!expanded)}
                        className="flex-row items-center justify-center"
                    >
                        <Text className="text-blue-600 font-medium mr-2">
                            {expanded ? 'Show Less' : 'View Details'}
                        </Text>
                        <Icon
                            name={expanded ? "chevron-up" : "chevron-down"}
                            size={20}
                            color="#3B82F6"
                        />
                    </TouchableOpacity>
                </View>
            </Animated.View>
        );
    };

    return (
        <View className="flex-1 bg-gray-50">
            <ScrollView
                className="flex-1"
                contentContainerStyle={{ paddingBottom: 24 }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onManualRefresh}
                        colors={['#000']}
                        tintColor="#000"
                    />
                }
                showsVerticalScrollIndicator={false}
            >
                {/* Enhanced Header */}
                <View className="bg-white px-6 pt-12 pb-4 border-b border-gray-200">
                    <View className="flex-row items-center justify-between mb-2">
                        <View>
                            <Text className="text-2xl font-bold text-gray-900">Partner Dashboard</Text>
                            <StatusBadge online={online} timingChosen={timingChosen} />
                        </View>
                        <Pressable
                            onPress={onManualRefresh}
                            className="bg-gray-100 rounded-xl px-4 py-2.5 active:bg-gray-200"
                        >
                            <Text className="text-gray-700 font-medium">
                                {loading ? '🔄' : '↻'} Refresh
                            </Text>
                        </Pressable>
                    </View>
                </View>

                {/* Enhanced Status Card */}
                <View className="px-6 mt-6">
                    <View className="rounded-2xl border border-gray-200 bg-white p-5">
                        <View className="flex-row items-center justify-between">
                            <View className="flex-1">
                                <Text className="text-lg font-semibold text-gray-900">
                                    {online ? 'You\'re Online' : 'Go Online'}
                                </Text>
                                <Text className="mt-1 text-sm text-gray-600">
                                    {online ? 'Ready to receive orders' : 'Toggle to start receiving orders'}
                                </Text>
                            </View>
                            <Switch
                                value={online}
                                onValueChange={onToggleOnline}
                                thumbColor={online ? '#fff' : '#fff'}
                                trackColor={{ false: '#e5e7eb', true: '#111827' }}
                                ios_backgroundColor="#e5e7eb"
                            />
                        </View>

                        {online && <TimingSelector />}
                    </View>
                </View>

                {/* Enhanced Orders Section */}
                <View className="px-6 mt-6">
                    <Animated.View
                        entering={FadeIn.duration(300)}
                        exiting={FadeOut.duration(200)}
                        layout={Layout.springify()}
                    >
                        <View className="flex-row items-center justify-between mb-4">
                            <Text className="text-xl font-bold text-gray-900">
                                {showOrders ? 'Available Orders' : 'Get Started'}
                            </Text>
                            {showOrders && filteredOrders.length > 0 && (
                                <Text className="text-sm text-gray-500">
                                    {filteredOrders.length} order{filteredOrders.length !== 1 ? 's' : ''}
                                </Text>
                            )}
                        </View>

                        {!showOrders ? (
                            <View className="rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 p-8 items-center">
                                <Text className="text-4xl mb-4">🚴</Text>
                                <Text className="text-lg font-medium text-gray-700 text-center mb-2">
                                    Ready to Start Delivering?
                                </Text>
                                <Text className="text-gray-500 text-center text-sm">
                                    Switch to <Text className="font-semibold">Online</Text> and choose your availability to see orders here.
                                </Text>
                            </View>
                        ) : (
                            <>
                                <Filters />
                                <View className="mt-4">
                                    <FlatList
                                        data={filteredOrders}
                                        keyExtractor={(it) => it.productorderid || it.id}
                                        scrollEnabled={false}
                                        renderItem={({ item }) => <OrderCard order={item} onOrderUpdate={fetchOrders} />}
                                        ListEmptyComponent={
                                            <View className="rounded-2xl border border-gray-200 bg-white p-8 items-center">
                                                <Text className="text-3xl mb-3">🔍</Text>
                                                <Text className="text-gray-700 font-medium mb-1">No orders found</Text>
                                                <Text className="text-gray-500 text-center text-sm">
                                                    Try adjusting your filters or check back later for new orders.
                                                </Text>
                                            </View>
                                        }
                                    />
                                </View>
                            </>
                        )}
                    </Animated.View>
                </View>
            </ScrollView>

            {/* 🎂 Birthday Overlay */}
            <Modal visible={isBirthday} transparent animationType="fade">
                <View
                    style={{
                        flex: 1,
                        backgroundColor: 'rgba(0,0,0,0.6)',
                        justifyContent: 'center',
                        alignItems: 'center',
                        padding: 24,
                    }}
                >
                    <View
                        style={{
                            backgroundColor: 'white',
                            borderRadius: 24,
                            paddingVertical: 24,
                            paddingHorizontal: 20,
                            alignItems: 'center',
                            maxWidth: 320,
                            width: '100%',
                        }}
                    >
                        <Text style={{ fontSize: 40, marginBottom: 8 }}>🎉🎂</Text>
                        <Text style={{ fontSize: 20, fontWeight: '700', color: '#111827', textAlign: 'center' }}>
                            Happy Birthday{birthdayName ? `, ${birthdayName}` : ''}!
                        </Text>
                        <Text
                            style={{
                                marginTop: 8,
                                fontSize: 14,
                                color: '#4b5563',
                                textAlign: 'center',
                            }}
                        >
                            Wishing you a wonderful day and great deliveries ahead! 💙
                        </Text>

                        <TouchableOpacity
                            onPress={() => setIsBirthday(false)}
                            style={{
                                marginTop: 16,
                                backgroundColor: '#3b82f6',
                                paddingHorizontal: 20,
                                paddingVertical: 10,
                                borderRadius: 999,
                            }}
                        >
                            <Text style={{ color: 'white', fontWeight: '600' }}>Close</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {showBirthdayOverlay && (
                <EnhancedBirthdayOverlay
                    userName={birthdayUser}
                    onClose={handleCloseBirthdayOverlay}
                />
            )}


            <Animated.View
                entering={BounceIn.delay(1000)}
                className="absolute bottom-8 right-8"
            >
                <TouchableOpacity
                    onPress={handleScanPress}
                    className="bg-blue-500 w-20 h-20 rounded-full items-center justify-center shadow-2xl shadow-blue-500/40 border-2 border-white"
                >
                    <QrCode size={28} color="white" />
                </TouchableOpacity>
                <Text className="text-white text-xs font-medium text-center mt-2 bg-blue-500 px-2 py-1 rounded-full">
                    Scan QR
                </Text>
            </Animated.View>

        </View>
    );
}