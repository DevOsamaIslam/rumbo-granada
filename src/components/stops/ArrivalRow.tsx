import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useAppColors, useThemedStyles } from '@/constants/themes';
import type { AppColors } from '@/constants/colors';
import { formatCountdown } from '@/utils/gtfs';
import { formatNumber } from '@/utils/format';
import { isRtlLanguage } from '@/utils/rtl';
import i18n from '@/i18n';
import { getBadgeBackgroundColor, getBadgeTextColor } from '@/utils/colors';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { Arrival } from '@/types/api';

/** A bus at or under this many minutes is "imminent" and gets the flashy state. */
export const IMMINENT_MINUTES = 1;

export interface ArrivalRowProps {
  arrival: Arrival;
  /** Line colour from GTFS (hex without `#`), when the line is known. */
  lineColor?: string;
  /** GTFS `route_text_color`; derived from the background when absent. */
  lineTextColor?: string;
}

/** Formats the countdown shown on the right of a row. */
/**
 * Formats the countdown shown on the right of a row.
 *
 * Latin locales keep the compact `12 min` / `1h 15min` format, while RTL
 * locales (Arabic) render Arabic-Indic digits and use the short unit labels
 * from the translation files.
 */
export function formatArrivalMinutes(
  minutes: number,
  t: TFunction,
  language: string = 'es',
): string {
  if (minutes <= 0) return t('now');
  if (!isRtlLanguage(language)) return formatCountdown(minutes);

  const n = (value: number) => formatNumber(value, language);
  if (minutes < 60) return `${n(minutes)} ${t('minutesShort')}`;

  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0
    ? `${n(hours)}${t('hourShort')} ${n(mins)}${t('minutesShort')}`
    : `${n(hours)}${t('hourShort')}`;
}

export function ArrivalRow({ arrival, lineColor, lineTextColor }: ArrivalRowProps) {
  const { t } = useTranslation();
  const colors = useAppColors();
  const styles = useThemedStyles(createStyles);
  const badgeColor = getBadgeBackgroundColor(lineColor, colors.primary);
  // Many routes ship without `route_text_color`; derive a legible one so the line
  // code stays readable on light backgrounds.
  const badgeTextColor = getBadgeTextColor(badgeColor, lineTextColor);

  const imminent = arrival.minutes <= IMMINENT_MINUTES;

  // Pulse the countdown pill while the bus is imminent (1 → 0.35 opacity, 700ms
  // loop). The animation only runs for imminent rows, so idle lists stay still.
  // A lazy useState keeps the Animated.Value stable without a ref read in render.
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!imminent) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.35,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [imminent, pulse]);

  return (
    <View style={[styles.container, imminent && styles.containerImminent]}>
      <View style={[styles.badge, { backgroundColor: badgeColor }]}>
        <Text style={[styles.badgeText, { color: badgeTextColor }]}>
          {arrival.lineCode}
        </Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.destination} numberOfLines={2}>
          {arrival.destination}
        </Text>
      </View>
      <Animated.View style={[styles.minutesPill, imminent && styles.minutesPillImminent, imminent && { opacity: pulse }]}>
        <Text style={[styles.minutes, imminent && styles.minutesImminent]}>
          {formatArrivalMinutes(arrival.minutes, t, i18n.language)}
        </Text>
      </Animated.View>
    </View>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
  },
  containerImminent: {
    backgroundColor: colors.errorContainer,
  },
  badge: {
    minWidth: 44,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  badgeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  info: {
    flex: 1,
    gap: 2,
  },
  destination: {
    fontSize: 15,
    color: colors.onSurface,
  },
  minutesPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  minutesPillImminent: {
    backgroundColor: colors.error,
  },
  minutes: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
  minutesImminent: {
    color: colors.onError,
    letterSpacing: 0.5,
  },
});
