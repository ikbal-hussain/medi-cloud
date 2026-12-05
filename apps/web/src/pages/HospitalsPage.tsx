import { Building2 } from 'lucide-react';
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader } from '../components/ui';
import { formatDate } from '../lib/form';
import { useHospitals } from '../lib/queries';
import { useSession } from '../lib/session';
import { errorMessage } from '../utils/api';

/** Every hospital on the platform (super admins only). "Open" makes it the hospital the rest of the app works in. */
export default function HospitalsPage() {
  const hospitals = useHospitals();
  const { hospitalId, setHospitalId } = useSession();

  return (
    <div>
      <PageHeader title="Hospitals" description="Every hospital on this Medi Cloud." />
      <Card>
        {hospitals.isPending ? (
          <LoadingState label="Loading hospitals…" />
        ) : hospitals.isError ? (
          <ErrorState message={errorMessage(hospitals.error)} onRetry={() => hospitals.refetch()} />
        ) : hospitals.data.length === 0 ? (
          <EmptyState title="No hospitals yet" />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {hospitals.data.map((hospital) => (
              <li key={hospital.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Building2 className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900 dark:text-white">{hospital.name}</p>
                    <p className="text-xs text-slate-500">Joined {formatDate(hospital.createdAt)}</p>
                  </div>
                </div>
                {hospitalId === hospital.id ? (
                  <span className="text-sm font-medium text-primary-600 dark:text-primary-400">Working here</span>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => setHospitalId(hospital.id)}>
                    Work in this hospital
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
