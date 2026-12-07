import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookmarkPlus,
  CheckCircle2,
  HelpCircle,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MarkdownContent } from '../components/MarkdownContent';
import { AISetupNotice } from '../components/SetupBanner';
import { useAuth } from '../contexts/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { AIConversation, AIMessage } from '../types/studyverse';

const EXPLANATION_MODES = [
  { id: 'beginner', label: "Explain Like I'm a Beginner" },
  { id: 'simple_english', label: 'Explain in Simple English' },
  { id: 'real_life', label: 'Explain With Real-Life Examples' },
  { id: 'step_by_step', label: 'Explain Step by Step' },
  { id: 'code_examples', label: 'Explain With Code Examples' },
  { id: 'short_answer', label: 'Give a Short Answer' },
  { id: 'exam_style', label: 'Prepare an Exam-Style Answer' },
  { id: 'two_marks', label: 'Explain for 2 Marks' },
  { id: 'five_marks', label: 'Explain for 5 Marks' },
];

export function AITeacherPage() {
  const { user, profile } = useAuth();
  const [searchParams] = useSearchParams();
  const initialTopic = searchParams.get('topic') || '';
  const initialConvId = searchParams.get('conversationId') || '';

  const [mode, setMode] = useState('beginner');
  const [subject, setSubject] = useState(profile?.target_subjects?.[0] || 'General');
  const [question, setQuestion] = useState(initialTopic ? `Explain ${initialTopic}` : '');
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(initialConvId || null);
  const [messages, setMessages] = useState<AIMessage[]>([]);

  const [sending, setSending] = useState(false);
  const [aiMissingMsg, setAiMissingMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const skipNextLoadForConvRef = useRef<string | null>(null);

  const loadConversations = async () => {
    if (!supabase || !user) return;
    const { data } = await supabase
      .from('ai_conversations')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(20);
    setConversations((data || []) as AIConversation[]);
  };

  const loadMessages = async (convId: string) => {
    if (!supabase) return;
    const { data } = await supabase
      .from('ai_messages')
      .select('*')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });
    setMessages((data || []) as AIMessage[]);
  };

  useEffect(() => {
    void loadConversations();
  }, [user]);

  useEffect(() => {
    if (activeConvId) {
      if (skipNextLoadForConvRef.current === activeConvId) {
        skipNextLoadForConvRef.current = null;
        return;
      }
      void loadMessages(activeConvId);
    } else {
      setMessages([]);
    }
  }, [activeConvId]);

  const askTeacher = async (customPrompt?: string) => {
    const promptText = (customPrompt ?? question).trim();
    if (!promptText || !supabase || !user) return;

    setErrorMsg(null);
    setAiMissingMsg(null);
    setSending(true);

    try {
      let convId = activeConvId;
      if (!convId) {
        const { data: createdConv, error: convErr } = await supabase
          .from('ai_conversations')
          .insert({
            user_id: user.id,
            title: promptText.slice(0, 60),
            subject,
            topic: promptText.slice(0, 80),
            explanation_mode: mode,
          })
          .select('id')
          .single();
        if (convErr || !createdConv) throw new Error(convErr?.message || 'Could not start conversation.');
        convId = createdConv.id;
        skipNextLoadForConvRef.current = convId;
        setActiveConvId(convId);
      }

      const { data: userMsg } = await supabase
        .from('ai_messages')
        .insert({
          user_id: user.id,
          conversation_id: convId,
          role: 'user',
          content: promptText,
          explanation_mode: mode,
        })
        .select('*')
        .single();

      if (userMsg) {
        setMessages((prev) => [...prev, userMsg as AIMessage]);
      }
      if (!customPrompt) setQuestion('');

      const res = await apiRequest<{ reply: string }>('/api/ai/teach', {
        method: 'POST',
        body: {
          question: promptText,
          mode,
          subject,
          knowledgeLevel: profile?.knowledge_level || 'Beginner',
          preferredLanguage: profile?.preferred_language || 'English',
          history: messages.map((m) => ({ role: m.role, content: m.content })),
        },
      });

      const { data: assistantMsg } = await supabase
        .from('ai_messages')
        .insert({
          user_id: user.id,
          conversation_id: convId,
          role: 'assistant',
          content: res.reply,
          explanation_mode: mode,
        })
        .select('*')
        .single();

      if (assistantMsg) {
        setMessages((prev) => [...prev, assistantMsg as AIMessage]);
      }

      await supabase.from('ai_conversations').update({ explanation_mode: mode }).eq('id', convId);
      await loadConversations();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'AI_NOT_CONFIGURED') {
        setAiMissingMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI teacher.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleFeedback = async (msg: AIMessage, feedback: 'understood' | 'confused') => {
    if (!supabase) return;
    await supabase.from('ai_messages').update({ understood_feedback: feedback }).eq('id', msg.id);
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, understood_feedback: feedback } : m)));
    if (feedback === 'confused') {
      await askTeacher('I am still a little confused. Can you explain this even more simply with an everyday example?');
    }
  };

  const saveToLibrary = async (msg: AIMessage) => {
    if (!supabase || !user) return;
    await supabase.from('saved_resources').insert({
      user_id: user.id,
      resource_type: 'ai_explanation',
      title: `${subject} Explanation (${msg.explanation_mode || mode})`,
      subject,
      topic: subject,
      language: profile?.preferred_language || 'English',
      content: msg.content,
    });
    setSavedToast('Saved explanation to My Learning Library.');
    window.setTimeout(() => setSavedToast(null), 3000);
  };

  return (
    <AppShell
      title="AI Personal Teacher"
      subtitle="Ask any question freely — zero judgment, simple words, and 9 explanation styles."
      actions={
        <button
          type="button"
          onClick={() => {
            setActiveConvId(null);
            setMessages([]);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <MessageSquarePlus className="h-4 w-4 text-indigo-600" />
          New Chat
        </button>
      }
    >
      <div className="space-y-4">
        {aiMissingMsg && <AISetupNotice message={aiMissingMsg} />}
        {savedToast && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-800">
            {savedToast}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800">
            {errorMsg}
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-4">
          {/* Conversation History */}
          <aside className="rounded-2xl border border-indigo-200/75 dark:border-indigo-900/50 bg-gradient-to-b from-white to-indigo-50/30 dark:from-slate-900 dark:to-indigo-950/20 p-4 space-y-3 h-fit">
            <h2 className="font-display text-sm font-bold">Previous Sessions</h2>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-500">Your saved chats will appear here so you can continue anytime.</p>
            ) : (
              <ul className="space-y-1.5 max-h-80 overflow-y-auto">
                {conversations.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConvId(c.id);
                        setSubject(c.subject);
                      }}
                      className={`w-full text-left rounded-xl px-3 py-2 text-xs transition-colors ${
                        activeConvId === c.id
                          ? 'bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <p className="truncate">{c.title}</p>
                      <span className="text-[11px] text-slate-400">{c.subject}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>

          {/* Main Teacher Chat */}
          <div className="lg:col-span-3 flex flex-col rounded-2xl border border-indigo-200/75 dark:border-indigo-900/50 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            {/* Mode Switcher */}
            <div className="border-b border-indigo-100/80 dark:border-slate-800 bg-gradient-to-r from-indigo-50/45 via-white to-violet-50/40 dark:from-indigo-950/20 dark:via-slate-900 dark:to-violet-950/20 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">Explanation Mode</span>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject (e.g., Python)"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EXPLANATION_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      mode === m.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 min-h-[360px] max-h-[520px] overflow-y-auto p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Sparkles className="h-8 w-8 text-indigo-500 mx-auto" />
                  <p className="font-display text-base font-bold">Ask anything — basic or advanced</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Try &ldquo;Explain Python loops&rdquo;, &ldquo;What is recursion?&rdquo;, or pick a 2-Mark / 5-Mark mode above.
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'max-w-[85%] bg-gradient-to-r from-indigo-600 to-violet-600 text-white whitespace-pre-wrap shadow-xs'
                          : 'w-full max-w-[96%] sm:max-w-[92%] bg-gradient-to-br from-white via-slate-50/70 to-indigo-50/35 border border-indigo-200/70 dark:from-slate-800/90 dark:via-slate-800/80 dark:to-indigo-950/30 dark:border-indigo-900/50 text-slate-800 dark:text-slate-100 shadow-xs'
                      }`}
                    >
                      {m.role === 'assistant' ? <MarkdownContent content={m.content} /> : m.content}
                    </div>

                    {m.role === 'assistant' && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => void handleFeedback(m, 'understood')}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 border ${
                            m.understood_feedback === 'understood'
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Understood
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleFeedback(m, 'confused')}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 border ${
                            m.understood_feedback === 'confused'
                              ? 'border-amber-500 bg-amber-50 text-amber-700'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-amber-600'
                          }`}
                        >
                          <HelpCircle className="h-3.5 w-3.5" /> Explain Another Way
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveToLibrary(m)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-indigo-600"
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" /> Save to Library
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
              {sending && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                  Preparing a simple explanation...
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askTeacher();
              }}
              className="border-t border-slate-100 dark:border-slate-800 p-4 flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a question (e.g., Explain Python loops with a real-life example)..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !question.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                Ask
              </button>
            </form>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
