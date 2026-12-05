import { useState, type FormEvent } from 'react';
import { createPrescriptionSchema, updatePrescriptionSchema, type PrescriptionDto } from '@medi-cloud/shared';
import { Alert, Button, Modal, SelectInput, TextArea, TextInput } from './ui';
import { validate, type FieldErrors } from '../lib/form';
import { useCreatePrescription, usePatients, useStaff, useUpdatePrescription } from '../lib/queries';
import { useHospitalScope } from '../lib/session';
import { errorMessage, type PrescriptionInput } from '../utils/api';

interface Props {
  /** The prescription to edit; none to write a new one. */
  prescription?: PrescriptionDto;
  /** Start a new prescription for this patient. */
  patientId?: string;
  onClose: () => void;
}

export default function PrescriptionForm({ prescription, patientId, onClose }: Props) {
  const { isSuper, createFields } = useHospitalScope();
  const patients = usePatients();
  // A super admin writes on behalf of one of the hospital's doctors.
  const staff = useStaff();
  const doctors = staff.data?.filter((user) => user.role === 'DOCTOR') ?? [];
  const create = useCreatePrescription();
  const update = useUpdatePrescription();

  const [values, setValues] = useState<PrescriptionInput>(() => ({
    patientId: prescription?.patientId ?? patientId ?? '',
    diagnosis: prescription?.diagnosis ?? '',
    medications: prescription?.medications ?? '',
    notes: prescription?.notes ?? '',
    doctorId: undefined,
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState('');

  const set = (field: keyof PrescriptionInput) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure('');
    const problems = prescription
      ? validate(updatePrescriptionSchema, values)
      : (validate(createPrescriptionSchema, values) ??
        (isSuper && !values.doctorId ? { doctorId: 'Choose the doctor this prescription is from' } : null));
    setErrors(problems ?? {});
    if (problems) return;
    const { diagnosis, medications, notes } = values;
    try {
      if (prescription) await update.mutateAsync({ id: prescription.id, diagnosis, medications, notes });
      else await create.mutateAsync({ ...values, doctorId: isSuper ? values.doctorId : undefined, ...createFields });
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  const activePatients = patients.data?.filter((p) => p.status === 'Active' || p.id === values.patientId) ?? [];

  return (
    <Modal
      title={prescription ? 'Edit prescription' : 'New prescription'}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="prescription-form" loading={create.isPending || update.isPending}>
            {prescription ? 'Save changes' : 'Save prescription'}
          </Button>
        </>
      }
    >
      <form id="prescription-form" onSubmit={submit} noValidate className="space-y-4">
        {failure && <Alert>{failure}</Alert>}
        {prescription ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            For <strong>{prescription.patientName}</strong>, by {prescription.doctorName}
          </p>
        ) : (
          <SelectInput label="Patient" value={values.patientId} onChange={set('patientId')} error={errors['patientId']}>
            <option value="">{patients.isPending ? 'Loading patients…' : 'Choose a patient'}</option>
            {activePatients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.age} y, {p.phoneNumber})
              </option>
            ))}
          </SelectInput>
        )}
        {isSuper && !prescription && (
          <SelectInput
            label="Doctor"
            value={values.doctorId ?? ''}
            onChange={set('doctorId')}
            error={errors['doctorId']}
          >
            <option value="">{staff.isPending ? 'Loading doctors…' : 'Choose a doctor'}</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </SelectInput>
        )}
        <TextInput label="Diagnosis" value={values.diagnosis} onChange={set('diagnosis')} error={errors['diagnosis']} />
        <TextArea
          label="Medications"
          rows={4}
          value={values.medications}
          onChange={set('medications')}
          error={errors['medications']}
          hint="One per line, e.g. Paracetamol 650 mg, every 6 hours for 3 days"
        />
        <TextArea label="Notes (optional)" value={values.notes} onChange={set('notes')} error={errors['notes']} />
      </form>
    </Modal>
  );
}
