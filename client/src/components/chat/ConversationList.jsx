import { useState } from 'react';
import { MessageSquarePlus, Search } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useChatStore } from '@/store/useChatStore';
import { formatRelativeDate } from '@/utils/formatters';
import Avatar from '@/components/common/Avatar';
import { Spinner } from '@/components/common/Feedback';

export function getConversationMeta(conversation, currentUserId, onlineUsers = []) {
  if (!conversation) return { name: 'Chat', avatar: null, isOnline: false, peer: null };
  if (conversation.isGroup || conversation.type === 'group') {
    return {
      name: conversation.name || 'Group Chat',
      avatar: conversation.avatar,
      isOnline: false,
      isGroup: true,
      peer: null,
    };
  }

  const participants = conversation.participants || [];
  const peer =
    participants.find((p) => String(p._id || p.id) !== String(currentUserId)) ||
    participants[0] ||
    {};
  const peerId = String(peer._id || peer.id || '');
  return {
    name: peer.fullName || peer.username || 'FoxMeet User',
    avatar: peer.avatar,
    isOnline: onlineUsers.includes(peerId),
    isGroup: false,
    peer,
  };
}

export function ConversationList({ onSelectConversation, onOpenNewChat }) {
  const currentUser = useAuthStore((s) => s.user);
  const myId = currentUser?._id || currentUser?.id;
  const {
    conversations,
    activeConversationId,
    onlineUsers,
    typingUsers,
    loadingConversations,
  } = useChatStore();

  const [searchTerm, setSearchTerm] = useState('');

  const filtered = conversations.filter((conv) => {
    if (!searchTerm.trim()) return true;
    const meta = getConversationMeta(conv, myId, onlineUsers);
    return meta.name.toLowerCase().includes(searchTerm.toLowerCase());
  });

  return (
    <div className="flex h-full flex-col bg-[#151F30] border-r border-[#2A374C]">
      {/* Header */}
      <div className="p-4 border-b border-[#2A374C] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#F8FAFC]">Chats</h2>
          <button
            type="button"
            onClick={onOpenNewChat}
            title="New conversation"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F97316] text-white shadow-fox-glow hover:bg-[#EA580C] transition"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="fox-input pl-9 py-2 text-xs"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#2A374C]/40">
        {loadingConversations && conversations.length === 0 ? (
          <div className="py-12">
            <Spinner size="sm" label="Loading chats..." />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-[#94A3B8]">
              {searchTerm ? 'No conversations match your search.' : 'No conversations yet.'}
            </p>
            {!searchTerm && (
              <button
                type="button"
                onClick={onOpenNewChat}
                className="text-xs font-semibold text-[#F97316] hover:underline"
              >
                Start your first chat
              </button>
            )}
          </div>
        ) : (
          filtered.map((conv) => {
            const meta = getConversationMeta(conv, myId, onlineUsers);
            const isActive = conv._id === activeConversationId;
            const typingList = typingUsers[conv._id] || [];
            const lastText = conv.lastMessage?.isDeleted
              ? 'Message deleted'
              : conv.lastMessage?.content ||
                (conv.lastMessage?.attachments?.length ? '📎 Attachment' : 'No messages yet');

            return (
              <button
                key={conv._id}
                type="button"
                onClick={() => onSelectConversation(conv._id)}
                className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition ${
                  isActive
                    ? 'bg-[#1E293B] border-l-4 border-l-[#F97316]'
                    : 'hover:bg-[#1E293B]/60'
                }`}
              >
                <Avatar
                  src={meta.avatar}
                  name={meta.name}
                  size="md"
                  isGroup={meta.isGroup}
                  online={meta.isGroup ? undefined : meta.isOnline}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-[#F8FAFC]">{meta.name}</p>
                    <span className="shrink-0 text-[11px] text-[#94A3B8]">
                      {formatRelativeDate(conv.lastMessage?.createdAt || conv.updatedAt)}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p
                      className={`truncate text-xs ${
                        typingList.length > 0 ? 'text-[#22C55E] font-medium' : 'text-[#94A3B8]'
                      }`}
                    >
                      {typingList.length > 0 ? 'typing...' : lastText}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="shrink-0 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F97316] px-1.5 text-[10px] font-bold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export default ConversationList;
