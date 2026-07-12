'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { DashboardLayout } from '@/components/auth/DashboardLayout';
import { StorageService } from '@/lib/auth';
import { AnnouncementsPanel } from '@/components/announcements/AnnouncementsPanel';
import { MyTimetable } from '@/components/timetable/MyTimetable';
import { PracticeTab } from '@/components/quizzes/PracticeTab';
import { GrowthProfile } from '@/components/insights/GrowthProfile';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface StudyPlan {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

interface TimelineEvent {
  id: string;
  type: string;
  summary: string;
  dimensions: string[];
  occurredAt: string;
}

const SUBJECT_OPTIONS = ['Mathematics', 'Science', 'English', 'Social Studies', 'Hindi'];

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${StorageService.getToken()}`,
});

function ChatTab() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const speakRepliesRef = useRef(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    setVoiceSupported(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      window.speechSynthesis?.cancel();
      recognitionRef.current?.abort?.();
    };
  }, []);

  const speak = (text: string) => {
    if (!speakRepliesRef.current || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    // Strip markdown noise so it reads naturally
    const clean = text.replace(/[*#_`]/g, '');
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'en-IN';
    const voices = window.speechSynthesis.getVoices();
    const indianVoice =
      voices.find((v) => v.lang === 'en-IN') || voices.find((v) => v.lang.startsWith('en'));
    if (indianVoice) utterance.voice = indianVoice;
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  };

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const SpeechRecognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((r: any) => r[0].transcript)
        .join('');
      setInput(transcript);
    };
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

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
        headers: authHeaders(),
        body: JSON.stringify({ message, ...(sessionId ? { sessionId } : {}) }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Something went wrong');
      }
      const data = await response.json();
      setSessionId(data.sessionId);
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
      speak(data.reply);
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
    window.speechSynthesis?.cancel();
  };

  return (
    <div className="bg-white rounded-lg shadow flex flex-col" style={{ height: '65vh' }}>
      <div className="border-b p-4 flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Sahayak Study Companion 🤖</h2>
          <p className="text-xs text-gray-500">
            I&apos;m an AI helper for your studies. Your teachers can see our chats.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {voiceSupported && (
            <button
              onClick={() => {
                const next = !speakReplies;
                setSpeakReplies(next);
                speakRepliesRef.current = next;
                if (!next) window.speechSynthesis?.cancel();
              }}
              title={speakReplies ? 'Voice replies ON' : 'Voice replies OFF'}
              className={`text-lg ${speakReplies ? '' : 'opacity-40 grayscale'}`}
            >
              🔊
            </button>
          )}
          <button onClick={newChat} className="text-sm text-blue-600 hover:underline">
            New chat
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="text-center text-gray-500 text-sm mt-10 space-y-2">
            <p className="text-3xl">📚</p>
            <p>Ask me anything about your school subjects!</p>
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
        <form onSubmit={send} className="border-t p-4 flex gap-2 items-center">
          {voiceSupported && (
            <button
              type="button"
              onClick={toggleMic}
              disabled={isSending}
              title={isListening ? 'Stop listening' : 'Speak your question'}
              className={`w-10 h-10 rounded-full text-lg flex items-center justify-center shrink-0 transition ${
                isListening
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-gray-100 hover:bg-gray-200'
              }`}
            >
              🎤
            </button>
          )}
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isListening ? 'Listening...' : 'Ask a study question...'}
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
  );
}

