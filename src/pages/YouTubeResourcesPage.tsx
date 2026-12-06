import React, { useState } from 'react';
import { BookmarkPlus, ExternalLink, Loader2, Search, Youtube } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';

interface YouTubeVideo {
  videoId: string;
  title: string;
  channelName: string;
  description: string;
  thumbnailUrl: string;
  url: string;
  language: string;
}

const LANGUAGES = ['English', 'Hindi', 'Telugu', 'Tamil', 'Spanish', 'French'];

export function YouTubeResourcesPage() {
  const { user, profile } = useAuth();
  const [query, setQuery] = useState(profile?.target_subjects?.[0] ? `${profile.target_subjects[0]} basics` : '');
  const [language, setLanguage] = useState(profile?.preferred_language || 'English');
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [fallbackUrl, setFallbackUrl] = useState<string>('');
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setNotice(null);
    try {
      const res = await apiRequest<{
        configured: boolean;
        fallbackSearchUrl: string;
        videos: YouTubeVideo[];
        message?: string;
        warning?: string;
      }>(`/api/youtube/search?q=${encodeURIComponent(query.trim())}&language=${encodeURIComponent(language)}`);
      setConfigured(res.configured);
      setFallbackUrl(res.fallbackSearchUrl);
      setVideos(res.videos || []);
      setNotice(res.message || res.warning || null);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to search resources.');
    } finally {
      setLoading(false);
    }
  };

  const saveVideo = async (v: YouTubeVideo) => {
    if (!supabase || !user) return;
    await supabase.from('saved_resources').insert({
      user_id: user.id,
      resource_type: 'youtube_video',
      title: v.title,
      subject: query.trim() || 'Tutorial',
      topic: query.trim(),
      url: v.url,
      thumbnail_url: v.thumbnailUrl,
      channel_name: v.channelName,
      language: v.language,
      content: v.description,
    });
    setSavedMsg(`Saved "${v.title}" to My Learning Library.`);
    window.setTimeout(() => setSavedMsg(null), 3000);
  };

  const saveSearchLink = async () => {
    if (!supabase || !user || !fallbackUrl) return;
    await supabase.from('saved_resources').insert({
      user_id: user.id,
      resource_type: 'youtube_search',
      title: `YouTube Search: ${query.trim()} (${language})`,
      subject: query.trim(),
      topic: query.trim(),
      url: fallbackUrl,
      language,
      content: `Direct YouTube search link for ${query.trim()} in ${language}.`,
    });
    setSavedMsg('Saved YouTube search link to My Learning Library.');
    window.setTimeout(() => setSavedMsg(null), 3000);
  };

  return (
    <AppShell
      title="YouTube Learning Resources"
      subtitle="Find beginner-friendly video tutorials in your preferred language."
    >
      <div className="space-y-5">
        {savedMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
            {savedMsg}
          </div>
        )}

        <form
          onSubmit={handleSearch}
          className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Topic (e.g., Python loops, Quadratic equations)"
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
          />
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Find Videos
          </button>
        </form>

        {notice && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 dark:border-amber-900 dark:bg-amber-950/40 p-4 text-sm text-amber-900 dark:text-amber-100 space-y-2">
            <p>{notice}</p>
            {fallbackUrl && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={fallbackUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <Youtube className="h-4 w-4" />
                  Open Real YouTube Search for &ldquo;{query}&rdquo;
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => void saveSearchLink()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" /> Save Link to Library
                </button>
              </div>
            )}
          </div>
        )}

        {videos.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((v) => (
              <div
                key={v.videoId}
                className="sv-card-hover group rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {v.thumbnailUrl && (
                    <img
                      src={v.thumbnailUrl}
                      alt={v.title}
                      className="w-full h-40 object-cover bg-slate-100 transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                  <div className="p-4 space-y-1.5">
                    <h3 className="font-semibold text-sm line-clamp-2">{v.title}</h3>
                    <p className="text-xs font-medium text-indigo-600">{v.channelName}</p>
                    <p className="text-xs text-slate-500 line-clamp-2">{v.description}</p>
                  </div>
                </div>
                <div className="p-4 pt-0 flex items-center justify-between gap-2">
                  <a
                    href={v.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Watch <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void saveVideo(v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" /> Save
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {configured === null && (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
            Search any study topic above. When <code className="font-mono">YOUTUBE_API_KEY</code> is configured, verified
            videos appear here; otherwise, we give you a direct YouTube search link (never fabricated videos).
          </div>
        )}
      </div>
    </AppShell>
  );
}
