import webpush from 'web-push';
import { ServiceError, callOpenWeightLLM, extractJsonObject, getAIConfig } from './aiProvider.js';
import { getSupabasePublicEnv, requireAuthenticatedUser } from './auth.js';
import { verifyQuizQuestions } from './mathVerify.js';

export interface ApiResponse {
  status: number;
  body: Record<string, unknown>;
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 40;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(userId: string) {
  const now = Date.now();
  const entry = rateBuckets.get(userId);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(userId, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return;
  }
  entry.count += 1;
  if (entry.count > RATE_MAX_REQUESTS) {
    throw new ServiceError(429, 'RATE_LIMITED', 'Too many requests in a short time. Please take a brief pause and try again.');
  }
}

const TEACHER_MODE_INSTRUCTIONS: Record<string, string> = {
  beginner:
    'Explain like a friendly expert teacher for a complete beginner. Define every term in plain words, give a simple everyday mental model first, then clean examples with outputs, and summarize variations in a table.',
  simple_english:
    'Explain in plain, crystal-clear simple English using short sentences, zero unnecessary jargon, and clean everyday examples.',
  real_life:
    'Lead with a relatable everyday analogy/mental model first, then map each part of the analogy directly to the real concept, example, and summary table.',
  step_by_step:
    'Break the explanation into clear numbered sections and ordered steps from basic concept to worked example, output, and key takeaways.',
  code_examples:
    'Show the general syntax first, followed by clean runnable code blocks, immediate Output blocks, token-by-token bullet breakdown, and a data-type/use-case comparison table.',
  short_answer:
    'Give a concise, structured summary (a 1-sentence definition, 2–3 tight bullets, and 1 mini example with output if applicable) without long paragraphs.',
  exam_style:
    'Structure as a high-scoring exam answer: clear heading, crisp Definition, Numbered Key Points, Worked Example (with Output if code/math), Comparison Table where helpful, and **Remember:** key note.',
  two_marks:
    'Format specifically as a 2-mark exam answer: crisp 2-line Definition plus 2–3 tight bullet points and a 1-line example.',
  five_marks:
    'Format specifically as a 5-mark exam answer: Title, 1. Definition & Concept, 2. Syntax / Formula & Worked Example (plus Output), 3. Key Types/Properties Table, and **Remember:** Exam Tip.',
};

const UNDERSTAND_MODE_INSTRUCTIONS: Record<string, string> = {
  simple_words: 'Rewrite and explain the student content in simple, beginner-friendly words without changing its original meaning.',
  summarize: 'Provide a clear, structured summary highlighting the core takeaways.',
  line_by_line: 'Break the content down line-by-line or sentence-by-sentence, explaining what each part means.',
  difficult_words: 'List difficult or technical words found in the text and define each in simple everyday language.',
  real_life: 'Give a relatable real-life example that illustrates the concept in this text.',
  exam_ready: 'Transform this material into a clean, well-structured, exam-ready answer.',
  important_questions: 'Generate 5 important practice questions (with brief model answers) based strictly on this content.',
  create_quiz: 'Generate a 5-question quiz based strictly on this uploaded material.',
};

function buildYoutubeSearchUrl(topic: string, language: string): string {
  const langSuffix = language && language.toLowerCase() !== 'english' ? ` ${language}` : '';
  const query = encodeURIComponent(`${topic} tutorial for beginners${langSuffix}`);
  return `https://www.youtube.com/results?search_query=${query}`;
}

async function handleHealth(): Promise<ApiResponse> {
  const supa = getSupabasePublicEnv();
  const ai = getAIConfig();
  const youtubeConfigured = Boolean((process.env.YOUTUBE_API_KEY || '').trim());
  const vapidPublic = (process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY || '').trim();
  const vapidPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();

  return {
    status: 200,
    body: {
      ok: true,
      integrations: {
        supabase: Boolean(supa),
        ai: Boolean(ai),
        aiModel: ai ? ai.model : null,
        youtube: youtubeConfigured,
        webPush: Boolean(vapidPublic && vapidPrivate),
        vapidPublicKey: vapidPublic || null,
      },
    },
  };
}

async function handlePlan(body: Record<string, unknown>, userId: string): Promise<ApiResponse> {
  checkRateLimit(userId);
  const goalTitle = String(body.goalTitle || '').trim();
  const subject = String(body.subject || '').trim();
  const durationDays = Math.min(90, Math.max(1, Number(body.durationDays || 10)));
  const dailyMinutes = Math.min(480, Math.max(20, Number(body.dailyMinutes || 60)));
  const startTime = String(body.startTime || '19:00');
  const endTime = String(body.endTime || '20:00');
  const includeBreaks = Boolean(body.includeBreaks ?? true);
  const availableDays = Array.isArray(body.availableDays) && body.availableDays.length > 0
    ? body.availableDays.map(String)
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const knowledgeLevel = String(body.knowledgeLevel || 'Beginner');
  const preferredLanguage = String(body.preferredLanguage || 'English');
  const startDate = String(body.startDate || new Date().toISOString().slice(0, 10));
  const syllabusTopics = String(body.syllabusTopics || '').trim();

  if (!goalTitle || !subject) {
    throw new ServiceError(400, 'VALIDATION_ERROR', 'Please provide both a learning goal and a subject.');
  }

  const breakMinutes = includeBreaks ? (dailyMinutes >= 60 ? 10 : 5) : 0;

  const systemPrompt = `You are NEXORA STUDY, an empathetic and realistic personal AI study planner.
Generate a realistic ${durationDays}-day learning roadmap tailored to:
- Student Knowledge Level: ${knowledgeLevel}
- Preferred Language for explanations: ${preferredLanguage}
- Daily study capacity: ${dailyMinutes} minutes (${startTime} to ${endTime}, break: ${breakMinutes} mins)
- Available weekdays: ${availableDays.join(', ')}
${syllabusTopics ? `- Student Syllabus Topics (STRICTLY focus on these topics and do NOT add off-syllabus topics):\n${syllabusTopics.slice(0, 2000)}` : ''}

Rules:
1. Never pack unrealistic workloads into a single day. Match topic depth to ${dailyMinutes} minutes/day.
2. Include logical progression (basics -> practice -> revision/assessment).
3. Return ONLY valid JSON matching:
{
  "rationale": "Brief encouraging explanation of how this plan fits the student's pace",
  "days": [
    {
      "dayNumber": 1,
      "topic": "Clear topic title",
      "learningObjectives": ["Objective 1", "Objective 2"],
      "resourceTip": "Type of practice or study activity (do NOT invent YouTube URLs or channel names)"
    }
  ]
}
Produce exactly ${durationDays} items in "days".`;

  const raw = await callOpenWeightLLM(
    [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Goal: ${goalTitle}\nSubject: ${subject}\nStart date: ${startDate}${syllabusTopics ? `\nSyllabus: ${syllabusTopics.slice(0, 2000)}` : ''}`,
      },
    ],
    { temperature: 0.4, maxTokens: 3200, jsonMode: true }
  );

  const parsed = extractJsonObject<{
    rationale?: string;
    days?: Array<{
      dayNumber?: number;
      topic?: string;
      learningObjectives?: string[];
      resourceTip?: string;
    }>;
  }>(raw);

  const days = Array.isArray(parsed.days) ? parsed.days : [];
  if (days.length === 0) {
    throw new ServiceError(502, 'AI_INVALID_PLAN', 'AI did not return valid study days.');
  }

  // Schedule days only on student's available weekdays
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const allowedSet = new Set(availableDays.map((d) => d.slice(0, 3).toLowerCase()));
  const cursor = new Date(`${startDate}T00:00:00`);
  const sessions = days.map((item, idx) => {
    let guard = 0;
    while (!allowedSet.has(dayNames[cursor.getDay()].toLowerCase()) && guard < 14) {
      cursor.setDate(cursor.getDate() + 1);
      guard += 1;
    }
    const isoDate = cursor.toISOString().slice(0, 10);
    cursor.setDate(cursor.getDate() + 1);

    const topic = String(item.topic || `${subject} Day ${idx + 1}`).trim();
    return {
      dayNumber: idx + 1,
      session_date: isoDate,
      start_time: startTime,
      end_time: endTime,
      subject,
      topic,
      learning_objectives: Array.isArray(item.learningObjectives)
        ? item.learningObjectives.map(String).slice(0, 5)
        : [`Understand ${topic}`],
      recommended_resources: [
        {
          type: 'activity',
          label: String(item.resourceTip || 'Read concepts and complete 2 practice exercises'),
        },
        {
          type: 'youtube_search',
          label: `Search YouTube: ${subject} ${topic}`,
          url: buildYoutubeSearchUrl(`${subject} ${topic}`, preferredLanguage),
        },
      ],
      break_minutes: breakMinutes,
      quiz_available: true,
    };
  });

  return {
    status: 200,
    body: {
      rationale: parsed.rationale || `Realistic ${durationDays}-day ${subject} plan built for ${dailyMinutes} min/day.`,
      sessions,
    },
  };
}

async function handleTeach(body: Record<string, unknown>, userId: string): Promise<ApiResponse> {
  checkRateLimit(userId);
  const question = String(body.question || '').trim();
  const mode = String(body.mode || 'beginner');
  const subject = String(body.subject || 'General').trim();
  const knowledgeLevel = String(body.knowledgeLevel || 'Beginner');
  const preferredLanguage = String(body.preferredLanguage || 'English');
  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];

  if (!question) {
    throw new ServiceError(400, 'VALIDATION_ERROR', 'Please enter a question or topic to learn.');
  }

  const modeInstruction = TEACHER_MODE_INSTRUCTIONS[mode] || TEACHER_MODE_INSTRUCTIONS.beginner;

  const systemPrompt = `You are Shaaj, NEXORA STUDY's exceptionally clear, structured, encouraging personal AI tutor.
Student profile:
- Knowledge Level: ${knowledgeLevel}
- Preferred Language: ${preferredLanguage}
- Subject Context: ${subject}

Current Explanation Mode: ${mode}
Mode Instruction: ${modeInstruction}

Formatting & Structure Standard (follow this clean tutorial structure for EVERY topic, adapted to the selected mode):
1. Start directly with a clear Markdown title heading (for example: "## Topic Name (Beginner-Friendly Explanation)") and a 1-sentence friendly intro. Do NOT start with generic greetings like "Hello again" or "I am so glad you asked".
2. Use clean numbered Markdown section headings ("### 1. What is ...?", "### 2. How to Use / How It Works", "### 3. Types / Common Patterns & Summary") unless "short_answer" or "two_marks" requires a compact format.
3. In Section 1:
   - Give a bold 1-sentence definition of the core concept.
   - Give a simple everyday mental model ("Think of ... like a ...") with 2–3 short bullet points and a concrete mini-illustration of labeled values.
4. In Section 2:
   - If the topic involves programming, syntax, or formulas: show the Syntax template in a fenced code block first, then clean example code in a properly tagged fenced code block (\`\`\`python, \`\`\`javascript, \`\`\`sql, etc.), immediately followed by "**Output:**" and a separate \`\`\`output fenced block showing the exact printed output.
   - Break down the key parts in short bullets wrapping symbols in inline code ticks (for example: \`=\` is the assignment operator) and add a "**Remember:** ..." callout clarifying the most common beginner confusion.
   - If the topic is non-coding (Physics, Chemistry, Biology, Math, History, etc.): show the step-by-step worked example, formula breakdown, and a "**Remember:** ..." note.
5. In Section 3 (whenever the topic has multiple types, rules, formulas, or comparisons):
   - Include a crisp Markdown table (e.g. \`| Type / Concept | Example | Meaning |\`) with short, easy-to-scan cells.
6. Teaching integrity:
   - Never shame or judge basic questions.
   - If you are unsure of a fact, say so honestly instead of guessing.
   - Never fabricate YouTube links or external citations.
   - Respond in ${preferredLanguage} (keep programming syntax standard and write explanations in ${preferredLanguage}).
   - End with one brief, friendly follow-up question inviting the student to test themselves or ask if anything needs another example.`;

  const messages = [
    { role: 'system' as const, content: systemPrompt },
    ...history.map((m: unknown) => {
      const msg = m as { role?: string; content?: string };
      return {
        role: (msg.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
        content: String(msg.content || ''),
      };
    }),
    { role: 'user' as const, content: question },
  ];

  const reply = await callOpenWeightLLM(messages, { temperature: 0.55, maxTokens: 1800 });

  return {
    status: 200,
    body: {
      reply,
      mode,
      youtubeSearchUrl: buildYoutubeSearchUrl(`${subject !== 'General' ? subject + ' ' : ''}${question}`, preferredLanguage),
    },
  };
}

async function handleUnderstand(body: Record<string, unknown>, userId: string): Promise<ApiResponse> {
  checkRateLimit(userId);
  const content = String(body.content || '').trim();
  const action = String(body.action || 'simple_words');
  const knowledgeLevel = String(body.knowledgeLevel || 'Beginner');
  const preferredLanguage = String(body.preferredLanguage || 'English');

  if (!content) {
    throw new ServiceError(400, 'VALIDATION_ERROR', 'Please upload a document/image or paste text first.');
  }

  const actionInstruction = UNDERSTAND_MODE_INSTRUCTIONS[action] || UNDERSTAND_MODE_INSTRUCTIONS.simple_words;

  const systemPrompt = `You are NEXORA STUDY's "Understand My Answer" tutor.
Student Level: ${knowledgeLevel}
Preferred Language: ${preferredLanguage}
Task: ${actionInstruction}

Rules:
- Start directly with a clear Markdown heading and structured sections/bullets/tables so the explanation is clean and easy to scan.
- Preserve the original factual meaning while making the language clear and accessible.
- If the uploaded answer contains factual mistakes or gaps, gently and politely point them out and show the accurate version (with a "**Remember:**" takeaway or comparison table if helpful).
- Use properly tagged code blocks (plus a separate \`\`\`output block when code output is shown) and inline code formatting for symbols/terms.
- Explain unfamiliar vocabulary clearly.
- Respond in ${preferredLanguage}.`;

  const reply = await callOpenWeightLLM(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Student Material:\n\n${content.slice(0, 12000)}` },
    ],
    { temperature: 0.45, maxTokens: 2000 }
  );

  return {
    status: 200,
    body: { reply, action },
  };
}

async function handleQuiz(body: Record<string, unknown>, userId: string): Promise<ApiResponse> {
  checkRateLimit(userId);
  const subject = String(body.subject || 'General').trim();
  const topic = String(body.topic || '').trim();
  const difficulty = String(body.difficulty || 'Beginner');
  const count = Math.min(10, Math.max(3, Number(body.count || 5)));
  const sourceText = String(body.sourceText || '').trim();
  const excludePrompts = Array.isArray(body.excludePrompts) ? body.excludePrompts.map(String).slice(-20) : [];
  const preferredLanguage = String(body.preferredLanguage || 'English');

  if (!topic && !sourceText) {
    throw new ServiceError(400, 'VALIDATION_ERROR', 'Provide a topic or study material to generate a quiz.');
  }

  const systemPrompt = `You are NEXORA STUDY's Quiz Generator.
Generate ${count} varied, original questions for:
- Subject: ${subject}
- Topic: ${topic || 'Uploaded Material'}
- Difficulty: ${difficulty}
- Language: ${preferredLanguage}

Include a healthy mix of question_type values from: "mcq", "true_false", "fill_blank", "short_answer", "coding" (use "coding" only if the subject is programming/CS).
${excludePrompts.length > 0 ? `Do NOT repeat or closely paraphrase these previous questions:\n- ${excludePrompts.join('\n- ')}` : ''}

Math & BODMAS Accuracy Rules:
- Always follow standard BODMAS / PEMDAS strictly:
  1. Brackets () / {} / []
  2. Orders (powers, roots)
  3. Division & Multiplication (equal precedence, evaluated strictly LEFT-TO-RIGHT)
  4. Addition & Subtraction (equal precedence, evaluated strictly LEFT-TO-RIGHT)
- Compute every step carefully before setting "correct_answer".
- For every "mcq", "correct_answer" MUST appear verbatim as one of the 4 items in "options", and the 3 distractors should reflect common mistakes (such as wrong BODMAS order).
- In "explanation", show the clear step-by-step calculation or reasoning.

Return ONLY valid JSON:
{
  "questions": [
    {
      "question_type": "mcq",
      "topic": "${topic || subject}",
      "difficulty": "${difficulty}",
      "prompt": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_answer": "Exact text of correct option or answer",
      "explanation": "Kind, clear step-by-step explanation of why this is correct"
    }
  ]
}
For "true_false", options must be ["True", "False"]. For "fill_blank", "short_answer", and "coding", options must be [].`;

  const raw = await callOpenWeightLLM(
    [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: sourceText
          ? `Base questions strictly on this study material:\n${sourceText.slice(0, 8000)}`
          : `Create a ${difficulty} quiz on ${subject} - ${topic}.`,
      },
    ],
    { temperature: 0.35, maxTokens: 2800, jsonMode: true }
  );

  const parsed = extractJsonObject<{
    questions?: Array<{
      question_type?: string;
      topic?: string;
      difficulty?: string;
      prompt?: string;
      options?: string[];
      correct_answer?: string;
      explanation?: string;
    }>;
  }>(raw);

  const mapped = (parsed.questions || []).slice(0, count).map((q, idx) => ({
    question_index: idx,
    question_type: ['mcq', 'true_false', 'fill_blank', 'short_answer', 'coding'].includes(String(q.question_type))
      ? String(q.question_type)
      : 'mcq',
    topic: String(q.topic || topic || subject),
    difficulty: ['Beginner', 'Intermediate', 'Advanced'].includes(String(q.difficulty))
      ? String(q.difficulty)
      : difficulty,
    prompt: String(q.prompt || ''),
    options: Array.isArray(q.options) ? q.options.map(String) : [],
    correct_answer: String(q.correct_answer || ''),
    explanation: String(q.explanation || ''),
  }));

  const questions = verifyQuizQuestions(mapped);

  if (questions.length === 0) {
    throw new ServiceError(502, 'AI_INVALID_QUIZ', 'Could not generate quiz questions.');
  }

  return { status: 200, body: { questions } };
}

async function handleEvaluateQuiz(body: Record<string, unknown>, userId: string): Promise<ApiResponse> {
  checkRateLimit(userId);
  const subject = String(body.subject || 'General');
  const topic = String(body.topic || '');
  const items = Array.isArray(body.items) ? body.items : [];

  if (items.length === 0) {
    throw new ServiceError(400, 'VALIDATION_ERROR', 'No quiz answers submitted.');
  }

  // Deterministic grading for objective questions + AI grading for open-ended questions when needed
  const results: Array<{
    questionId: string;
    isCorrect: boolean;
    aiFeedback: string;
  }> = [];

  const openEnded: Array<{ index: number; prompt: string; correctAnswer: string; studentAnswer: string }> = [];

  items.forEach((rawItem, idx) => {
    const item = rawItem as {
      questionId: string;
      questionType: string;
      prompt: string;
      correctAnswer: string;
      studentAnswer: string;
      explanation: string;
    };
    const student = String(item.studentAnswer || '').trim();
    const expected = String(item.correctAnswer || '').trim();

    if (item.questionType === 'mcq' || item.questionType === 'true_false') {
      const isCorrect = student.toLowerCase() === expected.toLowerCase();
      results[idx] = {
        questionId: item.questionId,
        isCorrect,
        aiFeedback: isCorrect
          ? item.explanation
            ? `Nice work! ${item.explanation}`
            : 'Nice work! You got this right.'
          : `${item.explanation || `The expected answer is "${expected}".`}`,
      };
    } else if (item.questionType === 'fill_blank' && student.toLowerCase() === expected.toLowerCase()) {
      results[idx] = {
        questionId: item.questionId,
        isCorrect: true,
        aiFeedback: 'Spot on!',
      };
    } else if (!student) {
      results[idx] = {
        questionId: item.questionId,
        isCorrect: false,
        aiFeedback: `No answer provided yet. ${item.explanation || `Expected: ${expected}`}`,
      };
    } else {
      openEnded.push({
        index: idx,
        prompt: item.prompt,
        correctAnswer: expected,
        studentAnswer: student,
      });
    }
  });

  if (openEnded.length > 0 && getAIConfig()) {
    try {
      const raw = await callOpenWeightLLM(
        [
          {
            role: 'system',
            content: `Grade student answers kindly and fairly. Return ONLY JSON: { "grades": [{ "index": 0, "isCorrect": true, "feedback": "Gentle, specific teacher feedback" }] }`,
          },
          { role: 'user', content: JSON.stringify(openEnded) },
        ],
        { temperature: 0.2, maxTokens: 1200, jsonMode: true }
      );
      const parsed = extractJsonObject<{ grades?: Array<{ index: number; isCorrect: boolean; feedback: string }> }>(raw);
      for (const g of parsed.grades || []) {
        const target = items[g.index] as { questionId: string } | undefined;
        if (target) {
          results[g.index] = {
            questionId: target.questionId,
            isCorrect: Boolean(g.isCorrect),
            aiFeedback: String(g.feedback || ''),
          };
        }
      }
    } catch {
      // Fallback to normalized token comparison if AI call fails during grading
    }
  }

  for (let i = 0; i < items.length; i += 1) {
    if (!results[i]) {
      const item = items[i] as { questionId: string; correctAnswer: string; studentAnswer: string; explanation: string };
      const isCorrect =
        item.studentAnswer.trim().toLowerCase() === item.correctAnswer.trim().toLowerCase();
      results[i] = {
        questionId: item.questionId,
        isCorrect,
        aiFeedback: isCorrect
          ? 'Well done!'
          : item.explanation || `Review this concept — expected answer: ${item.correctAnswer}`,
      };
    }
  }

  const correctCount = results.filter((r) => r.isCorrect).length;
  const pct = Math.round((correctCount / items.length) * 100);

  let motivation = '';
  if (pct >= 80) {
    motivation = `Awesome effort on ${topic || subject}! You scored ${correctCount}/${items.length} (${pct}%). You're ready to level up when you feel comfortable.`;
  } else if (pct >= 50) {
    motivation = `Good progress! You got ${correctCount}/${items.length} (${pct}%). Let's review the missed questions together so this topic feels effortless.`;
  } else {
    motivation = `Don't worry! You're still learning, and every attempt helps you improve. You scored ${correctCount}/${items.length}. Let's walk through the concepts you missed calmly and try a fresh practice set.`;
  }

  return {
    status: 200,
    body: {
      correctCount,
      totalQuestions: items.length,
      scorePercentage: pct,
      motivation,
      results,
    },
  };
}

async function handleRecommendations(body: Record<string, unknown>, userId: string): Promise<ApiResponse> {
  checkRateLimit(userId);
  const weakTopics = Array.isArray(body.weakTopics) ? body.weakTopics : [];
  const strongTopics = Array.isArray(body.strongTopics) ? body.strongTopics : [];
  const missedCount = Number(body.missedCount || 0);
  const averageScore = Number(body.averageScore || 0);
  const preferredLanguage = String(body.preferredLanguage || 'English');

  const raw = await callOpenWeightLLM(
    [
      {
        role: 'system',
        content: `You are NEXORA STUDY's adaptive study coach. Based on real student metrics, provide encouraging, specific recommendations and an optional timetable adjustment suggestion (which the student must approve).
Preferred Language: ${preferredLanguage}.
Never shame low scores. Return ONLY JSON:
{
  "summary": "Warm 2-sentence overview of their real progress",
  "actionSteps": ["Step 1...", "Step 2...", "Step 3...", "Step 4...", "Step 5..."],
  "suggestedScheduleAdjustment": {
    "needed": true,
    "reason": "Why a gentle adjustment helps",
    "proposedAction": "e.g. Add a 30-min revision session for Python Loops before moving ahead"
  }
}`,
      },
      {
        role: 'user',
        content: JSON.stringify({ weakTopics, strongTopics, missedCount, averageScore }),
      },
    ],
    { temperature: 0.45, maxTokens: 1200, jsonMode: true }
  );

  const parsed = extractJsonObject<Record<string, unknown>>(raw);
  return { status: 200, body: parsed };
}

async function handleDocumentExtract(body: Record<string, unknown>, userId: string): Promise<ApiResponse> {
  checkRateLimit(userId);
  const fileName = String(body.fileName || 'document.txt');
  const mimeType = String(body.mimeType || 'text/plain');
  const base64Data = String(body.base64Data || '');

  if (!base64Data) {
    throw new ServiceError(400, 'VALIDATION_ERROR', 'No file content received.');
  }

  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.byteLength > 10 * 1024 * 1024) {
    throw new ServiceError(413, 'FILE_TOO_LARGE', 'File exceeds the 10 MB limit.');
  }

  if (mimeType.startsWith('text/') || fileName.endsWith('.txt') || fileName.endsWith('.md')) {
    return {
      status: 200,
      body: { extractedText: buffer.toString('utf8').trim(), method: 'text' },
    };
  }

  if (mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf')) {
    try {
      const pdfModule = (await import('pdf-parse/lib/pdf-parse.js')) as {
        default?: (b: Buffer) => Promise<{ text: string }>;
      };
      const pdfParse = pdfModule.default || (pdfModule as unknown as (b: Buffer) => Promise<{ text: string }>);
      const result = await pdfParse(buffer);
      const text = (result.text || '').trim();
      if (!text) {
        return {
          status: 200,
          body: {
            extractedText: '',
            method: 'pdf-empty',
            warning: 'This PDF appears to be scanned images without embedded text. Please upload a screenshot/image of the page so browser OCR can read it.',
          },
        };
      }
      return { status: 200, body: { extractedText: text, method: 'pdf-parse' } };
    } catch (err) {
      throw new ServiceError(422, 'PDF_PARSE_FAILED', `Could not read PDF: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  }

  if (mimeType.startsWith('image/')) {
    if (process.env.VERCEL) {
      return {
        status: 200,
        body: {
          extractedText: '',
          method: 'client-ocr-required',
          warning: 'Image OCR runs inside your browser. If no text appeared, please try re-uploading a clear PNG/JPG screenshot or paste the text directly.',
        },
      };
    }
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng');
      const ret = await worker.recognize(buffer);
      await worker.terminate();
      const text = (ret.data?.text || '').trim();
      return {
        status: 200,
        body: {
          extractedText: text,
          method: 'tesseract-ocr',
          warning: text ? undefined : 'No clear text was detected in the image. You can edit or paste the question text below.',
        },
      };
    } catch (err) {
      throw new ServiceError(422, 'OCR_FAILED', `OCR failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  }

  throw new ServiceError(415, 'UNSUPPORTED_FILE_TYPE', 'Supported formats: PDF, PNG, JPG, WEBP, TXT, and MD.');
}

async function handleYoutubeSearch(queryParams: URLSearchParams, userId: string): Promise<ApiResponse> {
  checkRateLimit(userId);
  const query = (queryParams.get('q') || '').trim();
  const language = (queryParams.get('language') || 'English').trim();

  if (!query) {
    throw new ServiceError(400, 'VALIDATION_ERROR', 'Search query "q" is required.');
  }

  const fallbackSearchUrl = buildYoutubeSearchUrl(query, language);
  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();

  if (!apiKey) {
    return {
      status: 200,
      body: {
        configured: false,
        fallbackSearchUrl,
        videos: [],
        message: 'YOUTUBE_API_KEY is not configured. Use the direct YouTube search link below (no fake videos are generated).',
      },
    };
  }

  const searchQuery = `${query} beginner tutorial ${language !== 'English' ? language : ''}`.trim();
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'video');
  url.searchParams.set('maxResults', '6');
  url.searchParams.set('safeSearch', 'strict');
  url.searchParams.set('q', searchQuery);
  url.searchParams.set('key', apiKey);

  const ytRes = await fetch(url.toString());
  if (!ytRes.ok) {
    return {
      status: 200,
      body: {
        configured: true,
        fallbackSearchUrl,
        videos: [],
        warning: `YouTube API returned HTTP ${ytRes.status}. Use the direct YouTube search link instead.`,
      },
    };
  }

  const ytJson = (await ytRes.json()) as {
    items?: Array<{
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        description?: string;
        thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
      };
    }>;
  };

  const videos = (ytJson.items || [])
    .filter((item) => item.id?.videoId)
    .map((item) => ({
      videoId: item.id!.videoId!,
      title: item.snippet?.title || 'YouTube Tutorial',
      channelName: item.snippet?.channelTitle || 'YouTube Creator',
      description: item.snippet?.description || '',
      thumbnailUrl: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || '',
      url: `https://www.youtube.com/watch?v=${item.id!.videoId!}`,
      language,
    }));

  return {
    status: 200,
    body: {
      configured: true,
      fallbackSearchUrl,
      videos,
    },
  };
}

async function handlePushSend(body: Record<string, unknown>): Promise<ApiResponse> {
  const vapidPublic = (process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY || '').trim();
  const vapidPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const vapidSubject = (process.env.VAPID_SUBJECT || 'mailto:support@studyverse.app').trim();

  if (!vapidPublic || !vapidPrivate) {
    throw new ServiceError(
      503,
      'VAPID_NOT_CONFIGURED',
      'VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are required in .env.local for background Web Push.'
    );
  }

  const subscription = body.subscription as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | undefined;
  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    throw new ServiceError(400, 'VALIDATION_ERROR', 'Valid Web Push subscription object is required.');
  }

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
  await webpush.sendNotification(
    {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
    },
    JSON.stringify({
      title: String(body.title || 'NEXORA STUDY Study Reminder'),
      body: String(body.message || 'Hey! Your study session is ready. Let us learn something new today!'),
      url: String(body.url || '/timetable'),
    })
  );

  return { status: 200, body: { sent: true } };
}

async function handleCareerCounsel(body: Record<string, unknown>, userId: string): Promise<ApiResponse> {
  checkRateLimit(userId);
  const educationStage = String(body.educationStage || '').trim();
  const question = String(body.question || '').trim();
  const intake = (body.intake && typeof body.intake === 'object' ? body.intake : {}) as Record<string, unknown>;
  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];

  if (!educationStage) {
    throw new ServiceError(400, 'VALIDATION_ERROR', 'Education stage is required for career counselling.');
  }

  const favoriteSubjects = String(intake.favoriteSubjects || '').trim();
  const learningStyle = String(intake.learningStyle || '').trim();
  const careerPreference = String(intake.careerPreference || '').trim();
  const financialNeed = String(intake.financialNeed || '').trim();
  const preferredLocation = String(intake.preferredLocation || '').trim();
  const interests = Array.isArray(intake.interests)
    ? intake.interests.map((item) => String(item)).filter(Boolean).join(', ')
    : String(intake.interests || '').trim();
  const sectorInterest = String(intake.sectorInterest || '').trim();

  if (!question && !favoriteSubjects && !interests && !careerPreference) {
    throw new ServiceError(
      400,
      'VALIDATION_ERROR',
      'Please share at least your favorite subjects, interests, or a question for the AI Career Counsellor.'
    );
  }

  const systemPrompt = [
    'You are NEXORA STUDY AI Career Counsellor, a warm, deeply knowledgeable, completely unbiased Indian education and career counsellor.',
    'Follow these strict honesty and student-first rules:',
    '1. Recommend options STRICTLY matched to the student education stage, favorite subjects, interests, learning style, budget/scholarship needs, and sector goals.',
    '2. NEVER default to Computer Science / B.Tech / Engineering unless the student genuinely expressed interest or aptitude in math/computing/engineering. Present diverse pathways equally when appropriate (BiPC/Medical, Commerce/CA/BBA, Arts/Law/Civil Services, Polytechnic Diploma/ITI/Vocational, Pure Science, Design).',
    '3. Explain CLEARLY: why each path fits, realistic challenges, expected course duration, entrance exams, and honest job/salary considerations without promising guaranteed placements or guaranteed scholarships.',
    '4. NEVER invent unverified exact exam dates, cutoffs, or fake schemes. Remind students to check official portals (cets.apsche.ap.gov.in, jeemain.nta.nic.in, neet.nta.nic.in, scholarships.gov.in, jnanabhumi.ap.gov.in, sbtetap.gov.in) for current-cycle notifications.',
    '5. Output STRICT valid JSON with shape:',
    '{"reply":"clear conversational counselling response in plain markdown-free or clean bullet prose","disclaimer":"short realistic guidance reminder","recommendations":[{"pathwayTitle":"string","suitabilitySummary":"string","whyRecommended":"string","nextSteps":["string"],"relevantExams":["string"]}]}',
    'Include 2 to 4 tailored recommendations when answering an assessment or career-choice prompt (or 1-3 focused ones on narrow follow-up questions).',
  ].join('\n');

  const historyLines = history
    .map((m) => {
      const msg = m as Record<string, unknown>;
      return `${msg.role === 'assistant' ? 'Counsellor' : 'Student'}: ${String(msg.content || '').slice(0, 800)}`;
    })
    .filter(Boolean)
    .join('\n');

  const userPrompt = [
    `Current Education Stage: ${educationStage}`,
    `Favorite / Strong Subjects: ${favoriteSubjects || 'Not specified'}`,
    `Preferred Learning Style: ${learningStyle || 'Balanced theory & hands-on'}`,
    `Career & Lifestyle Preference: ${careerPreference || 'Not specified'}`,
    `Sector Interest (Govt / Private / Higher Studies / Entrepreneurship / Abroad): ${sectorInterest || 'Open to options'}`,
    `Preferred Location / State: ${preferredLocation || 'India / Open'}`,
    `Budget & Scholarship Context: ${financialNeed || 'Standard'}`,
    `Key Interests: ${interests || 'Exploring options'}`,
    historyLines ? `\nRecent conversation:\n${historyLines}` : '',
    `\nStudent message / focus: ${
      question ||
      'Based on my 7-point career assessment above, recommend the most suitable education streams, courses, entrance exams, and next steps for my stage.'
    }`,
  ]
    .filter(Boolean)
    .join('\n');

  const raw = await callOpenWeightLLM(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.45, maxTokens: 2048, jsonMode: true }
  );

  const parsed = extractJsonObject<{
    reply?: string;
    disclaimer?: string;
    recommendations?: Array<{
      pathwayTitle?: string;
      suitabilitySummary?: string;
      whyRecommended?: string;
      nextSteps?: string[];
      relevantExams?: string[];
    }>;
  }>(raw);

  const recommendations = Array.isArray(parsed.recommendations)
    ? parsed.recommendations.slice(0, 4).map((rec) => ({
        pathwayTitle: String(rec.pathwayTitle || 'Recommended Pathway'),
        suitabilitySummary: String(rec.suitabilitySummary || ''),
        whyRecommended: String(rec.whyRecommended || ''),
        nextSteps: Array.isArray(rec.nextSteps) ? rec.nextSteps.map(String).slice(0, 6) : [],
        relevantExams: Array.isArray(rec.relevantExams) ? rec.relevantExams.map(String).slice(0, 6) : [],
      }))
    : [];

  return {
    status: 200,
    body: {
      reply:
        String(parsed.reply || '').trim() ||
        'Here are balanced career options tailored to your stage and interests.',
      disclaimer:
        String(parsed.disclaimer || '').trim() ||
        'Guidance is educational and advisory. Always verify current-cycle eligibility, dates, and fee notifications on official exam/scholarship portals.',
      recommendations,
    },
  };
}

async function handleCareerRoadmap(body: Record<string, unknown>, userId: string): Promise<ApiResponse> {
  checkRateLimit(userId);
  const educationStage = String(body.educationStage || '').trim();
  const targetCareer = String(body.targetCareer || '').trim();
  const preferredState = String(body.preferredState || 'Andhra Pradesh / India').trim();
  const focusNote = String(body.focusNote || '').trim();

  if (!educationStage || !targetCareer) {
    throw new ServiceError(400, 'VALIDATION_ERROR', 'Both educationStage and targetCareer are required.');
  }

  const systemPrompt = [
    'You are an expert Indian Academic & Career Roadmap Architect for NEXORA STUDY.',
    'Generate a realistic, chronological 6-to-8-step roadmap tailored to the student current stage and target career.',
    'Include real Indian exam prep milestones, official portal checks (such as jeemain.nta.nic.in, neet.nta.nic.in, cets.apsche.ap.gov.in, sbtetap.gov.in, scholarships.gov.in, jnanabhumi.ap.gov.in), skill building, portfolio/projects, and scholarship verification.',
    'Do NOT invent specific unverified exam dates; use clear relative timing strings in target_date like "Month 1-2", "Before Board Exams", "Exam Cycle Window", or null.',
    'Output STRICT valid JSON:',
    '{"title":"string","summary":"string","steps":[{"step_order":1,"title":"string","description":"string","category":"Foundation|Exams|Admissions|Skills|Scholarships|Career","target_date":"string or null","official_url":"https://... or null"}]}',
  ].join('\n');

  const userPrompt = [
    `Education Stage: ${educationStage}`,
    `Target Career / Goal: ${targetCareer}`,
    `Preferred State / Region: ${preferredState}`,
    focusNote ? `Extra Constraints / Goals: ${focusNote}` : '',
    'Create a practical step-by-step student roadmap.',
  ]
    .filter(Boolean)
    .join('\n');

  const raw = await callOpenWeightLLM(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.35, maxTokens: 1800, jsonMode: true }
  );

