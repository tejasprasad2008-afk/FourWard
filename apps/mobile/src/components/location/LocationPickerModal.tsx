import React, { useState } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../icons';
import * as Location from 'expo-location';
import { useTheme, fontFamilies } from '../../theme';
import { Text, Button } from '../primitives';
import {
  saveDeviceLocation,
  getDeviceLocation,
  UserLocation,
} from '../../services/locationStorage';

interface LocationPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirmLocation: (loc: UserLocation) => void;
}

interface LocalityItem {
  name: string;
  lat: number;
  lng: number;
  hospitals: number;
  hub: string;
}

const POPULAR_LOCALITIES: LocalityItem[] = [
  { name: 'Gachibowli, Hyderabad', lat: 17.44, lng: 78.35, hospitals: 8, hub: 'Financial District & IT Corridor' },
  { name: 'Hitec City, Hyderabad', lat: 17.45, lng: 78.38, hospitals: 6, hub: 'Madhapur & Cyber Towers' },
  { name: 'Madhapur, Hyderabad', lat: 17.45, lng: 78.39, hospitals: 7, hub: 'Image Hospitals & AIG Zone' },
  { name: 'Banjara Hills, Hyderabad', lat: 17.41, lng: 78.44, hospitals: 14, hub: 'Care & Star Hospitals Belt' },
  { name: 'Jubilee Hills, Hyderabad', lat: 17.43, lng: 78.41, hospitals: 9, hub: 'Apollo Health City Zone' },
  { name: 'Kondapur, Hyderabad', lat: 17.46, lng: 78.36, hospitals: 5, hub: 'Kims Cuddles & Botanical Garden' },
  { name: 'Secunderabad, Hyderabad', lat: 17.44, lng: 78.50, hospitals: 11, hub: 'Gandhi & KIMS Sunshine Zone' },
  { name: 'Kukatpally, Hyderabad', lat: 17.49, lng: 78.40, hospitals: 8, hub: 'Remedy & Omni Hospital Hub' },
];

