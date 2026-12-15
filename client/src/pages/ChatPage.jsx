import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { MessageCircle, CircleDashed, Phone, Star, Bell, Settings, Lock } from 'lucide-react';
import { useChatActions, useChatState } from '../context/ChatContext';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent, useSocket } from '../context/SocketContext';
import { useIsMobile } from '../hooks';
import { Avatar, Spinner } from '../components/common/ui';
import { Logo } from '../components/common/Logo';
import ChatsSection from '../components/sidebar/ChatsSection';
import ChatWindow from '../components/chat/ChatWindow';
import CallScreen from '../components/calls/CallScreen';

const NewChatSection = lazy(() => import('../components/sidebar/NewChatSection'));
const NewGroupSection = lazy(() => import('../components/groups/NewGroupSection'));
const StatusSection = lazy(() => import('../components/status/StatusSection'));
const CallsSection = lazy(() => import('../components/calls/CallsSection'));
const StarredSection = lazy(() => import('../components/sidebar/StarredSection'));
const NotificationsSection = lazy(() => import('../components/sidebar/NotificationsSection'));
const SettingsSection = lazy(() => import('../components/settings/SettingsSection'));
const ContactInfo = lazy(() => import('../components/chat/ContactInfo'));

const NAV = [
  { id: 'chats', label: 'Chats', icon: MessageCircle },
  { id: 'status', label: 'Status', icon: CircleDashed },
  { id: 'calls', label: 'Calls', icon: Phone },
];

