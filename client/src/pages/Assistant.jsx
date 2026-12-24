import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';

const SUGGESTIONS = [
  'What is the minimum CGPA for Google?',
  'How many backlogs does TCS Ninja allow?',
  'Which drives accept EEE students?',
  'What are the eligibility rules for registering?',
];

const MAX_LENGTH = 500;

const Assistant = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [openSources, setOpenSources] = useState({});
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const toggleSources = (messageId) => {
    setOpenSources((prev) => ({ ...prev, [messageId]: !prev[messageId] }));
  };

  const sendQuestion = async (rawText) => {
    const question = rawText.trim();
    if (!question || loading) return;

    if (question.length < 3) {
      setError('Please enter at least 3 characters.');
      return;
    }

    if (question.length > MAX_LENGTH) {
      setError(`Questions must be ${MAX_LENGTH} characters or fewer.`);
      return;
    }

    setError('');
    setInput('');

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
    };

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const response = await axios.post(`${import.meta.env.VITE_API_URL}/assistant/ask`, {
        question,
      });

      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: response.data.answer,
        sources: Array.isArray(response.data.sources) ? response.data.sources : [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const status = err.response?.status;
      if (status === 503) {
        setError('The AI assistant is not configured yet. Please contact the administrator.');
      } else if (status === 429) {
        setError('Rate limit reached (10 questions per minute). Please wait a moment and try again.');
      } else {
        setError(err.response?.data?.message || 'Unable to get an answer right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendQuestion(input);
    }
  };

  const handleClear = () => {
    setMessages([]);
    setOpenSources({});
    setError('');
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-orange-500">
            AI Placement Assistant
          </span>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
            Ask about drives & placement policy
          </h1>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="self-start sm:self-auto px-4 py-2 border border-slate-200 hover:border-slate-300 bg-white text-slate-600 hover:text-slate-900 rounded-lg text-sm font-semibold transition-colors"
          >
            Clear chat
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col min-h-[520px]">
        {/* Message area */}
        <div className="flex-1 p-6 space-y-4 overflow-y-auto max-h-[60vh]">
          {messages.length === 0 && !loading && (
            <div className="text-center py-10">
              <p className="text-slate-500 text-sm mb-6">
                Ask about company eligibility, packages, backlogs, live seat counts, or placement policies.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => sendQuestion(suggestion)}
                    className="px-4 py-2 bg-slate-50 hover:bg-orange-50 border border-slate-200 hover:border-orange-300 text-slate-700 hover:text-orange-600 rounded-full text-xs font-semibold transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                <p>{msg.content}</p>

                {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                  <div className="mt-3 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => toggleSources(msg.id)}
                      className="text-xs font-bold uppercase tracking-wider text-orange-600 hover:text-orange-700"
                    >
                      {openSources[msg.id] ? 'Hide Sources' : `Sources (${msg.sources.length})`}
                    </button>

                    {openSources[msg.id] && (
                      <ul className="mt-2 space-y-1 text-xs text-slate-600">
                        {msg.sources.map((src) => (
                          <li key={`${msg.id}-${src.id}`} className="flex items-center justify-between gap-2">
                            <span>
                              [{src.id}] {src.title}
                            </span>
                            <span className="text-[11px] text-slate-400 shrink-0">
                              {src.sourceType}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 flex items-center gap-3 text-sm text-slate-500">
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-orange-500" />
                <span>Thinking...</span>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Error banner */}
        {error && (
          <div className="mx-6 mb-3 px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="p-4 border-t border-slate-200 bg-slate-50/60 rounded-b-2xl"
        >
          <div className="flex items-end gap-3">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={MAX_LENGTH}
              rows={2}
              placeholder="Ask a placement question... (Enter to send)"
              className="flex-1 resize-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-slate-300 text-white rounded-xl text-sm font-semibold transition-colors shrink-0"
            >
              Send
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 px-1">
            <span>Answers are grounded only in placement drives and policy docs.</span>
            <span>
              {input.length}/{MAX_LENGTH}
            </span>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Assistant;
