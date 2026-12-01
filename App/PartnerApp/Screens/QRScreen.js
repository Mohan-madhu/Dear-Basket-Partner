// QRScanner.jsx
import React, { useState, useEffect, useRef } from "react";
import {
    View,
    Text,
    StyleSheet,
    Dimensions,
    TouchableOpacity,
    StatusBar,
    Alert,
    Linking,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    Easing,
    interpolate,
    Extrapolate,
    withSequence,
    withDelay,
} from "react-native-reanimated";

const { width, height } = Dimensions.get("window");
const SCAN_BOX_SIZE = Math.min(width * 0.75, 280);

export default function QRScanner({ navigation }) {
    const [permission, requestPermission] = useCameraPermissions();
    const [scanned, setScanned] = useState(false);

    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', () => {
            setScanned(false);
            cornerOpacity.value = 1;
            successCheckmark.value = 0;
        });
        return unsubscribe;
    }, [navigation]);

    const scanLineY = useSharedValue(0);
    const borderScale = useSharedValue(1);
    const cornerOpacity = useSharedValue(1);
    const successCheckmark = useSharedValue(0);

    const cameraRef = useRef(null);

    useEffect(() => {
        if (permission?.granted) {
            startAnimations();
        }
    }, [permission]);

    const startAnimations = () => {
        scanLineY.value = withRepeat(
            withTiming(SCAN_BOX_SIZE - 6, {
                duration: 2200,
                easing: Easing.inOut(Easing.ease),
            }),
            -1,
            true
        );

        borderScale.value = withRepeat(
            withSequence(
                withTiming(1.02, { duration: 1500 }),
                withTiming(1, { duration: 1500 })
            ),
            -1,
            true
        );
    };

    const scanLineStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: scanLineY.value }],
        opacity: interpolate(
            scanLineY.value,
            [0, SCAN_BOX_SIZE / 2, SCAN_BOX_SIZE],
            [0.6, 1, 0.6],
            Extrapolate.CLAMP
        ),
    }));

    const borderScaleStyle = useAnimatedStyle(() => ({
        transform: [{ scale: borderScale.value }],
    }));

    const cornerStyle = useAnimatedStyle(() => ({
        opacity: cornerOpacity.value,
    }));

    const checkmarkStyle = useAnimatedStyle(() => ({
        opacity: successCheckmark.value,
        transform: [{ scale: successCheckmark.value }],
    }));

    const handleBarcodeScanned = ({ type, data }) => {
        const value = String(data || '').trim();
        if (scanned) return;

        // Customer QR codes contain only a Dear Basket user id. Never pass
        // arbitrary URLs or untrusted text into an API path.
        if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(value)) {
            Alert.alert('Invalid QR code', 'Please scan a valid Dear Basket customer QR code.');
            return;
        }

        console.log("Scanned QR Code:", value);

        setScanned(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // Success animation sequence
        cornerOpacity.value = withTiming(0, { duration: 300 });
        scanLineY.value = withTiming(SCAN_BOX_SIZE / 2, { duration: 300 });
        successCheckmark.value = withSequence(
            withDelay(300, withTiming(1, { duration: 400 }))
        );

        // Navigate after animation
        setTimeout(() => {
            navigation.navigate('QRUserOrders', {
                qrData: value,
                scanneduser: value
            });
        }, 1200);
    };

    if (!permission) {
        return (
            <View style={styles.center}>
                <Text style={styles.text}>Checking permissions...</Text>
            </View>
        );
    }

    if (!permission.granted) {
        return (
            <View style={styles.permissionContainer}>
                <LinearGradient
                    colors={["#667eea", "#764ba2"]}
                    style={StyleSheet.absoluteFill}
                />
                <View style={styles.permissionContent}>
                    <Ionicons name="camera" size={64} color="#fff" style={styles.permissionIcon} />
                    <Text style={styles.permissionTitle}>Camera Access Required</Text>
                    <Text style={styles.permissionText}>
                        To scan QR codes, we need access to your camera. This will not be shared with anyone.
                    </Text>
                    <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
                        <Text style={styles.permissionButtonText}>Grant Camera Access</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.permissionButton, { marginTop: 12, backgroundColor: 'rgba(255,255,255,0.18)' }]}
                        onPress={() => Linking.openSettings().catch(() => Alert.alert('Settings unavailable', 'Please enable camera access in system settings.'))}
                    >
                        <Text style={styles.permissionButtonText}>Open Settings</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={{ marginTop: 18, padding: 8 }} onPress={() => navigation.goBack()}>
                        <Text style={styles.permissionButtonText}>Go Back</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

            <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            />

            <LinearGradient
                colors={["rgba(0,0,0,0.3)", "rgba(0,0,0,0.7)"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <Ionicons name="chevron-back" size={28} color="#fff" />
                </TouchableOpacity>
                <Text style={styles.headerText}>Scan QR Code</Text>
                <View style={styles.headerPlaceholder} />
            </View>

            {/* Scanner Frame */}
            <View style={styles.frameContainer}>
                <Animated.View style={[styles.frame, borderScaleStyle]}>
                    {/* Scan Line */}
                    {!scanned && (
                        <Animated.View style={[styles.scanLine, scanLineStyle]} />
                    )}

                    {/* Success Checkmark */}
                    <Animated.View style={[styles.successCheckmark, checkmarkStyle]}>
                        <Ionicons name="checkmark-circle" size={80} color="#10b981" />
                    </Animated.View>

                    {/* Animated Corners */}
                    <Animated.View style={[styles.corner, styles.topLeft, cornerStyle]} />
                    <Animated.View style={[styles.corner, styles.topRight, cornerStyle]} />
                    <Animated.View style={[styles.corner, styles.bottomLeft, cornerStyle]} />
                    <Animated.View style={[styles.corner, styles.bottomRight, cornerStyle]} />
                </Animated.View>

                <Text style={styles.instruction}>
                    Position the QR code within the frame to scan
                </Text>

                {/* Manual Input Option */}
                <TouchableOpacity
                    style={styles.manualInput}
                    onPress={() => navigation.navigate('ManualInput')}
                >
                    <Text style={styles.manualInputText}>Enter code manually</Text>
                </TouchableOpacity>
            </View>

            {/* Footer */}
            <View style={styles.footer}>
                <Text style={styles.footerText}>
                    Scan any QR code to get started
                </Text>
            </View>
        </View>
    );
}

