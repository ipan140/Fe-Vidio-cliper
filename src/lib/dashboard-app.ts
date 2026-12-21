import Swal from 'sweetalert2';
(window as unknown as { Swal?: typeof Swal }).Swal = Swal;
/**
 * Client-side controller for /dashboard.
 *
 * Every REST endpoint exposed by clipper-backend is wired here:
 *   auth      login/register (via /login), me, updateProfile, uploadAvatar
 *   core      workspaces (list/create/switch), dashboard summary, presets,
 *             style rules, notifications (+mark read)
 *   sources   list/get/ingest/batch-ingest/upload/update/delete/retry,
 *             groups list/edit/delete + group sources
 *   tracks    list candidates by source
 *   clips     render, batch-render, list by source, video, srt, update copy
 *   reviews   submit + list by clip
 *   realtime  /ws?workspace_id=… progress events
 */

import {
  api,
  API_BASE,
  ApiError,
  clearSession,
  getSession,
  setSession,
  websocketUrl,
  type ClipReview,
  type ClipTrack,
  type DashboardSummary,
  type Health,
  type Notification,
  type Preset,
  type RenderedClip,
  type StyleRule,
  type User,
  type VideoGroup,
  type VideoSource,
  type Workspace,
} from './api';

/* -------------------------------------------------------------------------- */
/* helpers                                                                    */
/* -------------------------------------------------------------------------- */

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const esc = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] ?? ch);

const STATUS_LABEL: Record<string, string> = {
  queued: 'Antrean',
  downloading: 'Mengunduh',
  transcribed: 'Transkrip',
  failed: 'Gagal',
  rendering: 'Merender',
  ready: 'Siap',
  candidate: 'Kandidat',
  selected: 'Dipilih',
  rendered: 'Terender',
  processing: 'Diproses',
  completed: 'Selesai',
};

const STATUS_TONE: Record<string, string> = {
  queued: 'queued',
  downloading: 'downloading',
  transcribed: 'transcribed',
  failed: 'failed',
  rendering: 'rendering',
  ready: 'ready',
  candidate: 'neutral',
  selected: 'transcribed',
  rendered: 'ready',
  processing: 'downloading',
  completed: 'ready',
};

const pill = (status: string) =>
  `<span class="pill" data-tone="${STATUS_TONE[status] ?? 'neutral'}">${esc(
    STATUS_LABEL[status] ?? status ?? 'tidak diketahui',
  )}</span>`;

const fmtDuration = (seconds: number) => {
  if (!seconds || seconds <= 0) return '–';
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
};

const fmtDate = (iso: string) => {
  if (!iso) return '–';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '–';
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
};

const fmtRelative = (iso: string) => {
  if (!iso) return '–';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '–';
  const diff = Math.round((Date.now() - then) / 1000);
  if (diff < 60) return 'baru saja';
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  return `${Math.floor(diff / 86400)} hari lalu`;
};

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url.startsWith('local://') ? 'unggahan lokal' : url;
  }
};

const displayTitle = (source: VideoSource) =>
  source.title?.trim() || hostOf(source.source_url) || 'Video tanpa judul';

function toast(message: string, kind: 'info' | 'success' | 'error' = 'info') {
  void Swal.fire({
    toast: true,
    position: 'bottom-end',
    icon: kind,
    title: message,
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
  });
  return;
  const node = document.createElement('div');
  node.className = 'toast';
  node.dataset.kind = kind;
  node.textContent = message;
  $('toasts').appendChild(node);
  setTimeout(() => node.remove(), 4200);
}

async function swalConfirm(title: string, text = 'Tindakan ini tidak bisa dibatalkan.'): Promise<boolean> {
  const res = await Swal.fire({
    title,
    text,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#c2410c',
    confirmButtonText: 'Ya, lanjutkan',
    cancelButtonText: 'Batal',
  });
  return Boolean(res.isConfirmed);
}

async function swalPrompt(title: string, defaultValue = ''): Promise<string | null> {
  const res = await Swal.fire({
    title,
    input: 'text',
    inputValue: defaultValue,
    showCancelButton: true,
    confirmButtonColor: '#c2410c',
    confirmButtonText: 'Simpan',
    cancelButtonText: 'Batal',
  });
  return res.isConfirmed ? String(res.value ?? '') : null;
}

/* -------------------------------------------------------------------------- */
/* state                                                                      */
/* -------------------------------------------------------------------------- */

type View = 'dashboard' | 'videos' | 'groups' | 'clips' | 'reviews' | 'settings';
type SettingsTab = 'profile' | 'workspace' | 'preset' | 'style';

interface State {
  view: View;
  settingsTab: SettingsTab;
  user: User | null;
  health: Health | null;
  summary: DashboardSummary | null;
  sources: VideoSource[];
  groups: VideoGroup[];
  clips: RenderedClip[];
  tracks: ClipTrack[];
  workspaces: Workspace[];
  presets: Preset[];
  styleRules: StyleRule[];
  notifications: Notification[];
  selectedSourceId: string | null;
  editingClipId: string | null;
  filters: { q: string; group: string; lang: string; status: string };
  clipFilter: string;
  loading: boolean;
  addMode: 'url' | 'file';
  socket: WebSocket | null;
}

const state: State = {
  view: 'dashboard',
  settingsTab: 'profile',
  user: null,
  health: null,
  summary: null,
  sources: [],
  groups: [],
  clips: [],
  tracks: [],
  workspaces: [],
  presets: [],
  styleRules: [],
  notifications: [],
  selectedSourceId: null,
  editingClipId: null,
  filters: { q: '', group: '', lang: '', status: '' },
  clipFilter: '',
  loading: false,
  addMode: 'url',
  socket: null,
};

const VIEW_META: Record<View, { title: string; sub: string }> = {
  dashboard: {
    title: 'Dashboard',
    sub: 'Ringkasan pustaka video, antrean pemrosesan, dan klip siap review.',
  },
  videos: {
    title: 'Video',
    sub: 'Semua sumber video di workspace ini beserta status pemrosesannya.',
  },
  groups: {
    title: 'Grup',
    sub: 'Kelompokkan impor massal dan pantau progresnya per kampanye.',
  },
  clips: {
    title: 'Klip',
    sub: 'Hasil render potongan vertikal yang siap diunduh dan dipublikasikan.',
  },
  reviews: {
    title: 'Review',
    sub: 'Klip siap yang menunggu persetujuan sebelum dipublikasikan.',
  },
  settings: {
    title: 'Pengaturan',
    sub: 'Kelola profil akun dan workspace Anda.',
  },
};

/* -------------------------------------------------------------------------- */
/* data loading                                                               */
/* -------------------------------------------------------------------------- */

function handleError(error: unknown) {
  if (error instanceof ApiError && error.status === 401) {
    clearSession();
    location.replace('/login');
    return;
  }
  toast(error instanceof Error ? error.message : 'Terjadi kesalahan.', 'error');
}

async function loadClips(): Promise<RenderedClip[]> {
  const groups = await Promise.all(
    state.sources.map(async (source) => {
      try {
        return await api.listClips(source.id);
      } catch {
        return [] as RenderedClip[];
      }
    }),
  );
  return groups.flat();
}

async function refresh(silent = false) {
  if (state.loading) return;
  state.loading = true;
  if (!silent) renderSkeleton();

  try {
    // Re-read /health on every refresh so the banner recovers on its own once
    // Redis/RabbitMQ or ffmpeg become available (it used to be fetched once).
    try {
      state.health = await api.health();
    } catch {
      state.health = null;
    }

    const [sources, groups] = await Promise.all([api.listSources(), api.listGroups()]);
    state.sources = sources;
    state.groups = groups;
    state.clips = await loadClips();
    await loadNotifications();

    const workspaceId = getSession()?.workspaceId;
    if (workspaceId) {
      try {
        state.summary = await api.dashboardSummary(workspaceId);
      } catch {
        state.summary = null;
      }
    }

    if (state.selectedSourceId) {
      const [tracks, clips] = await Promise.all([
        api.listTracks(state.selectedSourceId),
        api.listClips(state.selectedSourceId),
      ]);
      state.tracks = tracks;
      const source = state.sources.find((item) => item.id === state.selectedSourceId);
      if (source) renderDrawer(source, clips);
    }
  } catch (error) {
    handleError(error);
  } finally {
    state.loading = false;
    renderAll();
  }
}

async function loadNotifications() {
  try {
    state.notifications = await api.listNotifications();
    renderNotifications();
  } catch {
    state.notifications = [];
  }
}

async function loadSettingsLists() {
  const workspaceId = getSession()?.workspaceId;
  if (!workspaceId) return;
  try {
    const [workspaces, presets, styleRules] = await Promise.all([
      api.listWorkspaces(),
      api.listPresets(workspaceId),
      api.listStyleRules(workspaceId),
    ]);
    state.workspaces = workspaces;
    state.presets = presets;
    state.styleRules = styleRules;
  } catch (error) {
    handleError(error);
  }
  renderWorkspaces();
  renderPresets();
  renderStyleRules();
  renderHealth();
}

/* -------------------------------------------------------------------------- */
/* render: banner, stats, notifications                                       */
/* -------------------------------------------------------------------------- */