function NavButton({ item, active, onClick, badge, dot }) {
  const Icon = item.icon;
  return (
    <button
      onClick={onClick}
      title={item.label}
      aria-label={item.label}
      className={`relative grid h-11 w-11 place-items-center rounded-full transition ${active ? 'bg-black/10 text-ink dark:bg-white/15' : 'text-icon hover:bg-black/5 dark:hover:bg-white/10'}`}
    >
      <Icon size={22} strokeWidth={active ? 2.3 : 1.9} />
      {badge ? <span className="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{badge > 99 ? '99+' : badge}</span> : null}
      {dot && !badge ? <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-brand" /> : null}
    </button>
  );
}

function SectionFallback() {
  return (
    <div className="grid flex-1 place-items-center">
      <Spinner />
    </div>
  );
}

function EmptyChat() {
  const { connected } = useSocket();
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center gap-5 border-b-[6px] border-brand bg-panel p-10 text-center">
      <Logo size={110} />
      <h2 className="text-[32px] font-light tracking-tight">Chatly for Web</h2>
      <p className="max-w-md text-[14px] leading-relaxed text-ink-2">
        Send and receive messages, photos, voice notes and documents in real time. Make voice and video calls and share status updates that disappear after 24 hours.
      </p>
      <p className="flex items-center gap-1.5 text-[13px] text-ink-2">
        <Lock size={13} /> Your personal messages are encrypted end-to-end
      </p>
      <p className="absolute bottom-6 flex items-center gap-1.5 text-xs text-ink-2">
        <span className={`h-2 w-2 rounded-full ${connected ? 'bg-accent' : 'bg-amber-400'}`} />
        {connected ? 'Connected' : 'Connecting to server…'}
      </p>
    </div>
  );
}

export default function ChatPage() {
  const [section, setSection] = useState('chats');
  const [statusDot, setStatusDot] = useState(false);
  const { activeId, infoOpen, conversations } = useChatState();
  const chat = useChatActions();
  const { unreadCount } = useNotifications();
  const { user } = useAuth();
  const isMobile = useIsMobile();

  const unreadChats = Object.values(conversations).filter((c) => c.unreadCount > 0 && !c.archived).length;

  const go = useCallback(
    (s) => {
      setSection(s);
      if (s === 'status') setStatusDot(false);
    },
    []
  );

  useSocketEvent('status:new', useCallback(() => setStatusDot(true), []));

  // Android/browser back button closes the open chat on phones
  useEffect(() => {
    if (!isMobile || !activeId) return undefined;
    window.history.pushState({ chat: activeId }, '');
    const onPop = () => chat.closeChat();
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [isMobile, activeId, chat]);

  const renderSection = () => {
    switch (section) {
      case 'newChat': return <NewChatSection onBack={() => go('chats')} onNewGroup={() => go('newGroup')} />;
      case 'newGroup': return <NewGroupSection onBack={() => go('chats')} onDone={() => go('chats')} />;
      case 'archived': return <ChatsSection archived onNavigate={go} />;
      case 'status': return <StatusSection />;
      case 'calls': return <CallsSection onNavigate={go} />;
      case 'starred': return <StarredSection onBack={() => go('chats')} />;
      case 'notifications': return <NotificationsSection onBack={() => go('chats')} />;
      case 'settings':
      case 'profile': return <SettingsSection initial={section === 'profile' ? 'profile' : null} onBack={() => go('chats')} />;
      default: return <ChatsSection onNavigate={go} />;
    }
  };

  const mobileTabs = [...NAV, { id: 'settings', label: 'Settings', icon: Settings }];

  return (
    <div className="flex h-dvh w-full justify-center bg-app 2xl:py-5">
      <div className="relative flex h-full w-full max-w-[1700px] overflow-hidden bg-panel 2xl:shadow-xl">
        {/* Desktop navigation rail */}
        {!isMobile && (
          <nav className="flex w-16 shrink-0 flex-col items-center gap-2 border-r border-line bg-panel-2 py-3">
            {NAV.map((item) => (
              <NavButton key={item.id} item={item} active={section === item.id || (item.id === 'chats' && section === 'archived')} onClick={() => go(item.id)} badge={item.id === 'chats' ? unreadChats : 0} dot={item.id === 'status' && statusDot} />
            ))}
            <div className="my-1 h-px w-8 bg-line" />
            <NavButton item={{ id: 'starred', label: 'Starred messages', icon: Star }} active={section === 'starred'} onClick={() => go('starred')} />
            <NavButton item={{ id: 'notifications', label: 'Notifications', icon: Bell }} active={section === 'notifications'} onClick={() => go('notifications')} badge={unreadCount} />
            <div className="flex-1" />
            <NavButton item={{ id: 'settings', label: 'Settings', icon: Settings }} active={section === 'settings'} onClick={() => go('settings')} />
            <button onClick={() => go('profile')} title="Profile" aria-label="Profile" className={`rounded-full ${section === 'profile' ? 'ring-2 ring-brand' : ''}`}>
              <Avatar user={user} size={34} />
            </button>
          </nav>
        )}

        {/* Left panel (list) */}
        <aside className={`flex min-h-0 w-full flex-col bg-panel md:w-[360px] md:shrink-0 md:border-r md:border-line lg:w-[400px] xl:w-[420px] ${isMobile && activeId ? 'hidden' : ''}`}>
          <div className="flex min-h-0 flex-1 flex-col">
            <Suspense fallback={<SectionFallback />}>{renderSection()}</Suspense>
          </div>
          {isMobile && (
            <nav className="safe-bottom flex shrink-0 justify-around border-t border-line bg-panel pt-1.5">
              {mobileTabs.map((item) => {
                const active = section === item.id || (item.id === 'chats' && ['archived', 'newChat', 'newGroup', 'starred', 'notifications'].includes(section)) || (item.id === 'settings' && section === 'profile');
                const Icon = item.icon;
                const badge = item.id === 'chats' ? unreadChats : 0;
                return (
                  <button key={item.id} onClick={() => go(item.id)} className="flex min-w-16 flex-col items-center gap-0.5 px-3 py-1 text-[12px]">
                    <span className={`relative grid h-8 w-16 place-items-center rounded-full transition ${active ? 'bg-brand/15 text-brand-dark dark:text-accent' : 'text-icon'}`}>
                      <Icon size={22} strokeWidth={active ? 2.4 : 1.9} />
                      {badge ? <span className="absolute -top-1 right-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{badge}</span> : null}
                      {item.id === 'status' && statusDot ? <span className="absolute top-0.5 right-4 h-2 w-2 rounded-full bg-brand" /> : null}
                    </span>
                    <span className={active ? 'font-semibold text-ink' : 'text-ink-2'}>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </aside>

        {/* Conversation */}
        <main className={`relative min-w-0 flex-1 flex-col ${isMobile && !activeId ? 'hidden' : 'flex'}`}>
          {activeId && conversations[activeId] ? <ChatWindow key={activeId} conversation={conversations[activeId]} /> : activeId ? <SectionFallback /> : <EmptyChat />}
        </main>

        {/* Contact / group info drawer */}
        {activeId && infoOpen && conversations[activeId] && (
          <Suspense fallback={null}>
            <ContactInfo conversation={conversations[activeId]} />
          </Suspense>
        )}
      </div>
      <CallScreen />
    </div>
  );
}