// Scan Result Page Component
function ScanResult({ route, navigation }) {
    const { qrData } = route.params;

    return (
        <View style={styles.resultContainer}>
            <LinearGradient
                colors={["#667eea", "#764ba2"]}
                style={StyleSheet.absoluteFill}
            />

            <StatusBar barStyle="light-content" />

            <View style={styles.resultHeader}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <Ionicons name="chevron-back" size={28} color="#fff" />
                </TouchableOpacity>
                <Text style={styles.resultTitle}>Scan Result</Text>
                <View style={styles.headerPlaceholder} />
            </View>

            <View style={styles.resultContent}>
                <View style={styles.successIcon}>
                    <Ionicons name="checkmark-circle" size={80} color="#10b981" />
                </View>

                <Text style={styles.successText}>QR Code Scanned Successfully!</Text>

                <View style={styles.dataContainer}>
                    <Text style={styles.dataLabel}>Scanned Data:</Text>
                    <View style={styles.dataBox}>
                        <Text style={styles.dataText}>{qrData}</Text>
                    </View>
                </View>

                <View style={styles.actionButtons}>
                    <TouchableOpacity
                        style={[styles.actionButton, styles.primaryButton]}
                        onPress={() => navigation.navigate('Home')}
                    >
                        <Text style={styles.primaryButtonText}>Go Home</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionButton, styles.secondaryButton]}
                        onPress={() => navigation.navigate('QRScanner')}
                    >
                        <Text style={styles.secondaryButtonText}>Scan Another</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: "#000",
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#000"
    },
    text: {
        color: "#fff",
        fontSize: 16
    },

    // Permission Screen Styles
    permissionContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    permissionContent: {
        alignItems: "center",
        paddingHorizontal: 40,
    },
    permissionIcon: {
        marginBottom: 24,
    },
    permissionTitle: {
        color: "#fff",
        fontSize: 24,
        fontWeight: "bold",
        marginBottom: 12,
        textAlign: "center",
    },
    permissionText: {
        color: "rgba(255,255,255,0.8)",
        fontSize: 16,
        textAlign: "center",
        lineHeight: 22,
        marginBottom: 32,
    },
    permissionButton: {
        backgroundColor: "rgba(255,255,255,0.2)",
        paddingVertical: 14,
        paddingHorizontal: 32,
        borderRadius: 25,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.3)",
    },
    permissionButtonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },

    // Scanner Styles
    header: {
        position: "absolute",
        top: 60,
        width: "100%",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 20,
        zIndex: 10,
    },
    backButton: {
        padding: 4,
    },
    headerText: {
        color: "#fff",
        fontSize: 20,
        fontWeight: "700",
        textAlign: "center",
    },
    headerPlaceholder: {
        width: 36,
    },
    frameContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingBottom: 100,
    },
    frame: {
        width: SCAN_BOX_SIZE,
        height: SCAN_BOX_SIZE,
        borderWidth: 2,
        borderRadius: 20,
        borderColor: "rgba(59, 130, 246, 0.8)",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(0,0,0,0.1)",
        overflow: "hidden",
    },
    scanLine: {
        position: "absolute",
        left: 6,
        right: 6,
        height: 3,
        backgroundColor: "#3b82f6",
        borderRadius: 999,
        shadowColor: "#3b82f6",
        shadowOpacity: 0.8,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 0 },
    },
    corner: {
        position: "absolute",
        width: 24,
        height: 24,
        borderColor: "#3b82f6",
    },
    topLeft: {
        top: -2,
        left: -2,
        borderTopWidth: 3,
        borderLeftWidth: 3,
        borderTopLeftRadius: 8
    },
    topRight: {
        top: -2,
        right: -2,
        borderTopWidth: 3,
        borderRightWidth: 3,
        borderTopRightRadius: 8
    },
    bottomLeft: {
        bottom: -2,
        left: -2,
        borderBottomWidth: 3,
        borderLeftWidth: 3,
        borderBottomLeftRadius: 8,
    },
    bottomRight: {
        bottom: -2,
        right: -2,
        borderBottomWidth: 3,
        borderRightWidth: 3,
        borderBottomRightRadius: 8,
    },
    successCheckmark: {
        position: "absolute",
        alignItems: "center",
        justifyContent: "center",
    },
    instruction: {
        color: "rgba(255,255,255,0.9)",
        textAlign: "center",
        marginTop: 32,
        fontSize: 16,
        fontWeight: "500",
        paddingHorizontal: 40,
        lineHeight: 22,
    },
    manualInput: {
        marginTop: 24,
        paddingVertical: 12,
        paddingHorizontal: 24,
    },
    manualInputText: {
        color: "#3b82f6",
        fontSize: 16,
        fontWeight: "600",
    },
    footer: {
        position: "absolute",
        bottom: 40,
        alignItems: "center",
        width: "100%",
    },
    footerText: {
        color: "rgba(255,255,255,0.6)",
        fontSize: 14,
    },

    // Result Screen Styles
    resultContainer: {
        flex: 1,
    },
    resultHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingTop: 60,
        paddingBottom: 20,
    },
    resultTitle: {
        color: "#fff",
        fontSize: 20,
        fontWeight: "700",
    },
    resultContent: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 24,
    },
    successIcon: {
        marginBottom: 24,
    },
    successText: {
        color: "#fff",
        fontSize: 24,
        fontWeight: "bold",
        textAlign: "center",
        marginBottom: 40,
    },
    dataContainer: {
        width: "100%",
        marginBottom: 40,
    },
    dataLabel: {
        color: "rgba(255,255,255,0.8)",
        fontSize: 16,
        marginBottom: 12,
        fontWeight: "600",
    },
    dataBox: {
        backgroundColor: "rgba(255,255,255,0.1)",
        padding: 20,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.2)",
    },
    dataText: {
        color: "#fff",
        fontSize: 16,
        lineHeight: 22,
        textAlign: "center",
    },
    actionButtons: {
        width: "100%",
        gap: 12,
    },
    actionButton: {
        paddingVertical: 16,
        borderRadius: 16,
        alignItems: "center",
    },
    primaryButton: {
        backgroundColor: "#10b981",
    },
    secondaryButton: {
        backgroundColor: "rgba(255,255,255,0.2)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.3)",
    },
    primaryButtonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },
    secondaryButtonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },
});

export { ScanResult };
