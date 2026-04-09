import { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/colors';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format, startOfDay, startOfWeek, addDays } from 'date-fns';
import { Platform } from 'react-native';

interface AvailabilitySchedule {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

interface AvailabilityBlock {
  id: string;
  block_date: string;
  start_time?: string;
  end_time?: string;
  reason?: string;
  is_all_day: boolean;
  created_at: string;
}

type SlotStatus = 'available' | 'booked' | 'blocked' | 'locked';

interface SlotGridEntry {
  date: string;
  time: string;
  status: SlotStatus;
  blockId?: string;
}

function generateHourlySlots(startTime: string, endTime: string): string[] {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startMins = sh * 60 + (sm || 0);
  const endMins = eh * 60 + (em || 0);
  const slots: string[] = [];
  for (let m = startMins; m < endMins; m += 60) {
    const h = Math.floor(m / 60);
    const min = m % 60;
    slots.push(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
  }
  return slots;
}

const DAYS_OF_WEEK = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

export default function BusinessAvailabilityScreen() {
  const router = useRouter();
  const { isBusiness } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [schedule, setSchedule] = useState<AvailabilitySchedule[]>([]);
  const [blocks, setBlocks] = useState<AvailabilityBlock[]>([]);
  const [loadingBlocks, setLoadingBlocks] = useState(false);
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [blockForm, setBlockForm] = useState({
    blockDate: new Date(),
    startTime: '',
    endTime: '',
    reason: '',
    isAllDay: false,
  });
  const [explicitSlotsByDay, setExplicitSlotsByDay] = useState<Record<number, { time: string; enabled: boolean }[]>>({});
  const [loadingExplicitSlots, setLoadingExplicitSlots] = useState(false);
  const [savingSlots, setSavingSlots] = useState(false);
  const [slotGrid, setSlotGrid] = useState<SlotGridEntry[]>([]);
  const [slotGridStart, setSlotGridStart] = useState(() => format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd'));
  const [slotGridEnd, setSlotGridEnd] = useState(() => format(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), 6), 'yyyy-MM-dd'));
  const [loadingSlotGrid, setLoadingSlotGrid] = useState(false);
  const [blockingSlot, setBlockingSlot] = useState<string | null>(null);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isBusiness) {
      router.replace('/business-auth/login');
      return;
    }
    loadSchedule();
    loadBlocks();
    loadExplicitSlots();
  }, [isBusiness]);

  useEffect(() => {
    if (slotGridStart && slotGridEnd) loadSlotGrid();
  }, [slotGridStart, slotGridEnd]);

  const loadSchedule = async () => {
    try {
      const response = await apiClient.get<AvailabilitySchedule[]>('/business/availability/schedule');
      if (response.success && response.data && Array.isArray(response.data) && response.data.length > 0) {
        // If schedule exists, ensure all 7 days are present
        const loadedSchedule = response.data;
        const scheduleMap = new Map(loadedSchedule.map((day: AvailabilitySchedule) => [day.dayOfWeek, day]));
        
        // Create complete schedule with all 7 days
        const completeSchedule = DAYS_OF_WEEK.map((day) => {
          const existingDay = scheduleMap.get(day.value);
          if (existingDay) {
            return existingDay;
          }
          // If day doesn't exist in database, default to unavailable
          return {
            dayOfWeek: day.value,
            startTime: '09:00',
            endTime: '17:00',
            isAvailable: false,
          };
        });
        setSchedule(completeSchedule);
      } else {
        // Initialize with default schedule if none exists
        const defaultSchedule = DAYS_OF_WEEK.map((day) => ({
          dayOfWeek: day.value,
          startTime: '09:00',
          endTime: '17:00',
          isAvailable: true,
        }));
        setSchedule(defaultSchedule);
      }
    } catch (err) {
      console.error('Failed to load schedule:', err);
      // Initialize with default schedule on error
      const defaultSchedule = DAYS_OF_WEEK.map((day) => ({
        dayOfWeek: day.value,
        startTime: '09:00',
        endTime: '17:00',
        isAvailable: true,
      }));
      setSchedule(defaultSchedule);
    } finally {
      setLoading(false);
    }
  };

  const loadBlocks = async () => {
    setLoadingBlocks(true);
    try {
      const response = await apiClient.get<AvailabilityBlock[]>('/business/availability/blocks');
      if (response.success && response.data) {
        setBlocks(response.data);
      }
    } catch (err) {
      console.error('Failed to load blocks:', err);
    } finally {
      setLoadingBlocks(false);
    }
  };

  const loadExplicitSlots = async () => {
    setLoadingExplicitSlots(true);
    try {
      const response = await apiClient.get<Record<number, { time: string; enabled: boolean }[]>>('/business/availability/slots');
      if (response.success && response.data) {
        setExplicitSlotsByDay(response.data);
      }
    } catch (err) {
      console.error('Failed to load explicit slots:', err);
    } finally {
      setLoadingExplicitSlots(false);
    }
  };

  const loadSlotGrid = async () => {
    setLoadingSlotGrid(true);
    try {
      const response = await apiClient.get<SlotGridEntry[]>(
        `/business/availability/slot-grid?startDate=${slotGridStart}&endDate=${slotGridEnd}&slotIntervalMinutes=60&durationMinutes=60`
      );
      if (response.success && Array.isArray(response.data)) {
        setSlotGrid(response.data);
      }
    } catch (err) {
      console.error('Failed to load slot grid:', err);
    } finally {
      setLoadingSlotGrid(false);
    }
  };

  const slotOptionsByDay = useMemo(() => {
    const out: Record<number, { time: string; enabled: boolean }[]> = {};
    for (const day of DAYS_OF_WEEK) {
      const s = schedule.find((d) => d.dayOfWeek === day.value);
      if (!s?.isAvailable || !s.startTime || !s.endTime) continue;
      const rangeSlots = generateHourlySlots(s.startTime, s.endTime);
      const explicit = explicitSlotsByDay[day.value];
      out[day.value] = rangeSlots.map((time) => {
        const ex = explicit?.find((e) => e.time === time || e.time?.slice(0, 5) === time);
        return { time, enabled: ex !== undefined ? ex.enabled : true };
      });
    }
    return out;
  }, [schedule, explicitSlotsByDay]);

  const handleSlotToggle = (dayOfWeek: number, time: string, enabled: boolean) => {
    setExplicitSlotsByDay((prev) => {
      const daySlots = prev[dayOfWeek] ?? slotOptionsByDay[dayOfWeek] ?? [];
      const next = [...daySlots];
      const i = next.findIndex((s) => s.time === time || s.time?.slice(0, 5) === time);
      if (i >= 0) next[i] = { ...next[i], time: time.slice(0, 5), enabled };
      else next.push({ time: time.slice(0, 5), enabled });
      return { ...prev, [dayOfWeek]: next };
    });
  };

  const handleSaveExplicitSlots = async () => {
    setSavingSlots(true);
    try {
      const slotsByDay: Record<string, { time: string; enabled: boolean }[]> = {};
      for (let d = 0; d <= 6; d++) {
        const arr = explicitSlotsByDay[d] ?? slotOptionsByDay[d];
        if (arr?.length) slotsByDay[String(d)] = arr.map((s) => ({ time: s.time.slice(0, 5), enabled: s.enabled }));
      }
      const response = await apiClient.put('/business/availability/slots', { slotsByDay });
      if (response.success) {
        Alert.alert('Success', 'Time slots updated. Customers will only see selected times.');
        loadExplicitSlots();
        loadSlotGrid();
      } else {
        throw new Error(response.message || 'Failed to save slots');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save slots');
    } finally {
      setSavingSlots(false);
    }
  };

  const handleBlockSlot = async (date: string, time: string) => {
    const key = `${date}-${time}`;
    setBlockingSlot(key);
    try {
      const [h, m = 0] = time.split(':').map(Number);
      const endTime = `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const response = await apiClient.post('/business/availability/blocks', {
        blockDate: date,
        startTime: time,
        endTime,
        reason: 'Blocked from app',
        isAllDay: false,
      });
      if (response.success) {
        Alert.alert('Slot blocked', `${date} at ${time} is now blocked.`);
        loadBlocks();
        loadSlotGrid();
      } else {
        throw new Error(response.message || 'Failed to block');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to block slot');
    } finally {
      setBlockingSlot(null);
    }
  };

  const handleUnblockSlot = async (blockId: string) => {
    setUnblockingId(blockId);
    try {
      const response = await apiClient.delete(`/business/availability/blocks/${blockId}`);
      if (response.success) {
        Alert.alert('Unblocked', 'Slot is available again.');
        loadBlocks();
        loadSlotGrid();
      } else {
        throw new Error(response.message || 'Failed to unblock');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to unblock');
    } finally {
      setUnblockingId(null);
    }
  };

  const handleScheduleChange = (dayOfWeek: number, field: keyof AvailabilitySchedule, value: any) => {
    setSchedule((prev) =>
      prev.map((day) =>
        day.dayOfWeek === dayOfWeek ? { ...day, [field]: value } : day
      )
    );
  };

  const handleSaveSchedule = async () => {
    setSaving(true);
    try {
      const response = await apiClient.put('/business/availability/schedule', { schedule });
      if (response.success) {
        Alert.alert('Success', 'Schedule updated successfully');
      } else {
        throw new Error(response.message || 'Failed to update schedule');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update schedule');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBlock = async () => {
    if (!blockForm.blockDate) {
      Alert.alert('Error', 'Please select a date');
      return;
    }

    setSaving(true);
    try {
      const blockDateStr = format(blockForm.blockDate, 'yyyy-MM-dd');
      const response = await apiClient.post('/business/availability/blocks', {
        blockDate: blockDateStr,
        startTime: blockForm.isAllDay ? null : blockForm.startTime || null,
        endTime: blockForm.isAllDay ? null : blockForm.endTime || null,
        reason: blockForm.reason || null,
        isAllDay: blockForm.isAllDay,
      });

      if (response.success) {
        Alert.alert('Success', 'Block added successfully');
        setShowBlockForm(false);
        setBlockForm({
          blockDate: new Date(),
          startTime: '',
          endTime: '',
          reason: '',
          isAllDay: false,
        });
        loadBlocks();
      } else {
        throw new Error(response.message || 'Failed to add block');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to add block');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBlock = async (blockId: string) => {
    Alert.alert(
      'Delete Block',
      'Are you sure you want to delete this block?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await apiClient.delete(`/business/availability/blocks/${blockId}`);
              if (response.success) {
                Alert.alert('Success', 'Block deleted successfully');
                loadBlocks();
              } else {
                throw new Error(response.message || 'Failed to delete block');
              }
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to delete block');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Availability Management</Text>
        <Text style={styles.subtitle}>
          Set your weekly schedule, choose which time slots to offer, and block dates or times. Customers only see available slots.
        </Text>
      </View>

      {/* Weekly Schedule */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="time-outline" size={24} color={Colors.primary} />
          <Text style={styles.cardTitle}>Weekly Schedule</Text>
        </View>
        <Text style={styles.cardDescription}>
          Set your regular working hours for each day of the week
        </Text>

        <View style={styles.scheduleList}>
          {schedule.map((day) => {
            const dayInfo = DAYS_OF_WEEK.find((d) => d.value === day.dayOfWeek);
            return (
              <View key={day.dayOfWeek} style={styles.scheduleItem}>
                <View style={styles.scheduleRow}>
                  <Text style={styles.dayLabel}>{dayInfo?.label}</Text>
                  <Switch
                    value={day.isAvailable}
                    onValueChange={(value) =>
                      handleScheduleChange(day.dayOfWeek, 'isAvailable', value)
                    }
                    trackColor={{ false: Colors.border, true: Colors.primary }}
                    thumbColor={Colors.background}
                  />
                </View>
                {day.isAvailable && (
                  <View style={styles.timeInputs}>
                    <View style={styles.timeInput}>
                      <Text style={styles.timeLabel}>Start</Text>
                      <TextInput
                        style={styles.input}
                        value={day.startTime}
                        onChangeText={(text) =>
                          handleScheduleChange(day.dayOfWeek, 'startTime', text)
                        }
                        placeholder="09:00"
                      />
                    </View>
                    <View style={styles.timeInput}>
                      <Text style={styles.timeLabel}>End</Text>
                      <TextInput
                        style={styles.input}
                        value={day.endTime}
                        onChangeText={(text) =>
                          handleScheduleChange(day.dayOfWeek, 'endTime', text)
                        }
                        placeholder="17:00"
                      />
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSaveSchedule}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={Colors.primaryForeground} />
          ) : (
            <Text style={styles.saveButtonText}>Save Schedule</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Specific time slots per day */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="grid-outline" size={24} color={Colors.primary} />
          <Text style={styles.cardTitle}>Specific time slots</Text>
        </View>
        <Text style={styles.cardDescription}>
          Offer only certain hours (e.g. 1pm and 4pm). Uncheck slots you don't want; customers will only see checked times.
        </Text>
        {loadingExplicitSlots ? (
          <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: Spacing.md }} />
        ) : (
          <>
            {DAYS_OF_WEEK.map((day) => {
              const opts = slotOptionsByDay[day.value];
              if (!opts?.length) return null;
              return (
                <View key={day.value} style={styles.slotDayRow}>
                  <Text style={styles.slotDayLabel}>{day.label}</Text>
                  <View style={styles.slotChipsRow}>
                    {opts.map((slot) => (
                      <TouchableOpacity
                        key={slot.time}
                        style={[
                          styles.slotChip,
                          slot.enabled && styles.slotChipEnabled,
                        ]}
                        onPress={() => handleSlotToggle(day.value, slot.time, !slot.enabled)}
                      >
                        <Text style={[styles.slotChipText, slot.enabled && styles.slotChipTextEnabled]}>
                          {slot.time}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              );
            })}
            <TouchableOpacity
              style={[styles.saveButton, savingSlots && styles.saveButtonDisabled]}
              onPress={handleSaveExplicitSlots}
              disabled={savingSlots}
            >
              {savingSlots ? (
                <ActivityIndicator color={Colors.primaryForeground} />
              ) : (
                <Text style={styles.saveButtonText}>Save time slots</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Slot grid */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="calendar-outline" size={24} color={Colors.primary} />
          <Text style={styles.cardTitle}>Slot grid – see what's booked</Text>
        </View>
        <Text style={styles.cardDescription}>
          View available, booked, and blocked slots. Block a slot (e.g. for an external appointment) so customers can't book it.
        </Text>
        <View style={styles.slotGridDateRow}>
          <TextInput
            style={styles.slotGridInput}
            value={slotGridStart}
            onChangeText={setSlotGridStart}
            placeholder="Start date"
          />
          <Text style={styles.slotGridDateSep}>–</Text>
          <TextInput
            style={styles.slotGridInput}
            value={slotGridEnd}
            onChangeText={setSlotGridEnd}
            placeholder="End date"
          />
          <TouchableOpacity style={styles.refreshButton} onPress={() => loadSlotGrid()}>
            <Ionicons name="refresh" size={18} color={Colors.primary} />
          </TouchableOpacity>
        </View>
        {loadingSlotGrid ? (
          <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: Spacing.md }} />
        ) : slotGrid.length === 0 ? (
          <Text style={styles.emptyText}>No slots in this range. Set your weekly schedule and time slots above.</Text>
        ) : (
          <View style={styles.slotGridList}>
            {slotGrid.map((row) => (
              <View key={`${row.date}-${row.time}`} style={styles.slotGridRow}>
                <Text style={styles.slotGridCell}>{row.date}</Text>
                <Text style={styles.slotGridCell}>{row.time}</Text>
                <Text
                  style={[
                    styles.slotGridCell,
                    row.status === 'available' && styles.slotStatusAvailable,
                    row.status === 'booked' && styles.slotStatusBooked,
                    row.status === 'blocked' && styles.slotStatusBlocked,
                    row.status === 'locked' && styles.slotStatusLocked,
                  ]}
                >
                  {row.status === 'available' && 'Available'}
                  {row.status === 'booked' && 'Booked'}
                  {row.status === 'blocked' && 'Blocked'}
                  {row.status === 'locked' && 'Locked'}
                </Text>
                <View style={styles.slotGridAction}>
                  {row.status === 'available' && (
                    <TouchableOpacity
                      style={styles.blockSlotButton}
                      disabled={blockingSlot === `${row.date}-${row.time}`}
                      onPress={() => handleBlockSlot(row.date, row.time)}
                    >
                      {blockingSlot === `${row.date}-${row.time}` ? (
                        <ActivityIndicator size="small" color={Colors.primary} />
                      ) : (
                        <Text style={styles.blockSlotButtonText}>Block</Text>
                      )}
                    </TouchableOpacity>
                  )}
                  {row.status === 'blocked' && row.blockId && (
                    <TouchableOpacity
                      style={styles.unblockSlotButton}
                      disabled={unblockingId === row.blockId}
                      onPress={() => handleUnblockSlot(row.blockId!)}
                    >
                      {unblockingId === row.blockId ? (
                        <ActivityIndicator size="small" color={Colors.foreground} />
                      ) : (
                        <Text style={styles.unblockSlotButtonText}>Unblock</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Availability Blocks */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="calendar-outline" size={24} color={Colors.primary} />
          <Text style={styles.cardTitle}>Blocked Dates & Times</Text>
        </View>
        <Text style={styles.cardDescription}>
          Block specific dates or time slots when you're unavailable
        </Text>

        <TouchableOpacity
          style={styles.addBlockButton}
          onPress={() => setShowBlockForm(!showBlockForm)}
        >
          <Ionicons name="add" size={20} color={Colors.primary} />
          <Text style={styles.addBlockButtonText}>Add Block</Text>
        </TouchableOpacity>

        {showBlockForm && (
          <View style={styles.blockForm}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Date *</Text>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Ionicons name="calendar" size={20} color={Colors.primary} />
                <Text style={styles.dateButtonText}>
                  {format(blockForm.blockDate, 'EEEE, MMMM d, yyyy')}
                </Text>
              </TouchableOpacity>
              {Platform.OS === 'ios' && showDatePicker && (
                <DateTimePicker
                  value={blockForm.blockDate}
                  mode="date"
                  display="spinner"
                  minimumDate={startOfDay(new Date())}
                  onChange={(event, date) => {
                    setShowDatePicker(false);
                    if (date) {
                      setBlockForm({ ...blockForm, blockDate: date });
                    }
                  }}
                />
              )}
              {Platform.OS === 'android' && showDatePicker && (
                <DateTimePicker
                  value={blockForm.blockDate}
                  mode="date"
                  display="default"
                  minimumDate={startOfDay(new Date())}
                  onChange={(event, date) => {
                    setShowDatePicker(Platform.OS === 'android' ? false : true);
                    if (date) {
                      setBlockForm({ ...blockForm, blockDate: date });
                    }
                  }}
                />
              )}
            </View>

            <View style={styles.formGroup}>
              <View style={styles.switchRow}>
                <Text style={styles.label}>All Day</Text>
                <Switch
                  value={blockForm.isAllDay}
                  onValueChange={(value) =>
                    setBlockForm({ ...blockForm, isAllDay: value })
                  }
                  trackColor={{ false: Colors.border, true: Colors.primary }}
                  thumbColor={Colors.background}
                />
              </View>
            </View>

            {!blockForm.isAllDay && (
              <View style={styles.timeInputs}>
                <View style={styles.timeInput}>
                  <Text style={styles.label}>Start Time</Text>
                  <TextInput
                    style={styles.input}
                    value={blockForm.startTime}
                    onChangeText={(text) =>
                      setBlockForm({ ...blockForm, startTime: text })
                    }
                    placeholder="09:00"
                  />
                </View>
                <View style={styles.timeInput}>
                  <Text style={styles.label}>End Time</Text>
                  <TextInput
                    style={styles.input}
                    value={blockForm.endTime}
                    onChangeText={(text) =>
                      setBlockForm({ ...blockForm, endTime: text })
                    }
                    placeholder="17:00"
                  />
                </View>
              </View>
            )}

            <View style={styles.formGroup}>
              <Text style={styles.label}>Reason (optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Holiday, Maintenance"
                value={blockForm.reason}
                onChangeText={(text) =>
                  setBlockForm({ ...blockForm, reason: text })
                }
              />
            </View>

            <View style={styles.formActions}>
              <TouchableOpacity
                style={[styles.formButton, styles.cancelButton]}
                onPress={() => {
                  setShowBlockForm(false);
                  setBlockForm({
                    blockDate: new Date(),
                    startTime: '',
                    endTime: '',
                    reason: '',
                    isAllDay: false,
                  });
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.formButton, styles.submitButton, saving && styles.submitButtonDisabled]}
                onPress={handleAddBlock}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={Colors.primaryForeground} />
                ) : (
                  <Text style={styles.submitButtonText}>Add Block</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {loadingBlocks ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={Colors.primary} />
          </View>
        ) : blocks.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              No blocked dates. Click "Add Block" to block a date or time.
            </Text>
          </View>
        ) : (
          <View style={styles.blocksList}>
            {blocks.map((block) => (
              <View key={block.id} style={styles.blockItem}>
                <View style={styles.blockInfo}>
                  <Text style={styles.blockDate}>
                    {new Date(block.block_date).toLocaleDateString('en-GB', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </Text>
                  {block.is_all_day ? (
                    <Text style={styles.blockTime}>All Day</Text>
                  ) : (
                    <Text style={styles.blockTime}>
                      {block.start_time} - {block.end_time}
                    </Text>
                  )}
                  {block.reason && (
                    <Text style={styles.blockReason}>{block.reason}</Text>
                  )}
                </View>
                <TouchableOpacity
                  onPress={() => handleDeleteBlock(block.id)}
                  style={styles.deleteButton}
                >
                  <Ionicons name="trash-outline" size={20} color={Colors.destructive} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  header: {
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  card: {
    backgroundColor: Colors.card,
    margin: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  cardTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
  },
  cardDescription: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.md,
  },
  scheduleList: {
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  scheduleItem: {
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background,
  },
  scheduleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  dayLabel: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
  },
  timeInputs: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  timeInput: {
    flex: 1,
  },
  timeLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    backgroundColor: Colors.background,
  },
  saveButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  addBlockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  addBlockButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.primary,
    fontWeight: Typography.weights.medium,
  },
  blockForm: {
    padding: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
  },
  formGroup: {
    marginBottom: Spacing.md,
  },
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    backgroundColor: Colors.background,
  },
  dateButtonText: {
    flex: 1,
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
  },
  formActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  formButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  cancelButtonText: {
    fontSize: Typography.sizes.base,
    color: Colors.foreground,
    fontWeight: Typography.weights.medium,
  },
  submitButton: {
    backgroundColor: Colors.primary,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: Colors.primaryForeground,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  emptyContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    textAlign: 'center',
  },
  blocksList: {
    gap: Spacing.sm,
  },
  blockItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background,
  },
  blockInfo: {
    flex: 1,
  },
  blockDate: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  blockTime: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
    marginBottom: Spacing.xs,
  },
  blockReason: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  deleteButton: {
    padding: Spacing.sm,
  },
  slotDayRow: {
    marginBottom: Spacing.md,
  },
  slotDayLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.foreground,
    marginBottom: Spacing.xs,
  },
  slotChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  slotChip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  slotChipEnabled: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  slotChipText: {
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
  slotChipTextEnabled: {
    color: Colors.primaryForeground,
  },
  slotGridDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  slotGridInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
    backgroundColor: Colors.background,
  },
  slotGridDateSep: {
    fontSize: Typography.sizes.sm,
    color: Colors.mutedForeground,
  },
  refreshButton: {
    padding: Spacing.sm,
  },
  slotGridList: {
    gap: Spacing.xs,
  },
  slotGridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  slotGridCell: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    color: Colors.foreground,
  },
  slotGridAction: {
    minWidth: 70,
  },
  slotStatusAvailable: {
    color: Colors.success,
  },
  slotStatusBooked: {
    color: Colors.accent,
  },
  slotStatusBlocked: {
    color: Colors.mutedForeground,
  },
  slotStatusLocked: {
    color: Colors.primary,
  },
  blockSlotButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-start',
  },
  blockSlotButtonText: {
    fontSize: Typography.sizes.xs,
    color: Colors.primary,
    fontWeight: Typography.weights.medium,
  },
  unblockSlotButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    alignSelf: 'flex-start',
  },
  unblockSlotButtonText: {
    fontSize: Typography.sizes.xs,
    color: Colors.foreground,
  },
});

