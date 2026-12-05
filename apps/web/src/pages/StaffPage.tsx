import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { UserDto } from '@medi-cloud/shared';
import { ROLE_LABELS } from '../lib/roles';
import StaffForm from '../components/StaffForm';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  PageHeader,
  SearchInput,
} from '../components/ui';
import { useDeleteStaff, useStaff } from '../lib/queries';
import { useHospitalScope, useSession } from '../lib/session';
import { errorMessage } from '../utils/api';

const ROLE_TONES = { SUPER_ADMIN: 'amber', HOSPITAL_ADMIN: 'purple', DOCTOR: 'blue', RECEPTIONIST: 'green' } as const;

export default function StaffPage() {
  const { session } = useSession();
  const { isSuper, tenantId } = useHospitalScope();
  const staff = useStaff();
  const remove = useDeleteStaff();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<UserDto | undefined>();
  const [deleting, setDeleting] = useState<UserDto | undefined>();
  const [deleteError, setDeleteError] = useState('');

  const canAdd = !isSuper || Boolean(tenantId);
  const adding = params.get('new') === '1' && canAdd;

  const shown = useMemo(() => {
    const text = search.trim().toLowerCase();
    return staff.data?.filter((u) => !text || `${u.name} ${u.email}`.toLowerCase().includes(text)) ?? [];
  }, [staff.data, search]);

  return (
    <div>
      <PageHeader
        title="Staff"
        description={
          isSuper && !tenantId
            ? 'All hospitals. Pick one at the top to add staff.'
            : 'People who can log in to this hospital.'
        }
        actions={
          canAdd && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setParams({ new: '1' })}>
              Add Staff
            </Button>
          )
        }
      />
      <Card>
        <div className="border-b border-slate-200 p-4 dark:border-slate-800">
          <SearchInput label="Search by name or email" value={search} onChange={setSearch} />
        </div>
        {staff.isPending ? (
          <LoadingState label="Loading staff…" />
        ) : staff.isError ? (
          <ErrorState message={errorMessage(staff.error)} onRetry={() => staff.refetch()} />
        ) : shown.length === 0 ? (
          <EmptyState title={staff.data.length ? 'Nobody matches' : 'No staff yet'} />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {shown.map((user) => {
              const isSelf = user.id === session.user.id;
              return (
                <li key={user.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900 dark:text-white">
                      {user.name} {isSelf && <span className="text-xs font-normal text-slate-500">(you)</span>}
                    </p>
                    <p className="truncate text-sm text-slate-500">{user.email}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone={ROLE_TONES[user.role]}>{ROLE_LABELS[user.role]}</Badge>
                    {user.role !== 'SUPER_ADMIN' && (
                      <IconButton label={`Edit ${user.name}`} onClick={() => setEditing(user)}>
                        <Pencil className="h-4 w-4" />
                      </IconButton>
                    )}
                    {!isSelf && user.role !== 'SUPER_ADMIN' && (
                      <IconButton label={`Remove ${user.name}`} onClick={() => setDeleting(user)}>
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {adding && <StaffForm onClose={() => setParams({}, { replace: true })} />}
      {editing && <StaffForm user={editing} onClose={() => setEditing(undefined)} />}
      {deleting && (
        <ConfirmDialog
          title="Remove staff member?"
          message={
            <>
              <strong>{deleting.name}</strong> will no longer be able to log in. Someone who has written prescriptions
              can't be removed, so those records keep their doctor.
            </>
          }
          confirmLabel="Remove"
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
    </div>
  );
}
