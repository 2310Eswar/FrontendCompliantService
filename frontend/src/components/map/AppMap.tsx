import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Circle,
  ColorScheme,
  Map as GoogleMapCanvas,
  Marker,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MarkerClusterer, SuperClusterAlgorithm } from '@googlemaps/markerclusterer';
import { AlertTriangle, Crosshair, MapPin, RefreshCw, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/context/ThemeContext';
import { Button } from '@/components/ui/Button';
import { buildHeatmapCircles, type HotspotPoint } from './heatmapUtils';
import {
  getForcedMapFailure,
  getGoogleMapsConfig,
  isAuthFailureActive,
  isMockMapsMode,
  subscribeGmAuthFailure,
  type MapFailureReason,
} from './mapConfig';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export type { HotspotPoint };

interface AppMapInternalContextValue {
  mockMode: boolean;
  hasMapId: boolean;
}

const AppMapInternalContext = createContext<AppMapInternalContextValue>({
  mockMode: false,
  hasMapId: false,
});

function toRoundedLatLng(lat: number, lng: number): LatLngLiteral {
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

function approxMetersBetween(a: LatLngLiteral, b: LatLngLiteral): number {
  const latDiff = (a.lat - b.lat) * 111_320;
  const lngDiff = (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(latDiff, lngDiff);
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const MapCameraSync: React.FC<{ center: LatLngLiteral; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  const prevCenterRef = useRef<LatLngLiteral | null>(null);
  const prevZoomRef = useRef<number | null>(null);

  useEffect(() => {
    if (!map) return;

    const prev = prevCenterRef.current;
    if (!prev || approxMetersBetween(prev, center) > 2) {
      if (prefersReducedMotion()) {
        map.setCenter(center);
      } else {
        map.panTo(center);
      }
      prevCenterRef.current = center;
    }

    if (prevZoomRef.current === null) {
      prevZoomRef.current = zoom;
    } else if (prevZoomRef.current !== zoom) {
      map.setZoom(zoom);
      prevZoomRef.current = zoom;
    }
  }, [map, center, zoom]);

  return null;
};

const ApiFailureObserver: React.FC<{ onFailure: (reason: MapFailureReason) => void }> = ({
  onFailure,
}) => {
  const status = useApiLoadingStatus();

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE) {
      onFailure('AUTH_FAILURE');
    } else if (status === APILoadingStatus.FAILED) {
      onFailure('LOAD_ERROR');
    }
  }, [status, onFailure]);

  return null;
};

export interface AppMapFallbackContext {
  addressInput?: React.ReactNode;
  nearbyList?: React.ReactNode;
  onCentreServiceArea?: () => void;
  manualNote?: string;
}

export interface AppMapProps {
  center: LatLngLiteral;
  zoom?: number;
  interactive?: boolean;
  heightClassName?: string;
  className?: string;
  ariaLabel?: string;
  onClick?: (lat: number, lng: number) => void;
  overlayTopRight?: React.ReactNode;
  overlayBottomLeft?: React.ReactNode;
  fallbackContext?: AppMapFallbackContext;
  forceFailure?: MapFailureReason | null;
  children?: React.ReactNode;
}

const MapFallbackPanel: React.FC<{
  reason: MapFailureReason;
  heightClassName: string;
  className?: string;
  fallbackContext?: AppMapFallbackContext;
  onRetry?: () => void;
}> = ({ reason, heightClassName, className = '', fallbackContext, onRetry }) => {
  const { t } = useTranslation();

  let title = t('map.loadErrorTitle', 'Map temporarily unavailable');
  let body = t(
    'map.loadErrorBody',
    'You can still enter the street address manually and submit or review your complaint.'
  );
  let Icon = AlertTriangle;

  if (reason === 'MISSING_KEY') {
    title = t('map.missingKeyTitle', 'Google Maps setup required');
    body = t(
      'map.missingKeyBody',
      'Set VITE_GOOGLE_MAPS_API_KEY and VITE_GOOGLE_MAPS_MAP_ID in frontend/.env.local to display interactive Google Maps. Manual address entry continues to work.'
    );
  } else if (reason === 'AUTH_FAILURE') {
    title = t('map.authFailedTitle', 'Google Maps authorization or billing error');
    body = t(
      'map.authFailedBody',
      'Check referrer restrictions, enabled Maps JavaScript API, and billing settings for this project. Manual address entry continues to work.'
    );
  } else if (reason === 'OFFLINE') {
    title = t('map.offlineTitle', 'You appear to be offline');
    body = t(
      'map.offlineBody',
      'Map tiles require an active connection. Enter a landmark or address manually to proceed.'
    );
    Icon = WifiOff;
  }

  return (
    <div
      data-testid="map-fallback-panel"
      role="region"
      aria-label={title}
      className={`flex min-h-[14rem] flex-col justify-between gap-3 rounded-lg border border-border bg-surface-muted/70 p-4 text-ink ${heightClassName} ${className}`}
    >
      <div className="space-y-2">
        <div className="flex items-start gap-2.5">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-amber-signal" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-ink">{title}</h3>
            <p className="text-xs text-ink-muted">{body}</p>
            {fallbackContext?.manualNote && (
              <p className="text-xs font-medium text-amber-text">{fallbackContext.manualNote}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {fallbackContext?.onCentreServiceArea && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              leftIcon={<Crosshair className="h-4 w-4" aria-hidden="true" />}
              onClick={fallbackContext.onCentreServiceArea}
            >
              {t('report.resetPin', 'Centre the map on the service area')}
            </Button>
          )}
          {onRetry && (reason === 'LOAD_ERROR' || reason === 'OFFLINE') && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              onClick={onRetry}
            >
              {t('map.retryLoad', 'Retry map')}
            </Button>
          )}
        </div>
      </div>

      {fallbackContext?.addressInput}
      {fallbackContext?.nearbyList}
    </div>
  );
};

export const AppMap: React.FC<AppMapProps> = ({
  center,
  zoom = 15,
  interactive = true,
  heightClassName = 'h-72 sm:h-80',
  className = '',
  ariaLabel,
  onClick,
  overlayTopRight,
  overlayBottomLeft,
  fallbackContext,
  forceFailure = null,
  children,
}) => {
  const { t, i18n } = useTranslation();
  const { resolvedTheme } = useTheme();
  const cfg = useMemo(() => getGoogleMapsConfig(), []);
  const mockMode = isMockMapsMode();

  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [authFailed, setAuthFailed] = useState(() => isAuthFailureActive());
  const [loadFailure, setLoadFailure] = useState<MapFailureReason | null>(null);
  const [providerAttempt, setProviderAttempt] = useState(0);

  // Freeze initial camera props so parent state changes never re-create the Map instance
  const initialCenterRef = useRef<LatLngLiteral>(center);
  const initialZoomRef = useRef<number>(zoom);
  const initialLanguageRef = useRef<string>(i18n.language?.startsWith('ta') ? 'ta' : 'en');

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const unsubAuth = subscribeGmAuthFailure(() => setAuthFailed(true));
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsubAuth();
    };
  }, []);

  const forced = forceFailure ?? getForcedMapFailure();
  const activeFailure: MapFailureReason | null = forced
    ? forced
    : mockMode
      ? null
      : !cfg.hasApiKey
        ? 'MISSING_KEY'
        : authFailed
          ? 'AUTH_FAILURE'
          : !online
            ? 'OFFLINE'
            : loadFailure;

  if (activeFailure) {
    return (
      <MapFallbackPanel
        reason={activeFailure}
        heightClassName={heightClassName}
        className={className}
        fallbackContext={fallbackContext}
        onRetry={() => {
          setLoadFailure(null);
          setProviderAttempt((n) => n + 1);
        }}
      />
    );
  }

  const label = ariaLabel ?? t('map.ariaLabel', 'Interactive municipal complaint map');

  if (mockMode) {
    return (
      <AppMapInternalContext.Provider value={{ mockMode: true, hasMapId: cfg.hasMapId }}>
        <div
          data-testid="app-map-canvas"
          role="application"
          aria-label={label}
          className={`relative overflow-hidden rounded-lg border border-border bg-surface-muted ${heightClassName} ${className}`}
          onClick={(e) => {
            if (!interactive || !onClick) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const dx = (e.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width, 1);
            const dy = ((rect.top + rect.height / 2) - e.clientY) / Math.max(rect.height, 1);
            const next = toRoundedLatLng(center.lat + dy * 0.01, center.lng + dx * 0.01);
            onClick(next.lat, next.lng);
          }}
        >
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(13,92,99,0.08),transparent_70%)]" />
          {children}
          {overlayTopRight && (
            <div
              className="pointer-events-auto absolute right-3 top-3 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              {overlayTopRight}
            </div>
          )}
          {overlayBottomLeft && (
            <div
              className="pointer-events-auto absolute bottom-3 left-3 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              {overlayBottomLeft}
            </div>
          )}
        </div>
      </AppMapInternalContext.Provider>
    );
  }

  return (
    <AppMapInternalContext.Provider value={{ mockMode: false, hasMapId: cfg.hasMapId }}>
      <div
        data-testid="app-map-canvas"
        role="region"
        aria-label={label}
        className={`relative overflow-hidden rounded-lg border border-border bg-surface-muted ${heightClassName} ${className}`}
      >
        <APIProvider
          key={providerAttempt}
          apiKey={cfg.apiKey}
          libraries={['maps', 'marker']}
          language={initialLanguageRef.current}
          region="IN"
          authReferrerPolicy="origin"
          onError={() => setLoadFailure('LOAD_ERROR')}
        >
          <ApiFailureObserver onFailure={setLoadFailure} />
          <GoogleMapCanvas
            defaultCenter={initialCenterRef.current}
            defaultZoom={initialZoomRef.current}
            mapId={cfg.hasMapId ? cfg.mapId : undefined}
            colorScheme={resolvedTheme === 'dark' ? ColorScheme.DARK : ColorScheme.LIGHT}
            gestureHandling={interactive ? 'greedy' : 'cooperative'}
            disableDefaultUI={!interactive}
            zoomControl={interactive}
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={false}
            className="h-full w-full"
            onClick={(ev) => {
              if (!interactive || !onClick || !ev.detail.latLng) return;
              const next = toRoundedLatLng(ev.detail.latLng.lat, ev.detail.latLng.lng);
              onClick(next.lat, next.lng);
            }}
          >
            <MapCameraSync center={center} zoom={zoom} />
            {children}
          </GoogleMapCanvas>
        </APIProvider>

        {overlayTopRight && (
          <div className="pointer-events-auto absolute right-3 top-3 z-10">{overlayTopRight}</div>
        )}
        {overlayBottomLeft && (
          <div className="pointer-events-auto absolute bottom-3 left-3 z-10">{overlayBottomLeft}</div>
        )}
      </div>
    </AppMapInternalContext.Provider>
  );
};

