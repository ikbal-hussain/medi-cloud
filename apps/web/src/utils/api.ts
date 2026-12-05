import type {
  ErrorCode,
  Gender,
  MessageDto,
  PatientDto,
  PatientStatus,
  PatientType,
  PrescriptionDto,
  SessionDto,
  StaffRole,
  TenantDto,
  UserDto,
} from '@medi-cloud/shared';

// The API lives on the same site as the app, under /api: Netlify proxies it in production, nginx in Docker and
// Vite in development. Same-origin is what lets the login be a cookie the page's scripts can't read (HttpOnly): the
// browser sends it with every request by itself, and the app never sees or stores a token.
const API_BASE_URL = '/api';

/** Fired when the API says the session is gone (expired, or logged out elsewhere): the app shows the login page. */
export const SESSION_ENDED_EVENT = 'medi:session-ended';

const SESSION_ENDED_CODES: readonly ErrorCode[] = ['NO_SESSION', 'INVALID_SESSION', 'SESSION_EXPIRED'];

// An API failure that keeps the HTTP status and the API's error code, so callers can tell "not logged in" (401)
// from a network or server error.
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: ErrorCode,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// A message fit to show the user for any failure from the API helpers.
export const errorMessage = (error: unknown, fallback = 'Something went wrong. Please try again.'): string => {
  if (error instanceof ApiError) return error.message;
  // fetch() rejects with a TypeError when the server can't be reached at all.
  if (error instanceof TypeError) return "Can't reach the server. Check your connection and try again.";
  return fallback;
};

const apiRequest = async <T>(endpoint: string, options: RequestInit = {}): Promise<T> => {
  // new Headers() accepts every HeadersInit form (object, array of pairs, Headers), so a caller's headers are never dropped.
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers, credentials: 'same-origin' });

  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: 'Request failed' }));
    const error = new ApiError(body.error || `HTTP error! status: ${response.status}`, response.status, body.code);
    // Not for the login form itself: a wrong password is its own error there, not a session that ended.
    if (response.status === 401 && error.code && SESSION_ENDED_CODES.includes(error.code)) {
      window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
    }
    throw error;
  }

  if (response.status === 204) return undefined as T;
  return response.json();
};

const send = <T>(method: 'POST' | 'PUT' | 'DELETE', endpoint: string, body?: unknown) =>
  apiRequest<T>(endpoint, { method, body: body === undefined ? undefined : JSON.stringify(body) });

/** `?a=1&b=2` from the defined values only. */
const query = (params: Record<string, string | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : '';
};

/** Narrows a list to one hospital. Only a super admin may name one; everyone else is scoped by the API anyway. */
export type Scope = { tenantId?: string };

export const authAPI = {
  login: (email: string, password: string) => send<SessionDto>('POST', '/auth/login', { email, password }),

  register: (hospitalName: string, adminEmail: string, adminName: string, password: string) =>
    send<SessionDto>('POST', '/auth/register', { hospitalName, adminEmail, adminName, password }),

  /** Who is logged in on this browser, or null. Never a 401, so a logged-out visit logs no errors. */
  getSession: () => apiRequest<SessionDto | null>('/auth/session'),

  /** Ends the session on the server too, so a copy of the cookie stops working. */
  logout: () => send<void>('POST', '/auth/logout'),
};

/** What the patient form sends. Age and date travel as strings; the API validates them. */
export interface PatientInput {
  name: string;
  age: string | number;
  gender: Gender;
  type: PatientType;
  phoneNumber: string;
  address: string;
  admissionDate: string;
  status: PatientStatus;
  tenantId?: string;
}

export interface PrescriptionInput {
  patientId: string;
  diagnosis: string;
  medications: string;
  notes: string;
  doctorId?: string;
  tenantId?: string;
}

export interface StaffInput {
  name: string;
  email: string;
  role: StaffRole;
  password?: string;
  tenantId?: string;
}

export const patientsAPI = {
  list: (scope: Scope = {}) => apiRequest<PatientDto[]>(`/patients${query(scope)}`),
  get: (id: string) => apiRequest<PatientDto>(`/patients/${id}`),
  create: (input: PatientInput) => send<PatientDto>('POST', '/patients', input),
  update: (id: string, input: Partial<Omit<PatientInput, 'tenantId'>>) =>
    send<PatientDto>('PUT', `/patients/${id}`, input),
  remove: (id: string) => send<MessageDto>('DELETE', `/patients/${id}`),
};

export const prescriptionsAPI = {
  list: (filter: Scope & { patientId?: string; doctorId?: string } = {}) =>
    apiRequest<PrescriptionDto[]>(`/prescriptions${query(filter)}`),
  get: (id: string) => apiRequest<PrescriptionDto>(`/prescriptions/${id}`),
  create: (input: PrescriptionInput) => send<PrescriptionDto>('POST', '/prescriptions', input),
  update: (id: string, input: Pick<PrescriptionInput, 'diagnosis' | 'medications' | 'notes'>) =>
    send<PrescriptionDto>('PUT', `/prescriptions/${id}`, input),
  remove: (id: string) => send<MessageDto>('DELETE', `/prescriptions/${id}`),
};

export const usersAPI = {
  list: (scope: Scope = {}) => apiRequest<UserDto[]>(`/users${query(scope)}`),
  create: (input: StaffInput) => send<UserDto>('POST', '/users', input),
  update: (id: string, input: Partial<Omit<StaffInput, 'tenantId'>>) => send<UserDto>('PUT', `/users/${id}`, input),
  remove: (id: string) => send<MessageDto>('DELETE', `/users/${id}`),
};

export const tenantsAPI = {
  list: () => apiRequest<TenantDto[]>('/tenants'),
};
