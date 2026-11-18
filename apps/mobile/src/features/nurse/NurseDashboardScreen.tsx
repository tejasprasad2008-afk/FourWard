import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  RefreshControl,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '../../theme';
import { Text } from '../../components/primitives/Text';
import { Button } from '../../components/primitives/Button';
import { Tag } from '../../components/primitives/Tag';
import { Sheet } from '../../components/primitives/Sheet';
import { Icon } from '../../components/icons';
import {
  fetchNurseBookings,
  simulatePatientArrival,
  nurseApproveEntry,
} from '../../services/triageService';
import type { DoctorBookingResponse } from '../../../../../packages/contracts/src/doctors';

export function NurseDashboardScreen() {
  const { colors, borders, radii, spacing, typography, minTouchTarget } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [bookings, setBookings] = useState<DoctorBookingResponse[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'arrived' | 'approved'>('all');

  // Approval Modal state
  const [activeBooking, setActiveBooking] = useState<DoctorBookingResponse | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const loadData = useCallback(async () => {
    const list = await fetchNurseBookings();
    setBookings(list);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleSimulateArrival = async (bookingId: string) => {
    await simulatePatientArrival(bookingId);
    await loadData();
  };

  const handleOpenApproval = (b: DoctorBookingResponse) => {
    setActiveBooking(b);
    setOtpCode('');
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleApproveEntry = async () => {
    if (!activeBooking) return;
    if (!otpCode.trim() || otpCode.trim().length < 6) {
      setErrorMessage('Please enter the 6-digit OTP code.');
      return;
    }

    setIsVerifying(true);
    setErrorMessage('');

    const res = await nurseApproveEntry(activeBooking.bookingId, otpCode.trim());
    setIsVerifying(false);

    if (res.success) {
      setSuccessMessage(res.message);
      await loadData();
      setTimeout(() => {
        setActiveBooking(null);
        setSuccessMessage('');
      }, 1800);
    } else {
      setErrorMessage(res.message);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (selectedFilter === 'arrived') return b.arrived && !b.approvedByNurse;
    if (selectedFilter === 'approved') return b.approvedByNurse || b.status === 'completed';
    return true;
  });

  const arrivedCount = bookings.filter((b) => b.arrived && !b.approvedByNurse).length;
  const approvedCount = bookings.filter((b) => b.approvedByNurse || b.status === 'completed').length;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      {/* Top Bar */}
      <View style={[styles.header, { borderBottomColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Home"
            onPress={() => router.back()}
            style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1, minHeight: minTouchTarget, justifyContent: 'center' }]}
          >
            <Text variant="label" color="primary" weight="bold">
              ← Exit Nurse Mode
            </Text>
          </Pressable>
          <Tag variant="primary" label="Authorized Station" />
        </View>

        <View style={{ marginTop: spacing.xs }}>
          <Text variant="headline" color="ink" weight="bold">
            Nurse Station • OPD Gate
          </Text>
          <Text variant="caption" color="muted">
            City Care Hospital • Room 204 • Real-Time Queue & Consultation Verification
          </Text>
        </View>

        {/* Stats Row */}
        <View style={[styles.statsRow, { marginTop: spacing.sm, gap: spacing.xs }]}>
          <Pressable
            onPress={() => setSelectedFilter('all')}
            style={[
              styles.filterTab,
              {
                backgroundColor: selectedFilter === 'all' ? colors.primary : colors.surface,
                borderColor: colors.border,
                borderWidth: borders.width,
                borderRadius: radii.sm,
                paddingHorizontal: spacing.sm,
                paddingVertical: 6,
              },
            ]}
          >
            <Text variant="caption" color={selectedFilter === 'all' ? 'surface' : 'ink'} weight="bold">
              All Bookings ({bookings.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setSelectedFilter('arrived')}
            style={[
              styles.filterTab,
              {
                backgroundColor: selectedFilter === 'arrived' ? colors.primary : colors.surface,
                borderColor: colors.border,
                borderWidth: borders.width,
                borderRadius: radii.sm,
                paddingHorizontal: spacing.sm,
                paddingVertical: 6,
              },
            ]}
          >
            <Text variant="caption" color={selectedFilter === 'arrived' ? 'surface' : 'ink'} weight="bold">
              Arrived ({arrivedCount})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setSelectedFilter('approved')}
            style={[
              styles.filterTab,
              {
                backgroundColor: selectedFilter === 'approved' ? colors.primary : colors.surface,
                borderColor: colors.border,
                borderWidth: borders.width,
                borderRadius: radii.sm,
                paddingHorizontal: spacing.sm,
                paddingVertical: 6,
              },
            ]}
          >
            <Text variant="caption" color={selectedFilter === 'approved' ? 'surface' : 'ink'} weight="bold">
              In Consultation ({approvedCount})
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: 64 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
      >
        {/* Location Detection Notice */}
        <View
          style={[
            styles.noticeCard,
            {
              backgroundColor: colors.sageTint,
              borderColor: colors.primary,
              borderWidth: borders.width,
              borderRadius: radii.md,
              padding: spacing.sm,
              gap: 4,
            },
          ]}
        >
          <Text variant="label" color="primary" weight="bold">
            📍 Location Geofencing Active
          </Text>
          <Text variant="caption" color="ink">
            Patients are automatically flagged as "Arrived" when their mobile GPS is within 200m of the hospital lobby.
          </Text>
        </View>

        {filteredBookings.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: borders.width, borderRadius: radii.md, padding: spacing.lg }]}>
            <Text variant="body" color="muted" align="center">
              No bookings found in this view.
            </Text>
          </View>
        ) : (
          filteredBookings.map((b) => {
            const isApproved = b.approvedByNurse || b.status === 'completed';
            const isArrived = Boolean(b.arrived);

            return (
              <View
                key={b.bookingId}
                style={[
                  styles.bookingCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isApproved ? colors.primary : colors.border,
                    borderWidth: borders.width,
                    borderRadius: radii.lg,
                    padding: spacing.md,
                    gap: spacing.sm,
                  },
                ]}
              >
                {/* Header: Patient & Token */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ gap: 2 }}>
                    <Text variant="subhead" color="ink" weight="bold">
                      {b.patientName || 'Kiran Verma (38)'}
                    </Text>
                    <Text variant="caption" color="muted">
                      {b.department} • Dr. {b.doctorName} • {b.room || 'Room 204'}
                    </Text>
                  </View>
                  <Tag
                    variant={isApproved ? 'primary' : isArrived ? 'clay' : 'default'}
                    label={isApproved ? 'In Consultation' : isArrived ? 'Arrived (Lobby)' : 'Slot Locked'}
                  />
                </View>

                {/* Slot Details */}
                <View
                  style={[
                    styles.slotRow,
                    {
                      backgroundColor: colors.bg,
                      borderRadius: radii.sm,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 6,
                    },
                  ]}
                >
                  <Text variant="caption" color="ink" weight="bold">
                    Slot: {b.time || '04:30 PM'} • Token #{b.tokenNumber || 15}
                  </Text>
                  <Text variant="caption" color="muted">
                    Locked at {b.bookedAt ? new Date(b.bookedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '10:45 AM'}
                  </Text>
                </View>

                {/* Symptoms Reported to AI Assistant */}
                <View
                  style={[
                    styles.symptomsBox,
                    {
                      backgroundColor: colors.peachTint,
                      borderRadius: radii.sm,
                      padding: spacing.xs,
                      gap: 2,
                    },
                  ]}
                >
                  <Text variant="caption" color="ink" weight="bold">
                    📋 AI Triage & Reported Symptoms:
                  </Text>
                  <Text variant="caption" color="ink">
                    {b.symptoms && b.symptoms.length > 0
                      ? b.symptoms.join(' • ')
                      : 'Back pain (duration: 2 days, postural muscle strain)'}
                  </Text>
                </View>

                {/* Location Status & Actions */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text variant="caption" color={isArrived ? 'primary' : 'muted'} weight="bold">
                      {isArrived ? '🟢 GPS: In Lobby (0m)' : '📍 GPS: En Route (1.2 km away)'}
                    </Text>
                  </View>

                  {!isArrived && !isApproved && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => handleSimulateArrival(b.bookingId)}
                      style={({ pressed }) => [
                        {
                          paddingVertical: 4,
                          paddingHorizontal: 8,
                          borderRadius: radii.sm,
                          backgroundColor: colors.sageTint,
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Text variant="caption" color="primary" weight="bold">
                        Simulate Arrival
                      </Text>
                    </Pressable>
                  )}
                </View>

                {/* Approval Section */}
                <View style={{ marginTop: spacing.xs }}>
                  {isApproved ? (
                    <View
                      style={[
                        styles.approvedBanner,
                        {
                          backgroundColor: colors.sageTint,
                          borderColor: colors.primary,
                          borderWidth: borders.width,
                          borderRadius: radii.md,
                          padding: spacing.sm,
                          alignItems: 'center',
                        },
                      ]}
                    >
                      <Text variant="caption" color="primary" weight="bold">
                        ✅ Entry Approved • Doctor has full records access
                      </Text>
                    </View>
                  ) : (
                    <Button
                      variant="primary"
                      label="Approve Patient Entry (Enter OTP)"
                      fullWidth
                      onPress={() => handleOpenApproval(b)}
                    />
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* OTP Verification Sheet */}
      <Sheet
        visible={Boolean(activeBooking)}
        onClose={() => setActiveBooking(null)}
        title="Verify Consultation Check-In Code"
      >
        <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
          <Text variant="bodySmall" color="muted">
            The patient ({activeBooking?.patientName || 'Patient'}) received an SMS with a 6-digit consultation code. Enter the code below to approve their entry and grant the doctor access to their records.
          </Text>

          {/* Quick OTP Hint */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text variant="label" color="ink" weight="bold">
              Patient 6-Digit Code
            </Text>
            <Pressable onPress={() => setOtpCode(activeBooking?.otpCode || '123456')}>
              <Text variant="caption" color="primary" weight="bold">
                Quick Fill OTP ({activeBooking?.otpCode || '123456'})
              </Text>
            </Pressable>
          </View>

          <TextInput
            value={otpCode}
            onChangeText={setOtpCode}
            placeholder="e.g. 123456"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            maxLength={6}
            style={[
              styles.otpInput,
              {
                backgroundColor: colors.surface,
                borderColor: errorMessage ? colors.danger : colors.border,
                borderWidth: borders.width,
                borderRadius: radii.md,
                padding: spacing.sm,
                fontSize: 22,
                textAlign: 'center',
                letterSpacing: 8,
                color: colors.ink,
              },
            ]}
          />

          {errorMessage ? (
            <Text variant="caption" color="danger" weight="bold">
              {errorMessage}
            </Text>
          ) : null}

          {successMessage ? (
            <Text variant="caption" color="primary" weight="bold">
              {successMessage}
            </Text>
          ) : null}

          <Button
            variant="primary"
            label="Verify Code & Unlock Consultation"
            loading={isVerifying}
            disabled={isVerifying || otpCode.length < 6}
            fullWidth
            onPress={handleApproveEntry}
          />
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    borderBottomWidth: 1,
  },
  statsRow: {
    flexDirection: 'row',
  },
  filterTab: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  noticeCard: {},
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookingCard: {},
  slotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  symptomsBox: {},
  approvedBanner: {},
  otpInput: {
    height: 52,
  },
});
