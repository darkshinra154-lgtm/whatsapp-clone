import { useEffect, useState } from 'react';
import { ArrowRight, Camera, Check } from 'lucide-react';
import { groupApi } from '../../services/api';
import { useChatActions } from '../../context/ChatContext';
import { useUI } from '../../context/UIContext';
import { Avatar, SectionHeader, Spinner, inputCls } from '../common/ui';
import UserPicker from './UserPicker';

export default function NewGroupSection({ onBack, onDone }) {
  const [step, setStep] = useState(1);
  const [members, setMembers] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const chat = useChatActions();
  const ui = useUI();

  useEffect(() => {
    if (!image) return setPreview(null);
    const u = URL.createObjectURL(image);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [image]);

  const create = async () => {
    if (!name.trim()) return ui.error('Please enter a group name');
    setBusy(true);
    try {
      const { conversation } = await groupApi.create({ name: name.trim(), description: description.trim(), participantIds: members }, image);
      chat.upsertConversation(conversation);
      chat.openChat(conversation.id);
      ui.success('Group created');
      onDone();
    } catch (err) {
      ui.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <SectionHeader title={step === 1 ? 'Add group members' : 'New group'} onBack={step === 1 ? onBack : () => setStep(1)} />
      {step === 1 ? (
        <>
          <UserPicker selected={members} onChange={setMembers} />
          {members.length > 0 && (
            <button onClick={() => setStep(2)} aria-label="Next" className="absolute right-5 bottom-5 grid h-14 w-14 place-items-center rounded-full bg-brand text-white shadow-lg">
              <ArrowRight size={24} />
            </button>
          )}
        </>
      ) : (
        <div className="flex-1 overflow-y-auto">
          <div className="flex justify-center py-7">
            <label className="relative cursor-pointer" title="Add group icon">
              <Avatar name={name || 'G'} src={preview} group={!preview} size={150} />
              <span className="absolute right-2 bottom-2 grid h-10 w-10 place-items-center rounded-full bg-brand text-white shadow">
                <Camera size={18} />
              </span>
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => setImage(e.target.files?.[0] || null)} />
            </label>
          </div>
          <div className="space-y-4 px-6">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Group name (required)" autoFocus className={inputCls} />
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={3} placeholder="Group description (optional)" className={`${inputCls} resize-none`} />
            <p className="text-sm text-ink-2">{members.length} member{members.length === 1 ? '' : 's'} selected · you will be the group admin</p>
          </div>
          <div className="flex justify-center py-8">
            <button onClick={create} disabled={busy || !name.trim()} aria-label="Create group" className="grid h-14 w-14 place-items-center rounded-full bg-brand text-white shadow-lg disabled:opacity-50">
              {busy ? <Spinner className="text-white" /> : <Check size={26} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
