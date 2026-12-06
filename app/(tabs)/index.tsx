import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MapView } from '@/components/map';
import { StopCard } from '@/components/map/StopCard.native';
import { LineCard } from '@/components/map/LineCard.native';
import { useLines } from '@/hooks/useLines';
import { Stop } from '@/types/gtfs';
import { gtfsService } from '@/services/gtfs';
import { useThemedStyles } from '@/constants/themes';
import type { AppColors } from '@/constants/colors';

export default function MapScreen() {
  const router = useRouter();
  const { loadLines, routes } = useLines();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{
    lineId?: string;
    stopId?: string;
    lat?: string;
    lon?: string;
  }>();

  // Don't auto-select a route on initial load — show all bus stops by default.
  // A route can be selected from the lines list or via URL params.
  const lineId =
    typeof params.stopId === 'string'
      ? undefined
      : typeof params.lineId === 'string'
      ? params.lineId
      : undefined;

  // Arriving from "Show on map" on the stop screen: centre on those coordinates.
  const focusStop = useMemo(() => {
    const lat = Number.parseFloat(params.lat ?? '');
    const lon = Number.parseFloat(params.lon ?? '');
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { latitude: lat, longitude: lon };
  }, [params.lat, params.lon]);

  // Look up the focused stop for the StopCard overlay. The lines serving it are
  // already drawn on the map (one coloured circle per line on the marker), so
  // the card only needs the stop itself.
  const focusedStop = useMemo(() => {
    if (!params.stopId) return null;
    return gtfsService.getStop(params.stopId) ?? null;
  }, [params.stopId]);

  useEffect(() => {
    loadLines();
  }, [loadLines]);

  const handleStopPress = (stop: Stop) => {
    router.push(`/stop/${stop.stop_id}`);
  };

  const handleBusPress = (bus: { id: string; latitude: number; longitude: number }) => {
    // Bus tracking lands in a later phase; keep the tap from feeling dead.
    void bus;
  };

  // Clearing the focused-stop params resets the map filter, so every stop and
  // line becomes visible again.
  const handleCloseStopCard = () => {
    router.setParams({ stopId: undefined, lat: undefined, lon: undefined });
  };

  // Resolve the selected line's display name for the LineCard overlay.
  const selectedLine = useMemo(() => {
    if (!lineId) return null;
    return routes.find((r) => r.route_id === lineId) ?? null;
  }, [lineId, routes]);

  // Clearing the selected-line param resets the map filter, so every stop and
  // line becomes visible again — mirrors the stop card's close action.
  const handleCloseLineCard = () => {
    router.setParams({ lineId: undefined });
  };

  return (
    <View style={[styles.container]}>
      <MapView
        initialRegion={{ latitude: 37.1773, longitude: -3.5986, zoomLevel: 13 }}
        selectedLineId={lineId}
        focusStop={focusStop}
        focusStopId={typeof params.stopId === 'string' ? params.stopId : undefined}
        onStopPress={handleStopPress}
        onBusPress={handleBusPress}
      />
      {focusedStop && (
        <View style={styles.cardContainer}>
          <StopCard stop={focusedStop} onClose={handleCloseStopCard} />
        </View>
      )}
      {!focusedStop && selectedLine && (
        <View style={styles.cardContainer}>
          <LineCard
            lineName={selectedLine.route_short_name || selectedLine.route_long_name || ''}
            onClose={handleCloseLineCard}
          />
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  cardContainer: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    zIndex: 200,
    pointerEvents: 'box-none',
  },
});