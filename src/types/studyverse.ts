export type KnowledgeLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type ThemePreference = 'light' | 'dark';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  current_study: string;
  education_level: string;
  target_subjects: string[];
  daily_study_hours: number;
  preferred_language: string;
  knowledge_level: KnowledgeLevel;
  theme_preference: ThemePreference;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface LearningGoal {
  id: string;
  user_id: string;
  title: string;
  subject_name: string;
  description: string;
  knowledge_level: KnowledgeLevel;
  duration_days: number;
  daily_minutes: number;
  preferred_start_time: string;
  preferred_end_time: string;
  include_breaks: boolean;
  available_days: string[];
  start_date: string;
  target_end_date: string;
  status: 'active' | 'paused' | 'completed';
  created_at: string;
}

export interface StudySession {
  id: string;
  user_id: string;
  schedule_id: string | null;
  goal_id: string | null;
  session_date: string;
  start_time: string;
  end_time: string;
  subject: string;
  topic: string;
  learning_objectives: string[];
  recommended_resources: Array<{ type: string; label: string; url?: string }>;
  break_minutes: number;
  quiz_available: boolean;
  status: 'pending' | 'in_progress' | 'completed' | 'missed' | 'rescheduled';
  completed_at: string | null;
  notes: string;
}

export interface TopicItem {
  id: string;
  user_id: string;
  goal_id: string | null;
  title: string;
  order_index: number;
  status: 'not_started' | 'in_progress' | 'completed' | 'needs_revision';
  mastery_score: number;
}

export interface QuizQuestion {
  id: string;
  attempt_id: string;
  question_index: number;
  question_type: 'mcq' | 'true_false' | 'fill_blank' | 'short_answer' | 'coding';
  topic: string;
  difficulty: KnowledgeLevel;
  prompt: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

export interface QuizAttempt {
  id: string;
  user_id: string;
  session_id: string | null;
  document_id: string | null;
  subject: string;
  topic: string;
  difficulty: KnowledgeLevel;
  total_questions: number;
  correct_count: number;
  score_percentage: number;
  time_taken_seconds: number;
  status: 'in_progress' | 'submitted';
  feedback_summary: string;
  recommended_revision_topics: string[];
  submitted_at: string | null;
  created_at: string;
}

export interface UploadedDocument {
  id: string;
  user_id: string;
  title: string;
  source_type: 'pdf' | 'image' | 'screenshot' | 'text' | 'pasted';
  file_path: string | null;
  file_mime: string | null;
  extracted_text: string;
  last_ai_mode: string | null;
  last_ai_output: string | null;
  created_at: string;
}

export interface AIConversation {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  topic: string;
  explanation_mode: string;
  updated_at: string;
}

export interface AIMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  explanation_mode: string | null;
  understood_feedback: 'understood' | 'confused' | null;
  created_at: string;
}

export interface SavedResource {
  id: string;
  user_id: string;
  resource_type: 'youtube_video' | 'youtube_search' | 'ai_explanation' | 'question' | 'roadmap' | 'bookmark';
  title: string;
  subject: string;
  topic: string;
  url: string | null;
  thumbnail_url: string | null;
  channel_name: string | null;
  language: string;
  content: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  session_id: string | null;
  notification_type:
    | 'session_reminder'
    | 'missed_session'
    | 'quiz_reminder'
    | 'goal_completed'
    | 'daily_summary'
    | 'revision_reminder'
    | 'system';
  title: string;
  body: string;
  action_url: string;
  scheduled_for: string;
  sent_at: string | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationPreferences {
  user_id: string;
  enabled: boolean;
  lead_minutes: number;
  sound_enabled: boolean;
  reminder_frequency: 'every_session' | 'daily_digest' | 'critical_only';
  daily_summary_time: string;
  missed_session_alerts: boolean;
  quiz_reminders: boolean;
}

export interface StudentNote {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  topic: string;
  content: string;
  tags: string[];
  updated_at: string;
}

export interface LearningStreak {
  user_id: string;
  current_streak: number;
  longest_streak: number;
  last_study_date: string | null;
  total_study_minutes: number;
}
