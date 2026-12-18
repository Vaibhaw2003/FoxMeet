import { useState } from 'react';
import {
  Check,
  CheckCheck,
  Download,
  Edit2,
  FileText,
  MoreVertical,
  Reply,
  SmilePlus,
  Trash2,
} from 'lucide-react';
import { QUICK_REACTIONS } from '@/config/constants';
import { formatFileSize, formatMessageTime } from '@/utils/formatters';
import Avatar from '@/components/common/Avatar';

export function MessageBubble({
  message,
  isMine,
  showSenderName,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onPreviewImage,
}) {
  const [showMenu, setShowMenu] = useState(false);
  const [showReactBar, setShowReactBar] = useState(false);

  const senderName = message.sender?.fullName || message.sender?.username || 'User';
  const isDeleted = Boolean(message.isDeleted);
  const attachments = Array.isArray(message.attachments) ? message.attachments : [];
  const reactions = Array.isArray(message.reactions) ? message.reactions : [];

  // Aggregate reactions by emoji
  const groupedReactions = reactions.reduce((acc, item) => {
    const emoji = item.emoji || item;
    acc[emoji] = (acc[emoji] || 0) + 1;
    return acc;
  }, {});

  const renderStatusIcon = () => {
    if (!isMine || isDeleted) return null;
    if (message.status === 'read') {
      return <CheckCheck className="h-3.5 w-3.5 text-[#22C55E]" title="Read" />;
    }
    if (message.status === 'delivered') {
      return <CheckCheck className="h-3.5 w-3.5 text-[#94A3B8]" title="Delivered" />;
    }
    return <Check className="h-3.5 w-3.5 text-[#94A3B8]" title="Sent" />;
  };

  return (
    <div
      className={`group flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
    >
      {!isMine && showSenderName && (
        <Avatar src={message.sender?.avatar} name={senderName} size="xs" className="mb-1" />
      )}

      <div className={`relative max-w-[82%] sm:max-w-[70%] ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
        {/* Quick reaction & actions bar on hover */}
        {!isDeleted && (
          <div
            className={`absolute -top-8 z-10 hidden group-hover:flex items-center gap-1 rounded-full bg-[#151F30] border border-[#2A374C] px-2 py-1 shadow-lg ${
              isMine ? 'right-0' : 'left-0'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowReactBar((prev) => !prev)}
              title="React"
              className="rounded-full p-1 text-[#94A3B8] hover:text-[#F97316]"
            >
              <SmilePlus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onReply(message)}
              title="Reply"
              className="rounded-full p-1 text-[#94A3B8] hover:text-[#F8FAFC]"
            >
              <Reply className="h-3.5 w-3.5" />
            </button>
            {isMine && (
              <button
                type="button"
                onClick={() => setShowMenu((prev) => !prev)}
                title="More actions"
                className="rounded-full p-1 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Quick reaction popover */}
        {showReactBar && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setShowReactBar(false)} />
            <div
              className={`absolute -top-12 z-20 flex items-center gap-1 rounded-full bg-[#1E293B] border border-[#2A374C] px-2.5 py-1.5 shadow-fox-card ${
                isMine ? 'right-0' : 'left-0'
              }`}
            >
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onReact(message._id, emoji);
                    setShowReactBar(false);
                  }}
                  className="text-base hover:scale-125 transition-transform"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </>
        )}

        {/* Owner action menu */}
        {showMenu && isMine && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
            <div className="absolute right-0 top-2 z-20 w-36 rounded-xl bg-[#151F30] border border-[#2A374C] py-1 shadow-fox-card">
              <button
                type="button"
                onClick={() => {
                  onEdit(message);
                  setShowMenu(false);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#F8FAFC] hover:bg-[#1E293B]"
              >
                <Edit2 className="h-3.5 w-3.5 text-[#FB923C]" />
                Edit message
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(message._id);
                  setShowMenu(false);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-xs text-[#EF4444] hover:bg-[#EF4444]/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete message
              </button>
            </div>
          </>
        )}

        {/* Message Bubble */}
        <div
          className={`rounded-2xl px-3.5 py-2.5 shadow-sm ${
            isDeleted
              ? 'bg-[#151F30] border border-[#2A374C] italic text-[#94A3B8]'
              : isMine
              ? 'bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white rounded-br-sm'
              : 'bg-[#1E293B] border border-[#2A374C] text-[#F8FAFC] rounded-bl-sm'
          }`}
        >
          {!isMine && showSenderName && (
            <p className="mb-1 text-[11px] font-bold text-[#FB923C]">{senderName}</p>
          )}

          {/* Reply preview inside bubble */}
          {message.replyTo && !isDeleted && (
            <div
              className={`mb-2 rounded-lg border-l-2 px-2.5 py-1.5 text-xs ${
                isMine
                  ? 'border-white/70 bg-black/20 text-white/90'
                  : 'border-[#F97316] bg-[#0B1120]/60 text-[#94A3B8]'
              }`}
            >
              <p className="font-semibold text-[11px]">
                {message.replyTo.sender?.fullName || message.replyTo.sender?.username || 'Reply'}
              </p>
              <p className="truncate">{message.replyTo.content || 'Attachment'}</p>
            </div>
          )}

          {/* Attachments */}
          {!isDeleted && attachments.length > 0 && (
            <div className="space-y-2 mb-1.5">
              {attachments.map((file, idx) => {
                const isImage =
                  file.type === 'image' ||
                  file.mimeType?.startsWith('image/') ||
                  /\.(png|jpe?g|gif|webp)$/i.test(file.url || '');

                if (isImage) {
                  return (
                    <button
                      key={file.url || idx}
                      type="button"
                      onClick={() => onPreviewImage?.(file.url)}
                      className="block overflow-hidden rounded-xl border border-white/15"
                    >
                      <img
                        src={file.url}
                        alt={file.name || 'Shared image'}
                        className="max-h-64 w-auto object-cover hover:opacity-95 transition"
                      />
                    </button>
                  );
                }

                return (
                  <a
                    key={file.url || idx}
                    href={file.url}
                    target="_blank"
                    rel="noreferrer"
                    download={file.name}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs transition ${
                      isMine
                        ? 'bg-black/20 hover:bg-black/30 text-white'
                        : 'bg-[#0B1120]/70 hover:bg-[#0B1120] text-[#F8FAFC]'
                    }`}
                  >
                    <FileText className="h-5 w-5 shrink-0 text-[#FB923C]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{file.name || 'Document'}</p>
                      {file.size && (
                        <p className="text-[10px] opacity-75">{formatFileSize(file.size)}</p>
                      )}
                    </div>
                    <Download className="h-4 w-4 shrink-0 opacity-80" />
                  </a>
                );
              })}
            </div>
          )}

          {/* Message text */}
          {message.content && (
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
              {message.content}
            </p>
          )}

          {/* Timestamp, edited tag, and read receipts */}
          <div
            className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${
              isMine && !isDeleted ? 'text-white/80' : 'text-[#94A3B8]'
            }`}
          >
            {message.isEdited && !isDeleted && <span>edited</span>}
            <span>{formatMessageTime(message.createdAt)}</span>
            {renderStatusIcon()}
          </div>
        </div>

        {/* Reactions pills */}
        {Object.keys(groupedReactions).length > 0 && !isDeleted && (
          <div className="mt-1 flex flex-wrap gap-1">
            {Object.entries(groupedReactions).map(([emoji, count]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(message._id, emoji)}
                className="inline-flex items-center gap-1 rounded-full bg-[#151F30] border border-[#2A374C] px-2 py-0.5 text-xs hover:border-[#F97316] transition"
              >
                <span>{emoji}</span>
                {count > 1 && <span className="text-[10px] text-[#94A3B8]">{count}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default MessageBubble;
