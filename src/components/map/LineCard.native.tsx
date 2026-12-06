import React from "react";
import { StyleSheet, View, Text } from "react-native";
import { IconButton } from "react-native-paper";
import { useAppColors, useThemedStyles } from "@/constants/themes";
import type { AppColors } from "@/constants/colors";
import { useTranslation } from "react-i18next";

interface LineCardProps {
  /** Short name of the line currently drawn on the map, e.g. "33". */
  lineName: string;
  /**
   * Clears the selected line and resets the map filter. Exposed as the card's
   * cancel icon: while a line is selected the map only shows that line's
   * stops/polyline, so the card is the only way back to the unfiltered map.
   */
  onClose: () => void;
}

/**
 * Overlay shown on the map while a single line is selected. Mirrors `StopCard`:
 * it carries the line's identity and the cancel action that clears the filter.
 */
export function LineCard({ lineName, onClose }: LineCardProps) {
  const { t } = useTranslation();
  const colors = useAppColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.label}>{t('lineOnMap', { ns: 'translation' })}</Text>
            <Text style={styles.name}>{lineName}</Text>
          </View>
          <IconButton
            icon="close"
            size={22}
            iconColor={colors.onSurfaceVariant}
            onPress={onClose}
            accessibilityLabel={t('closeLineCard', { ns: 'translation' })}
            testID="line-card-close"
            style={styles.closeButton}
          />
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-start",
    paddingTop: 56,
    paddingHorizontal: 16,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
    maxWidth: 320,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  label: {
    fontSize: 12,
    color: colors.outline,
  },
  name: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.onSurface,
  },
  closeButton: {
    marginTop: -8,
    marginEnd: -8,
  },
});

export default LineCard;