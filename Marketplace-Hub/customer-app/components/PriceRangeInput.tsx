import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';

interface PriceRangeInputProps {
  min: number;
  max: number;
  values: [number, number];
  onValuesChange: (values: [number, number]) => void;
}

export default function PriceRangeInput({
  min,
  max,
  values,
  onValuesChange,
}: PriceRangeInputProps) {
  const [minValue, setMinValue] = useState(values[0].toString());
  const [maxValue, setMaxValue] = useState(values[1].toString());

  // Update local state when values prop changes
  useEffect(() => {
    setMinValue(values[0].toString());
    setMaxValue(values[1].toString());
  }, [values]);

  const handleMinChange = (text: string) => {
    setMinValue(text);
    // Allow empty text while typing - don't update parent yet
    if (text === '' || text === '.' || text === '-') {
      return;
    }
    const numValue = parseFloat(text);
    if (!isNaN(numValue) && text !== '') {
      const clampedValue = Math.max(min, Math.min(numValue, max));
      const currentMax = parseFloat(maxValue) || values[1];
      if (clampedValue <= currentMax) {
        onValuesChange([clampedValue, currentMax]);
      } else {
        // If min is greater than max, update both
        onValuesChange([clampedValue, clampedValue]);
      }
    }
  };

  const handleMaxChange = (text: string) => {
    setMaxValue(text);
    // Allow empty text while typing - don't update parent yet
    if (text === '' || text === '.' || text === '-') {
      return;
    }
    const numValue = parseFloat(text);
    if (!isNaN(numValue) && text !== '') {
      const clampedValue = Math.min(max, Math.max(numValue, min));
      const currentMin = parseFloat(minValue) || values[0];
      if (clampedValue >= currentMin) {
        onValuesChange([currentMin, clampedValue]);
      } else {
        // If max is less than min, update both
        onValuesChange([clampedValue, clampedValue]);
      }
    }
  };

  const handleMinBlur = () => {
    // If empty, use current min from values
    if (minValue === '' || minValue === '.' || minValue === '-') {
      setMinValue(values[0].toString());
      return;
    }
    
    const numValue = parseFloat(minValue);
    if (isNaN(numValue)) {
      setMinValue(values[0].toString());
      return;
    }
    
    const clampedValue = Math.max(min, Math.min(numValue, max));
    const currentMax = parseFloat(maxValue) || values[1];
    
    if (clampedValue > currentMax) {
      // Min can't be greater than max, set both to the clamped value
      setMinValue(clampedValue.toString());
      setMaxValue(clampedValue.toString());
      onValuesChange([clampedValue, clampedValue]);
    } else {
      setMinValue(clampedValue.toString());
      onValuesChange([clampedValue, currentMax]);
    }
  };

  const handleMaxBlur = () => {
    // If empty, use current max from values
    if (maxValue === '' || maxValue === '.' || maxValue === '-') {
      setMaxValue(values[1].toString());
      return;
    }
    
    const numValue = parseFloat(maxValue);
    if (isNaN(numValue)) {
      setMaxValue(values[1].toString());
      return;
    }
    
    const clampedValue = Math.min(max, Math.max(numValue, min));
    const currentMin = parseFloat(minValue) || values[0];
    
    if (clampedValue < currentMin) {
      // Max can't be less than min, set both to the clamped value
      setMaxValue(clampedValue.toString());
      setMinValue(clampedValue.toString());
      onValuesChange([clampedValue, clampedValue]);
    } else {
      setMaxValue(clampedValue.toString());
      onValuesChange([currentMin, clampedValue]);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.inputsContainer}>
        <View style={styles.inputWrapper}>
          <Text style={styles.label}>Min (£)</Text>
          <TextInput
            style={styles.input}
            value={minValue}
            onChangeText={handleMinChange}
            onBlur={handleMinBlur}
            keyboardType="decimal-pad"
            placeholder={min.toString()}
            placeholderTextColor={Colors.mutedForeground}
          />
        </View>
        <View style={styles.separator}>
          <Text style={styles.separatorText}>to</Text>
        </View>
        <View style={styles.inputWrapper}>
          <Text style={styles.label}>Max (£)</Text>
          <TextInput
            style={styles.input}
            value={maxValue}
            onChangeText={handleMaxChange}
            onBlur={handleMaxBlur}
            keyboardType="decimal-pad"
            placeholder={max.toString()}
            placeholderTextColor={Colors.mutedForeground}
          />
        </View>
      </View>
      <Text style={styles.hint}>
        Range: £{min} - £{max}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  inputsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.md,
  },
  inputWrapper: {
    flex: 1,
  },
  label: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xs,
  },
  input: {
    backgroundColor: Colors.input,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  separator: {
    paddingBottom: Spacing.sm,
    justifyContent: 'center',
  },
  separatorText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    fontWeight: Typography.weights.medium,
  },
  hint: {
    fontSize: Typography.sizes.xs,
    color: Colors.mutedForeground,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
});

