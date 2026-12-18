import { AlertTriangle, RefreshCw } from 'lucide-react';
import FoxLogo from './FoxLogo';
import Button from './Button';

export function Spinner({ size = 'md', label }) {
  const dims =
    size === 'sm' ? 'h-5 w-5 border-2' : size === 'lg' ? 'h-10 w-10 border-[3px]' : 'h-7 w-7 border-2';

  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className={`${dims} rounded-full border-[#2A374C] border-t-[#F97316] animate-spin`} />
      {label && <p className="text-sm text-[#94A3B8]">{label}</p>}
    </div>
  );
}

export function FullPageLoader({ message = 'Loading FoxMeet...' }) {
  return (
    <div className="min-h-screen w-full bg-[#0B1120] flex flex-col items-center justify-center gap-5 p-6">
      <FoxLogo size={54} showText showTagline />
      <Spinner size="md" label={message} />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-[#2A374C] bg-[#151F30]/40">
      {Icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1E293B] border border-[#2A374C] text-[#F97316]">
          <Icon className="h-7 w-7" />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#F8FAFC]">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-[#94A3B8]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]">
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button variant="ghost" size="sm" onClick={onRetry} className="text-[#FCA5A5] hover:text-white">
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      )}
    </div>
  );
}
