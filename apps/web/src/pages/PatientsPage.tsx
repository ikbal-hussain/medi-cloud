import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { can } from '@medi-cloud/shared/constants';
import type { PatientDto } from '@medi-cloud/shared';
import PatientForm from '../components/PatientForm';
import DeletePatientDialog from '../components/DeletePatientDialog';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  PageHeader,
  SearchInput,
  focusRing,
} from '../components/ui';
import { formatDate } from '../lib/form';
import { usePatients } from '../lib/queries';
import { useHospitalScope, useSession } from '../lib/session';
import { errorMessage } from '../utils/api';

const FILTERS = ['All', 'Active', 'Discharged', 'OPD', 'IPD'] as const;
type Filter = (typeof FILTERS)[number];

const matches = (patient: PatientDto, filter: Filter, text: string) =>
  (filter === 'All' || patient.status === filter || patient.type === filter) &&
  (!text || `${patient.name} ${patient.phoneNumber}`.toLowerCase().includes(text));

export default function PatientsPage() {
  const { session } = useSession();
  const { isSuper, tenantId } = useHospitalScope();
  const patients = usePatients();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const [editing, setEditing] = useState<PatientDto | undefined>();
  const [deleting, setDeleting] = useState<PatientDto | undefined>();

  const canAdd = !isSuper || Boolean(tenantId);
  const canDelete = can(session.user.role, 'patients.delete');
  const adding = params.get('new') === '1' && canAdd;
  const closeAdd = () => setParams({}, { replace: true });

  const shown = useMemo(
    () => patients.data?.filter((p) => matches(p, filter, search.trim().toLowerCase())) ?? [],
    [patients.data, filter, search],
  );

  return (
    <div>
      <PageHeader
        title="Patients"
        description={isSuper && !tenantId ? 'All hospitals. Pick one at the top to register patients.' : undefined}
        actions={
          canAdd && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setParams({ new: '1' })}>
              Add Patient
            </Button>
          )
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput label="Search by name or phone" value={search} onChange={setSearch} />
          <div role="group" aria-label="Filter patients" className="flex flex-wrap gap-1">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1 text-sm font-medium ${focusRing} ${
                  filter === f
                    ? 'bg-primary-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {patients.isPending ? (
          <LoadingState label="Loading patients…" />
        ) : patients.isError ? (
          <ErrorState message={errorMessage(patients.error)} onRetry={() => patients.refetch()} />
        ) : shown.length === 0 ? (
          <EmptyState
            title={patients.data.length ? 'No patients match' : 'No patients yet'}
            description={
              patients.data.length ? 'Try another search or filter.' : 'Register the first patient to get started.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Name
                  </th>
                  <th scope="col" className="hidden px-4 py-3 font-medium md:table-cell">
                    Phone
                  </th>
                  <th scope="col" className="hidden px-4 py-3 font-medium sm:table-cell">
                    Admitted
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {shown.map((patient) => (
                  <tr key={patient.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <Link
                        to={`/app/patients/${patient.id}`}
                        className={`font-medium text-slate-900 hover:text-primary-600 dark:text-white dark:hover:text-primary-400 ${focusRing}`}
                      >
                        {patient.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {patient.age} y · {patient.gender}
                      </p>
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 dark:text-slate-300 md:table-cell">
                      {patient.phoneNumber}
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 dark:text-slate-300 sm:table-cell">
                      {formatDate(patient.admissionDate)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <Badge tone={patient.type === 'IPD' ? 'purple' : 'blue'}>{patient.type}</Badge>
                        <Badge tone={patient.status === 'Active' ? 'green' : 'gray'}>{patient.status}</Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <IconButton label={`Edit ${patient.name}`} onClick={() => setEditing(patient)}>
                          <Pencil className="h-4 w-4" />
                        </IconButton>
                        {canDelete && (
                          <IconButton label={`Delete ${patient.name}`} onClick={() => setDeleting(patient)}>
                            <Trash2 className="h-4 w-4" />
                          </IconButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {adding && <PatientForm onClose={closeAdd} />}
      {editing && <PatientForm patient={editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeletePatientDialog patient={deleting} onClose={() => setDeleting(undefined)} />}
    </div>
  );
}
