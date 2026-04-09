import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { apiClient } from '@/lib/api';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import { format, addDays, isBefore, startOfDay } from 'date-fns';

interface TimeSlot {
  date: string;
  time: string;
  available: boolean;
}

interface DateTimePickerProps {
  businessId?: string; // Formerly retailerId
  retailerId?: string; // Legacy support
  durationMinutes: number;
  onSelect: (date: string, time: string) => void;
  selectedDate?: string;
  selectedTime?: string;
}

export function MobileDateTimePicker({
  businessId,
  retailerId,
  durationMinutes,
  onSelect,
  selectedDate,
  selectedTime,
}: DateTimePickerProps) {
  const id = businessId || retailerId || ''; // Support both for backward compatibility
  const [selectedDateState, setSelectedDateState] = useState<Date>(
    selectedDate ? new Date(selectedDate) : new Date()
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync internal state with props
  useEffect(() => {
    if (selectedDate) {
      const date = new Date(selectedDate);
      setSelectedDateState(date);
    }
  }, [selectedDate]);

  // Load available slots when date is selected
  useEffect(() => {
    if (selectedDateState) {
      loadAvailableSlots();
    } else {
      setAvailableSlots([]);
    }
  }, [selectedDateState, id, durationMinutes]);

  const loadAvailableSlots = async () => {
    if (!selectedDateState || !id) return;

    setLoadingSlots(true);
    setError(null);

    try {
      const startDate = format(selectedDateState, 'yyyy-MM-dd');
      const endDate = format(addDays(selectedDateState, 7), 'yyyy-MM-dd');

      const response = await apiClient.get<TimeSlot[]>(
        `/businesses/${id}/availability?startDate=${startDate}&endDate=${endDate}&durationMinutes=${durationMinutes}&slotIntervalMinutes=30`
      );

      if (response.success && response.data) {
        // Filter slots for selected date
        const dateStr = format(selectedDateState, 'yyyy-MM-dd');
        const slotsForDate = response.data.filter(
          (slot) => slot.date === dateStr && slot.available
        );
        setAvailableSlots(slotsForDate);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load available time slots');
      setAvailableSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleDateChange = (event: any, date?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (date) {
      setSelectedDateState(date);
      onSelect(format(date, 'yyyy-MM-dd'), '');
    }
  };

  const handleTimeSelect = (time: string) => {
    if (selectedDateState) {
      onSelect(format(selectedDateState, 'yyyy-MM-dd'), time);
    }
  };

  const minDate = startOfDay(new Date());

  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Select Date</Text>
        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => setShowDatePicker(true)}
        >
          <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
          <Text style={styles.dateButtonText}>
            {selectedDateState
              ? format(selectedDateState, 'EEEE, MMMM d, yyyy')
              : 'Select date'}
          </Text>
          <Ionicons name="chevron-forward" size={20} color={Colors.mutedForeground} />
        </TouchableOpacity>

        {Platform.OS === 'ios' && showDatePicker && (
          <Modal
            visible={showDatePicker}
            transparent
            animationType="slide"
            onRequestClose={() => setShowDatePicker(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Select Date</Text>
                  <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                    <Text style={styles.modalClose}>Done</Text>
                  </TouchableOpacity>
                </View>
                <DateTimePicker
                  value={selectedDateState}
                  mode="date"
                  display="spinner"
                  themeVariant="light"
                  textColor="black"                
                  onChange={handleDateChange}
                  minimumDate={minDate}
                />
              </View>
            </View>
          </Modal>
        )}

        {Platform.OS === 'android' && showDatePicker && (
          <DateTimePicker
            value={selectedDateState}
            mode="date"
            display="default"
            onChange={handleDateChange}
            minimumDate={minDate}
          />
        )}
      </View>

      {selectedDateState && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Time</Text>
          {loadingSlots ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.loadingText}>Loading available times...</Text>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : availableSlots.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                No available time slots for this date.
              </Text>
              <Text style={[styles.emptyText, { marginTop: Spacing.xs, fontSize: Typography.sizes.xs }]}>
                This may be because the business hasn't set up their availability schedule, all slots are booked, or this date is blocked. Please select another date or contact the business.
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.timeSlotsContainer}
            >
              {availableSlots.map((slot) => (
                <TouchableOpacity
                  key={slot.time}
                  style={[
                    styles.timeSlot,
                    selectedTime === slot.time && styles.timeSlotSelected,
                  ]}
                  onPress={() => handleTimeSelect(slot.time)}
                  disabled={!slot.available}
                >
                  <Text
                    style={[
                      styles.timeSlotText,
                      selectedTime === slot.time && styles.timeSlotTextSelected,
                    ]}
                  >
                    {slot.time}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      )}

      {selectedDateState && selectedTime && (
        <View style={styles.selectedContainer}>
          <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
          <View style={styles.selectedInfo}>
            <Text style={styles.selectedLabel}>Selected booking:</Text>
            <Text style={styles.selectedText}>
              {format(selectedDateState, 'EEEE, MMMM d, yyyy')} at {selectedTime}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  dateButtonText: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  modalClose: {
    fontSize: Typography.sizes.base,
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  loadingText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  errorContainer: {
    padding: Spacing.md,
    backgroundColor: Colors.destructive + '20',
    borderRadius: BorderRadius.md,
  },
  errorText: {
    fontSize: Typography.sizes.sm,
    color: Colors.destructive,
  },
  emptyContainer: {
    padding: Spacing.md,
  },
  emptyText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  timeSlotsContainer: {
    marginVertical: Spacing.xs,
  },
  timeSlot: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    marginRight: Spacing.sm,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
  },
  timeSlotSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  timeSlotText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  timeSlotTextSelected: {
    color: Colors.primaryForeground,
  },
  selectedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.success + '20',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.success,
  },
  selectedInfo: {
    flex: 1,
  },
  selectedLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.success,
    marginBottom: Spacing.xs,
  },
  selectedText: {
    fontSize: Typography.sizes.sm,
    color: Colors.success,
  },
});

