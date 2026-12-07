import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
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

/** A bus arriving now (0 min) is "imminent" and gets the flashy, animated state. */
export const IMMINENT_MINUTES = 0;

export interface ArrivalRowProps {
  arrival: Arrival;
  /** Line colour from GTFS (hex without `#`), when the line is known. */
  lineColor?: string;
  /** GTFS `route_text_color`; derived from the background when absent. */
  lineTextColor?: string;
  /** Tapped when the user presses the line badge: opens that line's stops. */
  onPressLine?: () => void;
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

export function ArrivalRow({ arrival, lineColor, lineTextColor, onPressLine }: ArrivalRowProps) {
  const { t } = useTranslation();
  const colors = useAppColors();
  const styles = useThemedStyles(createStyles);
  const badgeColor = getBadgeBackgroundColor(lineColor, colors.primary);
  // Many routes ship without `route_text_color`; derive a legible one so the line
  // code stays readable on light backgrounds.
  const badgeTextColor = getBadgeTextColor(badgeColor, lineTextColor);

  const imminent = arrival.minutes <= IMMINENT_MINUTES;

  // A single Animated.Value drives the row highlight: it animates 0 → 1 once
  // when the bus becomes "arriving now" (row grows to double height + tint fades
  // in) and 1 → 0 once when it stops being imminent. No looping.
  const [highlight] = useState(() => new Animated.Value(0));
  // A second value makes the "Ahora" capsule pulsate (scale + opacity) while the
  // bus is arriving now.
  const [pulse] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.timing(highlight, {
      toValue: imminent ? 1 : 0,
      duration: 300,
      useNativeDriver: false, // height/padding are layout props
    }).start();
  }, [imminent, highlight]);

  useEffect(() => {
    if (!imminent) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.55,
          duration: 550,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 550,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [imminent, pulse]);

  const rowPadding = highlight.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 40], // ~double the normal row height
  });
  const rowBackground = highlight.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.surface, colors.errorContainer],
  });
  const pillScale = pulse.interpolate({
    inputRange: [0.55, 1],
    outputRange: [1.18, 1],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        { paddingVertical: rowPadding, backgroundColor: rowBackground },
      ]}
    >
      <Pressable
        style={styles.badge}
        onPress={onPressLine}
        accessibilityRole={onPressLine ? 'button' : undefined}
        accessibilityLabel={
          onPressLine
            ? t('openLine', { ns: 'translation', line: arrival.lineCode })
            : undefined
        }
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <View style={[styles.badge, { backgroundColor: badgeColor }]}>
          <Text style={[styles.badgeText, { color: badgeTextColor }]}>
            {arrival.lineCode}
          </Text>
        </View>
      </Pressable>
      <View style={styles.info}>
        <Text style={styles.destination} numberOfLines={2}>
          {arrival.destination}
        </Text>
      </View>
      <Animated.View
        style={[
          styles.minutesPill,
          imminent && styles.minutesPillImminent,
          imminent && { opacity: pulse, transform: [{ scale: pillScale }] },
        ]}
      >
        <Text style={[styles.minutes, imminent && styles.minutesImminent]}>
          {formatArrivalMinutes(arrival.minutes, t, i18n.language)}
        </Text>
      </Animated.View>
    </Animated.View>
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
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999, // capsule
    alignItems: 'center',
    justifyContent: 'center',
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