function renderBanner() {
  const host = $('banner');
  if (state.health === null) {
    host.innerHTML = `
      <div class="banner" style="border-color:#fecaca;background:#fef2f2;color:#b91c1c">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>
        <div><strong>Backend tidak terjangkau.</strong> Pastikan server Go berjalan di <code>${esc(API_BASE)}</code>.</div>
      </div>`;
    return;
  }

  const blockers: string[] = [];
  if (state.health.ffmpeg_available === false) blockers.push('ffmpeg tidak ditemukan di PATH');
  if (state.health.ytdlp_available === false) blockers.push('yt-dlp tidak ditemukan di PATH');
  const dbQueue = state.health.queue_mode === 'database';

  if (!blockers.length) {
    host.innerHTML = dbQueue
      ? `<div class="banner" style="border-color:#bfdbfe;background:#eff6ff;color:#1d4ed8">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/></svg>
          <div><strong>Mode antrean lokal.</strong> RabbitMQ tidak tersambung, jadi job diproses langsung dari database oleh proses API
          (${esc(String(state.health.pending_jobs ?? 0))} job menunggu). Pipeline tetap berjalan.</div>
        </div>`
      : '';
    return;
  }

  host.innerHTML = `
    <div class="banner">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>
      <div>
        <strong>Pipeline belum bisa memproses video.</strong>
        Yang kurang: ${blockers.map((item) => `<code>${esc(item)}</code>`).join(', ')}.
        Antrean sendiri sudah aktif${dbQueue ? ' lewat database (RabbitMQ tidak diperlukan)' : ' lewat RabbitMQ'},
        jadi job akan dicoba ulang otomatis begitu komponen di atas tersedia.
      </div>
    </div>`;
}

function setStat(statId: string, value: number) {
  const node = document.querySelector<HTMLElement>(`[data-stat="${statId}"]`);
  if (node) node.textContent = String(value);
}

function renderStats() {
  const count = (status: string) => state.sources.filter((source) => source.status === status).length;
  const clipsReady = state.clips.filter((clip) => clip.status === 'ready').length;
  const clipsQueued = state.clips.filter((clip) => clip.status === 'queued' || clip.status === 'rendering').length;

  // The eight tiles are server-rendered by StatGrid; only the numbers change.
  setStat('total', state.summary?.total_sources ?? state.sources.length);
  setStat('queued', count('queued'));
  setStat('downloading', count('downloading'));
  setStat('transcribed', count('transcribed'));
  setStat('failed', count('failed'));
  setStat('clips-total', state.summary?.total_clips ?? state.clips.length);
  setStat('clips-ready', clipsReady);
  setStat('clips-processing', clipsQueued);

  $('nav-source-count').textContent = String(state.sources.length);
  $('nav-group-count').textContent = String(state.groups.length);
  $('nav-clip-count').textContent = String(state.clips.length);
  const reviewBadge = document.getElementById('nav-review-count');
  if (reviewBadge) reviewBadge.textContent = String(clipsReady);
}

function renderNotifications() {
  const unread = state.notifications.filter((item) => !item.is_read).length;
  $('bell-count').textContent = String(unread);
  $('bell-count').style.display = unread ? 'grid' : 'none';

  $('notif-list').innerHTML = state.notifications.length
    ? state.notifications
        .map(
          (item) => `
          <button class="notif-item" data-action="read-notif" data-id="${esc(item.id)}"
            data-unread="${item.is_read ? 'false' : 'true'}">
            <span class="notif-dot" data-type="${esc(item.type)}"></span>
            <span style="min-width:0">
              <span class="notif-title">${esc(item.title)}</span>
              <span class="notif-msg">${esc(item.message)}</span>
              <span class="notif-time">${fmtRelative(item.created_at)}</span>
            </span>
          </button>`,
        )
        .join('')
    : '<div class="empty" style="padding:22px 12px;font-size:12px">Belum ada notifikasi.</div>';
}

/* -------------------------------------------------------------------------- */
/* render: sources table                                                      */
/* -------------------------------------------------------------------------- */

