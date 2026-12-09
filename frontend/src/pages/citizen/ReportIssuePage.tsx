import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { m, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Download,
  Droplets,
  EyeOff,
  FileText,
  FolderKanban,
  Lightbulb,
  Link2,
  MapPin,
  Search,
  Share2,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi, type Schemas } from '@/api/typedApi';
import { useGeolocation, type GeolocationErrorCode } from '@/hooks/useGeolocation';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { syncServerClock } from '@/hooks/useServerClock';
import { parseApiError } from '@/utils/apiError';
import {
  buildSubmissionReceiptData,
  downloadComplaintReceipt,
  getReceiptLabels,
} from '@/utils/complaintReceipt';
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_FILES,
  compressImageToWebp,
  type CompressedPhoto,
} from '@/utils/imageCompress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { AiSuggestionSlot } from '@/components/citizen/ReservedSlots';
import { MOTION_SPRING } from '@/tokens/motion';

const ReportLocationMap = lazy(() => import('@/components/map/ReportLocationMap'));

const DRAFT_STORAGE_KEY = 'civic_report_draft_v1';
const DEFAULT_CENTER = { lat: 13.0827, lng: 80.2707 };

type StepIndex = 0 | 1 | 2 | 3;

interface DraftState {
  step: StepIndex;
  categoryId: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  address: string;
  addressSource: 'GEOCODED' | 'MANUAL';
  description: string;
  anonymous: boolean;
}

const INITIAL_DRAFT: DraftState = {
  step: 0,
  categoryId: '',
  latitude: DEFAULT_CENTER.lat,
  longitude: DEFAULT_CENTER.lng,
  accuracyMeters: null,
  address: '',
  addressSource: 'MANUAL',
  description: '',
  anonymous: false,
};

function loadDraft(): DraftState {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return INITIAL_DRAFT;
    const parsed = JSON.parse(raw) as Partial<DraftState>;
    return {
      ...INITIAL_DRAFT,
      ...parsed,
      step:
        typeof parsed.step === 'number' && parsed.step >= 0 && parsed.step <= 3
          ? (parsed.step as StepIndex)
          : 0,
    };
  } catch {
    return INITIAL_DRAFT;
  }
}

function categoryIcon(name = '') {
  const lower = name.toLowerCase();
  if (lower.includes('water') || lower.includes('drain') || lower.includes('pipe')) {
    return Droplets;
  }
  if (lower.includes('light') || lower.includes('power') || lower.includes('electric')) {
    return Lightbulb;
  }
  if (lower.includes('road') || lower.includes('pothole') || lower.includes('street')) {
    return Wrench;
  }
  return FolderKanban;
}

