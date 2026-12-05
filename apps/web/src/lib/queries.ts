import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { can } from '@medi-cloud/shared/constants';
import {
  patientsAPI,
  prescriptionsAPI,
  tenantsAPI,
  usersAPI,
  type PatientInput,
  type PrescriptionInput,
  type StaffInput,
} from '../utils/api';
import { useHospitalScope, useSession } from './session';

// Server data, cached by TanStack Query. Keys start with the resource name, so a change can refresh every list of it.

export function usePatients() {
  const { scope } = useHospitalScope();
  return useQuery({ queryKey: ['patients', scope], queryFn: () => patientsAPI.list(scope) });
}

export function usePatient(id: string) {
  return useQuery({ queryKey: ['patients', 'one', id], queryFn: () => patientsAPI.get(id) });
}

/** Prescriptions, if this user may read them (asking as a receptionist would only get a 403). */
export function usePrescriptions(filter: { patientId?: string } = {}) {
  const { session } = useSession();
  const { scope } = useHospitalScope();
  const params = { ...scope, ...filter };
  return useQuery({
    queryKey: ['prescriptions', params],
    queryFn: () => prescriptionsAPI.list(params),
    enabled: can(session.user.role, 'prescriptions.read'),
  });
}

/** Staff, if this user may list them (admins only). */
export function useStaff() {
  const { session } = useSession();
  const { scope } = useHospitalScope();
  return useQuery({
    queryKey: ['users', scope],
    queryFn: () => usersAPI.list(scope),
    enabled: can(session.user.role, 'staff.manage'),
  });
}

export function useHospitals() {
  const { session } = useSession();
  return useQuery({
    queryKey: ['tenants'],
    queryFn: tenantsAPI.list,
    enabled: can(session.user.role, 'hospitals.manage'),
    staleTime: 5 * 60_000,
  });
}

/** A mutation that refreshes the given resources when it succeeds. */
function useChange<Input, Result>(fn: (input: Input) => Promise<Result>, refresh: QueryKey[]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(refresh.map((queryKey) => client.invalidateQueries({ queryKey }))),
  });
}

export const useCreatePatient = () => useChange((input: PatientInput) => patientsAPI.create(input), [['patients']]);
export const useUpdatePatient = () =>
  useChange(
    ({ id, ...input }: Partial<PatientInput> & { id: string }) => patientsAPI.update(id, input),
    [['patients'], ['prescriptions']],
  );
export function useDeletePatient() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => patientsAPI.remove(id),
    // Drop the deleted patient's own page first, so refreshing doesn't ask for it and get a 404.
    onSuccess: (_result, id) => {
      client.removeQueries({ queryKey: ['patients', 'one', id] });
      return client.invalidateQueries({ queryKey: ['patients'] });
    },
  });
}

export const useCreatePrescription = () =>
  useChange((input: PrescriptionInput) => prescriptionsAPI.create(input), [['prescriptions']]);
export const useUpdatePrescription = () =>
  useChange(
    ({ id, ...input }: Pick<PrescriptionInput, 'diagnosis' | 'medications' | 'notes'> & { id: string }) =>
      prescriptionsAPI.update(id, input),
    [['prescriptions']],
  );
export const useDeletePrescription = () => useChange((id: string) => prescriptionsAPI.remove(id), [['prescriptions']]);

export const useCreateStaff = () => useChange((input: StaffInput) => usersAPI.create(input), [['users']]);
export const useUpdateStaff = () =>
  useChange(
    ({ id, ...input }: Partial<StaffInput> & { id: string }) => usersAPI.update(id, input),
    [['users'], ['prescriptions']],
  );
export const useDeleteStaff = () => useChange((id: string) => usersAPI.remove(id), [['users']]);
