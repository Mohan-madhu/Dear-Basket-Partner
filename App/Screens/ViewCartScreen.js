import {
    Pressable,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import React, { useEffect, useRef, useState } from "react";
import { useNavigation, useRoute } from "@react-navigation/native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useDispatch, useSelector } from "react-redux";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
    incrementQuantity,
    decrementQuantity,
    clearCart,
    removeFromCart,
    setCart,
} from "../Redux/CartReducer";
import { FontAwesome } from "@expo/vector-icons";
import FontAwesome5 from "@expo/vector-icons/FontAwesome5";
import Toaster from "../../App_Utils/Services/ToastService";
import { useLoading } from "../../App_Utils/Contexts/LoadingContext";
import {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { API } from "../../App_Utils/Services/APIService";
import Storage from "../../App_Utils/Services/StorageService";
import * as Location from "expo-location";
import { Image } from 'expo-image';
import CartScreen from "../Components/CartItems";
import { v4 as uuidv4 } from "uuid";
import { createLogger } from "../../App_Utils/Utils/logger";
import { set } from "date-fns";
import { fi, ms } from "date-fns/locale";

const ViewCartScreen = () => {
    const route = useRoute();
    const navigation = useNavigation();
    const dispatch = useDispatch();
    const data = route.params;
    const log = createLogger("ViewCartScreen");



    const [isdailymilkuser, setisdailymilkuser] = useState(false);

    const cart = useSelector((state) => state.cart.cart);

    const total = cart
        .map((item) => Number(item.price || 0) * Number(item.orderquantity || 0))
        .reduce((cur, prev) => cur + prev, 0);






    const [address, setAddress] = useState("");
    const [city, setCity] = useState("");
    const [state, setState] = useState("TAMILNADU");
    ;
    const [postalcode, setPostalcode] = useState("");
    const [latitude, setLatitude] = useState(null);
    const [longitude, setLongitude] = useState(null);
    const { setLoading } = useLoading();
    const addressRef = useRef(null);
    const cityRef = useRef(null);
    const stateRef = useRef(null);
    const postalCodeRef = useRef(null);

    {
        /* USER SESSION */
    }

    const [userData, setUserData] = useState(null);
    const [USERTYPE, SETUSERTYPE] = useState();

    const getUserData = async () => {
        try {
            var userData = await Storage.getData("DATA");
            setUserData(userData);
            setAddress(userData?.deliveryaddress)
            setCity(userData?.deliverycity)
            setState(userData?.deliverystate || "TAMIL NADU")
            setPostalcode(userData?.deliverypincode)
            setLatitude(userData?.latitude);
            setLongitude(userData?.longitude);
            // log(userData, "User Data in View Cart");
        } catch (error) {
            log("Error getting user data:", error);
        }
    };

    useEffect(() => {
        getUserData();
    }, []);

    // const GETSESSIONDATA = async () => {
    //     var result = await Storage.getData("userdata");

    //     setUserData(result);
    //     SETUSERTYPE(result?.accounttype);
    //     setAddress(result?.address);
    //     setCity(result?.city);
    //     setState(result?.state);
    //     setCountry(result?.country);
    //     setPostalcode(result?.postalcode);
    //     setLatitude(result?.latitude);
    //     setLongitude(result?.longtitude);
    // };

    useEffect(() => {
        // GETSESSIONDATA();
        getLocation();
    }, []);

    {
        /* USER SESSION */
    }

    const [location, setLocation] = useState(null);




    const getLocation = async () => {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
            Toaster.errortop(
                "Location Error",
                "Permission to access location was denied"
            );

            return;
        }
        const loc = await Location.getCurrentPositionAsync({});

        setLocation(loc);
        setLatitude(loc.coords.latitude);
        setLongitude(loc.coords.longitude);
        Toaster.infotop("Location Updated Successfully...");
    };

    const ForceGetLocation = () => {
        setLoading(true, "Fetching Currect Location");
        getLocation();
        setLoading(false);
    };

    // Refresh prices immediately before checkout. A cart can remain open while
    // an admin changes a variant, so values persisted on the device are only a
    // display hint and must never be used as the final price.
    const validateCartPrices = async () => {
        const response = await API.POST("ProductVariant/price-check", {
            items: cart.map((item) => ({
                variantid: item.variantid,
                productid: item.productid,
                price: item.price,
            })),
        });
        const serverVariants = response?.variants || [];
        const byId = new Map(serverVariants.map((variant) => [String(variant.variantid).toLowerCase(), variant]));
        const unavailable = cart.filter((item) => {
            const variant = byId.get(String(item.variantid).toLowerCase());
            return !variant || variant.isactive === false || variant.isactive === 0 || String(variant.isactive) === "0";
        });
        const changed = cart.map((item) => {
            const variant = byId.get(String(item.variantid).toLowerCase());
            if (!variant) return item;
            const serverPrice = Number(variant.sellingprice);
            const serverBasePrice = Number(variant.baseprice);
            return {
                ...item,
                price: serverPrice,
                baseprice: Number.isFinite(serverBasePrice) ? serverBasePrice : item.baseprice,
                discount: variant.discountpercentage ?? item.discount,
            };
        });
        const hasChanges = unavailable.length > 0 || changed.some((item, index) =>
            Math.round(Number(item.price || 0) * 100) !== Math.round(Number(cart[index]?.price || 0) * 100));
        if (!hasChanges) return true;

        const unavailableIds = new Set(unavailable.map((item) => String(item.variantid).toLowerCase()));
        const available = changed.filter((item) => !unavailableIds.has(String(item.variantid).toLowerCase()));
        dispatch(setCart(available));
        return new Promise((resolve) => {
            Alert.alert(
                "Cart updated",
                unavailable.length
                    ? "One or more items are no longer available and were removed. Please review your cart."
                    : "A variant price changed. Your cart was updated to the current price. Please review and confirm.",
                [{ text: "Review cart", onPress: () => resolve(false) }],
                { cancelable: false }
            );
        });
    };

    const ProceeedToPay = async () => {

        log("Proceeding to Payment");
        if (!address) {
            log("Address is missing");
            Toaster.errortop("Address is missing");
            return;
        }
        if (!city) {
            log("City is missing");
            Toaster.errortop("City is missing");
            return;
        }

        if (!state) {
            log("State is missing");
            Toaster.errortop("State is missing");
            return;
        }

        if (!postalcode) {
            log("Postal Code is missing");
            Toaster.errortop("Postal Code is missing");
            return;
        }

        if (!latitude) {
            log("Latitude is missing");
            Toaster.errortop("Latitude is missing. Please turn on the Location.");
            return;
        }

        if (!longitude) {
            log("Longitude is missing");
            Toaster.errortop("Longitude is missing. Please turn on the Location.");
            return;
        }
        try {
            setLoading(true, "Checking current item prices...");
            if (!(await validateCartPrices())) return;
        } catch (error) {
            Toaster.errortop("Unable to verify current prices. Please try again.");
            log(error.message, "ERROR");
            return;
        } finally {
            setLoading(false);
        }
        log("All RRequirements Met");
        const ProductOrderid = uuidv4();

        try {
            setLoading(true, "Adding up the Cart Items to an Order...");
            log("Adding up the Cart Items to an Order...");
            const orderDetails = cart.map((cartitem) => {
                //    log(cartitem, "Cart Item to be added to Order");
                return {
                    productorderdetailsid: uuidv4(),
                    productorderid: ProductOrderid,
                    productid: cartitem?.productid,
                    productname: cartitem?.productname,
                    productcode: cartitem?.productcode,
                    shortdescription: cartitem?.shortdescription,
                    fulldescription: cartitem?.fulldescription,
                    isfeatured: cartitem?.isfeatured,
                    isactive: cartitem?.isactive,
                    typename: cartitem?.typename,
                    typeid: cartitem?.typeid,
                    categoryname: cartitem?.categoryname,
                    categoryid: cartitem?.categoryid,
                    sectionname: cartitem?.sectionname,
                    sectionid: cartitem?.sectionid,
                    menuname: cartitem?.menuname,
                    menuid: cartitem?.menuid,
                    imageurl: cartitem?.imageurl,
                    variantid: cartitem?.variantid,
                    variantname: cartitem?.variantname,
                    price: cartitem?.price,
                    baseprice: cartitem?.baseprice,
                    discount: cartitem?.discount,
                    quantity: cartitem?.quantity,
                    orderquantity: cartitem?.orderquantity,
                    rcu: userData.name
                };
            });


            const data = {
                "productorderid": ProductOrderid,
                "userid": userData?.transid,
                "name": userData?.name,
                "isdailymilkuser": userData?.mappedpartnerid ? 1 : 0,
                "mappedpartnerid": userData?.mappedpartnerid,
                "itemtotal": total,
                "deliverycharge": "",
                "tax": "",
                "deliveryaddress": address,
                "deliverycity": city,
                "deliverystate": state || "TAMIL NADU",
                "deliverypincode": postalcode,
                "latitude": latitude.toString(),
                "longitude": longitude.toString(),

                "orderstatus": "Order Placed by " + userData.name,
                "orderplaced": 1,
                "orderplacedby": userData.name,

                "rcu": userData.name,

                "orderdata": JSON.stringify(cart)
            }

            log("Creating Order ...")
            const res = await API.POST("ProductOrder", data);

            var msg = res.message || res.Response;
            log("Product Order Response :", msg)
            if (msg === "Product order created successfully.") {
                await API.POST("ProductOrderDetails/bulk", { orderDetails });
                Toaster.successtop("Order Created Successfully for ");
                log("Order Created Successfully ",);
                dispatch(clearCart())
                navigation.navigate("MyOrdersScreen");
            } else {
                Toaster.infotop(msg)
                log(msg, "ERROR");
                return
            }

        } catch (error) {
            log(error.message, "ERROR");
        } finally {
            setLoading(false);
        }


        // try {
        //     setLoading(true, "Creating an Order...");
        //     const ProductOrderid = uuidv4();

        //     const data = {
        //         "productorderid": ProductOrderid,
        //         "userid": userData?.transid,
        //         "name": userData?.name,
        //         "isdailymilkuser": userData?.mappedpartnerid ? 1 : 0,
        //         "mappedpartnerid": userData?.mappedpartnerid,
        //         "itemtotal": total,
        //         "deliverycharge": "",
        //         "tax": "",
        //         "deliveryaddress": address,
        //         "deliverycity": city,
        //         "deliverystate": state || "TAMIL NADU",
        //         "deliverypincode": postalcode,
        //         "latitude": latitude.toString(),
        //         "longitude": longitude.toString(),

        //         "orderstatus": "Order Placed by " + userData.name,
        //         "orderplaced": 1,
        //         "orderplacedby": userData.name,

        //         "rcu": userData.name,

        //         "orderdata": JSON.stringify(cart)
        //     }

        //     //  log(data, "Product Order Payload");
        //     const res = await API.POST("ProductOrder", data);
        //     // log(res, "Product Order Response");
        //     var msg = res.message || res.Response;
        //     log("mdg", msg)
        //     if (msg === "Order detail created successfully.") {
        //         log("Order Created...")
        //         Toaster.successtop("Order Created Successfully.");
        //         dispatch(clearCart())
        //     } else {
        //         Toaster.infotop(msg)
        //     }

        // } catch (error) {
        //     log(error.message, "ERROR");
        // } finally {
        //     setLoading(false);
        // }
    };


    return (
        <>
            <ScrollView style={{ marginTop: 20 }}>
                {total > 0 ? (
                    <>
                        <View
                            style={{
                                padding: 10,
                                flexDirection: "row",
                                alignItems: "center",
                            }}
                        >
                            <Ionicons
                                onPress={() => navigation.goBack()}
                                name="arrow-back"
                                size={30}
                                color="black"
                            />
                            <Text style={{ fontSize: 17, fontWeight: 600, marginLeft: 3 }}>
                                Order Details
                            </Text>
                        </View>


                        <View className="mt-5" style={{}}>
                            <Text
                                style={{
                                    fontSize: 16,
                                    fontWeight: "bold",
                                    marginHorizontal: 10,
                                }}
                            >
                                Ordered Product Details
                            </Text>
                            <View
                                style={{
                                    marginTop: 16,
                                    backgroundColor: "white",
                                    marginHorizontal: 10,
                                    padding: 1,
                                    borderRadius: 12,
                                }}
                            >

                            </View>

                        </View>



                        <CartScreen cart={cart} />




                        <View className="mt-5" style={{ marginHorizontal: 10 }}>
                            <Text style={{ fontSize: 16, fontWeight: "bold" }}>
                                Order Details
                            </Text>
                            <View
                                style={{
                                    backgroundColor: "white",
                                    borderRadius: 7,
                                    padding: 10,
                                    marginTop: 15,
                                }}
                            >
                                <View
                                    style={{
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        flexDirection: "row",
                                    }}
                                >
                                    <Text style={{ fontSize: 16, fontWeight: 400 }}>
                                        Item Total
                                    </Text>
                                    <Text style={{ fontSize: 16, fontWeight: 400 }}>
                                        ₹{total}
                                    </Text>
                                </View>

                                <View
                                    style={{
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        flexDirection: "row",
                                    }}
                                >
                                    <Text style={{ fontSize: 16, fontWeight: 400 }}>
                                        Delivery Fee
                                    </Text>
                                    <Text
                                        style={{
                                            fontSize: 16,
                                            fontWeight: "bold",
                                            color: "#FF4500",
                                        }}
                                    >
                                        ON DELIVERY
                                    </Text>
                                </View>



                                <Text
                                    style={{
                                        borderColor: "gray",
                                        borderWidth: 0.5,
                                        height: 1,
                                        marginTop: 10,
                                    }}
                                ></Text>

                                <View
                                    style={{
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        flexDirection: "row",
                                        marginTop: 10,
                                    }}
                                >
                                    <Text style={{ fontSize: 16, fontWeight: 400 }}>
                                        Delivey Tip
                                    </Text>
                                    <Text
                                        style={{
                                            fontSize: 16,
                                            fontWeight: 500,
                                            color: "#FF4500",
                                            fontWeight: "bold",
                                        }}
                                    >
                                        ADD TIP
                                    </Text>
                                </View>

                                <View
                                    style={{
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        flexDirection: "row",
                                    }}
                                >
                                    <Text style={{ fontSize: 16, fontWeight: 400 }}>
                                        Taxex & Charges
                                    </Text>
                                    <Text
                                        style={{
                                            fontSize: 16,
                                            fontWeight: "bold",
                                            color: "#FF4500",
                                        }}
                                    >
                                        NIL
                                    </Text>
                                </View>

                                <Text
                                    style={{
                                        borderColor: "gray",
                                        borderWidth: 0.5,
                                        height: 1,
                                        marginTop: 10,
                                    }}
                                ></Text>

                                <View
                                    style={{
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        flexDirection: "row",
                                        marginTop: 8,
                                    }}
                                >
                                    <Text
                                        style={{ fontSize: 18, fontWeight: "bold", color: "black" }}
                                    >
                                        To Pay
                                    </Text>
                                    <Text style={{ fontSize: 18, fontWeight: "bold" }}>
                                        ₹{total}
                                    </Text>
                                </View>
                                <View
                                    className="text-center mt-3"
                                >
                                    <Text
                                        className={`text-center underline ${isdailymilkuser ? "text-green-600" : "text-blue-600"} font-semibold`}
                                    >
                                        {isdailymilkuser ? "You'll Receive Your Products With the Karava paal Soon" : "Your Order Will be Delivered Soon"}
                                    </Text>

                                </View>
                            </View>
                        </View>



                        <View className="mt-5" style={{ marginHorizontal: 10 }}>
                            <Text style={{ fontSize: 16, fontWeight: "bold" }}>
                                Delivery Details
                            </Text>
                            <View
                                style={{
                                    backgroundColor: "white",
                                    borderRadius: 7,
                                    padding: 10,
                                    marginTop: 15,
                                }}
                            >
                                <Text className="text-xl underline text-center font-bold  text-red-500 mb-6 mt-5">
                                    Location Details
                                </Text>

                                {/* Address */}
                                <View className="mb-4">
                                    <Text className="font-semibold text-gray-700">Address</Text>
                                    <TextInput
                                        ref={addressRef}
                                        value={address}
                                        onChangeText={setAddress}
                                        placeholder="Enter your address"
                                        className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                        returnKeyType="next"
                                        onSubmitEditing={() => cityRef.current?.focus()}
                                    />
                                </View>

                                <View className="mb-4">
                                    <Text className="font-semibold text-gray-700">City</Text>
                                    <TextInput
                                        ref={cityRef}
                                        value={city}
                                        onChangeText={setCity}
                                        placeholder="Enter your city"
                                        className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                        returnKeyType="next"
                                        onSubmitEditing={() => stateRef.current?.focus()}
                                    />
                                </View>

                                <View className="mb-4">
                                    <Text className="font-semibold text-gray-700">State</Text>
                                    <TextInput
                                        ref={stateRef}
                                        value={state}
                                        onChangeText={setState}
                                        placeholder="Enter your state"
                                        className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                        returnKeyType="next"
                                        onSubmitEditing={() => postalCodeRef.current?.focus()}
                                    />
                                </View>

                                <View className="mb-4">
                                    <Text className="font-semibold text-gray-700">
                                        Postal Code
                                    </Text>
                                    <TextInput
                                        ref={postalCodeRef}
                                        value={postalcode}
                                        onChangeText={setPostalcode}
                                        placeholder="Enter your postal code"
                                        keyboardType="number-pad"
                                        className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                        returnKeyType="next"
                                        onSubmitEditing={() => usernameRef.current?.focus()}
                                    />
                                </View>

                                {latitude && longitude ? (
                                    <>
                                        <View className="mb-4">
                                            <Text className="font-semibold text-gray-700">
                                                Latitude
                                            </Text>
                                            <TextInput
                                                editable={false}
                                                value={latitude ? latitude.toString() : ""}
                                                onChangeText={setLatitude}
                                                placeholder="Enter your Latitude"
                                                className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                            />
                                        </View>

                                        <View className="mb-4">
                                            <Text className="font-semibold text-gray-700">
                                                Longitude
                                            </Text>
                                            <TextInput
                                                editable={false}
                                                value={longitude ? longitude.toString() : ""}
                                                onChangeText={setLongitude}
                                                placeholder="Enter your Longitude"
                                                className="border border-gray-300 rounded-lg p-3 mt-2 text-lg"
                                            />
                                        </View>
                                    </>
                                ) : null}
                                {latitude && longitude ? null : (
                                    <View className="mb-6">
                                        <TouchableOpacity
                                            onPress={ForceGetLocation}
                                            //className="flex-row items-center justify-center space-x-2"
                                            className="bg-orange-400 py-3 rounded-lg "
                                        >
                                            <Text className="text-white text-center text-xl font-semibold">
                                                Fetch Current Location
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </View>
                        </View>
                    </>
                ) : (
                    <View
                        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
                    >
                        <Text
                            style={{ textAlign: "center", fontSize: 16, fontWeight: 600 }}
                        >
                            Your Cart is Empty!
                        </Text>
                    </View>
                )}

                <View className="h-11"></View>
            </ScrollView>

            {total === 0 ? null : (
                <View>
                    <Pressable
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            backgroundColor: "white",
                            marginBottom: 0,
                            padding: 20,
                        }}
                    >
                        <View style={{}}>
                            <Text style={{ fontSize: 15, fontWeight: 600 }}>₹{total}</Text>
                            <Text style={{ fontSize: 14, color: "#00A877" }}>
                                View Detailed Bill
                            </Text>
                        </View>

                        <Pressable
                            onPress={() => {
                                ProceeedToPay();
                            }}
                            style={{
                                backgroundColor: "#00A877",
                                borderRadius: 6,
                                padding: 14,
                                width: 160,
                            }}
                        >
                            <Text
                                style={{
                                    textAlign: "center",
                                    color: "white",
                                    fontWeight: 400,
                                    fontSize: 16,
                                }}
                            >
                                Proceed To Pay
                            </Text>
                        </Pressable>
                    </Pressable>
                </View>
            )}
        </>
    );
};

export default ViewCartScreen;

const styles = StyleSheet.create({});
