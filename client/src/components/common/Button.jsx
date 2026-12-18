import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-[#F97316] text-white hover:bg-[#EA580C] shadow-fox-glow disabled:shadow-none',
  secondary:
    'bg-[#1E293B] text-[#F8FAFC] border border-[#2A374C] hover:bg-[#273549] hover:border-[#3A4B66]',
  ghost:
    'bg-transparent text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC]',
  danger:
    'bg-[#EF4444] text-white hover:bg-[#DC2626]',
  success:
    'bg-[#22C55E] text-white hover:bg-[#16A34A]',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs rounded-lg',
  md: 'px-4 py-2.5 text-sm rounded-xl',
  lg: 'px-5 py-3 text-base rounded-xl',
  icon: 'p-2.5 rounded-xl',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export default Button;
