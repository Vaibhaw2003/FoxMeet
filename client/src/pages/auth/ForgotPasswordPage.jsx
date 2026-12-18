import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { authService } from '@/services/authService';
import { validateEmail } from '@/utils/validators';
import { getApiErrorMessage } from '@/utils/errorHandler';
import AuthLayout from '@/components/layout/AuthLayout';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import { ErrorBanner } from '@/components/common/Feedback';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    setLoading(true);
    setSubmitError('');
    try {
      await authService.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setSubmitError(getApiErrorMessage(err, 'Unable to send password reset instructions.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email address and we will send a password reset link."
    >
      {sent ? (
        <div className="space-y-5 text-center py-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#22C55E]/15 text-[#22C55E]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#F8FAFC]">Check your inbox</h3>
            <p className="mt-1 text-sm text-[#94A3B8]">
              If an account exists for <span className="text-[#F8FAFC] font-medium">{email}</span>,
              we sent reset instructions to it.
            </p>
          </div>
          <Link to="/login" className="fox-btn-primary w-full">
            Return to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <ErrorBanner message={submitError} />

          <Input
            label="Email Address"
            name="email"
            type="email"
            placeholder="you@example.com"
            icon={Mail}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError('');
            }}
            error={error}
          />

          <Button type="submit" loading={loading} className="w-full py-3">
            Send Reset Link
          </Button>

          <Link
            to="/login"
            className="flex items-center justify-center gap-1.5 text-sm text-[#94A3B8] hover:text-[#F8FAFC] pt-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to login
          </Link>
        </form>
      )}
    </AuthLayout>
  );
}

export default ForgotPasswordPage;
