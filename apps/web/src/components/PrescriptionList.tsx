import { useState } from 'react';
import { Link } from 'react-router';
import { Calendar, Pencil, Stethoscope, Trash2 } from 'lucide-react';
import { canActOnPrescription } from '@medi-cloud/shared/constants';
import type { PrescriptionDto } from '@medi-cloud/shared';
import PrescriptionForm from './PrescriptionForm';
import { ConfirmDialog, IconButton, focusRing } from './ui';
import { formatDate } from '../lib/form';
import { useDeletePrescription } from '../lib/queries';
import { useSession } from '../lib/session';
import { errorMessage } from '../utils/api';

/** Prescriptions as cards, with edit and delete where this user is allowed (a doctor: only their own). */
export default function PrescriptionList({
  prescriptions,
  showPatient = true,
}: {
  prescriptions: PrescriptionDto[];
  showPatient?: boolean;
}) {
  const { session } = useSession();
  const [editing, setEditing] = useState<PrescriptionDto | undefined>();
  const [deleting, setDeleting] = useState<PrescriptionDto | undefined>();
  const [deleteError, setDeleteError] = useState('');
  const remove = useDeletePrescription();

  return (
    <>
      <ul className="space-y-3">
        {prescriptions.map((rx) => (
          <li
            key={rx.id}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-white">{rx.diagnosis}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  {showPatient && (
                    <Link
                      to={`/app/patients/${rx.patientId}`}
                      className={`font-medium text-primary-600 dark:text-primary-400 ${focusRing}`}
                    >
                      {rx.patientName}
                    </Link>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                    {rx.doctorName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatDate(rx.createdAt)}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                {canActOnPrescription(session.user, rx.doctorId, 'update') && (
                  <IconButton label={`Edit prescription: ${rx.diagnosis}`} onClick={() => setEditing(rx)}>
                    <Pencil className="h-4 w-4" />
                  </IconButton>
                )}
                {canActOnPrescription(session.user, rx.doctorId, 'delete') && (
                  <IconButton label={`Delete prescription: ${rx.diagnosis}`} onClick={() => setDeleting(rx)}>
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                )}
              </div>
            </div>
            <div className="mt-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Medications</p>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-800 dark:text-slate-200">{rx.medications}</p>
            </div>
            {rx.notes && (
              <p className="mt-2 whitespace-pre-line text-sm text-slate-600 dark:text-slate-400">{rx.notes}</p>
            )}
          </li>
        ))}
      </ul>

      {editing && <PrescriptionForm prescription={editing} onClose={() => setEditing(undefined)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete prescription?"
          message={
            <>
              The prescription for <strong>{deleting.patientName}</strong> ({deleting.diagnosis}) will be removed for
              good.
            </>
          }
          confirmLabel="Delete"
          busy={remove.isPending}
          error={deleteError}
          onCancel={() => {
            setDeleting(undefined);
            setDeleteError('');
          }}
          onConfirm={async () => {
            setDeleteError('');
            try {
              await remove.mutateAsync(deleting.id);
              setDeleting(undefined);
            } catch (error) {
              setDeleteError(errorMessage(error));
            }
          }}
        />
      )}
    </>
  );
}
