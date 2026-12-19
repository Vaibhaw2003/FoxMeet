import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import { meetingService } from '@/services/meetingService';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Modal from '@/components/common/Modal';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';

export function CreateMeetingModal({ isOpen, onClose, defaultScheduled = false, onCreated }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isScheduled, setIsScheduled] = useState(defaultScheduled);
  const [scheduledAt, setScheduledAt] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please enter a meeting title.');
      return;
    }
    if (isScheduled && !scheduledAt) {
      toast.error('Please select a date and time for your scheduled meeting.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        type: isScheduled ? 'scheduled' : 'instant',
        ...(isScheduled ? { scheduledAt: new Date(scheduledAt).toISOString() } : {}),
      };
      const res = await meetingService.createMeeting(payload);
      const meeting = res?.meeting || res;
      const code = meeting?.meetingCode || meeting?.code || meeting?._id;

      toast.success(isScheduled ? 'Meeting scheduled!' : 'Meeting room ready!');
      onCreated?.(meeting);
      setTitle('');
      setDescription('');
      setScheduledAt('');
      onClose();

      if (!isScheduled && code) {
        navigate(`/meetings/${code}`);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create meeting.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isScheduled ? 'Schedule a Meeting' : 'Create FoxMeet Room'}
      subtitle="Invite your team with a unique FoxMeet link and start collaborating."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0B1120] p-1 border border-[#2A374C]">
          <button
            type="button"
            onClick={() => setIsScheduled(false)}
            className={`inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
              !isScheduled ? 'bg-[#F97316] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            Instant Room
          </button>
          <button
            type="button"
            onClick={() => setIsScheduled(true)}
            className={`inline-flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition ${
              isScheduled ? 'bg-[#F97316] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Schedule Later
          </button>
        </div>

        <Input
          label="Meeting Title"
          placeholder="e.g. Product Design Sync"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
            Agenda / Description (optional)
          </label>
          <textarea
            rows={3}
            placeholder="Share meeting agenda or notes..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="fox-input resize-none"
          />
        </div>

        {isScheduled && (
          <Input
            label="Date & Time"
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
          />
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            {isScheduled ? 'Schedule Meeting' : 'Launch Meeting'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default CreateMeetingModal;
