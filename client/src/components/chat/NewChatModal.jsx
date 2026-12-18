import { useEffect, useState } from 'react';
import { Check, Search, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useDebounce } from '@/hooks/useDebounce';
import { userService } from '@/services/userService';
import { conversationService } from '@/services/conversationService';
import { useChatStore } from '@/store/useChatStore';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Modal from '@/components/common/Modal';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import Avatar from '@/components/common/Avatar';
import { Spinner } from '@/components/common/Feedback';

export function NewChatModal({ isOpen, onClose, onSelectConversation }) {
  const upsertConversation = useChatStore((s) => s.upsertConversation);

  const [mode, setMode] = useState('direct'); // direct | group
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const [groupName, setGroupName] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const fetchUsers = async () => {
      setSearching(true);
      try {
        const data = await userService.searchUsers(debouncedQuery.trim());
        const users = Array.isArray(data) ? data : data?.users || [];
        if (active) setResults(users);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    };
    fetchUsers();
    return () => {
      active = false;
    };
  }, [debouncedQuery, isOpen]);

  const handleStartDirect = async (targetUser) => {
    setCreating(true);
    try {
      const data = await conversationService.createDirectConversation(
        targetUser._id || targetUser.id
      );
      const conversation = data?.conversation || data;
      upsertConversation(conversation);
      onSelectConversation(conversation._id);
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to start conversation.'));
    } finally {
      setCreating(false);
    }
  };

  const toggleGroupUser = (user) => {
    const id = user._id || user.id;
    setSelectedUsers((prev) =>
      prev.some((u) => (u._id || u.id) === id)
        ? prev.filter((u) => (u._id || u.id) !== id)
        : [...prev, user]
    );
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) {
      toast.error('Please enter a group name.');
      return;
    }
    if (selectedUsers.length < 2) {
      toast.error('Select at least 2 participants for a group chat.');
      return;
    }

    setCreating(true);
    try {
      const data = await conversationService.createGroupConversation({
        name: groupName.trim(),
        participantIds: selectedUsers.map((u) => u._id || u.id),
      });
      const conversation = data?.conversation || data;
      upsertConversation(conversation);
      onSelectConversation(conversation._id);
      toast.success(`Group "${groupName.trim()}" created`);
      setGroupName('');
      setSelectedUsers([]);
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create group chat.'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Start a Conversation"
      subtitle="Message a contact directly or create a new group chat."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0B1120] p-1 border border-[#2A374C]">
          <button
            type="button"
            onClick={() => setMode('direct')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'direct'
                ? 'bg-[#F97316] text-white'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Direct Message
          </button>
          <button
            type="button"
            onClick={() => setMode('group')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'group'
                ? 'bg-[#F97316] text-white'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Group Chat
          </button>
        </div>

        {mode === 'group' && (
          <Input
            label="Group Name"
            placeholder="e.g. Engineering Standup"
            icon={Users}
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
          />
        )}

        <Input
          placeholder="Search users by name, username, or email..."
          icon={Search}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        {mode === 'group' && selectedUsers.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selectedUsers.map((u) => (
              <button
                key={u._id || u.id}
                type="button"
                onClick={() => toggleGroupUser(u)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F97316]/20 border border-[#F97316]/40 px-3 py-1 text-xs font-medium text-[#FB923C]"
              >
                {u.fullName || u.username}
                <span>×</span>
              </button>
            ))}
          </div>
        )}

        <div className="max-h-64 overflow-y-auto divide-y divide-[#2A374C]/60 rounded-xl border border-[#2A374C] bg-[#0B1120]/50">
          {searching ? (
            <div className="py-8">
              <Spinner size="sm" label="Searching users..." />
            </div>
          ) : results.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#94A3B8]">
              No matching users found.
            </p>
          ) : (
            results.map((u) => {
              const id = u._id || u.id;
              const isSelected = selectedUsers.some((s) => (s._id || s.id) === id);
              return (
                <button
                  key={id}
                  type="button"
                  disabled={creating}
                  onClick={() => (mode === 'direct' ? handleStartDirect(u) : toggleGroupUser(u))}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#1E293B] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={u.avatar} name={u.fullName || u.username} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#F8FAFC]">{u.fullName}</p>
                      <p className="truncate text-xs text-[#94A3B8]">@{u.username}</p>
                    </div>
                  </div>
                  {mode === 'group' && (
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                        isSelected
                          ? 'bg-[#F97316] border-[#F97316] text-white'
                          : 'border-[#2A374C]'
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {mode === 'group' && (
          <Button
            onClick={handleCreateGroup}
            loading={creating}
            disabled={!groupName.trim() || selectedUsers.length < 2}
            className="w-full"
          >
            Create Group ({selectedUsers.length} selected)
          </Button>
        )}
      </div>
    </Modal>
  );
}

export default NewChatModal;
