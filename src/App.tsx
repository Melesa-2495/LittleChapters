import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  CalendarClock,
  Camera,
  FileText,
  Home,
  Loader2,
  LogOut,
  Menu,
  Milestone as MilestoneIcon,
  Ruler,
  Syringe,
  User as UserIcon,
} from 'lucide-react';
import {
  fetchChildProfile,
  fetchGrowthMeasurements,
  fetchHealthRecords,
  fetchMemories,
  fetchMilestones,
  fetchReminders,
  fetchVaccinations,
} from './lib/db';
import { clearFileCache } from './lib/files';
import { auth, googleProvider } from './lib/firebase';
import { calculateAge, getInitials, getUserFriendlyError, isReminderOverdue } from './lib/utils';
import type {
  ChildProfile,
  GrowthMeasurement,
  HealthRecord,
  Memory,
  Milestone,
  NavSection,
  Reminder,
  Vaccination,
} from './types/journal';
import { BrandLogo } from './components/BrandLogo';
import { Modal } from './components/Modal';
import { PrivateImage } from './components/PrivateImage';
import { SignInView } from './components/SignInView';
import { DashboardView } from './components/modules/DashboardView';
import { GrowthView } from './components/modules/GrowthView';
import { HealthRecordsView } from './components/modules/HealthRecordsView';
import { MemoriesView } from './components/modules/MemoriesView';
import { MilestonesView } from './components/modules/MilestonesView';
import { ProfileView } from './components/modules/ProfileView';
import { RemindersView } from './components/modules/RemindersView';
import { VaccinationsView } from './components/modules/VaccinationsView';

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'milestones', label: 'Milestones', icon: MilestoneIcon },
  { id: 'memories', label: 'Memories', icon: Camera },
  { id: 'health', label: 'Health Records', icon: FileText },
  { id: 'vaccinations', label: 'Vaccinations', icon: Syringe },
  { id: 'reminders', label: 'Reminders', icon: CalendarClock },
  { id: 'growth', label: 'Growth', icon: Ruler },
  { id: 'profile', label: 'Profile', icon: UserIcon },
];

const MOBILE_PRIMARY_TABS: { id: NavSection; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'milestones', label: 'Milestones', icon: MilestoneIcon },
  { id: 'memories', label: 'Memories', icon: Camera },
  { id: 'health', label: 'Health', icon: FileText },
];

