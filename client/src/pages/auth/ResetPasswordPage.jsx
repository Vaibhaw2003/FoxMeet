import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { authService } from '@/services/authService';
import { validatePassword } from '@/utils/validators';
import { getApiErrorMessage } from '@/utils/errorHandler';
import AuthLayout from '@/components/layout/AuthLayout';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import { ErrorBanner } from '@/components/common/Feedback';

export function ResetPasswordPage() {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialToken = paramToken || searchParams.get('token') || '';
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {
      token: token.trim() ? '' : 'Reset token is required.',
      password: validatePassword(password),
      confirmPassword: confirmPassword !== password ? 'Passwords do not match.' : '',
    };

    if (Object.values(nextErrors).some(Boolean)) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    setSubmitError('');
    try {
      await authService.resetPassword({
        token: token.trim(),
        password,
        confirmPassword,
      });
      setDone(true);
      toast.success('Password updated successfully!');
    } catch (err) {
      setSubmitError(getApiErrorMessage(err, 'Invalid or expired reset token.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password for your FoxMeet account."
    >
      {done ? (
        <div className="space-y-5 text-center py-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#22C55E]/15 text-[#22C55E]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#F8FAFC]">Password Reset Complete</h3>
            <p className="mt-1 text-sm text-[#94A3B8]">
              You can now sign in with your new credentials.
            </p>
          </div>
          <Button onClick={() => navigate('/login')} className="w-full">
            Continue to Login
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <ErrorBanner message={submitError} />

          {!initialToken && (
            <Input
              label="Reset Token"
              name="token"
              placeholder="Paste token from email"
              icon={KeyRound}
              value={token}
              onChange={(e) => {
                setToken(e.target.value);
                setErrors((p) => ({ ...p, token: '' }));
              }}
              error={errors.token}
            />
          )}

          <Input
            label="New Password"
            name="password"
            type="password"
            placeholder="8+ chars, 1 upper, 1 number"
            icon={Lock}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrors((p) => ({ ...p, password: '' }));
            }}
            error={errors.password}
          />

          <Input
            label="Confirm New Password"
            name="confirmPassword"
            type="password"
            placeholder="Repeat new password"
            icon={Lock}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setErrors((p) => ({ ...p, confirmPassword: '' }));
            }}
            error={errors.confirmPassword}
          />

          <Button type="submit" loading={loading} className="w-full py-3">
            Reset Password
          </Button>

          <p className="text-center text-sm text-[#94A3B8] pt-1">
            <Link to="/login" className="text-[#FB923C] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}

export default ResetPasswordPage;