export interface AppMapPinProps {
  position: LatLngLiteral;
  draggable?: boolean;
  title?: string;
  onDragEnd?: (lat: number, lng: number) => void;
  onClick?: () => void;
}

export const AppMapPin: React.FC<AppMapPinProps> = ({
  position,
  draggable = false,
  title,
  onDragEnd,
  onClick,
}) => {
  const { t } = useTranslation();
  const { mockMode, hasMapId } = useContext(AppMapInternalContext);

  if (mockMode) {
    return (
      <button
        type="button"
        data-testid="app-map-pin"
        aria-label={title ?? t('map.pinAriaLabel', 'Complaint location pin')}
        data-lat={position.lat}
        data-lng={position.lng}
        data-draggable={String(draggable)}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
        onKeyDown={(e) => {
          if (!draggable || !onDragEnd) return;
          const step = 0.0005;
          if (e.key === 'ArrowUp') onDragEnd(Number((position.lat + step).toFixed(6)), position.lng);
          if (e.key === 'ArrowDown') onDragEnd(Number((position.lat - step).toFixed(6)), position.lng);
          if (e.key === 'ArrowRight') onDragEnd(position.lat, Number((position.lng + step).toFixed(6)));
          if (e.key === 'ArrowLeft') onDragEnd(position.lat, Number((position.lng - step).toFixed(6)));
        }}
        className="absolute left-1/2 top-1/2 z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-full items-center justify-center rounded-full bg-brand text-brand-fg shadow-floating"
      >
        <MapPin className="h-5 w-5" aria-hidden="true" />
      </button>
    );
  }

  if (hasMapId) {
    return (
      <AdvancedMarker
        position={position}
        draggable={draggable}
        title={title}
        onClick={onClick}
        onDragEnd={(ev) => {
          if (!draggable || !onDragEnd || !ev.latLng) return;
          onDragEnd(Number(ev.latLng.lat().toFixed(6)), Number(ev.latLng.lng().toFixed(6)));
        }}
      >
        <Pin background="#0D5C63" glyphColor="#FFFFFF" borderColor="#FFFFFF" />
      </AdvancedMarker>
    );
  }

  return (
    <Marker
      position={position}
      draggable={draggable}
      title={title}
      onClick={onClick}
      onDragEnd={(ev) => {
        if (!draggable || !onDragEnd || !ev.latLng) return;
        onDragEnd(Number(ev.latLng.lat().toFixed(6)), Number(ev.latLng.lng().toFixed(6)));
      }}
    />
  );
};

