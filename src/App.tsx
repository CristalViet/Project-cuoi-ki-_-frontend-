import { useChat } from './hooks/useChat';
import React, { lazy, Suspense, useState, useEffect, useCallback, useRef } from 'react';
import {
  MainTab,
  SubScreen,
  CheckIn,
  JournalEntry,
  TrustedContact,
  DailyHabit,
  RiskSnapshot,
  ConsentProfile,
  AdaptiveScreeningPrompt,
  HealthStatusDTO,
} from './types';
import {
  apiClient, DEFAULT_CONSENT_PROFILE, DEFAULT_RISK_SNAPSHOT,
  AUTH_EXPIRED_EVENT, ApiError, AuthSession, clearSession, errorMessage, getSession, SessionUser, type InputReview,
} from './services/apiClient';
import { ToastProvider, useToast } from './components/ToastProvider';
import { LoadingButton } from './components/LoadingButton';
import { useAsyncAction } from './hooks/useAsyncAction';
import { AuthScreen, ContactInvitationScreen } from './components/AuthScreen';
import { TopStatusBar } from './components/TopStatusBar';
import { BottomNavigation } from './components/BottomNavigation';
import { HomeScreen } from './components/HomeScreen';
import { JournalScreen } from './components/JournalScreen';
import { JournalEditorScreen } from './components/JournalEditorScreen';
import { MindCareAIScreen } from './components/MindCareAIScreen';
import { StatsScreen } from './components/StatsScreen';
import { CheckInModal } from './components/CheckInModal';
import { InputReviewModal } from './components/InputReviewModal';
import { BreathingExerciseScreen } from './components/BreathingExerciseScreen';
import { SelfCareScreen } from './components/SelfCareScreen';
import { TrustedContactsScreen } from './components/TrustedContactsScreen';
import { AddContactScreen } from './components/AddContactScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { OnboardingScreen } from './components/OnboardingScreen';
import { SharingFlowScreen } from './components/SharingFlowScreen';
import { StreakDetailsScreen } from './components/StreakDetailsScreen';
import { ExerciseDetailScreen } from './components/ExerciseDetailScreen';
import { WellnessExerciseId } from './data/wellnessExercises';
import { localDateKey, getJournalStats } from './utils/journalStats';
import type { SharingEntryRoute } from './components/SharingFlowScreen';
import { JournalGalleryScreen } from './components/JournalGalleryScreen';
import { JournalPhotoDetailScreen } from './components/JournalPhotoDetailScreen';
import { GalleryJournalEntryScreen } from './components/GalleryJournalEntryScreen';
import { buildGalleryPhotos } from './data/journalGallery';
import { DesktopSidebar } from './components/DesktopSidebar';
import { PwaUpdatePrompt } from './components/PwaUpdatePrompt';
import { CrisisSafeModeDrawer } from './components/CrisisSafeModeDrawer';
import { CounselorTriageDrawer } from './components/CounselorTriageDrawer';
import { RiskManagementDashboard } from './components/RiskManagementDashboard';
import { AdminWorkspace } from './components/AdminWorkspace';
import { SafetyGuidanceCard } from './components/SafetyGuidanceCard';
import type { SafetyAssessment } from './types';

const CallPocScreen = import.meta.env.VITE_CALL_POC_ENABLED === 'true'
  ? lazy(() => import('./components/CallRoomScreen'))
  : null;
const ConsultationScreen = import.meta.env.VITE_CONSULTATION_ENABLED === 'true'
  ? lazy(() => import('./components/ConsultationScreen'))
  : null;

export default function App() {
  return <ToastProvider><AuthenticatedApp /></ToastProvider>;
}

function AuthenticatedApp() {
  const [session, setSession] = useState<AuthSession | null>(getSession);
  useEffect(() => {
    const expired = () => { clearSession(); setSession(null); };
    window.addEventListener(AUTH_EXPIRED_EVENT, expired);
    const timer = session ? window.setTimeout(expired, Math.max(0, session.expiresAt - Date.now())) : undefined;
    return () => { window.removeEventListener(AUTH_EXPIRED_EVENT, expired); window.clearTimeout(timer); };
  }, [session]);
  const pathname = window.location.pathname.replace(/\/$/, '');
  const params = new URLSearchParams(window.location.search);
  if (pathname === '/contact-invitation' || pathname === '/app/contact-invitation') return <ContactInvitationScreen />;
  if (!session || (params.has('uid') && params.has('token'))) return <>
    <AuthScreen onAuthenticated={setSession} />
    <PwaUpdatePrompt isComposing={false} />
  </>;
  return <>
    <MindCareApp key={session.user.id} user={session.user} onSignedOut={() => { clearSession(); setSession(null); }} />
    {session.user.role !== 'user' && <PwaUpdatePrompt isComposing={false} />}
  </>;
}

