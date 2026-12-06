import { describe, expect, it } from 'vitest';
import { dispatchApiRequest } from '../server/handlers.js';
import { evaluateBodmasExpression, verifyQuizQuestions } from '../server/mathVerify.js';
import { getMotivationalMessage, formatTime12h } from '../src/lib/motivation.ts';
import {
  BTECH_BRANCHES,
  ENTRANCE_EXAMS,
  SCHOLARSHIPS,
  STAGE_RECOMMENDED_TABS,
  VERIFIED_COLLEGES,
  getDefaultRoadmapTemplate,
} from '../src/data/careerData.ts';
import { matchScholarshipsPreliminary } from '../src/lib/careerStorage.ts';
import { CAREER_EDUCATION_STAGES } from '../src/types/career.ts';

describe('STUDYVERSE server API & helpers', () => {
  it('returns integration status on /api/health without leaking secrets', async () => {
    const res = await dispatchApiRequest('GET', '/api/health', {}, {});
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    const integrations = res.body.integrations as Record<string, unknown>;
    expect(typeof integrations.supabase).toBe('boolean');
    expect(typeof integrations.ai).toBe('boolean');
    expect(JSON.stringify(res.body)).not.toContain('AI_API_KEY');
  });

  it('blocks unauthenticated requests to protected AI endpoints', async () => {
    const res = await dispatchApiRequest('POST', '/api/ai/teach', {}, { question: 'What is a loop?' });
    expect([401, 503]).toContain(res.status);
  });

  it('formats 24h times into friendly 12h format', () => {
    expect(formatTime12h('19:00')).toBe('7:00 PM');
    expect(formatTime12h('09:30')).toBe('9:30 AM');
  });

  it('never shames low quiz scores in motivational messages', () => {
    const msg = getMotivationalMessage({
      completedToday: 0,
      streakDays: 0,
      latestQuizPct: 30,
      totalCompletedSessions: 1,
    });
    expect(msg.toLowerCase()).not.toContain('failed');
    expect(msg.toLowerCase()).not.toContain('poor');
    expect(msg.toLowerCase()).toContain("don't worry");
  });

  it('evaluates arithmetic expressions strictly with BODMAS left-to-right rules', () => {
    expect(evaluateBodmasExpression('1245 - 876 + 345')).toBe(714);
    expect(evaluateBodmasExpression('12 + 6 * 2 - 4 / 2')).toBe(22);
    expect(evaluateBodmasExpression('(10 + 5) * 2')).toBe(30);
  });

  it('fixes wrong LLM arithmetic answers and guarantees correct MCQ options', () => {
    const verified = verifyQuizQuestions([
      {
        question_index: 0,
        question_type: 'mcq',
        topic: 'BODMAS',
        difficulty: 'Beginner',
        prompt: 'What is the result of 12 + 6 * 2?',
        options: ['36', '18', '20', '30'],
        correct_answer: '36',
        explanation: 'Wrong order',
      },
    ]);
    expect(verified[0].correct_answer).toBe('24');
    expect(verified[0].options).toContain('24');
  });

  it('requires auth for /api/career/counsel and /api/career/roadmap', async () => {
    const counselRes = await dispatchApiRequest('POST', '/api/career/counsel', {}, { educationStage: 'Studying 10th Standard' });
    const roadmapRes = await dispatchApiRequest('POST', '/api/career/roadmap', {}, { educationStage: 'Studying 10th Standard', targetCareer: 'MBBS' });
    expect([401, 503]).toContain(counselRes.status);
    expect([401, 503]).toContain(roadmapRes.status);
  });

  it('keeps official https URLs and stage templates intact across the career catalog', () => {
    for (const exam of ENTRANCE_EXAMS) {
      expect(exam.officialUrl.startsWith('https://')).toBe(true);
      expect(exam.lastVerified.length).toBeGreaterThan(0);
    }
    for (const sch of SCHOLARSHIPS) {
      expect(sch.officialUrl.startsWith('https://')).toBe(true);
    }
    for (const col of VERIFIED_COLLEGES) {
      expect(col.officialUrl.startsWith('https://')).toBe(true);
    }
    for (const branch of BTECH_BRANCHES) {
      expect(branch.officialUrl.startsWith('https://')).toBe(true);
    }
    for (const stage of CAREER_EDUCATION_STAGES) {
      expect(STAGE_RECOMMENDED_TABS[stage].length).toBeGreaterThanOrEqual(3);
      const starterSteps = getDefaultRoadmapTemplate(stage);
      expect(starterSteps.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('performs transparent preliminary scholarship matching without guaranteeing eligibility', () => {
    const matches = matchScholarshipsPreliminary({
      stage: 'Studying Degree',
      state: 'Andhra Pradesh',
      category: 'OBC',
      gender: 'Female',
      isPwD: false,
      annualIncomeInr: 180000,
      percentage: 82,
      courseKeyword: 'B.Tech',
    });
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.some((m) => m.scholarship.scope === 'Andhra Pradesh')).toBe(true);
    expect(matches[0].caveat.toLowerCase()).toContain('preliminary');
  });
});
