import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Image as ImageIcon,
  MessageSquare,
  Paperclip,
  Phone,
  Search,
  Send,
  Smile,
  Video,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import ENV from '@/config/env';
import { SOCKET_EVENTS } from '@/config/constants';
import { useAuthStore } from '@/store/useAuthStore';
import { useChatStore } from '@/store/useChatStore';
import { useSocket } from '@/hooks/useSocket';
import { useCall } from '@/hooks/useCall';
import { useDebounce } from '@/hooks/useDebounce';
import { conversationService } from '@/services/conversationService';
import { messageService } from '@/services/messageService';
import { uploadService } from '@/services/uploadService';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Avatar from '@/components/common/Avatar';
import Modal from '@/components/common/Modal';
import { Spinner } from '@/components/common/Feedback';
import { getConversationMeta } from './ConversationList';
import MessageBubble from './MessageBubble';
import EmojiPicker from './EmojiPicker';
import UserProfileModal from '@/components/profile/UserProfileModal';

export function ChatWindow({ conversation, onBackMobile }) {
  const currentUser = useAuthStore((s) => s.user);
  const myId = String(currentUser?._id || currentUser?.id || '');
  const { emit } = useSocket();
  const { initiateCall } = useCall();

  const {
    messagesByConversation,
    typingUsers,
    onlineUsers,
    replyingTo,
    editingMessage,
    loadingMessages,
    fetchMessages,
    appendMessage,
    updateMessageInStore,
    removeMessageFromStore,
    setReplyingTo,
    setEditingMessage,
    clearComposerMode,
    markConversationReadLocally,
  } = useChatStore();

  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [previewImageUrl, setPreviewImageUrl] = useState('');
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const debouncedSearch = useDebounce(searchQuery, 350);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const imageInputRef = useRef(null);
  const docInputRef = useRef(null);

  const conversationId = conversation?._id;
  const messages = messagesByConversation[conversationId] || [];
  const meta = getConversationMeta(conversation, myId, onlineUsers);
  const activeTyping = typingUsers[conversationId] || [];

  // Join chat room and load history
  useEffect(() => {
    if (!conversationId) return undefined;

    emit(SOCKET_EVENTS.CHAT_JOIN, { conversationId });
    fetchMessages(conversationId);
    markConversationReadLocally(conversationId);
    conversationService.markAsRead(conversationId).catch(() => {});
    emit(SOCKET_EVENTS.MESSAGE_READ, { conversationId });

    return () => {
      emit(SOCKET_EVENTS.CHAT_LEAVE, { conversationId });
    };
  }, [conversationId, emit, fetchMessages, markConversationReadLocally]);

  // Populate text when editing a message
  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.content || '');
    }
  }, [editingMessage]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, conversationId]);

  // In-chat search
  useEffect(() => {
    if (!showSearch || !debouncedSearch.trim() || !conversationId) {
      setSearchResults(null);
      return;
    }
    let active = true;
    messageService
      .searchMessages(conversationId, debouncedSearch.trim())
      .then((data) => {
        if (active) {
          setSearchResults(Array.isArray(data) ? data : data?.messages || []);
        }
      })
      .catch(() => {
        if (active) setSearchResults([]);
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, showSearch, conversationId]);

  const handleTypingChange = (val) => {
    setText(val);
    if (!conversationId) return;

    emit(SOCKET_EVENTS.TYPING_START, { conversationId });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emit(SOCKET_EVENTS.TYPING_STOP, { conversationId });
    }, 1500);
  };

  const handleFileUpload = async (e, fileType) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > ENV.MAX_UPLOAD_MB * 1024 * 1024) {
      toast.error(`File exceeds ${ENV.MAX_UPLOAD_MB} MB limit.`);
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      const uploaded = await uploadService.uploadFile(file, fileType, setUploadProgress);
      const attachment = {
        url: uploaded?.url || uploaded?.fileUrl,
        name: uploaded?.name || file.name,
        size: uploaded?.size || file.size,
        mimeType: uploaded?.mimeType || file.type,
        type: fileType,
      };
      setPendingAttachments((prev) => [...prev, attachment]);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to upload file.'));
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed && pendingAttachments.length === 0) return;

    if (editingMessage) {
      try {
        const updated = await messageService.editMessage(editingMessage._id, trimmed);
        updateMessageInStore(conversationId, editingMessage._id, {
          ...(updated?.message || updated),
          content: trimmed,
          isEdited: true,
        });
        emit(SOCKET_EVENTS.MESSAGE_EDIT, {
          conversationId,
          messageId: editingMessage._id,
          content: trimmed,
        });
        clearComposerMode();
        setText('');
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to edit message.'));
      }
      return;
    }

    const tempId = `temp_${Date.now()}`;
    const payload = {
      content: trimmed,
      attachments: pendingAttachments,
      replyTo: replyingTo?._id || undefined,
      tempId,
    };

    // Optimistic append
    appendMessage(conversationId, {
      ...payload,
      _id: tempId,
      conversationId,
      sender: currentUser,
      replyTo: replyingTo || null,
      status: 'sent',
      createdAt: new Date().toISOString(),
    });

    setText('');
    setPendingAttachments([]);
    clearComposerMode();
    emit(SOCKET_EVENTS.TYPING_STOP, { conversationId });

    try {
      const saved = await messageService.sendMessage(conversationId, payload);
      const savedMsg = saved?.message || saved;
      if (savedMsg?._id) {
        appendMessage(conversationId, { ...savedMsg, tempId });
      }
      emit(SOCKET_EVENTS.MESSAGE_SEND, {
        conversationId,
        message: savedMsg || payload,
      });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Message failed to send.'));
    }
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      await messageService.deleteMessage(messageId, true);
      removeMessageFromStore(conversationId, messageId, true);
      emit(SOCKET_EVENTS.MESSAGE_DELETE, { conversationId, messageId });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not delete message.'));
    }
  };

  const handleReactMessage = async (messageId, emoji) => {
    try {
      const res = await messageService.reactToMessage(messageId, emoji);
      const reactions = res?.reactions || res?.message?.reactions;
      if (reactions) {
        updateMessageInStore(conversationId, messageId, { reactions });
      }
      emit(SOCKET_EVENTS.MESSAGE_REACT, { conversationId, messageId, emoji });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to react to message.'));
    }
  };

  if (!conversation) {
    return (
      <div className="hidden md:flex flex-1 flex-col items-center justify-center bg-[#0B1120] p-8 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[#151F30] border border-[#2A374C] text-[#F97316] shadow-fox-glow mb-5">
          <MessageSquare className="h-9 w-9" />
        </div>
        <h3 className="text-xl font-bold text-[#F8FAFC]">FoxMeet Messaging</h3>
        <p className="mt-2 max-w-sm text-sm text-[#94A3B8]">
          Select a conversation from the left or start a new chat to exchange messages, share
          documents, or launch a WebRTC call.
        </p>
      </div>
    );
  }

  const displayedMessages = searchResults !== null ? searchResults : messages;

  return (
    <div className="flex flex-1 flex-col h-full bg-[#0B1120] min-w-0">
      {/* Chat Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#2A374C] bg-[#151F30]/90 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Back to conversations"
              className="md:hidden rounded-xl p-1.5 text-[#94A3B8] hover:bg-[#1E293B] hover:text-white"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            disabled={meta.isGroup}
            onClick={() => !meta.isGroup && meta.peer && setProfileModalOpen(true)}
            className={`flex items-center gap-3 min-w-0 text-left ${
              !meta.isGroup ? 'hover:opacity-90 cursor-pointer' : 'cursor-default'
            }`}
          >
            <Avatar
              src={meta.avatar}
              name={meta.name}
              size="md"
              isGroup={meta.isGroup}
              online={meta.isGroup ? undefined : meta.isOnline}
            />
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-[#F8FAFC]">{meta.name}</h3>
              <p className="truncate text-xs text-[#94A3B8]">
                {activeTyping.length > 0 ? (
                  <span className="text-[#22C55E] font-medium">typing...</span>
                ) : meta.isGroup ? (
                  `${conversation.participants?.length || 0} members`
                ) : meta.isOnline ? (
                  'Online'
                ) : (
                  'Offline'
                )}
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {!meta.isGroup && meta.peer && (
            <>
              <button
                type="button"
                onClick={() => initiateCall(meta.peer, 'audio', conversationId)}
                title="Voice call"
                className="rounded-xl p-2.5 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F97316] transition"
              >
                <Phone className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => initiateCall(meta.peer, 'video', conversationId)}
                title="Video call"
                className="rounded-xl p-2.5 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F97316] transition"
              >
                <Video className="h-4 w-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setShowSearch((prev) => !prev);
              setSearchQuery('');
              setSearchResults(null);
            }}
            title="Search in chat"
            className={`rounded-xl p-2.5 transition ${
              showSearch
                ? 'bg-[#F97316]/20 text-[#F97316]'
                : 'text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC]'
            }`}
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* In-chat Search Bar */}
      {showSearch && (
        <div className="flex items-center gap-2 border-b border-[#2A374C] bg-[#151F30] px-4 py-2.5">
          <Search className="h-4 w-4 text-[#94A3B8]" />
          <input
            type="text"
            autoFocus
            placeholder="Search messages in this chat..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchResults(null);
              }}
              className="text-xs text-[#94A3B8] hover:text-white"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-3">
        {loadingMessages && messages.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <Spinner size="md" label="Loading messages..." />
          </div>
        ) : displayedMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-sm text-[#94A3B8]">
            <p>{searchResults !== null ? 'No matching messages found.' : 'Say hello to start the conversation!'}</p>
          </div>
        ) : (
          displayedMessages.map((msg) => {
            const senderId = String(msg.sender?._id || msg.sender || '');
            return (
              <MessageBubble
                key={msg._id || msg.tempId}
                message={msg}
                isMine={senderId === myId}
                showSenderName={meta.isGroup}
                onReply={setReplyingTo}
                onEdit={setEditingMessage}
                onDelete={handleDeleteMessage}
                onReact={handleReactMessage}
                onPreviewImage={setPreviewImageUrl}
              />
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Pending Attachments / Reply / Edit Banner */}
      {(replyingTo || editingMessage || pendingAttachments.length > 0 || uploading) && (
        <div className="border-t border-[#2A374C] bg-[#151F30] px-4 py-2.5 space-y-2">
          {(replyingTo || editingMessage) && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0B1120] border-l-4 border-[#F97316] px-3 py-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#FB923C]">
                  {editingMessage
                    ? 'Editing message'
                    : `Replying to ${replyingTo.sender?.fullName || 'message'}`}
                </p>
                <p className="truncate text-xs text-[#94A3B8]">
                  {(editingMessage || replyingTo)?.content || 'Attachment'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearComposerMode();
                  if (editingMessage) setText('');
                }}
                className="text-[#94A3B8] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {uploading && (
            <div className="text-xs text-[#FB923C]">Uploading attachment... {uploadProgress}%</div>
          )}

          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {pendingAttachments.map((att, index) => (
                <div
                  key={`${att.url}-${index}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1E293B] border border-[#2A374C] px-2.5 py-1 text-xs text-[#F8FAFC]"
                >
                  <span className="max-w-[160px] truncate">{att.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAttachments((prev) => prev.filter((_, i) => i !== index))
                    }
                    className="text-[#94A3B8] hover:text-[#EF4444]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="relative flex items-center gap-2 border-t border-[#2A374C] bg-[#151F30] px-3 sm:px-4 py-3"
      >
        {showEmoji && (
          <EmojiPicker
            onSelect={(emoji) => setText((prev) => prev + emoji)}
            onClose={() => setShowEmoji(false)}
          />
        )}

        <button
          type="button"
          onClick={() => setShowEmoji((prev) => !prev)}
          title="Emoji picker"
          className="rounded-xl p-2 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F97316] transition"
        >
          <Smile className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          title="Share image"
          className="rounded-xl p-2 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F97316] transition"
        >
          <ImageIcon className="h-5 w-5" />
        </button>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => handleFileUpload(e, 'image')}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => docInputRef.current?.click()}
          title="Share document"
          className="rounded-xl p-2 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F97316] transition"
        >
          <Paperclip className="h-5 w-5" />
        </button>
        <input
          ref={docInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"
          onChange={(e) => handleFileUpload(e, 'document')}
          className="hidden"
        />

        <input
          type="text"
          value={text}
          onChange={(e) => handleTypingChange(e.target.value)}
          placeholder={editingMessage ? 'Edit your message...' : 'Type a message...'}
          className="fox-input flex-1 py-2.5"
        />

        <button
          type="submit"
          disabled={uploading || (!text.trim() && pendingAttachments.length === 0)}
          aria-label="Send message"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F97316] text-white shadow-fox-glow transition hover:bg-[#EA580C] disabled:opacity-40 disabled:shadow-none"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {/* Lightbox for shared images */}
      <Modal
        isOpen={Boolean(previewImageUrl)}
        onClose={() => setPreviewImageUrl('')}
        title="Image Preview"
        maxWidth="max-w-3xl"
      >
        {previewImageUrl && (
          <img
            src={previewImageUrl}
            alt="Shared preview"
            className="mx-auto max-h-[70vh] rounded-xl object-contain"
          />
        )}
      </Modal>

      <UserProfileModal
        user={meta.peer}
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        isOnline={meta.isOnline}
        onStartChat={() => setProfileModalOpen(false)}
        onStartCall={(target, type) => {
          setProfileModalOpen(false);
          initiateCall(target, type, conversationId);
        }}
      />
    </div>
  );
}

export default ChatWindow;
