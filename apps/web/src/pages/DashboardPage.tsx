import { Link } from 'react-router';
import { Activity, FileText, UserPlus, Users, type LucideIcon } from 'lucide-react';
import { can } from '@medi-cloud/shared/constants';
import { Alert, Badge, Card, EmptyState, focusRing } from '../components/ui';
import { usePatients, usePrescriptions, useStaff } from '../lib/queries';
import { useHospitalScope, useSession } from '../lib/session';
import { formatDate } from '../lib/form';

function StatCard({
  label,
  value,
  icon: Icon,
  detail,
}: {
  label: string;
  value: number | undefined;
  icon: LucideIcon;
  detail?: string;
}) {
  return (
    <Card className="p-5">
      <div role="group" aria-label={label} className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
          <p data-stat-value className="mt-1 text-3xl font-bold text-slate-900 dark:text-white">
            {value ?? '—'}
          </p>
          {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
        </div>
        <div className="rounded-xl bg-primary-50 p-3 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      </div>
    </Card>
  );
}

/** "Dr. John Smith" → "John"; a single-word name stays as it is. */
const firstName = (name: string) => {
  const parts = name.split(' ');
  return /^(dr|nurse|mr|mrs|ms)\.?$/i.test(parts[0] ?? '') && parts[1] ? parts[1] : parts[0] || name;
};

export default function DashboardPage() {
  const { session } = useSession();
  const { isSuper, tenantId } = useHospitalScope();
  const role = session.user.role;
  const canSeeStaff = can(role, 'staff.manage');
  const canSeePrescriptions = can(role, 'prescriptions.read');

  // Each list fills its own numbers, so one failure doesn't blank the rest.
  const patients = usePatients();
  const staff = useStaff();
  const prescriptions = usePrescriptions();

  const loaded = <T,>(query: { data?: T; isError: boolean }) => (query.isError ? undefined : query.data);
  const patientList = loaded(patients);
  const active = patientList?.filter((p) => p.status === 'Active');
  const failed = patients.isError || (canSeeStaff && staff.isError) || (canSeePrescriptions && prescriptions.isError);

  const quickActions = [
    { to: '/app/patients?new=1', label: 'Register a patient', icon: UserPlus, show: can(role, 'patients.manage') },
    {
      to: '/app/prescriptions?new=1',
      label: 'Write a prescription',
      icon: FileText,
      show: can(role, 'prescriptions.write'),
    },
    { to: '/app/staff?new=1', label: 'Add a staff member', icon: Users, show: canSeeStaff },
  ].filter((action) => action.show && (!isSuper || tenantId));

  const recent = patientList?.slice(0, 5) ?? [];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Welcome back, {firstName(session.user.name)}
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">Here's what's happening today.</p>
      </div>

      {failed && (
        <div className="mb-6">
          <Alert>Some numbers couldn't be loaded and show as —. Refresh to try again.</Alert>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Patients" value={patients.isPending ? undefined : patientList?.length} icon={Users} />
        <StatCard
          label="Active Patients"
          value={active?.length}
          icon={Activity}
          detail={
            active &&
            `${active.filter((p) => p.type === 'OPD').length} OPD · ${active.filter((p) => p.type === 'IPD').length} IPD`
          }
        />
        {canSeeStaff && <StatCard label="Total Staff" value={loaded(staff)?.length} icon={UserPlus} />}
        {canSeePrescriptions && (
          <StatCard label="Prescriptions" value={loaded(prescriptions)?.length} icon={FileText} />
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="font-semibold text-slate-900 dark:text-white">Recent patients</h2>
            <Link
              to="/app/patients"
              className={`text-sm font-medium text-primary-600 dark:text-primary-400 ${focusRing}`}
            >
              View all
            </Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="No patients yet" description="Registered patients will show up here." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recent.map((patient) => (
                <li key={patient.id}>
                  <Link
                    to={`/app/patients/${patient.id}`}
                    className={`flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 ${focusRing}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900 dark:text-white">{patient.name}</p>
                      <p className="text-xs text-slate-500">Admitted {formatDate(patient.admissionDate)}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Badge tone={patient.type === 'IPD' ? 'purple' : 'blue'}>{patient.type}</Badge>
                      <Badge tone={patient.status === 'Active' ? 'green' : 'gray'}>{patient.status}</Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="font-semibold text-slate-900 dark:text-white">Quick actions</h2>
          </div>
          <div className="space-y-2 p-4">
            {quickActions.length === 0 && (
              <p className="px-1 text-sm text-slate-500">
                {isSuper ? 'Pick a hospital at the top to add records to it.' : 'Nothing to add from here.'}
              </p>
            )}
            {quickActions.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-3 rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 hover:border-primary-300 hover:bg-primary-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 ${focusRing}`}
              >
                <Icon className="h-5 w-5 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                {label}
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
