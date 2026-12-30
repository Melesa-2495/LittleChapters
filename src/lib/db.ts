import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { deletePrivateFile, prepareFileForUpload, stageFileInBatch } from './files';
import {
  LIMITS,
  type BloodGroupOption,
  type ChildProfile,
  type GenderOption,
  type GrowthMeasurement,
  type HealthRecord,
  type HealthRecordCategory,
  type Memory,
  type Milestone,
  type MilestoneCategory,
  type Reminder,
  type ReminderType,
  type Vaccination,
} from '../types/journal';

const LIST_LIMIT = 150;

// ---- CHILD PROFILE ----
export async function fetchChildProfile(userId: string): Promise<ChildProfile | null> {
  const path = `users/${userId}/profile/child`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'profile', 'child'));
    return snap.exists() ? (snap.data() as ChildProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveChildProfile(
  userId: string,
  input: {
    name: string;
    dob: string;
    gender: GenderOption;
    bloodGroup: BloodGroupOption;
    photoFileId: string;
  },
  isExisting: boolean
): Promise<void> {
  const path = `users/${userId}/profile/child`;
  const ref = doc(db, 'users', userId, 'profile', 'child');
  try {
    if (isExisting) {
      await updateDoc(ref, {
        name: input.name.trim().slice(0, LIMITS.NAME_MAX),
        dob: input.dob,
        photoFileId: input.photoFileId,
        gender: input.gender,
        bloodGroup: input.bloodGroup,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: userId,
        name: input.name.trim().slice(0, LIMITS.NAME_MAX),
        dob: input.dob,
        photoFileId: input.photoFileId,
        gender: input.gender,
        bloodGroup: input.bloodGroup,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

// ---- MILESTONES ----
export async function fetchMilestones(userId: string): Promise<Milestone[]> {
  const path = `users/${userId}/milestones`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', userId), limit(LIST_LIMIT));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Milestone, 'id'>) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createMilestone(
  userId: string,
  input: {
    title: string;
    description: string;
    date: string;
    category: MilestoneCategory;
    photoFileIds: string[];
  }
): Promise<string> {
  const path = `users/${userId}/milestones`;
  const ref = doc(collection(db, path));
  try {
    await setDoc(ref, {
      ownerId: userId,
      title: input.title.trim().slice(0, LIMITS.TITLE_MAX),
      description: input.description.trim().slice(0, LIMITS.DESCRIPTION_MAX),
      date: input.date,
      category: input.category,
      photoFileIds: input.photoFileIds.slice(0, LIMITS.MAX_MILESTONE_PHOTOS),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${path}/${ref.id}`);
  }
}

export async function updateMilestone(
  userId: string,
  milestoneId: string,
  input: {
    title: string;
    description: string;
    date: string;
    category: MilestoneCategory;
    photoFileIds: string[];
  }
): Promise<void> {
  const path = `users/${userId}/milestones/${milestoneId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'milestones', milestoneId), {
      title: input.title.trim().slice(0, LIMITS.TITLE_MAX),
      description: input.description.trim().slice(0, LIMITS.DESCRIPTION_MAX),
      date: input.date,
      category: input.category,
      photoFileIds: input.photoFileIds.slice(0, LIMITS.MAX_MILESTONE_PHOTOS),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMilestone(
  userId: string,
  milestone: Milestone,
  linkedMemories: Memory[]
): Promise<void> {
  const path = `users/${userId}/milestones/${milestone.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', userId, 'milestones', milestone.id));
    linkedMemories.forEach((mem) => {
      batch.update(doc(db, 'users', userId, 'memories', mem.id), {
        milestoneId: '',
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- MEMORIES ----
export async function fetchMemories(userId: string): Promise<Memory[]> {
  const path = `users/${userId}/memories`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', userId), limit(LIST_LIMIT));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Memory, 'id'>) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createMemoryWithPhoto(
  userId: string,
  file: File,
  input: { caption: string; date: string; album: string; milestoneId: string }
): Promise<string> {
  const prepared = await prepareFileForUpload(file, { allowPdf: false, maxImageDimension: 1280 });
  if (prepared.mimeType === 'application/pdf') {
    throw new Error('Memories only support JPG, PNG, or WebP images.');
  }
  const path = `users/${userId}/memories`;
  const ref = doc(collection(db, path));
  const batch = writeBatch(db);
  const uploaded = stageFileInBatch(batch, userId, prepared);

  batch.set(ref, {
    ownerId: userId,
    fileId: uploaded.fileId,
    fileName: uploaded.fileName,
    mimeType: uploaded.mimeType,
    caption: input.caption.trim().slice(0, LIMITS.CAPTION_MAX),
    date: input.date,
    album: (input.album.trim() || 'Everyday Moments').slice(0, LIMITS.ALBUM_MAX),
    milestoneId: input.milestoneId || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${path}/${ref.id}`);
  }
}

export async function updateMemory(
  userId: string,
  memoryId: string,
  input: { caption: string; date: string; album: string; milestoneId: string }
): Promise<void> {
  const path = `users/${userId}/memories/${memoryId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'memories', memoryId), {
      caption: input.caption.trim().slice(0, LIMITS.CAPTION_MAX),
      date: input.date,
      album: (input.album.trim() || 'Everyday Moments').slice(0, LIMITS.ALBUM_MAX),
      milestoneId: input.milestoneId || '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMemory(userId: string, memory: Memory): Promise<void> {
  const path = `users/${userId}/memories/${memory.id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'memories', memory.id));
    await deletePrivateFile(userId, memory.fileId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- HEALTH RECORDS ----
export async function fetchHealthRecords(userId: string): Promise<HealthRecord[]> {
  const path = `users/${userId}/healthRecords`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', userId), limit(LIST_LIMIT));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<HealthRecord, 'id'>) }))
      .sort((a, b) => b.consultationDate.localeCompare(a.consultationDate));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveHealthRecord(
  userId: string,
  input: {
    title: string;
    category: HealthRecordCategory;
    doctor: string;
    consultationDate: string;
    notes: string;
    fileId: string;
    fileName: string;
    mimeType: '' | 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
    sizeBytes: number;
  },
  existingId?: string
): Promise<string> {
  const path = `users/${userId}/healthRecords`;
  const ref = existingId ? doc(db, path, existingId) : doc(collection(db, path));
  const payload = {
    title: input.title.trim().slice(0, LIMITS.HEALTH_TITLE_MAX),
    category: input.category,
    doctor: input.doctor.trim().slice(0, LIMITS.DOCTOR_MAX),
    consultationDate: input.consultationDate,
    notes: input.notes.trim().slice(0, LIMITS.NOTES_MAX),
    fileId: input.fileId || '',
    fileName: input.fileId ? input.fileName.slice(0, LIMITS.FILE_NAME_MAX) : '',
    mimeType: input.fileId ? input.mimeType : '',
    sizeBytes: input.fileId ? Math.round(input.sizeBytes) : 0,
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ownerId: userId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return ref.id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `${path}/${ref.id}`
    );
  }
}

export async function deleteHealthRecord(userId: string, record: HealthRecord): Promise<void> {
  const path = `users/${userId}/healthRecords/${record.id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'healthRecords', record.id));
    if (record.fileId) {
      await deletePrivateFile(userId, record.fileId);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- VACCINATIONS ----
export async function fetchVaccinations(userId: string): Promise<Vaccination[]> {
  const path = `users/${userId}/vaccinations`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', userId), limit(LIST_LIMIT));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Vaccination, 'id'>) }))
      .sort((a, b) => {
        const dateA = a.nextDueDate || a.completedDate || '';
        const dateB = b.nextDueDate || b.completedDate || '';
        return dateA.localeCompare(dateB);
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveVaccination(
  userId: string,
  input: {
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
  },
  existingId?: string
): Promise<string> {
  const path = `users/${userId}/vaccinations`;
  const ref = existingId ? doc(db, path, existingId) : doc(collection(db, path));
  const payload = {
    vaccineName: input.vaccineName.trim().slice(0, LIMITS.TITLE_MAX),
    doseNumber: input.doseNumber.trim().slice(0, LIMITS.DOSE_MAX),
    completedDate: input.completedDate || '',
    nextDueDate: input.nextDueDate || '',
    doctor: input.doctor.trim().slice(0, LIMITS.DOCTOR_MAX),
    clinic: input.clinic.trim().slice(0, LIMITS.CLINIC_MAX),
    notes: input.notes.trim().slice(0, LIMITS.VACCINE_NOTES_MAX),
    certificateFileId: input.certificateFileId || '',
    certificateFileName: input.certificateFileId
      ? input.certificateFileName.slice(0, LIMITS.FILE_NAME_MAX)
      : '',
    certificateMimeType: input.certificateFileId ? input.certificateMimeType : '',
    certificateSizeBytes: input.certificateFileId ? Math.round(input.certificateSizeBytes) : 0,
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ownerId: userId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return ref.id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `${path}/${ref.id}`
    );
  }
}

export async function deleteVaccination(userId: string, vac: Vaccination): Promise<void> {
  const path = `users/${userId}/vaccinations/${vac.id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'vaccinations', vac.id));
    if (vac.certificateFileId) {
      await deletePrivateFile(userId, vac.certificateFileId);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- REMINDERS ----
export async function fetchReminders(userId: string): Promise<Reminder[]> {
  const path = `users/${userId}/reminders`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', userId), limit(LIST_LIMIT));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Reminder, 'id'>) }))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveReminder(
  userId: string,
  input: {
    title: string;
    type: ReminderType;
    dueDate: string;
    notes: string;
    completed: boolean;
  },
  existingId?: string
): Promise<string> {
  const path = `users/${userId}/reminders`;
  const ref = existingId ? doc(db, path, existingId) : doc(collection(db, path));
  const payload = {
    title: input.title.trim().slice(0, LIMITS.REMINDER_TITLE_MAX),
    type: input.type,
    dueDate: input.dueDate,
    notes: input.notes.trim().slice(0, LIMITS.REMINDER_NOTES_MAX),
    completed: Boolean(input.completed),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ownerId: userId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return ref.id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `${path}/${ref.id}`
    );
  }
}

export async function toggleReminderCompleted(
  userId: string,
  reminderId: string,
  completed: boolean
): Promise<void> {
  const path = `users/${userId}/reminders/${reminderId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'reminders', reminderId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteReminder(userId: string, reminderId: string): Promise<void> {
  const path = `users/${userId}/reminders/${reminderId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'reminders', reminderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---- GROWTH MEASUREMENTS ----
export async function fetchGrowthMeasurements(userId: string): Promise<GrowthMeasurement[]> {
  const path = `users/${userId}/growth`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', userId), limit(LIST_LIMIT));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<GrowthMeasurement, 'id'>) }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveGrowthMeasurement(
  userId: string,
  input: {
    date: string;
    heightCm: number;
    weightKg: number;
    notes: string;
  },
  existingId?: string
): Promise<string> {
  const path = `users/${userId}/growth`;
  const ref = existingId ? doc(db, path, existingId) : doc(collection(db, path));
  const payload = {
    date: input.date,
    heightCm: Number(input.heightCm),
    weightKg: Number(input.weightKg),
    notes: input.notes.trim().slice(0, LIMITS.GROWTH_NOTES_MAX),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ownerId: userId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return ref.id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `${path}/${ref.id}`
    );
  }
}

export async function deleteGrowthMeasurement(userId: string, entryId: string): Promise<void> {
  const path = `users/${userId}/growth/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'growth', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