export interface AppMapCircleProps {
  center: LatLngLiteral;
  radiusMeters: number;
  strokeColor?: string;
  fillColor?: string;
  fillOpacity?: number;
  strokeWeight?: number;
}

export const AppMapCircle: React.FC<AppMapCircleProps> = ({
  center,
  radiusMeters,
  strokeColor = '#0D5C63',
  fillColor = '#0D5C63',
  fillOpacity = 0.14,
  strokeWeight = 1.5,
}) => {
  const { mockMode } = useContext(AppMapInternalContext);

  if (!radiusMeters || radiusMeters <= 0) return null;

  if (mockMode) {
    return (
      <div
        data-testid="app-map-circle"
        data-radius={radiusMeters}
        className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand/60 bg-brand/15"
      />
    );
  }

  return (
    <Circle
      center={center}
      radius={radiusMeters}
      strokeColor={strokeColor}
      fillColor={fillColor}
      fillOpacity={fillOpacity}
      strokeWeight={strokeWeight}
      clickable={false}
    />
  );
};

function collectGeoJsonPositions(
  node: unknown,
  out: LatLngLiteral[]
): void {
  if (!Array.isArray(node)) return;
  if (
    node.length >= 2 &&
    typeof node[0] === 'number' &&
    typeof node[1] === 'number'
  ) {
    out.push({ lng: node[0], lat: node[1] });
    return;
  }
  for (const child of node) {
    collectGeoJsonPositions(child, out);
  }
}

