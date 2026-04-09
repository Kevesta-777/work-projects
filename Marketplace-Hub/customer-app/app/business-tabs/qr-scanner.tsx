import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, BarcodeScanningResult, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

export default function QRScannerScreen() {
  const router = useRouter();
  const { isBusiness } = useAuth();
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
    data?: any;
  } | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
    }
  }, [isBusiness]);

  useEffect(() => {
    // Request camera permissions for image capture
    (async () => {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        // Permission not granted, but we can still use image picker
      }
    })();
  }, []);

  const verifyQRData = async (data: string) => {
    if (verifying) return;

    setScanning(false);
    setVerifying(true);
    setResult(null);
    setSelectedImage(null);

    try {
      let qrData;
      try {
        qrData = JSON.parse(data);
      } catch {
        qrData = { orderId: data }; // Fallback for simple order ID
      }

      const response = await apiClient.post<{ id: string; customerName?: string }>('/orders/verify-qr', { qrData });

      const responseData = response.data as { id: string; customerName?: string } | undefined;

      setResult({
        success: response.success,
        message: response.message || (response.success ? 'Order verified successfully' : 'Verification failed'),
        data: responseData,
      });

      if (response.success && responseData) {
        Alert.alert(
          'Success',
          'Order verified and marked as picked up',
          [
            {
              text: 'View Order',
              onPress: () => router.push(`/business-tabs/orders/${responseData.id}`),
            },
            {
              text: 'Scan Another',
              onPress: () => {
                setResult(null);
              },
            },
          ]
        );
      } else {
        Alert.alert('Error', response.message || 'Failed to verify QR code', [
          {
            text: 'Try Again',
            onPress: () => {
              setResult(null);
            },
          },
        ]);
      }
    } catch (err: any) {
      setResult({
        success: false,
        message: err.message || 'Failed to verify QR code',
      });
      Alert.alert('Error', err.message || 'Failed to verify QR code', [
        {
          text: 'Try Again',
          onPress: () => {
            setResult(null);
          },
        },
      ]);
    } finally {
      setVerifying(false);
    }
  };

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 1,
        base64: true, // Get base64 data directly
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setSelectedImage(asset.uri);
        await scanQRFromImage(asset);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to pick image');
    }
  };

  const scanQRFromImage = async (asset: ImagePicker.ImagePickerAsset) => {
    setVerifying(true);
    setResult(null);

    try {
      if (!asset.base64) {
        throw new Error('Failed to get image data');
      }

      // Create base64 data URL
      const base64Data = `data:image/jpeg;base64,${asset.base64}`;

      // Send image to backend for QR code decoding
      const decodeResponse = await apiClient.post<{ qrData: string }>('/orders/decode-qr-image', {
        image: base64Data,
      });

      if (decodeResponse.success && decodeResponse.data && 'qrData' in decodeResponse.data) {
        await verifyQRData(decodeResponse.data.qrData);
      } else {
        Alert.alert(
          'No QR Code Found',
          'Could not find a QR code in the image. Please try another image or use the live camera scanner.',
          [
            {
              text: 'Use Live Scanner',
              onPress: () => {
                setSelectedImage(null);
                setScanning(true);
                setVerifying(false);
              },
            },
            {
              text: 'Try Another Image',
              onPress: () => {
                setSelectedImage(null);
                setVerifying(false);
              },
            },
          ]
        );
      }
    } catch (decodeError: any) {
      Alert.alert(
        'Scanning Error',
        decodeError.message || 'Failed to scan QR code from image. Please try again or use the live camera scanner.',
        [
          {
            text: 'Use Live Scanner',
            onPress: () => {
              setSelectedImage(null);
              setScanning(true);
              setVerifying(false);
            },
          },
          {
            text: 'Try Another Image',
            onPress: () => {
              setSelectedImage(null);
              setVerifying(false);
            },
          },
        ]
      );
    }
  };

  const handleBarCodeScanned = ({ data }: BarcodeScanningResult) => {
    verifyQRData(data);
  };

  return (
    <View style={styles.container}>
      {scanning && !verifying && (
        <CameraView
          style={styles.camera}
          facing="back"
          onBarcodeScanned={scanning ? handleBarCodeScanned : undefined}
          barcodeScannerSettings={{
            barcodeTypes: ['qr'],
          }}
        >
          <View style={styles.overlay}>
            <View style={styles.scanArea}>
              <View style={[styles.corner, styles.topLeft]} />
              <View style={[styles.corner, styles.topRight]} />
              <View style={[styles.corner, styles.bottomLeft]} />
              <View style={[styles.corner, styles.bottomRight]} />
            </View>
            <Text style={styles.scanHint}>Position QR code within the frame</Text>
            <TouchableOpacity
              style={styles.stopButton}
              onPress={() => setScanning(false)}
            >
              <Text style={styles.stopButtonText}>Stop Scanner</Text>
            </TouchableOpacity>
          </View>
        </CameraView>
      )}

      {!scanning && !verifying && !result && (
        <View style={styles.startContainer}>
          <Ionicons name="qr-code-outline" size={80} color={Colors.mutedForeground} />
          <Text style={styles.startTitle}>QR Code Scanner</Text>
          <Text style={styles.startText}>
            Scan a QR code or upload an image containing a QR code
          </Text>
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.liveButton}
              onPress={() => setScanning(true)}
            >
              <Ionicons name="scan" size={24} color={Colors.foreground} />
              <Text style={styles.liveButtonText}>Scan QR code</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.uploadButton}
              onPress={handlePickImage}
            >
              <Ionicons name="image" size={24} color={Colors.foreground} />
              <Text style={styles.uploadButtonText}>Upload Image</Text>
            </TouchableOpacity>
          </View>
          {selectedImage && (
            <View style={styles.imagePreview}>
              <Image source={{ uri: selectedImage }} style={styles.previewImage} />
              <Text style={styles.previewText}>Selected Image</Text>
            </View>
          )}
        </View>
      )}

      {verifying && (
        <View style={styles.verifyingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.verifyingText}>Verifying QR code...</Text>
        </View>
      )}

      {result && !verifying && (
        <View style={styles.resultContainer}>
          <Ionicons
            name={result.success ? 'checkmark-circle' : 'close-circle'}
            size={64}
            color={result.success ? Colors.success : Colors.destructive}
          />
          <Text
            style={[
              styles.resultText,
              { color: result.success ? Colors.success : Colors.destructive },
            ]}
          >
            {result.message}
          </Text>
          {result.data && (
            <View style={styles.resultDetails}>
              <Text style={styles.resultDetailText}>
                Order: {result.data.id?.substring(0, 8).toUpperCase()}
              </Text>
              {result.data.customerName && (
                <Text style={styles.resultDetailText}>
                  Customer: {result.data.customerName}
                </Text>
              )}
            </View>
          )}
          <View style={styles.resultButtons}>
            <TouchableOpacity
              style={styles.scanAgainButton}
              onPress={() => {
                setResult(null);
                setSelectedImage(null);
              }}
            >
              <Text style={styles.scanAgainButtonText}>Scan Another</Text>
            </TouchableOpacity>
            {result.success && result.data?.id && (
              <TouchableOpacity
                style={styles.viewOrderButton}
                onPress={() => router.push(`/business-tabs/orders/${result.data.id}`)}
              >
                <Text style={styles.viewOrderButtonText}>View Order</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanArea: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: Colors.primary,
    borderWidth: 3,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  topRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
  },
  scanHint: {
    color: Colors.primaryForeground,
    marginTop: Spacing.xl,
    fontSize: Typography.sizes.base,
    textAlign: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  verifyingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.md,
  },
  verifyingText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  resultContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  resultText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    textAlign: 'center',
  },
  resultDetails: {
    marginTop: Spacing.sm,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  resultDetailText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
  },
  resultButtons: {
    marginTop: Spacing.lg,
    width: '100%',
    gap: Spacing.md,
  },
  scanAgainButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  scanAgainButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  viewOrderButton: {
    backgroundColor: Colors.card,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  viewOrderButtonText: {
    color: Colors.foreground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  permissionTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  permissionText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  permissionButton: {
    marginTop: Spacing.md,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  permissionButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  startContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  startTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
  },
  startText: {
    fontSize: Typography.sizes.base,
    color: Colors.mutedForeground,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
  startButton: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  startButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  buttonContainer: {
    width: '100%',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  uploadButton: {
    backgroundColor: Colors.card,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  uploadButtonText: {
    color: Colors.foreground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  liveButton: {
    backgroundColor: 'transparent',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  liveButtonText: {
    color: Colors.mutedForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
  },
  imagePreview: {
    marginTop: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  previewImage: {
    width: 200,
    height: 200,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  previewText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  stopButton: {
    marginTop: Spacing.xl,
    backgroundColor: Colors.destructive,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  stopButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
});

