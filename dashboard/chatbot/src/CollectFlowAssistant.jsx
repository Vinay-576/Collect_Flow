import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../../shared/src/lib/api';

const WELCOME = 'Hi! Ask me anything about CollectFlow.';


const css = `
.cf-bot{position:fixed;left:16px;bottom:16px;z-index:1000;font:15px/1.45 system-ui,sans-serif;color:#14281f}
.cf-bot button{font:inherit;cursor:pointer;border:0;border-radius:8px;background:#0f5c45;color:#fff;padding:10px 14px}
.cf-bot button:disabled{opacity:.5;cursor:default}
.cf-panel{display:flex;flex-direction:column;width:min(360px,calc(100vw - 32px));height:min(520px,calc(100vh - 100px));margin-bottom:8px;background:#fff;border:1px solid #c9d8d0;border-radius:14px;overflow:hidden}
.cf-head{padding:14px;background:#0f5c45;color:#fff;font-weight:600}
.cf-log{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
.cf-msg{max-width:85%;padding:8px 12px;border-radius:12px;background:#eef4f1;white-space:pre-wrap;overflow-wrap:anywhere}
.cf-msg.user{align-self:flex-end;background:#d6f0c2}
.cf-error{color:#a12622;padding:0 12px}
.cf-form{display:flex;gap:8px;padding:10px;border-top:1px solid #c9d8d0}
.cf-form input{flex:1;min-width:0;font:inherit;padding:8px 10px;border:1px solid #c9d8d0;border-radius:8px;color:#14281f;background:#fff}
`;

export default function CollectFlowAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const end = useRef(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, sending, open]);

  const send = async (event) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;

    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setDraft('');
    setError('');
    setSending(true);

    try {
      const data = await apiRequest('/api/dashboard/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({
          messages: next.slice(-8).map((m) => ({ ...m, content: m.content.slice(0, 4000) })),
        }),
      });
      setMessages([...next, { role: 'model', content: data.reply }]);
    } catch (err) {
      setMessages(messages);
      setDraft(content);
      setError(`Message not sent: ${err.message}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="cf-bot">
      <style>{css}</style>
      {open && (
        <div className="cf-panel">
          <div className="cf-head">CollectFlow Assistant</div>
          <div className="cf-log" aria-live="polite">
            <div className="cf-msg">{WELCOME}</div>
            {messages.map((m, i) => (
              <div key={i} className={`cf-msg ${m.role}`}>{m.content}</div>
            ))}
            {sending && <div className="cf-msg">Typing…</div>}
            <div ref={end} />
          </div>
          {error && <div className="cf-error" role="alert">{error}</div>}
          <form className="cf-form" onSubmit={send}>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type your question"
              aria-label="Your question"
              maxLength={4000}
            />
            <button disabled={sending || !draft.trim()}>Send</button>
          </form>
        </div>
      )}
      <button onClick={() => setOpen(!open)}>{open ? 'Close chat' : 'Open chat'}</button>
    </div>
  );
}
