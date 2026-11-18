import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  HankenGrotesk_400Regular,
  HankenGrotesk_600SemiBold,
} from '@expo-google-fonts/hanken-grotesk';
import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
} from '@expo-google-fonts/bricolage-grotesque';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider } from '../theme';
import { colors } from '../theme/tokens';
import { getPatientProfile, PatientProfile } from '../features/onboarding/onboardingStorage';
import { OnboardingFlow } from '../features/onboarding/OnboardingFlow';

// Safely prevent auto hide without throwing uncaught rejections
SplashScreen.preventAutoHideAsync().catch(() => {});

function RootContent() {
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  // Cached onboarding state: only show onboarding if user has not yet completed setup
  const [isOnboardingVisible, setIsOnboardingVisible] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    getPatientProfile().then((p) => {
      setProfile(p);
      setIsOnboardingVisible(!p?.hasCompletedOnboarding);
      setIsReady(true);
    });
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="features/triage" />
        <Stack.Screen name="features/records" />
        <Stack.Screen name="features/consent" />
        <Stack.Screen name="features/prescriptions" />
        <Stack.Screen name="features/cart" />
        <Stack.Screen name="features/diet" />
        <Stack.Screen name="features/maternal" />
        <Stack.Screen name="features/family" />
        <Stack.Screen name="features/nurse" />
        <Stack.Screen name="features/abha" />
        <Stack.Screen name="dev/styleguide" />
        <Stack.Screen name="dev/stress" />
      </Stack>

      {isOnboardingVisible && (
        <OnboardingFlow
          initialLanguage={profile?.language || 'en'}
          onComplete={() => setIsOnboardingVisible(false)}
        />
      )}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    HankenGrotesk_400Regular,
    HankenGrotesk_600SemiBold,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <ThemeProvider initialMode="normal">
        <RootContent />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
