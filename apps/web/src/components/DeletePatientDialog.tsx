import { useState } from 'react';
import type { PatientDto } from '@medi-cloud/shared';
import { ConfirmDialog } from './ui';
import { useDeletePatient } from '../lib/queries';
import { errorMessage } from '../utils/api';

/** Deletes a patient after asking. The API refuses (409) when records must be kept; its message says what to do. */
export default function DeletePatientDialog({
  patient,
  onClose,
  onDeleted,
}: {
  patient: PatientDto;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const remove = useDeletePatient();
  const [error, setError] = useState('');
  return (
    <ConfirmDialog
      title="Delete patient?"
      message={
        <>
          <strong>{patient.name}</strong> will be removed for good. To keep their records, mark them Discharged instead.
        </>
      }
      confirmLabel="Delete"
      busy={remove.isPending}
      error={error}
      onCancel={onClose}
      onConfirm={async () => {
        setError('');
        try {
          await remove.mutateAsync(patient.id);
          onClose();
          onDeleted?.();
        } catch (failure) {
          setError(errorMessage(failure));
        }
      }}
    />
  );
}
