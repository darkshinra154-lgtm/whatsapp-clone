import { useState } from 'react';
import { ALL_EMOJIS } from '../../utils/emojis';

export default function EmojiPicker({ onSelect, compact = false }) {
  const [cat, setCat] = useState(ALL_EMOJIS[0].id);
  const current = ALL_EMOJIS.find((c) => c.id === cat);
  return (
    <div className={`flex flex-col bg-panel ${compact ? 'h-64 w-[min(330px,92vw)] rounded-xl shadow-xl dark:bg-[#233138]' : 'h-64 border-t border-line md:h-72'}`}>
      <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-2 py-1.5">
        {ALL_EMOJIS.map((c) => (
          <button key={c.id} onClick={() => setCat(c.id)} title={c.label} className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-xl ${cat === c.id ? 'bg-brand/15' : 'hover:bg-hover'}`}>
            {c.icon}
          </button>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(40px,1fr))] content-start overflow-y-auto p-2">
        {current.emojis.map((e) => (
          <button key={e} onClick={() => onSelect(e)} className="grid h-10 place-items-center rounded-lg text-[26px] leading-none hover:bg-hover active:scale-90">
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