const MOBILE_MORE_SECTIONS: NavSection[] = ['vaccinations', 'reminders', 'growth', 'profile'];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');

  const [section, setSection] = useState<NavSection>('dashboard');
  const [moreOpen, setMoreOpen] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  const [profile, setProfile] = useState<ChildProfile | null>(null);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [healthRecords, setHealthRecords] = useState<HealthRecord[]>([]);
  const [vaccinations, setVaccinations] = useState<Vaccination[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [growth, setGrowth] = useState<GrowthMeasurement[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        clearFileCache();
        setProfile(null);
        setMilestones([]);
        setMemories([]);
        setHealthRecords([]);
        setVaccinations([]);
        setReminders([]);
        setGrowth([]);
        setDataError('');
      }
    });
    return unsubscribe;
  }, []);

  const loadAll = useCallback(async (uid: string) => {
    setLoadingData(true);
    setDataError('');
    try {
      const [p, ms, mem, hr, vac, rem, gr] = await Promise.all([
        fetchChildProfile(uid),
        fetchMilestones(uid),
        fetchMemories(uid),
        fetchHealthRecords(uid),
        fetchVaccinations(uid),
        fetchReminders(uid),
        fetchGrowthMeasurements(uid),
      ]);
      setProfile(p);
      setMilestones(ms);
      setMemories(mem);
      setHealthRecords(hr);
      setVaccinations(vac);
      setReminders(rem);
      setGrowth(gr);
    } catch (err) {
      setDataError(getUserFriendlyError(err));
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user?.uid) {
      void loadAll(user.uid);
    }
  }, [authReady, user?.uid, loadAll]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    setProfile(await fetchChildProfile(user.uid));
  }, [user]);

  const refreshMilestonesAndMemories = useCallback(async () => {
    if (!user) return;
    const [ms, mem] = await Promise.all([fetchMilestones(user.uid), fetchMemories(user.uid)]);
    setMilestones(ms);
    setMemories(mem);
  }, [user]);

  const refreshHealth = useCallback(async () => {
    if (!user) return;
    setHealthRecords(await fetchHealthRecords(user.uid));
  }, [user]);

  const refreshVaccinations = useCallback(async () => {
    if (!user) return;
    setVaccinations(await fetchVaccinations(user.uid));
  }, [user]);

  const refreshReminders = useCallback(async () => {
    if (!user) return;
    setReminders(await fetchReminders(user.uid));
  }, [user]);

  const refreshGrowth = useCallback(async () => {
    if (!user) return;
    setGrowth(await fetchGrowthMeasurements(user.uid));
  }, [user]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = getUserFriendlyError(err);
      if (msg.includes('popup-closed-by-user')) return;
      setAuthError(msg);
    }
  };

  const handleSignOut = async () => {
    clearFileCache();
    setMoreOpen(false);
    await signOut(auth);
  };

  const navigate = (target: NavSection) => {
    setSection(target);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex flex-col items-center justify-center gap-3 text-[#7A756C]">
        <BrandLogo className="w-14 h-14" />
        <div className="flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#5C7A67]" />
          <p className="text-sm font-serif text-[#2C2A26]">Opening Little Chapters...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <SignInView onSignIn={handleSignIn} error={authError} />;
  }

  const overdueRemindersCount = reminders.filter((r) => isReminderOverdue(r)).length;
  const ageLabel = profile ? calculateAge(profile.dob).label : 'Set up profile';
  const isMoreActive = MOBILE_MORE_SECTIONS.includes(section);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#2C2A26] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[252px] lg:fixed lg:inset-y-0 lg:left-0 bg-[#F4F0E8] border-r border-[#E5DFD3] px-4 py-6 z-30">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-2.5 px-3 mb-7 text-left cursor-pointer"
        >
          <BrandLogo className="w-9 h-9" />
          <span className="font-serif text-xl text-[#2C2A26] tracking-tight whitespace-nowrap">
            Little Chapters
          </span>
        </button>

        {/* Mini child profile */}
        <button
          type="button"
          onClick={() => navigate('profile')}
          className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-[#E5DFD3] mb-6 text-left hover:border-[#C9D6CD] transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#EBF1EC] text-[#354C3E] flex items-center justify-center shrink-0">
            {profile?.photoFileId ? (
              <PrivateImage
                userId={user.uid}
                fileId={profile.photoFileId}
                alt={profile.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-serif text-sm font-medium">
                {profile ? getInitials(profile.name) : 'LC'}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#2C2A26] truncate">
              {profile ? profile.name : 'Child Profile'}
            </p>
            <p className="text-xs text-[#7A756C] truncate tabular-nums">{ageLabel}</p>
          </div>
        </button>

        {/* Navigation links */}
        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#EBF1EC] text-[#354C3E] font-medium'
                    : 'text-[#5C5850] hover:bg-[#EAE4D8] hover:text-[#2C2A26]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                {id === 'reminders' && overdueRemindersCount > 0 && (
                  <span className="text-[11px] font-semibold text-[#A85454] tabular-nums">
                    {overdueRemindersCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sign out */}
        <div className="pt-4 mt-4 border-t border-[#E5DFD3]">
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-[#5C5850] hover:bg-[#EAE4D8] hover:text-[#2C2A26] transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-[252px] flex flex-col min-h-screen min-w-0">
        {/* Mobile Top Bar (52px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-[#FAF8F4]/95 backdrop-blur-md border-b border-[#EAE5DC] px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-2 cursor-pointer"
          >
            <BrandLogo className="w-8 h-8" />
            <span className="font-serif text-lg text-[#2C2A26] whitespace-nowrap">
              Little Chapters
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate('profile')}
            aria-label="Open child profile"
            className="w-9 h-9 rounded-xl overflow-hidden bg-[#EBF1EC] text-[#354C3E] flex items-center justify-center border border-[#D7E3DA] cursor-pointer"
          >
            {profile?.photoFileId ? (
              <PrivateImage
                userId={user.uid}
                fileId={profile.photoFileId}
                alt={profile.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-serif text-xs font-medium">
                {profile ? getInitials(profile.name) : 'LC'}
              </span>
            )}
          </button>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-9 pb-24 lg:pb-12">
          {dataError && (
            <div className="mb-6 rounded-2xl bg-[#FAF0F0] border border-[#E8CECE] px-5 py-4 text-sm text-[#A85454] flex items-center justify-between gap-4">
              <span>{dataError}</span>
              <button
                type="button"
                onClick={() => void loadAll(user.uid)}
                className="text-xs font-semibold underline cursor-pointer whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {loadingData ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#7A756C]">
              <Loader2 className="w-6 h-6 animate-spin text-[#5C7A67]" />
              <p className="text-sm">Loading your journal...</p>
            </div>
          ) : (
            <>
              {section === 'dashboard' && (
                <DashboardView
                  userId={user.uid}
                  profile={profile}
                  milestones={milestones}
                  memories={memories}
                  healthRecords={healthRecords}
                  vaccinations={vaccinations}
                  reminders={reminders}
                  onNavigate={navigate}
                />
              )}
              {section === 'profile' && (
                <ProfileView
                  userId={user.uid}
                  userEmail={user.email ?? ''}
                  profile={profile}
                  onSaved={refreshProfile}
                />
              )}
              {section === 'milestones' && (
                <MilestonesView
                  userId={user.uid}
                  milestones={milestones}
                  memories={memories}
                  onRefresh={refreshMilestonesAndMemories}
                />
              )}
              {section === 'memories' && (
                <MemoriesView
                  userId={user.uid}
                  memories={memories}
                  milestones={milestones}
                  onRefresh={refreshMilestonesAndMemories}
                />
              )}
              {section === 'health' && (
                <HealthRecordsView
                  userId={user.uid}
                  records={healthRecords}
                  onRefresh={refreshHealth}
                />
              )}
              {section === 'vaccinations' && (
                <VaccinationsView
                  userId={user.uid}
                  vaccinations={vaccinations}
                  onRefresh={refreshVaccinations}
                />
              )}
              {section === 'reminders' && (
                <RemindersView
                  userId={user.uid}
                  reminders={reminders}
                  onRefresh={refreshReminders}
                />
              )}
              {section === 'growth' && (
                <GrowthView
                  userId={user.uid}
                  measurements={growth}
                  onRefresh={refreshGrowth}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (60px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF8F4]/95 backdrop-blur-md border-t border-[#EAE5DC] pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px] items-center">
          {MOBILE_PRIMARY_TABS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer transition-colors ${
                  active ? 'text-[#354C3E]' : 'text-[#7A756C]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium whitespace-nowrap">{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer transition-colors ${
              isMoreActive ? 'text-[#354C3E]' : 'text-[#7A756C]'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] font-medium whitespace-nowrap">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Drawer */}
      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More chapters"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-1.5">
          {NAV_ITEMS.filter((item) => MOBILE_MORE_SECTIONS.includes(item.id)).map(
            ({ id, label, icon: Icon }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EBF1EC] text-[#354C3E]'
                      : 'text-[#2C2A26] hover:bg-[#F3EFE7]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    {label}
                  </span>
                  {id === 'reminders' && overdueRemindersCount > 0 && (
                    <span className="text-xs font-semibold text-[#A85454] tabular-nums">
                      {overdueRemindersCount} overdue
                    </span>
                  )}
                </button>
              );
            }
          )}
          <div className="pt-3 mt-3 border-t border-[#EAE5DC]">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-medium text-[#A85454] hover:bg-[#FAF0F0] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
