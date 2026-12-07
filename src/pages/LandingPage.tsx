import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  FileSearch,
  GraduationCap,
  HeartHandshake,
  HelpCircle,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { InstallAppButton } from '../components/InstallAppButton';

const FEATURES = [
  {
    icon: CalendarCheck,
    title: 'Realistic AI Study Planner',
    description:
      'Turn goals like "Learn Python in 10 days" into break-aware daily timetables tailored to your exact free hours.',
  },
  {
    icon: GraduationCap,
    title: '9-Mode AI Personal Teacher',
    description:
      'Switch effortlessly between Beginner, Simple English, Real-Life Examples, Code Walkthroughs, and 2/5-Mark Exam Answers.',
  },
  {
    icon: FileSearch,
    title: 'Understand My Answer (OCR + PDF)',
    description:
      'Upload handwritten photos, screenshots, or PDFs. Get plain-English rewrites, difficult-word glossaries, and polite corrections.',
  },
  {
    icon: HelpCircle,
    title: 'Adaptive Quizzes From Your Schedule',
    description:
      'Fresh MCQs, fill-in-the-blanks, short answers, and coding questions generated from what you studied today.',
  },
  {
    icon: TrendingUp,
    title: 'Progress & Weak-Topic Insights',
    description:
      'Visual charts track study streaks, topic mastery, and weak areas—with gentle, student-approved schedule adjustments.',
  },
  {
    icon: Bell,
    title: 'Smart Device Reminders',
    description:
      'Service-worker Web Push notifications and in-app reminders keep you consistent even when the tab is closed.',
  },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">NEXORA STUDY</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <InstallAppButton label="Get App" variant="compact" />
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Log In
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-24">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            Your Personal AI Study Mentor
          </span>

          <h1 className="mt-5 font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Learn consistently without burnout.{' '}
            <span className="text-indigo-600">Understand every topic simply.</span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed">
            NEXORA STUDY builds realistic daily timetables around your schedule, explains tough concepts in plain
            language, reads your handwritten notes, quizzes you automatically, and encourages you through every attempt.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              to="/signup"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
            >
              Create Free Student Account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              I Already Have an Account
            </Link>
            <InstallAppButton
              label="Download App"
              variant="outline"
              className="w-full sm:w-auto px-6 py-3.5"
            />
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Private, row-level secured accounts
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Built-in breaks &amp; realistic pacing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <HeartHandshake className="h-4 w-4 text-indigo-500" />
              Gentle, judgment-free feedback
            </span>
          </div>
        </motion.div>
      </section>

      {/* Feature Grid */}
      <section className="border-t border-slate-100 bg-slate-50/70 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Everything a supportive personal teacher provides
            </h2>
            <p className="mt-2 text-slate-600">
              Designed for school, college, and self-taught learners who want structure, clarity, and steady momentum.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="sv-card-hover group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-transform duration-200 group-hover:scale-110">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-100 bg-white py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} NEXORA STUDY — Personal AI Study Mentor</p>
          <div className="flex items-center gap-4">
            <Link to="/signup" className="hover:text-indigo-600">Sign Up</Link>
            <Link to="/login" className="hover:text-indigo-600">Log In</Link>
            <Link to="/forgot-password" className="hover:text-indigo-600">Reset Password</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