export const ReportIssuePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [draft, setDraft] = useState<DraftState>(loadDraft);
  const [photos, setPhotos] = useState<CompressedPhoto[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Schemas['GeoSearchResultItem'][]>([]);
  const [searchingGeo, setSearchingGeo] = useState(false);
  const [geoSearchError, setGeoSearchError] = useState<string | null>(null);
  const [manualAddressFallback, setManualAddressFallback] = useState(false);
  const [nearbyCandidate, setNearbyCandidate] = useState<Schemas['NearbyCandidateDto'] | null>(null);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isServiceAreaError, setIsServiceAreaError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());
  const [submittedResult, setSubmittedResult] =
    useState<Schemas['ComplaintSubmissionResponse'] | null>(null);
  const lastReverseAtRef = useRef<number>(0);

  const { data: publicSettings } = usePublicSettings();
  const configuredCenter =
    publicSettings?.defaultMapCenter?.lat !== undefined &&
    publicSettings?.defaultMapCenter?.lng !== undefined
      ? { lat: publicSettings.defaultMapCenter.lat, lng: publicSettings.defaultMapCenter.lng }
      : DEFAULT_CENTER;

  const { data: categories, isLoading: categoriesLoading } = useQuery({
    queryKey: ['categories-active'],
    queryFn: () => typedApi.get('/api/categories'),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (submittedResult) return;
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota issues
    }
  }, [draft, submittedResult]);

  useEffect(() => {
    return () => {
      for (const p of photos) {
        URL.revokeObjectURL(p.previewUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedCategory = (categories ?? []).find((c) => c.id === draft.categoryId);

  const handlePinSettle = async (
    lat: number,
    lng: number,
    accuracy?: number | null,
    throttleReverse = false
  ) => {
    setDraft((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lng,
      accuracyMeters: accuracy === undefined ? prev.accuracyMeters : accuracy,
    }));
    setIsServiceAreaError(false);
    setSubmitError(null);

    const now = Date.now();
    if (!throttleReverse || now - lastReverseAtRef.current >= 1200) {
      lastReverseAtRef.current = now;
      try {
        const rev = await typedApi.get('/api/geo/reverse', { query: { lat, lon: lng } });
        if (rev.fallback || !rev.address) {
          setManualAddressFallback(true);
          setDraft((prev) => ({ ...prev, addressSource: 'MANUAL' }));
        } else {
          setManualAddressFallback(false);
          setDraft((prev) => ({
            ...prev,
            address: rev.address ?? prev.address,
            addressSource: 'GEOCODED',
          }));
        }
      } catch {
        setManualAddressFallback(true);
      }
    }

    if (draft.categoryId) {
      try {
        const nearby = await typedApi.get('/api/complaints/nearby', {
          query: { lat, lon: lng, categoryId: draft.categoryId },
        });
        setNearbyCandidate(nearby.length > 0 ? nearby[0] : null);
      } catch {
        setNearbyCandidate(null);
      }
    }
  };

  const geo = useGeolocation({
    onFix: (fix) => {
      void handlePinSettle(fix.latitude, fix.longitude, fix.accuracyMeters, true);
    },
  });

  const gpsErrorMessage = (code: GeolocationErrorCode | null): string | null => {
    switch (code) {
      case 'PERMISSION_DENIED':
        return t(
          'report.gpsDenied',
          'Location permission was denied. Allow location access in browser settings, or drag the pin.'
        );
      case 'POSITION_UNAVAILABLE':
        return t(
          'report.gpsUnavailable',
          'Your device could not determine its position. Drag the pin or search an address.'
        );
      case 'TIMEOUT':
        return t(
          'report.gpsTimeout',
          'Location request timed out. Move near a window, or drag the pin to the spot.'
        );
      case 'INSECURE_CONTEXT':
        return t('report.gpsInsecure', 'Location requires a secure (HTTPS or localhost) connection.');
      case 'UNSUPPORTED':
        return t(
          'report.gpsUnsupported',
          'Your browser does not support GPS location. Drag the pin or search an address.'
        );
      default:
        return null;
    }
  };

  useEffect(() => {
    const msg = gpsErrorMessage(geo.errorCode);
    if (msg) {
      toast.error(msg);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.errorCode]);

  const handleUseGps = () => {
    geo.requestLocation();
  };

  const handleGeoSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 3) {
      setGeoSearchError(t('report.searchMinChars', 'Enter at least 3 characters to search.'));
      return;
    }
    setGeoSearchError(null);
    setSearchingGeo(true);
    try {
      const res = await typedApi.get('/api/geo/search', { query: { q } });
      const results = res.results ?? [];
      setSearchResults(results);
      if (res.fallback || results.length === 0) {
        setManualAddressFallback(true);
      }
    } catch {
      setManualAddressFallback(true);
      setGeoSearchError(t('report.searchFallback', 'Address lookup unavailable. Enter address manually.'));
    } finally {
      setSearchingGeo(false);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setPhotoError(null);
    const remaining = MAX_IMAGE_FILES - photos.length;
    if (remaining <= 0) {
      setPhotoError(t('report.maxPhotosError', 'Maximum 3 photos allowed.'));
      return;
    }

    const incoming = Array.from(fileList).slice(0, remaining);
    const added: CompressedPhoto[] = [];

    for (let i = 0; i < incoming.length; i += 1) {
      const raw = incoming[i];
      if (!raw.type.startsWith('image/')) {
        setPhotoError(t('report.invalidImageType', 'Only JPEG, PNG, or WebP images are supported.'));
        continue;
      }
      if (raw.size > MAX_IMAGE_BYTES * 3) {
        setPhotoError(t('report.fileTooLarge', 'Each photo must be under 5 MB after compression.'));
        continue;
      }
      try {
        setUploadProgress(10);
        const compressed = await compressImageToWebp(raw, (pct) => setUploadProgress(pct));
        if (compressed.size > MAX_IMAGE_BYTES) {
          setPhotoError(t('report.fileTooLarge', 'Each photo must be under 5 MB after compression.'));
          continue;
        }
        added.push({
          id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          file: compressed,
          previewUrl: URL.createObjectURL(compressed),
          originalBytes: raw.size,
          compressedBytes: compressed.size,
        });
      } catch (err) {
        setPhotoError(err instanceof Error ? err.message : t('errors.generic'));
      }
    }

    setUploadProgress(null);
    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added]);
    }
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleSubmit = async () => {
    if (!draft.categoryId) return;
    setSubmitting(true);
    setSubmitError(null);
    setIsServiceAreaError(false);

    try {
      const res = await typedApi.submitComplaintMultipart(
        {
          categoryId: draft.categoryId,
          description: draft.description.trim(),
          latitude: draft.latitude,
          longitude: draft.longitude,
          accuracyMeters: draft.accuracyMeters ?? undefined,
          address: draft.address.trim() || undefined,
          addressSource: draft.addressSource,
          anonymous: draft.anonymous,
        },
        photos.map((p) => p.file),
        idempotencyKey
      );
      syncServerClock(res.serverDateHeader ?? res.data.serverTime ?? null);
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setSubmittedResult(res.data);
      setIdempotencyKey(crypto.randomUUID());
    } catch (err) {
      const parsed = parseApiError(err, t('errors.generic'));
      setSubmitError(parsed.message);
      if (parsed.isValidation && parsed.message.toLowerCase().includes('service area')) {
        setIsServiceAreaError(true);
        setDraft((prev) => ({ ...prev, step: 1 }));
      }
      // Keep the same idempotencyKey so Retry never creates a duplicate ticket!
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTicket = async () => {
    if (!submittedResult?.ticketNo) return;
    try {
      await navigator.clipboard.writeText(submittedResult.ticketNo);
      toast.success(t('report.ticketCopied', 'Ticket number copied'));
    } catch {
      toast.info(submittedResult.ticketNo);
    }
  };

  const handleShareTicket = async () => {
    if (!submittedResult?.ticketNo) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('app.title'),
          text: t('report.shareText', 'Complaint ticket {{ticket}}', {
            ticket: submittedResult.ticketNo,
          }),
        });
        return;
      } catch {
        // User cancelled or share unsupported
      }
    }
    await handleCopyTicket();
  };

  const handleDownloadSubmissionReceipt = async () => {
    if (!submittedResult?.ticketNo) return;
    setDownloadingReceipt(true);
    try {
      const receiptData = await buildSubmissionReceiptData(
        submittedResult,
        {
          categoryName: selectedCategory?.name,
          latitude: draft.latitude,
          longitude: draft.longitude,
          accuracyMeters: draft.accuracyMeters,
          address: draft.address,
          addressSource: draft.addressSource,
          description: draft.description,
          anonymous: draft.anonymous,
        },
        photos
      );
      downloadComplaintReceipt(receiptData, {
        lang: i18n.language,
        labels: getReceiptLabels(t, i18n.language),
      });
      toast.success(t('report.receiptDownloaded', 'Complaint details downloaded'));
    } catch {
      toast.error(t('errors.generic', 'Unable to download complaint details.'));
    } finally {
      setDownloadingReceipt(false);
    }
  };

  if (submittedResult) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="rounded-lg border border-border bg-surface p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-bg text-success">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>

          <h1 className="mt-4 text-xl font-bold text-ink">
            {submittedResult.merged
              ? t('report.mergedSuccessTitle', 'Added to existing nearby report')
              : t('report.successTitle', 'Complaint submitted')}
          </h1>

          <m.div
            initial={{ scale: 1.18, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={MOTION_SPRING}
            data-testid="submitted-ticket-stamp"
            className="mx-auto mt-4 inline-block rounded-lg border-2 border-brand bg-brand-soft px-5 py-2.5 font-ticket text-xl font-bold tracking-wider text-brand"
          >
            {submittedResult.ticketNo}
          </m.div>

          {submittedResult.merged && submittedResult.parentTicketNo && (
            <div className="mt-4 rounded-md border border-brand/40 bg-brand-soft/50 p-3 text-sm text-ink">
              <div className="inline-flex items-center gap-1.5 font-semibold text-brand">
                <Link2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t('report.linkedParentLabel', 'Parent ticket: {{ticket}}', {
                    ticket: submittedResult.parentTicketNo,
                  })}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                {t(
                  'report.linkedParentDesc',
                  'Because an open report already existed within 50 m, your report strengthened that ticket (affected count: {{count}}).',
                  { count: submittedResult.affectedCount ?? 2 }
                )}
              </p>
            </div>
          )}

          <div className="mt-5 space-y-1 text-xs text-ink-muted">
            {selectedCategory?.name && <div className="font-medium text-ink">{selectedCategory.name}</div>}
            {submittedResult.wardName && <div>{submittedResult.wardName}</div>}
            {submittedResult.departmentName && <div>{submittedResult.departmentName}</div>}
            {(submittedResult.address || draft.address) && (
              <div>{submittedResult.address || draft.address}</div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button type="button" variant="secondary" onClick={() => void handleCopyTicket()}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              {t('report.copyTicket', 'Copy ticket')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              loading={downloadingReceipt}
              data-testid="download-submission-btn"
              onClick={() => void handleDownloadSubmissionReceipt()}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {t('report.downloadReceipt', 'Download complaint details')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => void handleShareTicket()}>
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {t('report.shareTicket', 'Share')}
            </Button>
            <Link to={`/citizen/complaints/${submittedResult.id}`}>
              <Button variant="primary">{t('report.viewComplaint', 'View complaint')}</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const steps = [
    { idx: 0 as StepIndex, label: t('report.steps.category', 'Category') },
    { idx: 1 as StepIndex, label: t('report.steps.location', 'Location') },
    { idx: 2 as StepIndex, label: t('report.steps.details', 'Details') },
    { idx: 3 as StepIndex, label: t('report.steps.review', 'Review') },
  ];

  const descLen = draft.description.trim().length;
  const canContinueStep0 = Boolean(draft.categoryId);
  const canContinueStep2 = descLen >= 10 && descLen <= 2000;

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          {t('report.title', 'Report an issue')}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          {t('report.subtitle', 'Share the issue category, pin the location, and attach photos.')}
        </p>
      </div>

      {/* 4-step progress indicator */}
      <nav aria-label={t('report.progressAria', 'Report progress')}>
        <ol className="grid grid-cols-4 gap-2">
          {steps.map((st) => {
            const active = draft.step === st.idx;
            const done = draft.step > st.idx;
            return (
              <li key={st.idx}>
                <button
                  type="button"
                  disabled={st.idx > draft.step}
                  onClick={() => setDraft((prev) => ({ ...prev, step: st.idx }))}
                  className={`flex w-full items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                    active
                      ? 'border-brand bg-brand-soft text-brand'
                      : done
                        ? 'border-border-strong bg-surface text-ink'
                        : 'border-border bg-surface text-ink-muted opacity-70'
                  }`}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current font-ticket text-[11px]">
                    {done ? <Check className="h-3 w-3" aria-hidden="true" /> : st.idx + 1}
                  </span>
                  <span className="truncate">{st.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step 1: Category */}
      {draft.step === 0 && (
        <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-ink">
            {t('report.chooseCategory', 'Choose a category')}
          </h2>

          <AiSuggestionSlot visible={false} />

          {categoriesLoading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {(categories ?? []).map((cat) => {
                const Icon = categoryIcon(cat.name);
                const selected = draft.categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, categoryId: cat.id ?? '' }))
                    }
                    className={`flex min-h-[68px] items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-brand bg-brand-soft text-ink'
                        : 'border-border bg-surface hover:border-border-strong'
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                        selected ? 'bg-brand text-brand-fg' : 'bg-surface-muted text-ink-muted'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink">{cat.name}</span>
                      {cat.departmentName && (
                        <span className="mt-0.5 block text-xs text-ink-muted">
                          {cat.departmentName}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant="primary"
              disabled={!canContinueStep0}
              onClick={() => setDraft((prev) => ({ ...prev, step: 1 }))}
            >
              {t('common.next', 'Next')}
            </Button>
          </div>
        </section>
      )}

      {/* Step 2: Location */}
      {draft.step === 1 && (
        <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink">
              {t('report.pinLocation', 'Pin the issue location')}
            </h2>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={geo.locating}
              onClick={handleUseGps}
            >
              <Crosshair className="h-4 w-4" aria-hidden="true" />
              {geo.locating
                ? t('report.locatingGps', 'Refining location…')
                : t('report.useGps', 'Use my GPS')}
            </Button>
          </div>

          {geo.errorCode && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-crimson/40 bg-crimson-bg p-3 text-sm text-crimson"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{gpsErrorMessage(geo.errorCode)}</span>
            </div>
          )}

          {draft.accuracyMeters !== null && draft.accuracyMeters > 100 && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-amber/40 bg-amber-bg p-3 text-sm text-amber-ink"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {t(
                  'report.gpsApproximate',
                  'Your device gave an approximate location. Drag the pin to the exact spot.'
                )}
              </span>
            </div>
          )}

          {isServiceAreaError && submitError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-crimson/40 bg-crimson-bg p-3 text-sm text-crimson"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void handlePinSettle(configuredCenter.lat, configuredCenter.lng, null)}
              >
                {t('report.resetPin', 'Centre the map on the service area')}
              </Button>
            </div>
          )}

          {/* Explicit address search (min 3 chars, no search-as-you-type) */}
          <form onSubmit={handleGeoSearch} className="flex gap-2">
            <div className="flex-1">
              <Input
                id="geo-search"
                label={t('report.searchAddressLabel', 'Address search')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('report.searchAddressPlaceholder', 'Search street or landmark (min 3 chars)')}
                error={geoSearchError ?? undefined}
              />
            </div>
            <Button type="submit" variant="secondary" loading={searchingGeo}>
              <Search className="h-4 w-4" aria-hidden="true" />
              {t('common.search', 'Search')}
            </Button>
          </form>

          {searchResults.length > 0 && (
            <div className="space-y-1">
              <ul className="max-h-40 divide-y divide-border overflow-y-auto rounded-md border border-border">
                {searchResults.map((item, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => {
                        if (item.latitude !== undefined && item.longitude !== undefined) {
                          void handlePinSettle(item.latitude, item.longitude, null);
                          setSearchResults([]);
                        }
                      }}
                      className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-ink hover:bg-surface-muted"
                    >
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                      <span>{item.displayName}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-ink-muted">
                {t('report.nominatimAttribution', 'Address lookup © OpenStreetMap contributors')}
              </p>
            </div>
          )}

          <Suspense fallback={<Skeleton className="h-72 w-full sm:h-80" />}>
            <ReportLocationMap
              latitude={draft.latitude}
              longitude={draft.longitude}
              accuracyMeters={draft.accuracyMeters}
              onChange={(lat, lng) => void handlePinSettle(lat, lng)}
              onLocate={handleUseGps}
              locating={geo.locating}
              fallbackContext={{
                manualNote: t(
                  'report.manualAddressNote',
                  'Automatic address lookup unavailable for this spot. Enter a nearby landmark or street.'
                ),
                onCentreServiceArea: () =>
                  void handlePinSettle(configuredCenter.lat, configuredCenter.lng, null),
              }}
            />
          </Suspense>

          {draft.addressSource === 'GEOCODED' && (
            <p data-testid="nominatim-attribution" className="text-[11px] text-ink-muted">
              {t('report.nominatimAttribution', 'Address lookup © OpenStreetMap contributors')}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span className="font-ticket">
              {draft.latitude.toFixed(5)}, {draft.longitude.toFixed(5)}
            </span>
            {draft.accuracyMeters && (
              <span>
                {t('report.gpsAccuracy', 'GPS accuracy ~{{meters}} m', {
                  meters: draft.accuracyMeters,
                })}
              </span>
            )}
          </div>

          <AnimatePresence>
            {nearbyCandidate && (
              <m.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={MOTION_SPRING}
                data-testid="nearby-duplicate-card"
                className="rounded-lg border border-amber-signal/50 bg-amber-bg p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-amber-text">
                    {t('report.nearbyTitle', 'Someone already reported this nearby')}
                  </div>
                  {nearbyCandidate.status && <StatusBadge status={nearbyCandidate.status} />}
                </div>
                <div className="mt-2 grid gap-2 text-xs text-ink sm:grid-cols-3">
                  <div className="font-ticket font-semibold">{nearbyCandidate.ticketNo}</div>
                  <div>{nearbyCandidate.category}</div>
                  <div>
                    {t('report.nearbyMeta', '{{count}} affected, ~{{distance}} m away', {
                      count: nearbyCandidate.affectedCount ?? 1,
                      distance: nearbyCandidate.distanceMeters ?? 0,
                    })}
                  </div>
                </div>
                <p className="mt-2 text-xs text-ink-muted">
                  {t(
                    'report.nearbyExplain',
                    'Continuing will add your report to this existing ticket instead of creating a duplicate.'
                  )}
                </p>
              </m.div>
            )}
          </AnimatePresence>

          <div className="space-y-1.5">
            {manualAddressFallback && (
              <p className="text-xs font-medium text-amber-text">
                {t(
                  'report.manualAddressNote',
                  'Automatic address lookup unavailable for this spot. Enter a nearby landmark or street.'
                )}
              </p>
            )}
            <Input
              id="report-address"
              label={t('report.addressLabel', 'Street address or landmark')}
              value={draft.address}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  address: e.target.value,
                  addressSource: 'MANUAL',
                }))
              }
              placeholder={t('report.addressPlaceholder', 'e.g. Anna Salai near Gemini Flyover')}
            />
          </div>

          <div className="flex justify-between pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDraft((prev) => ({ ...prev, step: 0 }))}
            >
              {t('common.back', 'Back')}
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => setDraft((prev) => ({ ...prev, step: 2 }))}
            >
              {t('common.next', 'Next')}
            </Button>
          </div>
        </section>
      )}

      {/* Step 3: Details */}
      {draft.step === 2 && (
        <section className="space-y-5 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-ink">
            {t('report.detailsTitle', 'Photos and description')}
          </h2>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-ink">
              {t('report.photosLabel', 'Photos (up to 3, max 5 MB each)')}
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-muted px-4 py-2 text-sm font-medium text-ink hover:border-border-strong">
                <Camera className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>{t('report.addPhotos', 'Add photos')}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={photos.length >= MAX_IMAGE_FILES}
                  onChange={(e) => void handleFilesSelected(e.target.files)}
                  className="sr-only"
                />
              </label>
              <span className="font-ticket text-xs text-ink-muted">
                {photos.length}/{MAX_IMAGE_FILES}
              </span>
            </div>

            {uploadProgress !== null && (
              <div className="h-2 w-full overflow-hidden rounded bg-surface-muted">
                <div
                  className="h-full bg-brand transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
            {photoError && <p className="text-xs font-medium text-crimson">{photoError}</p>}

            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-3 pt-2">
                {photos.map((p) => (
                  <div
                    key={p.id}
                    className="relative overflow-hidden rounded-md border border-border bg-surface-muted"
                  >
                    <img
                      src={p.previewUrl}
                      alt={p.file.name}
                      className="h-24 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(p.id)}
                      aria-label={t('report.removePhoto', 'Remove photo')}
                      className="absolute right-1 top-1 inline-flex h-7 w-7 items-center justify-center rounded bg-ink/80 text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="report-description" className="text-sm font-medium text-ink">
                {t('report.descriptionLabel', 'Describe the issue')}
              </label>
              <span
                className={`font-ticket text-xs ${
                  descLen < 10 ? 'text-amber-text' : 'text-ink-muted'
                }`}
              >
                {descLen}/2000
              </span>
            </div>
            <textarea
              id="report-description"
              rows={4}
              maxLength={2000}
              value={draft.description}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder={t(
                'report.descriptionPlaceholder',
                'Describe what happened, exact landmark, and any safety hazard (10-2000 characters).'
              )}
              className="w-full rounded-md border border-border bg-surface p-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          <div className="rounded-md border border-border bg-surface-muted/50 p-3.5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={draft.anonymous}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, anonymous: e.target.checked }))
                }
                className="mt-1 h-4 w-4 rounded border-border accent-brand"
              />
              <span className="text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                  <EyeOff className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  <span>{t('report.anonymousLabel', 'Report anonymously')}</span>
                </span>
                <span className="mt-1 block text-xs text-ink-muted">
                  {t(
                    'report.anonymousExplain',
                    'Your name and contact details remain hidden from ward officers; your account can still track and reply to updates.'
                  )}
                </span>
              </span>
            </label>
          </div>

          <div className="flex justify-between pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDraft((prev) => ({ ...prev, step: 1 }))}
            >
              {t('common.back', 'Back')}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={!canContinueStep2}
              onClick={() => setDraft((prev) => ({ ...prev, step: 3 }))}
            >
              {t('common.next', 'Next')}
            </Button>
          </div>
        </section>
      )}

      {/* Step 4: Review & Submit */}
      {draft.step === 3 && (
        <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-brand" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-ink">
              {t('report.reviewTitle', 'Review and submit')}
            </h2>
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-md border border-crimson/40 bg-crimson-bg p-3 text-sm font-medium text-crimson"
            >
              {submitError}
            </div>
          )}

          <dl className="divide-y divide-border rounded-md border border-border text-sm">
            <div className="grid gap-1 p-3 sm:grid-cols-3">
              <dt className="text-ink-muted">{t('citizen.category', 'Category')}</dt>
              <dd className="font-semibold text-ink sm:col-span-2">
                {selectedCategory?.name ?? draft.categoryId}
              </dd>
            </div>
            <div className="grid gap-1 p-3 sm:grid-cols-3">
              <dt className="text-ink-muted">{t('report.steps.location', 'Location')}</dt>
              <dd className="text-ink sm:col-span-2">
                <div>{draft.address || t('report.noAddressText', 'Coordinates pinned on map')}</div>
                <div className="font-ticket text-xs text-ink-muted">
                  {draft.latitude.toFixed(5)}, {draft.longitude.toFixed(5)}
                </div>
              </dd>
            </div>
            <div className="grid gap-1 p-3 sm:grid-cols-3">
              <dt className="text-ink-muted">{t('report.steps.details', 'Details')}</dt>
              <dd className="whitespace-pre-wrap text-ink sm:col-span-2">
                {draft.description}
              </dd>
            </div>
            <div className="grid gap-1 p-3 sm:grid-cols-3">
              <dt className="text-ink-muted">{t('report.photosCount', 'Photos attached')}</dt>
              <dd className="font-ticket text-ink sm:col-span-2">{photos.length}</dd>
            </div>
            <div className="grid gap-1 p-3 sm:grid-cols-3">
              <dt className="text-ink-muted">{t('report.anonymousLabel', 'Anonymous')}</dt>
              <dd className="text-ink sm:col-span-2">
                {draft.anonymous ? t('common.yes', 'Yes') : t('common.no', 'No')}
              </dd>
            </div>
          </dl>

          <div className="flex justify-between pt-2">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => setDraft((prev) => ({ ...prev, step: 2 }))}
            >
              {t('common.back', 'Back')}
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={submitting}
              data-testid="submit-complaint-btn"
              onClick={() => void handleSubmit()}
            >
              {submitError
                ? t('report.retrySubmit', 'Retry submission')
                : t('report.submitButton', 'Submit complaint')}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
};
export default ReportIssuePage;
