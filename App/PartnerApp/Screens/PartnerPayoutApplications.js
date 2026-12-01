import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { API } from '../../../App_Utils/Services/APIService';
import Storage from '../../../App_Utils/Services/StorageService';
import { useLoading } from '../../../App_Utils/Contexts/LoadingContext';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resetToLogin } from '../../../App_Utils/Services/AuthNavigationService';
import { formatCustomerOrderId } from '../../../App_Utils/Utils/orderDisplayId';

const STEP_AMOUNT = 50;
const LOCAL_TOP_NAV_HEIGHT = 82;

const parseNumber = (value) => Number(value || 0);
const formatCurrency = (value) => `₹${parseNumber(value).toFixed(2)}`;
const formatApplicationId = (value, fallback = '-') => {
  const id = String(value || '').trim();
  if (!id || id === '0' || id.toLowerCase().includes('not applied')) return fallback;
  return `#${id.slice(0, 5)}`;
};

const formatDateTime = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

const getComparableOrderId = (orderId) => {
  const raw = String(orderId || '').trim();
  const digits = raw.match(/\d+/g);
  if (!digits?.length) return { raw, numeric: null };
  const numeric = Number(digits.join(''));
  return { raw, numeric: Number.isFinite(numeric) ? numeric : null };
};

const compareOrderIdAsc = (a, b) => {
  const pa = getComparableOrderId(a?.productorderid);
  const pb = getComparableOrderId(b?.productorderid);
  if (pa.numeric !== null && pb.numeric !== null && pa.numeric !== pb.numeric) {
    return pa.numeric - pb.numeric;
  }
  return pa.raw.localeCompare(pb.raw);
};

const compareOrderIdDesc = (a, b) => compareOrderIdAsc(b, a);

const normalizeStatus = (application) => {
  return (
    application?.payoutapplicationstatus ||
    application?.payputapplicationstatus ||
    'Applied'
  );
};

const getAppField = (application, correctField, typoField) =>
  application?.[correctField] ?? application?.[typoField] ?? null;

const getOrderPayoutAmount = (order) =>
  parseNumber(
    order?.partnerpaymentamount ??
      order?.partnerpayoutamount ??
      order?.orderpartnerpaymentamount ??
      order?.orderpayoutamount ??
      order?.payoutamount ??
      STEP_AMOUNT
  );

const isDeliveredOrder = (order) => {
  const status = String(order?.orderstatus || '').toLowerCase();
  return Number(order?.orderdelivered || 0) === 1 || status.includes('delivered');
};

const normalizeKitchenPayoutOrder = (order) => ({
  ...order,
  productorderid: order?.productorderid || order?.orderid,
  orderid: order?.orderid || order?.productorderid,
  isdailymilkuser: 4,
  order_type: 'kitchen_order',
  type: 'Food Delivery',
  orderdelivered: Number(order?.orderdelivered ?? 1),
  ordergrandtotal: parseNumber(order?.ordergrandtotal ?? order?.totalamount),
});

const isKitchenPayoutOrder = (order) =>
  Number(order?.isdailymilkuser || 0) === 4 ||
  String(order?.order_type || order?.ordertype || '').toLowerCase() === 'kitchen_order';

const getCreatedApplication = (response) => {
  if (Array.isArray(response?.Response)) return response.Response[0] || null;
  if (Array.isArray(response?.response)) return response.response[0] || null;
  if (Array.isArray(response?.recordset)) return response.recordset[0] || null;
  if (Array.isArray(response)) return response[0] || null;
  return response?.Response || response?.data || response || null;
};

const getOrderPaymentMeta = (order) => {
  const payoutAmount = getOrderPayoutAmount(order);
  const isPaid = String(order?.partnerpayoutpaid ?? '0') === '1';

  if (isPaid) {
    return {
      state: 'Paid',
      paidAmount: payoutAmount,
      pendingAmount: 0,
      isEligible: false,
    };
  }

  const applicationId = String(order?.partnerpayoutapplicationid || '').trim().toLowerCase();
  const applicationStatus = String(order?.partnerpayoutapplicationstatus || '').trim().toLowerCase();
  const hasApplied =
    (applicationId && applicationId !== '0' && !applicationId.includes('not applied')) ||
    (applicationStatus && applicationStatus !== '0' && !applicationStatus.includes('not applied'));

  if (hasApplied) {
    return {
      state: 'Applied',
      paidAmount: 0,
      pendingAmount: payoutAmount,
      isEligible: false,
    };
  }

  return {
    state: 'Not Applied',
    paidAmount: 0,
    pendingAmount: payoutAmount,
    isEligible: true,
  };
};

