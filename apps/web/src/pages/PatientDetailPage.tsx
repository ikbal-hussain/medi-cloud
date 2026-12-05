import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { can } from '@medi-cloud/shared/constants';
import DeletePatientDialog from '../components/DeletePatientDialog';
import PatientForm from '../components/PatientForm';
import PrescriptionForm from '../components/PrescriptionForm';
import PrescriptionList from '../components/PrescriptionList';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, LoadingState, focusRing } from '../components/ui';
import { formatDate } from '../lib/form';
import { usePatient, usePrescriptions, useUpdatePatient } from '../lib/queries';
import { useHospitalScope, useSession } from '../lib/session';
import { ApiError, errorMessage } from '../utils/api';

export default function PatientDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { session } = useSession();
  const { isSuper } = useHospitalScope();
  const role = session.user.role;
  const patient = usePatient(id);
  const prescriptions = usePrescriptions({ patientId: id });
  const update = useUpdatePatient();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [writing, setWriting] = useState(false);
  const [statusError, setStatusError] = useState('');

  const back = (
    <Link
      to="/app/patients"
      className={`mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white ${focusRing}`}
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All patients
    </Link>
  );

  if (patient.isPending) return <LoadingState label="Loading patient…" />;
  if (patient.isError) {
    const missing = patient.error instanceof ApiError && patient.error.status === 404;
    return (
      <div>
        {back}
        <ErrorState
          message={missing ? 'This patient doesn’t exist, or isn’t in your hospital.' : errorMessage(patient.error)}
          onRetry={missing ? undefined : () => patient.refetch()}
        />
      </div>
    );
  }

  const p = patient.data;
  const discharged = p.status === 'Discharged';
  // A super admin writes in the patient's own hospital, which the form takes from the picker; only offer it there.
  const canWrite = can(role, 'prescriptions.write') && !isSuper;

  const toggleStatus = async () => {
    setStatusError('');
    try {
      await update.mutateAsync({ id: p.id, status: discharged ? 'Active' : 'Discharged' });
    } catch (error) {
      setStatusError(errorMessage(error));
    }
  };

  const details: Array<[string, string]> = [
    ['Age', `${p.age} years`],
    ['Gender', p.gender],
    ['Phone', p.phoneNumber],
    ['Admitted', formatDate(p.admissionDate)],
    ['Address', p.address],
  ];

  return (
    <div>
      {back}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{p.name}</h1>
          <div className="mt-2 flex gap-2">
            <Badge tone={p.type === 'IPD' ? 'purple' : 'blue'}>
              {p.type === 'IPD' ? 'IPD · admitted' : 'OPD · outpatient'}
            </Badge>
            <Badge tone={discharged ? 'gray' : 'green'}>{p.status}</Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(true)}>
            Edit
          </Button>
          <Button variant="secondary" onClick={toggleStatus} loading={update.isPending}>
            {discharged ? 'Mark active again' : 'Discharge'}
          </Button>
          {can(role, 'patients.delete') && (
            <Button variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => setDeleting(true)}>
              Delete
            </Button>
          )}
        </div>
      </div>

      {statusError && (
        <div className="mb-4">
          <Alert>{statusError}</Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">Details</h2>
          <dl className="space-y-3 text-sm">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-slate-500">{label}</dt>
                <dd className="whitespace-pre-line text-slate-900 dark:text-slate-100">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        {can(role, 'prescriptions.read') && (
          <section className="lg:col-span-2" aria-labelledby="rx-heading">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="rx-heading" className="font-semibold text-slate-900 dark:text-white">
                Prescriptions
              </h2>
              {canWrite && !discharged && (
                <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setWriting(true)}>
                  New prescription
                </Button>
              )}
            </div>
            {prescriptions.isPending ? (
              <LoadingState />
            ) : prescriptions.isError ? (
              <ErrorState message={errorMessage(prescriptions.error)} onRetry={() => prescriptions.refetch()} />
            ) : prescriptions.data.length === 0 ? (
              <Card>
                <EmptyState title="No prescriptions yet" />
              </Card>
            ) : (
              <PrescriptionList prescriptions={prescriptions.data} showPatient={false} />
            )}
          </section>
        )}
      </div>

      {editing && <PatientForm patient={p} onClose={() => setEditing(false)} />}
      {writing && <PrescriptionForm patientId={p.id} onClose={() => setWriting(false)} />}
      {deleting && (
        <DeletePatientDialog
          patient={p}
          onClose={() => setDeleting(false)}
          onDeleted={() => navigate('/app/patients')}
        />
      )}
    </div>
  );
}
