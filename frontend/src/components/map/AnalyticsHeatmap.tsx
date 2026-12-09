import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppMap,
  AppMapClusters,
  AppMapHeat,
  type HotspotPoint,
} from './AppMap';

export interface AnalyticsHeatmapProps {
  points: HotspotPoint[];
  heightClassName?: string;
}

const DEFAULT_CENTER = { lat: 13.07, lng: 80.26 };

export const AnalyticsHeatmap: React.FC<AnalyticsHeatmapProps> = ({
  points,
  heightClassName = 'h-72 sm:h-80',
}) => {
  const { t } = useTranslation();

  const mapCenter = useMemo(() => {
    if (points.length === 0) return DEFAULT_CENTER;
    const sum = points.reduce(
      (acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }),
      { lat: 0, lng: 0 }
    );
    return {
      lat: Number((sum.lat / points.length).toFixed(6)),
      lng: Number((sum.lng / points.length).toFixed(6)),
    };
  }, [points]);

  if (points.length === 0) {
    return (
      <div
        data-testid="analytics-heatmap-empty"
        className={`flex items-center justify-center rounded-lg border border-dashed border-border bg-surface-muted/40 p-4 text-center text-xs text-ink-muted ${heightClassName}`}
      >
        {t('map.noHotspots', 'No hotspot coordinates available for the current filters.')}
      </div>
    );
  }

  return (
    <AppMap
      center={mapCenter}
      zoom={12}
      interactive
      heightClassName={heightClassName}
      ariaLabel={t('analytics.hotspotMap', 'Hotspot heatmap & repeat locations')}
    >
      <AppMapHeat points={points} />
      <AppMapClusters
        points={points}
        reportsSuffix={t('map.hotspotReportsSuffix', 'reports')}
      />
    </AppMap>
  );
};

export default AnalyticsHeatmap;
