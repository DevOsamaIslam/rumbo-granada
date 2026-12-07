import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { gtfsService } from '@/services/gtfs';
import { getStopBadgeLabel } from './StopItem';
import { useTranslation } from 'react-i18next';
import { useThemedStyles } from '@/constants/themes';
import type { AppColors } from '@/constants/colors';
import type { Route, Stop } from '@/types/gtfs';

export interface LineStopsModalProps {
  visible: boolean;
  /** The line whose stops to show. Null renders nothing. */
  route: Route | null;
  /** The stop the user is currently at (the parada page's stop): the list
   *  starts from it and it is marked. */
  currentStopId: string;
  /**
   * Optional direction hint (e.g. a live arrival's destination / trip headsign).
   * When provided, the trip whose headsign matches it is used so the stops
   * shown follow the exact direction of the bus the user tapped.
   */
  tripHeadsign?: string;
  onClose: () => void;
  /** Optional: tapping an upcoming stop (e.g. to open that stop's detail). */
  onPressStop?: (stop: Stop) => void;
}

/**
 * Sheet showing a line's stops starting from the current stop, which is marked.
 * Opened from the parada screen when the user taps a line in either the
 * arrivals or the lines tab.
 */
export function LineStopsModal({
  visible,
  route,
  currentStopId,
  tripHeadsign,
  onClose,
  onPressStop,
}: LineStopsModalProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [stops, setStops] = useState<Stop[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const load = useCallback(async () => {
    if (!route) return;
    setIsLoading(true);
    try {
      await gtfsService.load();
      setStops(
        gtfsService.getOrderedStopsForRouteFromStop(
          route.route_id,
          currentStopId,
          tripHeadsign,
        ),
      );
    } catch {
      setStops([]);
    } finally {
      setIsLoading(false);
    }
  }, [route, currentStopId, tripHeadsign]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (!route) return null;

  const currentIndex = stops.findIndex((stop) => stop.stop_id === currentStopId);
  // Upcoming stops starting from the current stop; when the current stop isn't
  // on this line (GTFS/live mismatch) fall back to the full list unmarked.
  const upcoming = currentIndex >= 0 ? stops.slice(currentIndex) : stops;

  return (
    <Modal
      visible={visible}
      transparent
      animationType='fade'
      onRequestClose={onClose}
      accessibilityViewIsModal
    >
      <Pressable style={styles.backdrop} onPress={onClose} hitSlop={{ top: 24, bottom: 24, left: 24, right: 24 }} />
      <View style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>
            {t('lineStopsTitle', { ns: 'translation', line: route.route_short_name })}
          </Text>
          <IconButton
            icon='close'
            onPress={onClose}
            accessibilityLabel={t('close', { ns: 'translation' })}
          />
        </View>

        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {isLoading ? (
            <View style={styles.loadingRow}>
              <Text style={styles.mutedText}>{t('loadingStops', { ns: 'translation' })}</Text>
            </View>
          ) : upcoming.length === 0 ? (
            <Text style={styles.emptyText}>{t('noLineStops', { ns: 'translation' })}</Text>
          ) : (
            upcoming.map((stop, index) => {
              const isCurrent = index === 0 && currentIndex >= 0;
              return (
                <Pressable
                  key={stop.stop_id}
                  style={[styles.stopRow, isCurrent && styles.stopRowCurrent]}
                  onPress={() => onPressStop?.(stop)}
                  accessibilityRole='button'
                  accessibilityLabel={t('stopAccessibility', {
                    ns: 'translation',
                    stopName: stop.stop_name,
                  })}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <View style={[styles.badge, isCurrent && styles.badgeCurrent]}>
                    <Text style={[styles.badgeText, isCurrent && styles.badgeTextCurrent]}>
                      {getStopBadgeLabel(stop)}
                    </Text>
                  </View>
                  <View style={styles.info}>
                    <Text
                      style={[styles.stopName, isCurrent && styles.stopNameCurrent]}
                      numberOfLines={1}
                    >
                      {stop.stop_name}
                    </Text>
                    {isCurrent && (
                      <Text style={styles.currentStopChip}>
                        {t('currentStop', { ns: 'translation' })}
                      </Text>
                    )}
                  </View>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      justifyContent: 'center',
    },
    sheet: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      margin: 24,
      maxHeight: '90%',
      padding: 16,
      gap: 12,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    title: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.onSurface,
    },
    loadingRow: {
      paddingVertical: 24,
      alignItems: 'center',
    },
    mutedText: {
      fontSize: 14,
      color: colors.outline,
      textAlign: 'center',
    },
    emptyText: {
      fontSize: 14,
      color: colors.outline,
      textAlign: 'center',
      marginVertical: 24,
    },
    stopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.outlineVariant,
    },
    stopRowCurrent: {
      backgroundColor: colors.primaryContainer,
      borderLeftWidth: 4,
      borderLeftColor: colors.primary,
    },
    badge: {
      minWidth: 44,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.tertiary,
    },
    badgeCurrent: {
      backgroundColor: colors.primary,
      borderWidth: 2,
      borderColor: colors.onPrimary,
    },
    badgeText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.onTertiary,
    },
    badgeTextCurrent: {
      color: colors.onPrimary,
    },
    info: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    stopName: {
      fontSize: 15,
      color: colors.onSurface,
      flex: 1,
    },
    stopNameCurrent: {
      fontWeight: '700',
    },
    currentStopChip: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.primary,
    },
    listContent: {
      gap: 4,
      paddingBottom: 8,
    },
  });
