import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import { Button, Field, inputCls } from '../components/common/ui';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const { register, handleSubmit, formState } = useForm({ defaultValues: { identifier: '', password: '' } });

  const onSubmit = async ({ identifier, password }) => {
    setError('');
    try {
      await login(identifier.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in with your email or phone number"
      footer={
        <>
          New to Chatly?{' '}
          <Link to="/register" className="font-medium text-brand hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Email or phone" error={formState.errors.identifier?.message}>
          <input className={inputCls} autoComplete="username" autoFocus {...register('identifier', { required: 'Enter your email or phone number' })} />
        </Field>
        <Field label="Password" error={formState.errors.password?.message}>
          <div className="relative">
            <input type={show ? 'text' : 'password'} className={`${inputCls} pr-11`} autoComplete="current-password" {...register('password', { required: 'Enter your password' })} />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 right-3 text-icon" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm text-brand hover:underline">
            Forgot password?
          </Link>
        </div>
        {error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
        <Button type="submit" className="w-full" loading={formState.isSubmitting}>
          Log in
        </Button>
      </form>
    </AuthLayout>
  );
}