function filteredSources(): VideoSource[] {
  const { q, group, lang, status } = state.filters;
  const needle = q.trim().toLowerCase();
  return state.sources.filter((source) => {
    if (status && source.status !== status) return false;
    if (lang && !(source.sub_lang ?? '').split(',').includes(lang)) return false;
    if (group && !`${source.group_name ?? ''}`.toLowerCase().includes(group.trim().toLowerCase())) return false;
    if (needle) {
      const haystack = `${source.title ?? ''} ${source.source_url ?? ''}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

function renderSourcesTable() {
  const langSelect = document.getElementById('filter-lang') as HTMLSelectElement | null;
  if (langSelect) {
    const current = langSelect.value;
    const langs = Array.from(new Set(state.sources.map((s) => s.sub_lang).filter(Boolean)));
    langSelect.innerHTML =
      '<option value="">Semua</option>' +
      langs.map((l) => `<option value="${esc(l)}">${esc(l)}</option>`).join('');
    if (langs.includes(current)) langSelect.value = current;
  }

  const body = $('sources-body');
  const rows = filteredSources();
  $('table-count').textContent = `${rows.length} video`;

  const chip = $('filter-chip');
  const active = [
    state.filters.status && `status: ${STATUS_LABEL[state.filters.status] ?? state.filters.status}`,
    state.filters.lang && `bahasa: ${state.filters.lang}`,
    state.filters.q && `cari: "${state.filters.q}"`,
    state.filters.group && `grup: "${state.filters.group}"`,
  ].filter(Boolean) as string[];
  chip.style.display = active.length ? 'inline-flex' : 'none';
  chip.textContent = active.join(' · ');

  if (!state.sources.length) {
    body.innerHTML = `
      <tr><td colspan="7">
        <div class="empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2.5" y="5" width="14" height="14" rx="2.5"/><path d="m20.5 8.5-4 3.5 4 3.5z"/></svg>
          <h3>Belum ada video</h3>
          <p>Tambahkan tautan YouTube/TikTok lewat tombol <strong>Tambah video</strong>, unggah berkas, atau impor massal dari menu Grup.</p>
        </div>
      </td></tr>`;
    return;
  }

  if (!rows.length) {
    body.innerHTML = `<tr><td colspan="7"><div class="empty"><h3>Tidak ada hasil</h3><p>Coba ubah kata kunci atau reset filter.</p></div></td></tr>`;
    return;
  }

  body.innerHTML = rows
    .map((source) => {
      const clips = state.clips.filter((clip) => clip.source_id === source.id);
      return `
        <tr data-source-id="${esc(source.id)}">
          <td>
            <span class="cell-title">${esc(displayTitle(source))}</span>
            <span class="cell-sub">${esc(source.source_url)}</span>
          </td>
          <td>${source.group_name ? esc(source.group_name) : '<span style="color:#94a3b8">–</span>'}</td>
          <td>${fmtDuration(source.duration_sec)}</td>
          <td class="mono">${esc(source.sub_lang || '–')}</td>
          <td>
            <div style="display:flex;align-items:center;gap:6px">
              ${pill(source.status)}
              ${
                source.status === 'queued' || source.status === 'downloading'
                  ? `<span style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--accent)">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="animation:spin 1s linear infinite"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                      <strong>${source.status === 'queued' ? '20%' : '40%'}</strong>
                    </span>`
                  : source.status === 'transcribed'
                    ? state.selectedSourceId === source.id && state.tracks.length === 0
                      ? `<span style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--accent)">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="animation:spin 1s linear infinite"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                          <strong>50%</strong>
                        </span>`
                      : `<span style="font-size:11.5px;color:var(--ink-soft);font-weight:600">60%</span>`
                    : ''
              }
            </div>
          </td>
          <td>
            <span style="display:block">${fmtDate(source.created_at)}</span>
            <span style="font-size:10.5px;color:#94a3b8">${fmtRelative(source.created_at)}</span>
          </td>
          <td>
            <div class="row-actions">
              <button class="btn btn-sm" title="Detail" aria-label="Detail" data-action="detail" data-id="${esc(source.id)}">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
              <button class="btn btn-sm" title="Ulangi" aria-label="Ulangi" data-action="retry" data-id="${esc(source.id)}"
                ${source.status === 'failed' || source.status === 'queued' ? '' : 'disabled'}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
              </button>
              <button class="btn btn-sm" title="Hapus" aria-label="Hapus" data-variant="danger" data-action="delete" data-id="${esc(source.id)}">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
              </button>
            </div>
            <div style="font-size:10.5px;color:#94a3b8;text-align:right;margin-top:4px">${clips.length} klip</div>
          </td>
        </tr>`;
    })
    .join('');
}

/* -------------------------------------------------------------------------- */
/* render: groups                                                             */
/* -------------------------------------------------------------------------- */

function renderGroups() {
  $('groups-count').textContent = `${state.groups.length} grup`;
  const body = $('groups-body');

  if (!state.groups.length) {
    body.innerHTML = `
      <tr><td colspan="5">
        <div class="empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
          <h3>Belum ada grup</h3>
          <p>Gunakan <strong>Impor massal (grup)</strong> untuk menambahkan banyak URL sekaligus.</p>
        </div>
      </td></tr>`;
    return;
  }

  body.innerHTML = state.groups
    .map((group) => {
      const items = state.sources.filter((source) => source.group_id === group.id);
      return `
        <tr data-group-id="${esc(group.id)}">
          <td><span class="cell-title">${esc(group.name)}</span>
            <span class="cell-sub">${group.id}</span></td>
          <td>${group.total_videos ?? items.length} video</td>
          <td>${pill(group.status)}</td>
          <td>${fmtDate(group.created_at)}</td>
          <td>
            <div class="row-actions">
              <button class="btn btn-sm" data-action="group-open" data-id="${esc(group.id)}">Lihat video</button>
              <button class="btn btn-sm" data-action="group-rename" data-id="${esc(group.id)}">Ubah</button>
              <button class="btn btn-sm" data-variant="danger" data-action="group-delete" data-id="${esc(group.id)}">Hapus</button>
            </div>
          </td>
        </tr>`;
    })
    .join('');
}

/* -------------------------------------------------------------------------- */
/* render: drawer                                                             */
/* -------------------------------------------------------------------------- */

function pipelineBlockers(): string[] {
  if (!state.health) return ['backend tidak terjangkau'];
  const blockers: string[] = [];
  if (state.health.ffmpeg_available === false) blockers.push('ffmpeg belum terpasang');
  return blockers;
}

function renderDrawer(source: VideoSource, clips: RenderedClip[]) {
  $('drawer-title').textContent = displayTitle(source);
  $('drawer-sub').textContent = source.source_url;

  const trackRows = state.tracks.length
    ? state.tracks
        .map(
          (track) => `
          <div class="track">
            <span class="time">${fmtDuration(track.start_sec)} – ${fmtDuration(track.end_sec)}</span>
            <div style="min-width:0;flex:1">
              <div class="why">${esc(track.reason || 'Kandidat momen klip')}</div>
              <div style="display:flex;gap:8px;align-items:center;margin-top:3px">
                <span class="score">skor ${(track.score ?? 0).toFixed(2)}</span>
                <span style="font-size:10.5px;color:#94a3b8">${esc(track.method || 'ai')}</span>
              </div>
            </div>
            <div class="acts">
              <button class="btn btn-sm" data-action="render" data-track="${esc(track.id)}" data-source="${esc(
                source.id,
              )}">Render</button>
            </div>
          </div>`,
        )
        .join('')
    : `<p style="font-size:12px;color:#64748b;margin:0">Belum ada kandidat klip.${
        state.health && !state.health.workers_enabled ? ' Pencarian klip butuh worker (Redis + RabbitMQ).' : ''
      }</p>`;

  const clipRows = clips.length
    ? clips
        .map(
          (clip) => `
          <div class="clip-list-row">
            <div class="grow">
              <span style="font-weight:600">${esc(clip.hook || 'Klip tanpa hook')}</span>
              <span style="color:#64748b;font-size:11px">${esc(clip.aspect_ratio || '9:16')} · ${fmtRelative(
                clip.created_at,
              )}</span>
            </div>
            ${pill(clip.status)}
            <button class="btn btn-sm" data-action="play" data-clip="${esc(clip.id)}">Putar</button>
            <button class="btn btn-sm" data-action="edit-clip" data-clip="${esc(clip.id)}">Edit</button>
          </div>`,
        )
        .join('')
    : '<p style="font-size:12px;color:#64748b;margin:0">Belum ada klip terender untuk video ini.</p>';

  const blockers = pipelineBlockers();

  $('drawer-body').innerHTML = `
    <section class="drawer-section">
      <h3>Ringkasan</h3>
      ${''}
      <dl class="kv">
        <dt>Status</dt>
        <dd style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${pill(source.status)}
          ${
            source.status === 'queued' || source.status === 'downloading'
              ? `<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--accent)">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="animation:spin 1s linear infinite"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                  <strong>${source.status === 'queued' ? '20%' : '40%'}</strong>
                </span>
                <div style="width:100%;height:6px;background:var(--rule);border-radius:99px;overflow:hidden;margin-top:4px">
                  <div style="width:${source.status === 'queued' ? '20%' : '40%'};height:100%;background:var(--accent);transition:width .3s ease"></div>
                </div>`
              : source.status === 'transcribed'
                ? state.tracks.length === 0
                  ? `<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--accent)">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="animation:spin 1s linear infinite"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                      <strong>50% · Mencari Momen AI...</strong>
                    </span>
                    <div style="width:100%;height:6px;background:var(--rule);border-radius:99px;overflow:hidden;margin-top:4px">
                      <div style="width:50%;height:100%;background:var(--accent);transition:width .3s ease"></div>
                    </div>`
                  : `<span style="font-size:12px;color:var(--ink-soft);font-weight:600">60% · Siap Render</span>
                     <div style="width:100%;height:6px;background:var(--rule);border-radius:99px;overflow:hidden;margin-top:4px">
                       <div style="width:60%;height:100%;background:var(--accent)"></div>
                     </div>`
                : ''
          }
        </dd>
        <dt>Durasi</dt><dd>${fmtDuration(source.duration_sec)}</dd>
        <dt>Bahasa subtitle</dt><dd class="mono">${esc(source.sub_lang || '–')}</dd>
        <dt>Grup</dt><dd>${source.group_name ? esc(source.group_name) : '–'}</dd>
        <dt>Ditambahkan</dt><dd>${fmtDate(source.created_at)} · ${fmtRelative(source.created_at)}</dd>
        <dt>Berkas lokal</dt><dd class="mono">${esc(source.raw_file_path || '–')}</dd>
        <dt>ID</dt><dd class="mono" style="font-size:10.5px">${esc(source.id)}</dd>
      </dl>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center">
        <select id="drawer-aspect-ratio" style="padding:4px 8px;border-radius:8px;border:1px solid var(--rule);font-size:12px">
          ${[
            ['9:16', '9:16 (TikTok/Reels/Shorts)'],
            ['16:9', '16:9 (YouTube)'],
            ['1:1', '1:1 (IG Square)'],
            ['4:5', '4:5 (IG Portrait)'],
            ['3:4', '3:4 (CapCut Portrait)'],
            ['4:3', '4:3 (Classic)'],
            ['21:9', '21:9 (Cinematic)'],
          ]
            .map(([val, label]) => {
              const activeRatio = getActivePreset()?.aspect_ratio || '9:16';
              return `<option value="${val}" ${activeRatio === val ? 'selected' : ''}>${label}</option>`;
            })
            .join('')}
        </select>
        <button class="btn btn-sm" data-action="render-all" data-source="${esc(source.id)}">Render semua kandidat</button>
        <button class="btn btn-sm" data-action="rename" data-id="${esc(source.id)}">Ubah judul</button>
        <button class="btn btn-sm" data-variant="danger" data-action="delete" data-id="${esc(source.id)}">Hapus video</button>
      </div>
    </section>

    <section class="drawer-section">
      <h3>Kandidat klip (${state.tracks.length})</h3>
      ${trackRows}
    </section>

    <section class="drawer-section">
      <h3>Klip terender (${clips.length})</h3>
      ${clipRows}
    </section>`;
}

/* -------------------------------------------------------------------------- */
/* render: clips / reviews / settings                                         */
/* -------------------------------------------------------------------------- */

function draftHookOf(clip: RenderedClip): string {
  try {
    const parsed = JSON.parse(clip.draft_copy_json || '[]') as Array<{ hook?: string }>;
    return Array.isArray(parsed) ? parsed[0]?.hook ?? '' : '';
  } catch {
    return '';
  }
}

function renderClips() {
  const grid = $('clips-grid');
  const clips = state.clips.filter((clip) => {
    if (!state.clipFilter) return true;
    if (state.clipFilter.startsWith('review:')) {
      const target = state.clipFilter.slice(7);
      const dec = localStorage.getItem('clip_review_' + clip.id) || 'pending';
      return dec === target;
    }
    return clip.status === state.clipFilter;
  });
  $('clips-count').textContent = `${clips.length} klip`;

  if (!clips.length) {
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1">
      <h3>Belum ada klip</h3>
      <p>Pilih video, tinjau kandidat klip di panel detail, lalu tekan <strong>Render</strong> untuk membuat klip 9:16.</p>
    </div>`;
    return;
  }

  grid.innerHTML = clips
    .map(
      (clip) => `
      <article class="clip-card">
        <div class="clip-thumb" style="position:relative">
          ${(() => {
            const dec = localStorage.getItem('clip_review_' + clip.id);
            if (dec === 'approve') return '<span style="position:absolute;top:8px;left:8px;background:#16a34a;color:#fff;font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:99px;z-index:2">✓ Disetujui</span>';
            if (dec === 'reject') return '<span style="position:absolute;top:8px;left:8px;background:#dc2626;color:#fff;font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:99px;z-index:2">✕ Ditolak</span>';
            if (dec === 'edit') return '<span style="position:absolute;top:8px;left:8px;background:#d97706;color:#fff;font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:99px;z-index:2">✎ Revisi</span>';
            return '<span style="position:absolute;top:8px;left:8px;background:rgba(15,23,42,.75);color:#e2e8f0;font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:99px;z-index:2">Menunggu Review</span>';
          })()}
          ${
            (clip as unknown as { thumbnail_url?: string }).thumbnail_url
              ? `<img src="${API_BASE}${esc((clip as unknown as { thumbnail_url?: string }).thumbnail_url || '')}" alt="Thumbnail" style="width:100%;height:100%;object-fit:cover;border-radius:10px" />`
              : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2.5" y="5" width="14" height="14" rx="2.5"/><path d="m20.5 8.5-4 3.5 4 3.5z"/></svg>'
          }
        </div>
        <div class="clip-meta">
          <span class="hook">${esc(clip.hook || draftHookOf(clip) || 'Klip tanpa hook')}</span>
          <span class="sub">${esc(clip.aspect_ratio || '9:16')} · ${fmtRelative(clip.created_at)}</span>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:6px;min-width:0">
              ${pill(clip.status)}
              ${
                clip.status === 'queued' || clip.status === 'rendering'
                  ? `<span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;color:var(--accent);white-space:nowrap">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="animation:spin 1s linear infinite"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                      <strong>${clip.status === 'queued' ? '75%' : '85%'}</strong>
                    </span>`
                  : ''
              }
            </div>
            <button class="btn btn-sm" style="flex-shrink:0" data-action="detail" data-id="${esc(clip.source_id)}">Sumber</button>
          </div>
          <div class="clip-actions" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px">
            <button class="btn btn-sm" title="Putar" style="grid-column:1 / -1;display:inline-flex;align-items:center;justify-content:center;gap:5px;background:var(--accent);color:var(--accent-contrast);border-color:var(--accent)" data-action="play" data-clip="${esc(clip.id)}" ${
              clip.status === 'ready' ? '' : 'disabled'
            }><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>Putar</button>
            <button class="btn btn-sm" title="Unduh Video" style="display:inline-flex;align-items:center;justify-content:center;gap:4px" data-action="download" data-clip="${esc(clip.id)}" ${
              clip.status === 'ready' ? '' : 'disabled'
            }><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>Unduh</button>
            <div style="display:flex;gap:6px">
              <button class="btn btn-sm" title="Unduh SRT" style="flex:1;justify-content:center" data-action="srt" data-clip="${esc(clip.id)}" ${
                clip.srt_path ? '' : 'disabled'
              }>SRT</button>
              <button class="btn btn-sm" title="Edit" aria-label="Edit" style="flex-shrink:0;padding-left:8px;padding-right:8px" data-action="edit-clip" data-clip="${esc(clip.id)}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>
            </div>
            <button class="btn btn-sm" title="Setujui" style="display:inline-flex;align-items:center;justify-content:center;gap:4px;color:#15803d;border-color:#bbf7d0;background:#f0fdf4" data-action="approve" data-clip="${esc(clip.id)}" ${
              clip.status === 'ready' ? '' : 'disabled'
            }><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>Setujui</button>
            <button class="btn btn-sm" title="Tolak" data-variant="danger" style="display:inline-flex;align-items:center;justify-content:center;gap:4px" data-action="reject" data-clip="${esc(clip.id)}" ${
              clip.status === 'ready' ? '' : 'disabled'
            }><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>Tolak</button>
          </div>
        </div>
      </article>`,
    )
    .join('');
}

