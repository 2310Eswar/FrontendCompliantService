import type { TFunction } from 'i18next';
import { typedApi, type Schemas } from '@/api/typedApi';

export interface ComplaintReceiptPhoto {
  id?: string;
  label?: string;
  attachmentType?: string;
  mimeType?: string;
  fileSize?: number;
  width?: number;
  height?: number;
  sha256?: string;
  uploadedAt?: string;
  photoLocationMatches?: boolean;
  dataUrl?: string;
}

export interface ComplaintReceiptTimelineItem {
  fromStatus?: string | null;
  toStatus?: string;
  actorRoleLabel?: string;
  remarks?: string | null;
  createdAt?: string;
}

export interface ComplaintReceiptComment {
  authorRoleLabel?: string;
  message?: string;
  createdAt?: string;
  visibility?: string;
}

export interface ComplaintReceiptData {
  id?: string;
  ticketNo: string;
  status?: string;
  priority?: string;
  merged?: boolean;
  parentTicketNo?: string;
  escalationLevel?: number;
  affectedCount?: number;
  categoryName?: string;
  departmentName?: string;
  wardNumber?: number;
  wardName?: string;
  anonymous?: boolean;
  citizenDisplayName?: string;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number | null;
  address?: string;
  addressSource?: string;
  description?: string;
  photoLocationMatches?: boolean;
  slaState?: string;
  slaWindowSeconds?: number;
  slaDueAt?: string;
  slaPausedAt?: string;
  pausedDurationSeconds?: number;
  firstBreachedAt?: string;
  finalBreachAt?: string;
  slaOutcome?: string;
  createdAt?: string;
  updatedAt?: string;
  timeline?: ComplaintReceiptTimelineItem[];
  comments?: ComplaintReceiptComment[];
  photos?: ComplaintReceiptPhoto[];
  qrNonce?: number;
}

export interface ComplaintReceiptLabels {
  portalTitle: string;
  docTitle: string;
  printButton: string;
  verificationCode: string;
  generatedAt: string;
  overviewHeading: string;
  ticketNo: string;
  complaintId: string;
  status: string;
  priority: string;
  category: string;
  department: string;
  ward: string;
  reporter: string;
  anonymousReporter: string;
  registeredCitizen: string;
  escalationLevel: string;
  affectedCount: string;
  mergedNotice: string;
  submittedAt: string;
  updatedAt: string;
  locationHeading: string;
  address: string;
  coordinates: string;
  accuracy: string;
  addressSource: string;
  photoGeoMatch: string;
  yes: string;
  no: string;
  slaHeading: string;
  slaState: string;
  slaWindow: string;
  slaDueAt: string;
  slaPausedAt: string;
  pausedDuration: string;
  slaOutcome: string;
  breachedAt: string;
  descriptionHeading: string;
  noDescription: string;
  attachmentsHeading: string;
  noAttachments: string;
  timelineHeading: string;
  noTimeline: string;
  commentsHeading: string;
  noComments: string;
  tableFromTo: string;
  tableActor: string;
  tableRemarks: string;
  tableTimestamp: string;
  initialSubmission: string;
  notProvided: string;
}

const RECEIPT_TEXT: Record<
  'en' | 'ta',
  Omit<
    ComplaintReceiptLabels,
    | 'portalTitle'
    | 'verificationCode'
    | 'descriptionHeading'
    | 'attachmentsHeading'
    | 'timelineHeading'
    | 'commentsHeading'
  >
