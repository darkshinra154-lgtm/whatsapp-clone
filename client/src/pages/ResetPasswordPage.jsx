import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import { Button, Field, inputCls } from '../components/common/ui';
import { authApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ResetPasswordPage() {
  const { token } = useParams();
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const { register, handleSubmit, watch, formState } = useForm({ defaultValues: { password: '', confirmPassword: '' } });

  const onSubmit = async (values) => {
    setError('');
    try {
      const r = await authApi.resetPassword({ token, ...values });
      setUser(r.user);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthLayout title="Choose a new password" subtitle="You will be logged out from all other devices" footer={<Link to="/login" className="text-brand hover:underline">Back to log in</Link>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="New password" error={formState.errors.password?.message}>
          <input
            type="password"
            className={inputCls}
            autoComplete="new-password"
            autoFocus
            {...register('password', {
              required: 'Password is required',
              minLength: { value: 8, message: 'At least 8 characters' },
              validate: (v) => (/[A-Za-z]/.test(v) && /[0-9]/.test(v)) || 'Use letters and numbers',
            })}
          />
        </Field>
        <Field label="Confirm password" error={formState.errors.confirmPassword?.message}>
          <input type="password" className={inputCls} autoComplete="new-password" {...register('confirmPassword', { validate: (v) => v === watch('password') || 'Passwords do not match' })} />
        </Field>
        {error && <p className="text-sm text-danger">{error}</p>}
        <Button type="submit" className="w-full" loading={formState.isSubmitting}>
          Reset password
        </Button>
      </form>
    </AuthLayout>
  );
}
