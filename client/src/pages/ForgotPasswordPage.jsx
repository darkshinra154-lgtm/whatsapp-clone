import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import { Button, Field, inputCls } from '../components/common/ui';
import { authApi } from '../services/api';

export default function ForgotPasswordPage() {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const { register, handleSubmit, formState } = useForm({ defaultValues: { email: '' } });

  const onSubmit = async ({ email }) => {
    setError('');
    try {
      setResult(await authApi.forgotPassword(email.trim()));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthLayout title="Forgot password?" subtitle="We'll send you a link to reset it (valid for 15 minutes)" footer={<Link to="/login" className="text-brand hover:underline">Back to log in</Link>}>
      {result ? (
        <div className="space-y-4">
          <p className="rounded-lg bg-brand/10 px-4 py-3 text-sm">{result.message}</p>
          {result.devResetUrl && (
            <div className="rounded-lg border border-dashed border-line p-4 text-sm">
              <p className="mb-2 font-medium">Development mode (no email server configured)</p>
              <p className="mb-3 text-ink-2">The link was also printed in the server terminal.</p>
              <a href={result.devResetUrl} className="break-all text-brand underline">
                Open reset link
              </a>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field label="Email address" error={formState.errors.email?.message}>
            <input type="email" className={inputCls} autoFocus {...register('email', { required: 'Enter your email' })} />
          </Field>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full" loading={formState.isSubmitting}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
