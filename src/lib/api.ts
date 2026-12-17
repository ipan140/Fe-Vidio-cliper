/**
 * Typed client for the clipper-backend REST API.
 *
 * The dashboard is a static Astro page, so every call happens in the browser at
 * runtime. The base URL is read from PUBLIC_API_BASE_URL at build time and
 * defaults to the local backend, which keeps `npm run dev` working with no
 * extra configuration.
 */

export const API_BASE = (
  (import.meta.env.PUBLIC_API_BASE_URL as string | undefined) ?? 'http://127.0.0.1:8080'
).replace(/\/+$/, '');

export interface User {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  role: string;
  created_at?: string;
}

export interface Workspace {
  id: string;
  owner_id: string;
  name: string;
  created_at?: string;
}

export interface VideoSource {
  id: string;
  workspace_id: string;
  group_id?: string | null;
  group_name?: string;
  source_url: string;
  title: string;
  sub_lang: string;
  duration_sec: number;
  raw_file_path: string;
  status: 'queued' | 'downloading' | 'transcribed' | 'failed' | string;
  created_at: string;
  updated_at: string;
}

export interface ClipTrack {
  id: string;
  workspace_id: string;
  source_id: string;
  start_sec: number;
  end_sec: number;
  score: number;
  reason: string;
  method: string;
  status: string;
  created_at: string;
}

export interface RenderedClip {
  id: string;
  workspace_id: string;
  source_id: string;
  track_id: string;
  aspect_ratio: string;
  video_path: string;
  srt_path: string;
  hook: string;
  draft_copy_json: string;
  status: 'queued' | 'rendering' | 'ready' | 'failed' | string;
  created_at: string;
  updated_at: string;
}

export interface ClipReview {
  id: string;
  workspace_id: string;
  clip_id: string;
  reviewer_id: string;
  decision: string;
  feedback: string;
  created_at: string;
}

export interface DashboardSummary {
  total_sources: number;
  total_clips: number;
  approved_reviews: number;
  rejected_reviews: number;
}

export interface VideoGroup {
  id: string;
  workspace_id: string;
  name: string;
  total_videos: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Preset {
  id: string;
  workspace_id: string;
  name: string;
  aspect_ratio: string;
  burn_sub: boolean;
  min_sec: number;
  max_sec: number;
  created_at: string;
}

export interface StyleRule {
  id: string;
  workspace_id: string;
  rule_name: string;
  prompt: string;
  is_active: boolean;
  created_at: string;
}

export interface Notification {
  id: string;
  workspace_id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface BatchIngestResult {
  group_id: string;
  group_name: string;
  sources: VideoSource[];
}

export interface Health {
  status: string;
  service: string;
  workers_enabled: boolean;
  cache_enabled: boolean;
  storage_root?: string;
  /** "rabbitmq" when the broker is reachable, "database" for the local fallback queue. */
  queue_mode?: string;
  pending_jobs?: number;
  ffmpeg_available?: boolean;
  ytdlp_available?: boolean;
  ffmpeg_bin?: string;
  ytdlp_bin?: string;
}

export interface Session {
  token: string;
  user: User | null;
  workspaceId: string | null;
}

const SESSION_KEY = 'clipper-session-v1';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Session;
    return parsed && typeof parsed.token === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export function setSession(session: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  form?: FormData;
  auth?: boolean;
  workspace?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const session = getSession();

  if (options.auth !== false && session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }
  if (options.workspace && session?.workspaceId) {
    headers['X-Workspace-ID'] = session.workspaceId;
  }

  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
    });
  } catch (error) {
    throw new ApiError(0, `Tidak bisa menghubungi backend di ${API_BASE}. Pastikan server Go berjalan.`);
  }

  if (response.status === 204) return undefined as T;

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    const message = payload?.error || payload?.message || `Permintaan gagal (HTTP ${response.status}).`;
    throw new ApiError(response.status, message);
  }

  return payload.data as T;
}

/** WebSocket endpoint used for live pipeline progress (/ws?workspace_id=…). */
export function websocketUrl(workspaceId: string): string {
  const wsBase = API_BASE.replace(/^http/, 'ws');
  return `${wsBase}/ws?workspace_id=${encodeURIComponent(workspaceId)}`;
}

