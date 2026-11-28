import type { ErrorCode, SessionDto } from '@medi-cloud/shared';
import type { Patient, UserRole } from '../types';

// The API lives on the same site as the app, under /api: Netlify proxies it in production, nginx in Docker and
// Vite in development. Same-origin is what lets the login be a cookie the page's scripts can't read (HttpOnly): the
// browser sends it with every request by itself, and the app never sees or stores a token.
const API_BASE_URL = '/api';

/** Fired when the API says the session is gone (expired, or logged out elsewhere): the app shows the login page. */
export const SESSION_ENDED_EVENT = 'medi:session-ended';

// SESSION_ENDED_CODES from @medi-cloud/shared. Copied, not imported: the shared package's entry point also brings
// zod, which the app doesn't otherwise need. ErrorCode keeps the copy honest (a removed code fails to compile).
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
export const errorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof ApiError) return error.message;
  // fetch() rejects with a TypeError when the server can't be reached at all.
  if (error instanceof TypeError) return "Can't reach the server. Check your connection and try again.";
  return fallback;
};

// API request helper
const apiRequest = async <T>(endpoint: string, options: RequestInit = {}): Promise<T> => {
  // new Headers() accepts every HeadersInit form (object, array of pairs, Headers), so a caller's headers are never dropped.
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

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

// Auth API
export const authAPI = {
  login: (email: string, password: string) =>
    apiRequest<SessionDto>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),

  register: (hospitalName: string, adminEmail: string, adminName: string, password: string) =>
    apiRequest<SessionDto>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ hospitalName, adminEmail, adminName, password }),
    }),

  /** Who is logged in on this browser, or null. Never a 401, so a logged-out visit logs no errors. */
  getSession: () => apiRequest<SessionDto | null>('/auth/session'),

  /** Ends the session on the server too, so a copy of the cookie stops working. */
  logout: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
};

// Users API
export const usersAPI = {
  getAll: async () => {
    const users = await apiRequest<
      Array<{
        id: string;
        tenantId: string;
        email: string;
        name: string;
        role: UserRole;
        createdAt: string;
      }>
    >('/users');
    return users;
  },

  getById: async (id: string) => {
    return apiRequest<{
      id: string;
      tenantId: string;
      email: string;
      name: string;
      role: UserRole;
      createdAt: string;
    }>(`/users/${id}`);
  },

  create: async (user: { email: string; password: string; name: string; role: string }) => {
    return apiRequest<{
      id: string;
      tenantId: string;
      email: string;
      name: string;
      role: UserRole;
      createdAt: string;
    }>('/users', {
      method: 'POST',
      body: JSON.stringify(user),
    });
  },

  update: async (id: string, user: { email?: string; name?: string; role?: string; password?: string }) => {
    return apiRequest<{
      id: string;
      tenantId: string;
      email: string;
      name: string;
      role: UserRole;
      createdAt: string;
    }>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(user),
    });
  },

  delete: async (id: string) => {
    return apiRequest<{ message: string }>(`/users/${id}`, {
      method: 'DELETE',
    });
  },
};

// Patients API
export const patientsAPI = {
  getAll: async () => {
    const patients = await apiRequest<
      Array<{
        id: string;
        tenantId: string;
        name: string;
        age: number;
        gender: Patient['gender'];
        type: Patient['type'];
        phoneNumber: string;
        address: string;
        admissionDate: string;
        status: Patient['status'];
      }>
    >('/patients');
    return patients;
  },

  getById: async (id: string) => {
    return apiRequest<{
      id: string;
      tenantId: string;
      name: string;
      age: number;
      gender: Patient['gender'];
      type: Patient['type'];
      phoneNumber: string;
      address: string;
      admissionDate: string;
      status: Patient['status'];
    }>(`/patients/${id}`);
  },

  create: async (patient: {
    name: string;
    age: number;
    gender: Patient['gender'];
    type: Patient['type'];
    phoneNumber: string;
    address: string;
    admissionDate: string;
    status?: Patient['status'];
  }) => {
    return apiRequest<{
      id: string;
      tenantId: string;
      name: string;
      age: number;
      gender: Patient['gender'];
      type: Patient['type'];
      phoneNumber: string;
      address: string;
      admissionDate: string;
      status: Patient['status'];
    }>('/patients', {
      method: 'POST',
      body: JSON.stringify(patient),
    });
  },

  update: async (
    id: string,
    patient: {
      name?: string;
      age?: number;
      gender?: Patient['gender'];
      type?: Patient['type'];
      phoneNumber?: string;
      address?: string;
      admissionDate?: string;
      status?: Patient['status'];
    },
  ) => {
    return apiRequest<{
      id: string;
      tenantId: string;
      name: string;
      age: number;
      gender: Patient['gender'];
      type: Patient['type'];
      phoneNumber: string;
      address: string;
      admissionDate: string;
      status: Patient['status'];
    }>(`/patients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patient),
    });
  },

  delete: async (id: string) => {
    return apiRequest<{ message: string }>(`/patients/${id}`, {
      method: 'DELETE',
    });
  },
};

// Prescriptions API
export const prescriptionsAPI = {
  getAll: async (patientId?: string, doctorId?: string) => {
    const params = new URLSearchParams();
    if (patientId) params.append('patientId', patientId);
    if (doctorId) params.append('doctorId', doctorId);
    const query = params.toString();
    const endpoint = query ? `/prescriptions?${query}` : '/prescriptions';
    const prescriptions = await apiRequest<
      Array<{
        id: string;
        tenantId: string;
        patientId: string;
        doctorId: string;
        medications: string;
        diagnosis: string;
        notes: string;
        createdAt: string;
      }>
    >(endpoint);
    return prescriptions;
  },

  getById: async (id: string) => {
    return apiRequest<{
      id: string;
      tenantId: string;
      patientId: string;
      doctorId: string;
      medications: string;
      diagnosis: string;
      notes: string;
      createdAt: string;
    }>(`/prescriptions/${id}`);
  },

  create: async (prescription: { patientId: string; medications: string; diagnosis: string; notes?: string }) => {
    return apiRequest<{
      id: string;
      tenantId: string;
      patientId: string;
      doctorId: string;
      medications: string;
      diagnosis: string;
      notes: string;
      createdAt: string;
    }>('/prescriptions', {
      method: 'POST',
      body: JSON.stringify(prescription),
    });
  },

  update: async (
    id: string,
    prescription: {
      medications?: string;
      diagnosis?: string;
      notes?: string;
    },
  ) => {
    return apiRequest<{
      id: string;
      tenantId: string;
      patientId: string;
      doctorId: string;
      medications: string;
      diagnosis: string;
      notes: string;
      createdAt: string;
    }>(`/prescriptions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(prescription),
    });
  },

  delete: async (id: string) => {
    return apiRequest<{ message: string }>(`/prescriptions/${id}`, {
      method: 'DELETE',
    });
  },
};