function renderReviews() {
  const list = $('reviews-list');
  const pending = state.clips.filter((clip) => clip.status === 'ready');
  $('reviews-count').textContent = `${pending.length} klip`;

  if (!pending.length) {
    list.innerHTML = `<div class="empty" style="grid-column:1/-1">
      <h3>Tidak ada klip menunggu review</h3>
      <p>Klip berstatus <strong>Siap</strong> akan muncul di sini untuk disetujui atau ditolak.</p>
    </div>`;
    return;
  }

  list.innerHTML = pending
    .map(
      (clip) => `
      <article class="clip-card">
        <div class="clip-thumb" style="position:relative">
          ${(() => {
            const dec = localStorage.getItem('clip_review_' + clip.id);
            if (dec === 'approve') return '<span style="position:absolute;top:8px;left:8px;background:#16a34a;color:#fff;font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:99px;z-index:2">✓ Disetujui</span>';
            if (dec === 'reject') return '<span style="position:absolute;top:8px;left:8px;background:#dc2626;color:#fff;font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:99px;z-index:2">✕ Ditolak</span>';
            if (dec === 'edit') return '<span style="position:absolute;top:8px;left:8px;background:#d97706;color:#fff;font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:99px;z-index:2">✎ Revisi</span>';
            return '<span style="position:absolute;top:8px;left:8px;background:rgba(15,23,42,.75);color:#e2e8f0;font-size:10.5px;font-weight:600;padding:3px 8px;border-radius:99px;z-index:2">Menunggu Review</span>';
          })()}
          ${
            (clip as unknown as { thumbnail_url?: string }).thumbnail_url
              ? `<img src="${API_BASE}${esc((clip as unknown as { thumbnail_url?: string }).thumbnail_url || '')}" alt="Thumbnail" style="width:100%;height:100%;object-fit:cover;border-radius:10px" />`
              : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2.5" y="5" width="14" height="14" rx="2.5"/><path d="m20.5 8.5-4 3.5 4 3.5z"/></svg>'
          }
        </div>
        <div class="clip-meta">
          <span class="hook">${esc(clip.hook || draftHookOf(clip) || 'Klip tanpa hook')}</span>
          <span class="sub">${esc(clip.aspect_ratio || '9:16')} · ${fmtDate(clip.created_at)}</span>
          <div class="clip-actions">
            <button class="btn btn-sm" data-action="approve" data-clip="${esc(clip.id)}">Setujui</button>
            <button class="btn btn-sm" data-variant="danger" data-action="reject" data-clip="${esc(clip.id)}">Tolak</button>
            <button class="btn btn-sm" data-action="play" data-clip="${esc(clip.id)}">Putar</button>
            <button class="btn btn-sm" data-action="edit-clip" data-clip="${esc(clip.id)}">Edit</button>
          </div>
        </div>
      </article>`,
    )
    .join('');
}

function renderWorkspaces() {
  const activeId = getSession()?.workspaceId;
  $('workspace-count').textContent = `${state.workspaces.length} workspace`;
  $('workspace-list').innerHTML = state.workspaces
    .map(
      (workspace) => `
      <div class="settings-item ${workspace.id === activeId ? 'is-active' : ''}">
        <div style="min-width:0;flex:1">
          <div class="settings-item-title">${esc(workspace.name)}</div>
          <div class="settings-item-sub mono">${esc(workspace.id)}</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center">
          ${
            workspace.id === activeId
              ? '<span class="pill" data-tone="ready">Aktif</span>'
              : `<button class="btn btn-sm" data-action="switch-workspace" data-id="${esc(workspace.id)}">Pakai</button>`
          }
            <button class="btn btn-sm" title="Edit" aria-label="Edit" data-action="edit-workspace" data-id="${esc(workspace.id)}" data-name="${esc(workspace.name)}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
            </button>
            <button class="btn btn-sm" title="Hapus" aria-label="Hapus" data-variant="danger" data-action="delete-workspace" data-id="${esc(workspace.id)}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
            </button>
        </div>
      </div>`,
    )
    .join('');
}

function getActivePreset(): Preset | undefined {
  const dbActive = state.presets.find((p: any) => p.is_active);
  if (dbActive) return dbActive;
  const savedActiveId = localStorage.getItem('clipper_active_preset_id');
  return state.presets.find((p) => p.id === savedActiveId) || state.presets[0];
}

function renderPresets() {
  $('preset-count').textContent = `${state.presets.length} preset`;
  const activePresetId = getActivePreset()?.id;
  $('preset-list').innerHTML = state.presets.length
    ? state.presets
        .map(
          (preset) => `
        <div class="settings-item ${activePresetId === preset.id ? 'is-active' : ''}">
          <div style="min-width:0;flex:1">
            <div class="settings-item-title">${esc(preset.name)}</div>
            <div class="settings-item-sub">${esc(preset.aspect_ratio)} · ${preset.min_sec}–${preset.max_sec}s ·
              ${preset.burn_sub ? 'subtitle dibakar' : 'subtitle terpisah'}</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            ${
              activePresetId === preset.id
                ? '<span class="pill" data-tone="ready">Aktif</span>'
                : `<button class="btn btn-sm" data-action="activate-preset" data-id="${esc(preset.id)}">Pakai</button>`
            }
            <button class="btn btn-sm" title="Edit" aria-label="Edit" data-action="edit-preset" data-id="${esc(preset.id)}" data-name="${esc(preset.name)}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
            </button>
            <button class="btn btn-sm" title="Hapus" aria-label="Hapus" data-variant="danger" data-action="delete-preset" data-id="${esc(preset.id)}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
            </button>
          </div>
        </div>`,
        )
        .join('')
    : '<div class="empty" style="padding:18px 6px;font-size:12px">Belum ada preset.</div>';
}

let stylePage = 1;
const STYLE_PAGE_SIZE = 4;

function renderStyleRules() {
  $('style-count').textContent = `${state.styleRules.length} aturan`;
  const totalPages = Math.max(1, Math.ceil(state.styleRules.length / STYLE_PAGE_SIZE));
  if (stylePage > totalPages) stylePage = totalPages;
  const start = (stylePage - 1) * STYLE_PAGE_SIZE;
  const pageItems = state.styleRules.slice(start, start + STYLE_PAGE_SIZE);

  $('style-list').innerHTML = pageItems.length
    ? pageItems
        .map(
          (rule) => `
        <div class="settings-item">
          <div style="min-width:0;flex:1">
            <div class="settings-item-title">${esc(rule.rule_name)}</div>
            <div class="settings-item-sub">${esc(rule.prompt)}</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            ${rule.is_active ? '<span class="pill" data-tone="ready">Aktif</span>' : ''}
            <button class="btn btn-sm" title="Edit" aria-label="Edit" data-action="edit-style" data-id="${esc(rule.id)}" data-name="${esc(rule.rule_name)}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
            </button>
            <button class="btn btn-sm" title="Hapus" aria-label="Hapus" data-variant="danger" data-action="delete-style" data-id="${esc(rule.id)}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
            </button>
          </div>
        </div>`,
        )
        .join('') +
      (totalPages > 1
        ? `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:12px">
            <button class="btn btn-sm" type="button" onclick="window.__stylePage(-1)" ${stylePage <= 1 ? 'disabled' : ''}>Prev</button>
            <span>Hal ${stylePage} / ${totalPages}</span>
            <button class="btn btn-sm" type="button" onclick="window.__stylePage(1)" ${stylePage >= totalPages ? 'disabled' : ''}>Next</button>
          </div>`
        : '')
    : '<div class="empty" style="padding:18px 6px;font-size:12px">Belum ada aturan gaya.</div>';
}

