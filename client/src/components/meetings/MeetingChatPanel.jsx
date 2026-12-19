import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { formatMessageTime } from '@/utils/formatters';

export function MeetingChatPanel({ messages, currentUserId, onSendMessage }) {
  const [text, setText] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSendMessage(text.trim());
    setText('');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="px-4 py-3 border-b border-[#2A374C]">
        <h3 className="text-sm font-bold text-[#F8FAFC]">In-Call Messages</h3>
        <p className="text-[11px] text-[#94A3B8]">
          Messages are visible to everyone currently in this room.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <p className="text-center text-xs text-[#94A3B8] py-10">
            No messages yet. Share links or notes with participants!
          </p>
        ) : (
          messages.map((msg, idx) => {
            const senderId = String(msg.sender?._id || msg.senderId || '');
            const isMine = senderId === String(currentUserId);
            const senderName = msg.sender?.fullName || msg.senderName || 'Participant';

            return (
              <div key={msg._id || idx} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className={`font-semibold ${isMine ? 'text-[#FB923C]' : 'text-[#F8FAFC]'}`}>
                    {isMine ? 'You' : senderName}
                  </span>
                  <span className="text-[#64748B]">{formatMessageTime(msg.createdAt || Date.now())}</span>
                </div>
                <div className="rounded-xl bg-[#0B1120] border border-[#2A374C] px-3 py-2 text-xs text-[#F8FAFC] break-words">
                  {msg.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2 p-3 border-t border-[#2A374C]">
        <input
          type="text"
          placeholder="Send a message..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="fox-input flex-1 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F97316] text-white hover:bg-[#EA580C] disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

export default MeetingChatPanel;
