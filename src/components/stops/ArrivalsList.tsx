import { Text } from 'react-native-paper';
import { FlatList, StyleSheet, View } from 'react-native';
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
  /** Tapped when the user presses a line badge: opens that line's stops. */
  onPressLine?: (arrival: Arrival) => void;
  onRefresh: () => void;
  refreshing?: boolean;
}

export function ArrivalsList({
  arrivals,
  isLoading,
  error,
  lineColorFor,
  lineTextColorFor,
  onRefresh,
  refreshing = false,
  onPressLine,
}: ArrivalsListProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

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

  return (
    <FlatList
      data={arrivals}
      keyExtractor={(item, index) =>
        `${item.lineCode}-${item.scheduledTime}-${index}`
      }
      renderItem={({ item }) => (
        <ArrivalRow
          arrival={item}
          lineColor={lineColorFor?.(item.lineCode)}
          lineTextColor={lineTextColorFor?.(item.lineCode)}
          onPressLine={() => onPressLine?.(item)}
        />
      )}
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
