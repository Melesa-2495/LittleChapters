import { ArrowRight, CalendarClock, Camera, FileText, Milestone as MilestoneIcon, Syringe } from 'lucide-react';
import {
  calculateAge,
  formatDisplayDate,
  getInitials,
  getRelativeDayLabel,
  getVaccinationStatus,
  isReminderOverdue,
} from '../../lib/utils';
import type {
  ChildProfile,
  HealthRecord,
  Memory,
  Milestone,
  NavSection,
  Reminder,
  Vaccination,
} from '../../types/journal';
import { PrivateImage } from '../PrivateImage';

interface DashboardViewProps {
  userId: string;
  profile: ChildProfile | null;
  milestones: Milestone[];
  memories: Memory[];
  healthRecords: HealthRecord[];
  vaccinations: Vaccination[];
  reminders: Reminder[];
  onNavigate: (section: NavSection) => void;
}

export function DashboardView({
  userId,
  profile,
  milestones,
  memories,
  healthRecords,
  vaccinations,
  reminders,
  onNavigate,
}: DashboardViewProps) {
  const age = profile ? calculateAge(profile.dob) : null;

  const vaccineCounts = vaccinations.reduce(
    (acc, v) => {
      const s = getVaccinationStatus(v);
      acc[s] += 1;
      return acc;
    },
    { Completed: 0, Upcoming: 0, Overdue: 0 }
  );

  const nextDueVaccination = vaccinations
    .filter((v) => {
      const s = getVaccinationStatus(v);
      return (s === 'Overdue' || s === 'Upcoming') && Boolean(v.nextDueDate);
    })
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];

  const upcomingReminders = reminders
    .filter((r) => !r.completed)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);

  const recentMemories = memories.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Child Profile Summary Banner */}
      <section className="relative rounded-3xl overflow-hidden bg-white border border-[#EAE5DC]">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_280px] items-stretch">
          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-[#EBF1EC] text-[#354C3E] flex items-center justify-center shrink-0 border border-[#D7E3DA]">
                {profile?.photoFileId ? (
                  <PrivateImage
                    userId={userId}
                    fileId={profile.photoFileId}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-serif text-xl sm:text-2xl font-medium">
                    {profile ? getInitials(profile.name) : 'LC'}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#5C7A67] mb-1">
                  Child profile
                </p>
                <h1 className="font-serif text-2xl sm:text-3xl text-[#2C2A26] leading-tight truncate">
                  {profile ? profile.name : 'Set up child profile'}
                </h1>
                {profile ? (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[#5C5850] mt-1 tabular-nums">
                    <span>{age?.label}</span>
                    <span aria-hidden="true">·</span>
                    <span>Born {formatDisplayDate(profile.dob)}</span>
                    {profile.bloodGroup && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Blood group {profile.bloodGroup}</span>
                      </>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-[#5C5850] mt-1">
                    Add a name, date of birth, and photo to calculate age automatically.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="px-4 py-2 rounded-xl bg-[#F3EFE7] text-[#2C2A26] text-sm font-medium hover:bg-[#EAE3D5] transition-colors cursor-pointer whitespace-nowrap"
              >
                {profile ? 'Edit profile' : 'Create profile'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('milestones')}
                className="px-4 py-2 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer whitespace-nowrap"
              >
                Add milestone
              </button>
            </div>
          </div>

          <div className="hidden md:block relative bg-[#EAE5DC] overflow-hidden">
            <img
              src="/src/assets/images/journal_welcome_banner_1798604242737.jpg"
              alt="Minimalist linen journal stationery with sage green ribbon and pastel blue ceramic dish"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Summary Counts */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('milestones')}
          className="text-left p-5 rounded-2xl bg-white border border-[#EAE5DC] hover:border-[#C9D6CD] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#5C7A67] mb-3">
            <MilestoneIcon className="w-5 h-5" />
          </div>
          <p className="font-serif text-3xl text-[#2C2A26] tabular-nums">{milestones.length}</p>
          <p className="text-xs text-[#7A756C] mt-1">Milestones</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('memories')}
          className="text-left p-5 rounded-2xl bg-white border border-[#EAE5DC] hover:border-[#C2D3E0] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#6D8EA8] mb-3">
            <Camera className="w-5 h-5" />
          </div>
          <p className="font-serif text-3xl text-[#2C2A26] tabular-nums">{memories.length}</p>
          <p className="text-xs text-[#7A756C] mt-1">Photographs</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('health')}
          className="text-left p-5 rounded-2xl bg-white border border-[#EAE5DC] hover:border-[#D7CFC1] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#8C7B60] mb-3">
            <FileText className="w-5 h-5" />
          </div>
          <p className="font-serif text-3xl text-[#2C2A26] tabular-nums">{healthRecords.length}</p>
          <p className="text-xs text-[#7A756C] mt-1">Medical records</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vaccinations')}
          className="text-left p-5 rounded-2xl bg-white border border-[#EAE5DC] hover:border-[#C9D6CD] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#5C7A67] mb-3">
            <Syringe className="w-5 h-5" />
          </div>
          <p className="font-serif text-3xl text-[#2C2A26] tabular-nums">
            {vaccineCounts.Completed}
            <span className="text-lg text-[#7A756C] font-sans font-normal">
              /{vaccinations.length}
            </span>
          </p>
          <p className="text-xs text-[#7A756C] mt-1">Vaccines completed</p>
        </button>
      </section>

      {/* Vaccination Summary + Upcoming Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-3xl bg-white border border-[#EAE5DC] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-5">
              <h2 className="font-serif text-xl text-[#2C2A26]">Vaccination summary</h2>
              <button
                type="button"
                onClick={() => onNavigate('vaccinations')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#5C7A67] hover:text-[#354C3E] cursor-pointer whitespace-nowrap"
              >
                View all
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 pb-5 border-b border-[#EAE5DC]">
              <div>
                <p className="font-serif text-2xl text-[#354C3E] tabular-nums">{vaccineCounts.Completed}</p>
                <p className="text-xs text-[#7A756C] mt-0.5">Completed</p>
              </div>
              <div>
                <p className="font-serif text-2xl text-[#9A7440] tabular-nums">{vaccineCounts.Upcoming}</p>
                <p className="text-xs text-[#7A756C] mt-0.5">Upcoming</p>
              </div>
              <div>
                <p className="font-serif text-2xl text-[#A85454] tabular-nums">{vaccineCounts.Overdue}</p>
                <p className="text-xs text-[#7A756C] mt-0.5">Overdue</p>
              </div>
            </div>
          </div>

          <div className="pt-5">
            <p className="text-xs font-medium text-[#7A756C] mb-1.5">Next due vaccination</p>
            {nextDueVaccination ? (
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#2C2A26] truncate">
                    {nextDueVaccination.vaccineName}
                  </p>
                  <p className="text-xs text-[#5C5850] mt-0.5 tabular-nums">
                    Dose {nextDueVaccination.doseNumber} · {formatDisplayDate(nextDueVaccination.nextDueDate)}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    getVaccinationStatus(nextDueVaccination) === 'Overdue'
                      ? 'text-[#A85454]'
                      : 'text-[#9A7440]'
                  }`}
                >
                  {getRelativeDayLabel(nextDueVaccination.nextDueDate)}
                </span>
              </div>
            ) : (
              <p className="text-sm text-[#7A756C]">
                {vaccinations.length === 0
                  ? 'No vaccinations recorded yet.'
                  : 'No upcoming or overdue doses scheduled.'}
              </p>
            )}
          </div>
        </section>

        <section className="rounded-3xl bg-white border border-[#EAE5DC] p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 className="font-serif text-xl text-[#2C2A26]">Upcoming reminders</h2>
            <button
              type="button"
              onClick={() => onNavigate('reminders')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#5C7A67] hover:text-[#354C3E] cursor-pointer whitespace-nowrap"
            >
              Manage
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingReminders.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
              <CalendarClock className="w-7 h-7 text-[#B8B0A3] mb-2" />
              <p className="text-sm text-[#5C5850]">No upcoming reminders</p>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="mt-3 text-xs font-medium text-[#5C7A67] hover:text-[#354C3E] cursor-pointer"
              >
                Add a reminder
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EAE5DC]">
              {upcomingReminders.map((rem) => {
                const overdue = isReminderOverdue(rem);
                return (
                  <li key={rem.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#2C2A26] truncate">{rem.title}</p>
                      <p className="text-xs text-[#7A756C] mt-0.5 tabular-nums">
                        {rem.type} · {formatDisplayDate(rem.dueDate)}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 tabular-nums ${
                        overdue ? 'text-[#A85454]' : 'text-[#5C7A67]'
                      }`}
                    >
                      {getRelativeDayLabel(rem.dueDate)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Memories */}
      <section className="rounded-3xl bg-white border border-[#EAE5DC] p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="font-serif text-xl text-[#2C2A26]">Recent memories</h2>
          <button
            type="button"
            onClick={() => onNavigate('memories')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#5C7A67] hover:text-[#354C3E] cursor-pointer whitespace-nowrap"
          >
            Open gallery
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentMemories.length === 0 ? (
          <div className="py-10 text-center">
            <Camera className="w-7 h-7 text-[#B8B0A3] mx-auto mb-2" />
            <p className="text-sm text-[#5C5850]">Your photo gallery is waiting for its first memory.</p>
            <button
              type="button"
              onClick={() => onNavigate('memories')}
              className="mt-4 px-4 py-2 rounded-xl bg-[#EBF1F6] text-[#365166] text-sm font-medium hover:bg-[#DFE9F1] transition-colors cursor-pointer"
            >
              Upload a photo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {recentMemories.map((mem) => (
              <button
                key={mem.id}
                type="button"
                onClick={() => onNavigate('memories')}
                className="group text-left focus:outline-none cursor-pointer"
              >
                <div className="aspect-square rounded-2xl overflow-hidden bg-[#F3EFE7] border border-[#EAE5DC]">
                  <PrivateImage
                    userId={userId}
                    fileId={mem.fileId}
                    alt={mem.caption || mem.album}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <p className="text-xs text-[#2C2A26] mt-2 truncate">
                  {mem.caption || mem.album}
                </p>
                <p className="text-[11px] text-[#7A756C] tabular-nums">
                  {formatDisplayDate(mem.date)}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
