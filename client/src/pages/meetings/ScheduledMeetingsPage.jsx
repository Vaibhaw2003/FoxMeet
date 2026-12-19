import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Copy, Play, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import ENV from '@/config/env';
import { meetingService } from '@/services/meetingService';
import { formatDateTime } from '@/utils/formatters';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Button from '@/components/common/Button';
import CreateMeetingModal from '@/components/meetings/CreateMeetingModal';
import { EmptyState, ErrorBanner, Spinner } from '@/components/common/Feedback';

export function ScheduledMeetingsPage() {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const loadScheduled = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await meetingService.getScheduledMeetings();
      setMeetings(Array.isArray(data) ? data : data?.meetings || data?.items || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load scheduled meetings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScheduled();
  }, [loadScheduled]);

  const handleDelete = async (meetingId) => {
    try {
      await meetingService.deleteMeeting(meetingId);
      setMeetings((prev) => prev.filter((m) => (m._id || m.id) !== meetingId));
      toast.success('Scheduled meeting cancelled');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to cancel meeting.'));
    }
  };

  const copyLink = async (code) => {
    try {
      await navigator.clipboard.writeText(`${ENV.APP_URL}/meetings/${code}`);
      toast.success('Meeting invite URL copied!');
    } catch {
      toast.error('Copy failed.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#F8FAFC]">Scheduled Meetings</h2>
          <p className="text-sm text-[#94A3B8]">
            View upcoming team conferences, copy invite links, or start early.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Schedule Meeting
        </Button>
      </div>

      <ErrorBanner message={error} onRetry={loadScheduled} />

      {loading ? (
        <div className="py-16">
          <Spinner size="lg" label="Loading schedule..." />
        </div>
      ) : meetings.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No scheduled meetings"
          description="Plan upcoming team standups or client demos and share invite URLs ahead of time."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Schedule a Meeting
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {meetings.map((meeting) => {
            const id = meeting._id || meeting.id;
            const code = meeting.meetingCode || meeting.code || id;

            return (
              <div
                key={id}
                className="fox-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F97316]/15 text-[#F97316]">
                      <Calendar className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-[#F8FAFC]">{meeting.title}</h3>
                      <p className="text-xs text-[#FB923C]">
                        {formatDateTime(meeting.scheduledAt || meeting.createdAt)}
                      </p>
                    </div>
                  </div>
                  {meeting.description && (
                    <p className="text-xs text-[#94A3B8] pl-11">{meeting.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => copyLink(code)}>
                    <Copy className="h-3.5 w-3.5" />
                    Invite URL
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => navigate(`/meetings/${encodeURIComponent(code)}`)}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Start / Join
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDelete(id)}
                    title="Cancel meeting"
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

      <CreateMeetingModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        defaultScheduled
        onCreated={loadScheduled}
      />
    </div>
  );
}

export default ScheduledMeetingsPage;
