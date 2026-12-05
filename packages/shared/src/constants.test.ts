import { describe, expect, it } from 'vitest';
import { can, canActOnPrescription, PERMISSIONS, ROLES } from './constants';

describe('permission catalogue', () => {
  it('only names real roles', () => {
    for (const roles of Object.values(PERMISSIONS)) for (const role of roles) expect(ROLES).toContain(role);
  });

  it('keeps medical details away from receptionists', () => {
    expect(can('RECEPTIONIST', 'prescriptions.read')).toBe(false);
    expect(can('RECEPTIONIST', 'patients.manage')).toBe(true);
  });

  it('lets only super admins manage hospitals', () => {
    expect(ROLES.filter((role) => can(role, 'hospitals.manage'))).toEqual(['SUPER_ADMIN']);
  });
});

describe('canActOnPrescription', () => {
  const doctor = { id: 'd1', role: 'DOCTOR' as const };

  it('lets a doctor change or delete only their own', () => {
    expect(canActOnPrescription(doctor, 'd1', 'update')).toBe(true);
    expect(canActOnPrescription(doctor, 'd2', 'update')).toBe(false);
    expect(canActOnPrescription(doctor, 'd2', 'delete')).toBe(false);
  });

  it('lets a hospital admin delete but not change one', () => {
    const admin = { id: 'a1', role: 'HOSPITAL_ADMIN' as const };
    expect(canActOnPrescription(admin, 'd1', 'delete')).toBe(true);
    expect(canActOnPrescription(admin, 'd1', 'update')).toBe(false);
  });

  it('refuses receptionists', () => {
    expect(canActOnPrescription({ id: 'r1', role: 'RECEPTIONIST' }, 'd1', 'delete')).toBe(false);
  });
});