(window as unknown as { __stylePage?: (d: number) => void }).__stylePage = (d: number) => {
  stylePage += d;
  renderStyleRules();
};

function renderHealth() {
  $('health-service').textContent = state.health?.service ?? 'tidak terjangkau';
  $('health-workers').textContent = state.health?.workers_enabled ? 'aktif' : 'nonaktif (RabbitMQ mati)';
  $('health-queue-mode').textContent =
    state.health?.queue_mode === 'database'
      ? 'database (fallback lokal)'
      : state.health?.queue_mode === 'rabbitmq'
        ? 'rabbitmq'
        : '–';
  $('health-pending').textContent =
    state.health?.pending_jobs === undefined ? '–' : `${state.health.pending_jobs} job`;
  $('health-cache').textContent = state.health?.cache_enabled ? 'aktif' : 'nonaktif';
  $('health-ffmpeg').textContent =
    state.health?.ffmpeg_available === undefined
      ? '–'
      : state.health.ffmpeg_available
        ? `tersedia (${state.health.ffmpeg_bin ?? 'ffmpeg'})`
        : `tidak ditemukan (${state.health.ffmpeg_bin ?? 'ffmpeg'})`;
  $('health-ytdlp').textContent =
    state.health?.ytdlp_available === undefined
      ? '–'
      : state.health.ytdlp_available
        ? `tersedia (${state.health.ytdlp_bin ?? 'yt-dlp'})`
        : `tidak ditemukan (${state.health.ytdlp_bin ?? 'yt-dlp'})`;
  $('health-storage').textContent = state.health?.storage_root ?? '–';
  $('health-ws').textContent = state.socket?.readyState === WebSocket.OPEN ? 'terhubung' : 'terputus';
  $('side-ws').textContent = `WebSocket: ${state.socket?.readyState === WebSocket.OPEN ? 'terhubung' : 'terputus'}`;
}

function renderSkeleton() {
  $('sources-body').innerHTML = Array.from({ length: 4 })
    .map(() => '<tr class="skeleton-row"><td colspan="7"><div class="skeleton" style="width:100%"></div></td></tr>')
    .join('');
  $('groups-body').innerHTML = Array.from({ length: 3 })
    .map(() => '<tr class="skeleton-row"><td colspan="5"><div class="skeleton" style="width:100%"></div></td></tr>')
    .join('');
}

function renderAll() {
  renderBanner();
  renderStats();
  renderSourcesTable();
  renderGroups();
  if (state.view === 'clips') renderClips();
  if (state.view === 'reviews') renderReviews();
  renderNotifications();
  renderHealth();
}

/* -------------------------------------------------------------------------- */
/* view switching                                                             */
/* -------------------------------------------------------------------------- */

function setView(view: View) {
  state.view = view;
  for (const id of ['dashboard', 'groups', 'clips', 'reviews', 'settings']) {
    $(`view-${id}`).classList.toggle('hidden', id !== view && !(id === 'dashboard' && view === 'videos'));
  }
  $('stats').classList.toggle('hidden', view !== 'dashboard');

  document.querySelectorAll('.nav-item[data-view]').forEach((el) => el.removeAttribute('aria-current'));
  document.querySelector(`.nav-item[data-view="${view}"]`)?.setAttribute('aria-current', 'page');

  $('page-title').textContent = VIEW_META[view].title;
  $('page-sub').textContent = VIEW_META[view].sub;
  $('app').dataset.nav = 'closed';

  if (view === 'clips') renderClips();
  if (view === 'reviews') renderReviews();
  if (view === 'settings') void loadSettingsLists().then(renderProfile);
}

/* -------------------------------------------------------------------------- */
/* drawer / modals                                                            */
/* -------------------------------------------------------------------------- */

function openDrawer() {
  $('drawer').dataset.open = 'true';
  $('drawer').setAttribute('aria-hidden', 'false');
  $('drawer-backdrop').dataset.open = 'true';
}

function closeDrawer() {
  $('drawer').dataset.open = 'false';
  $('drawer').setAttribute('aria-hidden', 'true');
  $('drawer-backdrop').dataset.open = 'false';
  state.selectedSourceId = null;
}

function toggleModal(id: string, open: boolean) {
  $(id).dataset.open = open ? 'true' : 'false';
}

function openAdd() {
  toggleModal('add-modal', true);
  $('ingest-url').focus();
}

function openBatch() {
  toggleModal('batch-modal', true);
  $('batch-name').focus();
}

async function loadDetail(sourceId: string) {
  state.selectedSourceId = sourceId;
  state.tracks = [];
  $('drawer-body').innerHTML = '<div class="skeleton" style="height:140px"></div>';
  openDrawer();
  try {
    // GET /sources/:id keeps the drawer accurate even if the row is stale
    // (e.g. a worker updated the status seconds ago).
    const [fresh, tracks, clips] = await Promise.all([
      api.getSource(sourceId).catch(() => null),
      api.listTracks(sourceId),
      api.listClips(sourceId),
    ]);
    if (state.selectedSourceId !== sourceId) return;

    const current = state.sources.find((item) => item.id === sourceId);
    const source = fresh ?? current;
    if (fresh) {
      state.sources = state.sources.map((item) => (item.id === sourceId ? fresh : item));
    }

    state.tracks = tracks;
    state.clips = [...state.clips.filter((clip) => clip.source_id !== sourceId), ...clips];
    if (source) renderDrawer(source, clips);
    renderStats();
  } catch (error) {
    handleError(error);
  }
}

async function openClipEditor(clipId: string) {
  const clip = state.clips.find((item) => item.id === clipId);
  if (!clip) return;
  state.editingClipId = clipId;
  $('clip-modal').dataset.clipId = clipId;
  $('clip-title').textContent = `Edit klip · ${clip.aspect_ratio || '9:16'}`;
  ($('clip-hook') as HTMLInputElement).value = clip.hook ?? '';
  ($('clip-draft') as HTMLTextAreaElement).value = clip.draft_copy_json || '[]';
  $('clip-reviews').innerHTML = '<div class="skeleton" style="height:26px"></div>';
  toggleModal('clip-modal', true);
  try {
    const reviews = await api.listReviews(clipId);
    renderClipReviews(reviews);
  } catch (error) {
    handleError(error);
  }
}

function renderClipReviews(reviews: ClipReview[]) {
  $('clip-reviews').innerHTML = reviews.length
    ? reviews
        .map(
          (review) => `
        <div class="settings-item">
          <div style="min-width:0;flex:1">
            <div class="settings-item-title">${esc(review.decision)}</div>
            <div class="settings-item-sub">${esc(review.feedback || 'tanpa catatan')} · ${fmtRelative(review.created_at)}</div>
          </div>
        </div>`,
        )
        .join('')
    : '<div class="empty" style="padding:12px 0;font-size:12px">Belum ada review untuk klip ini.</div>';
}

function renderProfile() {
  if (state.user) {
    ($('profile-name') as HTMLInputElement).value = state.user.full_name ?? '';
    ($('profile-email') as HTMLInputElement).value = state.user.email ?? '';
    $('settings-user-id').textContent = state.user.id ?? '–';
    $('settings-role').textContent = state.user.role ?? '–';
    $('settings-created').textContent = fmtDate(state.user.created_at ?? '');
    const initials = (state.user.full_name || state.user.email || 'U')
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
    $('settings-avatar').innerHTML = state.user.avatar_url
      ? `<img src="${API_BASE}${esc(state.user.avatar_url)}" alt="" />`
      : esc(initials || 'U');
  }
  renderHealth();
}

/* -------------------------------------------------------------------------- */
/* actions                                                                    */
/* -------------------------------------------------------------------------- */

async function actionRender(sourceId: string, trackIds: string[]) {
  if (!trackIds.length) {
    toast('Tidak ada kandidat klip untuk dirender.', 'error');
    return;
  }
  const blockers = pipelineBlockers();
  if (blockers.length) {
    toast(`Render diantrekan, tapi belum bisa diproses: ${blockers.join(', ')}.`, 'error');
  }
  try {
    const clips = await api.batchRender({ source_id: sourceId, track_ids: trackIds, aspect_ratio: getActivePreset()?.aspect_ratio || '9:16' });
    toast(`${clips.length} klip masuk antrean render.`, 'success');
    await refresh(true);
    const source = state.sources.find((item) => item.id === sourceId);
    if (source) renderDrawer(source, state.clips.filter((clip) => clip.source_id === sourceId));
  } catch (error) {
    handleError(error);
  }
}

async function actionPlay(clipId: string) {
  try {
    const url = await api.fetchBlobUrl(`/api/v1/clips/${clipId}/video`);
    const win = window.open('', '_blank');
    if (win) {
      win.document.title = 'Klip';
      win.document.body.style.cssText =
        'margin:0;background:#0b1220;display:grid;place-items:center;min-height:100vh';
      const video = win.document.createElement('video');
      video.src = url;
      video.controls = true;
      video.autoplay = true;
      video.style.cssText = 'max-width:min(480px,100vw);max-height:100vh';
      win.document.body.appendChild(video);
    } else {
      toast('Popup diblokir browser — izinkan popup untuk memutar klip.', 'error');
    }
  } catch (error) {
    handleError(error);
  }
}