> = {
  en: {
    docTitle: 'Official Complaint Submission & Detail Record',
    printButton: 'Print / Save as PDF',
    generatedAt: 'Downloaded',
    overviewHeading: 'Complaint Overview',
    ticketNo: 'Ticket Number',
    complaintId: 'Reference UUID',
    status: 'Current Status',
    priority: 'Priority',
    category: 'Category',
    department: 'Department',
    ward: 'Ward',
    reporter: 'Submitted By',
    anonymousReporter: 'Anonymous report (identity shielded)',
    registeredCitizen: 'Registered citizen',
    escalationLevel: 'Escalation Level',
    affectedCount: 'Affected Citizens',
    mergedNotice: 'Merged into parent ticket {{ticket}}',
    submittedAt: 'Submitted At',
    updatedAt: 'Last Updated',
    locationHeading: 'Location & Geo-Routing',
    address: 'Address',
    coordinates: 'Coordinates (Lat, Lon)',
    accuracy: 'GPS Accuracy',
    addressSource: 'Address Source',
    photoGeoMatch: 'Photo GPS Matches Location',
    yes: 'Yes',
    no: 'No',
    slaHeading: 'SLA & Resolution Tracking',
    slaState: 'SLA State',
    slaWindow: 'SLA Target Window',
    slaDueAt: 'SLA Due Deadline',
    slaPausedAt: 'SLA Paused At',
    pausedDuration: 'Paused Duration',
    slaOutcome: 'SLA Outcome',
    breachedAt: 'Breached At',
    noDescription: 'No description recorded.',
    noAttachments: 'No photos attached.',
    noTimeline: 'No activity events recorded yet.',
    noComments: 'No comments yet.',
    tableFromTo: 'Transition',
    tableActor: 'Actor',
    tableRemarks: 'Remarks',
    tableTimestamp: 'Timestamp',
    initialSubmission: 'Initial submission',
    notProvided: '\u2014',
  },
  ta: {
    docTitle: 'அதிகாரப்பூர்வ புகார் பதிவு மற்றும் முழு விவர ஆவணம்',
    printButton: 'அச்சிடு / PDF ஆக சேமி',
    generatedAt: 'பதிவிறக்கப்பட்ட நேரம்',
    overviewHeading: 'புகார் சுருக்கம்',
    ticketNo: 'டிக்கெட் எண்',
    complaintId: 'குறிப்பு UUID',
    status: 'தற்போதைய நிலை',
    priority: 'முன்னுரிமை',
    category: 'வகை',
    department: 'துறை',
    ward: 'வார்டு',
    reporter: 'சமர்ப்பித்தவர்',
    anonymousReporter: 'பெயர் மறைக்கப்பட்ட புகார்',
    registeredCitizen: 'பதிவு செய்த குடிமகன்',
    escalationLevel: 'மேல்முறையீடு நிலை',
    affectedCount: 'பாதிக்கப்பட்டவர்கள் எண்ணிக்கை',
    mergedNotice: '{{ticket}} மூல டிக்கெட்டுடன் இணைக்கப்பட்டது',
    submittedAt: 'சமர்ப்பிக்கப்பட்ட நேரம்',
    updatedAt: 'கடைசி புதுப்பிப்பு',
    locationHeading: 'இடம் மற்றும் புவி வழிகாட்டல்',
    address: 'முகவரி',
    coordinates: 'ஆயத்தொலைவுகள் (அட்சரேகை, தீர்க்கரேகை)',
    accuracy: 'GPS துல்லியம்',
    addressSource: 'முகவரி மூலம்',
    photoGeoMatch: 'புகைப்பட GPS இடத்துடன் பொருந்துகிறதா',
    yes: 'ஆம்',
    no: 'இல்லை',
    slaHeading: 'SLA மற்றும் தீர்வு கண்காணிப்பு',
    slaState: 'SLA நிலை',
    slaWindow: 'SLA இலக்கு நேரம்',
    slaDueAt: 'SLA இறுதி நேரம்',
    slaPausedAt: 'SLA நிறுத்தப்பட்ட நேரம்',
    pausedDuration: 'நிறுத்தப்பட்ட கால அளவு',
    slaOutcome: 'SLA முடிவு',
    breachedAt: 'காலாவதியான நேரம்',
    noDescription: 'விவரம் பதிவு செய்யப்படவில்லை.',
    noAttachments: 'புகைப்படங்கள் இணைக்கப்படவில்லை.',
    noTimeline: 'செயல்பாட்டு நிகழ்வுகள் இன்னும் இல்லை.',
    noComments: 'இன்னும் கருத்துகள் இல்லை.',
    tableFromTo: 'நிலை மாற்றம்',
    tableActor: 'நடவடிக்கையாளர்',
    tableRemarks: 'குறிப்புகள்',
    tableTimestamp: 'நேரம்',
    initialSubmission: 'ஆரம்ப சமர்ப்பிப்பு',
    notProvided: '\u2014',
  },
};

