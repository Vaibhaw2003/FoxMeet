import { useState } from 'react';
import { getInitials } from '@/utils/formatters';

const SIZE_CLASSES = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-xl',
  '2xl': 'h-24 w-24 text-2xl',
};

const DOT_SIZES = {
  xs: 'h-2 w-2 border',
  sm: 'h-2.5 w-2.5 border-2',
  md: 'h-3 w-3 border-2',
  lg: 'h-3.5 w-3.5 border-2',
  xl: 'h-4 w-4 border-2',
  '2xl': 'h-4 w-4 border-2',
};

export function Avatar({
  src,
  name = '',
  size = 'md',
  online,
  className = '',
  isGroup = false,
}) {
  const [imgError, setImgError] = useState(false);
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const dotSize = DOT_SIZES[size] || DOT_SIZES.md;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {src && !imgError ? (
        <img
          src={src}
          alt={name || 'User avatar'}
          onError={() => setImgError(true)}
          className={`${sizeClass} rounded-full object-cover bg-[#1E293B] border border-[#2A374C]`}
        />
      ) : (
        <div
          className={`${sizeClass} rounded-full flex items-center justify-center font-bold border border-[#2A374C] ${
            isGroup
              ? 'bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white'
              : 'bg-gradient-to-br from-[#1E293B] to-[#0B1120] text-[#FB923C]'
          }`}
        >
          {getInitials(name)}
        </div>
      )}

      {typeof online === 'boolean' && (
        <span
          title={online ? 'Online' : 'Offline'}
          className={`absolute bottom-0 right-0 rounded-full border-[#0B1120] ${dotSize} ${
            online ? 'bg-[#22C55E]' : 'bg-[#64748B]'
          }`}
        />
      )}
    </div>
  );
}

export default Avatar;