function PlannerTab() {
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [openPlanId, setOpenPlanId] = useState<string | null>(null);
  const [goal, setGoal] = useState('');
  const [subjects, setSubjects] = useState<string[]>(['Mathematics']);
  const [days, setDays] = useState(7);
  const [hoursPerDay, setHoursPerDay] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPlans = () => {
    fetch('/api/companion/plans', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setPlans(data))
      .catch(() => {});
  };

  useEffect(loadPlans, []);

  const toggleSubject = (s: string) =>
    setSubjects((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const response = await fetch('/api/companion/plan', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ goal, subjects, days, hoursPerDay }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to generate plan');
      }
      const plan = await response.json();
      setGoal('');
      loadPlans();
      setOpenPlanId(plan.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate plan');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="font-semibold mb-1">Make a study plan 🗓️</h2>
        <p className="text-xs text-gray-500 mb-4">
          Tell me your goal and I&apos;ll plan your days for you.
        </p>
        <form onSubmit={generate} className="space-y-3">
          <input
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g., Maths unit test on fractions next Friday"
            disabled={isLoading}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="flex flex-wrap gap-2">
            {SUBJECT_OPTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => toggleSubject(s)}
                disabled={isLoading}
                className={`px-3 py-1 rounded-full border text-sm transition ${
                  subjects.includes(s)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex gap-4">
            <label className="text-sm text-gray-700">
              Days:{' '}
              <input
                type="number"
                value={days}
                min={1}
                max={60}
                onChange={(e) => setDays(parseInt(e.target.value))}
                disabled={isLoading}
                className="w-16 px-2 py-1 border border-gray-300 rounded-md"
              />
            </label>
            <label className="text-sm text-gray-700">
              Hours/day:{' '}
              <input
                type="number"
                value={hoursPerDay}
                min={0.5}
                max={8}
                step={0.5}
                onChange={(e) => setHoursPerDay(parseFloat(e.target.value))}
                disabled={isLoading}
                className="w-16 px-2 py-1 border border-gray-300 rounded-md"
              />
            </label>
          </div>
          {error && (
            <div className="p-2 bg-red-50 border border-red-200 text-red-700 rounded-md text-xs">{error}</div>
          )}
          <button
            type="submit"
            disabled={isLoading || !goal || subjects.length === 0}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400"
          >
            {isLoading ? 'Planning... (20-40s)' : 'Create My Plan'}
          </button>
        </form>
      </div>

      {plans.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold mb-3">My plans</h3>
          <ul className="divide-y">
            {plans.map((p) => (
              <li key={p.id} className="py-3">
                <button
                  onClick={() => setOpenPlanId(openPlanId === p.id ? null : p.id)}
                  className="w-full text-left flex justify-between items-center"
                >
                  <span className="text-sm font-medium">{p.title}</span>
                  <span className="text-blue-600 text-sm">{openPlanId === p.id ? 'Hide' : 'Open'}</span>
                </button>
                {openPlanId === p.id && (
                  <div className="mt-3 whitespace-pre-wrap text-sm text-gray-700 bg-gray-50 rounded-lg p-4 max-h-96 overflow-y-auto">
                    {p.content}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ReflectionTab({ onSaved }: { onSaved: () => void }) {
  const [prompt, setPrompt] = useState('');
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [safetyMessage, setSafetyMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/companion/reflection/prompt', { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => d.prompt && setPrompt(d.prompt))
      .catch(() => {});
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const response = await fetch('/api/companion/reflection', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ prompt, text }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to save');
      }
      const data = await response.json();
      if (data.safetyMessage) setSafetyMessage(data.safetyMessage);
      setSaved(true);
      setText('');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="font-semibold mb-1">Today&apos;s reflection ✍️</h2>
      <p className="text-xs text-gray-500 mb-4">
        A few minutes of thinking about your day helps you grow. This goes on your timeline.
      </p>

      {safetyMessage ? (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg text-sm whitespace-pre-wrap">
          {safetyMessage}
        </div>
      ) : saved ? (
        <div className="text-center py-6 space-y-3">
          <p className="text-3xl">🌟</p>
          <p className="font-medium text-green-700">Reflection saved to your timeline!</p>
          <button
            onClick={() => setSaved(false)}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
          >
            Write another
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg text-sm font-medium text-purple-900">
            {prompt || 'Loading prompt...'}
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            maxLength={1000}
            disabled={isLoading}
            placeholder="Write your thoughts here..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="text-xs text-gray-400">{text.length}/1000</p>
          {error && (
            <div className="p-2 bg-red-50 border border-red-200 text-red-700 rounded-md text-xs">{error}</div>
          )}
          <button
            type="submit"
            disabled={isLoading || text.length < 5}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400"
          >
            {isLoading ? 'Saving...' : 'Save Reflection'}
          </button>
        </form>
      )}
    </div>
  );
}

function TimelineTab({ refreshKey }: { refreshKey: number }) {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/companion/timeline', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setEvents(data))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [refreshKey]);

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="font-semibold mb-1">My growth timeline 🌱</h2>
      <p className="text-xs text-gray-500 mb-4">
        Your reflections and shared reports, newest first.
      </p>
      {!loaded ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : events.length === 0 ? (
        <p className="text-sm text-gray-500">
          Nothing here yet — write your first reflection and it will appear!
        </p>
      ) : (
        <div className="border-l-2 border-blue-200 pl-4 space-y-4">
          {events.map((e) => (
            <div key={e.id}>
              <p className="text-sm text-gray-800">
                {e.type === 'REFLECTION' ? '✍️ ' : '📨 '}
                {e.summary}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                {new Date(e.occurredAt).toLocaleString()}
                {e.dimensions.length > 0 && <span> · {e.dimensions.join(', ')}</span>}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'practice' | 'chat' | 'planner' | 'reflection' | 'timeline'>('practice');
  const [timelineRefresh, setTimelineRefresh] = useState(0);

  if (!user || user.role !== 'STUDENT') {
    return null;
  }

  const tabs = [
    { id: 'practice' as const, label: '🎯 Practice' },
    { id: 'chat' as const, label: '💬 Chat' },
    { id: 'planner' as const, label: '🗓️ Study Plan' },
    { id: 'reflection' as const, label: '✍️ Reflection' },
    { id: 'timeline' as const, label: '🌱 My Growth' },
  ];

  return (
    <DashboardLayout title="Study Companion" subtitle="Practice, ask, reflect — and watch your own growth take shape.">
      <div className="max-w-2xl mx-auto space-y-4">
        <div
          className="flex gap-1 p-1 rounded-xl sticky top-[4.5rem] z-30"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-sm)' }}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="flex-1 px-2 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all"
              style={
                tab === t.id
                  ? { background: 'linear-gradient(135deg, var(--brand-500), var(--brand-700))', color: '#fff', boxShadow: 'var(--shadow-xs)' }
                  : { color: 'var(--muted)' }
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'practice' && <PracticeTab />}
        {tab === 'chat' && <ChatTab />}
        {tab === 'planner' && <PlannerTab />}
        {tab === 'reflection' && (
          <ReflectionTab onSaved={() => setTimelineRefresh((k) => k + 1)} />
        )}
        {tab === 'timeline' && (
          <>
            <div className="bg-white rounded-lg shadow p-6">
              <GrowthProfile endpoint="/api/insights/growth/mine" selfView />
            </div>
            <TimelineTab refreshKey={timelineRefresh} />
          </>
        )}

        <MyTimetable />

        <AnnouncementsPanel />

        <p className="text-xs text-gray-400 text-center">
          Sahayak guides your learning — it won&apos;t do homework for you. If something feels wrong
          or upsetting, talk to a trusted adult.
        </p>
      </div>
    </DashboardLayout>
  );
}
