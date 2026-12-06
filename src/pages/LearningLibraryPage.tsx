import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Edit2,
  ExternalLink,
  Library,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { AIConversation, SavedResource, StudentNote, UploadedDocument } from '../types/studyverse';

export function LearningLibraryPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'resources' | 'documents' | 'chats' | 'notes'>('resources');

  const [resources, setResources] = useState<SavedResource[]>([]);
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [chats, setChats] = useState<AIConversation[]>([]);
  const [notes, setNotes] = useState<StudentNote[]>([]);

  const [noteTitle, setNoteTitle] = useState('');
  const [noteSubject, setNoteSubject] = useState('General');
  const [noteContent, setNoteContent] = useState('');

  const loadLibrary = async () => {
    if (!supabase || !user) return;
    const [rRes, dRes, cRes, nRes] = await Promise.all([
      supabase.from('saved_resources').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('uploaded_documents').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('ai_conversations').select('*').eq('user_id', user.id).order('updated_at', { ascending: false }),
      supabase.from('student_notes').select('*').eq('user_id', user.id).order('updated_at', { ascending: false }),
    ]);
    setResources((rRes.data || []) as SavedResource[]);
    setDocuments((dRes.data || []) as UploadedDocument[]);
    setChats((cRes.data || []) as AIConversation[]);
    setNotes((nRes.data || []) as StudentNote[]);
  };

  useEffect(() => {
    void loadLibrary();
  }, [user]);

  const queryLower = search.trim().toLowerCase();

  const filteredResources = useMemo(
    () =>
      resources.filter(
        (r) =>
          !queryLower ||
          r.title.toLowerCase().includes(queryLower) ||
          r.subject.toLowerCase().includes(queryLower) ||
          r.content.toLowerCase().includes(queryLower)
      ),
    [resources, queryLower]
  );

  const filteredDocuments = useMemo(
    () =>
      documents.filter(
        (d) => !queryLower || d.title.toLowerCase().includes(queryLower) || d.extracted_text.toLowerCase().includes(queryLower)
      ),
    [documents, queryLower]
  );

  const filteredChats = useMemo(
    () =>
      chats.filter(
        (c) => !queryLower || c.title.toLowerCase().includes(queryLower) || c.subject.toLowerCase().includes(queryLower)
      ),
    [chats, queryLower]
  );

  const filteredNotes = useMemo(
    () =>
      notes.filter(
        (n) => !queryLower || n.title.toLowerCase().includes(queryLower) || n.content.toLowerCase().includes(queryLower)
      ),
    [notes, queryLower]
  );

  const renameResource = async (r: SavedResource) => {
    if (!supabase) return;
    const nextTitle = window.prompt('Rename saved item:', r.title);
    if (!nextTitle || !nextTitle.trim()) return;
    await supabase.from('saved_resources').update({ title: nextTitle.trim() }).eq('id', r.id);
    await loadLibrary();
  };

  const deleteResource = async (id: string) => {
    if (!supabase) return;
    await supabase.from('saved_resources').delete().eq('id', id);
    await loadLibrary();
  };

  const deleteDocument = async (id: string) => {
    if (!supabase) return;
    await supabase.from('uploaded_documents').delete().eq('id', id);
    await loadLibrary();
  };

  const createNote = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!supabase || !user || !noteTitle.trim()) return;
    await supabase.from('student_notes').insert({
      user_id: user.id,
      title: noteTitle.trim(),
      subject: noteSubject.trim() || 'General',
      content: noteContent.trim(),
    });
    setNoteTitle('');
    setNoteContent('');
    await loadLibrary();
  };

  const deleteNote = async (id: string) => {
    if (!supabase) return;
    await supabase.from('student_notes').delete().eq('id', id);
    await loadLibrary();
  };

  return (
    <AppShell
      title="My Learning Library"
      subtitle="All your saved explanations, uploaded materials, YouTube resources, roadmaps, and personal notes."
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['resources', `Saved Items (${resources.length})`],
                ['documents', `Uploaded Docs (${documents.length})`],
                ['chats', `AI Chats (${chats.length})`],
                ['notes', `Personal Notes (${notes.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your library..."
              className="w-full sm:w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        {tab === 'resources' && (
          <div className="grid gap-4 sm:grid-cols-2">
            {filteredResources.length === 0 ? (
              <div className="sm:col-span-2 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
                <Library className="h-7 w-7 mx-auto mb-2 text-slate-400" />
                Save AI explanations, YouTube videos, or study roadmaps to view them here anytime.
              </div>
            ) : (
              filteredResources.map((r) => (
                <div
                  key={r.id}
                  className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                        {r.resource_type.replace('_', ' ')} • {r.subject}
                      </span>
                      <h3 className="font-semibold text-sm mt-0.5">{r.title}</h3>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void renameResource(r)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600"
                        aria-label="Rename item"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteResource(r.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                        aria-label="Delete item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {r.content && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap line-clamp-5">
                      {r.content}
                    </p>
                  )}
                  {r.url && (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      Open Resource <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'documents' && (
          <div className="space-y-3">
            {filteredDocuments.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-10">No uploaded documents yet.</p>
            ) : (
              filteredDocuments.map((d) => (
                <div
                  key={d.id}
                  className="sv-card-hover rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm">
                      {d.title}{' '}
                      <span className="ml-2 text-xs font-normal text-slate-400">({d.source_type})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => void deleteDocument(d.id)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">{d.extracted_text}</p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'chats' && (
          <div className="space-y-2.5">
            {filteredChats.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-10">No saved AI Teacher conversations yet.</p>
            ) : (
              filteredChats.map((c) => (
                <div
                  key={c.id}
                  className="sv-card-hover flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                >
                  <div>
                    <p className="font-semibold text-sm">{c.title}</p>
                    <p className="text-xs text-slate-500">
                      {c.subject} • Mode: {c.explanation_mode}
                    </p>
                  </div>
                  <Link
                    to={`/teacher?conversationId=${c.id}`}
                    className="rounded-xl bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
                  >
                    Continue Chat →
                  </Link>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'notes' && (
          <div className="grid gap-6 lg:grid-cols-3">
            <form
              onSubmit={createNote}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit"
            >
              <h3 className="font-display text-sm font-bold flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-indigo-600" /> New Personal Note
              </h3>
              <input
                type="text"
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={noteSubject}
                onChange={(e) => setNoteSubject(e.target.value)}
                placeholder="Subject"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <textarea
                rows={5}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Write key formulas, definitions, or quick reminders..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Save Note
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {filteredNotes.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-10">No personal notes yet.</p>
              ) : (
                filteredNotes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-semibold text-indigo-600">{n.subject}</span>
                        <h4 className="font-semibold text-sm">{n.title}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteNote(n.id)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{n.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