export interface AppMapGeoJsonLayerProps {
  geometry?: { type?: string; coordinates?: unknown };
  label?: string;
}

const LiveAppMapGeoJsonLayer: React.FC<{
  geometry: { type?: string; coordinates?: unknown };
  label?: string;
}> = ({ geometry, label }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !geometry?.coordinates) return undefined;

    const added: google.maps.Data.Feature[] = [];
    try {
      const featureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: label ? { name: label } : {},
            geometry,
          },
        ],
      };

      map.data.setStyle({
        fillColor: '#0D5C63',
        strokeColor: '#0D5C63',
        strokeWeight: 2,
        fillOpacity: 0.2,
      });

      const features = map.data.addGeoJson(featureCollection);
      added.push(...features);

      const coords: LatLngLiteral[] = [];
      collectGeoJsonPositions(geometry.coordinates, coords);
      if (coords.length > 0 && typeof google !== 'undefined' && google.maps?.LatLngBounds) {
        const bounds = new google.maps.LatLngBounds();
        for (const c of coords) bounds.extend(c);
        map.fitBounds(bounds, 24);
      }
    } catch {
      // Ignore malformed preview geometry; validation panel handles geometry errors cleanly
    }

    return () => {
      for (const f of added) {
        map.data.remove(f);
      }
    };
  }, [map, geometry, label]);

  return null;
};

export const AppMapGeoJsonLayer: React.FC<AppMapGeoJsonLayerProps> = ({
  geometry,
  label,
}) => {
  const { mockMode } = useContext(AppMapInternalContext);

  if (!geometry?.coordinates) return null;

  if (mockMode) {
    return (
      <div
        data-testid="app-map-geojson"
        aria-label={label ?? 'Ward boundary polygon'}
        className="pointer-events-none absolute inset-6 rounded border-2 border-dashed border-brand/70 bg-brand/10"
      />
    );
  }

  return <LiveAppMapGeoJsonLayer geometry={geometry} label={label} />;
};

export interface AppMapHeatProps {
  points: HotspotPoint[];
}

