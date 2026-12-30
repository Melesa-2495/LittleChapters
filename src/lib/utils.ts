import { PATTERNS, type Vaccination, type VaccinationStatus, type Reminder } from '../types/journal';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODateLocal(dateStr: string): Date | null {
  if (!PATTERNS.DATE.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

export function formatDisplayDate(dateStr: string): string {
  const dt = parseISODateLocal(dateStr);
  if (!dt) return dateStr || '—';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const dt = parseISODateLocal(dateStr);
  if (!dt) return dateStr || '—';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function calculateAge(dobStr: string): {
  label: string;
  years: number;
  months: number;
  days: number;
} {
  const dob = parseISODateLocal(dobStr);
  if (!dob) return { label: '—', years: 0, months: 0, days: 0 };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (dob > today) {
    return { label: 'Due soon', years: 0, months: 0, days: 0 };
  }

  let years = today.getFullYear() - dob.getFullYear();
  let months = today.getMonth() - dob.getMonth();
  let days = today.getDate() - dob.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(today.getFullYear(), today.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const parts: string[] = [];
  if (years > 0) {
    parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
    if (months > 0) parts.push(`${months} ${months === 1 ? 'month' : 'months'}`);
  } else if (months > 0) {
    parts.push(`${months} ${months === 1 ? 'month' : 'months'}`);
    if (days > 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);
  } else {
    parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);
  }

  return { label: parts.join(', '), years, months, days };
}

export function getVaccinationStatus(v: Pick<Vaccination, 'completedDate' | 'nextDueDate'>): VaccinationStatus {
  const today = getTodayISO();
  if (v.completedDate && (!v.nextDueDate || v.nextDueDate > today)) {
    return 'Completed';
  }
  if (v.nextDueDate && v.nextDueDate < today) {
    return 'Overdue';
  }
  if (v.nextDueDate) {
    return 'Upcoming';
  }
  return v.completedDate ? 'Completed' : 'Upcoming';
}

export function isReminderOverdue(reminder: Pick<Reminder, 'dueDate' | 'completed'>): boolean {
  if (reminder.completed) return false;
  return reminder.dueDate < getTodayISO();
}

export function getRelativeDayLabel(dateStr: string): string {
  const target = parseISODateLocal(dateStr);
  if (!target) return dateStr;
  const today = parseISODateLocal(getTodayISO())!;
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays < -1) return `${Math.abs(diffDays)} days overdue`;
  if (diffDays <= 14) return `In ${diffDays} days`;
  return formatDisplayDate(dateStr);
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getUserFriendlyError(err: unknown): string {
  if (!(err instanceof Error)) return 'Something went wrong. Please try again.';
  try {
    const parsed = JSON.parse(err.message);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Quota exceeded')) {
        return 'Daily database quota exceeded. Quota resets at midnight Pacific time.';
      }
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'You do not have permission to perform this action. Please sign in with a verified Google account.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return err.message || 'Something went wrong. Please try again.';
}

export function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'LC';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
