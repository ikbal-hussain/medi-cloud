import { useState, type FormEvent } from 'react';
import { createUserSchema, STAFF_ROLES, updateUserSchema, type StaffRole, type UserDto } from '@medi-cloud/shared';
import { ROLE_LABELS } from '../lib/roles';
import { Alert, Button, Modal, SelectInput, TextInput } from './ui';
import { validate, type FieldErrors } from '../lib/form';
import { useCreateStaff, useUpdateStaff } from '../lib/queries';
import { useHospitalScope, useSession } from '../lib/session';
import { errorMessage, type StaffInput } from '../utils/api';

interface Props {
  /** The staff member to edit; none to add one. */
  user?: UserDto;
  onClose: () => void;
}

export default function StaffForm({ user, onClose }: Props) {
  const { session } = useSession();
  const { createFields } = useHospitalScope();
  const create = useCreateStaff();
  const update = useUpdateStaff();
  const isSelf = user?.id === session.user.id;
  const [values, setValues] = useState<StaffInput>(() => ({
    name: user?.name ?? '',
    email: user?.email ?? '',
    role: (user?.role as StaffRole | undefined) ?? 'DOCTOR',
    password: '',
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState('');

  const set = (field: keyof StaffInput) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure('');
    // When editing, an empty password means "keep the current one".
    const changes = { ...values, password: values.password || undefined, role: isSelf ? undefined : values.role };
    const problems = user ? validate(updateUserSchema, changes) : validate(createUserSchema, values);
    setErrors(problems ?? {});
    if (problems) return;
    try {
      if (user) await update.mutateAsync({ id: user.id, ...changes });
      else await create.mutateAsync({ ...values, ...createFields });
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  return (
    <Modal
      title={user ? `Edit ${user.name}` : 'Add a staff member'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="staff-form" loading={create.isPending || update.isPending}>
            {user ? 'Save changes' : 'Add staff member'}
          </Button>
        </>
      }
    >
      <form id="staff-form" onSubmit={submit} noValidate className="space-y-4">
        {failure && <Alert>{failure}</Alert>}
        <TextInput
          label="Full name"
          value={values.name}
          onChange={set('name')}
          error={errors['name']}
          autoComplete="off"
        />
        <TextInput
          label="Email"
          type="email"
          value={values.email}
          onChange={set('email')}
          error={errors['email']}
          autoComplete="off"
        />
        <SelectInput
          label="Role"
          value={values.role}
          onChange={set('role')}
          error={errors['role']}
          disabled={isSelf}
          hint={isSelf ? "You can't change your own role." : undefined}
        >
          {STAFF_ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </SelectInput>
        <TextInput
          label={user ? 'New password (optional)' : 'Password'}
          type="password"
          autoComplete="new-password"
          value={values.password}
          onChange={set('password')}
          error={errors['password']}
          hint={
            user
              ? 'Leave empty to keep the current password. Changing it logs them out everywhere.'
              : 'At least 8 characters.'
          }
        />
      </form>
    </Modal>
  );
}