async function downloadClip(clipId: string, kind: 'video' | 'srt') {
  try {
    const url = await api.fetchBlobUrl(`/api/v1/clips/${clipId}/${kind}`);
    const link = document.createElement('a');
    link.href = url;
    link.download = kind === 'video' ? `clip-${clipId}.mp4` : `clip-${clipId}.srt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Unduhan dimulai.', 'success');
  } catch (error) {
    handleError(error);
  }
}

async function actionDelete(sourceId: string) {
  const source = state.sources.find((item) => item.id === sourceId);
  const swal = (window as unknown as { Swal?: { fire: (o: Record<string, unknown>) => Promise<{ isConfirmed: boolean }> } }).Swal;
  if (swal) {
    const res = await swal.fire({
      title: `Hapus "${source ? displayTitle(source) : 'video ini'}"?`,
      text: 'Tindakan ini tidak bisa dibatalkan.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#c2410c',
      confirmButtonText: 'Ya, hapus',
      cancelButtonText: 'Batal',
    });
    if (!res.isConfirmed) return;
  } else if (!confirm(`Hapus "${source ? displayTitle(source) : 'video ini'}"? Tindakan ini tidak bisa dibatalkan.`)) {
    return;
  }
  try {
    await api.deleteSource(sourceId);
    toast('Video dihapus.', 'success');
    if (state.selectedSourceId === sourceId) closeDrawer();
    await refresh(true);
  } catch (error) {
    handleError(error);
  }
}

async function actionRetry(sourceId: string) {
  try {
    await api.retrySource(sourceId);
    toast('Video dikirim ulang ke antrean.', 'success');
    await refresh(true);
  } catch (error) {
    handleError(error);
  }
}

async function actionRename(sourceId: string) {
  const source = state.sources.find((item) => item.id === sourceId);
  const next = await swalPrompt('Judul baru untuk video ini:', source?.title ?? '');
  if (next === null) return;
  try {
    await api.updateSource(sourceId, { title: next.trim() });
    toast('Judul diperbarui.', 'success');
    await refresh(true);
  } catch (error) {
    handleError(error);
  }
}

async function actionReview(clipId: string, decision: 'approve' | 'edit' | 'reject', feedback = '') {
  try {
    await api.submitReview(clipId, decision, feedback);
    localStorage.setItem('clip_review_' + clipId, decision);
    toast(
      decision === 'approve' ? 'Klip disetujui.' : decision === 'reject' ? 'Klip ditolak.' : 'Revisi diminta.',
      'success',
    );
    await refresh(true);
    const editing = state.editingClipId;
    if (editing) {
      const reviews = await api.listReviews(editing);
      renderClipReviews(reviews);
    }
  } catch (error) {
    handleError(error);
  }
}

async function actionGroupOpen(groupId: string) {
  try {
    const items = await api.listGroupSources(groupId);
    state.sources = [...state.sources.filter((source) => source.group_id !== groupId), ...items];
    state.filters = { ...state.filters, group: '' };
    const group = state.groups.find((item) => item.id === groupId);
    state.filters.q = group?.name ?? '';
    ($('filter-q') as HTMLInputElement).value = state.filters.q;
    setView('videos');
    renderSourcesTable();
  } catch (error) {
    handleError(error);
  }
}

async function actionGroupRename(groupId: string) {
  const group = state.groups.find((item) => item.id === groupId);
  const next = await swalPrompt('Nama grup baru:', group?.name ?? '');
  if (next === null) return;
  try {
    await api.updateGroup(groupId, { name: next.trim() });
    toast('Grup diperbarui.', 'success');
    await refresh(true);
  } catch (error) {
    handleError(error);
  }
}

async function actionGroupDelete(groupId: string) {
  if (!(await swalConfirm('Hapus grup ini beserta daftar videonya dari dasbor?'))) return;
  try {
    await api.deleteGroup(groupId);
    toast('Grup dihapus.', 'success');
    await refresh(true);
  } catch (error) {
    handleError(error);
  }
}

async function actionSaveClip() {
  const clipId = state.editingClipId;
  if (!clipId) return;
  const hook = ($('clip-hook') as HTMLInputElement).value.trim();
  const draft = ($('clip-draft') as HTMLTextAreaElement).value.trim();
  if (draft) {
    try {
      JSON.parse(draft);
    } catch {
      toast('Draft copy harus berupa JSON yang valid.', 'error');
      return;
    }
  }
  try {
    await api.updateClip(clipId, { hook, draft_copy_json: draft || '[]' });
    toast('Klip diperbarui.', 'success');
    toggleModal('clip-modal', false);
    state.editingClipId = null;
    await refresh(true);
  } catch (error) {
    handleError(error);
  }
}

async function actionSwitchWorkspace(workspaceId: string) {
  const session = getSession();
  if (!session) return;
  setSession({ ...session, workspaceId });
  toast('Workspace aktif diganti.', 'success');
  state.selectedSourceId = null;
  closeDrawer();
  await loadSettingsLists();
  await refresh();
}

/* -------------------------------------------------------------------------- */
/* websocket                                                                  */
/* -------------------------------------------------------------------------- */

let lastEventKey = '';
let lastEventAt = 0;
let refreshTimer: number | null = null;

function connectSocket() {
  const workspaceId = getSession()?.workspaceId;
  if (!workspaceId) return;

  try {
    const socket = new WebSocket(websocketUrl(workspaceId));
    state.socket = socket;

    socket.addEventListener('open', () => {
      renderHealth();
    });

    socket.addEventListener('message', (event) => {
      let payload: { type?: string; message?: string; progress?: number; resource_id?: string } = {};
      try {
        payload = JSON.parse(String(event.data));
      } catch {
        return;
      }
      const key = `${payload.type ?? ''}:${payload.resource_id ?? ''}`;
      const now = Date.now();
      if (key !== lastEventKey || now - lastEventAt > 3000) {
        lastEventKey = key;
        lastEventAt = now;
        const label = payload.message || payload.type || 'Pembaruan pipeline';
        toast(payload.progress ? `${label} (${payload.progress}%)` : label, payload.type === 'failed' ? 'error' : 'info');
      }
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => void refresh(true), 900);
    });

    socket.addEventListener('close', () => {
      state.socket = null;
      renderHealth();
      // Worker/proxy restarts are common in development; retry once per minute.
      window.setTimeout(connectSocket, 60000);
    });

    socket.addEventListener('error', () => {
      socket.close();
    });
  } catch {
    state.socket = null;
  }
}

/* -------------------------------------------------------------------------- */
/* bootstrap + wiring                                                         */
/* -------------------------------------------------------------------------- */

function renderUserChip() {
  if (!state.user) return;
  $('user-name').textContent = state.user.full_name || state.user.email;
  const initials = (state.user.full_name || state.user.email)
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  $('user-avatar').innerHTML = state.user.avatar_url
    ? `<img src="${API_BASE}${esc(state.user.avatar_url)}" alt="" />`
    : esc(initials || 'U');
}

async function bootstrap() {
  const session = getSession();
  if (!session?.token || !session.workspaceId) {
    location.replace('/login');
    return;
  }

  $('side-api').textContent = API_BASE;
  $('today-label').textContent = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  try {
    state.user = await api.me();
    const current = getSession();
    if (current) setSession({ ...current, user: state.user });
    renderUserChip();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      clearSession();
      location.replace('/login');
      return;
    }
  }

  try {
    state.health = await api.health();
  } catch {
    state.health = null;
  }
  renderBanner();

  await refresh();
  await loadSettingsLists();
  renderProfile();
  connectSocket();
}

export function mountDashboard() {
  const session = getSession();
  if (!session?.token || !session.workspaceId) {
    location.replace('/login');
    return;
  }

  document.addEventListener('click', (event) => {
    const clicked = event.target as HTMLElement;
    const target = clicked.closest<HTMLElement>('[data-action], [data-view], [data-tab], [data-settings-tab]');
    if (!target) {
      // Close the notification popover on outside clicks.
      if (!clicked.closest('.notif-pop') && !clicked.closest('[data-action="toggle-notif"]')) {
        $('notif-pop').dataset.open = 'false';
      }
      const row = clicked.closest<HTMLElement>('tr[data-source-id]');
      if (row?.dataset.sourceId) void loadDetail(row.dataset.sourceId);
      return;
    }

    if (target.dataset.view) {
      setView(target.dataset.view as View);
      return;
    }

    if (target.dataset.settingsTab) {
      state.settingsTab = target.dataset.settingsTab as SettingsTab;
      document
        .querySelectorAll<HTMLElement>('[data-settings-tab]')
        .forEach((el) => el.setAttribute('aria-selected', String(el.dataset.settingsTab === state.settingsTab)));
      for (const id of ['profile', 'workspace', 'preset', 'style']) {
        $(`settings-${id}`).classList.toggle('hidden', id !== state.settingsTab);
      }
      return;
    }

    if (target.dataset.tab) {
      state.addMode = target.dataset.tab === 'file' ? 'file' : 'url';
      document
        .querySelectorAll<HTMLElement>('[data-tab]')
        .forEach((el) => el.setAttribute('aria-selected', String(el.dataset.tab === state.addMode)));
      $('tab-url').classList.toggle('hidden', state.addMode !== 'url');
      $('tab-file').classList.toggle('hidden', state.addMode !== 'file');
      $('add-submit').textContent = state.addMode === 'file' ? 'Unggah & antrekan' : 'Tambah ke antrean';
      return;
    }

    void handleAction(target);
  });

  $('drawer-backdrop').addEventListener('click', closeDrawer);
  for (const id of ['add-modal', 'batch-modal', 'clip-modal']) {
    $(id).addEventListener('click', (event) => {
      if (event.target === $(id)) toggleModal(id, false);
    });
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeDrawer();
      toggleModal('add-modal', false);
      toggleModal('batch-modal', false);
      toggleModal('clip-modal', false);
      $('notif-pop').dataset.open = 'false';
    }
  });

  $('filter-q').addEventListener('input', (event) => {
    state.filters.q = (event.target as HTMLInputElement).value;
    renderSourcesTable();
  });
  $('filter-group').addEventListener('input', (event) => {
    state.filters.group = (event.target as HTMLInputElement).value;
    renderSourcesTable();
  });
  $('filter-lang').addEventListener('change', (event) => {
    state.filters.lang = (event.target as HTMLSelectElement).value;
    renderSourcesTable();
  });
  $('filter-status').addEventListener('change', (event) => {
    state.filters.status = (event.target as HTMLSelectElement).value;
    renderSourcesTable();
  });
  $('filter-clip-status').addEventListener('change', (event) => {
    state.clipFilter = (event.target as HTMLSelectElement).value;
    renderClips();
  });

  $('add-submit').addEventListener('click', () => void submitAdd());
  $('batch-submit').addEventListener('click', () => void submitBatch());
  $('clip-save').addEventListener('click', () => void actionSaveClip());
  $('profile-form').addEventListener('submit', (event) => {
    event.preventDefault();
    void submitProfile();
  });
  $('workspace-form').addEventListener('submit', (event) => {
    event.preventDefault();
    void submitWorkspace();
  });
  $('preset-form').addEventListener('submit', (event) => {
    event.preventDefault();
    void submitPreset();
  });
  $('style-form').addEventListener('submit', (event) => {
    event.preventDefault();
    void submitStyleRule();
  });

  // Polling keeps cards fresh even when the worker pipeline is offline.
  window.setInterval(() => {
    if (document.visibilityState === 'visible' && !state.loading) void refresh(true);
  }, 20000);

  void bootstrap();
}

/* -------------------------------------------------------------------------- */
/* action router                                                              */
/* -------------------------------------------------------------------------- */

async function handleAction(target: HTMLElement) {
  const action = target.dataset.action;
  switch (action) {
    case 'toggle-nav':
      $('app').dataset.nav = $('app').dataset.nav === 'open' ? 'closed' : 'open';
      return;
    case 'toggle-theme': {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem('despega-theme', next);
      return;
    }
    case 'toggle-notif':
      $('notif-pop').dataset.open = $('notif-pop').dataset.open === 'true' ? 'false' : 'true';
      return;
    case 'read-notif':
      if (target.dataset.id) {
        try {
          await api.markNotificationRead(target.dataset.id);
          await loadNotifications();
        } catch (error) {
          handleError(error);
        }
      }
      return;
    case 'mark-all-read': {
      const unread = state.notifications.filter((item) => !item.is_read);
      try {
        await Promise.all(unread.map((item) => api.markNotificationRead(item.id)));
        await loadNotifications();
        toast('Semua notifikasi ditandai dibaca.', 'success');
      } catch (error) {
        handleError(error);
      }
      return;
    }
    case 'stat': {
      const key = target.dataset.key ?? '';
      if (!target.dataset.filter) {
        setView(key === 'clips' ? 'clips' : 'videos');
        return;
      }
      state.filters.status = key;
      ($('filter-status') as HTMLSelectElement).value = key;
      setView('dashboard');
      renderSourcesTable();
      return;
    }
    case 'open-add':
      openAdd();
      return;
    case 'close-add':
      toggleModal('add-modal', false);
      return;
    case 'open-batch':
      openBatch();
      return;
    case 'close-batch':
      toggleModal('batch-modal', false);
      return;
    case 'close-clip':
      toggleModal('clip-modal', false);
      state.editingClipId = null;
      return;
    case 'refresh':
      await refresh();
      toast('Data diperbarui.', 'success');
      return;
    case 'clear-filters':
      state.filters = { q: '', group: '', lang: '', status: '' };
      ($('filter-q') as HTMLInputElement).value = '';
      ($('filter-group') as HTMLInputElement).value = '';
      ($('filter-lang') as HTMLSelectElement).value = '';
      ($('filter-status') as HTMLSelectElement).value = '';
      renderSourcesTable();
      return;
    case 'detail':
      if (target.dataset.id) await loadDetail(target.dataset.id);
      return;
    case 'close-drawer':
      closeDrawer();
      return;
    case 'retry':
      if (target.dataset.id) await actionRetry(target.dataset.id);
      return;
    case 'delete':
      if (target.dataset.id) await actionDelete(target.dataset.id);
      return;
    case 'rename':
      if (target.dataset.id) await actionRename(target.dataset.id);
      return;
    case 'render':
      if (target.dataset.track && target.dataset.source) {
        await actionRender(target.dataset.source, [target.dataset.track]);
      }
      return;
    case 'render-all':
      if (target.dataset.source) {
        await actionRender(
          target.dataset.source,
          state.tracks.map((track) => track.id),
        );
      }
      return;
    case 'play':
      if (target.dataset.clip) await actionPlay(target.dataset.clip);
      return;
    case 'download':
      if (target.dataset.clip) await downloadClip(target.dataset.clip, 'video');
      return;
    case 'srt':
      if (target.dataset.clip) await downloadClip(target.dataset.clip, 'srt');
      return;
    case 'edit-clip':
      if (target.dataset.clip) await openClipEditor(target.dataset.clip);
      return;
    case 'approve':
      if (target.dataset.clip) await actionReview(target.dataset.clip, 'approve');
      return;
    case 'reject':
      if (target.dataset.clip) await actionReview(target.dataset.clip, 'reject');
      return;
    case 'clip-approve':
      if (state.editingClipId) await actionReview(state.editingClipId, 'approve');
      return;
    case 'clip-reject':
      if (state.editingClipId) await actionReview(state.editingClipId, 'reject');
      return;
    case 'clip-request-edit':
      if (state.editingClipId) {
        const feedback = await swalPrompt('Catatan revisi untuk klip ini:', '');
        if (feedback === null) return;
        await actionReview(state.editingClipId, 'edit', feedback);
      }
      return;
    case 'group-open':
      if (target.dataset.id) await actionGroupOpen(target.dataset.id);
      return;
    case 'group-rename':
      if (target.dataset.id) await actionGroupRename(target.dataset.id);
      return;
    case 'group-delete':
      if (target.dataset.id) await actionGroupDelete(target.dataset.id);
      return;
    case 'switch-workspace':
      if (target.dataset.id) await actionSwitchWorkspace(target.dataset.id);
      return;
    case 'activate-preset':
      if (target.dataset.id) {
        const presetId = target.dataset.id;
        try {
          const res = await fetch(`${API_BASE}/api/v1/presets/${presetId}/activate`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${getSession()?.token}` },
          });
          if (!res.ok) throw new Error('Gagal mengaktifkan preset');
          state.presets = state.presets.map((p: any) => ({ ...p, is_active: p.id === presetId }));
          localStorage.setItem('clipper_active_preset_id', presetId);
          renderPresets();
          toast('Preset render aktif disimpan ke database.', 'success');
        } catch (err: any) {
          toast(err?.message || 'Gagal mengaktifkan preset', 'error');
        }
      }
      return;
    case 'edit-workspace':
      if (target.dataset.id) {
        const nextName = await swalPrompt('Nama workspace baru:', target.dataset.name || '');
        if (nextName && nextName.trim()) {
          try {
            const res = await fetch(`${API_BASE}/api/v1/workspaces/${target.dataset.id}`, {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${getSession()?.token || ''}`,
              },
              body: JSON.stringify({ name: nextName.trim() }),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            toast('Workspace diperbarui', 'success');
            await loadSettingsLists();
            await refresh();
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Gagal mengubah workspace', 'error');
          }
        }
      }
      return;
    case 'delete-workspace':
      if (target.dataset.id) {
        try {
          const res = await fetch(`${API_BASE}/api/v1/workspaces/${target.dataset.id}`, {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${getSession()?.token || ''}`,
            },
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          toast('Workspace dihapus', 'success');
          await loadSettingsLists();
          await refresh();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Gagal menghapus workspace', 'error');
        }
      }
      return;
    case 'edit-preset':
      if (target.dataset.id) {
        const p = state.presets.find((x) => x.id === target.dataset.id);
        const res = await Swal.fire({
          title: 'Edit Preset Render',
          html: `
            <div style="display:grid;gap:10px;text-align:left;font-size:13px">
              <label>Nama preset<input id="sw-p-name" class="swal2-input" style="margin:4px 0 0;width:100%" value="${esc(p?.name || '')}"></label>
              <label>Rasio aspek<select id="sw-p-ratio" class="swal2-input" style="margin:4px 0 0;width:100%">
                ${['9:16', '16:9', '1:1', '4:5', '3:4', '4:3', '21:9']
                  .map((r) => `<option value="${r}" ${p?.aspect_ratio === r ? 'selected' : ''}>${r}</option>`)
                  .join('')}
              </select></label>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <label>Min (detik)<input id="sw-p-min" type="number" class="swal2-input" style="margin:4px 0 0;width:100%" value="${p?.min_sec ?? 15}"></label>
                <label>Maks (detik)<input id="sw-p-max" type="number" class="swal2-input" style="margin:4px 0 0;width:100%" value="${p?.max_sec ?? 60}"></label>
              </div>
              <label style="display:flex;align-items:center;gap:8px;margin-top:4px"><input id="sw-p-burn" type="checkbox" ${p?.burn_sub ? 'checked' : ''}> Bakar subtitle ke video</label>
            </div>`,
          showCancelButton: true,
          confirmButtonColor: '#c2410c',
          confirmButtonText: 'Simpan',
          cancelButtonText: 'Batal',
          preConfirm: () => ({
            name: (document.getElementById('sw-p-name') as HTMLInputElement).value.trim(),
            aspect_ratio: (document.getElementById('sw-p-ratio') as HTMLSelectElement).value,
            min_sec: Number((document.getElementById('sw-p-min') as HTMLInputElement).value),
            max_sec: Number((document.getElementById('sw-p-max') as HTMLInputElement).value),
            burn_sub: (document.getElementById('sw-p-burn') as HTMLInputElement).checked,
          }),
        });
        if (res.isConfirmed && res.value?.name) {
          try {
            const resp = await fetch(`${API_BASE}/api/v1/presets/${target.dataset.id}`, {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${getSession()?.token || ''}`,
              },
              body: JSON.stringify(res.value),
            });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            toast('Preset diperbarui', 'success');
            await loadSettingsLists();
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Gagal mengubah preset', 'error');
          }
        }
      }
      return;
    case 'delete-preset':
      if (target.dataset.id) {
        try {
          const res = await fetch(`${API_BASE}/api/v1/presets/${target.dataset.id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${getSession()?.token || ''}` },
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          toast('Preset dihapus', 'success');
          await loadSettingsLists();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Gagal menghapus preset', 'error');
        }
      }
      return;
    case 'edit-style':
      if (target.dataset.id) {
        const r = state.styleRules.find((x) => x.id === target.dataset.id);
        const res = await Swal.fire({
          title: 'Edit Aturan Gaya',
          html: `
            <div style="display:grid;gap:10px;text-align:left;font-size:13px">
              <label>Nama aturan<input id="sw-s-name" class="swal2-input" style="margin:4px 0 0;width:100%" value="${esc(r?.rule_name || '')}"></label>
              <label>Prompt<textarea id="sw-s-prompt" class="swal2-textarea" style="margin:4px 0 0;width:100%;height:110px">${esc(r?.prompt || '')}</textarea></label>
            </div>`,
          showCancelButton: true,
          confirmButtonColor: '#c2410c',
          confirmButtonText: 'Simpan',
          cancelButtonText: 'Batal',
          preConfirm: () => ({
            rule_name: (document.getElementById('sw-s-name') as HTMLInputElement).value.trim(),
            prompt: (document.getElementById('sw-s-prompt') as HTMLTextAreaElement).value.trim(),
          }),
        });
        if (res.isConfirmed && res.value?.rule_name) {
          try {
            const resp = await fetch(`${API_BASE}/api/v1/style-rules/${target.dataset.id}`, {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${getSession()?.token || ''}`,
              },
              body: JSON.stringify(res.value),
            });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            toast('Aturan gaya diperbarui', 'success');
            await loadSettingsLists();
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Gagal mengubah aturan gaya', 'error');
          }
        }
      }
      return;
    case 'delete-style':
      if (target.dataset.id) {
        try {
          const res = await fetch(`${API_BASE}/api/v1/style-rules/${target.dataset.id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${getSession()?.token || ''}` },
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          toast('Aturan gaya dihapus', 'success');
          await loadSettingsLists();
        } catch (err) {
          toast(err instanceof Error ? err.message : 'Gagal menghapus aturan gaya', 'error');
        }
      }
      return;
    case 'upload-avatar':
      await submitAvatar();
      return;
    case 'logout':
      if (await swalConfirm('Keluar dari dasbor?', 'Sesi Anda akan diakhiri.')) {
        clearSession();
        location.replace('/login');
      }
      return;
    default:
      return;
  }
}

