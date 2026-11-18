import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Switch,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useTheme, fontFamilies } from '../../theme';
import { Text, Tag, Button } from '../../components/primitives';
import { Icon } from '../../components/icons';
import { FeatureErrorBoundary } from '../common/ErrorBoundary';
import {
  getAbhaProfile,
  saveAbhaProfile,
  linkAbha,
  unlinkAbha,
  verifyAbhaOtp,
  AbhaProfile,
  PREFILLED_ABHA_PROTOTYPE,
} from '../../services/abhaService';

export function AbhaCardScreen() {
  const { colors, borders, radii, spacing, minTouchTarget } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<AbhaProfile>(PREFILLED_ABHA_PROTOTYPE);
  const [isLinkingMode, setIsLinkingMode] = useState(false);

  // Form input states (pre-filled for prototype purposes)
  const [inputAbhaNumber, setInputAbhaNumber] = useState(PREFILLED_ABHA_PROTOTYPE.abhaNumber);
  const [inputAbhaAddress, setInputAbhaAddress] = useState(PREFILLED_ABHA_PROTOTYPE.abhaAddress);
  const [inputMobile, setInputMobile] = useState(PREFILLED_ABHA_PROTOTYPE.mobile);
  const [inputOtp, setInputOtp] = useState('4242');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Animated verification & kiosk scan video
  const videoPlayer = useVideoPlayer(
    require('../../../assets/animations/abha_loading_scan.mp4'),
    (player) => {
      player.loop = true;
      player.muted = true;
    }
  );

  useEffect(() => {
    getAbhaProfile().then((p) => {
      setProfile(p);
      setInputAbhaNumber(p.abhaNumber);
      setInputAbhaAddress(p.abhaAddress);
      setInputMobile(p.mobile);
      setLoading(false);
    });
  }, []);

  const handleLinkSubmit = async () => {
    setIsSubmitting(true);
    try {
      videoPlayer.play();
    } catch {
      // Safe fallback
    }

    // Realistic verification duration for animation
    await new Promise((res) => setTimeout(res, 2200));

    const isValid = await verifyAbhaOtp(inputOtp);
    if (!isValid) {
      setIsSubmitting(false);
      return;
    }

    const updated = await linkAbha({
      abhaNumber: inputAbhaNumber,
      abhaAddress: inputAbhaAddress,
      mobile: inputMobile,
    });
    setProfile(updated);
    setIsLinkingMode(false);
    setIsSubmitting(false);
    setSuccessBanner('ABHA Card linked successfully with National Health Authority!');
    setTimeout(() => setSuccessBanner(null), 4000);
  };

  const handleKioskScan = async () => {
    setIsScanning(true);
    try {
      videoPlayer.play();
    } catch {
      // Safe fallback
    }

    await new Promise((res) => setTimeout(res, 2200));
    setIsScanning(false);
    setSuccessBanner('Kiosk token verified! OPD registration transferred without physical forms.');
    setTimeout(() => setSuccessBanner(null), 4000);
  };

  const handleUnlink = async () => {
    const unlinked = await unlinkAbha();
    setProfile(unlinked);
    setIsLinkingMode(true);
  };

  const handleToggleAutoShare = async (val: boolean) => {
    const updated = await saveAbhaProfile({ autoShareWithHospital: val });
    setProfile(updated);
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const showLinkedCard = profile.isLinked && !isLinkingMode;

  return (
    <FeatureErrorBoundary fallbackTitle="ABHA Card Unavailable">
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.bg,
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        {/* Top Header */}
        <View style={[styles.header, { paddingHorizontal: spacing.md, paddingBottom: spacing.sm }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={[styles.backButton, { minWidth: minTouchTarget, minHeight: minTouchTarget }]}
          >
            <Icon name="back" size={22} tone="ink" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text variant="title" color="ink" weight="bold">
              ABHA Digital Health Card
            </Text>
            <Text variant="caption" color="muted">
              Ayushman Bharat Digital Mission (ABDM)
            </Text>
          </View>
          <Tag
            variant={showLinkedCard ? 'primary' : 'default'}
            label={showLinkedCard ? 'Linked' : 'Not Linked'}
          />
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[styles.content, { paddingHorizontal: spacing.md, gap: spacing.md }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Success Banner */}
          {successBanner ? (
            <View style={[styles.successBanner, { backgroundColor: colors.sageTint, borderColor: colors.primary, borderWidth: borders.width, borderRadius: radii.md, padding: spacing.sm }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                <Icon name="check" size={18} tone="primary" />
                <Text variant="bodySmall" color="primary" weight="bold">
                  {successBanner}
                </Text>
              </View>
            </View>
          ) : null}

          {showLinkedCard ? (
            /* ========================================================== */
            /* 1. OFFICIAL 3D SMART CARD VISUAL & ABDM CONTROLS           */
            /* ========================================================== */
            <>
              {/* Photorealistic 3D ABHA Smart Card Hero Visual */}
              <View
                style={[
                  styles.smartCardContainer,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderWidth: borders.width,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <Image
                  source={require('../../../assets/images/abha_card_render.jpg')}
                  style={styles.smartCardImage}
                  contentFit="cover"
                  accessibilityLabel="Official 3D rendered ABHA Health ID Smart Card"
                />
                <View style={styles.cardOverlayRow}>
                  <View style={[styles.namePill, { backgroundColor: colors.scrim, borderRadius: radii.sm }]}>
                    <Text variant="caption" color="surface" weight="bold">
                      {profile.fullName}
                    </Text>
                  </View>
                  <View style={[styles.verifiedPill, { backgroundColor: colors.primary, borderRadius: radii.sm }]}>
                    <Icon name="check" size={13} tone="surface" />
                    <Text variant="caption" color="surface" weight="bold">
                      ABDM Active
                    </Text>
                  </View>
                </View>
              </View>

              {/* Fast Scan-and-Share Kiosk Action Card */}
              <View
                style={[
                  styles.kioskInfoCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.primary,
                    borderWidth: borders.width,
                    borderRadius: radii.md,
                    padding: spacing.md,
                    gap: spacing.sm,
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                    <Icon name="pin" size={20} tone="primary" />
                    <View>
                      <Text variant="subhead" color="ink" weight="bold">
                        Hospital Kiosk Quick Check-In
                      </Text>
                      <Text variant="caption" color="muted">
                        Simulate scan-and-share at hospital counter
                      </Text>
                    </View>
                  </View>
                </View>

                <Button
                  variant="primary"
                  label="Scan & Share Kiosk Token"
                  onPress={handleKioskScan}
                />
              </View>

              {/* Verified Digital Health Credential Details */}
              <View
                style={[
                  styles.detailsCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderWidth: borders.width,
                    borderRadius: radii.md,
                    padding: spacing.md,
                    gap: spacing.xs,
                  },
                ]}
              >
                <Text variant="caption" color="muted" weight="bold">
                  NATIONAL HEALTH AUTHORITY VERIFIED CREDENTIAL
                </Text>

                <View style={[styles.credentialRow, { borderBottomColor: colors.border, borderBottomWidth: 1, paddingVertical: spacing.xs }]}>
                  <Text variant="bodySmall" color="muted">
                    ABHA Number
                  </Text>
                  <Text variant="body" color="ink" weight="bold" style={{ letterSpacing: 1 }}>
                    {profile.abhaNumber}
                  </Text>
                </View>

                <View style={[styles.credentialRow, { borderBottomColor: colors.border, borderBottomWidth: 1, paddingVertical: spacing.xs }]}>
                  <Text variant="bodySmall" color="muted">
                    ABHA Address
                  </Text>
                  <Text variant="body" color="primary" weight="bold">
                    {profile.abhaAddress}
                  </Text>
                </View>

                <View style={[styles.credentialRow, { borderBottomColor: colors.border, borderBottomWidth: 1, paddingVertical: spacing.xs }]}>
                  <Text variant="bodySmall" color="muted">
                    Beneficiary & Gender
                  </Text>
                  <Text variant="body" color="ink" weight="semiBold">
                    {profile.fullName} ({profile.gender}, {profile.yearOfBirth})
                  </Text>
                </View>

                <View style={[styles.credentialRow, { paddingVertical: spacing.xs }]}>
                  <Text variant="bodySmall" color="muted">
                    Linked Mobile
                  </Text>
                  <Text variant="body" color="ink" weight="semiBold">
                    +91 {profile.mobile}
                  </Text>
                </View>
              </View>

              {/* Linked Records & Consent Settings */}
              <View
                style={[
                  styles.consentCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderWidth: borders.width,
                    borderRadius: radii.md,
                    padding: spacing.md,
                    gap: spacing.sm,
                  },
                ]}
              >
                <Text variant="subhead" color="ink" weight="bold">
                  ABDM Health Data Sharing
                </Text>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1, paddingRight: spacing.sm }}>
                    <Text variant="body" color="ink" weight="semiBold">
                      Auto-sync records with visited hospital
                    </Text>
                    <Text variant="caption" color="muted">
                      Diagnostic lab reports and e-prescriptions link directly into FourWard.
                    </Text>
                  </View>
                  <Switch
                    value={profile.autoShareWithHospital}
                    onValueChange={handleToggleAutoShare}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor={colors.surface}
                  />
                </View>

                <View style={[styles.statsRow, { borderTopColor: colors.border, borderTopWidth: 1, paddingTop: spacing.xs }]}>
                  <Text variant="caption" color="muted">
                    Linked since: {profile.linkedAt || 'Active'}
                  </Text>
                  <Text variant="caption" color="primary" weight="bold">
                    {profile.healthRecordsCount} Records Synced
                  </Text>
                </View>
              </View>

              {/* Action Buttons */}
              <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
                <Button
                  variant="secondary"
                  label="Edit / Re-enter ABHA Digits"
                  onPress={() => setIsLinkingMode(true)}
                />
                <Button
                  variant="text"
                  label="Unlink this ABHA Card"
                  onPress={handleUnlink}
                />
              </View>
            </>
          ) : (
            /* ========================================================== */
            /* 2. PRE-FILLED PROTOTYPE LINKING FORM                      */
            /* ========================================================== */
            <>
              {/* Preview Thumbnail */}
              <View
                style={[
                  styles.thumbnailContainer,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderWidth: borders.width,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <Image
                  source={require('../../../assets/images/abha_card_render.jpg')}
                  style={styles.thumbnailImage}
                  contentFit="cover"
                />
              </View>

              <View
                style={[
                  styles.formIntroCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderWidth: borders.width,
                    borderRadius: radii.md,
                    padding: spacing.md,
                    gap: spacing.xs,
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                  <Icon name="check" size={20} tone="primary" />
                  <Text variant="subhead" color="ink" weight="bold">
                    Prototype Pre-Filled Values
                  </Text>
                </View>
                <Text variant="bodySmall" color="muted">
                  All 14 digits and verification parameters are pre-filled below for instant demonstration. You can edit any value or proceed with 1 tap.
                </Text>
              </View>

              {/* Form Input: 14-Digit ABHA Number */}
              <View style={{ gap: spacing.xs }}>
                <Text variant="label" color="ink" weight="bold">
                  14-Digit ABHA Number
                </Text>
                <View
                  style={[
                    styles.inputWrapper,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderWidth: borders.width,
                      borderRadius: radii.md,
                      paddingHorizontal: spacing.sm,
                    },
                  ]}
                >
                  <TextInput
                    style={[
                      styles.inputField,
                      {
                        color: colors.ink,
                        fontFamily: fontFamilies.bodySemiBold,
                        fontSize: 16,
                        letterSpacing: 1.5,
                      },
                    ]}
                    value={inputAbhaNumber}
                    onChangeText={setInputAbhaNumber}
                    placeholder="91-2345-6789-0123"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* Form Input: ABHA Address (@abdm) */}
              <View style={{ gap: spacing.xs }}>
                <Text variant="label" color="ink" weight="bold">
                  ABHA Address (Health ID Handle)
                </Text>
                <View
                  style={[
                    styles.inputWrapper,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderWidth: borders.width,
                      borderRadius: radii.md,
                      paddingHorizontal: spacing.sm,
                    },
                  ]}
                >
                  <TextInput
                    style={[
                      styles.inputField,
                      {
                        color: colors.ink,
                        fontFamily: fontFamilies.bodyRegular,
                        fontSize: 15,
                      },
                    ]}
                    value={inputAbhaAddress}
                    onChangeText={setInputAbhaAddress}
                    placeholder="name@abdm"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="none"
                  />
                </View>
              </View>

              {/* Form Input: Aadhaar-linked Mobile */}
              <View style={{ gap: spacing.xs }}>
                <Text variant="label" color="ink" weight="bold">
                  Aadhaar-Linked Mobile
                </Text>
                <View
                  style={[
                    styles.inputWrapper,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderWidth: borders.width,
                      borderRadius: radii.md,
                      paddingHorizontal: spacing.sm,
                    },
                  ]}
                >
                  <TextInput
                    style={[
                      styles.inputField,
                      {
                        color: colors.ink,
                        fontFamily: fontFamilies.bodyRegular,
                        fontSize: 15,
                      },
                    ]}
                    value={inputMobile}
                    onChangeText={setInputMobile}
                    placeholder="9876543210"
                    placeholderTextColor={colors.muted}
                    keyboardType="phone-pad"
                  />
                </View>
              </View>

              {/* Form Input: Pre-filled Demo OTP */}
              <View style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text variant="label" color="ink" weight="bold">
                    Authentication OTP
                  </Text>
                  <Tag variant="primary" label="Pre-filled: 4242" />
                </View>
                <View
                  style={[
                    styles.inputWrapper,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.primary,
                      borderWidth: borders.width,
                      borderRadius: radii.md,
                      paddingHorizontal: spacing.sm,
                    },
                  ]}
                >
                  <TextInput
                    style={[
                      styles.inputField,
                      {
                        color: colors.ink,
                        fontFamily: fontFamilies.bodySemiBold,
                        fontSize: 18,
                        letterSpacing: 4,
                      },
                    ]}
                    value={inputOtp}
                    onChangeText={setInputOtp}
                    placeholder="4242"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                  />
                </View>
                <Text variant="caption" color="muted">
                  Demo prototype mode: any 4+ digit OTP confirms successfully.
                </Text>
              </View>

              {/* Confirm Link Action */}
              <View style={{ marginTop: spacing.sm, gap: spacing.sm }}>
                <Button
                  variant="primary"
                  label={isSubmitting ? 'Verifying with ABDM...' : 'Verify & Link ABHA Card'}
                  onPress={handleLinkSubmit}
                  disabled={isSubmitting}
                />
                {profile.isLinked ? (
                  <Button
                    variant="text"
                    label="Cancel and return to linked card"
                    onPress={() => setIsLinkingMode(false)}
                  />
                ) : null}
              </View>
            </>
          )}
        </ScrollView>

        {/* Animated Loading / Verification Modal */}
        <Modal
          visible={isSubmitting || isScanning}
          transparent={true}
          animationType="fade"
          onRequestClose={() => {
            setIsSubmitting(false);
            setIsScanning(false);
          }}
        >
          <View style={[styles.videoModalBackdrop, { backgroundColor: colors.scrim }]}>
            <View style={[styles.videoModalContent, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: borders.width, borderRadius: radii.lg }]}>
              <View style={[styles.videoWrapper, { borderRadius: radii.md, overflow: 'hidden' }]}>
                <VideoView
                  player={videoPlayer}
                  style={styles.scanVideo}
                  contentFit="cover"
                  nativeControls={false}
                />
              </View>
              <View style={{ padding: spacing.md, alignItems: 'center', gap: spacing.xs }}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text variant="subhead" color="ink" weight="bold">
                  {isScanning ? 'Scanning Hospital Kiosk QR...' : 'Verifying with ABDM Gateway...'}
                </Text>
                <Text variant="caption" color="muted" style={{ textAlign: 'center' }}>
                  Authenticating ABHA 91-2345-6789-0123 with National Health Stack
                </Text>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </FeatureErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backButton: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollArea: {
    flex: 1,
  },
  content: {
    paddingBottom: 40,
  },
  successBanner: {
    marginBottom: 4,
  },
  smartCardContainer: {
    width: '100%',
    aspectRatio: 1.586, // standard ID card ratio 85.6mm x 53.98mm
    overflow: 'hidden',
    position: 'relative',
  },
  smartCardImage: {
    width: '100%',
    height: '100%',
  },
  cardOverlayRow: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  namePill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  thumbnailContainer: {
    width: '100%',
    height: 140,
    overflow: 'hidden',
    marginBottom: 4,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  kioskInfoCard: {
    marginTop: 4,
  },
  detailsCard: {
    marginTop: 4,
  },
  credentialRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  consentCard: {
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  formIntroCard: {
    marginBottom: 4,
  },
  inputWrapper: {
    minHeight: 48,
    justifyContent: 'center',
  },
  inputField: {
    width: '100%',
    height: 46,
  },
  videoModalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  videoModalContent: {
    width: '100%',
    maxWidth: 360,
    overflow: 'hidden',
  },
  videoWrapper: {
    width: '100%',
    height: 200,
  },
  scanVideo: {
    width: '100%',
    height: '100%',
  },
});