  const parsed = extractJsonObject<{
    title?: string;
    summary?: string;
    steps?: Array<{
      step_order?: number;
      title?: string;
      description?: string;
      category?: string;
      target_date?: string | null;
      official_url?: string | null;
    }>;
  }>(raw);

  const steps = (Array.isArray(parsed.steps) ? parsed.steps : []).slice(0, 10).map((s, idx) => ({
    step_order: typeof s.step_order === 'number' ? s.step_order : idx + 1,
    title: String(s.title || `Milestone ${idx + 1}`),
    description: String(s.description || 'Complete this milestone and verify requirements on official portals.'),
    category: String(s.category || 'Foundation'),
    target_date: s.target_date ? String(s.target_date) : null,
    official_url:
      typeof s.official_url === 'string' && s.official_url.startsWith('https://') ? s.official_url : null,
  }));

  return {
    status: 200,
    body: {
      title: String(parsed.title || `${targetCareer} Roadmap`).trim(),
      summary:
        String(parsed.summary || '').trim() ||
        `Personalized roadmap for ${educationStage} aiming toward ${targetCareer}.`,
      steps,
    },
  };
}

export async function dispatchApiRequest(
  method: string,
  rawUrl: string,
  headers: Record<string, string | string[] | undefined>,
  body: Record<string, unknown>
): Promise<ApiResponse> {
  try {
    const parsedUrl = new URL(rawUrl, 'http://localhost');
    const pathname = parsedUrl.pathname;

    if (method === 'GET' && pathname === '/api/health') {
      return await handleHealth();
    }

    const user = await requireAuthenticatedUser(headers);

    if (method === 'POST' && pathname === '/api/ai/plan') {
      return await handlePlan(body, user.id);
    }
    if (method === 'POST' && pathname === '/api/ai/teach') {
      return await handleTeach(body, user.id);
    }
    if (method === 'POST' && pathname === '/api/ai/understand') {
      return await handleUnderstand(body, user.id);
    }
    if (method === 'POST' && pathname === '/api/ai/quiz') {
      return await handleQuiz(body, user.id);
    }
    if (method === 'POST' && pathname === '/api/ai/evaluate-quiz') {
      return await handleEvaluateQuiz(body, user.id);
    }
    if (method === 'POST' && pathname === '/api/ai/recommendations') {
      return await handleRecommendations(body, user.id);
    }
    if (method === 'POST' && pathname === '/api/career/counsel') {
      return await handleCareerCounsel(body, user.id);
    }
    if (method === 'POST' && pathname === '/api/career/roadmap') {
      return await handleCareerRoadmap(body, user.id);
    }
    if (method === 'POST' && pathname === '/api/documents/extract') {
      return await handleDocumentExtract(body, user.id);
    }
    if (method === 'GET' && pathname === '/api/youtube/search') {
      return await handleYoutubeSearch(parsedUrl.searchParams, user.id);
    }
    if (method === 'POST' && pathname === '/api/push/test') {
      return await handlePushSend(body);
    }

    return { status: 404, body: { error: 'NOT_FOUND', message: `Unknown API route: ${pathname}` } };
  } catch (err) {
    if (err instanceof ServiceError) {
      return { status: err.status, body: { error: err.code, message: err.message } };
    }
    return {
      status: 500,
      body: {
        error: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Unexpected server error.',
      },
    };
  }
}
