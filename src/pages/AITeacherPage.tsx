import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookmarkPlus,
  CheckCircle2,
  FileText,
  HelpCircle,
  History,
  Lightbulb,
  Loader2,
  Plus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MarkdownContent } from '../components/MarkdownContent';
import { AISetupNotice } from '../components/SetupBanner';
import { ShaajAvatar } from '../components/ShaajAvatar';
import { useAuth } from '../contexts/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { AIConversation, AIMessage } from '../types/studyverse';

const EXPLANATION_MODES = [
  { id: 'beginner', label: "Beginner Friendly" },
  { id: 'simple_english', label: 'Simple English' },
  { id: 'real_life', label: 'Real-Life Examples' },
  { id: 'step_by_step', label: 'Step by Step' },
  { id: 'code_examples', label: 'Code Examples' },
  { id: 'short_answer', label: 'Short Answer' },
  { id: 'exam_style', label: 'Exam-Style' },
  { id: 'two_marks', label: '2 Marks' },
  { id: 'five_marks', label: '5 Marks' },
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
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const [sending, setSending] = useState(false);
  const [aiMissingMsg, setAiMissingMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const skipNextLoadForConvRef = useRef<string | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, sending]);

  const askTeacher = async (customPrompt?: string, overrideMode?: string) => {
    const promptText = (customPrompt ?? question).trim();
    const activeMode = overrideMode || mode;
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
            explanation_mode: activeMode,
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
          explanation_mode: activeMode,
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
          mode: activeMode,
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
          explanation_mode: activeMode,
        })
        .select('*')
        .single();

      if (assistantMsg) {
        setMessages((prev) => [...prev, assistantMsg as AIMessage]);
      }

      await supabase.from('ai_conversations').update({ explanation_mode: activeMode }).eq('id', convId);
      await loadConversations();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'AI_NOT_CONFIGURED') {
        setAiMissingMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Shaaj AI Tutor.');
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
      await askTeacher(
        'I am still a little confused. Can you explain this even more simply with an everyday example?'
      );
    }
  };

  const saveToLibrary = async (msg: AIMessage) => {
    if (!supabase || !user) return;
    await supabase.from('saved_resources').insert({
      user_id: user.id,
      resource_type: 'ai_explanation',
      title: `${subject} with Shaaj (${msg.explanation_mode || mode})`,
      subject,
      topic: subject,
      language: profile?.preferred_language || 'English',
      content: msg.content,
    });
    setSavedToast('Saved explanation to My Learning Library.');
    window.setTimeout(() => setSavedToast(null), 3000);
  };

  const startNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setErrorMsg(null);
    setMobileHistoryOpen(false);
    composerInputRef.current?.focus();
  };

  const triggerQuickAction = (type: 'summarize' | 'explain' | 'quiz') => {
    const topicLabel = subject && subject !== 'General' ? subject : 'this topic';
    if (type === 'summarize') {
      setMode('short_answer');
      setQuestion(`Summarize the key concepts of ${topicLabel} clearly with bullet points and examples.`);
      composerInputRef.current?.focus();
      return;
    }
    if (type === 'explain') {
      setMode('beginner');
      setQuestion(`Explain ${topicLabel} from the basics with clear examples and output.`);
      composerInputRef.current?.focus();
      return;
    }
    void askTeacher(
      `Quiz me with 3 quick beginner-friendly practice questions on ${topicLabel} (ask one question at a time or let me reply, and give gentle feedback).`,
      'beginner'
    );
  };

  return (
    <AppShell
      title="Shaaj AI Tutor"
      subtitle="Your personal learning assistant — simple explanations, clean examples, and instant practice."
      actions={
        <button
          type="button"
          onClick={startNewChat}
          className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-950/50 px-3 py-2 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/50 transition-colors"
        >
          <Plus className="h-4 w-4" />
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
          {/* Desktop Session History */}
          <aside className="hidden lg:block rounded-3xl border border-violet-200/80 dark:border-violet-900/50 bg-gradient-to-b from-white via-white to-violet-50/40 dark:from-slate-900 dark:to-violet-950/20 p-4 space-y-3 h-fit shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <History className="h-4 w-4 text-violet-600" />
                Recent Chats
              </h2>
              <span className="rounded-full bg-violet-100/80 dark:bg-violet-950/60 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                {conversations.length}
              </span>
            </div>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-500">
                Your saved conversations with Shaaj will appear here anytime.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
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
                          ? 'bg-gradient-to-r from-violet-100/90 to-indigo-50 text-violet-800 font-semibold dark:from-violet-950/70 dark:to-indigo-950/50 dark:text-violet-200 border border-violet-200/70 dark:border-violet-800/60'
                          : 'hover:bg-violet-50/60 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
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

          {/* Main Shaaj AI Tutor Surface */}
          <div className="lg:col-span-3 relative flex flex-col rounded-3xl border border-violet-200/80 dark:border-violet-900/50 bg-gradient-to-b from-violet-50/50 via-white to-indigo-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/20 overflow-hidden shadow-sm min-h-[600px]">
            {/* Top Bar inside Shaaj card */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-100/90 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm px-4 sm:px-5 py-3">
              <div className="flex items-center gap-2.5">
                <ShaajAvatar size="sm" />
                <div>
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-violet-600" />
                    <span className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      Shaaj AI Tutor
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Your personal learning assistant
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject (e.g., Python)"
                  aria-label="Study subject"
                  className="w-28 sm:w-36 rounded-xl border border-violet-200/80 dark:border-slate-700 bg-violet-50/50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-violet-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen((prev) => !prev)}
                  className="lg:hidden inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  <History className="h-3.5 w-3.5 text-violet-600" />
                  Chats
                </button>
                <button
                  type="button"
                  onClick={startNewChat}
                  className="inline-flex items-center gap-1 rounded-xl bg-white dark:bg-slate-800 border border-violet-200 dark:border-violet-800 px-2.5 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/50"
                >
                  New Chat <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Mobile Sessions Drawer */}
            {mobileHistoryOpen && (
              <div className="lg:hidden border-b border-violet-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                  <span>Previous Sessions</span>
                  <button
                    type="button"
                    onClick={() => setMobileHistoryOpen(false)}
                    className="rounded-lg p-1 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {conversations.length === 0 ? (
                  <p className="text-xs text-slate-500">No previous sessions yet.</p>
                ) : (
                  <div className="flex flex-col gap-1 max-h-40 overflow-y-auto">
                    {conversations.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setActiveConvId(c.id);
                          setSubject(c.subject);
                          setMobileHistoryOpen(false);
                        }}
                        className={`text-left rounded-lg px-2.5 py-1.5 text-xs truncate ${
                          activeConvId === c.id
                            ? 'bg-violet-100 text-violet-800 font-semibold dark:bg-violet-950/70 dark:text-violet-200'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {c.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Explanation Style Strip */}
            <div className="border-b border-violet-100/70 dark:border-slate-800/80 bg-white/55 dark:bg-slate-900/50 px-4 sm:px-5 py-2.5 flex items-center gap-1.5 overflow-x-auto">
              <span className="shrink-0 text-[11px] font-semibold text-slate-500 mr-1">Style:</span>
              {EXPLANATION_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                    mode === m.id
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-xs'
                      : 'bg-white/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-violet-100 dark:border-slate-700 hover:border-violet-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Center Body: Hero Empty State OR Chat Feed */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-4 sm:py-6 space-y-5 max-w-xl mx-auto">
                  <ShaajAvatar size="lg" />

                  <div className="space-y-1">
                    <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-white">
                      Hi, I&apos;m Shaaj 👋
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      How can I help you learn today?
                    </p>
                  </div>

                  {/* 3 Quick Action Cards */}
                  <div className="grid w-full grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => triggerQuickAction('summarize')}
                      className="sv-tile-hover group text-left rounded-2xl border border-violet-200/80 dark:border-violet-900/60 bg-gradient-to-br from-white to-violet-50/90 dark:from-slate-800/80 dark:to-violet-950/35 p-3.5 shadow-xs"
                    >
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-violet-100 dark:bg-violet-900/60 text-violet-600 dark:text-violet-300 mb-2">
                        <FileText className="h-4 w-4" />
                      </span>
                      <p className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        Summarize
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        My Notes &amp; Key Points
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => triggerQuickAction('explain')}
                      className="sv-tile-hover group text-left rounded-2xl border border-sky-200/80 dark:border-sky-900/60 bg-gradient-to-br from-white to-sky-50/90 dark:from-slate-800/80 dark:to-sky-950/35 p-3.5 shadow-xs"
                    >
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-900/60 text-sky-600 dark:text-sky-300 mb-2">
                        <Lightbulb className="h-4 w-4" />
                      </span>
                      <p className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        Explain
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Concepts Step by Step
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => triggerQuickAction('quiz')}
                      className="sv-tile-hover group text-left rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-gradient-to-br from-white to-emerald-50/90 dark:from-slate-800/80 dark:to-emerald-950/35 p-3.5 shadow-xs"
                    >
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300 mb-2">
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                      <p className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        Quiz Me
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Test My Knowledge
                      </p>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          m.role === 'user'
                            ? 'max-w-[85%] bg-gradient-to-r from-violet-600 to-indigo-600 text-white whitespace-pre-wrap shadow-xs'
                            : 'w-full max-w-[97%] sm:max-w-[93%] bg-gradient-to-br from-white via-white to-violet-50/35 border border-violet-200/75 dark:from-slate-800/90 dark:via-slate-800/80 dark:to-violet-950/25 dark:border-violet-900/50 text-slate-800 dark:text-slate-100 shadow-xs'
                        }`}
                      >
                        {m.role === 'assistant' ? <MarkdownContent content={m.content} /> : m.content}
                      </div>

                      {m.role === 'assistant' && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => void handleFeedback(m, 'understood')}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 border bg-white/80 dark:bg-slate-900 ${
                              m.understood_feedback === 'understood'
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 hover:text-emerald-600'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Understood
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleFeedback(m, 'confused')}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 border bg-white/80 dark:bg-slate-900 ${
                              m.understood_feedback === 'confused'
                                ? 'border-amber-500 bg-amber-50 text-amber-700'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 hover:text-amber-600'
                            }`}
                          >
                            <HelpCircle className="h-3.5 w-3.5" /> Explain Another Way
                          </button>
                          <button
                            type="button"
                            onClick={() => void saveToLibrary(m)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-slate-600 hover:text-violet-600"
                          >
                            <BookmarkPlus className="h-3.5 w-3.5" /> Save to Library
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  {sending && (
                    <div className="flex items-center gap-2.5 text-xs text-violet-700 dark:text-violet-300 bg-white/80 dark:bg-slate-800/70 border border-violet-200/70 dark:border-violet-900/50 rounded-2xl px-4 py-3 w-fit">
                      <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
                      Shaaj is preparing a clear explanation...
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Bottom Floating Card Composer */}
            <div className="px-4 sm:px-5 pb-3 pt-1">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void askTeacher();
                }}
                className="rounded-2xl border border-violet-200/90 dark:border-violet-800/60 bg-white dark:bg-slate-950 p-3 shadow-sm focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-200/60 dark:focus-within:ring-violet-900/40 transition-all"
              >
                <textarea
                  ref={composerInputRef}
                  rows={2}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (!sending && question.trim()) {
                        void askTeacher();
                      }
                    }
                  }}
                  placeholder="Ask anything about your learning..."
                  className="w-full resize-none bg-transparent px-1 py-0.5 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-violet-50 dark:bg-violet-950/50 border border-violet-200/70 dark:border-violet-800/50 px-2 py-0.5 font-semibold text-violet-700 dark:text-violet-300">
                      <Sparkles className="h-3 w-3" />
                      {EXPLANATION_MODES.find((m) => m.id === mode)?.label || 'Beginner Friendly'}
                    </span>
                    <span className="hidden sm:inline text-slate-400">
                      Press Enter to ask Shaaj
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={sending || !question.trim()}
                    aria-label="Send question to Shaaj"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 via-violet-600 to-purple-600 text-white shadow-sm hover:opacity-95 disabled:opacity-50 transition-opacity"
                  >
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </button>
                </div>
              </form>
              <p className="mt-2 text-center text-[11px] text-slate-400">
                Shaaj AI may make mistakes. Verify important exam facts.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
