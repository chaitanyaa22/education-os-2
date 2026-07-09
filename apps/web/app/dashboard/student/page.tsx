'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { DashboardLayout } from '@/components/auth/DashboardLayout';
import { StorageService } from '@/lib/auth';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!user || user.role !== 'STUDENT') {
    return null;
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const message = input.trim();
    if (!message || isSending || sessionEnded) return;

    setError(null);
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: message }]);
    setIsSending(true);

    try {
      const response = await fetch('/api/companion/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${StorageService.getToken()}`,
        },
        body: JSON.stringify({ message, ...(sessionId ? { sessionId } : {}) }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Something went wrong');
      }
      const data = await response.json();
      setSessionId(data.sessionId);
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
      if (data.sessionEnded) setSessionEnded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setIsSending(false);
    }
  };

  const newChat = () => {
    setMessages([]);
    setSessionId(null);
    setSessionEnded(false);
    setError(null);
  };

  return (
    <DashboardLayout title="Study Companion">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-lg shadow flex flex-col" style={{ height: '70vh' }}>
          <div className="border-b p-4 flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Sahayak Study Companion 🤖</h2>
              <p className="text-xs text-gray-500">
                I&apos;m an AI helper for your studies. Your teachers can see our chats.
              </p>
            </div>
            <button onClick={newChat} className="text-sm text-blue-600 hover:underline">
              New chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <div className="text-center text-gray-500 text-sm mt-10 space-y-2">
                <p className="text-3xl">📚</p>
                <p>Ask me anything about your school subjects!</p>
                <p className="text-xs">
                  Like: &quot;Explain photosynthesis simply&quot; or &quot;How do I solve 2x + 3 = 11?&quot;
                </p>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {isSending && (
              <div className="flex justify-start">
                <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-2 text-sm text-gray-500">
                  Thinking...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="mx-4 mb-2 p-2 bg-red-50 border border-red-200 text-red-700 rounded-md text-xs">
              {error}
            </div>
          )}

          {sessionEnded ? (
            <div className="border-t p-4 text-center">
              <p className="text-sm text-gray-600 mb-2">This chat has ended.</p>
              <button
                onClick={newChat}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
              >
                Start a new chat
              </button>
            </div>
          ) : (
            <form onSubmit={send} className="border-t p-4 flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a study question..."
                disabled={isSending}
                maxLength={2000}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={isSending || !input.trim()}
                className="px-5 py-2 bg-blue-600 text-white text-sm font-medium rounded-full hover:bg-blue-700 disabled:bg-gray-400"
              >
                Send
              </button>
            </form>
          )}
        </div>
        <p className="text-xs text-gray-400 text-center mt-3">
          Sahayak guides your learning — it won&apos;t do homework for you. If something feels wrong
          or upsetting, talk to a trusted adult.
        </p>
      </div>
    </DashboardLayout>
  );
}
