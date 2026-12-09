import React, { Suspense, lazy, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, KeyRound, MapPin, Plus, Power, Search, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi, type Schemas } from '@/api/typedApi';
import { parseApiError } from '@/utils/apiError';
import {
  buildRectangleMultiPolygon,
  computeBoundaryCenter,
  estimateBoxAreaSqKm,
  type GeoJsonMultiPolygon,
  type WardCorner,
} from '@/utils/wardGeoJson';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';

const WardBoundaryMap = lazy(() => import('@/components/map/WardBoundaryMap'));
const WardBoundaryEditorMap = lazy(() => import('@/components/map/WardBoundaryEditorMap'));

export const DepartmentsPanel: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Schemas['DepartmentDto'] | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState<Schemas['DepartmentDto'] | null>(null);
  const [conflictErr, setConflictErr] = useState<string | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [headOfficerId, setHeadOfficerId] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-departments', { search, page }],
    queryFn: () =>
      typedApi.get('/api/admin/departments', {
        query: { search: search || undefined, page, size: 10 },
      }),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing?.id) {
        return typedApi.put('/api/admin/departments/{id}', {
          pathParams: { id: editing.id },
          body: {
            name: name.trim(),
            code: code.trim(),
            contactEmail: contactEmail.trim() || undefined,
            headOfficerId: headOfficerId.trim() || undefined,
            version: editing.version ?? 0,
          },
        });
      }
      return typedApi.post('/api/admin/departments', {
        body: {
          name: name.trim(),
          code: code.trim(),
          contactEmail: contactEmail.trim() || undefined,
        },
      });
    },
    onSuccess: () => {
      setEditing(null);
      setCreateOpen(false);
      setConflictErr(null);
      setFormErr(null);
      toast.success(t('admin.saved', 'Saved'));
      void qc.invalidateQueries({ queryKey: ['admin-departments'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) {
        setFormErr(null);
        setConflictErr(parsed.message);
      } else {
        setFormErr(parsed.message);
        toast.error(parsed.message);
      }
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: async (dept: Schemas['DepartmentDto']) => {
      if (!dept.id) throw new Error('Missing ID');
      return typedApi.post('/api/admin/departments/{id}/deactivate', {
        pathParams: { id: dept.id },
        body: { version: dept.version ?? 0 },
      });
    },
    onSuccess: () => {
      setConfirmDeactivate(null);
      toast.success(t('admin.deactivated', 'Deactivated'));
      void qc.invalidateQueries({ queryKey: ['admin-departments'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      toast.error(parsed.message);
    },
  });

  const openEdit = (d: Schemas['DepartmentDto']) => {
    setConflictErr(null);
    setFormErr(null);
    setEditing(d);
    setName(d.name ?? '');
    setCode(d.code ?? '');
    setContactEmail(d.contactEmail ?? '');
    setHeadOfficerId(d.headOfficerId ?? '');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-64">
          <Input
            id="dept-search"
            label={t('common.search', 'Search')}
            value={search}
            onChange={(e) => {
              setPage(0);
              setSearch(e.target.value);
            }}
            placeholder="Name or code"
          />
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => {
            setConflictErr(null);
            setFormErr(null);
            setEditing(null);
            setName('');
            setCode('');
            setContactEmail('');
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('admin.addDepartment', 'Add department')}
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : (
        <div className="civic-table-wrap">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/45 text-[11px] uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Head</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {(data?.content ?? []).map((d) => (
                <tr key={d.id} className="transition-colors hover:bg-surface-muted/35">
                  <td className="px-4 py-3 font-ticket font-semibold">{d.code}</td>
                  <td className="px-4 py-3 text-ink font-medium">{d.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{d.headOfficerName || '-'}</td>
                  <td className="px-4 py-3">
                    <span className={d.active ? 'inline-flex items-center rounded-full border border-success/40 bg-success-bg px-2.5 py-0.5 text-[11px] font-semibold text-success' : 'inline-flex items-center rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted'}>
                      {d.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Button type="button" size="sm" variant="ghost" aria-label={`Edit ${d.name}`} onClick={() => openEdit(d)}>
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    {d.active && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Deactivate ${d.name}`}
                        onClick={() => setConfirmDeactivate(d)}
                      >
                        <Power className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(data?.totalPages ?? 0) > 1 && (
        <div className="flex justify-end gap-2">
          <Button type="button" size="sm" variant="secondary" disabled={data?.first} onClick={() => setPage((p) => p - 1)}>
            {t('common.previous', 'Previous')}
          </Button>
          <Button type="button" size="sm" variant="secondary" disabled={data?.last} onClick={() => setPage((p) => p + 1)}>
            {t('common.next', 'Next')}
          </Button>
        </div>
      )}

      <Dialog
        open={createOpen || Boolean(editing)}
        onOpenChange={(o) => {
          if (!o) {
            setCreateOpen(false);
            setEditing(null);
          }
        }}
        title={editing ? 'Edit department' : 'Add department'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-3"
        >
          {conflictErr && (
            <div className="rounded border border-crimson/40 bg-crimson-bg p-2.5 text-xs text-crimson space-y-2">
              <div>{conflictErr}</div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  void refetch().then((res) => {
                    const fresh = res.data?.content?.find((x) => x.id === editing?.id);
                    if (fresh) {
                      setEditing(fresh);
                      setConflictErr(null);
                    }
                  });
                }}
              >
                {t('admin.reloadLatest', 'Reload the latest and re-apply')}
              </Button>
            </div>
          )}
          {formErr && (
            <div className="rounded border border-crimson/40 bg-crimson-bg p-2.5 text-xs text-crimson">
              {formErr}
            </div>
          )}
          <Input
            id="d-code"
            label="Code"
            required
            minLength={2}
            maxLength={20}
            pattern="[A-Za-z0-9_-]+"
            placeholder="e.g. ELEC, WTR, 01"
            hint="2-20 characters: letters, numbers, '-' or '_'"
            value={code}
            onChange={(e) => {
              setFormErr(null);
              setCode(e.target.value);
            }}
          />
          <Input
            id="d-name"
            label="Name"
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(e) => {
              setFormErr(null);
              setName(e.target.value);
            }}
          />
          <Input id="d-email" label="Contact email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          {editing && (
            <Input
              id="d-head"
              label="Head officer ID (UUID, optional)"
              value={headOfficerId}
              onChange={(e) => setHeadOfficerId(e.target.value)}
            />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => { setCreateOpen(false); setEditing(null); }}>
              {t('common.back', 'Cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={saveMutation.isPending}>
              {t('common.confirm', 'Save')}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(confirmDeactivate)}
        onOpenChange={(o) => {
          if (!o) setConfirmDeactivate(null);
        }}
        title="Deactivate department?"
        description={confirmDeactivate?.name}
      >
        <div className="space-y-4">
          <p className="text-xs text-ink-muted">
            Deactivating is blocked if open complaints or active officers remain attached.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setConfirmDeactivate(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deactivateMutation.isPending}
              onClick={() => confirmDeactivate && deactivateMutation.mutate(confirmDeactivate)}
            >
              Deactivate
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

const BOX_SIZE_PRESETS_KM = [0.5, 1.0, 1.5, 2.0];

export const WardsPanel: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedWard, setSelectedWard] = useState<Schemas['WardDto'] | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editWard, setEditWard] = useState<Schemas['WardDto'] | null>(null);
  const [wardNum, setWardNum] = useState('');
  const [wardName, setWardName] = useState('');

  const [addressQuery, setAddressQuery] = useState('');
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [addressResults, setAddressResults] = useState<Schemas['GeoSearchResultItem'][]>([]);
  const [addressError, setAddressError] = useState<string | null>(null);

  const [markedPoint, setMarkedPoint] = useState<WardCorner | null>(null);
  const [markedAddress, setMarkedAddress] = useState('');
  const [boxRadiusKm, setBoxRadiusKm] = useState('1.0');
  const [draftBoundary, setDraftBoundary] = useState<GeoJsonMultiPolygon | null>(null);
  const [editorCenter, setEditorCenter] = useState<WardCorner>({ lat: 13.0827, lng: 80.2707 });
  const [geoError, setGeoError] = useState<string | null>(null);
  const markSeqRef = useRef(0);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-wards'],
    queryFn: () => typedApi.get('/api/admin/wards', { query: { page: 0, size: 100 } }),
  });

  const applyBoxForPoint = (point: WardCorner, radiusRaw: string) => {
    const parsedRadius = Number(radiusRaw);
    const box = buildRectangleMultiPolygon(point.lat, point.lng, parsedRadius);
    setDraftBoundary(box);
  };

  const handleMarkAddress = async (
    lat: number,
    lng: number,
    explicitLabel?: string
  ) => {
    setGeoError(null);
    setAddressError(null);
    const seq = ++markSeqRef.current;
    const rounded: WardCorner = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    setMarkedPoint(rounded);
    setEditorCenter(rounded);

    const parsedRadius = Number(boxRadiusKm);
    const safeRadius = Number.isFinite(parsedRadius) && parsedRadius >= 0.05 && parsedRadius <= 11 ? parsedRadius : 1.0;
    if (safeRadius !== parsedRadius) {
      setBoxRadiusKm(String(safeRadius));
    }
    setDraftBoundary(buildRectangleMultiPolygon(rounded.lat, rounded.lng, safeRadius));

    if (explicitLabel) {
      setMarkedAddress(explicitLabel);
      setAddressResults([]);
      return;
    }

    setMarkedAddress(`${rounded.lat.toFixed(5)}, ${rounded.lng.toFixed(5)}`);
    try {
      const rev = await typedApi.get('/api/geo/reverse', {
        query: { lat: rounded.lat, lon: rounded.lng },
      });
      if (markSeqRef.current === seq && rev.address && !rev.fallback) {
        setMarkedAddress(rev.address);
      }
    } catch {
      // Keep coordinate label if reverse lookup is unavailable
    }
  };

  const handleAddressSearch = async () => {
    const q = addressQuery.trim();
    if (q.length < 3) {
      setAddressError(t('report.searchMinChars', 'Enter at least 3 characters to search.'));
      return;
    }
    setAddressError(null);
    setGeoError(null);
    setSearchingAddress(true);
    try {
      const res = await typedApi.get('/api/geo/search', { query: { q } });
      const results = res.results ?? [];
      setAddressResults(results);
      if (results.length === 0) {
        setAddressError(t('admin.wardAddressNoMatch', 'No matching address found. You can also click directly on the map.'));
      }
    } catch {
      setAddressError(t('admin.wardAddressLookupFailed', 'Address search failed. Click directly on the map to mark the location.'));
    } finally {
      setSearchingAddress(false);
    }
  };

  const handleBoxRadiusChange = (nextValue: string) => {
    setBoxRadiusKm(nextValue);
    setGeoError(null);
    if (!markedPoint) return;
    const num = Number(nextValue);
    if (Number.isFinite(num) && num >= 0.05 && num <= 11) {
      try {
        applyBoxForPoint(markedPoint, nextValue);
      } catch (err) {
        setGeoError(err instanceof Error ? err.message : 'Invalid box size.');
      }
    }
  };

  const closeWardDialog = () => {
    setCreateOpen(false);
    setEditWard(null);
    setGeoError(null);
    setAddressError(null);
    setAddressResults([]);
  };

  const openCreateWard = () => {
    markSeqRef.current += 1;
    setGeoError(null);
    setAddressError(null);
    setAddressQuery('');
    setAddressResults([]);
    setEditWard(null);
    setWardNum('');
    setWardName('');
    setMarkedPoint(null);
    setMarkedAddress('');
    setBoxRadiusKm('1.0');
    setDraftBoundary(null);
    setEditorCenter({ lat: 13.0827, lng: 80.2707 });
    setCreateOpen(true);
  };

  const openEditWard = (w: Schemas['WardDto']) => {
    markSeqRef.current += 1;
    setGeoError(null);
    setAddressError(null);
    setAddressQuery('');
    setAddressResults([]);
    setCreateOpen(false);
    setEditWard(w);
    setWardNum(String(w.wardNumber ?? ''));
    setWardName(w.name ?? '');
    const existingBoundary = (w.boundary as GeoJsonMultiPolygon | undefined) ?? null;
    const center = computeBoundaryCenter(existingBoundary);
    setMarkedPoint(center);
    setMarkedAddress(w.name ?? '');
    setBoxRadiusKm('1.0');
    setDraftBoundary(existingBoundary);
    setEditorCenter(center ?? { lat: 13.0827, lng: 80.2707 });
  };

  const saveWardMutation = useMutation({
    mutationFn: async () => {
      const parsedNum = Number(wardNum);
      if (!Number.isInteger(parsedNum) || parsedNum < 1 || parsedNum > 9999) {
        throw new Error('Ward number must be an integer between 1 and 9999.');
      }
      if (parsedNum === 99) {
        throw new Error('Ward 99 (Unassigned) is reserved and protected.');
      }
      const trimmedName = wardName.trim();
      if (trimmedName.length < 2) {
        throw new Error('Ward name must be at least 2 characters.');
      }
      if (!draftBoundary) {
        throw new Error('Search an address or click on the map to mark the ward area first.');
      }

      const boundaryToSave =
        markedPoint && editWard?.boundary !== draftBoundary
          ? buildRectangleMultiPolygon(markedPoint.lat, markedPoint.lng, Number(boxRadiusKm))
          : draftBoundary;

      if (editWard?.id) {
        return typedApi.put('/api/admin/wards/{id}', {
          pathParams: { id: editWard.id },
          body: {
            wardNumber: parsedNum,
            name: trimmedName,
            boundary: boundaryToSave,
            version: editWard.version ?? 0,
          },
        });
      }
      return typedApi.post('/api/admin/wards', {
        body: {
          wardNumber: parsedNum,
          name: trimmedName,
          boundary: boundaryToSave,
        },
      });
    },
    onSuccess: (saved) => {
      closeWardDialog();
      if (saved) setSelectedWard(saved);
      toast.success(t('admin.wardSaved', 'Ward saved'));
      void qc.invalidateQueries({ queryKey: ['admin-wards'] });
      void qc.invalidateQueries({ queryKey: ['wards-lookup'] });
    },
    onError: (err) => {
      if (err instanceof Error && !('response' in err) && !('status' in err)) {
        setGeoError(err.message);
        return;
      }
      const parsed = parseApiError(err, 'Invalid or overlapping ward boundary.');
      setGeoError(parsed.message);
      if (parsed.isConflict) void refetch();
    },
  });

  const allWards = data?.content ?? [];
  const query = search.trim().toLowerCase();
  const wards = query
    ? allWards.filter(
        (w) =>
          String(w.wardNumber ?? '').includes(query) ||
          (w.name ?? '').toLowerCase().includes(query)
      )
    : allWards;
  const previewWard = selectedWard ?? wards[0] ?? null;
  const numericRadius = Number(boxRadiusKm);
  const approxArea =
    Number.isFinite(numericRadius) && numericRadius >= 0.05 && numericRadius <= 11
      ? estimateBoxAreaSqKm(numericRadius)
      : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-64">
          <Input
            id="ward-search"
            label={t('common.search', 'Search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.wardSearchPlaceholder', 'Ward # or name')}
          />
        </div>
        <Button type="button" variant="primary" size="sm" onClick={openCreateWard}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('admin.addWard', 'Add ward')}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          {isLoading ? (
            <Skeleton className="h-56 w-full rounded-2xl" />
          ) : (
            <div className="civic-table-wrap">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-surface-muted/45 text-[11px] uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Ward #</th>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Area (sq km)</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {wards.map((w) => {
                    const isProtected = Boolean(w.protected || w.wardNumber === 99);
                    return (
                      <tr
                        key={w.id}
                        onClick={() => setSelectedWard(w)}
                        className="cursor-pointer transition-colors hover:bg-surface-muted/40"
                      >
                        <td className="px-4 py-3 font-ticket font-semibold">{w.wardNumber}</td>
                        <td className="px-4 py-3 font-medium text-ink">
                          <span>{w.name}</span>
                          {isProtected && (
                            <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              Protected
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-ticket text-ink-muted">
                          {w.areaSqKm?.toFixed(2) ?? '-'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {!isProtected && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label={`Edit ward ${w.wardNumber}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditWard(w);
                              }}
                            >
                              <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="civic-card lg:col-span-5 space-y-2.5 p-4">
          <div className="text-xs font-semibold text-ink">
            Boundary preview: {previewWard ? `Ward ${previewWard.wardNumber} - ${previewWard.name}` : '-'}
          </div>
          <Suspense fallback={<Skeleton className="h-56 w-full rounded-xl" />}>
            <WardBoundaryMap boundary={previewWard?.boundary} wardName={previewWard?.name} />
          </Suspense>
        </div>
      </div>

      <Dialog
        open={createOpen || Boolean(editWard)}
        onOpenChange={(o) => {
          if (!o) closeWardDialog();
        }}
        title={editWard ? `Edit Ward ${editWard.wardNumber ?? ''}` : t('admin.addWard', 'Add ward')}
        contentClassName="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveWardMutation.mutate();
          }}
          className="space-y-3"
        >
          {geoError && (
            <div className="rounded border border-crimson/40 bg-crimson-bg p-2.5 text-xs text-crimson">
              {geoError}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              id="w-num"
              label={t('admin.wardNumberLabel', 'Ward number')}
              type="number"
              min={1}
              max={9999}
              required
              hint={t('admin.wardNumberHint', '1-9999 (Ward 99 is reserved)')}
              value={wardNum}
              onChange={(e) => setWardNum(e.target.value)}
            />
            <Input
              id="w-name"
              label={t('admin.wardNameLabel', 'Ward name')}
              minLength={2}
              maxLength={100}
              required
              placeholder="e.g. Anna Nagar West"
              value={wardName}
              onChange={(e) => setWardName(e.target.value)}
            />
          </div>

          <div className="space-y-2.5 rounded-lg border border-border bg-surface-muted/30 p-3">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  id="w-address-search"
                  label={t('admin.wardAddressSearchLabel', 'Mark address area')}
                  value={addressQuery}
                  onChange={(e) => setAddressQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddressSearch();
                    }
                  }}
                  placeholder={t('admin.wardAddressSearchPlaceholder', 'Search street, area, or landmark (min 3 chars)')}
                  error={addressError ?? undefined}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="md"
                loading={searchingAddress}
                onClick={() => void handleAddressSearch()}
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                {t('common.search', 'Search')}
              </Button>
            </div>

            {addressResults.length > 0 && (
              <ul className="max-h-36 divide-y divide-border overflow-y-auto rounded-md border border-border bg-surface">
                {addressResults.map((item, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => {
                        if (item.latitude !== undefined && item.longitude !== undefined) {
                          void handleMarkAddress(
                            item.latitude,
                            item.longitude,
                            item.displayName ?? undefined
                          );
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
            )}

            <div className="text-xs text-ink-muted">
              {t(
                'admin.wardMarkedBoxHint',
                'Pick a searched address or click/drag on the map to mark the area — the ward box is created automatically around that marked point.'
              )}
            </div>

            <Suspense fallback={<Skeleton className="h-60 w-full" />}>
              <WardBoundaryEditorMap
                center={editorCenter}
                zoom={markedPoint ? 14 : 12}
                markedPoint={markedPoint}
                previewBoundary={draftBoundary}
                onMarkPoint={(lat, lng) => void handleMarkAddress(lat, lng)}
              />
            </Suspense>

            <div className="grid gap-3 pt-1 sm:grid-cols-2 items-end">
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-ink-muted">
                  {t('admin.wardMarkedLocationLabel', 'Marked address area')}
                </div>
                <div className="rounded-md border border-border bg-surface px-2.5 py-2 text-xs text-ink">
                  {markedPoint ? (
                    <div className="space-y-0.5">
                      <div className="font-medium truncate" title={markedAddress}>
                        {markedAddress || `${markedPoint.lat.toFixed(5)}, ${markedPoint.lng.toFixed(5)}`}
                      </div>
                      <div className="font-ticket text-[11px] text-ink-muted">
                        {markedPoint.lat.toFixed(5)}, {markedPoint.lng.toFixed(5)}
                        {approxArea !== null ? ` · ~${approxArea.toFixed(2)} sq km` : ''}
                      </div>
                    </div>
                  ) : (
                    <span className="text-ink-muted">
                      {t('admin.wardNoAddressMarked', 'Not marked yet — search an address or click the map')}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Input
                  id="w-box-radius"
                  label={t('admin.wardBoxHalfWidthLabel', 'Box half-width around marked address (km)')}
                  type="number"
                  step="any"
                  min="0.05"
                  max="11"
                  value={boxRadiusKm}
                  onChange={(e) => handleBoxRadiusChange(e.target.value)}
                />
                <div className="flex flex-wrap gap-1.5">
                  {BOX_SIZE_PRESETS_KM.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleBoxRadiusChange(String(preset))}
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        Number(boxRadiusKm) === preset
                          ? 'border-brand bg-brand/15 text-brand'
                          : 'border-border bg-surface text-ink-muted hover:bg-surface-muted'
                      }`}
                    >
                      {preset} km
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={closeWardDialog}>
              {t('common.back', 'Cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={saveWardMutation.isPending}>
              {t('common.confirm', 'Confirm')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export const OfficersPanel: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<Schemas['OfficerAdminDto'] | null>(null);
  const [tempPass, setTempPass] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [wardId, setWardId] = useState('');
  const [level, setLevel] = useState('0');
  const [designation, setDesignation] = useState('');

  const { data: officersPage, isLoading } = useQuery({
    queryKey: ['admin-officers'],
    queryFn: () => typedApi.get('/api/admin/officers', { query: { page: 0, size: 30 } }),
  });

  const { data: deptsPage } = useQuery({
    queryKey: ['admin-depts-all'],
    queryFn: () => typedApi.get('/api/admin/departments', { query: { page: 0, size: 50 } }),
  });

  const { data: wardsLookup } = useQuery({
    queryKey: ['wards-lookup'],
    queryFn: () => typedApi.get('/api/wards'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      typedApi.post('/api/admin/officers', {
        body: {
          fullName: fullName.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          temporaryPassword: tempPass,
          departmentId,
          wardId: wardId || undefined,
          level: Number(level),
          designation: designation.trim(),
        },
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setTempPass('');
      toast.success('Officer provisioned');
      void qc.invalidateQueries({ queryKey: ['admin-officers'] });
    },
    onError: (err) => toast.error(parseApiError(err, t('errors.generic')).message),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async (off: Schemas['OfficerAdminDto']) => {
      if (!off.id) throw new Error('Missing ID');
      if (off.active) {
        return typedApi.post('/api/admin/officers/{id}/deactivate', {
          pathParams: { id: off.id },
          body: { version: off.version ?? 0 },
        });
      }
      return typedApi.post('/api/admin/officers/{id}/reactivate', {
        pathParams: { id: off.id },
        body: { version: off.version ?? 0 },
      });
    },
    onSuccess: () => {
      toast.success('Officer status updated');
      void qc.invalidateQueries({ queryKey: ['admin-officers'] });
    },
    onError: (err) => toast.error(parseApiError(err, t('errors.generic')).message),
  });

  const resetPwMutation = useMutation({
    mutationFn: async () => {
      if (!resetTarget?.id) throw new Error('Missing ID');
      return typedApi.post('/api/admin/officers/{id}/reset-password', {
        pathParams: { id: resetTarget.id },
        body: { temporaryPassword: tempPass, version: resetTarget.version ?? 0 },
      });
    },
    onSuccess: () => {
      setResetTarget(null);
      setTempPass('');
      toast.success('Temporary password updated');
      void qc.invalidateQueries({ queryKey: ['admin-officers'] });
    },
    onError: (err) => toast.error(parseApiError(err, t('errors.generic')).message),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Provision officer
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : (
        <div className="civic-table-wrap">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/45 text-[11px] uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Level</th>
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Ward</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {(officersPage?.content ?? []).map((o) => (
                <tr key={o.id} className="transition-colors hover:bg-surface-muted/35">
                  <td className="px-4 py-3 font-medium text-ink">
                    <div>{o.fullName}</div>
                    <div className="text-[11px] text-ink-muted">{o.designation}</div>
                  </td>
                  <td className="px-4 py-3 font-ticket">
                    <span className="rounded-md bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
                      L{o.level}
                    </span>
                  </td>
                  <td className="px-4 py-3">{o.departmentName}</td>
                  <td className="px-4 py-3">{o.wardName ?? '-'}</td>
                  <td className="px-4 py-3">
                    <span className={o.active ? 'inline-flex items-center rounded-full border border-success/40 bg-success-bg px-2.5 py-0.5 text-[11px] font-semibold text-success' : 'inline-flex items-center rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted'}>
                      {o.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right space-x-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      title="Reset password"
                      onClick={() => {
                        setTempPass('');
                        setResetTarget(o);
                      }}
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => toggleActiveMutation.mutate(o)}
                    >
                      {o.active ? 'Deactivate' : 'Reactivate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen} title="Provision officer">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-3"
        >
          <Input id="o-name" label="Full name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <Input id="o-email" label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input id="o-mobile" label="Mobile" required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+919876543210" />
          <Input id="o-desig" label="Designation" required value={designation} onChange={(e) => setDesignation(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Level</label>
              <select value={level} onChange={(e) => setLevel(e.target.value)} className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2 text-sm">
                <option value="0">L0 Field</option>
                <option value="1">L1 Supervisor</option>
                <option value="2">L2 Dept Head</option>
                <option value="3">L3 Commissioner</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Department</label>
              <select required value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2 text-sm">
                <option value="">Select...</option>
                {(deptsPage?.content ?? []).map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Ward (L0/L1)</label>
            <select value={wardId} onChange={(e) => setWardId(e.target.value)} className="min-h-[44px] w-full rounded-md border border-border bg-surface px-2 text-sm">
              <option value="">None</option>
              {(wardsLookup ?? []).map((w) => (
                <option key={w.id} value={w.id}>{w.wardNumber} - {w.name}</option>
              ))}
            </select>
          </div>
          <Input id="o-pw" label="Temporary password" type="password" required value={tempPass} onChange={(e) => setTempPass(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={createMutation.isPending}>Create</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={Boolean(resetTarget)} onOpenChange={(o) => { if (!o) setResetTarget(null); }} title="Reset officer password" description={resetTarget?.fullName}>
        <form onSubmit={(e) => { e.preventDefault(); resetPwMutation.mutate(); }} className="space-y-3">
          <Input id="o-reset-pw" label="New temporary password" type="password" required value={tempPass} onChange={(e) => setTempPass(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setResetTarget(null)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={resetPwMutation.isPending}>Reset</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};
