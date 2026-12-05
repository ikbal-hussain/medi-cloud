import { describe, expect, it } from 'vitest';
import { createPatientSchema, createUserSchema } from '@medi-cloud/shared';
import { today, validate } from './form';

describe('validate', () => {
  it('passes good values', () => {
    expect(
      validate(createUserSchema, { email: 'a@b.co', password: 'long-enough', name: 'A', role: 'DOCTOR' }),
    ).toBeNull();
  });

  it('gives the first message per field, the same text the API sends', () => {
    const errors = validate(createUserSchema, { email: 'nope', password: 'short', name: '', role: 'DOCTOR' });
    expect(errors).toMatchObject({ password: 'Password must be at least 8 characters', name: 'Name is required' });
    expect(errors?.['email']).toBeTruthy();
  });

  it('refuses an empty age instead of reading it as 0', () => {
    const errors = validate(createPatientSchema, {
      name: 'A',
      age: '',
      gender: 'Male',
      type: 'OPD',
      phoneNumber: '1',
      address: 'x',
      admissionDate: '2026-12-06',
    });
    expect(errors).toEqual({ age: 'Age is required' });
  });
});

describe('today', () => {
  it('is a YYYY-MM-DD date', () => {
    expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
