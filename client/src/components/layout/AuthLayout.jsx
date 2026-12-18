import { ShieldCheck, Video, MessageSquare } from 'lucide-react';
import FoxLogo from '@/components/common/FoxLogo';

export function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen w-full bg-[#0B1120] text-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-[46%] flex-col justify-between bg-gradient-to-br from-[#151F30] via-[#0B1120] to-[#151F30] border-r border-[#2A374C] p-12 relative overflow-hidden">
        <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[#F97316]/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-[#FB923C]/10 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <FoxLogo size={48} showText showTagline />
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#F97316]/15 border border-[#F97316]/30 px-3.5 py-1 text-xs font-semibold text-[#FB923C]">
            🦊 Real-Time Communication Suite
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight leading-tight">
            Connect. <span className="text-[#F97316]">Talk.</span> Meet.
          </h1>
          <p className="text-base text-[#94A3B8] leading-relaxed">
            Seamless instant messaging, crystal-clear peer-to-peer WebRTC calling, and collaborative
            group meetings in one unified dark workspace.
          </p>

          <div className="grid gap-3 pt-2">
            {[
              {
                icon: MessageSquare,
                title: 'Instant Messaging',
                desc: 'Direct & group chats with reactions, replies, media, and read receipts.',
              },
              {
                icon: Video,
                title: 'Native WebRTC Calling',
                desc: 'Low-latency 1:1 and multi-participant meetings with screen sharing.',
              },
              {
                icon: ShieldCheck,
                title: 'JWT Secured',
                desc: 'End-to-end authenticated signaling and verified user sessions.',
              },
            ].map(({ icon: Icon, title: itemTitle, desc }) => (
              <div
                key={itemTitle}
                className="flex items-start gap-3 rounded-2xl bg-[#1E293B]/60 border border-[#2A374C]/80 p-3.5"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F97316]/15 text-[#F97316]">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">{itemTitle}</p>
                  <p className="text-xs text-[#94A3B8] mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-[#64748B]">
          © {new Date().getFullYear()} FoxMeet. Built for fast, private team communication.
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex justify-center">
            <FoxLogo size={42} showText showTagline />
          </div>

          <div className="rounded-3xl bg-[#151F30] border border-[#2A374C] p-6 sm:p-8 shadow-fox-card">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-[#F8FAFC]">{title}</h2>
              {subtitle && <p className="mt-1 text-sm text-[#94A3B8]">{subtitle}</p>}
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthLayout;
