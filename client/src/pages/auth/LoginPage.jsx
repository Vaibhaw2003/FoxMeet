import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/useAuthStore';
import { validateEmail } from '@/utils/validators';
import AuthLayout from '@/components/layout/AuthLayout';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import { ErrorBanner } from '@/components/common/Feedback';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading } = useAuthStore();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  const from = location.state?.from?.pathname || '/dashboard';

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
    if (submitError) setSubmitError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {
      email: validateEmail(form.email),
      password: form.password ? '' : 'Password is required.',
    };

    if (nextErrors.email || nextErrors.password) {
      setErrors(nextErrors);
      return;
    }

    try {
      await login({ email: form.email.trim(), password: form.password });
      toast.success('Welcome back to FoxMeet!');
      navigate(from, { replace: true });
    } catch (err) {
      setSubmitError(err.message);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in with your FoxMeet account to continue."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <ErrorBanner message={submitError} />

        <Input
          label="Email Address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          icon={Mail}
          value={form.email}
          onChange={handleChange}
          error={errors.email}
        />

        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          icon={Lock}
          value={form.password}
          onChange={handleChange}
          error={errors.password}
        />

        <div className="flex items-center justify-between text-xs">
          <Link
            to="/verify-email"
            className="text-[#94A3B8] hover:text-[#FB923C] transition-colors"
          >
            Need email verification?
          </Link>
          <Link
            to="/forgot-password"
            className="font-semibold text-[#FB923C] hover:text-[#F97316] transition-colors"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" loading={isLoading} className="w-full py-3">
          Sign In
        </Button>

        <p className="text-center text-sm text-[#94A3B8] pt-2">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-[#F97316] hover:underline">
            Create account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export default LoginPage;
