import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Plus } from 'lucide-react';
import { can } from '@medi-cloud/shared/constants';
import PrescriptionForm from '../components/PrescriptionForm';
import PrescriptionList from '../components/PrescriptionList';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, SearchInput } from '../components/ui';
import { usePrescriptions } from '../lib/queries';
import { useHospitalScope, useSession } from '../lib/session';
import { errorMessage } from '../utils/api';

export default function PrescriptionsPage() {
  const { session } = useSession();
  const { isSuper, tenantId } = useHospitalScope();
  const prescriptions = usePrescriptions();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');

  const canWrite = can(session.user.role, 'prescriptions.write') && (!isSuper || Boolean(tenantId));
  const writing = params.get('new') === '1' && canWrite;

  const shown = useMemo(() => {
    const text = search.trim().toLowerCase();
    return (
      prescriptions.data?.filter(
        (rx) =>
          !text || `${rx.patientName} ${rx.diagnosis} ${rx.doctorName} ${rx.medications}`.toLowerCase().includes(text),
      ) ?? []
    );
  }, [prescriptions.data, search]);

  return (
    <div>
      <PageHeader
        title="Prescriptions"
        description={
          isSuper && !tenantId ? 'All hospitals. Pick one at the top to write prescriptions.' : 'Newest first.'
        }
        actions={
          canWrite && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setParams({ new: '1' })}>
              New Prescription
            </Button>
          )
        }
      />
      <div className="mb-4">
        <SearchInput label="Search by patient, diagnosis, doctor or medicine" value={search} onChange={setSearch} />
      </div>

      {prescriptions.isPending ? (
        <LoadingState label="Loading prescriptions…" />
      ) : prescriptions.isError ? (
        <ErrorState message={errorMessage(prescriptions.error)} onRetry={() => prescriptions.refetch()} />
      ) : shown.length === 0 ? (
        <EmptyState
          title={prescriptions.data.length ? 'No prescriptions match' : 'No prescriptions yet'}
          description={prescriptions.data.length ? 'Try another search.' : undefined}
        />
      ) : (
        <PrescriptionList prescriptions={shown} />
      )}

      {writing && <PrescriptionForm onClose={() => setParams({}, { replace: true })} />}
    </div>
  );
}
