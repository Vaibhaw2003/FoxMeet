import { EMOJI_GROUPS } from '@/config/constants';

export function EmojiPicker({ onSelect, onClose }) {
  return (
    <>
      <div className="fixed inset-0 z-20" onClick={onClose} />
      <div className="absolute bottom-14 left-0 z-30 w-72 rounded-2xl bg-[#151F30] border border-[#2A374C] p-3 shadow-fox-card animate-slide-up">
        <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
          {EMOJI_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                {group.label}
              </p>
              <div className="grid grid-cols-8 gap-1">
                {group.emojis.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onSelect(emoji)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-lg hover:bg-[#1E293B] transition active:scale-90"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export default EmojiPicker;
