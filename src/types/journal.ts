import type { Timestamp } from 'firebase/firestore';

export type NavSection =
  | 'dashboard'
  | 'milestones'
  | 'memories'
  | 'health'
  | 'vaccinations'
  | 'reminders'
  | 'growth'
  | 'profile';

export const GENDER_OPTIONS = ['', 'Girl', 'Boy', 'Non-binary', 'Prefer not to say'] as const;
export type GenderOption = (typeof GENDER_OPTIONS)[number];

export const BLOOD_GROUP_OPTIONS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'] as const;
export type BloodGroupOption = (typeof BLOOD_GROUP_OPTIONS)[number];

export const MILESTONE_CATEGORIES = [
  'Firsts',
  'Motor Skills',
  'Language',
  'Social',
  'Cognitive',
  'Health',
  'Achievement',
  'Other',
] as const;
export type MilestoneCategory = (typeof MILESTONE_CATEGORIES)[number];

export const HEALTH_RECORD_CATEGORIES = [
  'Prescription',
  'Medical Report',
  'Lab Report',
  'Consultation Note',
  'Other',
] as const;
export type HealthRecordCategory = (typeof HEALTH_RECORD_CATEGORIES)[number];

export const REMINDER_TYPES = ['Vaccination', 'Consultation', 'Check-up', 'Custom'] as const;
export type ReminderType = (typeof REMINDER_TYPES)[number];

export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const RECORD_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;

export const LIMITS = {
  NAME_MAX: 100,
  TITLE_MAX: 120,
  HEALTH_TITLE_MAX: 140,
  REMINDER_TITLE_MAX: 140,
  DESCRIPTION_MAX: 1500,
  CAPTION_MAX: 500,
  ALBUM_MAX: 60,
  DOCTOR_MAX: 120,
  CLINIC_MAX: 120,
  DOSE_MAX: 40,
  NOTES_MAX: 2000,
  VACCINE_NOTES_MAX: 1000,
  REMINDER_NOTES_MAX: 1000,
  GROWTH_NOTES_MAX: 500,
  FILE_NAME_MAX: 160,
  MAX_MILESTONE_PHOTOS: 6,
  MAX_FILE_BYTES: 2097152, // 2 MB
  CHUNK_SIZE_CHARS: 700000,
  MAX_CHUNKS: 4,
  HEIGHT_MAX_CM: 250,
  WEIGHT_MAX_KG: 200,
} as const;

export const PATTERNS = {
  DATE: /^\d{4}-\d{2}-\d{2}$/,
  ID: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface ChildProfile {
  ownerId: string;
  name: string;
  dob: string;
  photoFileId: string;
  gender: GenderOption;
  bloodGroup: BloodGroupOption;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Milestone {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  date: string;
  category: MilestoneCategory;
  photoFileIds: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Memory {
  id: string;
  ownerId: string;
  fileId: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  caption: string;
  date: string;
  album: string;
  milestoneId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface HealthRecord {
  id: string;
  ownerId: string;
  title: string;
  category: HealthRecordCategory;
  doctor: string;
  consultationDate: string;
  notes: string;
  fileId: string;
  fileName: string;
  mimeType: '' | 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type VaccinationStatus = 'Completed' | 'Upcoming' | 'Overdue';

export interface Vaccination {
  id: string;
  ownerId: string;
  vaccineName: string;
  doseNumber: string;
  completedDate: string;
  nextDueDate: string;
  doctor: string;
  clinic: string;
  notes: string;
  certificateFileId: string;
  certificateFileName: string;
  certificateMimeType: '' | 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
  certificateSizeBytes: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Reminder {
  id: string;
  ownerId: string;
  title: string;
  type: ReminderType;
  dueDate: string;
  notes: string;
  completed: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface GrowthMeasurement {
  id: string;
  ownerId: string;
  date: string;
  heightCm: number;
  weightKg: number;
  notes: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PrivateFileData {
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  objectUrl: string;
}

export interface UploadedFilePayload {
  fileId: string;
  fileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
}
