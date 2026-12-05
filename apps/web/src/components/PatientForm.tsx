import { useState, type FormEvent } from 'react';
import { createPatientSchema, GENDERS, PATIENT_STATUSES, PATIENT_TYPES, type PatientDto } from '@medi-cloud/shared';
import { Alert, Button, Modal, SelectInput, TextArea, TextInput } from './ui';
import { today, validate, type FieldErrors } from '../lib/form';
import { useCreatePatient, useUpdatePatient } from '../lib/queries';
import { useHospitalScope } from '../lib/session';
import { errorMessage, type PatientInput } from '../utils/api';

interface Props {
  /** The patient to edit; none to register a new one. */
  patient?: PatientDto;
  onClose: () => void;
  onSaved?: (patient: PatientDto) => void;
}

const blank = (): PatientInput => ({
  name: '',
  age: '',
  gender: 'Female',
  type: 'OPD',
  phoneNumber: '',
  address: '',
  admissionDate: today(),
  status: 'Active',
});

const fromPatient = (p: PatientDto): PatientInput => ({
  name: p.name,
  age: String(p.age),
  gender: p.gender,
  type: p.type,
  phoneNumber: p.phoneNumber,
  address: p.address,
  admissionDate: p.admissionDate.slice(0, 10),
  status: p.status,
});

export default function PatientForm({ patient, onClose, onSaved }: Props) {
  const [values, setValues] = useState<PatientInput>(() => (patient ? fromPatient(patient) : blank()));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState('');
  const { createFields } = useHospitalScope();
  const create = useCreatePatient();
  const update = useUpdatePatient();
  const saving = create.isPending || update.isPending;

  const set = (field: keyof PatientInput) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure('');
    const problems = validate(createPatientSchema, values);
    setErrors(problems ?? {});
    if (problems) return;
    try {
      const saved = patient
        ? await update.mutateAsync({ id: patient.id, ...values })
        : await create.mutateAsync({ ...values, ...createFields });
      onSaved?.(saved);
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  return (
    <Modal
      title={patient ? `Edit ${patient.name}` : 'Register a patient'}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="patient-form" loading={saving}>
            {patient ? 'Save changes' : 'Register patient'}
          </Button>
        </>
      }
    >
      <form id="patient-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {failure && (
          <div className="sm:col-span-2">
            <Alert>{failure}</Alert>
          </div>
        )}
        <div className="sm:col-span-2">
          <TextInput
            label="Full name"
            value={values.name}
            onChange={set('name')}
            error={errors['name']}
            autoComplete="off"
          />
        </div>
        <TextInput
          label="Age"
          type="number"
          min={0}
          max={150}
          inputMode="numeric"
          value={values.age}
          onChange={set('age')}
          error={errors['age']}
        />
        <SelectInput label="Gender" value={values.gender} onChange={set('gender')} error={errors['gender']}>
          {GENDERS.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </SelectInput>
        <TextInput
          label="Phone number"
          type="tel"
          value={values.phoneNumber}
          onChange={set('phoneNumber')}
          error={errors['phoneNumber']}
        />
        <SelectInput
          label="Type"
          value={values.type}
          onChange={set('type')}
          error={errors['type']}
          hint="OPD: outpatient visit. IPD: admitted."
        >
          {PATIENT_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </SelectInput>
        <div className="sm:col-span-2">
          <TextArea
            label="Address"
            rows={2}
            value={values.address}
            onChange={set('address')}
            error={errors['address']}
          />
        </div>
        <TextInput
          label="Admission date"
          type="date"
          value={values.admissionDate}
          onChange={set('admissionDate')}
          error={errors['admissionDate']}
        />
        {patient && (
          <SelectInput label="Status" value={values.status} onChange={set('status')} error={errors['status']}>
            {PATIENT_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectInput>
        )}
      </form>
    </Modal>
  );
}
