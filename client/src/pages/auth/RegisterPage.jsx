import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AtSign, Camera, Lock, Mail, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/useAuthStore';
import {
  validateEmail,
  validateFullName,
  validatePassword,
  validateUsername,
} from '@/utils/validators';
import AuthLayout from '@/components/layout/AuthLayout';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import { ErrorBanner } from '@/components/common/Feedback';

export function RegisterPage() {
  const navigate = useNavigate();
  const { register, isLoading } = useAuthStore();

  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
    if (submitError) setSubmitError('');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file for your profile picture.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Profile picture must be under 5 MB.');
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const nextErrors = {
      fullName: validateFullName(form.fullName),
      username: validateUsername(form.username),
      email: validateEmail(form.email),
      password: validatePassword(form.password),
      confirmPassword:
        form.confirmPassword !== form.password ? 'Passwords do not match.' : '',
    };

    if (Object.values(nextErrors).some(Boolean)) {
      setErrors(nextErrors);
      return;
    }

    const payload = new FormData();
    payload.append('fullName', form.fullName.trim());
    payload.append('username', form.username.trim().toLowerCase());
    payload.append('email', form.email.trim().toLowerCase());
    payload.append('password', form.password);
    payload.append('confirmPassword', form.confirmPassword);
    if (avatarFile) {
      payload.append('avatar', avatarFile);
    }

    try {
      const result = await register(payload);
      if (result?.accessToken || result?.token) {
        toast.success('Account created! Welcome to FoxMeet.');
        navigate('/dashboard', { replace: true });
      } else {
        toast.success('Registration successful! Please verify your email.');
        navigate('/verify-email', { state: { email: form.email.trim() } });
      }
    } catch (err) {
      setSubmitError(err.message);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join FoxMeet to chat, call, and host group meetings."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <ErrorBanner message={submitError} />

        {/* Profile picture picker */}
        <div className="flex items-center gap-4 pb-1">
          <label className="relative cursor-pointer group">
            <div className="h-16 w-16 rounded-full bg-[#1E293B] border-2 border-dashed border-[#2A374C] group-hover:border-[#F97316] flex items-center justify-center overflow-hidden transition-colors">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar preview" className="h-full w-full object-cover" />
              ) : (
                <Camera className="h-6 w-6 text-[#94A3B8] group-hover:text-[#F97316]" />
              )}
            </div>
            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          </label>
          <div>
            <p className="text-sm font-semibold text-[#F8FAFC]">Profile Picture</p>
            <p className="text-xs text-[#94A3B8]">Optional PNG/JPG up to 5 MB</p>
          </div>
        </div>

        <Input
          label="Full Name"
          name="fullName"
          placeholder="Alex Mercer"
          icon={User}
          value={form.fullName}
          onChange={handleChange}
          error={errors.fullName}
        />

        <Input
          label="Username"
          name="username"
          placeholder="alex_mercer"
          icon={AtSign}
          value={form.username}
          onChange={handleChange}
          error={errors.username}
        />

        <Input
          label="Email Address"
          name="email"
          type="email"
          placeholder="alex@example.com"
          icon={Mail}
          value={form.email}
          onChange={handleChange}
          error={errors.email}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Password"
            name="password"
            type="password"
            placeholder="8+ chars, 1 upper, 1 num"
            icon={Lock}
            value={form.password}
            onChange={handleChange}
            error={errors.password}
          />
          <Input
            label="Confirm Password"
            name="confirmPassword"
            type="password"
            placeholder="Repeat password"
            icon={Lock}
            value={form.confirmPassword}
            onChange={handleChange}
            error={errors.confirmPassword}
          />
        </div>

        <Button type="submit" loading={isLoading} className="w-full py-3">
          Create Account
        </Button>

        <p className="text-center text-sm text-[#94A3B8] pt-1">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#F97316] hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export default RegisterPage;
