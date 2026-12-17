import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import type { RoomMessage } from '../types/watch';

interface ChatPanelProps {
  messages: RoomMessage[];
  currentUserId: string;
  onSendMessage: (text: string) => Promise<void>;
}

export function ChatPanel({
  messages,
  currentUserId,
  onSendMessage,
}: ChatPanelProps) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSendMessage(trimmed);
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <aside className="chat-panel" aria-label={t('chatTitle')}>
      <div className="chat-header">
        <span>{t('chatTitle')}</span>
        <MessageSquare size={16} color="var(--amber)" />
      </div>

      <div className="chat-log" aria-live="polite">
        {messages.length === 0 ? (
          <div className="chat-empty">
            <MessageSquare size={26} />
            <span>{t('chatEmpty')}</span>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.kind === 'SYS') {
              return (
                <div key={msg.id} className="msg-sys">
                  {msg.text}
                </div>
              );
            }
            const isMe = msg.userId === currentUserId;
            return (
              <div key={msg.id} className={`msg-row ${isMe ? 'me' : 'peer'}`}>
                <div className="msg-bubble">
                  <span className="msg-nick">{msg.nick}</span>
                  <div className="msg-text">{msg.text}</div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form className="chat-form" onSubmit={handleSubmit}>
        <input
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 500))}
          placeholder={t('chatHint')}
          maxLength={500}
          autoComplete="off"
        />
        <button
          type="submit"
          className="btn btn-primary btn-icon"
          disabled={!text.trim() || sending}
          aria-label={t('send')}
          title={t('send')}
        >
          <Send size={18} />
        </button>
      </form>
    </aside>
  );
}
