import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Camera } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import { Avatar, Button, Field, inputCls } from '../components/common/ui';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [preview, setPreview] = useState(null);
  const { register, handleSubmit, watch, formState } = useForm({
    defaultValues: { name: '', email: '', phone: '', password: '', confirmPassword: '' },
  });
  const errors = formState.errors;

  useEffect(() => {
    if (!avatar) return setPreview(null);
    const url = URL.createObjectURL(avatar);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatar]);

  const onSubmit = async (values) => {
    setError('');
    try {
      await signUp(values, avatar);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It's free and takes less than a minute"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="flex justify-center">
          <label className="relative cursor-pointer" title="Add a profile photo (optional)">
            <Avatar name={watch('name') || '?'} src={preview} size={84} />
            <span className="absolute right-0 bottom-0 grid h-8 w-8 place-items-center rounded-full bg-brand text-white shadow">
              <Camera size={16} />
            </span>
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => setAvatar(e.target.files?.[0] || null)} />
          </label>
        </div>
        <Field label="Full name" error={errors.name?.message}>
          <input className={inputCls} autoComplete="name" {...register('name', { required: 'Name is required', maxLength: { value: 50, message: 'Max 50 characters' } })} />
        </Field>
        <Field label="Email address" error={errors.email?.message}>
          <input type="email" className={inputCls} autoComplete="email" {...register('email', { required: 'Email is required', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email' } })} />
        </Field>
        <Field label="Phone number" error={errors.phone?.message} hint="Include your country code, e.g. +92 300 1234567">
          <input
            type="tel"
            className={inputCls}
            autoComplete="tel"
            placeholder="+92 300 1234567"
            {...register('phone', {
              required: 'Phone number is required',
              validate: (v) => /^\+?[0-9]{10,15}$/.test(v.replace(/[\s\-()]/g, '')) || 'Enter 10–15 digits (optional + country code)',
            })}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" error={errors.password?.message}>
            <input
              type="password"
              className={inputCls}
              autoComplete="new-password"
              {...register('password', {
                required: 'Password is required',
                minLength: { value: 8, message: 'At least 8 characters' },
                validate: (v) => (/[A-Za-z]/.test(v) && /[0-9]/.test(v)) || 'Use letters and numbers',
              })}
            />
          </Field>
          <Field label="Confirm password" error={errors.confirmPassword?.message}>
            <input type="password" className={inputCls} autoComplete="new-password" {...register('confirmPassword', { validate: (v) => v === watch('password') || 'Passwords do not match' })} />
          </Field>
        </div>
        {error && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
        <Button type="submit" className="w-full" loading={formState.isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
