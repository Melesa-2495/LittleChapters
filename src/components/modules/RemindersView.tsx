import { useMemo, useState, type FormEvent } from 'react';
import { CalendarClock, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { deleteReminder, saveReminder, toggleReminderCompleted } from '../../lib/db';
import { formatDisplayDate, getRelativeDayLabel, getTodayISO, getUserFriendlyError, isReminderOverdue } from '../../lib/utils';
import { LIMITS, REMINDER_TYPES, type Reminder, type ReminderType } from '../../types/journal';
import { ConfirmDialog } from '../ConfirmDialog';
import { Modal } from '../Modal';

interface RemindersViewProps {
  userId: string;
  reminders: Reminder[];
  onRefresh: () => Promise<void>;
}

const FILTERS = ['Active', 'Overdue', 'Completed', 'All'] as const;
type FilterOption = (typeof FILTERS)[number];

export function RemindersView({ userId, reminders, onRefresh }: RemindersViewProps) {
  const [filter, setFilter] = useState<FilterOption>('Active');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [deleting, setDeleting] = useState<Reminder | null>(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<ReminderType>('Check-up');
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [completed, setCompleted] = useState(false);

  const [saving, setSaving] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const [error, setError] = useState('');

  const counts = useMemo(() => {
    const overdue = reminders.filter((r) => isReminderOverdue(r)).length;
    const active = reminders.filter((r) => !r.completed).length;
    const done = reminders.filter((r) => r.completed).length;
    return { Active: active, Overdue: overdue, Completed: done, All: reminders.length };
  }, [reminders]);

  const filtered = useMemo(() => {
    let list = reminders;
    if (filter === 'Active') list = reminders.filter((r) => !r.completed);
    if (filter === 'Overdue') list = reminders.filter((r) => isReminderOverdue(r));
    if (filter === 'Completed') list = reminders.filter((r) => r.completed);
    return [...list].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [reminders, filter]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setType('Check-up');
    setDueDate(getTodayISO());
    setNotes('');
    setCompleted(false);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (r: Reminder) => {
    setEditing(r);
    setTitle(r.title);
    setType(r.type);
    setDueDate(r.dueDate);
    setNotes(r.notes);
    setCompleted(r.completed);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Please enter a reminder title.');
      return;
    }
    if (!dueDate) {
      setError('Please choose a due date.');
      return;
    }

    setSaving(true);
    try {
      await saveReminder(
        userId,
        {
          title,
          type,
          dueDate,
          notes,
          completed,
        },
        editing?.id
      );
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (r: Reminder) => {
    try {
      await toggleReminderCompleted(userId, r.id, !r.completed);
      await onRefresh();
    } catch (err) {
      setError(getUserFriendlyError(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      await deleteReminder(userId, deleting.id);
      setDeleting(null);
      await onRefresh();
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-[#2C2A26]">Reminders</h1>
          <p className="text-sm text-[#5C5850] mt-1">
            Keep track of upcoming check-ups, consultations, vaccinations, and custom notes in-app.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add reminder
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              filter === f
                ? 'bg-[#2C2A26] text-white'
                : 'bg-[#F3EFE7] text-[#5C5850] hover:bg-[#EAE3D5]'
            }`}
          >
            {f} ({counts[f]})
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#EAE5DC] py-16 px-6 text-center">
          <CalendarClock className="w-8 h-8 text-[#B8B0A3] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#2C2A26] mb-1">
            {filter === 'Active'
              ? 'All caught up'
              : filter === 'Overdue'
              ? 'No overdue reminders'
              : 'No reminders here'}
          </h2>
          <p className="text-sm text-[#7A756C] max-w-sm mx-auto mb-6">
            Add reminders for upcoming pediatric visits, vaccinations, or personal notes.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer"
          >
            Create reminder
          </button>
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-[#EAE5DC] divide-y divide-[#EAE5DC]">
          {filtered.map((r) => {
            const overdue = isReminderOverdue(r);
            return (
              <div key={r.id} className="p-5 sm:p-6 flex items-start gap-4">
                <button
                  type="button"
                  onClick={() => handleToggle(r)}
                  aria-label={r.completed ? `Mark "${r.title}" incomplete` : `Mark "${r.title}" complete`}
                  className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    r.completed
                      ? 'bg-[#5C7A67] border-[#5C7A67] text-white'
                      : 'border-[#C9C1B3] bg-[#FAF8F4] hover:border-[#5C7A67]'
                  }`}
                >
                  {r.completed && <Check className="w-3.5 h-3.5" />}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
                    <span
                      className={`font-semibold ${
                        r.completed
                          ? 'text-[#5C7A67]'
                          : overdue
                          ? 'text-[#A85454]'
                          : 'text-[#365166]'
                      }`}
                    >
                      {r.completed ? 'Completed' : overdue ? 'Overdue' : 'Upcoming'}
                    </span>
                    <span aria-hidden="true" className="text-[#C7BEB0]">·</span>
                    <span className="text-[#7A756C]">{r.type}</span>
                    <span aria-hidden="true" className="text-[#C7BEB0]">·</span>
                    <span className="text-[#7A756C]">
                      {formatDisplayDate(r.dueDate)}
                      {!r.completed ? ` (${getRelativeDayLabel(r.dueDate)})` : ''}
                    </span>
                  </div>

                  <p
                    className={`font-serif text-lg mt-1 leading-snug ${
                      r.completed ? 'line-through text-[#7A756C]' : 'text-[#2C2A26]'
                    }`}
                  >
                    {r.title}
                  </p>

                  {r.notes && (
                    <p className="text-sm text-[#5C5850] mt-1 leading-relaxed whitespace-pre-wrap">
                      {r.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(r)}
                    aria-label={`Edit ${r.title}`}
                    className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#5C5850] hover:bg-[#F3EFE7] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(r)}
                    aria-label={`Delete ${r.title}`}
                    className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#A85454] hover:bg-[#FAF0F0] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit reminder' : 'Add reminder'}
        subtitle="Due dates and overdue status are shown right here inside Little Chapters."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="rem-title" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Title
            </label>
            <input
              id="rem-title"
              type="text"
              required
              maxLength={LIMITS.REMINDER_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 12-month wellness check-up"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rem-type" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Type
              </label>
              <select
                id="rem-type"
                value={type}
                onChange={(e) => setType(e.target.value as ReminderType)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              >
                {REMINDER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rem-date" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Due date
              </label>
              <input
                id="rem-date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="rem-notes" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Notes <span className="text-[#7A756C] font-normal">(optional)</span>
            </label>
            <textarea
              id="rem-notes"
              rows={3}
              maxLength={LIMITS.REMINDER_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bring immunization booklet, questions for the doctor..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none resize-y"
            />
          </div>

          {editing && (
            <label className="inline-flex items-center gap-2.5 text-sm text-[#2C2A26] cursor-pointer">
              <input
                type="checkbox"
                checked={completed}
                onChange={(e) => setCompleted(e.target.checked)}
                className="w-4 h-4 rounded accent-[#5C7A67]"
              />
              Mark as completed
            </label>
          )}

          {error && (
            <p className="text-sm text-[#A85454] bg-[#FAF0F0] border border-[#E8CECE] rounded-xl px-4 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#5C5850] hover:bg-[#F3EFE7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Save reminder'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleConfirmDelete}
        busy={busyDelete}
        title="Delete reminder?"
        description={deleting ? `"${deleting.title}" will be permanently removed.` : ''}
      />
    </div>
  );
}
