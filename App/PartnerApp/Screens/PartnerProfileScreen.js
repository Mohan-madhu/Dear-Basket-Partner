import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { API } from '../../../App_Utils/Services/APIService';
import Storage from '../../../App_Utils/Services/StorageService';
import { useLoading } from '../../../App_Utils/Contexts/LoadingContext';

const normalize = (value) => value === null || value === undefined ? '' : String(value);

const FIELD_CONFIG = [
  { key: 'name', label: 'Full Name', icon: 'person-outline', required: true },
  { key: 'mobile', label: 'Mobile Number (login ID)', icon: 'call-outline', keyboardType: 'phone-pad', maxLength: 10, required: true, editable: false },
  { key: 'dob', label: 'Date of Birth', icon: 'calendar-outline', placeholder: 'YYYY-MM-DD' },
  { key: 'deliveryaddress', label: 'Address', icon: 'home-outline', multiline: true, required: true },
  { key: 'deliverycity', label: 'City', icon: 'business-outline' },
  { key: 'deliverystate', label: 'State', icon: 'map-outline' },
  { key: 'deliverypincode', label: 'Pincode', icon: 'location-outline', keyboardType: 'number-pad', maxLength: 6 },
  { key: 'latitude', label: 'Latitude', icon: 'navigate-outline', keyboardType: 'decimal-pad' },
  { key: 'longitude', label: 'Longitude', icon: 'navigate-outline', keyboardType: 'decimal-pad' },
];

const emptyForm = FIELD_CONFIG.reduce((result, field) => ({ ...result, [field.key]: '' }), {});

