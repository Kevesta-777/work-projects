import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, StyleSheet, Platform, Text } from 'react-native';
import { Spacing, BorderRadius } from '@/constants/colors';

interface BusinessMapViewProps {
  latitude: number;
  longitude: number;
  title?: string;
  height?: number;
  style?: object;
}

/**
 * Error boundary so a MapView crash (e.g. missing Google Maps API key on Android) does not crash the whole app.
 */
class MapErrorBoundary extends Component<
  { children: ReactNode; fallbackHeight?: number },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('BusinessMapView error (map not shown):', error?.message || error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={[styles.container, styles.fallback, { height: this.props.fallbackHeight ?? 160 }]}>
          <Text style={styles.fallbackText}>Map unavailable</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

/**
 * In-app MapView showing a single marker (no external URLs).
 * Uses Apple Maps on iOS and Google Maps on Android (via react-native-maps).
 * On Android, requires EXPO_PUBLIC_GOOGLE_MAPS_API_KEY in app.config.js / native build.
 * If the key is missing or the map fails, we show "Map unavailable" instead of crashing.
 */
export function BusinessMapView({
  latitude,
  longitude,
  title,
  height = 200,
  style,
}: BusinessMapViewProps) {
  const lat = typeof latitude === 'number' ? latitude : Number(latitude);
  const lng = typeof longitude === 'number' ? longitude : Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  // On Android, react-native-maps requires a Google Maps API key in native config.
  // If the key is not set, MapView often crashes on mount. Skip rendering the native map so the app doesn't crash.
  const mapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim?.();
  if (Platform.OS === 'android' && !mapsApiKey) {
    return (
      <View style={[styles.container, styles.fallback, { height }, style]}>
        <Text style={styles.fallbackText}>Map unavailable</Text>
      </View>
    );
  }

  try {
    const MapView = require('react-native-maps').default;
    const Marker = require('react-native-maps').Marker;

    return (
      <MapErrorBoundary fallbackHeight={height}>
        <View style={[styles.container, { height }, style]}>
          <MapView
            style={styles.map}
            initialRegion={{
              latitude: lat,
              longitude: lng,
              latitudeDelta: 0.008,
              longitudeDelta: 0.008,
            }}
            scrollEnabled={true}
            zoomEnabled={true}
            pitchEnabled={false}
            rotateEnabled={false}
          >
            <Marker
              coordinate={{ latitude: lat, longitude: lng }}
              title={title || 'Business location'}
            />
          </MapView>
        </View>
      </MapErrorBoundary>
    );
  } catch (e) {
    return (
      <View style={[styles.container, styles.fallback, { height }, style]}>
        <Text style={styles.fallbackText}>Map unavailable</Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
    ...(Platform.OS === 'android' && { elevation: 2 }),
  },
  map: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    backgroundColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: {
    fontSize: 14,
    color: '#666',
  },
});
