// Fixed vocabularies used by the API, the database and the web app.

export const ROLES = ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'DOCTOR', 'RECEPTIONIST'] as const;
export type Role = (typeof ROLES)[number];

/**
 * What each role may do: the start of the permission catalogue (per-hospital custom roles come later). The API
 * enforces these lists and the API docs are generated from them. The web app reads them too, except the old
 * Sidebar and Staff page, which still list roles by hand until the web app overhaul replaces them.
 * Some rules also depend on the record: a doctor may change or delete only their own prescriptions
 * (canActOnPrescription), and nobody may change their own role or delete their own account.
 */
export const PERMISSIONS = {
  /** Find, register and edit patients: everyone. */
  'patients.manage': ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'DOCTOR', 'RECEPTIONIST'],
  'patients.delete': ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'RECEPTIONIST'],
  /** Diagnoses, medicines and notes. Not receptionists: their job doesn't need medical details. */
  'prescriptions.read': ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'DOCTOR'],
  'prescriptions.write': ['SUPER_ADMIN', 'DOCTOR'],
  'prescriptions.delete': ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'DOCTOR'],
  'staff.manage': ['SUPER_ADMIN', 'HOSPITAL_ADMIN'],
  'hospitals.manage': ['SUPER_ADMIN'],
} as const satisfies Record<string, readonly Role[]>;
export type Permission = keyof typeof PERMISSIONS;

/** Whether `role` has `permission`. */
export const can = (role: Role, permission: Permission) => (PERMISSIONS[permission] as readonly Role[]).includes(role);

/** Whether `user` may change or delete a prescription written by `doctorId`: a doctor only their own. */
export function canActOnPrescription(user: { id: string; role: Role }, doctorId: string, action: 'update' | 'delete') {
  if (!can(user.role, action === 'update' ? 'prescriptions.write' : 'prescriptions.delete')) return false;
  return user.role !== 'DOCTOR' || user.id === doctorId;
}

/** Roles a hospital admin may give to staff. SUPER_ADMIN is platform-level and can't be assigned through the API. */
export const STAFF_ROLES = ['HOSPITAL_ADMIN', 'DOCTOR', 'RECEPTIONIST'] as const satisfies readonly Role[];
export type StaffRole = (typeof STAFF_ROLES)[number];

export const GENDERS = ['Male', 'Female', 'Other'] as const;
export type Gender = (typeof GENDERS)[number];

/** OPD = outpatient (visits), IPD = inpatient (admitted). */
export const PATIENT_TYPES = ['OPD', 'IPD'] as const;
export type PatientType = (typeof PATIENT_TYPES)[number];

export const PATIENT_STATUSES = ['Active', 'Discharged'] as const;
export type PatientStatus = (typeof PATIENT_STATUSES)[number];