export default function PartnerProfileScreen({ navigation }) {
  const { setLoading } = useLoading();
  const [partnerId, setPartnerId] = useState('');
  const [role, setRole] = useState('PARTNER');
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  // A ref closes the small gap before React re-renders with saving=true. This
  // prevents two rapid taps from issuing two profile updates.
  const saveInFlight = useRef(false);

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const applyUser = (user = {}) => {
    setForm({
      name: normalize(user.name || user.fullname),
      mobile: normalize(user.mobile || user.username),
      dob: normalize(user.dob).split('T')[0],
      deliveryaddress: normalize(user.deliveryaddress || user.address),
      deliverycity: normalize(user.deliverycity || user.city),
      deliverystate: normalize(user.deliverystate || user.state),
      deliverypincode: normalize(user.deliverypincode || user.pincode),
      latitude: normalize(user.latitude),
      longitude: normalize(user.longitude),
    });
  };

  const fetchProfile = async () => {
    const stored = (await Storage.getData('DATA')) || {};
    const id = stored.transid || await Storage.getData('USERID');
    if (!id) {
      Alert.alert('Session Error', 'Partner ID is missing. Please login again.');
      navigation.goBack();
      return;
    }

    setPartnerId(String(id));
    setRole(stored.usertype || await Storage.getData('ROLE') || 'PARTNER');
    applyUser(stored);

    try {
      setLoading(true, 'Loading profile...');
      let response;
      try {
        response = await API.GET(`user/user-details/${id}`);
      } catch {
        response = await API.GET(`USER/user-details/${id}`);
      }
      const user = response?.Response?.[0];
      if (user) applyUser({ ...stored, ...user });
    } catch (error) {
      console.warn('Partner profile API load failed; using saved profile:', error?.message || error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const validate = () => {
    if (!form.name.trim()) return 'Full name is required.';
    if (!/^\d{10}$/.test(form.mobile.trim())) return 'Enter a valid 10-digit mobile number.';
    if (!form.deliveryaddress.trim()) return 'Address is required.';
    if (form.deliverypincode && !/^\d{6}$/.test(form.deliverypincode.trim())) return 'Pincode must contain 6 digits.';
    if (form.dob && !/^\d{4}-\d{2}-\d{2}$/.test(form.dob.trim())) return 'Date of birth must use YYYY-MM-DD.';
    return null;
  };

  const saveProfile = async () => {
    if (saving || saveInFlight.current) return;
    const validationError = validate();
    if (validationError) {
      Alert.alert('Check Details', validationError);
      return;
    }
    saveInFlight.current = true;
    setSaving(true);

    const payload = {
      userid: partnerId,
      name: form.name.trim(),
      dob: form.dob.trim() || null,
      deliveryaddress: form.deliveryaddress.trim(),
      address: form.deliveryaddress.trim(),
      deliverycity: form.deliverycity.trim(),
      deliverystate: form.deliverystate.trim(),
      deliverypincode: form.deliverypincode.trim(),
      latitude: form.latitude.trim(),
      longitude: form.longitude.trim(),
      luu: partnerId,
    };

    try {
      setLoading(true, 'Updating profile...');
      // Do not retry a PUT against an alternate casing. If the first request
      // reached the server but its response was lost, a fallback PUT would
      // turn a transient network error into a duplicate update. The API route
      // is case-insensitive in the supported deployment.
      const response = await API.PUT('user/user-details', payload);
      const existing = (await Storage.getData('DATA')) || {};
      const updated = {
        ...existing,
        name: payload.name,
        // Keep the read-only login identity in the cache; never replace it
        // with an omitted/undefined update field.
        mobile: form.mobile.trim(),
        dob: payload.dob,
        address: payload.address,
        deliveryaddress: payload.deliveryaddress,
        deliverycity: payload.deliverycity,
        deliverystate: payload.deliverystate,
        deliverypincode: payload.deliverypincode,
        latitude: payload.latitude,
        longitude: payload.longitude,
      };
      await Storage.storeData('DATA', updated);
      await Storage.storeData('USER', payload.name);
      Alert.alert('Profile Updated', response?.Message || 'Your details were updated successfully.');
    } catch (error) {
      console.error('Partner profile update failed:', error);
      Alert.alert('Update Failed', 'Unable to update your profile right now. Please try again.');
    } finally {
      setLoading(false);
      setSaving(false);
      saveInFlight.current = false;
    }
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-gray-100" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View className="bg-white border-b border-gray-200 px-4 pt-4 pb-3 flex-row items-center">
        <TouchableOpacity onPress={() => navigation.goBack()} className="w-10 h-10 rounded-lg bg-gray-100 items-center justify-center mr-3">
          <Ionicons name="arrow-back" size={21} color="#111827" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="text-xl font-bold text-gray-900">My Profile</Text>
          <Text className="text-xs text-gray-500 mt-0.5">Update your partner details</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View className="bg-blue-50 border border-blue-200 rounded-xl p-3 mb-4 flex-row items-center">
          <View className="w-11 h-11 rounded-full bg-blue-600 items-center justify-center mr-3">
            <Ionicons name="person" size={21} color="#ffffff" />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-bold text-gray-900">{form.name || 'Delivery Partner'}</Text>
            <Text className="text-xs text-blue-700 mt-0.5">{role} · {partnerId || 'N/A'}</Text>
          </View>
        </View>

        <View className="bg-white border border-gray-200 rounded-xl p-4">
          {FIELD_CONFIG.map((field) => (
            <View key={field.key} className="mb-4">
              <Text className="text-xs font-bold text-gray-700 mb-1.5">
                {field.label}{field.required ? ' *' : ''}
              </Text>
              <View className={`border border-gray-300 bg-gray-50 rounded-lg px-3 flex-row ${field.multiline ? 'items-start py-3' : 'items-center min-h-12'}`}>
                <Ionicons name={field.icon} size={18} color="#6B7280" style={{ marginTop: field.multiline ? 2 : 0 }} />
                <TextInput
                  value={form[field.key]}
                  onChangeText={(value) => setField(field.key, value)}
                  editable={field.editable !== false}
                  placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
                  placeholderTextColor="#9CA3AF"
                  keyboardType={field.keyboardType || 'default'}
                  maxLength={field.maxLength}
                  multiline={field.multiline}
                  numberOfLines={field.multiline ? 3 : 1}
                  textAlignVertical={field.multiline ? 'top' : 'center'}
                  className="flex-1 ml-2 text-sm text-gray-900"
                />
              </View>
            </View>
          ))}

          <View className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4 flex-row items-start">
            <Ionicons name="shield-checkmark-outline" size={18} color="#B45309" />
            <Text className="flex-1 text-xs text-amber-800 ml-2">
              Mobile login ID, password, role, partner ID, and account status cannot be changed here.
            </Text>
          </View>

          <TouchableOpacity onPress={saveProfile} disabled={saving} activeOpacity={0.88} className={`min-h-12 rounded-lg flex-row items-center justify-center ${saving ? 'bg-blue-300' : 'bg-blue-600'}`}>
            <Ionicons name="save-outline" size={19} color="#ffffff" />
            <Text className="text-white font-bold ml-2">{saving ? 'Saving...' : 'Save Changes'}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
