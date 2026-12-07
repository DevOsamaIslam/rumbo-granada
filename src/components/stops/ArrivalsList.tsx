import { Text } from 'react-native-paper';
import { FlatList, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';
import { ArrivalRow } from './ArrivalRow';
import { useThemedStyles } from '@/constants/themes';
import type { AppColors } from '@/constants/colors';
import { useTranslation } from 'react-i18next';
import { SkeletonListItem } from '@/components/common/Skeleton';
import type { Arrival } from '@/types/api';

export interface ArrivalsListProps {
  arrivals: Arrival[];
  isLoading: boolean;
  error: Error | null;
  /** Colour lookup by GTFS `route_short_name`, used for the line badge. */
  lineColorFor?: (lineCode: string) => string | undefined;
  /** Text colour lookup for the badge; derived from the background when absent. */
  lineTextColorFor?: (lineCode: string) => string | undefined;
  onRefresh: () => void;
  refreshing?: boolean;
  /** True when the app is backgrounded; countdowns use adjusted minutes. */
  isInBackground?: boolean;
  /** Computes background-adjusted minutes for a single arrival row. */
  getBackgroundAdjustedMinute?: (
    lineCode: string,
    scheduledTime: string,
  ) => number | null;
}

export function ArrivalsList({
  arrivals,
  isLoading,
  error,
  lineColorFor,
  lineTextColorFor,
  onRefresh,
  refreshing = false,
  isInBackground = false,
  getBackgroundAdjustedMinute,
}: ArrivalsListProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  // When backgrounded, compute adjusted minutes per arrival and drop buses
  // that have already arrived (adjusted <= 0) so the list stays accurate
  // without new API calls.
  const displayItems = useMemo(() => {
    if (!isInBackground || !getBackgroundAdjustedMinute) return arrivals;
    return arrivals.filter((item) => {
      const adjusted = getBackgroundAdjustedMinute(
        item.lineCode,
        item.scheduledTime,
      );
      return adjusted !== null && adjusted > 0;
    });
  }, [arrivals, isInBackground, getBackgroundAdjustedMinute]);

  // All buses have arrived while backgrounded: prompt the user to refresh.
  const allGone =
    isInBackground &&
    arrivals.length > 0 &&
    displayItems.length === 0;

  if (isLoading && arrivals.length === 0) {
    return (
      <View
        style={styles.skeletonContainer}
        accessibilityLabel={t('loadingArrivals', { ns: 'translation' })}
      >
        {[...Array(4)].map((_, i) => (
          <SkeletonListItem key={i} />
        ))}
      </View>
    );
  }

  if (error && arrivals.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>
          {t('failedToLoadArrivals', { ns: 'translation' })}
        </Text>
        <Text style={styles.errorDetail}>{error.message}</Text>
      </View>
    );
  }

  if (allGone) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>{t('openAppToRefresh')}</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={displayItems}
      keyExtractor={(item, index) =>
        `${item.lineCode}-${item.scheduledTime}-${index}`
      }
      renderItem={({ item }) => {
        const adjusted = getBackgroundAdjustedMinute
          ? getBackgroundAdjustedMinute(item.lineCode, item.scheduledTime)
          : null;
        return (
          <ArrivalRow
            arrival={item}
            lineColor={lineColorFor?.(item.lineCode)}
            lineTextColor={lineTextColorFor?.(item.lineCode)}
            adjustedMinutes={adjusted ?? null}
            approximate={isInBackground}
          />
        );
      }}
      refreshing={refreshing}
      onRefresh={onRefresh}
      ListEmptyComponent={
        <View style={styles.centered}>
          <Text style={styles.emptyText}>{t('noScheduledBuses', { ns: 'translation' })}</Text>
        </View>
      }
      contentContainerStyle={styles.content}
    />
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  skeletonContainer: {
    padding: 8,
  },
  content: {
    paddingBottom: 24,
  },
  emptyText: {
    fontSize: 15,
    color: colors.outline,
  },
  errorTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.error,
    textAlign: 'center',
  },
  errorDetail: {
    fontSize: 13,
    color: colors.error,
    textAlign: 'center',
  },
});
