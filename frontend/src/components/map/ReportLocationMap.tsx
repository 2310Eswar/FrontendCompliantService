import React from 'react';
import { Crosshair, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  AppMap,
  AppMapCircle,
  AppMapGeoJsonLayer,
  AppMapPin,
  type AppMapFallbackContext,
} from './AppMap';

export interface ReportLocationMapProps {
  latitude: number;
  longitude: number;
  accuracyMeters?: number | null;
  interactive?: boolean;
  onChange?: (lat: number, lng: number) => void;
  heightClassName?: string;
  wardBoundary?: { type?: string; coordinates?: unknown } | null;
  wardName?: string;
  onLocate?: () => void;
  locating?: boolean;
  fallbackContext?: AppMapFallbackContext;
  ariaLabel?: string;
}

export const ReportLocationMap: React.FC<ReportLocationMapProps> = ({
  latitude,
  longitude,
  accuracyMeters,
  interactive = true,
  onChange,
  heightClassName = 'h-72 sm:h-80',
  wardBoundary,
  wardName,
  onLocate,
  locating = false,
  fallbackContext,
  ariaLabel,
}) => {
  const { t } = useTranslation();

  const overlayTopRight =
    interactive && onLocate ? (
      <button
        type="button"
        data-testid="map-locate-btn"
        onClick={onLocate}
        disabled={locating}
        aria-label={t('report.centerOnGpsAria', 'Center map on current GPS location')}
        title={t('report.centerOnGpsAria', 'Center map on current GPS location')}
        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-surface/95 text-ink shadow-md backdrop-blur transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
      >
        {locating ? (
          <Loader2 className="h-5 w-5 animate-spin text-brand" aria-hidden="true" />
        ) : (
          <Crosshair className="h-5 w-5 text-brand" aria-hidden="true" />
        )}
      </button>
    ) : undefined;

  return (
    <AppMap
      center={{ lat: latitude, lng: longitude }}
      zoom={15}
      interactive={interactive}
      heightClassName={heightClassName}
      ariaLabel={ariaLabel ?? t('map.ariaLabel', 'Interactive municipal complaint map')}
      onClick={interactive && onChange ? onChange : undefined}
      overlayTopRight={overlayTopRight}
      fallbackContext={fallbackContext}
    >
      {Boolean(wardBoundary?.coordinates) && wardBoundary && (
        <AppMapGeoJsonLayer geometry={wardBoundary} label={wardName} />
      )}
      <AppMapCircle
        center={{ lat: latitude, lng: longitude }}
        radiusMeters={accuracyMeters && accuracyMeters > 0 ? accuracyMeters : 0}
      />
      <AppMapPin
        position={{ lat: latitude, lng: longitude }}
        draggable={interactive}
        onDragEnd={interactive && onChange ? onChange : undefined}
      />
    </AppMap>
  );
};

export default ReportLocationMap;
