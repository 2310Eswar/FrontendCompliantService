import React from 'react';
import { useTranslation } from 'react-i18next';
import { AppMap, AppMapGeoJsonLayer } from './AppMap';

export interface WardBoundaryMapProps {
  boundary?: { type?: string; coordinates?: unknown } | null;
  wardName?: string;
}

const DEFAULT_CENTER = { lat: 13.07, lng: 80.26 };

export const WardBoundaryMap: React.FC<WardBoundaryMapProps> = ({ boundary, wardName }) => {
  const { t } = useTranslation();

  if (!boundary?.coordinates) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-border bg-surface-muted/40 p-4 text-center text-xs text-ink-muted">
        {t('map.noBoundaryLoaded', 'No GeoJSON boundary loaded for this ward.')}
      </div>
    );
  }

  return (
    <AppMap
      center={DEFAULT_CENTER}
      zoom={12}
      interactive={false}
      heightClassName="h-56"
      ariaLabel={
        wardName
          ? t('map.wardBoundaryLabel', {
              name: wardName,
              defaultValue: 'Ward boundary: {{name}}',
            })
          : undefined
      }
    >
      <AppMapGeoJsonLayer geometry={boundary} label={wardName} />
    </AppMap>
  );
};

export default WardBoundaryMap;
