export function FoxLogo({ size = 38, showText = true, showTagline = false, className = '' }) {
  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <div
        className="relative flex items-center justify-center rounded-2xl bg-[#151F30] border border-[#F97316]/30 shadow-fox-glow shrink-0"
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-4/5 h-4/5">
          <path d="M14 14L25 23L32 20L39 23L50 14L52 34L32 52L12 34L14 14Z" fill="#F97316" />
          <path d="M18 19L24 24L18 31L18 19Z" fill="#0B1120" />
          <path d="M46 19L40 24L46 31L46 19Z" fill="#0B1120" />
          <path d="M22 36L32 52L42 36L32 41L22 36Z" fill="#F8FAFC" />
          <circle cx="25" cy="31" r="2.5" fill="#0B1120" />
          <circle cx="39" cy="31" r="2.5" fill="#0B1120" />
          <path d="M29 43L32 47L35 43H29Z" fill="#0B1120" />
        </svg>
      </div>
      {showText && (
        <div className="flex flex-col leading-tight">
          <span className="text-lg font-extrabold tracking-tight text-[#F8FAFC]">
            Fox<span className="text-[#F97316]">Meet</span>
          </span>
          {showTagline && (
            <span className="text-[11px] font-medium tracking-wide text-[#94A3B8]">
              Connect. Talk. Meet.
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default FoxLogo;