function MindCareApp({ user, onSignedOut }: { user: SessionUser; onSignedOut: () => void }) {
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [subScreen, setSubScreen] = useState<SubScreen>(null);

  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const safeContacts = contacts.filter(contact => contact.isActive !== false && contact.isSafeContact !== false);
  const [habits, setHabits] = useState<DailyHabit[]>([]);
  const [riskSnapshot, setRiskSnapshot] = useState<RiskSnapshot>(DEFAULT_RISK_SNAPSHOT);
  const [consentProfile, setConsentProfile] = useState<ConsentProfile>(DEFAULT_CONSENT_PROFILE);
  const notify = useToast();
  const logoutAction = useAsyncAction();
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const showApiError = (message: string) => notify(message, 'error', { label: 'Tải lại dữ liệu', onClick: () => setReloadKey(value => value + 1) });
  const chat = useChat(user.role === 'user', showApiError, async () => { setCheckIns(await apiClient.getCheckIns()); });
  const [crisisDrawerOpen, setCrisisDrawerOpen] = useState(false);
  const [inputReviews, setInputReviews] = useState<InputReview[]>([]);
  const checkinSafety = useRef(false);
  const applyInputReview = (review?: InputReview) => {
    if (!review) return;
    if (review.decision === 'SAFETY') {
      setInputReviews([]); setCrisisDrawerOpen(true);
      return;
    }
    setInputReviews(previous => [
      ...previous.filter(item => item.source_id !== review.source_id),
      ...(review.decision === 'ASK_FOLLOWUP' && review.response_status === 'pending' ? [review] : []),
    ]);
  };
  const [counselorDrawerOpen, setCounselorDrawerOpen] = useState(false);
  const [recordSafety, setRecordSafety] = useState<SafetyAssessment | null>(null);
  const [legacyStaffQueue, setLegacyStaffQueue] = useState(false);
  const [activeScreeningPrompt, setActiveScreeningPrompt] =
    useState<AdaptiveScreeningPrompt | null>(null);
  const [healthStatus, setHealthStatus] = useState<HealthStatusDTO>({
    status: 'connecting',
    version: 'main',
    geminiConfigured: false,
    model: '',
    online: false,
  });

  const [dailyCheckIn, setDailyCheckIn] = useState<CheckIn | null>(null);
  const [checkinDate, setCheckinDate] = useState(localDateKey(new Date()));
  const dailyFlowPending = useRef(false);
  const [dailyFlowLoading, setDailyFlowLoading] = useState<'checkin' | 'journal' | null>(null);
  const [editingJournal, setEditingJournal] = useState<JournalEntry | null>(null);
  const [activeExerciseId, setActiveExerciseId] = useState<WellnessExerciseId>('gratitude');
  const [completedExerciseIds, setCompletedExerciseIds] = useState<WellnessExerciseId[]>(() => {
    const saved = localStorage.getItem(`mindcare_completed_exercises_${user.id}`);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return parsed?.date === localDateKey(new Date()) ? parsed.ids || [] : [];
  });
  const [showQuickActions, setShowQuickActions] = useState(false);
  const [homeScrollPosition, setHomeScrollPosition] = useState(0);
  const [startedExerciseIds, setStartedExerciseIds] = useState<WellnessExerciseId[]>([]);
  const [sharingEntryRoute, setSharingEntryRoute] = useState<SharingEntryRoute>('feed');
  const [selectedGalleryIndex, setSelectedGalleryIndex] = useState(0);
  const [journalScrollPosition, setJournalScrollPosition] = useState(0);
  const [galleryScrollPosition, setGalleryScrollPosition] = useState(0);
  const [galleryFavoriteIds, setGalleryFavoriteIds] = useState<string[]>(() => {
    const saved = localStorage.getItem(`mindcare_gallery_favorites_${user.id}`);
    return saved
      ? JSON.parse(saved)
      : buildGalleryPhotos(journals)
          .filter((photo) => photo.favoriteByDefault)
          .map((photo) => photo.id);
  });
  const [galleryNotes, setGalleryNotes] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem(`mindcare_gallery_notes_${user.id}`);
    return saved ? JSON.parse(saved) : {};
  });
  const galleryPhotos = buildGalleryPhotos(journals).filter(photo => !photo.simulated);

  const applyIncomingRiskSnapshot = useCallback(
    (snapshot: RiskSnapshot, forceOpenCrisis = false) => {
      setRiskSnapshot(snapshot);
      if (snapshot.adaptiveScreeningPrompt) {
        setActiveScreeningPrompt(snapshot.adaptiveScreeningPrompt);
      }
      if (snapshot.currentTier === 'L4' || forceOpenCrisis) {
        setCrisisDrawerOpen(true);
      }
    },
    []
  );

  useEffect(() => {
    if (user.role !== 'user') { setLoading(false); return; }
    let mounted = true;
    setLoading(true);
    const tasks = [
      apiClient.checkHealth().then(value => { if (mounted) setHealthStatus(value); }),
      apiClient.getConsent().then(value => { if (mounted) setConsentProfile(value); }),
      apiClient.getCheckIns().then(value => { if (mounted) setCheckIns(value); }),
      apiClient.getJournals().then(value => { if (mounted) setJournals(value); }),
      apiClient.getContacts().then(value => { if (mounted) setContacts(value); }),
      apiClient.getPendingInputReviews().then(value => { if (mounted) setInputReviews(value.items); }),
    ];
    Promise.allSettled(tasks).then(results => {
      if (!mounted) return;
      const errors = results.filter((item): item is PromiseRejectedResult => item.status === 'rejected');
      if (errors.length) showApiError([...new Set(errors.map(item => errorMessage(item.reason)))].join(' '));
      setLoading(false);
    });
    return () => { mounted = false; };
  }, [user.id, user.role, reloadKey]);

  useEffect(() => {
    localStorage.setItem(`mindcare_completed_exercises_${user.id}`, JSON.stringify({ date: localDateKey(new Date()), ids: completedExerciseIds }));
  }, [completedExerciseIds, user.id]);
  useEffect(() => { localStorage.setItem(`mindcare_gallery_favorites_${user.id}`, JSON.stringify(galleryFavoriteIds)); }, [galleryFavoriteIds, user.id]);
  useEffect(() => { localStorage.setItem(`mindcare_gallery_notes_${user.id}`, JSON.stringify(galleryNotes)); }, [galleryNotes, user.id]);

  // An empty form default is not displayed as a recorded check-in.
  const latestCheckIn = checkIns[0] || {
    id: '', date: '', dayLabel: '', time: '', mood: 6, moodLabel: '', stress: 4,
    stressLabel: '', sleepHours: 7, sleepQuality: 'good' as const, emotions: [],
    note: '', allowAiPersonalize: false, createdAt: 0,
  };
  const handleUpdateConsent = async (next: ConsentProfile) => {
    try { setConsentProfile(await apiClient.updateConsent(next)); }
    catch (error) { showApiError(errorMessage(error)); setConsentProfile(await apiClient.getConsent()); throw error; }
  };
  const handleSaveCheckIn = async (draft: CheckIn) => {
    const existing = checkIns.find(item => item.date === draft.date);
    const result = await apiClient.createCheckIn({ ...draft, id: existing?.id || draft.id });
    checkinSafety.current = result.lightAnalysis?.decision === 'SAFETY'
      || result.safetyAssessment?.safety_guidance?.ui_mode === 'urgent_crisis';
    setRecordSafety(result.safetyAssessment?.safety_guidance ? result.safetyAssessment : null);
    if (result.safetyAssessment?.safety_guidance?.ui_mode !== 'urgent_crisis') applyInputReview(result.lightAnalysis);
    setCheckIns(previous => [result.checkIn, ...previous.filter(item => item.id !== result.checkIn.id)].sort((a, b) => b.date.localeCompare(a.date)));
    setJournals(previous => previous.map(entry => entry.checkinDate === result.checkIn.date ? { ...entry, moodScore: result.checkIn.mood, tag: result.checkIn.moodLabel, emotions: result.checkIn.emotions, checkinId: result.checkIn.id } : entry));
  };
  const openDailyFlow = async (writeJournal: boolean) => {
    if (dailyFlowPending.current) return;
    dailyFlowPending.current = true;
    setDailyFlowLoading(writeJournal ? 'journal' : 'checkin');
    try {
      const day = await apiClient.getTodayCheckIn();
      setCheckinDate(day.date); setDailyCheckIn(day.checkIn); setEditingJournal(null);
      if (day.checkIn) setCheckIns(previous => [day.checkIn!, ...previous.filter(item => item.date !== day.date)].sort((a, b) => b.date.localeCompare(a.date)));
      setSubScreen(writeJournal && day.completed ? 'journal_edit' : 'checkin');
      window.scrollTo({ top: 0 });
    } catch (error) { showApiError(errorMessage(error)); }
    finally { dailyFlowPending.current = false; setDailyFlowLoading(null); }
  };
  const handleSaveJournal = async (draft: Partial<JournalEntry>) => {
    try {
      if (editingJournal) {
        const result = await apiClient.updateJournal(editingJournal.id, { ...editingJournal, ...draft });
        setRecordSafety(result.safetyAssessment?.safety_guidance || result.safetyAssessment?.assessment_status === 'ERROR' ? result.safetyAssessment : null);
        if (result.safetyAssessment?.safety_guidance?.ui_mode !== 'urgent_crisis') applyInputReview(result.lightAnalysis);
        setJournals(previous => previous.map(item => item.id === editingJournal.id ? result.journal : item));
      } else {
        const now = new Date();
        const result = await apiClient.createJournal({ ...draft, id: '', content: draft.content || '', createdAt: now.getTime() } as JournalEntry);
        setRecordSafety(result.safetyAssessment?.safety_guidance || result.safetyAssessment?.assessment_status === 'ERROR' ? result.safetyAssessment : null);
        if (result.safetyAssessment?.safety_guidance?.ui_mode !== 'urgent_crisis') applyInputReview(result.lightAnalysis);
        setJournals(previous => [result.journal, ...previous]);
      }
      setEditingJournal(null); setSubScreen(null); setActiveTab('journal');
      notify('Đã lưu nhật ký.', 'success');
    } catch (error) {
      if (error instanceof ApiError && ['CHECKIN_REQUIRED', 'CHECKIN_INCOMPLETE'].includes(error.code)) await openDailyFlow(true);
      throw error;
    }
  };
  const handleDeleteJournal = async (id: string) => {
    try {
      await apiClient.deleteJournal(id); setJournals(previous => previous.filter(item => item.id !== id));
      setInputReviews(previous => previous.filter(item => item.source_id !== id));
      if (editingJournal?.id === id) { setEditingJournal(null); setSubScreen(null); setActiveTab('journal'); }
    } catch (error) { showApiError(errorMessage(error)); throw error; }
  };

  const handleToggleHabit = (id: string) => {
    setHabits((prev) =>
      prev.map((h) => (h.id === id ? { ...h, completed: !h.completed } : h))
    );
  };

  const handleAddHabit = (title: string) => {
    setHabits((prev) => [...prev, { id: 'h-' + Date.now(), title, completed: false }]);
  };

  const handleDeleteHabit = (id: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== id));
  };

  const handleEditHabit = (id: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setHabits((prev) =>
      prev.map((h) => (h.id === id ? { ...h, title: trimmed } : h))
    );
  };

  const handleSaveContact = async (contact: TrustedContact) => {
    const saved = await apiClient.createContact(contact);
    setContacts(previous => [...previous, saved]); setSubScreen('contacts');
  };
  const handleUpdateContact = async (id: string, patch: Partial<TrustedContact>) => {
    const saved = await apiClient.updateContact(id, patch);
    setContacts(previous => previous.map(item => item.id === id ? saved : item));
  };
  const handleDeleteContact = async (id: string) => {
    await apiClient.deleteContact(id); setContacts(previous => previous.filter(item => item.id !== id));
  };
  const [isAiChatActive, setIsAiChatActive] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 && window.innerWidth < 1024 : false
  );
  const currentJournalStreak = getJournalStats(journals).currentStreak;

  const openHomeDetail = (screen: 'streak_details' | 'exercise_details' | 'sharing') => {
    setHomeScrollPosition(window.scrollY);
    setSubScreen(screen);
  };

  const returnToHomeFeed = () => {
    setSubScreen(null);
    setActiveTab('home');
    requestAnimationFrame(() => window.scrollTo({ top: homeScrollPosition }));
  };

  const completeWellnessExercise = (id: WellnessExerciseId) => {
    setCompletedExerciseIds((current) =>
      current.includes(id) ? current : [...current, id]
    );
  };

  const returnToJournal = () => {
    setSubScreen(null);
    setActiveTab('journal');
    requestAnimationFrame(() => window.scrollTo({ top: journalScrollPosition }));
  };

  const returnToGallery = () => {
    setSubScreen('journal_gallery');
    requestAnimationFrame(() => window.scrollTo({ top: galleryScrollPosition }));
  };

  const hideBottomNav =
    subScreen === 'checkin' ||
    subScreen === 'breathing' ||
    subScreen === 'journal_edit' ||
    subScreen === 'add_contact' ||
    subScreen === 'onboarding' ||
    subScreen === 'streak_details' ||
    subScreen === 'exercise_details' ||
    subScreen === 'sharing' ||
    subScreen === 'journal_gallery' ||
    subScreen === 'journal_photo' ||
    subScreen === 'gallery_journal' ||
    subScreen === 'call_poc' ||
    (activeTab === 'ai' && isAiChatActive);

  const isComposing =
    subScreen === 'journal_edit' ||
    subScreen === 'checkin' ||
    subScreen === 'sharing' ||
    subScreen === 'add_contact' ||
    subScreen === 'call_poc' ||
    subScreen === 'consultation' ||
    (activeTab === 'ai' && isAiChatActive);

  const signOutStaff = () => {
    void logoutAction.run('logout', async () => { await apiClient.logout().catch(() => undefined); onSignedOut(); });
  };
  const openConsultation = ConsultationScreen ? () => {
    setSubScreen('consultation');
    setIsAiChatActive(false);
    setShowQuickActions(false);
  } : undefined;
  if (user.role === 'admin') return <AdminWorkspace user={user} onSignOut={signOutStaff} signingOut={logoutAction.busy} />;
  if (user.role !== 'user') return <>
    <RiskManagementDashboard user={user} onOpenLegacy={user.role === 'safety_moderator' ? undefined : () => setLegacyStaffQueue(true)} onSignOut={signOutStaff} signingOut={logoutAction.busy} />
    {legacyStaffQueue && <CounselorTriageDrawer user={user} isOpen onClose={() => setLegacyStaffQueue(false)} />}
  </>;

  return (
    <div className="min-h-[100dvh] bg-[var(--color-background)] flex justify-center items-start text-text-primary selection:bg-surface-mint selection:text-primary md:justify-start md:w-full">
      {/* Desktop & Tablet Left Sidebar Navigation */}
      <DesktopSidebar
        displayName={user.display_name}
        activeTab={activeTab}
        subScreen={subScreen}
        currentStreak={currentJournalStreak}
        collapsed={sidebarCollapsed}
        currentRiskTier={riskSnapshot.currentTier}
        riskAvailable={riskSnapshot.available !== false}
        healthStatus={healthStatus}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setSubScreen(null);
          setIsAiChatActive(false);
          setShowQuickActions(false);
        }}
        onOpenSubScreen={(sub) => {
          if (sub === 'sharing') setSharingEntryRoute('feed');
          if (sub === 'journal_edit' || sub === 'checkin') void openDailyFlow(sub === 'journal_edit');
          else setSubScreen(sub);
          setShowQuickActions(false);
        }}
        onOpenConsultation={openConsultation}
        onQuickAdd={() => setShowQuickActions(true)}
        onOpenCrisisDrawer={() => setCrisisDrawerOpen(true)}
        onOpenCounselorTriage={() => setCounselorDrawerOpen(true)}
      />

      {/* Responsive Container */}
      <main className={`w-full max-w-[420px] min-h-[100dvh] bg-[var(--color-background)] flex flex-col relative shadow-2xl border-x border-[var(--color-border)] overflow-x-clip md:max-w-none md:flex-1 md:min-w-0 md:shadow-none md:border-x-0 ${
        subScreen === 'consultation' ? 'pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0' : ''
      }`}>
        <TopStatusBar />
        {subScreen === 'onboarding' ? (
          <OnboardingScreen onStart={() => setSubScreen(null)} />
        ) : subScreen === 'checkin' ? (
          <CheckInModal
            initialCheckIn={dailyCheckIn || { ...latestCheckIn, id: '', date: '', note: '' }}
            checkinDate={checkinDate}
            defaultAllowAi={consentProfile.allowAiCheckinPersonalize}
            onSave={handleSaveCheckIn}
            onComplete={(targetTab) => {
              if (targetTab === 'journal' && !checkinSafety.current) { setEditingJournal(null); setSubScreen('journal_edit'); }
              else { setSubScreen(null); setActiveTab('home'); }
            }}
            onClose={() => setSubScreen(null)}
          />
        ) : subScreen === 'breathing' ? (
          <BreathingExerciseScreen
            onComplete={() => {
              setSubScreen(null);
              setActiveTab('home');
            }}
            onClose={() => setSubScreen(null)}
          />
        ) : subScreen === 'journal_edit' ? (
          <JournalEditorScreen
            initialEntry={editingJournal}
            defaultAllowAiRef={consentProfile.allowAiJournalContext}
            onSave={handleSaveJournal}
            onDelete={handleDeleteJournal}
            onClose={() => {
              setEditingJournal(null);
              setSubScreen(null);
            }}
          />
        ) : subScreen === 'streak_details' ? (
          <StreakDetailsScreen journals={journals} onBack={returnToHomeFeed} />
        ) : subScreen === 'exercise_details' ? (
          <ExerciseDetailScreen
            exerciseId={activeExerciseId}
            isCompleted={completedExerciseIds.includes(activeExerciseId)}
            onComplete={completeWellnessExercise}
            onBack={returnToHomeFeed}
          />
        ) : subScreen === 'sharing' ? (
          <SharingFlowScreen initialRoute={sharingEntryRoute} contacts={safeContacts} onBackHome={returnToHomeFeed} />
        ) : subScreen === 'journal_gallery' ? (
          <JournalGalleryScreen
            photos={galleryPhotos}
            favoriteIds={galleryFavoriteIds}
            onToggleFavorite={(id) =>
              setGalleryFavoriteIds((current) =>
                current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
              )
            }
            onBack={returnToJournal}
            onOpenPhoto={(index) => {
              setGalleryScrollPosition(window.scrollY);
              setSelectedGalleryIndex(index);
              setSubScreen('journal_photo');
              window.scrollTo({ top: 0 });
            }}
            onWriteJournal={() => {
              void openDailyFlow(true);
            }}
          />
        ) : subScreen === 'journal_photo' ? (
          <JournalPhotoDetailScreen
            photos={galleryPhotos}
            index={selectedGalleryIndex}
            favoriteIds={galleryFavoriteIds}
            notes={galleryNotes}
            journalAvailable={Boolean(
              journals.find(
                (entry) => entry.id === galleryPhotos[selectedGalleryIndex]?.journalId
              )
            )}
            onBack={returnToGallery}
            onChangeIndex={setSelectedGalleryIndex}
            onToggleFavorite={(id) =>
              setGalleryFavoriteIds((current) =>
                current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
              )
            }
            onSaveNote={(id, note) =>
              setGalleryNotes((current) => ({ ...current, [id]: note }))
            }
            onOpenJournal={() => {
              setSubScreen('gallery_journal');
              window.scrollTo({ top: 0 });
            }}
          />
        ) : subScreen === 'gallery_journal' ? (
          <GalleryJournalEntryScreen
            entry={
              journals.find(
                (entry) => entry.id === galleryPhotos[selectedGalleryIndex]?.journalId
              ) || null
            }
            onBack={() => {
              setSubScreen('journal_photo');
              window.scrollTo({ top: 0 });
            }}
          />
        ) : subScreen === 'selfcare' ? (
          <SelfCareScreen
            habits={habits}
            riskSnapshot={riskSnapshot}
            onRiskSnapshotUpdate={(snap) => applyIncomingRiskSnapshot(snap)}
            onToggleHabit={handleToggleHabit}
            onAddHabit={handleAddHabit}
            onDeleteHabit={handleDeleteHabit}
            onEditHabit={handleEditHabit}
            onOpenSafetyPlan={() => setSubScreen('contacts')}
            onOpenCrisisDrawer={() => setCrisisDrawerOpen(true)}
            onStartBreathing={() => setSubScreen('breathing')}
            onBack={() => setSubScreen(null)}
          />
        ) : subScreen === 'contacts' ? (
          <TrustedContactsScreen
            onRefreshContacts={async () => setContacts(await apiClient.getContacts())}
            onContactReported={id => setContacts(previous => previous.map(contact => contact.id === id
              ? { ...contact, isActive: false, isSafeContact: false, alertSharingEnabled: false }
              : contact))}
            contacts={contacts}
            consentProfile={consentProfile}
            onUpdateConsent={handleUpdateConsent}
            onUpdateContact={handleUpdateContact}
            onDeleteContact={handleDeleteContact}
            onOpenAddContact={() => setSubScreen('add_contact')}
            onBack={() => setSubScreen(null)}
          />
        ) : subScreen === 'add_contact' ? (
          <AddContactScreen
            onSaveContact={handleSaveContact}
            onBack={() => setSubScreen('contacts')}
          />
        ) : subScreen === 'settings' ? (
          <SettingsScreen
            onJournalConsentChange={enabled => setConsentProfile(previous => ({ ...previous, allowAiJournalContext: enabled }))}
            checkIns={checkIns}
            journals={journals}
            consentProfile={consentProfile}
            riskSnapshot={riskSnapshot}
            healthStatus={healthStatus}
            onHealthStatusUpdate={setHealthStatus}
            onUpdateConsent={handleUpdateConsent}
            onOpenCounselorTriage={() => setCounselorDrawerOpen(true)}
            onOpenCrisisSafeMode={() => setCrisisDrawerOpen(true)}
            onOpenCallPoc={CallPocScreen ? () => setSubScreen('call_poc') : undefined}
            user={user}
            onSignedOut={onSignedOut}
            onBack={() => setSubScreen(null)}
          />
        ) : CallPocScreen && subScreen === 'call_poc' ? (
          <Suspense fallback={<p role="status" className="p-6">Đang tải màn hình cuộc gọi…</p>}>
            <CallPocScreen onExit={() => setSubScreen('settings')} />
          </Suspense>
        ) : ConsultationScreen && subScreen === 'consultation' ? (
          <Suspense fallback={<p role="status" className="p-6">Đang tải lịch tư vấn…</p>}>
            <ConsultationScreen onBack={() => setSubScreen(null)} />
          </Suspense>
        ) : (
          /* Main 4 Tabs */
          <>
            {activeTab === 'home' && (
              <HomeScreen
                dailyFlowLoading={dailyFlowLoading}
                displayName={user.display_name}
                checkIn={checkIns[0]}
                checkIns={checkIns}
                journals={journals}
                riskSnapshot={riskSnapshot}
                completedExerciseIds={completedExerciseIds}
                favoriteJournalIds={galleryFavoriteIds.map(id => id.replace(/^journal-photo-/, ''))}
                startedExerciseIds={startedExerciseIds}
                onOpenCheckIn={() => {
                  setHomeScrollPosition(window.scrollY);
                  void openDailyFlow(false);
                }}
                onOpenSettings={() => setSubScreen('settings')}
                onOpenStreak={() => openHomeDetail('streak_details')}
                onOpenJournal={() => {
                  void openDailyFlow(true);
                }}
                onOpenExercise={(id) => {
                  setActiveExerciseId(id);
                  setStartedExerciseIds((current) =>
                    current.includes(id) ? current : [...current, id]
                  );
                  openHomeDetail('exercise_details');
                }}
                onOpenSharing={(route) => {
                  setSharingEntryRoute(route);
                  openHomeDetail('sharing');
                }}
                onOpenCrisisDrawer={() => setCrisisDrawerOpen(true)}
                onOpenSelfCare={() => setSubScreen('selfcare')}
                onOpenContacts={() => setSubScreen('contacts')}
                onOpenConsultation={openConsultation}
                onNavigateTab={(tab) => {
                  setActiveTab(tab);
                  setSubScreen(null);
                }}
              />
            )}

            {activeTab === 'journal' && (
              <JournalScreen
                openingJournal={dailyFlowLoading === 'journal'}
                entries={journals}
                checkIns={checkIns}
                onDeleteJournal={handleDeleteJournal}
                onOpenGallery={() => {
                  setJournalScrollPosition(window.scrollY);
                  setSubScreen('journal_gallery');
                  window.scrollTo({ top: 0 });
                }}
                onOpenNewJournal={() => {
                  void openDailyFlow(true);
                }}
                onEditJournal={(entry) => {
                  setEditingJournal(entry);
                  setSubScreen('journal_edit');
                }}
                onOpenSettings={() => setSubScreen('settings')}
                onNavigateTab={(tab) => {
                  setActiveTab(tab);
                  setSubScreen(null);
                }}
              />
            )}

            {activeTab === 'ai' && (
              <MindCareAIScreen
                checkIn={latestCheckIn}
                chat={chat}
                messages={chat.messages}
                isStreaming={chat.sending || !!chat.pending}
                riskSnapshot={riskSnapshot}
                consentProfile={consentProfile}
                healthStatus={healthStatus}
                activeScreeningPrompt={activeScreeningPrompt}
                onSendMessage={chat.send}
                onOpenBreathing={() => setSubScreen('breathing')}
                onOpenSettings={() => setSubScreen('settings')}
                onOpenCrisisDrawer={() => setCrisisDrawerOpen(true)}
                onRiskSnapshotUpdate={(snap) => applyIncomingRiskSnapshot(snap)}
                onDismissScreeningPrompt={() => setActiveScreeningPrompt(null)}
                onActiveChatChange={setIsAiChatActive}
              />
            )}

            {activeTab === 'stats' && (
              <StatsScreen
                checkIns={checkIns}
                onOpenSettings={() => setSubScreen('settings')}
                onOpenSelfCare={() => setSubScreen('selfcare')}
                onOpenCheckIn={() => {
                  void openDailyFlow(false);
                }}
              />
            )}
          </>
        )}

        {/* Global Bottom Navigation */}
        {!hideBottomNav && (
          <BottomNavigation
            activeTab={subScreen === 'consultation' ? 'consultation' : activeTab}
            onOpenConsultation={openConsultation}
            onTabChange={(tab) => {
              setActiveTab(tab);
              setSubScreen(null);
              setIsAiChatActive(false);
              setShowQuickActions(false);
            }}
            onFloatingAdd={() => {
              setShowQuickActions(true);
            }}
          />
        )}

        {showQuickActions && (
          <>
            <button
              onClick={() => setShowQuickActions(false)}
              aria-label="Đóng menu thao tác nhanh"
              className="ui-overlay fixed inset-0 z-40 bg-[var(--color-text-primary)]/20 backdrop-blur-[1px]"
              type="button"
            />
            <section
              aria-label="Thao tác nhanh"
              className="ui-popover fixed bottom-[86px] left-1/2 z-50 w-[calc(100%-32px)] max-w-[388px] -translate-x-1/2 rounded-[24px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[0_16px_48px_rgba(31,92,67,0.18)] md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:max-w-[460px] md:p-6"
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-bold text-[var(--color-primary)]">
                    Bạn muốn làm gì?
                  </h2>
                  <p className="mt-0.5 text-[10.5px] text-[var(--color-text-secondary)]">
                    Chọn một hoạt động phù hợp lúc này.
                  </p>
                </div>
                <button
                  onClick={() => setShowQuickActions(false)}
                  aria-label="Đóng"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-mint)]"
                  type="button"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Check-in', icon: 'favorite', action: 'checkin' },
                  { label: 'Viết nhật ký', icon: 'edit_note', action: 'journal' },
                  { label: 'Thở chậm', icon: 'air', action: 'breathing' },
                ].map((item) => (
                  <LoadingButton
                    loading={dailyFlowLoading === item.action}
                    disabled={dailyFlowLoading !== null}
                    key={item.action}
                    onClick={async () => {
                      if (item.action === 'checkin') {
                        await openDailyFlow(false);
                      } else if (item.action === 'journal') {
                        await openDailyFlow(true);
                      } else {
                        setSubScreen('breathing');
                      }
                      setShowQuickActions(false);
                    }}
                    className="flex min-h-[86px] flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[#FAF8F2] px-2 text-[10.5px] font-bold text-[var(--color-primary)] transition hover:bg-[var(--color-surface-mint)] active:scale-95"
                    type="button"
                  >
                    <span className="material-symbols-outlined text-[23px]">{item.icon}</span>
                    {item.label}
                  </LoadingButton>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      {recordSafety && <div className="fixed inset-x-4 bottom-24 z-[45] mx-auto max-w-lg shadow-lg">
        {recordSafety.safety_guidance ? <SafetyGuidanceCard guidance={recordSafety.safety_guidance} message={recordSafety.intervention_message}
          onOpenSupport={() => { setRecordSafety(null); setCrisisDrawerOpen(true); }} onDismiss={() => setRecordSafety(null)} /> :
          <div role="status" className="rounded-2xl bg-white p-4 text-sm">Đã lưu nhật ký. Phân tích an toàn chưa hoàn tất. <button type="button" className="underline" onClick={() => setRecordSafety(null)}>Đóng</button></div>}
      </div>}
      {/* Main safety plan and pending support request */}
      {!crisisDrawerOpen && inputReviews[0] && <InputReviewModal key={inputReviews[0].run_id} review={inputReviews[0]} onResolved={result => {
        setInputReviews(previous => previous.slice(1));
        if (result?.decision === 'SAFETY') { setInputReviews([]); setCrisisDrawerOpen(true); setSubScreen(null); }
      }} />}
      <CrisisSafeModeDrawer
        isOpen={crisisDrawerOpen}
        riskSnapshot={riskSnapshot}
        contacts={safeContacts}
        consentProfile={consentProfile}
        onClose={() => setCrisisDrawerOpen(false)}
        onOpenBreathing={() => setSubScreen('breathing')}
        onOpenSafetyPlanEditor={() => setSubScreen('contacts')}
      />

      {/* Role-protected review and assignment */}
      <CounselorTriageDrawer
        isOpen={counselorDrawerOpen}
        onClose={() => setCounselorDrawerOpen(false)}
        user={user}
      />

      <PwaUpdatePrompt isComposing={isComposing} />
    </div>
  );
}
