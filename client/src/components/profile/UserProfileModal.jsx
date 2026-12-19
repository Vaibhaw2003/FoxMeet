import { useState } from 'react';
import { Flag, MessageSquare, Phone, ShieldBan, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import { userService } from '@/services/userService';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Avatar from '@/components/common/Avatar';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';

export function UserProfileModal({
  user,
  isOpen,
  onClose,
  isOnline = false,
  onStartChat,
  onStartCall,
}) {
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!user) return null;
  const userId = user._id || user.id;

  const handleBlock = async () => {
    setSubmitting(true);
    try {
      await userService.blockUser(userId);
      toast.success(`${user.fullName || user.username} has been blocked.`);
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to block user.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    if (!reportReason.trim()) {
      toast.error('Please describe the reason for reporting.');
      return;
    }
    setSubmitting(true);
    try {
      await userService.reportUser(userId, { reason: reportReason.trim() });
      toast.success('Report submitted to FoxMeet moderators.');
      setReporting(false);
      setReportReason('');
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to submit report.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="User Profile">
      <div className="space-y-5">
        <div className="flex flex-col items-center text-center gap-3">
          <Avatar
            src={user.avatar}
            name={user.fullName || user.username}
            size="xl"
            online={isOnline}
          />
          <div>
            <h3 className="text-lg font-bold text-[#F8FAFC]">{user.fullName}</h3>
            <p className="text-xs text-[#94A3B8]">@{user.username}</p>
            {user.bio && <p className="mt-2 text-xs text-[#94A3B8] max-w-xs">{user.bio}</p>}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Button variant="secondary" size="sm" onClick={() => onStartChat?.(user)}>
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onStartCall?.(user, 'audio')}>
            <Phone className="h-3.5 w-3.5 text-[#22C55E]" />
            Audio
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onStartCall?.(user, 'video')}>
            <Video className="h-3.5 w-3.5 text-[#F97316]" />
            Video
          </Button>
        </div>

        {reporting ? (
          <form onSubmit={handleReport} className="space-y-3 pt-2 border-t border-[#2A374C]">
            <textarea
              rows={3}
              placeholder="Explain why you are reporting this account..."
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="fox-input resize-none"
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setReporting(false)}>
                Cancel
              </Button>
              <Button size="sm" variant="danger" type="submit" loading={submitting}>
                Submit Report
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#2A374C]">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setReporting(true)}
              className="text-[#F59E0B]"
            >
              <Flag className="h-3.5 w-3.5" />
              Report User
            </Button>
            <Button
              size="sm"
              variant="danger"
              loading={submitting}
              onClick={handleBlock}
            >
              <ShieldBan className="h-3.5 w-3.5" />
              Block User
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default UserProfileModal;
