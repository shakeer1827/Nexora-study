import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookmarkPlus,
  FileSearch,
  FileUp,
  HelpCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { MarkdownContent } from '../components/MarkdownContent';
import { AISetupNotice } from '../components/SetupBanner';
import { useAuth } from '../contexts/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';

const UNDERSTAND_ACTIONS = [
  { id: 'simple_words', label: 'Explain in Simple Words' },
  { id: 'summarize', label: 'Summarize Answer' },
  { id: 'line_by_line', label: 'Explain Line by Line' },
  { id: 'difficult_words', label: 'Identify Difficult Words' },
  { id: 'real_life', label: 'Give a Real-Life Example' },
  { id: 'exam_ready', label: 'Convert to Exam-Ready Answer' },
  { id: 'important_questions', label: 'Generate Important Questions' },
];

export function UnderstandAnswerPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('Study Note / Answer');
  const [sourceType, setSourceType] = useState<'pdf' | 'image' | 'screenshot' | 'text' | 'pasted'>('pasted');
  const [content, setContent] = useState('');
  const [filePath, setFilePath] = useState<string | null>(null);
  const [fileMime, setFileMime] = useState<string | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState('Reading File...');
  const [analyzing, setAnalyzing] = useState(false);
  const [activeAction, setActiveAction] = useState('simple_words');
  const [aiResult, setAiResult] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [aiMissingMsg, setAiMissingMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the selected file.'));
      reader.onload = () => {
        const res = String(reader.result || '');
        const commaIdx = res.indexOf(',');
        resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
      };
      reader.readAsDataURL(file);
    });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !supabase || !user) return;

    setErrorMsg(null);
    setWarningMsg(null);

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Please choose a file smaller than 10 MB.');
      return;
    }

    setExtracting(true);
    setExtractStatus('Preparing file...');
    try {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
      setFileMime(file.type);
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
      const isText = file.type.startsWith('text/') || /\.(txt|md)$/i.test(file.name);

      if (isPdf) setSourceType('pdf');
      else if (isImage) setSourceType('image');
      else setSourceType('text');

      // Non-blocking private backup upload to Supabase Storage
      const storagePath = `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      void supabase.storage
        .from('study-materials')
        .upload(storagePath, file)
        .then(({ error }) => {
          if (!error) setFilePath(storagePath);
        })
        .catch(() => {
          // Ignore optional storage bucket failure so extraction still completes
        });

      if (isText) {
        setExtractStatus('Reading text file...');
        const text = (await file.text()).trim();
        setContent(text);
        if (!text) {
          setWarningMsg('This text file appears empty. Paste or type content below.');
        }
        return;
      }

      if (isImage) {
        setExtractStatus('Loading browser OCR...');
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng', 1, {
          logger: (info: { status?: string; progress?: number }) => {
            if (info.status === 'recognizing text' && typeof info.progress === 'number') {
              setExtractStatus(`Reading image (${Math.round(info.progress * 100)}%)...`);
            }
          },
        });

        try {
          const ocrPromise = worker.recognize(file);
          const timeoutPromise = new Promise<never>((_, reject) => {
            window.setTimeout(() => reject(new Error('Image OCR timed out. Please try a clearer/smaller image or paste the text directly.')), 40_000);
          });
          const ret = await Promise.race([ocrPromise, timeoutPromise]);
          const text = (ret.data?.text || '').trim();
          setContent(text);
          if (!text) {
            setWarningMsg('No clear printed text was detected in this image. You can type or edit the answer directly below.');
          }
        } finally {
          await worker.terminate().catch(() => undefined);
        }
        return;
      }

      if (isPdf) {
        if (file.size > 3.2 * 1024 * 1024) {
          setErrorMsg('PDF is larger than 3.2 MB. Please upload a smaller PDF (under 3.2 MB) or take a screenshot of the page.');
          return;
        }
        setExtractStatus('Reading PDF text...');
        const base64Data = await readFileAsBase64(file);
        const extracted = await apiRequest<{ extractedText: string; warning?: string }>('/api/documents/extract', {
          method: 'POST',
          body: {
            fileName: file.name,
            mimeType: file.type || 'application/pdf',
            base64Data,
          },
        });
        setContent(extracted.extractedText || '');
        if (extracted.warning) setWarningMsg(extracted.warning);
        return;
      }

      setErrorMsg('Unsupported file format. Please upload PDF, PNG, JPG, WEBP, TXT, or MD.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not extract text from file.');
    } finally {
      setExtracting(false);
      setExtractStatus('Reading File...');
    }
  };

  const runUnderstandAction = async (actionId: string) => {
    if (!content.trim()) {
      setErrorMsg('Upload a file or paste an answer/question first.');
      return;
    }
    setActiveAction(actionId);
    setErrorMsg(null);
    setAiMissingMsg(null);
    setAnalyzing(true);

    try {
      const res = await apiRequest<{ reply: string }>('/api/ai/understand', {
        method: 'POST',
        body: {
          content,
          action: actionId,
          knowledgeLevel: profile?.knowledge_level || 'Beginner',
          preferredLanguage: profile?.preferred_language || 'English',
        },
      });
      setAiResult(res.reply);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'AI_NOT_CONFIGURED') {
        setAiMissingMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to analyze content.');
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const saveDocumentAndExplanation = async () => {
    if (!supabase || !user || !content.trim()) return;
    const { data: doc, error } = await supabase
      .from('uploaded_documents')
      .insert({
        user_id: user.id,
        title: title.trim() || 'Uploaded Study Material',
        source_type: sourceType,
        file_path: filePath,
        file_mime: fileMime,
        extracted_text: content,
        last_ai_mode: activeAction,
        last_ai_output: aiResult || null,
      })
      .select('id')
      .single();

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    if (aiResult) {
      await supabase.from('saved_resources').insert({
        user_id: user.id,
        resource_type: 'ai_explanation',
        title: `${title} (${activeAction})`,
        subject: 'Understand My Answer',
        topic: title,
        language: profile?.preferred_language || 'English',
        content: aiResult,
        metadata: { document_id: doc?.id },
      });
    }

    setSavedToast('Saved material and AI explanation to your Learning Library.');
    window.setTimeout(() => setSavedToast(null), 3500);
  };

  const createQuizFromMaterial = async () => {
    if (!supabase || !user || !content.trim()) return;
    const { data: doc } = await supabase
      .from('uploaded_documents')
      .insert({
        user_id: user.id,
        title: title.trim() || 'Study Material',
        source_type: sourceType,
        file_path: filePath,
        file_mime: fileMime,
        extracted_text: content,
      })
      .select('id')
      .single();

    navigate(`/quizzes?documentId=${doc?.id || ''}&topic=${encodeURIComponent(title)}`);
  };

  return (
    <AppShell
      title="Understand My Answer"
      subtitle="Upload PDFs, handwritten photos, screenshots, or paste complex text to simplify it."
    >
      <div className="space-y-5">
        {aiMissingMsg && <AISetupNotice message={aiMissingMsg} />}
        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
        {warningMsg && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
            {warningMsg}
          </div>
        )}
        {savedToast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
            {savedToast}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Input & OCR */}
          <div className="rounded-2xl border border-indigo-200/75 border-t-3 border-t-indigo-500/80 dark:border-indigo-900/50 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <FileUp className="h-4 w-4 text-indigo-600" />
                1. Upload or Paste Material
              </h2>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100">
                {extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                {extracting ? extractStatus : 'Upload PDF / Image / Text'}
                <input
                  type="file"
                  disabled={extracting}
                  accept=".pdf,.txt,.md,image/png,image/jpeg,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title for this note or answer"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-medium"
            />

            <textarea
              rows={10}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste a difficult textbook definition, your handwritten answer, or upload an image/PDF above..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5 text-sm leading-relaxed"
            />

            <div className="flex flex-wrap gap-2">
              {UNDERSTAND_ACTIONS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  disabled={analyzing || !content.trim()}
                  onClick={() => void runUnderstandAction(a.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    activeAction === a.id && aiResult
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  {a.label}
                </button>
              ))}
              <button
                type="button"
                disabled={!content.trim()}
                onClick={() => void createQuizFromMaterial()}
                className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                <HelpCircle className="h-3.5 w-3.5" /> Create Quiz From This
              </button>
            </div>
          </div>

          {/* AI Output */}
          <div className="rounded-2xl border border-violet-200/75 border-t-3 border-t-violet-500/80 dark:border-violet-900/50 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-base font-bold flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  2. Simplified AI Breakdown
                </h2>
                {content.trim() && (
                  <button
                    type="button"
                    onClick={() => void saveDocumentAndExplanation()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5 text-indigo-600" /> Save to Library
                  </button>
                )}
              </div>

              {analyzing ? (
                <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                  Reading carefully and simplifying...
                </div>
              ) : aiResult ? (
                <div className="rounded-xl bg-gradient-to-br from-white to-indigo-50/30 dark:from-slate-800/70 dark:to-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/50 p-4 max-h-[500px] overflow-y-auto">
                  <MarkdownContent content={aiResult} />
                </div>
              ) : (
                <div className="py-16 text-center space-y-2 text-slate-500">
                  <FileSearch className="h-8 w-8 mx-auto text-slate-400" />
                  <p className="text-sm">Choose an explanation option to see a clear, polite breakdown here.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