export const AppMapHeat: React.FC<AppMapHeatProps> = ({ points }) => {
  const { mockMode } = useContext(AppMapInternalContext);
  const heatCircles = useMemo(() => buildHeatmapCircles(points), [points]);

  if (heatCircles.length === 0) return null;

  if (mockMode) {
    return (
      <div
        data-testid="app-map-heat"
        data-count={points.length}
        className="pointer-events-none absolute inset-0"
      />
    );
  }

  return (
    <>
      {heatCircles.map((c) => (
        <Circle
          key={c.id}
          center={c.center}
          radius={c.radiusMeters}
          fillColor={c.fillColor}
          fillOpacity={c.fillOpacity}
          strokeColor={c.fillColor}
          strokeOpacity={c.strokeOpacity}
          strokeWeight={1}
          clickable={false}
        />
      ))}
    </>
  );
};

export interface AppMapClustersProps {
  points: HotspotPoint[];
  reportsSuffix?: string;
}

const LiveAppMapClusters: React.FC<AppMapClustersProps & { hasMapId: boolean }> = ({
  points,
  reportsSuffix = 'reports',
  hasMapId,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const markerLib = useMapsLibrary('marker');

  useEffect(() => {
    if (!map || !mapsLib || points.length === 0) return undefined;

    const infoWindow = new mapsLib.InfoWindow();
    const createdMarkers: Array<google.maps.Marker | google.maps.marker.AdvancedMarkerElement> = [];

    for (const pt of points) {
      const content = document.createElement('div');
      content.style.fontSize = '12px';
      content.style.color = '#0f172a';
      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '700';
      titleEl.textContent = pt.wardName;
      const catEl = document.createElement('div');
      catEl.textContent = pt.categoryName;
      const countEl = document.createElement('div');
      countEl.style.fontWeight = '600';
      countEl.textContent = `${pt.count} ${reportsSuffix}`;
      content.append(titleEl, catEl, countEl);

      if (hasMapId && markerLib?.AdvancedMarkerElement) {
        const pin = new markerLib.PinElement({
          background: '#0D5C63',
          borderColor: '#FFFFFF',
          glyphColor: '#FFFFFF',
          glyphText: String(pt.count),
        });
        const adv = new markerLib.AdvancedMarkerElement({
          position: { lat: pt.lat, lng: pt.lng },
          content: pin.element,
          title: `${pt.wardName} — ${pt.count} ${reportsSuffix}`,
        });
        adv.addListener('click', () => {
          infoWindow.setContent(content);
          infoWindow.open({ anchor: adv, map });
        });
        createdMarkers.push(adv);
      } else {
        const marker = new google.maps.Marker({
          position: { lat: pt.lat, lng: pt.lng },
          title: `${pt.wardName} — ${pt.count} ${reportsSuffix}`,
          label: { text: String(pt.count), color: '#FFFFFF', fontSize: '11px', fontWeight: '700' },
        });
        marker.addListener('click', () => {
          infoWindow.setContent(content);
          infoWindow.open({ anchor: marker, map });
        });
        createdMarkers.push(marker);
      }
    }

    const clusterer = new MarkerClusterer({
      map,
      markers: createdMarkers,
      algorithm: new SuperClusterAlgorithm({ radius: 60 }),
    });

    return () => {
      clusterer.clearMarkers();
      clusterer.setMap(null);
      infoWindow.close();
      for (const m of createdMarkers) {
        if ('map' in m) {
          (m as google.maps.marker.AdvancedMarkerElement).map = null;
        }
        if ('setMap' in m && typeof (m as google.maps.Marker).setMap === 'function') {
          (m as google.maps.Marker).setMap(null);
        }
      }
    };
  }, [hasMapId, map, mapsLib, markerLib, points, reportsSuffix]);

  return null;
};

export const AppMapClusters: React.FC<AppMapClustersProps> = ({
  points,
  reportsSuffix = 'reports',
}) => {
  const { mockMode, hasMapId } = useContext(AppMapInternalContext);

  if (mockMode) {
    return (
      <div data-testid="app-map-clusters" data-count={points.length} className="sr-only">
        {points.map((pt, i) => (
          <span key={i}>
            {pt.wardName}: {pt.count} {reportsSuffix}
          </span>
        ))}
      </div>
    );
  }

  return (
    <LiveAppMapClusters
      points={points}
      reportsSuffix={reportsSuffix}
      hasMapId={hasMapId}
    />
  );
};