/* -------------------------------------------------------------------------- */
/* form submit handlers                                                       */
/* -------------------------------------------------------------------------- */

async function submitAdd() {
  const button = $('add-submit') as HTMLButtonElement;
  button.disabled = true;
  const label = button.textContent ?? '';
  button.textContent = 'Mengirim…';
  try {
    if (state.addMode === 'file') {
      const input = $('upload-file') as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) {
        toast('Pilih berkas video terlebih dahulu.', 'error');
        return;
      }
      const source = await api.uploadSource(file);
      toast(`"${displayTitle(source)}" diunggah dan masuk antrean.`, 'success');
      input.value = '';
    } else {
      const url = ($('ingest-url') as HTMLInputElement).value.trim();
      const lang = ($('ingest-lang') as HTMLSelectElement).value;
      if (!url) {
        toast('URL video wajib diisi.', 'error');
        return;
      }
      const clipCount = Number((document.getElementById('ingest-clip-count') as HTMLInputElement)?.value || 3);
      const res = await fetch(`${API_BASE}/api/v1/sources/ingest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getSession()?.token || ''}`,
          'X-Workspace-ID': getSession()?.workspaceId || '',
        },
        body: JSON.stringify({ url, sub_lang: lang, clip_count: clipCount }),
      });
      const json = await res.json();
      const source = json.data;
      toast(`Video dimasukkan ke antrean: ${hostOf(source.source_url)}`, 'success');
      ($('ingest-url') as HTMLInputElement).value = '';
    }
    toggleModal('add-modal', false);
    await refresh(true);
  } catch (error) {
    handleError(error);
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

async function submitBatch() {
  const button = $('batch-submit') as HTMLButtonElement;
  const name = ($('batch-name') as HTMLInputElement).value.trim();
  const urls = ($('batch-urls') as HTMLTextAreaElement)
    .value.split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!name) {
    toast('Nama grup wajib diisi.', 'error');
    return;
  }
  if (!urls.length) {
    toast('Isi minimal satu URL video.', 'error');
    return;
  }

  button.disabled = true;
  const label = button.textContent ?? '';
  button.textContent = 'Mengirim…';
  try {
    const result = await api.batchIngest(name, urls);
    toast(`Grup "${result.group_name}" dibuat dengan ${result.sources.length} video.`, 'success');
    ($('batch-name') as HTMLInputElement).value = '';
    ($('batch-urls') as HTMLTextAreaElement).value = '';
    toggleModal('batch-modal', false);
    await refresh(true);
  } catch (error) {
    handleError(error);
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

async function submitProfile() {
  const fullName = ($('profile-name') as HTMLInputElement).value.trim();
  const password = ($('profile-password') as HTMLInputElement).value;
  try {
    const user = await api.updateProfile(fullName, password || undefined);
    state.user = user;
    const current = getSession();
    if (current) setSession({ ...current, user });
    renderUserChip();
    renderProfile();
    ($('profile-password') as HTMLInputElement).value = '';
    toast('Profil disimpan.', 'success');
  } catch (error) {
    handleError(error);
  }
}

async function submitAvatar() {
  const input = $('avatar-file') as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) {
    toast('Pilih gambar terlebih dahulu.', 'error');
    return;
  }
  try {
    const user = await api.uploadAvatar(file);
    state.user = user;
    const current = getSession();
    if (current) setSession({ ...current, user });
    renderUserChip();
    renderProfile();
    input.value = '';
    toast('Foto profil diperbarui.', 'success');
  } catch (error) {
    handleError(error);
  }
}

async function submitWorkspace() {
  const name = ($('workspace-name') as HTMLInputElement).value.trim();
  if (!name) {
    toast('Nama workspace wajib diisi.', 'error');
    return;
  }
  try {
    const workspace = await api.createWorkspace(name);
    const session = getSession();
    if (session) setSession({ ...session, workspaceId: workspace.id });
    ($('workspace-name') as HTMLInputElement).value = '';
    toast(`Workspace "${workspace.name}" dibuat dan diaktifkan.`, 'success');
    await loadSettingsLists();
    await refresh();
  } catch (error) {
    handleError(error);
  }
}

async function submitPreset() {
  const workspaceId = getSession()?.workspaceId;
  if (!workspaceId) return;
  const name = ($('preset-name') as HTMLInputElement).value.trim();
  if (!name) {
    toast('Nama preset wajib diisi.', 'error');
    return;
  }
  try {
    await api.createPreset({
      workspace_id: workspaceId,
      name,
      aspect_ratio: ($('preset-aspect') as HTMLSelectElement).value,
      burn_sub: ($('preset-burn') as HTMLInputElement).checked,
      min_sec: Number(($('preset-min') as HTMLInputElement).value || 15),
      max_sec: Number(($('preset-max') as HTMLInputElement).value || 60),
    });
    ($('preset-name') as HTMLInputElement).value = '';
    toast('Preset disimpan.', 'success');
    await loadSettingsLists();
  } catch (error) {
    handleError(error);
  }
}

async function submitStyleRule() {
  const workspaceId = getSession()?.workspaceId;
  if (!workspaceId) return;
  const ruleName = ($('style-name') as HTMLInputElement).value.trim();
  const prompt = ($('style-prompt') as HTMLTextAreaElement).value.trim();
  if (!ruleName || !prompt) {
    toast('Nama aturan dan prompt wajib diisi.', 'error');
    return;
  }
  try {
    await api.createStyleRule({ workspace_id: workspaceId, rule_name: ruleName, prompt });
    ($('style-name') as HTMLInputElement).value = '';
    ($('style-prompt') as HTMLTextAreaElement).value = '';
    toast('Aturan gaya ditambahkan.', 'success');
    await loadSettingsLists();
  } catch (error) {
    handleError(error);
  }
}