export function LocationPickerModal({
  visible,
  onClose,
  onConfirmLocation,
}: LocationPickerModalProps) {
  const { colors, borders, radii, spacing, minTouchTarget } = useTheme();
  const insets = useSafeAreaInsets();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocality, setSelectedLocality] = useState<string>(
    getDeviceLocation().locality
  );
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number }>({
    latitude: getDeviceLocation().latitude,
    longitude: getDeviceLocation().longitude,
  });
  const [isResolving, setIsResolving] = useState(false);
  const [permissionMessage, setPermissionMessage] = useState<string | null>(null);

  // Reverse geocode coordinates
  const resolveAddress = async (lat: number, lng: number) => {
    setIsResolving(true);
    try {
      const results = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (results && results.length > 0) {
        const r = results[0];
        const locality = r.district || r.subregion || r.city || r.name || 'Hyderabad';
        const city = r.city || 'Hyderabad';
        setSelectedLocality(`${locality}, ${city}`);
      }
    } catch {
      // Keep existing locality
    } finally {
      setIsResolving(false);
    }
  };

  // Search forward geocode
  const handleSearchSubmit = async () => {
    if (!searchQuery.trim()) return;
    setIsResolving(true);
    try {
      const results = await Location.geocodeAsync(searchQuery);
      if (results && results.length > 0) {
        const { latitude, longitude } = results[0];
        setCoordinates({ latitude, longitude });
        setSelectedLocality(searchQuery.trim());
      } else {
        setSelectedLocality(searchQuery.trim());
      }
    } catch {
      setSelectedLocality(searchQuery.trim());
    } finally {
      setIsResolving(false);
    }
  };

  // "Use my current location" GPS button
  const handleUseCurrentLocation = async () => {
    setPermissionMessage('Requesting GPS location for nearby hospital routing...');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setPermissionMessage(null);
      if (status !== 'granted') {
        setPermissionMessage('Location permission was denied. You can select your area manually below.');
        return;
      }
      setIsResolving(true);
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const lat = loc.coords.latitude;
      const lng = loc.coords.longitude;
      setCoordinates({ latitude: lat, longitude: lng });
      await resolveAddress(lat, lng);
    } catch {
      setPermissionMessage('Could not retrieve GPS fix. Selected default Hyderabad healthcare area.');
    } finally {
      setIsResolving(false);
    }
  };

  const handleSelectLocality = (item: LocalityItem) => {
    setSelectedLocality(item.name);
    setCoordinates({ latitude: item.lat, longitude: item.lng });
  };

  const handleConfirm = () => {
    const saved = saveDeviceLocation({
      locality: selectedLocality,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
    });
    onConfirmLocation(saved);
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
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
        <View style={[styles.header, { paddingHorizontal: spacing.md, paddingBottom: spacing.xs }]}>
          <View style={{ gap: 2 }}>
            <Text variant="title" color="ink" weight="bold">
              Select Hospital Locality
            </Text>
            <Text variant="caption" color="muted">
              Sets nearby hospitals, wait times, and emergency dispatch
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close location picker"
            onPress={onClose}
            style={[styles.closeButton, { minWidth: minTouchTarget, minHeight: minTouchTarget }]}
          >
            <Icon name="close" size={22} tone="ink" />
          </Pressable>
        </View>

        {/* Search Field */}
        <View style={[styles.searchContainer, { paddingHorizontal: spacing.md, marginTop: spacing.xs }]}>
          <View
            style={[
              styles.searchBar,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: borders.width,
                borderRadius: radii.md,
              },
            ]}
          >
            <Icon name="search" size={16} tone="muted" />
            <TextInput
              style={[
                styles.searchInput,
                {
                  color: colors.ink,
                  fontFamily: fontFamilies.bodyRegular,
                },
              ]}
              placeholder="Search area, hospital hub, or landmark"
              placeholderTextColor={colors.muted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearchSubmit}
              returnKeyType="search"
            />
            {searchQuery.length > 0 ? (
              <Pressable
                onPress={() => setSearchQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={8}
              >
                <Icon name="close" size={16} tone="muted" />
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Permission Message Banner */}
        {permissionMessage ? (
          <View style={[styles.noticeBanner, { backgroundColor: colors.peachTint, marginHorizontal: spacing.md }]}>
            <Text variant="bodySmall" color="ink">
              {permissionMessage}
            </Text>
          </View>
        ) : null}

        {/* Active Healthcare Coverage Zone Card */}
        <View style={{ paddingHorizontal: spacing.md, marginTop: spacing.xs }}>
          <View
            style={[
              styles.radarCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.primary,
                borderWidth: borders.width,
                borderRadius: radii.md,
                padding: spacing.sm,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                <Icon name="pin" size={20} tone="primary" />
                <View>
                  <Text variant="caption" color="muted" weight="semiBold">
                    ACTIVE HOSPITAL COVERAGE ZONE
                  </Text>
                  <Text variant="body" color="ink" weight="bold">
                    {selectedLocality}
                  </Text>
                </View>
              </View>
              {isResolving ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <View style={[styles.pillActive, { backgroundColor: colors.sageTint }]}>
                  <Text variant="caption" color="primary" weight="bold">
                    5 km Radius
                  </Text>
                </View>
              )}
            </View>

            <View style={[styles.coordsRow, { borderTopColor: colors.border, borderTopWidth: 1, marginTop: spacing.xs, paddingTop: spacing.xs }]}>
              <Text variant="caption" color="muted">
                GPS: {coordinates.latitude.toFixed(2)}°N, {coordinates.longitude.toFixed(2)}°E
              </Text>
              <Text variant="caption" color="primary" weight="semiBold">
                State Aarogyasri Network Active
              </Text>
            </View>
          </View>
        </View>

        {/* List of Healthcare Localities */}
        <ScrollView
          style={styles.scrollList}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.xs }}
          showsVerticalScrollIndicator={false}
        >
          <Text variant="subhead" color="ink" weight="bold" style={{ marginBottom: 4 }}>
            Empanelled Healthcare Hubs
          </Text>

          {POPULAR_LOCALITIES.map((loc) => {
            const isSelected = selectedLocality.toLowerCase().includes(loc.name.split(',')[0].toLowerCase());
            return (
              <Pressable
                key={loc.name}
                accessibilityRole="button"
                accessibilityLabel={`Select ${loc.name}, ${loc.hospitals} hospitals`}
                onPress={() => handleSelectLocality(loc)}
                style={[
                  styles.localityRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                    borderWidth: isSelected ? 2 : borders.width,
                    borderRadius: radii.md,
                    padding: spacing.md,
                  },
                ]}
              >
                <View style={styles.localityLeft}>
                  <Icon name="pin" size={18} tone={isSelected ? 'primary' : 'muted'} />
                  <View style={{ gap: 2 }}>
                    <Text variant="body" color={isSelected ? 'primary' : 'ink'} weight={isSelected ? 'bold' : 'regular'}>
                      {loc.name}
                    </Text>
                    <Text variant="caption" color="muted">
                      {loc.hub} • {loc.hospitals} hospitals
                    </Text>
                  </View>
                </View>
                {isSelected ? <Icon name="check" size={18} tone="primary" /> : null}
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Address & Actions Footer */}
        <View
          style={[
            styles.footer,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              borderTopWidth: borders.width,
              padding: spacing.md,
              gap: spacing.sm,
            },
          ]}
        >
          {/* Use My Current Location Button */}
          <Button
            variant="secondary"
            label="Use my current GPS location"
            onPress={handleUseCurrentLocation}
          />

          {/* Confirm Button */}
          <Button
            variant="primary"
            label="Confirm Location"
            onPress={handleConfirm}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  closeButton: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    marginBottom: 4,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 14,
  },
  noticeBanner: {
    padding: 8,
    borderRadius: 8,
    marginTop: 6,
    marginBottom: 4,
  },
  radarCard: {
    gap: 6,
  },
  pillActive: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  coordsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scrollList: {
    flex: 1,
  },
  localityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  localityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  footer: {
    flexDirection: 'column',
  },
});
