import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';
import './ChickenAssistant.css';

function ChickenIcon({ hasAlert }) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Body */}
      <ellipse cx="20" cy="26" rx="13" ry="11" fill="#d4a054"/>
      {/* Head */}
      <circle cx="20" cy="13" r="8" fill="#d4a054"/>
      {/* Beak */}
      <polygon points="20,16 17,19 23,19" fill="#ff8c00"/>
      {/* Comb */}
      <ellipse cx="17" cy="7" rx="3" ry="4" fill="#ff8c00"/>
      <ellipse cx="21" cy="5.5" rx="3" ry="4.5" fill="#e55a00"/>
      <ellipse cx="25" cy="7" rx="2.5" ry="3.5" fill="#ff8c00"/>
      {/* Eyes */}
      <circle cx="16" cy="12" r="2" fill="#1a0f00"/>
      <circle cx="24" cy="12" r="2" fill="#1a0f00"/>
      <circle cx="16.7" cy="11.3" r="0.6" fill="#fff"/>
      <circle cx="24.7" cy="11.3" r="0.6" fill="#fff"/>
      {/* Wings */}
      <ellipse cx="9" cy="27" rx="5" ry="7" fill="#c8902a" transform="rotate(-15 9 27)"/>
      <ellipse cx="31" cy="27" rx="5" ry="7" fill="#c8902a" transform="rotate(15 31 27)"/>
      {/* Alert dot */}
      {hasAlert && <circle cx="34" cy="6" r="5" fill="#e53e3e"/>}
      {hasAlert && <text x="34" y="10" textAnchor="middle" fontSize="7" fill="#fff" fontWeight="bold">!</text>}
    </svg>
  );
}

export default function ChickenAssistant() {
  const { token } = useAuth();
  const { unreadCount, sensorData } = useFarm();
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  const isAr = lang === 'ar';

  // Init greeting
  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{
        role: 'assistant',
        text: isAr
          ? '🐔 مرحباً! أنا مساعد مزرعتك. يمكنني مساعدتك في:\n• "ما حالة المزرعة؟"\n• "هل هناك تنبيهات؟"\n• "تواصل مع الدعم"'
          : '🐔 Hello! I\'m your farm assistant. I can help with:\n• "Farm status"\n• "Any alerts?"\n• "Contact support"',
      }]);
    }
    // eslint-disable-next-line
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendText = async (text) => {
    if (!text || loading) return;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text }]);
    setLoading(true);
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: text, lang, sensor_data: sensorData }),
      });
      const d = await res.json();
      setMessages(prev => [...prev, {
        role: 'assistant',
        text: d.data?.reply || (isAr ? 'عذراً، حدث خطأ.' : 'Sorry, an error occurred.'),
      }]);
    } catch {
      setMessages(prev => [...prev, {
        role: 'assistant',
        text: isAr ? 'تعذر الاتصال بالخادم.' : 'Could not connect to server.',
      }]);
    } finally {
      setLoading(false);
    }
  };

  const send = () => sendText(input.trim());

  const quickReplies = isAr
    ? ['ما حالة المزرعة؟', 'هل هناك تنبيهات؟', 'تواصل مع الدعم']
    : ['Farm status', 'Any alerts?', 'Contact support'];

  return (
    <div className={`chicken-assistant ${isAr ? 'rtl' : 'ltr'}`}>
      {open && (
        <div className="chicken-chat-popup">
          <div className="chicken-chat-header">
            <div className="chicken-chat-title">
              <ChickenIcon hasAlert={false} />
              <div>
                <div className="chicken-chat-name">{isAr ? 'مساعد المزرعة' : 'Farm Assistant'}</div>
                <div className="chicken-chat-status">🟢 {isAr ? 'متصل' : 'Online'}</div>
              </div>
            </div>
            <button className="chicken-close-btn" onClick={() => setOpen(false)}>✕</button>
          </div>

          <div className="chicken-messages">
            {messages.map((m, i) => (
              <div key={i} className={`chicken-msg ${m.role}`}>
                <div className="chicken-bubble">{m.text}</div>
              </div>
            ))}
            {loading && (
              <div className="chicken-msg assistant">
                <div className="chicken-bubble typing">
                  <span/><span/><span/>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {messages.length <= 1 && (
            <div className="quick-replies">
              {quickReplies.map((q, i) => (
                <button
                  key={i}
                  className="quick-reply-btn"
                  onClick={() => sendText(q)}
                  disabled={loading}
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <div className="chicken-input-row">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && send()}
              placeholder={isAr ? 'اكتب سؤالك...' : 'Type a question...'}
              disabled={loading}
              dir={isAr ? 'rtl' : 'ltr'}
            />
            <button className="chicken-send-btn" onClick={send} disabled={loading || !input.trim()}>
              {isAr ? '⬅' : '➡'}
            </button>
          </div>
        </div>
      )}

      <button
        className={`chicken-fab ${open ? 'open' : ''}`}
        onClick={() => setOpen(!open)}
        title={isAr ? 'مساعد المزرعة' : 'Farm Assistant'}
      >
        <ChickenIcon hasAlert={unreadCount > 0} />
        {unreadCount > 0 && (
          <span className="fab-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
        )}
      </button>
    </div>
  );
}
