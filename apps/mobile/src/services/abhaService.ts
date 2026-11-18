import { getStorageItem, setStorageItem, STORAGE_KEYS } from './storage.ts';
import { getPatientProfile } from '../features/onboarding/onboardingStorage.ts';

export interface AbhaProfile {
  isLinked: boolean;
  abhaNumber: string; // 14-digit format: XX-XXXX-XXXX-XXXX
  abhaAddress: string; // @abdm address
  fullName: string;
  gender: string;
  yearOfBirth: string;
  mobile: string;
  state: string;
  district: string;
  linkedAt?: string;
  autoShareWithHospital: boolean;
  healthRecordsCount: number;
}

export const PREFILLED_ABHA_PROTOTYPE: AbhaProfile = {
  isLinked: true,
  abhaNumber: '91-2345-6789-0123',
  abhaAddress: 'kiran.verma@abdm',
  fullName: 'Kiran Verma',
  gender: 'Male',
  yearOfBirth: '1988',
  mobile: '9876543210',
  state: 'Telangana',
  district: 'Hyderabad',
  linkedAt: '18 Nov 2026',
  autoShareWithHospital: true,
  healthRecordsCount: 4,
};

let cachedAbha: AbhaProfile | null = null;

export async function getAbhaProfile(): Promise<AbhaProfile> {
  if (cachedAbha) {
    return cachedAbha;
  }
  const patient = await getPatientProfile().catch(() => null);
  const defaultWithPatientName: AbhaProfile = {
    ...PREFILLED_ABHA_PROTOTYPE,
    fullName: patient?.name ? patient.name.replace(/\s*\(\d+\)/, '') : PREFILLED_ABHA_PROTOTYPE.fullName,
  };

  const stored = await getStorageItem<AbhaProfile>(
    STORAGE_KEYS.ABHA_PROFILE,
    defaultWithPatientName
  );
  cachedAbha = stored;
  return stored;
}

export async function saveAbhaProfile(updates: Partial<AbhaProfile>): Promise<AbhaProfile> {
  const current = await getAbhaProfile();
  const updated: AbhaProfile = {
    ...current,
    ...updates,
  };
  cachedAbha = updated;
  await setStorageItem(STORAGE_KEYS.ABHA_PROFILE, updated);
  return updated;
}

export async function linkAbha(
  details?: Partial<AbhaProfile>
): Promise<AbhaProfile> {
  const current = await getAbhaProfile();
  const linked: AbhaProfile = {
    ...current,
    ...details,
    isLinked: true,
    linkedAt: new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
  };
  cachedAbha = linked;
  await setStorageItem(STORAGE_KEYS.ABHA_PROFILE, linked);
  return linked;
}

export async function unlinkAbha(): Promise<AbhaProfile> {
  const current = await getAbhaProfile();
  const unlinked: AbhaProfile = {
    ...current,
    isLinked: false,
    linkedAt: undefined,
  };
  cachedAbha = unlinked;
  await setStorageItem(STORAGE_KEYS.ABHA_PROFILE, unlinked);
  return unlinked;
}

export async function verifyAbhaOtp(otp: string): Promise<boolean> {
  // Prototype accepts 4242, 123456, or any 4+ digit demo OTP
  return Boolean(otp && otp.trim().length >= 4);
}
