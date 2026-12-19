import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, ExternalLink, Link2, Plus, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import ENV from '@/config/env';
import { meetingService } from '@/services/meetingService';
import { extractMeetingCode } from '@/utils/validators';
import { formatDateTime } from '@/utils/formatters';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Button from '@/components/common/Button';
import CreateMeetingModal from '@/components/meetings/CreateMeetingModal';
import { EmptyState, ErrorBanner, Spinner } from '@/components/common/Feedback';

export function MeetingsPage() {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState([]);
  const [joinInput, setJoinInput] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMeetings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await meetingService.getMeetings();
      setMeetings(Array.isArray(data) ? data : data?.meetings || data?.items || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load meetings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings]);

  const handleJoin = (e) => {
    e.preventDefault();
    const code = extractMeetingCode(joinInput);
    if (!code) {
      toast.error('Please enter a valid meeting ID or URL.');
      return;
    }
    navigate(`/meetings/${encodeURIComponent(code)}`);
  };

  const copyInviteUrl = async (code) => {
    const url = `${ENV.APP_URL}/meetings/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Invitation link copied!');
    } catch {
      toast.error('Failed to copy link.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#F8FAFC]">Group Video Meetings</h2>
          <p className="text-sm text-[#94A3B8]">
            Create a WebRTC mesh meeting room or join using a meeting ID or invitation URL.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Meeting Room
        </Button>
      </div>

      {/* Join by ID or URL */}
      <form
        onSubmit={handleJoin}
        className="fox-card p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
          <input
            type="text"
            placeholder="Paste meeting ID or invitation link (e.g. fox-abc-123)"
            value={joinInput}
            onChange={(e) => setJoinInput(e.target.value)}
            className="fox-input pl-10"
          />
        </div>
        <Button type="submit">Join Meeting</Button>
      </form>

      <ErrorBanner message={error} onRetry={loadMeetings} />

      {loading ? (
        <div className="py-16">
          <Spinner size="lg" label="Loading meeting rooms..." />
        </div>
      ) : meetings.length === 0 ? (
        <EmptyState
          icon={Video}
          title="No meeting rooms yet"
          description="Create an instant FoxMeet conference room and share the invite link with your team."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Meeting Room
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {meetings.map((meeting) => {
            const code = meeting.meetingCode || meeting.code || meeting._id;
            const isEnded = meeting.status === 'ended';

            return (
              <div
                key={meeting._id || code}
                className="fox-card p-5 flex flex-col justify-between gap-4 hover:border-[#F97316]/50 transition"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-[#F8FAFC] line-clamp-1">
                      {meeting.title || 'FoxMeet Room'}
                    </h3>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        isEnded
                          ? 'bg-[#64748B]/20 text-[#94A3B8]'
                          : 'bg-[#22C55E]/15 text-[#22C55E]'
                      }`}
                    >
                      {meeting.status || 'active'}
                    </span>
                  </div>
                  {meeting.description && (
                    <p className="text-xs text-[#94A3B8] line-clamp-2">{meeting.description}</p>
                  )}
                  <p className="text-xs font-mono text-[#FB923C]">ID: {code}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {meeting.scheduledAt
                      ? `Scheduled: ${formatDateTime(meeting.scheduledAt)}`
                      : `Created: ${formatDateTime(meeting.createdAt)}`}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-[#2A374C]">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => copyInviteUrl(code)}
                    className="flex-1"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </Button>
                  <Button
                    size="sm"
                    disabled={isEnded}
                    onClick={() => navigate(`/meetings/${encodeURIComponent(code)}`)}
                    className="flex-1"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Join
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CreateMeetingModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={loadMeetings}
      />
    </div>
  );
}

export default MeetingsPage;
