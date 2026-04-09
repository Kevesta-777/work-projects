import React, { useRef, useCallback, useState, useEffect } from 'react';
import { View, StyleSheet, PanResponder, Animated, LayoutChangeEvent } from 'react-native';
import { Colors, Spacing, BorderRadius } from '@/constants/colors';

interface DualRangeSliderProps {
  min: number;
  max: number;
  values: [number, number];
  onValuesChange: (values: [number, number]) => void;
  step?: number;
}

export default function DualRangeSlider({
  min,
  max,
  values,
  onValuesChange,
  step = 1,
}: DualRangeSliderProps) {
  const [minValue, maxValue] = values;
  const [trackWidth, setTrackWidth] = useState(300);
  const [minPos, setMinPos] = useState(0);
  const [maxPos, setMaxPos] = useState(0);
  
  const minPosition = useRef(new Animated.Value(0)).current;
  const maxPosition = useRef(new Animated.Value(0)).current;

  const valueToPosition = useCallback((value: number) => {
    return ((value - min) / (max - min)) * trackWidth;
  }, [min, max, trackWidth]);

  const positionToValue = useCallback((position: number) => {
    return min + Math.round((position / trackWidth) * (max - min) / step) * step;
  }, [min, max, step, trackWidth]);

  useEffect(() => {
    const newMinPos = valueToPosition(minValue);
    const newMaxPos = valueToPosition(maxValue);
    setMinPos(newMinPos);
    setMaxPos(newMaxPos);
    minPosition.setValue(newMinPos);
    maxPosition.setValue(newMaxPos);
  }, [minValue, maxValue, valueToPosition, minPosition, maxPosition]);

  const updateValues = useCallback((newMin: number, newMax: number) => {
    const clampedMin = Math.max(min, Math.min(newMin, newMax - step));
    const clampedMax = Math.min(max, Math.max(newMax, newMin + step));
    onValuesChange([clampedMin, clampedMax]);
  }, [min, max, step, onValuesChange]);

  const panResponderMin = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        minPosition.setOffset(minPos);
        minPosition.setValue(0);
      },
      onPanResponderMove: (_, gestureState) => {
        const newPosition = Math.max(0, Math.min(minPos + gestureState.dx, maxPos - 20));
        minPosition.setValue(newPosition - minPos);
      },
      onPanResponderRelease: (_, gestureState) => {
        minPosition.flattenOffset();
        const finalPosition = Math.max(0, Math.min(minPos + gestureState.dx, maxPos - 20));
        const newMin = positionToValue(finalPosition);
        setMinPos(finalPosition);
        updateValues(newMin, maxValue);
      },
    })
  ).current;

  const panResponderMax = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        maxPosition.setOffset(maxPos);
        maxPosition.setValue(0);
      },
      onPanResponderMove: (_, gestureState) => {
        const newPosition = Math.max(minPos + 20, Math.min(maxPos + gestureState.dx, trackWidth));
        maxPosition.setValue(newPosition - maxPos);
      },
      onPanResponderRelease: (_, gestureState) => {
        maxPosition.flattenOffset();
        const finalPosition = Math.max(minPos + 20, Math.min(maxPos + gestureState.dx, trackWidth));
        const newMax = positionToValue(finalPosition);
        setMaxPos(finalPosition);
        updateValues(minValue, newMax);
      },
    })
  ).current;

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width } = event.nativeEvent.layout;
    if (width > 0) {
      setTrackWidth(width);
      const newMinPos = valueToPosition(minValue);
      const newMaxPos = valueToPosition(maxValue);
      setMinPos(newMinPos);
      setMaxPos(newMaxPos);
      minPosition.setValue(newMinPos);
      maxPosition.setValue(newMaxPos);
    }
  };

  const rangeLeft = minPosition;
  const rangeWidth = Animated.subtract(maxPosition, minPosition);

  return (
    <View style={styles.container}>
      <View 
        style={styles.trackContainer}
        onLayout={handleLayout}
      >
        <View style={styles.trackBackground} />
        <Animated.View
          style={[
            styles.trackActive,
            {
              left: rangeLeft,
              width: rangeWidth,
            },
          ]}
        />
        <Animated.View
          style={[
            styles.handle,
            styles.handleMin,
            {
              transform: [{ translateX: minPosition }],
            },
          ]}
          {...panResponderMin.panHandlers}
        />
        <Animated.View
          style={[
            styles.handle,
            styles.handleMax,
            {
              transform: [{ translateX: maxPosition }],
            },
          ]}
          {...panResponderMax.panHandlers}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingVertical: Spacing.md,
  },
  trackContainer: {
    width: '100%',
    height: 20,
    position: 'relative',
    justifyContent: 'center',
  },
  trackBackground: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: Colors.border,
    borderRadius: BorderRadius.sm,
  },
  trackActive: {
    position: 'absolute',
    height: 4,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.sm,
  },
  handle: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.primaryForeground,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  handleMin: {
    marginLeft: -10,
  },
  handleMax: {
    marginLeft: -10,
  },
});