export const api = {
  health(): Promise<Health> {
    return request<Health>('/health', { auth: false });
  },

  register(email: string, password: string, fullName: string): Promise<User> {
    return request<User>('/api/v1/auth/register', {
      method: 'POST',
      auth: false,
      body: { email, password, full_name: fullName },
    });
  },

  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    return request<{ token: string; user: User }>('/api/v1/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
    });
  },

  me(): Promise<User> {
    return request<User>('/api/v1/auth/me');
  },

  updateProfile(fullName: string, newPassword?: string): Promise<User> {
    return request<User>('/api/v1/auth/me', {
      method: 'PATCH',
      body: { full_name: fullName, new_password: newPassword ?? '' },
    });
  },

  uploadAvatar(file: File): Promise<User> {
    const form = new FormData();
    form.append('file', file);
    return request<User>('/api/v1/auth/me/avatar', { method: 'POST', form });
  },

  listWorkspaces(): Promise<Workspace[]> {
    return request<Workspace[]>('/api/v1/workspaces');
  },

  createWorkspace(name: string): Promise<Workspace> {
    return request<Workspace>('/api/v1/workspaces', { method: 'POST', body: { name } });
  },

  dashboardSummary(workspaceId: string): Promise<DashboardSummary> {
    return request<DashboardSummary>(`/api/v1/dashboard/summary/${workspaceId}`);
  },

  listSources(): Promise<VideoSource[]> {
    return request<VideoSource[]>('/api/v1/sources', { workspace: true });
  },

  listGroups(): Promise<VideoGroup[]> {
    return request<VideoGroup[]>('/api/v1/sources/groups', { workspace: true });
  },

  listGroupSources(groupId: string): Promise<VideoSource[]> {
    return request<VideoSource[]>(`/api/v1/sources/group/${groupId}`, { workspace: true });
  },

  updateGroup(groupId: string, patch: { name?: string; status?: string }): Promise<VideoGroup> {
    return request<VideoGroup>(`/api/v1/sources/group/${groupId}`, {
      method: 'PATCH',
      workspace: true,
      body: patch,
    });
  },

  deleteGroup(groupId: string): Promise<void> {
    return request<void>(`/api/v1/sources/group/${groupId}`, { method: 'DELETE', workspace: true });
  },

  batchIngest(groupName: string, urls: string[]): Promise<BatchIngestResult> {
    return request<BatchIngestResult>('/api/v1/sources/batch-ingest', {
      method: 'POST',
      workspace: true,
      body: { group_name: groupName, urls },
    });
  },

  getSource(id: string): Promise<VideoSource> {
    return request<VideoSource>(`/api/v1/sources/${id}`, { workspace: true });
  },

  ingest(url: string, subLang: string): Promise<VideoSource> {
    return request<VideoSource>('/api/v1/sources/ingest', {
      method: 'POST',
      workspace: true,
      body: { url, sub_lang: subLang },
    });
  },

  uploadSource(file: File): Promise<VideoSource> {
    const form = new FormData();
    form.append('file', file);
    return request<VideoSource>('/api/v1/sources/upload', {
      method: 'POST',
      workspace: true,
      form,
    });
  },

  retrySource(id: string): Promise<VideoSource> {
    return request<VideoSource>(`/api/v1/sources/${id}/retry`, { method: 'POST', workspace: true });
  },

  updateSource(id: string, patch: { title?: string; sub_lang?: string }): Promise<VideoSource> {
    return request<VideoSource>(`/api/v1/sources/${id}`, {
      method: 'PATCH',
      workspace: true,
      body: patch,
    });
  },

  deleteSource(id: string): Promise<void> {
    return request<void>(`/api/v1/sources/${id}`, { method: 'DELETE', workspace: true });
  },

  listTracks(sourceId: string): Promise<ClipTrack[]> {
    return request<ClipTrack[]>(`/api/v1/tracks/source/${sourceId}`, { workspace: true });
  },

  listClips(sourceId: string): Promise<RenderedClip[]> {
    return request<RenderedClip[]>(`/api/v1/clips/source/${sourceId}`, { workspace: true });
  },

  renderClip(payload: {
    source_id: string;
    track_id: string;
    hook?: string;
    aspect_ratio?: string;
  }): Promise<RenderedClip> {
    return request<RenderedClip>('/api/v1/clips/render', {
      method: 'POST',
      workspace: true,
      body: payload,
    });
  },

  batchRender(payload: {
    source_id: string;
    track_ids: string[];
    hook?: string;
    aspect_ratio?: string;
  }): Promise<RenderedClip[]> {
    return request<RenderedClip[]>('/api/v1/clips/batch-render', {
      method: 'POST',
      workspace: true,
      body: payload,
    });
  },

  updateClip(id: string, patch: { hook?: string; draft_copy_json?: string }): Promise<RenderedClip> {
    return request<RenderedClip>(`/api/v1/clips/${id}`, {
      method: 'PATCH',
      workspace: true,
      body: patch,
    });
  },

  listReviews(clipId: string): Promise<ClipReview[]> {
    return request<ClipReview[]>(`/api/v1/reviews/clip/${clipId}`, { workspace: true });
  },

  submitReview(clipId: string, decision: string, feedback: string): Promise<ClipReview> {
    return request<ClipReview>('/api/v1/reviews', {
      method: 'POST',
      workspace: true,
      body: { clip_id: clipId, decision, feedback },
    });
  },

  listStyleRules(workspaceId: string): Promise<StyleRule[]> {
    return request<StyleRule[]>(`/api/v1/style-rules/${workspaceId}`);
  },

  createStyleRule(payload: {
    workspace_id: string;
    rule_name: string;
    prompt: string;
  }): Promise<StyleRule> {
    return request<StyleRule>('/api/v1/style-rules', { method: 'POST', body: payload });
  },

  listPresets(workspaceId: string): Promise<Preset[]> {
    return request<Preset[]>(`/api/v1/presets/${workspaceId}`);
  },

  createPreset(payload: {
    workspace_id: string;
    name: string;
    aspect_ratio: string;
    burn_sub: boolean;
    min_sec: number;
    max_sec: number;
  }): Promise<Preset> {
    return request<Preset>('/api/v1/presets', { method: 'POST', body: payload });
  },

  listNotifications(): Promise<Notification[]> {
    return request<Notification[]>('/api/v1/notifications');
  },

  markNotificationRead(id: string): Promise<void> {
    return request<void>(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });
  },

  /** Downloads an authenticated binary (clip video / subtitle) as a blob URL. */
  async fetchBlobUrl(path: string): Promise<string> {
    const session = getSession();
    const response = await fetch(`${API_BASE}${path}`, {
      headers: {
        ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        ...(session?.workspaceId ? { 'X-Workspace-ID': session.workspaceId } : {}),
      },
    });
    if (!response.ok) {
      throw new ApiError(response.status, `Gagal mengunduh berkas (HTTP ${response.status}).`);
    }
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },
};