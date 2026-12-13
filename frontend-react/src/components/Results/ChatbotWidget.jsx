import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send } from 'lucide-react';
import { chatWithAI } from '../../api/client';

const SUGGESTIONS = ['Is this safe for me?', 'Why is the score low?', 'How often can I eat this?'];

const ChatbotWidget = ({ scanId }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [history, setHistory] = useState([]);
    const [isTyping, setIsTyping] = useState(false);
    const bottomRef = useRef(null);

    useEffect(() => {
        if (isOpen) bottomRef.current?.scrollIntoView({ block: 'nearest' });
    }, [history, isTyping, isOpen]);

    const ask = async (text) => {
        if (!text.trim() || isTyping) return;
        setQuery('');
        setHistory(prev => [...prev, { sender: 'user', text }]);
        setIsTyping(true);
        const response = await chatWithAI(text, scanId);
        setIsTyping(false);
        setHistory(prev => [...prev, { sender: 'ai', text: response }]);
    };

    if (!isOpen) {
        return (
            <button type="button" className="chat-fab" onClick={() => setIsOpen(true)} aria-label="Ask about this product">
                <MessageSquare size={28} />
            </button>
        );
    }

    return (
        <div className="chat-window" role="dialog" aria-label="Eco Assistant" onKeyDown={e => e.key === 'Escape' && setIsOpen(false)}>
            <div className="chat-head">
                <span>Eco Assistant</span>
                <button type="button" className="icon-btn" onClick={() => setIsOpen(false)} aria-label="Close chat">
                    <X size={20} />
                </button>
            </div>

            <div className="chat-log" aria-live="polite">
                {history.length === 0 && SUGGESTIONS.map(s => (
                    <button type="button" key={s} className="chip" onClick={() => ask(s)}>{s}</button>
                ))}
                {history.map((msg, i) => (
                    <div key={i} className={`chat-msg ${msg.sender}`}>{msg.text}</div>
                ))}
                {isTyping && <div className="hint">Thinking…</div>}
                <div ref={bottomRef} />
            </div>

            <form className="chat-input" onSubmit={e => { e.preventDefault(); ask(query); }}>
                <input
                    type="text"
                    className="input-field"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Type a question..."
                    aria-label="Your question"
                    maxLength={500}
                    autoFocus
                />
                <button type="submit" className="icon-btn" disabled={!query.trim() || isTyping} aria-label="Send">
                    <Send size={20} color="var(--color-primary)" />
                </button>
            </form>
        </div>
    );
};

export default ChatbotWidget;
