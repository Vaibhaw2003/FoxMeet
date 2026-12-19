import { useCallback, useEffect, useState } from 'react';
import {
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Trash2,
  Video,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { callService } from '@/services/callService';
import { useAuthStore } from '@/store/useAuthStore';
import { useCall } from '@/hooks/useCall';
import { formatDateTime, formatDuration } from '@/utils/formatters';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Avatar from '@/components/common/Avatar';
import Button from '@/components/common/Button';
import { EmptyState, ErrorBanner, Spinner } from '@/components/common/Feedback';

const FILTERS = [
  { key: 'all', label: 'All Calls' },
  { key: 'incoming', label: 'Incoming' },
  { key: 'outgoing', label: 'Outgoing' },
  { key: 'missed', label: 'Missed' },
];

export function CallHistoryPage() {
  const currentUser = useAuthStore((s) => s.user);
  const myId = String(currentUser?._id || currentUser?.id || '');
  const { initiateCall } = useCall();

  const [calls, setCalls] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCalls = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await callService.getCallHistory();
      setCalls(Array.isArray(data) ? data : data?.calls || data?.items || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load call history.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCalls();
  }, [loadCalls]);

  const handleDeleteCall = async (callId) => {
    try {
      await callService.deleteCallLog(callId);
      setCalls((prev) => prev.filter((c) => (c._id || c.id) !== callId));
      toast.success('Call entry deleted');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to delete call log.'));
    }
  };

  const normalized = calls.map((call) => {
    const callerId = String(call.caller?._id || call.caller || '');
    const direction =
      call.direction || (callerId === myId ? 'outgoing' : 'incoming');
    const isMissed = call.status === 'missed' || call.status === 'rejected';
    const peer = direction === 'outgoing' ? call.receiver : call.caller;

    return {
      ...call,
      id: call._id || call.id,
      direction,
      isMissed,
      peer,
    };
  });

  const filtered = normalized.filter((call) => {
    if (filter === 'all') return true;
    if (filter === 'missed') return call.isMissed;
    return call.direction === filter && !call.isMissed;
  });

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#F8FAFC]">Call History</h2>
          <p className="text-sm text-[#94A3B8]">
            Review incoming, outgoing, and missed 1:1 WebRTC audio &amp; video calls.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-xl bg-[#151F30] border border-[#2A374C] p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filter === f.key
                  ? 'bg-[#F97316] text-white shadow-fox-glow'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadCalls} />

      {loading ? (
        <div className="py-16">
          <Spinner size="lg" label="Loading call history..." />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Phone}
          title="No call records found"
          description="Your audio and video call logs will appear here after your conversations."
        />
      ) : (
        <div className="fox-card divide-y divide-[#2A374C]/60 overflow-hidden">
          {filtered.map((call) => {
            const peerName = call.peer?.fullName || call.peer?.username || 'FoxMeet User';
            const callType = call.type || 'video';

            return (
              <div
                key={call.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 hover:bg-[#151F30]/60 transition"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar src={call.peer?.avatar} name={peerName} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-bold text-[#F8FAFC]">{peerName}</p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0B1120] border border-[#2A374C] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#94A3B8]">
                        {callType === 'audio' ? (
                          <Phone className="h-2.5 w-2.5" />
                        ) : (
                          <Video className="h-2.5 w-2.5 text-[#F97316]" />
                        )}
                        {callType}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
                      <span className="inline-flex items-center gap-1">
                        {call.isMissed ? (
                          <>
                            <PhoneMissed className="h-3.5 w-3.5 text-[#EF4444]" />
                            <span className="text-[#EF4444]">Missed</span>
                          </>
                        ) : call.direction === 'outgoing' ? (
                          <>
                            <PhoneOutgoing className="h-3.5 w-3.5 text-[#22C55E]" />
                            <span>Outgoing</span>
                          </>
                        ) : (
                          <>
                            <PhoneIncoming className="h-3.5 w-3.5 text-[#FB923C]" />
                            <span>Incoming</span>
                          </>
                        )}
                      </span>
                      <span>•</span>
                      <span>{formatDateTime(call.startedAt || call.createdAt)}</span>
                      {call.duration > 0 && (
                        <>
                          <span>•</span>
                          <span className="font-mono text-[#F8FAFC]">
                            {formatDuration(call.duration)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  {call.peer && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => initiateCall(call.peer, callType)}
                    >
                      {callType === 'audio' ? (
                        <Phone className="h-3.5 w-3.5 text-[#22C55E]" />
                      ) : (
                        <Video className="h-3.5 w-3.5 text-[#F97316]" />
                      )}
                      Call Again
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteCall(call.id)}
                    title="Delete entry"
                    className="rounded-xl p-2 text-[#94A3B8] hover:bg-[#EF4444]/10 hover:text-[#EF4444] transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default CallHistoryPage;