export default function PartnerPayoutApplications({
  partnerid,
  partnername,
  fixedTopOffset = 0,
  walletBalance,
  onWalletBalanceChange,
  online,
  onRefreshNavbar,
  onLogoutNavbar,
}) {
  const { setLoading } = useLoading();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const loadingRef = useRef(setLoading);
  const [resolvedPartnerId, setResolvedPartnerId] = useState(partnerid || '');
  const [resolvedPartnerName, setResolvedPartnerName] = useState(partnername || '');
  const [refreshing, setRefreshing] = useState(false);
  const [loadingPage, setLoadingPage] = useState(false);
  const [hasLoadedPayoutData, setHasLoadedPayoutData] = useState(false);

  const [orders, setOrders] = useState([]);
  const [applications, setApplications] = useState([]);

  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState(null);

  const [selectedOrderIds, setSelectedOrderIds] = useState(new Set());
  const [requestAmount, setRequestAmount] = useState(0);
  const [payoutType, setPayoutType] = useState('BankTransfer');
  const [gpayNumber, setGpayNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionInProgress, setActionInProgress] = useState(false);

  useEffect(() => {
    loadingRef.current = setLoading;
  }, [setLoading]);

  useEffect(() => {
    const hydratePartner = async () => {
      if (partnerid) {
        setResolvedPartnerId(String(partnerid));
        setResolvedPartnerName(partnername || '');
        return;
      }
      const data = await Storage.getData('DATA');
      setResolvedPartnerId(String(data?.transid || ''));
      setResolvedPartnerName(partnername || data?.name || '');
    };
    hydratePartner();
  }, [partnerid, partnername]);

  const fetchOrders = useCallback(async (pid) => {
    if (!pid) return [];
    const endpoint = `ProductOrder/PayoutOrdersDashboard?orderType=FASTDELIVERY&filterType=ALL&mappedPartnerId=${pid}`;
    const kitchenEndpoint = `DearKitchen/Orders?payout=1&filterType=ALL&mappedpartnerid=${encodeURIComponent(pid)}`;
    const [res, kitchenRes] = await Promise.all([
      API.GET(endpoint),
      API.GET(kitchenEndpoint),
    ]);
    const partners = Array.isArray(res?.partners) ? res.partners : [];
    const matched = partners.find((p) => String(p?.mappedpartnerid || '') === String(pid));

    const flattened = [];

    if (matched && Array.isArray(matched?.users)) {
      matched.users.forEach((user) => {
        const userOrders = Array.isArray(user?.orders) ? user.orders : [];
        userOrders.forEach((order) => {
          if (!isDeliveredOrder(order)) return;
          const paymentMeta = getOrderPaymentMeta(order);
          flattened.push({
            ...order,
            username: user?.username || user?.name || 'Client',
            payoutamount: getOrderPayoutAmount(order),
            paymentMeta,
          });
        });
      });
    }

    const kitchenOrders = Array.isArray(kitchenRes?.Response) ? kitchenRes.Response : [];
    kitchenOrders.forEach((order) => {
      const normalizedOrder = normalizeKitchenPayoutOrder(order);
      if (!isDeliveredOrder(normalizedOrder)) return;
      const paymentMeta = getOrderPaymentMeta(normalizedOrder);
      flattened.push({
        ...normalizedOrder,
        username: normalizedOrder?.username || normalizedOrder?.name || 'Client',
        payoutamount: getOrderPayoutAmount(normalizedOrder),
        paymentMeta,
      });
    });

    return flattened;
  }, []);

  const fetchApplications = useCallback(async (pid) => {
    if (!pid) return [];
    const res = await API.GET(`PartnerPayoutApplication/partner/${pid}`);
    const list = Array.isArray(res?.Response) ? res.Response : [];
    return [...list].sort((a, b) => new Date(b?.rcm || 0) - new Date(a?.rcm || 0));
  }, []);

  const loadAll = useCallback(async (showLoader = true) => {
    if (!resolvedPartnerId) {
      setLoadingPage(false);
      setRefreshing(false);
      return;
    }
    try {
      if (showLoader) {
        setLoadingPage(true);
        loadingRef.current?.(true, 'Loading payout data...');
      }
      const [orderRows, appRows] = await Promise.all([
        fetchOrders(resolvedPartnerId),
        fetchApplications(resolvedPartnerId),
      ]);
      setOrders(orderRows);
      setApplications(appRows);
      setHasLoadedPayoutData(true);

      const latest = appRows[0];
      if (latest) {
        setPayoutType(latest?.payouttype || 'BankTransfer');
        setGpayNumber(latest?.payoutgpaynumber || '');
        setBankName(latest?.payoutbankname || '');
        setAccountNumber(latest?.payoutaccountnumber || '');
        setIfsc(latest?.payoutifsc || '');
      }
    } finally {
      setLoadingPage(false);
      loadingRef.current?.(false);
      setRefreshing(false);
    }
  }, [fetchApplications, fetchOrders, resolvedPartnerId]);

  useEffect(() => {
    if (resolvedPartnerId) loadAll(true);
  }, [resolvedPartnerId, loadAll]);

  const eligibleOrders = useMemo(
    () => orders.filter((o) => o?.paymentMeta?.isEligible),
    [orders]
  );

  // Oldest -> Newest (used for selection logic)
  const eligibleOrdersOldestFirst = useMemo(() => {
    return [...eligibleOrders].sort((a, b) => compareOrderIdAsc(a, b));
  }, [eligibleOrders]);

  // Descending order id (used for modal display)
  const eligibleOrdersNewestFirst = useMemo(() => {
    return [...eligibleOrders].sort((a, b) => {
      return compareOrderIdDesc(a, b);
    });
  }, [eligibleOrders]);

  const summary = useMemo(() => {
    const totalEarned = orders.reduce((sum, o) => sum + parseNumber(o?.payoutamount), 0);
    const totalPaid = orders.reduce((sum, o) => sum + parseNumber(o?.paymentMeta?.paidAmount), 0);
    const available = eligibleOrders.reduce((sum, o) => sum + parseNumber(o?.payoutamount), 0);
    return {
      totalEarned,
      totalPaid,
      available,
      deliveredOrders: orders.length,
      eligibleOrders: eligibleOrders.length,
    };
  }, [orders, eligibleOrders]);

  useEffect(() => {
    if (hasLoadedPayoutData && typeof onWalletBalanceChange === 'function') {
      onWalletBalanceChange(summary.available);
    }
  }, [hasLoadedPayoutData, onWalletBalanceChange, summary.available]);

  const inProgressApplication = useMemo(() => {
    return applications.find((a) => {
      const s = String(normalizeStatus(a)).toLowerCase();
      return s === 'applied' || s === 'approved' || s === 'paid';
    });
  }, [applications]);

  const selectedOrders = useMemo(
    () => eligibleOrders.filter((o) => selectedOrderIds.has(String(o?.productorderid))),
    [eligibleOrders, selectedOrderIds]
  );

  const maxRequestAmount = useMemo(
    () => selectedOrders.reduce((sum, o) => sum + parseNumber(o?.payoutamount), 0),
    [selectedOrders]
  );

  useEffect(() => {
    if (!showRequestModal) return;
    setRequestAmount(maxRequestAmount);
  }, [showRequestModal]);

  const onOpenRequest = () => {
    const initial = new Set(eligibleOrders.map((o) => String(o?.productorderid)));
    setSelectedOrderIds(initial);
    setRequestAmount(eligibleOrders.reduce((sum, o) => sum + parseNumber(o?.payoutamount), 0));
    setShowRequestModal(true);
  };

  const applyAmountToSelection = useCallback((targetAmount) => {
    const maxEligible = eligibleOrdersOldestFirst.reduce(
      (sum, o) => sum + parseNumber(o?.payoutamount),
      0
    );
    const clampedTarget = Math.max(0, Math.min(parseNumber(targetAmount), maxEligible));

    let running = 0;
    const nextSelected = new Set();
    for (const order of eligibleOrdersOldestFirst) {
      const id = String(order?.productorderid || '');
      const amount = parseNumber(order?.payoutamount);
      if (!id || amount <= 0) continue;
      if (running + amount <= clampedTarget + 0.0001) {
        nextSelected.add(id);
        running += amount;
      } else {
        break;
      }
    }

    setSelectedOrderIds(nextSelected);
    setRequestAmount(Number(running.toFixed(2)));
  }, [eligibleOrdersOldestFirst]);

  const toggleOrderSelection = (orderId) => {
    const id = String(orderId);
    setSelectedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const adjustAmount = (delta) => {
    const target = requestAmount + delta;
    applyAmountToSelection(target);
  };

  const submitApplication = async () => {
    if (isSubmitting) return;
    if (!resolvedPartnerId) return;
    if (!selectedOrders.length) {
      return Alert.alert('Validation', 'Select at least one order for payout.');
    }
    if (requestAmount <= 0) {
      return Alert.alert('Validation', 'Enter a valid payout amount.');
    }
    if (requestAmount > maxRequestAmount) {
      return Alert.alert('Validation', 'Requested amount cannot exceed selected orders payout.');
    }
    if (payoutType === 'GPay' && !gpayNumber.trim()) {
      return Alert.alert('Validation', 'Please enter GPay number.');
    }
    if (payoutType === 'BankTransfer' && (!bankName.trim() || !accountNumber.trim() || !ifsc.trim())) {
      return Alert.alert('Validation', 'Please fill bank name, account number and IFSC.');
    }

    try {
      setIsSubmitting(true);
      loadingRef.current?.(true, 'Submitting payout application...');
      const submittedOrderIds = new Set(
        selectedOrders.map((o) => String(o?.productorderid || o?.orderid || '')).filter(Boolean)
      );
      const productOrderIds = selectedOrders
        .filter((order) => !isKitchenPayoutOrder(order))
        .map((order) => order?.productorderid)
        .filter(Boolean);
      const kitchenOrderIds = selectedOrders
        .filter(isKitchenPayoutOrder)
        .map((order) => order?.orderid || order?.productorderid)
        .filter(Boolean);
      const payload = {
        partnerid: resolvedPartnerId,
        partnername: resolvedPartnerName || null,
        nooforders: String(selectedOrders.length),
        totalamount: String(requestAmount.toFixed(2)),
        payouttype: payoutType,
        payoutgpaynumber: payoutType === 'GPay' ? gpayNumber.trim() : null,
        payoutbankname: payoutType === 'BankTransfer' ? bankName.trim() : null,
        payoutaccountnumber: payoutType === 'BankTransfer' ? accountNumber.trim() : null,
        payoutifsc: payoutType === 'BankTransfer' ? ifsc.trim() : null,
        payoutapplicationapplied: '1',
        payoutapplicationappliedby: resolvedPartnerId,
        payoutapplicationorderids: selectedOrders.map((o) => o?.productorderid || o?.orderid).filter(Boolean).join(','),
        payoutapplicationproductorderids: productOrderIds.join(','),
        payoutapplicationkitchenorderids: kitchenOrderIds.join(','),
        rcu: resolvedPartnerId,
      };
      const response = await API.POST('PartnerPayoutApplication', payload);
      const createdApplication = getCreatedApplication(response);
      const applicationId =
        createdApplication?.payoutapplicationid ||
        createdApplication?.payputapplicationid ||
        createdApplication?.id ||
        null;

      if (kitchenOrderIds.length) {
        await Promise.all(
          kitchenOrderIds.map((orderid) =>
            API.PUT('DearKitchen/Orders', {
              orderid,
              partnerpayoutapplicationid: applicationId || 'Applied',
              partnerpayoutapplicationstatus: 'Applied',
              partnerpayoutpaid: '0',
              luu: resolvedPartnerId,
            }).catch((error) => {
              console.log('Kitchen payout order update failed', orderid, error);
              return null;
            })
          )
        );
      }
      setShowRequestModal(false);
      await loadAll(false);
      setOrders((prev) =>
        prev.map((order) => {
          const orderId = String(order?.productorderid || '');
          if (!submittedOrderIds.has(orderId)) return order;

          const payoutAmount = parseNumber(order?.payoutamount);
          return {
            ...order,
            partnerpayoutapplicationstatus: 'Applied',
            paymentMeta: {
              ...(order?.paymentMeta || {}),
              state: 'Applied',
              paidAmount: 0,
              pendingAmount: payoutAmount,
              isEligible: false,
            },
          };
        })
      );
    } catch (error) {
      Alert.alert('Payout failed', error?.message || 'Unable to submit the payout application. Please try again.');
    } finally {
      setIsSubmitting(false);
      loadingRef.current?.(false);
    }
  };

  const partnerVerifyPayment = async (application) => {
    if (!application?.payoutapplicationid) return;
    try {
      setActionInProgress(true);
      loadingRef.current?.(true, 'Verifying payout receipt...');
      await API.PUT('PartnerPayoutApplication/verify', {
        payoutapplicationid: application.payoutapplicationid,
        payoutapplicationpaymentverifiedby: resolvedPartnerId,
        luu: resolvedPartnerId,
      });
      await loadAll(false);
      setShowDetailsModal(false);
    } catch (error) {
      Alert.alert('Verification failed', error?.message || 'Unable to verify this payout right now.');
    } finally {
      setActionInProgress(false);
      loadingRef.current?.(false);
    }
  };

  const partnerCancelApplication = async (application) => {
    if (!application?.payoutapplicationid) return;
    try {
      setActionInProgress(true);
      loadingRef.current?.(true, 'Cancelling payout application...');
      await API.PUT('PartnerPayoutApplication/cancel', {
        payoutapplicationid: application.payoutapplicationid,
        payoutapplicationcancelledby: resolvedPartnerId,
        luu: resolvedPartnerId,
      });
      await loadAll(false);
      setShowDetailsModal(false);
    } catch (error) {
      Alert.alert('Cancellation failed', error?.message || 'Unable to cancel this payout right now.');
    } finally {
      setActionInProgress(false);
      loadingRef.current?.(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll(false);
  };

  const usingParentNavbar = fixedTopOffset > 0;
  const contentTopPadding = usingParentNavbar ? fixedTopOffset : LOCAL_TOP_NAV_HEIGHT + 8;
  const navbarWallet = Number.isFinite(Number(walletBalance))
    ? Number(walletBalance)
    : summary.available;
  const navbarPartnerName = resolvedPartnerName || partnername || 'Partner';
  const navbarPartnerId = resolvedPartnerId || partnerid || 'N/A';
  const onlineValue = typeof online === 'boolean' ? online : false;

  const handleNavbarRefresh = async () => {
    if (typeof onRefreshNavbar === 'function') {
      await onRefreshNavbar();
      return;
    }
    await onRefresh();
  };

  const handleNavbarLogout = () => {
    if (typeof onLogoutNavbar === 'function') {
      onLogoutNavbar();
      return;
    }
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await Storage.removeData('USER');
            await Storage.removeData('USERID');
            await Storage.removeData('ROLE');
            await Storage.removeData('DATA');
            await Storage.removeData('ACCESS_TOKEN');
            resetToLogin(navigation);
          },
        },
      ]
    );
  };

  const canApply = !inProgressApplication && summary.available > 0 && eligibleOrders.length > 0;

  if (loadingPage && !orders.length && !applications.length) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-100">
        <ActivityIndicator size="large" color="#2563eb" />
        <Text className="text-gray-600 mt-2">Loading payout dashboard...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-100">
      {!usingParentNavbar && (
        <View className="absolute top-0 left-0 right-0 z-20 bg-white border-b border-gray-200 px-3 py-1.5 min-h-[82px]">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-2">
              <Text className="text-[14px] font-extrabold text-gray-900" numberOfLines={1}>
                {navbarPartnerName}
              </Text>
              <View className="flex-row items-center mt-1">
                <View className="border border-gray-200 bg-gray-50 rounded-full px-1.5 py-0.5 mr-1.5">
                  <Text className="text-[10px] font-bold text-gray-500" numberOfLines={1}>
                    ID: {navbarPartnerId}
                  </Text>
                </View>
                <View
                  className={`rounded-full px-1.5 py-0.5 border ${onlineValue ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'}`}
                >
                  <Text className={`text-[10px] font-bold ${onlineValue ? 'text-green-700' : 'text-gray-500'}`}>
                    {onlineValue ? 'Online' : 'Offline'}
                  </Text>
                </View>
              </View>
            </View>
            <View className="items-end">
              <View className="flex-row items-center bg-blue-50 border border-blue-200 rounded-lg px-1.5 py-0.5">
                <Icon name="wallet-outline" size={12} color="#1d4ed8" />
                <Text className="text-[11px] font-extrabold text-blue-900 ml-1">
                  {formatCurrency(navbarWallet)}
                </Text>
              </View>
              <View className="flex-row items-center mt-1">
                <TouchableOpacity
                  onPress={handleNavbarRefresh}
                  className="bg-gray-100 rounded-full p-1.5 active:bg-gray-200 mx-1"
                >
                  <Icon name="refresh" size={16} color="#374151" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleNavbarLogout}
                  className="bg-red-50 rounded-full p-1.5 active:bg-red-100 border border-red-200 mx-1"
                >
                  <Icon name="logout" size={16} color="#dc2626" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      )}

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-3 pb-28"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#2563eb']}
            progressViewOffset={contentTopPadding}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View className="h-[78px]" />
        <View className="bg-white border border-gray-200 rounded-2xl p-4">
          <Text className="text-sm font-semibold text-gray-500">Wallet Balance</Text>
          <Text className="text-3xl font-extrabold text-gray-900 mt-1">{formatCurrency(summary.available)}</Text>
          <View className="flex-row mt-3">
            <View className="flex-1 mr-1.5 bg-blue-50 border border-blue-200 rounded-xl p-2.5">
              <Text className="text-[11px] text-blue-700 font-semibold">Total Earned</Text>
              <Text className="text-sm text-blue-900 font-bold mt-1">{formatCurrency(summary.totalEarned)}</Text>
            </View>
            <View className="flex-1 ml-1.5 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
              <Text className="text-[11px] text-emerald-700 font-semibold">Already Paid</Text>
              <Text className="text-sm text-emerald-900 font-bold mt-1">{formatCurrency(summary.totalPaid)}</Text>
            </View>
          </View>
          <View className="flex-row mt-2">
            <View className="flex-1 mr-1.5 bg-gray-50 border border-gray-200 rounded-xl p-2.5">
              <Text className="text-[11px] text-gray-600 font-semibold">Delivered Orders</Text>
              <Text className="text-sm text-gray-900 font-bold mt-1">{summary.deliveredOrders}</Text>
            </View>
            <View className="flex-1 ml-1.5 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
              <Text className="text-[11px] text-amber-700 font-semibold">Eligible Orders</Text>
              <Text className="text-sm text-amber-900 font-bold mt-1">{summary.eligibleOrders}</Text>
            </View>
          </View>
        </View>

        {inProgressApplication ? (
          <View className="mt-2 bg-yellow-50 border border-yellow-200 rounded-2xl p-3">
            <Text className="text-yellow-800 font-semibold text-sm">One payout request is in progress</Text>
            <Text className="text-yellow-700 text-xs mt-1">
              Application ID: {formatApplicationId(inProgressApplication?.payoutapplicationid)}
            </Text>
            <Text className="text-yellow-700 text-xs mt-1">
              Status: {normalizeStatus(inProgressApplication)}
            </Text>
          </View>
        ) : null}

        <TouchableOpacity
          disabled={!canApply}
          onPress={onOpenRequest}
          className={`mt-2 rounded-2xl p-3 ${canApply ? 'bg-blue-600' : 'bg-blue-300'}`}
          activeOpacity={0.85}
        >
          <Text className="text-white text-center font-bold">
            {canApply ? 'Request Payout' : 'Payout Request Unavailable'}
          </Text>
        </TouchableOpacity>

        <View className="mt-3">
          <Text className="text-base font-bold text-gray-900 mb-2">Previous Applications</Text>
          {!applications.length ? (
            <View className="bg-white border border-gray-200 rounded-2xl p-4 items-center">
              <Text className="text-gray-500">No payout applications yet.</Text>
            </View>
          ) : (
            applications.map((app) => (
              <TouchableOpacity
                key={app?.payoutapplicationid}
                onPress={() => {
                  setSelectedApplication(app);
                  setShowDetailsModal(true);
                }}
                className="bg-white border border-gray-200 rounded-2xl p-3 mb-2"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs text-gray-500">{formatApplicationId(app?.payoutapplicationid)}</Text>
                  <View className="px-2 py-1 rounded-full bg-gray-100 border border-gray-200">
                    <Text className="text-[11px] font-semibold text-gray-700">{normalizeStatus(app)}</Text>
                  </View>
                </View>
                <Text className="text-lg font-extrabold text-gray-900 mt-1">{formatCurrency(app?.totalamount)}</Text>
                <Text className="text-xs text-gray-500 mt-1">
                  {app?.nooforders || 0} orders • {app?.payouttype || '-'} • {formatDateTime(app?.payoutapplicationappliedat || app?.rcm)}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      <Modal visible={showRequestModal} transparent animationType="slide" onRequestClose={() => setShowRequestModal(false)}>
        <KeyboardAvoidingView
          className="flex-1 bg-black/40 justify-end"
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
        >
          <View
            className="bg-white rounded-t-3xl px-4 pt-4 max-h-[88%]"
            style={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}
          >
            <Text className="text-lg font-extrabold text-gray-900">Request Payout</Text>
            <Text className="text-xs text-gray-500 mt-1">Select orders and submit one payout application.</Text>

            <View className="mt-3 bg-blue-50 border border-blue-200 rounded-2xl p-3">
              <Text className="text-xs text-blue-700 font-semibold">Requested Amount</Text>
              <Text className="text-2xl text-blue-900 font-extrabold mt-1">{formatCurrency(requestAmount)}</Text>
              <Text className="text-[11px] text-blue-700 mt-1">Max from selected orders: {formatCurrency(maxRequestAmount)}</Text>
              <View className="flex-row mt-2">
                <TouchableOpacity onPress={() => adjustAmount(-STEP_AMOUNT)} className="bg-white border border-blue-200 rounded-xl px-4 py-2 mr-2">
                  <Text className="text-blue-700 font-bold">- {STEP_AMOUNT}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => adjustAmount(STEP_AMOUNT)} className="bg-white border border-blue-200 rounded-xl px-4 py-2">
                  <Text className="text-blue-700 font-bold">+ {STEP_AMOUNT}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text className="text-sm font-bold text-gray-900 mt-3 mb-2">Select Orders</Text>
            <ScrollView className="max-h-44">
              {eligibleOrdersNewestFirst.map((o) => {
                const id = String(o?.productorderid);
                const checked = selectedOrderIds.has(id);
                return (
                  <TouchableOpacity
                    key={id}
                    onPress={() => toggleOrderSelection(id)}
                    className={`border rounded-xl p-2.5 mb-2 ${checked ? 'bg-blue-50 border-blue-300' : 'bg-white border-gray-200'}`}
                  >
                    <View className="flex-row items-center justify-between">
                      <View className="flex-1 pr-2">
                        <Text className="text-sm font-semibold text-gray-900">{formatCustomerOrderId(o)}</Text>
                        <Text className="text-[11px] text-gray-500 mt-0.5">{o?.username || '-'} • {formatDateTime(o?.orderdeliveredtime || o?.ordertime)}</Text>
                      </View>
                      <View className="items-end">
                        <Icon name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'} size={20} color={checked ? '#2563eb' : '#9ca3af'} />
                        <Text className="text-xs font-bold text-gray-900 mt-1">{formatCurrency(o?.payoutamount)}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text className="text-sm font-bold text-gray-900 mt-2 mb-2">Payout Method</Text>
            <View className="flex-row mb-2">
              {['BankTransfer', 'GPay'].map((type) => (
                <TouchableOpacity
                  key={type}
                  onPress={() => setPayoutType(type)}
                  className={`mr-2 px-3 py-2 rounded-full border ${payoutType === type ? 'bg-gray-900 border-gray-900' : 'bg-white border-gray-300'}`}
                >
                  <Text className={`text-xs font-semibold ${payoutType === type ? 'text-white' : 'text-gray-700'}`}>{type === 'BankTransfer' ? 'Bank' : 'GPay'}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {payoutType === 'GPay' ? (
              <TextInput
                value={gpayNumber}
                onChangeText={setGpayNumber}
                placeholder="GPay Number"
                keyboardType="phone-pad"
                className="border border-gray-300 rounded-xl px-3 py-2 text-gray-900"
              />
            ) : (
              <>
                <TextInput
                  value={bankName}
                  onChangeText={setBankName}
                  placeholder="Bank Name"
                  className="border border-gray-300 rounded-xl px-3 py-2 text-gray-900 mb-2"
                />
                <TextInput
                  value={accountNumber}
                  onChangeText={setAccountNumber}
                  placeholder="Account Number"
                  keyboardType="number-pad"
                  className="border border-gray-300 rounded-xl px-3 py-2 text-gray-900 mb-2"
                />
                <TextInput
                  value={ifsc}
                  onChangeText={setIfsc}
                  placeholder="IFSC Code"
                  autoCapitalize="characters"
                  className="border border-gray-300 rounded-xl px-3 py-2 text-gray-900"
                />
              </>
            )}

            <View className="flex-row mt-4">
              <TouchableOpacity onPress={() => setShowRequestModal(false)} className="flex-1 bg-gray-200 py-3 rounded-xl mr-2">
                <Text className="text-center font-semibold text-gray-800">Close</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={isSubmitting} onPress={submitApplication} className={`flex-1 py-3 rounded-xl ml-2 ${isSubmitting ? 'bg-blue-300' : 'bg-blue-600'}`}>
                <Text className="text-center font-semibold text-white">{isSubmitting ? 'Submitting...' : 'Apply Payout'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={showDetailsModal} transparent animationType="slide" onRequestClose={() => setShowDetailsModal(false)}>
        <View className="flex-1 bg-black/40 justify-end">
          <View
            className="bg-white rounded-t-3xl px-4 pt-4 max-h-[88%]"
            style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          >
            <Text className="text-lg font-extrabold text-gray-900">Application Details</Text>
            {selectedApplication ? (
              <ScrollView className="mt-3" contentContainerStyle={{ paddingBottom: 8 }}>
                <View className="bg-gray-50 border border-gray-200 rounded-2xl p-3">
                  <Text className="text-xs text-gray-500">Application ID</Text>
                  <Text className="text-sm font-semibold text-gray-900 mt-1">{formatApplicationId(selectedApplication?.payoutapplicationid)}</Text>
                  <Text className="text-2xl font-extrabold text-gray-900 mt-2">{formatCurrency(selectedApplication?.totalamount)}</Text>
                  <Text className="text-xs text-gray-600 mt-1">
                    {selectedApplication?.nooforders || 0} orders • {selectedApplication?.payouttype || '-'} • {normalizeStatus(selectedApplication)}
                  </Text>
                </View>

                <View className="bg-white border border-gray-200 rounded-2xl p-3 mt-2">
                  <Text className="text-sm font-bold text-gray-900 mb-2">Timeline</Text>
                  <Text className="text-xs text-gray-700">Applied: {formatDateTime(getAppField(selectedApplication, 'payoutapplicationappliedat', 'payputapplicationappliedat') || selectedApplication?.rcm)}</Text>
                  <Text className="text-xs text-gray-700 mt-1">Approved: {formatDateTime(getAppField(selectedApplication, 'payoutapplicationapprovedat', 'payputapplicationapprovedat'))}</Text>
                  <Text className="text-xs text-gray-700 mt-1">Paid: {formatDateTime(getAppField(selectedApplication, 'payoutapplicationamountpaidat', 'payputapplicationamountpaidat'))}</Text>
                  <Text className="text-xs text-gray-700 mt-1">Verified: {formatDateTime(getAppField(selectedApplication, 'payoutapplicationpaymentverifiedat', 'payputapplicationpaymentverifiedat'))}</Text>
                  <Text className="text-xs text-gray-700 mt-1">Cancelled: {formatDateTime(getAppField(selectedApplication, 'payoutapplicationcancelledat', 'payputapplicationcancelledat'))}</Text>
                  <Text className="text-xs text-gray-700 mt-1">Rejected: {formatDateTime(getAppField(selectedApplication, 'payoutapplicationrejectedat', 'payputapplicationrejectedat'))}</Text>
                  {getAppField(selectedApplication, 'payoutapplicationrejectedreason', 'payputapplicationrejectedreason') ? (
                    <Text className="text-xs text-red-600 mt-1">Reason: {getAppField(selectedApplication, 'payoutapplicationrejectedreason', 'payputapplicationrejectedreason')}</Text>
                  ) : null}
                </View>

                <View className="bg-white border border-gray-200 rounded-2xl p-3 mt-2">
                  <Text className="text-sm font-bold text-gray-900 mb-2">Payout Details</Text>
                  <Text className="text-xs text-gray-700">Type: {selectedApplication?.payouttype || '-'}</Text>
                  <Text className="text-xs text-gray-700 mt-1">GPay: {selectedApplication?.payoutgpaynumber || '-'}</Text>
                  <Text className="text-xs text-gray-700 mt-1">Bank: {selectedApplication?.payoutbankname || '-'}</Text>
                  <Text className="text-xs text-gray-700 mt-1">Account: {selectedApplication?.payoutaccountnumber || '-'}</Text>
                  <Text className="text-xs text-gray-700 mt-1">IFSC: {selectedApplication?.payoutifsc || '-'}</Text>
                  </View>

                {String(normalizeStatus(selectedApplication)).toLowerCase() === 'paid' ? (
                  <TouchableOpacity
                    disabled={actionInProgress}
                    onPress={() => partnerVerifyPayment(selectedApplication)}
                    className={`mt-3 rounded-xl py-3 ${actionInProgress ? 'bg-emerald-300' : 'bg-emerald-600'}`}
                  >
                    <Text className="text-white text-center font-bold">Verify Payment Received</Text>
                  </TouchableOpacity>
                ) : null}

                {['applied', 'approved'].includes(String(normalizeStatus(selectedApplication)).toLowerCase()) ? (
                  <TouchableOpacity
                    disabled={actionInProgress}
                    onPress={() => partnerCancelApplication(selectedApplication)}
                    className={`mt-2 rounded-xl py-3 ${actionInProgress ? 'bg-red-300' : 'bg-red-600'}`}
                  >
                    <Text className="text-white text-center font-bold">Cancel Application</Text>
                  </TouchableOpacity>
                ) : null}
              </ScrollView>
            ) : null}

            <TouchableOpacity onPress={() => setShowDetailsModal(false)} className="mt-3 bg-gray-200 rounded-xl py-3">
              <Text className="text-center font-semibold text-gray-800">Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