export function getReceiptLabels(t: TFunction, lang = 'en'): ComplaintReceiptLabels {
  const locale = lang.startsWith('ta') ? 'ta' : 'en';
  return {
    ...RECEIPT_TEXT[locale],
    portalTitle: t('app.title', 'CivicGrievance'),
    verificationCode: t('citizen.qrTitle', 'Ticket verification code'),
    descriptionHeading: t('detail.descriptionHeading', 'Description'),
    attachmentsHeading: t('detail.attachmentsHeading', 'Before & after photos'),
    timelineHeading: t('detail.timelineHeading', 'Activity timeline'),
    commentsHeading: t('detail.commentsHeading', 'Comments'),
  };
}

export function computeQrCells(ticketNo: string, nonce = 0): boolean[] {
  const seedInput = `${ticketNo}:${nonce}`;
  let hash = 2166136261;
  for (let i = 0; i < seedInput.length; i += 1) {
    hash ^= seedInput.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const grid: boolean[] = [];
  for (let i = 0; i < 49; i += 1) {
    hash ^= i * 31 + 17;
    hash = Math.imul(hash, 16777619);
    const r = Math.floor(i / 7);
    const c = i % 7;
    const isCorner = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
    grid.push(isCorner ? true : (hash & 1) === 1);
  }
  return grid;
}

export function buildQrGridSvgMarkup(ticketNo: string, nonce = 0, size = 84): string {
  const cells = computeQrCells(ticketNo, nonce);
  const rects = cells
    .map((filled, idx) =>
      filled
        ? `<rect x="${(idx % 7) * 10}" y="${Math.floor(idx / 7) * 10}" width="9" height="9" fill="#0F172A" />`
        : ''
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 70 70" role="img" aria-label="${escapeHtml(ticketNo)}"><rect width="70" height="70" fill="#ffffff" />${rects}</svg>`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTime(iso?: string | null, fallback = '—'): string {
  if (!iso) return fallback;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString();
}

function formatDuration(seconds?: number | null, fallback = '—'): string {
  if (seconds === undefined || seconds === null || Number.isNaN(seconds)) return fallback;
  const total = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const remHrs = hrs % 24;
    return `${days}d ${remHrs}h`;
  }
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isSafeImageDataUrl(url?: string): url is string {
  return typeof url === 'string' && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(url);
}

function fieldCell(label: string, value: string): string {
  return `<div class="field"><div class="label">${escapeHtml(label)}</div><div class="value">${escapeHtml(value)}</div></div>`;
}

export function buildComplaintReceiptHtml(
  data: ComplaintReceiptData,
  lang: string,
  labels: ComplaintReceiptLabels
): string {
  const safeLang = lang.startsWith('ta') ? 'ta' : 'en';
  const na = labels.notProvided;
  const wardValue =
    data.wardNumber !== undefined && data.wardName
      ? `#${data.wardNumber} — ${data.wardName}`
      : (data.wardName ?? na);

  const reporterValue = data.anonymous
    ? labels.anonymousReporter
    : (data.citizenDisplayName ?? labels.registeredCitizen);

  const coordValue =
    typeof data.latitude === 'number' && typeof data.longitude === 'number'
      ? `${data.latitude.toFixed(6)}, ${data.longitude.toFixed(6)}`
      : na;

  const accuracyValue =
    typeof data.accuracyMeters === 'number' ? `±${Math.round(data.accuracyMeters)} m` : na;

  const photoGeoValue =
    data.photoLocationMatches === undefined
      ? na
      : data.photoLocationMatches
        ? labels.yes
        : labels.no;

  const escalationValue =
    data.escalationLevel !== undefined ? `L${data.escalationLevel}` : na;

  const publicComments = (data.comments ?? []).filter(
    (c) => !c.visibility || c.visibility === 'PUBLIC'
  );

  const timelineRows = (data.timeline ?? [])
    .map((item) => {
      const transition = item.fromStatus
        ? `${item.fromStatus} -> ${item.toStatus ?? ''}`
        : `${item.toStatus ?? labels.initialSubmission}`;
      return `<tr>
        <td><span class="pill">${escapeHtml(transition)}</span></td>
        <td>${escapeHtml(item.actorRoleLabel ?? na)}</td>
        <td>${escapeHtml(item.remarks?.trim() ? item.remarks : na)}</td>
        <td class="mono">${escapeHtml(formatDateTime(item.createdAt, na))}</td>
      </tr>`;
    })
    .join('');

  const commentCards = publicComments
    .map(
      (c) => `<div class="comment">
        <div class="comment-meta">
          <strong>${escapeHtml(c.authorRoleLabel ?? na)}</strong>
          <span class="mono">${escapeHtml(formatDateTime(c.createdAt, na))}</span>
        </div>
        <div class="comment-body">${escapeHtml(c.message ?? '')}</div>
      </div>`
    )
    .join('');

  const photoCards = (data.photos ?? [])
    .map((photo, idx) => {
      const dims = photo.width && photo.height ? `${photo.width}x${photo.height}` : '';
      const sizeStr = formatBytes(photo.fileSize);
      const metaParts = [photo.attachmentType ?? photo.label ?? `Photo ${idx + 1}`, dims, sizeStr]
        .filter(Boolean)
        .join(' · ');
      const imgTag = isSafeImageDataUrl(photo.dataUrl)
        ? `<img src="${photo.dataUrl}" alt="${escapeHtml(photo.attachmentType ?? `Photo ${idx + 1}`)}" />`
        : '';
      const shaRow = photo.sha256
        ? `<div class="photo-meta mono">SHA-256: ${escapeHtml(photo.sha256.slice(0, 16))}...</div>`
        : '';
      const timeRow = photo.uploadedAt
        ? `<div class="photo-meta mono">${escapeHtml(formatDateTime(photo.uploadedAt, na))}</div>`
        : '';
      return `<div class="photo-card">
        ${imgTag}
        <div class="photo-caption">
          <div class="photo-title">${escapeHtml(metaParts)}</div>
          ${timeRow}
          ${shaRow}
        </div>
      </div>`;
    })
    .join('');

  const mergedBanner =
    data.merged && data.parentTicketNo
      ? `<div class="banner">${escapeHtml(
          labels.mergedNotice.includes('{{ticket}}')
            ? labels.mergedNotice.replace('{{ticket}}', data.parentTicketNo)
            : `${labels.mergedNotice}: ${data.parentTicketNo}`
        )}</div>`
      : '';

  const breachInfo =
    data.finalBreachAt ?? data.firstBreachedAt
      ? formatDateTime(data.finalBreachAt ?? data.firstBreachedAt, na)
      : na;

  const qrSvg = buildQrGridSvgMarkup(data.ticketNo, data.qrNonce ?? 0, 88);

  return `<!DOCTYPE html>
<html lang="${safeLang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(data.ticketNo)} — ${escapeHtml(labels.docTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 16px;
      background: #f1f5f9;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Tamil", sans-serif;
      line-height: 1.5;
    }
    .sheet {
      max-width: 880px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 4px 20px rgba(15, 23, 42, 0.06);
    }
    .header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding: 24px 28px;
      background: #0f172a;
      color: #f8fafc;
    }
    .brand { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #38bdf8; }
    .doc-title { margin: 4px 0 8px; font-size: 18px; font-weight: 700; }
    .ticket-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .ticket-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 6px;
      background: #1e293b;
      border: 1px solid #38bdf8;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: #e0f2fe;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      background: #0ea5e9;
      color: #082f49;
      font-size: 12px;
      font-weight: 700;
    }
    .qr-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 8px;
      border-radius: 8px;
      background: #ffffff;
      color: #0f172a;
    }
    .qr-caption { font-size: 10px; font-weight: 600; color: #475569; text-align: center; max-width: 110px; }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 12px 28px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      font-size: 12px;
      color: #475569;
    }
    .print-btn {
      padding: 7px 14px;
      border-radius: 6px;
      border: 1px solid #0284c7;
      background: #0284c7;
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .content { padding: 24px 28px; display: grid; gap: 22px; }
    .section h2 {
      margin: 0 0 12px;
      padding-bottom: 6px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #334155;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }
    .field {
      padding: 10px 12px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #f8fafc;
    }
    .label { font-size: 11px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.03em; }
    .value { margin-top: 3px; font-size: 13px; font-weight: 600; color: #0f172a; word-break: break-word; }
    .description-box {
      padding: 14px 16px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #f8fafc;
      white-space: pre-wrap;
      word-break: break-word;
      font-size: 14px;
      color: #0f172a;
    }
    .banner {
      padding: 10px 14px;
      border-radius: 8px;
      border: 1px solid #7dd3fc;
      background: #f0f9ff;
      color: #0369a1;
      font-size: 13px;
      font-weight: 600;
    }
    .photos {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
    }
    .photo-card {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      overflow: hidden;
      background: #ffffff;
    }
    .photo-card img { display: block; width: 100%; max-height: 180px; object-fit: cover; background: #f1f5f9; }
    .photo-caption { padding: 8px 10px; font-size: 12px; }
    .photo-title { font-weight: 600; color: #0f172a; }
    .photo-meta { margin-top: 2px; font-size: 11px; color: #64748b; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { padding: 9px 10px; border: 1px solid #e2e8f0; text-align: left; vertical-align: top; }
    th { background: #f8fafc; font-weight: 700; color: #334155; }
    .pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      background: #e2e8f0;
      font-size: 11px;
      font-weight: 600;
    }
    .comment {
      padding: 10px 12px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #f8fafc;
      margin-bottom: 8px;
    }
    .comment-meta { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: #475569; }
    .comment-body { margin-top: 4px; font-size: 13px; white-space: pre-wrap; word-break: break-word; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .muted { font-size: 13px; color: #64748b; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { border: none; box-shadow: none; max-width: 100%; }
      .toolbar .print-btn { display: none; }
    }
  </style>
</head>
<body>
  <main class="sheet">
    <header class="header">
      <div>
        <div class="brand">${escapeHtml(labels.portalTitle)}</div>
        <h1 class="doc-title">${escapeHtml(labels.docTitle)}</h1>
        <div class="ticket-row">
          <span class="ticket-badge">${escapeHtml(data.ticketNo)}</span>
          ${data.status ? `<span class="status-badge">${escapeHtml(data.status)}</span>` : ''}
        </div>
      </div>
      <div class="qr-box">
        ${qrSvg}
        <div class="qr-caption">${escapeHtml(labels.verificationCode)}</div>
      </div>
    </header>

    <div class="toolbar">
      <span>${escapeHtml(labels.generatedAt)}: <strong class="mono">${escapeHtml(formatDateTime(new Date().toISOString()))}</strong></span>
      <button type="button" class="print-btn" onclick="window.print()">${escapeHtml(labels.printButton)}</button>
    </div>

    <div class="content">
      ${mergedBanner}

      <section class="section">
        <h2>${escapeHtml(labels.overviewHeading)}</h2>
        <div class="grid">
          ${fieldCell(labels.ticketNo, data.ticketNo)}
          ${fieldCell(labels.complaintId, data.id ?? na)}
          ${fieldCell(labels.status, data.status ?? na)}
          ${fieldCell(labels.priority, data.priority ?? na)}
          ${fieldCell(labels.category, data.categoryName ?? na)}
          ${fieldCell(labels.department, data.departmentName ?? na)}
          ${fieldCell(labels.ward, wardValue)}
          ${fieldCell(labels.reporter, reporterValue)}
          ${fieldCell(labels.escalationLevel, escalationValue)}
          ${fieldCell(labels.affectedCount, String(data.affectedCount ?? 1))}
          ${fieldCell(labels.submittedAt, formatDateTime(data.createdAt, na))}
          ${fieldCell(labels.updatedAt, formatDateTime(data.updatedAt, na))}
        </div>
      </section>

      <section class="section">
        <h2>${escapeHtml(labels.locationHeading)}</h2>
        <div class="grid">
          ${fieldCell(labels.address, data.address?.trim() ? data.address : na)}
          ${fieldCell(labels.coordinates, coordValue)}
          ${fieldCell(labels.accuracy, accuracyValue)}
          ${fieldCell(labels.addressSource, data.addressSource ?? na)}
          ${fieldCell(labels.photoGeoMatch, photoGeoValue)}
        </div>
      </section>

      <section class="section">
        <h2>${escapeHtml(labels.slaHeading)}</h2>
        <div class="grid">
          ${fieldCell(labels.slaState, data.slaState ?? na)}
          ${fieldCell(labels.slaWindow, formatDuration(data.slaWindowSeconds, na))}
          ${fieldCell(labels.slaDueAt, formatDateTime(data.slaDueAt, na))}
          ${fieldCell(labels.slaPausedAt, formatDateTime(data.slaPausedAt, na))}
          ${fieldCell(labels.pausedDuration, formatDuration(data.pausedDurationSeconds, na))}
          ${fieldCell(labels.slaOutcome, data.slaOutcome ?? na)}
          ${fieldCell(labels.breachedAt, breachInfo)}
        </div>
      </section>

      <section class="section">
        <h2>${escapeHtml(labels.descriptionHeading)}</h2>
        <div class="description-box">${escapeHtml(data.description?.trim() ? data.description : labels.noDescription)}</div>
      </section>

      <section class="section">
        <h2>${escapeHtml(labels.attachmentsHeading)}</h2>
        ${photoCards ? `<div class="photos">${photoCards}</div>` : `<p class="muted">${escapeHtml(labels.noAttachments)}</p>`}
      </section>

      <section class="section">
        <h2>${escapeHtml(labels.timelineHeading)}</h2>
        ${
          timelineRows
            ? `<table>
                <thead>
                  <tr>
                    <th>${escapeHtml(labels.tableFromTo)}</th>
                    <th>${escapeHtml(labels.tableActor)}</th>
                    <th>${escapeHtml(labels.tableRemarks)}</th>
                    <th>${escapeHtml(labels.tableTimestamp)}</th>
                  </tr>
                </thead>
                <tbody>${timelineRows}</tbody>
              </table>`
            : `<p class="muted">${escapeHtml(labels.noTimeline)}</p>`
        }
      </section>

      <section class="section">
        <h2>${escapeHtml(labels.commentsHeading)}</h2>
        ${commentCards || `<p class="muted">${escapeHtml(labels.noComments)}</p>`}
      </section>
    </div>
  </main>
</body>
</html>`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
    reader.readAsDataURL(blob);
  });
}

