import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Mail, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { authService } from '@/services/authService';
import { getApiErrorMessage } from '@/utils/errorHandler';
import { validateEmail } from '@/utils/validators';
import AuthLayout from '@/components/layout/AuthLayout';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import { Spinner } from '@/components/common/Feedback';

export function VerifyEmailPage() {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const token = paramToken || searchParams.get('token') || '';
  const [status, setStatus] = useState(token ? 'verifying' : 'idle'); // verifying | success | error | idle
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(location.state?.email || '');
  const [emailError, setEmailError] = useState('');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const verify = async () => {
      try {
        await authService.verifyEmail(token);
        if (active) {
          setStatus('success');
          setMessage('Your email has been verified. You can now sign in to FoxMeet.');
        }
      } catch (err) {
        if (active) {
          setStatus('error');
          setMessage(getApiErrorMessage(err, 'Verification link is invalid or expired.'));
        }
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    const err = validateEmail(email);
    if (err) {
      setEmailError(err);
      return;
    }
    setResending(true);
    try {
      await authService.resendVerification(email.trim());
      toast.success('Verification email sent! Please check your inbox.');
    } catch (apiErr) {
      toast.error(getApiErrorMessage(apiErr, 'Failed to resend verification email.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Email Verification"
      subtitle="Verify your email address to activate your FoxMeet account."
    >
      {status === 'verifying' && (
        <div className="py-10">
          <Spinner size="lg" label="Verifying your email token..." />
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-5 text-center py-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#22C55E]/15 text-[#22C55E]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <p className="text-sm text-[#F8FAFC]">{message}</p>
          <Link to="/login" className="fox-btn-primary w-full">
            Sign In to FoxMeet
          </Link>
        </div>
      )}

      {(status === 'error' || status === 'idle') && (
        <div className="space-y-5">
          {status === 'error' && (
            <div className="flex items-start gap-3 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#FCA5A5]">
              <ShieldAlert className="h-5 w-5 shrink-0 text-[#EF4444]" />
              <span>{message}</span>
            </div>
          )}

          {status === 'idle' && (
            <p className="text-sm text-[#94A3B8]">
              Didn&apos;t receive the verification link? Enter your email below to resend it.
            </p>
          )}

          <form onSubmit={handleResend} className="space-y-4">
            <Input
              label="Account Email"
              type="email"
              placeholder="you@example.com"
              icon={Mail}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError('');
              }}
              error={emailError}
            />
            <Button type="submit" loading={resending} className="w-full">
              Resend Verification Email
            </Button>
          </form>

          <p className="text-center text-sm text-[#94A3B8]">
            Already verified?{' '}
            <Link to="/login" className="font-semibold text-[#F97316] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      )}
    </AuthLayout>
  );
}

export default VerifyEmailPage;
