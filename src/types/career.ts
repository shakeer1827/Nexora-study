export type CareerEducationStage =
  | 'Studying 10th Standard'
  | 'Completed 10th Standard'
  | 'Studying Intermediate 1st Year'
  | 'Studying Intermediate 2nd Year'
  | 'Completed Intermediate (12th)'
  | 'Studying Diploma'
  | 'Completed Diploma'
  | 'Studying Degree'
  | 'Completed Degree';

export const CAREER_EDUCATION_STAGES: CareerEducationStage[] = [
  'Studying 10th Standard',
  'Completed 10th Standard',
  'Studying Intermediate 1st Year',
  'Studying Intermediate 2nd Year',
  'Completed Intermediate (12th)',
  'Studying Diploma',
  'Completed Diploma',
  'Studying Degree',
  'Completed Degree',
];

export type CareerSectionTab =
  | 'explore'
  | 'after-10th'
  | 'after-12th'
  | 'diploma'
  | 'btech'
  | 'exams'
  | 'scholarships'
  | 'colleges'
  | 'counsellor'
  | 'roadmap';

export interface IntermediateStreamGuide {
  id: string;
  code: string;
  name: string;
  category: 'Science' | 'Commerce & Arts' | 'Vocational';
  subjectsIncluded: string[];
  whatStudentsLearn: string;
  higherEducationOptions: string[];
  careerOpportunities: string[];
  duration: string;
  entranceExams: string[];
  skillsRequired: string[];
  futureJobOpportunities: string[];
  officialSourceName: string;
  officialUrl: string;
  lastVerified: string;
}

export interface DiplomaBranchGuide {
  id: string;
  name: string;
  duration: string;
  eligibility: string;
  entranceExams: string[];
  whatYouLearn: string;
  lateralEntryOption: string;
  privateSectorJobs: string[];
  govtSectorJobs: string[];
  higherEducationOptions: string[];
  officialSourceName: string;
  officialUrl: string;
  lastVerified: string;
}

export interface ITITradeGuide {
  id: string;
  name: string;
  duration: string;
  eligibility: string;
  coreSkills: string[];
  jobRoles: string[];
  apprenticeshipPath: string;
  officialSourceName: string;
  officialUrl: string;
  lastVerified: string;
}

export interface After12thCourseGuide {
  id: string;
  name: string;
  category: 'Engineering' | 'Medical & Healthcare' | 'Degree & Professional';
  duration: string;
  eligibility: string;
  admissionProcess: string;
  entranceExams: string[];
  careerOpportunities: string[];
  officialSourceName: string;
  officialUrl: string;
  lastVerified: string;
}

export interface BTechBranchDetail {
  id: string;
  shortName: string;
  fullName: string;
  whatStudentsStudy: string;
  importantSubjects: string[];
  requiredSkills: string[];
  careerOpportunities: string[];
  govtJobs: string[];
  privateJobs: string[];
  itOpportunities: string;
  nonItOpportunities: string;
  higherEducationOptions: string[];
  internshipOpportunities: string[];
  futureIndustryDemand: string;
  typicalSalaryIndia: string;
  salaryContextNote: string;
  officialSourceName: string;
  officialUrl: string;
  lastVerified: string;
}

export interface EntranceExamItem {
  id: string;
  name: string;
  fullName: string;
  category:
    | 'Engineering'
    | 'Polytechnic'
    | 'Medical'
    | 'General & Central Universities'
    | 'Law'
    | 'Architecture & Design';
  targetStages: CareerEducationStage[];
  purpose: string;
  eligibilityCriteria: string;
  requiredSubjects: string[];
  ageCriteria: string;
  applicationStartTypical: string;
  applicationCloseTypical: string;
  examWindowTypical: string;
  applicationFee: string;
  examPattern: string;
  syllabusSummary: string;
  preparationResources: Array<{ label: string; url: string }>;
  counsellingProcess: string;
  previousPapersUrl: string;
  officialUrl: string;
  sourceName: string;
  lastVerified: string;
  upcomingDateIso?: string | null;
  dateStatusNote: string;
}

export interface ScholarshipItem {
  id: string;
  name: string;
  provider: string;
  scope: 'National' | 'Andhra Pradesh' | 'Private / Foundation';
  tags: string[];
  eligibilityCriteria: string;
  requiredMarks: string;
  minMarksPct: number | null;
  incomeLimitInr: number | null;
  incomeLimitLabel: string;
  eligibleCategories: string[];
  eligibleGenders: Array<'All' | 'Female' | 'PwD'>;
  eligibleStates: string[];
  eligibleCourses: string[];
  eligibleStages: CareerEducationStage[];
  benefitAmount: string;
  applicationOpeningTypical: string;
  lastDateTypical: string;
  deadlineStatus: string;
  requiredDocuments: string[];
  applicationSteps: string[];
  renewalProcess: string;
  officialUrl: string;
  sourceName: string;
  lastVerified: string;
}

export interface CollegeItem {
  id: string;
  name: string;
  state: string;
  district: string;
  city: string;
  collegeType: 'Government' | 'Central / Autonomous' | 'Private';
  coursesOffered: string[];
  branches: string[];
  eligibility: string;
  admissionProcess: string;
  acceptedExams: string[];
  cutoffNote: string;
  annualFeeInrEstimate: number;
  feeStructure: string;
  hostelFacilities: string;
  placementStats: string;
  accreditation: string;
  officialUrl: string;
  sourceName: string;
  lastVerified: string;
}

export interface CareerStudentProfile {
  education_stage: CareerEducationStage;
  stream_or_branch: string;
  preferred_state: string;
  annual_budget_inr: string;
  annual_family_income_inr: string;
  previous_percentage: number | null;
  category: string;
  gender: string;
  interests: string[];
  learning_style: string;
  interested_abroad: boolean;
  target_goal: string;
}

export interface SavedCareerItem {
  id: string;
  item_type: 'career' | 'course' | 'branch' | 'exam' | 'scholarship' | 'college' | 'counsellor_note';
  item_id: string;
  title: string;
  subtitle: string;
  official_url?: string | null;
  application_status: 'saved' | 'preparing' | 'applied' | 'awarded';
  notes?: string;
  created_at: string;
}

export interface CareerRoadmapStep {
  id: string;
  step_order: number;
  title: string;
  description: string;
  category: string;
  target_date?: string | null;
  official_url?: string | null;
  is_completed: boolean;
}

export interface CareerRoadmap {
  id: string;
  title: string;
  education_stage: CareerEducationStage;
  target_career: string;
  summary: string;
  steps: CareerRoadmapStep[];
  created_at: string;
}

export interface CareerDeadlineReminder {
  id: string;
  item_type: 'exam' | 'scholarship' | 'roadmap_step';
  item_id: string;
  title: string;
  reminder_date: string;
  official_url?: string | null;
  notes?: string;
}

export interface CounsellorRecommendation {
  pathwayTitle: string;
  suitabilitySummary: string;
  whyRecommended: string;
  nextSteps: string[];
  relevantExams: string[];
}