export async function fetchComplaintReceiptPhotos(
  complaint: Schemas['ComplaintDetailDto']
): Promise<ComplaintReceiptPhoto[]> {
  const attachments = complaint.attachments ?? [];
  if (!complaint.id || attachments.length === 0) return [];

  return Promise.all(
    attachments.map(async (att) => {
      let dataUrl: string | undefined;
      if (att.id) {
        try {
          const blob = await typedApi.fetchAttachmentBlob(complaint.id!, att.id, false);
          dataUrl = await blobToDataUrl(blob);
        } catch {
          // Preserve photo metadata even if image bytes fail to download
        }
      }
      return {
        id: att.id,
        attachmentType: att.attachmentType,
        mimeType: att.mimeType,
        fileSize: att.fileSize,
        width: att.width,
        height: att.height,
        sha256: att.sha256,
        uploadedAt: att.uploadedAt,
        photoLocationMatches: att.photoLocationMatches,
        dataUrl,
      };
    })
  );
}

export function mapDetailToReceiptData(
  complaint: Schemas['ComplaintDetailDto'],
  extra?: { qrNonce?: number; photos?: ComplaintReceiptPhoto[] }
): ComplaintReceiptData {
  return {
    id: complaint.id,
    ticketNo: complaint.ticketNo ?? 'complaint',
    status: complaint.status,
    priority: complaint.priority,
    merged: complaint.merged,
    parentTicketNo: complaint.parentTicketNo,
    escalationLevel: complaint.escalationLevel,
    affectedCount: complaint.affectedCount,
    categoryName: complaint.categoryName,
    departmentName: complaint.departmentName,
    wardNumber: complaint.wardNumber,
    wardName: complaint.wardName,
    anonymous: complaint.anonymous,
    citizenDisplayName: complaint.citizenDisplayName,
    latitude: complaint.latitude,
    longitude: complaint.longitude,
    accuracyMeters: complaint.accuracyMeters,
    address: complaint.address,
    addressSource: complaint.addressSource,
    description: complaint.description,
    photoLocationMatches: complaint.photoLocationMatches,
    slaState: complaint.slaState,
    slaWindowSeconds: complaint.slaWindowSeconds,
    slaDueAt: complaint.slaDueAt,
    slaPausedAt: complaint.slaPausedAt,
    pausedDurationSeconds: complaint.pausedDurationSeconds,
    firstBreachedAt: complaint.firstBreachedAt,
    finalBreachAt: complaint.finalBreachAt,
    slaOutcome: complaint.slaOutcome,
    createdAt: complaint.createdAt,
    updatedAt: complaint.updatedAt,
    timeline: complaint.timeline,
    comments: complaint.comments,
    photos: extra?.photos ?? complaint.attachments,
    qrNonce: extra?.qrNonce,
  };
}

export async function downloadFullComplaintDetail(
  complaint: Schemas['ComplaintDetailDto'],
  options: { lang: string; labels: ComplaintReceiptLabels; qrNonce?: number }
): Promise<string> {
  const photos = await fetchComplaintReceiptPhotos(complaint);
  const receiptData = mapDetailToReceiptData(complaint, {
    qrNonce: options.qrNonce,
    photos,
  });
  return downloadComplaintReceipt(receiptData, {
    lang: options.lang,
    labels: options.labels,
  });
}

export async function buildSubmissionReceiptData(
  submission: Schemas['ComplaintSubmissionResponse'],
  draft: {
    categoryName?: string;
    latitude?: number;
    longitude?: number;
    accuracyMeters?: number | null;
    address?: string;
    addressSource?: string;
    description?: string;
    anonymous?: boolean;
  },
  localPhotos: Array<{ file: File }> = []
): Promise<ComplaintReceiptData> {
  if (submission.id) {
    try {
      const fullDetail = await typedApi.get('/api/complaints/{id}', {
        pathParams: { id: submission.id },
      });
      const photos = await fetchComplaintReceiptPhotos(fullDetail);
      return mapDetailToReceiptData({
        ...fullDetail,
        description: fullDetail.description ?? draft.description,
        categoryName: fullDetail.categoryName ?? draft.categoryName,
        address: fullDetail.address ?? submission.address ?? draft.address,
      }, { photos });
    } catch {
      // Fall back to combining submission response, draft fields, and local photo blobs
    }
  }

  const fallbackPhotos: ComplaintReceiptPhoto[] = await Promise.all(
    localPhotos.map(async (p, idx) => {
      let dataUrl: string | undefined;
      try {
        dataUrl = await blobToDataUrl(p.file);
      } catch {
        // Ignore read failures on fallback
      }
      return {
        label: p.file.name || `Photo ${idx + 1}`,
        attachmentType: 'BEFORE',
        mimeType: p.file.type,
        fileSize: p.file.size,
        dataUrl,
      };
    })
  );

  return {
    id: submission.id,
    ticketNo: submission.ticketNo ?? 'complaint',
    status: submission.status ?? 'SUBMITTED',
    merged: submission.merged,
    parentTicketNo: submission.parentTicketNo,
    affectedCount: submission.affectedCount ?? 1,
    categoryName: draft.categoryName,
    departmentName: submission.departmentName,
    wardName: submission.wardName,
    anonymous: draft.anonymous,
    latitude: draft.latitude,
    longitude: draft.longitude,
    accuracyMeters: draft.accuracyMeters,
    address: submission.address ?? draft.address,
    addressSource: draft.addressSource,
    description: draft.description,
    slaDueAt: submission.slaDueAt,
    createdAt: submission.createdAt,
    updatedAt: submission.createdAt,
    photos: fallbackPhotos,
  };
}

export function downloadComplaintReceipt(
  data: ComplaintReceiptData,
  options: { lang: string; labels: ComplaintReceiptLabels }
): string {
  const html = buildComplaintReceiptHtml(data, options.lang, options.labels);
  const safeTicket = (data.ticketNo || 'complaint').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeTicket}-complaint-details.html`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return html;
}
