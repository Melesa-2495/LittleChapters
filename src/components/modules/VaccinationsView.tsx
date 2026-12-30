import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Download, Eye, Loader2, Paperclip, Pencil, Plus, Syringe, Trash2, X } from 'lucide-react';
import { deleteVaccination, saveVaccination } from '../../lib/db';
import { deletePrivateFile, loadPrivateFile, triggerFileDownload, uploadPrivateFile } from '../../lib/files';
import { formatBytes, formatDisplayDate, getTodayISO, getUserFriendlyError, getVaccinationStatus } from '../../lib/utils';
import { LIMITS, type Vaccination, type VaccinationStatus } from '../../types/journal';
import { ConfirmDialog } from '../ConfirmDialog';
import { FilePreviewModal } from '../FilePreviewModal';
import { Modal } from '../Modal';

interface VaccinationsViewProps {
  userId: string;
  vaccinations: Vaccination[];
  onRefresh: () => Promise<void>;
}

const STATUS_TABS = ['All', 'Completed', 'Upcoming', 'Overdue'] as const;

export function VaccinationsView({ userId, vaccinations, onRefresh }: VaccinationsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | VaccinationStatus>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vaccination | null>(null);
  const [deleting, setDeleting] = useState<Vaccination | null>(null);
  const [preview, setPreview] = useState<{ fileId: string; title: string } | null>(null);

  const [vaccineName, setVaccineName] = useState('');
  const [doseNumber, setDoseNumber] = useState('1');
  const [completedDate, setCompletedDate] = useState('');
  const [nextDueDate, setNextDueDate] = useState('');
  const [doctor, setDoctor] = useState('');
  const [clinic, setClinic] = useState('');
  const [notes, setNotes] = useState('');
  const [certFileId, setCertFileId] = useState('');
  const [certFileName, setCertFileName] = useState('');
  const [certMimeType, setCertMimeType] = useState<Vaccination['certificateMimeType']>('');
  const [certSizeBytes, setCertSizeBytes] = useState(0);
  const [newUploadedCertId, setNewUploadedCertId] = useState('');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => {
    return vaccinations.reduce(
      (acc, v) => {
        const s = getVaccinationStatus(v);
        acc[s] += 1;
        return acc;
      },
      { Completed: 0, Upcoming: 0, Overdue: 0 }
    );
  }, [vaccinations]);

  const filtered = useMemo(() => {
    const list =
      statusFilter === 'All'
        ? vaccinations
        : vaccinations.filter((v) => getVaccinationStatus(v) === statusFilter);
    return [...list].sort((a, b) => {
      const da = a.nextDueDate || a.completedDate || '';
      const db = b.nextDueDate || b.completedDate || '';
      return db.localeCompare(da);
    });
  }, [vaccinations, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setVaccineName('');
    setDoseNumber('1');
    setCompletedDate('');
    setNextDueDate('');
    setDoctor('');
    setClinic('');
    setNotes('');
    setCertFileId('');
    setCertFileName('');
    setCertMimeType('');
    setCertSizeBytes(0);
    setNewUploadedCertId('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (v: Vaccination) => {
    setEditing(v);
    setVaccineName(v.vaccineName);
    setDoseNumber(v.doseNumber);
    setCompletedDate(v.completedDate);
    setNextDueDate(v.nextDueDate);
    setDoctor(v.doctor);
    setClinic(v.clinic);
    setNotes(v.notes);
    setCertFileId(v.certificateFileId);
    setCertFileName(v.certificateFileName);
    setCertMimeType(v.certificateMimeType);
    setCertSizeBytes(v.certificateSizeBytes);
    setNewUploadedCertId('');
    setError('');
    setModalOpen(true);
  };

  const closeModal = async () => {
    if (newUploadedCertId && !saving) {
      await deletePrivateFile(userId, newUploadedCertId).catch(() => {});
    }
    setNewUploadedCertId('');
    setModalOpen(false);
  };

  const handleCertChange = async (file: File | null) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const uploaded = await uploadPrivateFile(userId, file, {
        allowPdf: true,
        maxImageDimension: 1400,
      });
      if (newUploadedCertId) {
        await deletePrivateFile(userId, newUploadedCertId).catch(() => {});
      }
      setCertFileId(uploaded.fileId);
      setCertFileName(uploaded.fileName);
      setCertMimeType(uploaded.mimeType);
      setCertSizeBytes(uploaded.sizeBytes);
      setNewUploadedCertId(uploaded.fileId);
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleClearCert = async () => {
    if (newUploadedCertId) {
      await deletePrivateFile(userId, newUploadedCertId).catch(() => {});
      setNewUploadedCertId('');
    }
    setCertFileId('');
    setCertFileName('');
    setCertMimeType('');
    setCertSizeBytes(0);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!vaccineName.trim()) {
      setError('Please enter a vaccine name.');
      return;
    }
    if (!doseNumber.trim()) {
      setError('Please enter a dose number.');
      return;
    }
    if (!completedDate && !nextDueDate) {
      setError('Please enter either a completed date or a next due date.');
      return;
    }

    setSaving(true);
    try {
      const prevCertId =
        editing?.certificateFileId && editing.certificateFileId !== certFileId
          ? editing.certificateFileId
          : '';
      await saveVaccination(
        userId,
        {
          vaccineName,
          doseNumber,
          completedDate,
          nextDueDate,
          doctor,
          clinic,
          notes,
          certificateFileId: certFileId,
          certificateFileName: certFileName,
          certificateMimeType: certMimeType,
          certificateSizeBytes: certSizeBytes,
        },
        editing?.id
      );
      if (prevCertId) {
        await deletePrivateFile(userId, prevCertId).catch(() => {});
      }
      setNewUploadedCertId('');
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkCompleted = async (v: Vaccination) => {
    try {
      await saveVaccination(
        userId,
        {
          vaccineName: v.vaccineName,
          doseNumber: v.doseNumber,
          completedDate: getTodayISO(),
          nextDueDate: v.nextDueDate && v.nextDueDate <= getTodayISO() ? '' : v.nextDueDate,
          doctor: v.doctor,
          clinic: v.clinic,
          notes: v.notes,
          certificateFileId: v.certificateFileId,
          certificateFileName: v.certificateFileName,
          certificateMimeType: v.certificateMimeType,
          certificateSizeBytes: v.certificateSizeBytes,
        },
        v.id
      );
      await onRefresh();
    } catch (err) {
      setError(getUserFriendlyError(err));
    }
  };

  const handleQuickDownload = async (v: Vaccination) => {
    if (!v.certificateFileId) return;
    try {
      const data = await loadPrivateFile(userId, v.certificateFileId);
      if (data) triggerFileDownload(data);
    } catch (err) {
      setError(getUserFriendlyError(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      await deleteVaccination(userId, deleting);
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
          <h1 className="font-serif text-3xl text-[#2C2A26]">Vaccinations</h1>
          <p className="text-sm text-[#5C5850] mt-1">
            Track completed, upcoming, and overdue doses with certificates.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add vaccination
        </button>
      </div>

      {/* Summary & Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STATUS_TABS.map((tab) => {
          const count = tab === 'All' ? vaccinations.length : counts[tab];
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                statusFilter === tab
                  ? 'bg-[#2C2A26] text-white'
                  : 'bg-[#F3EFE7] text-[#5C5850] hover:bg-[#EAE3D5]'
              }`}
            >
              {tab} ({count})
            </button>
          );
        })}
      </div>

      {/* Records */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#EAE5DC] py-16 px-6 text-center">
          <Syringe className="w-8 h-8 text-[#B8B0A3] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#2C2A26] mb-1">
            {statusFilter === 'All' ? 'No vaccination records yet' : `No ${statusFilter.toLowerCase()} vaccinations`}
          </h2>
          <p className="text-sm text-[#7A756C] max-w-sm mx-auto mb-6">
            Add past doses and upcoming schedules manually along with optional certificate files.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer"
          >
            Add first vaccination
          </button>
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-[#EAE5DC] divide-y divide-[#EAE5DC]">
          {filtered.map((v) => {
            const status = getVaccinationStatus(v);
            const statusColor =
              status === 'Completed'
                ? 'text-[#354C3E]'
                : status === 'Overdue'
                ? 'text-[#A85454]'
                : 'text-[#9A7440]';

            return (
              <article key={v.id} className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
                    <span className={`font-semibold ${statusColor}`}>{status}</span>
                    <span aria-hidden="true" className="text-[#C7BEB0]">·</span>
                    <span className="text-[#7A756C]">Dose {v.doseNumber}</span>
                    {v.doctor && (
                      <>
                        <span aria-hidden="true" className="text-[#C7BEB0]">·</span>
                        <span className="text-[#7A756C]">{v.doctor}</span>
                      </>
                    )}
                    {v.clinic && (
                      <>
                        <span aria-hidden="true" className="text-[#C7BEB0]">·</span>
                        <span className="text-[#7A756C]">{v.clinic}</span>
                      </>
                    )}
                  </div>

                  <h3 className="font-serif text-xl text-[#2C2A26] leading-snug">{v.vaccineName}</h3>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C5850] tabular-nums pt-0.5">
                    {v.completedDate && <span>Completed: {formatDisplayDate(v.completedDate)}</span>}
                    {v.nextDueDate && <span>Next due: {formatDisplayDate(v.nextDueDate)}</span>}
                  </div>

                  {v.notes && (
                    <p className="text-sm text-[#5C5850] leading-relaxed whitespace-pre-wrap pt-1">
                      {v.notes}
                    </p>
                  )}

                  <div className="pt-2 flex flex-wrap items-center gap-4">
                    {status !== 'Completed' && (
                      <button
                        type="button"
                        onClick={() => handleMarkCompleted(v)}
                        className="text-xs font-medium text-[#5C7A67] hover:underline cursor-pointer"
                      >
                        Mark completed today
                      </button>
                    )}
                    {v.certificateFileId && (
                      <>
                        <button
                          type="button"
                          onClick={() => setPreview({ fileId: v.certificateFileId, title: `${v.vaccineName} Certificate` })}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#365166] hover:underline cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View certificate
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickDownload(v)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#5C7A67] hover:underline cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                  <button
                    type="button"
                    onClick={() => openEdit(v)}
                    aria-label={`Edit ${v.vaccineName}`}
                    className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#5C5850] hover:bg-[#F3EFE7] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(v)}
                    aria-label={`Delete ${v.vaccineName}`}
                    className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#A85454] hover:bg-[#FAF0F0] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? 'Edit vaccination' : 'Add vaccination'}
        subtitle="Status (Completed, Upcoming, Overdue) updates automatically from the dates you enter."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-4">
            <div>
              <label htmlFor="vac-name" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Vaccine name
              </label>
              <input
                id="vac-name"
                type="text"
                required
                maxLength={LIMITS.TITLE_MAX}
                value={vaccineName}
                onChange={(e) => setVaccineName(e.target.value)}
                placeholder="e.g., MMR, DTaP, Rotavirus"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="vac-dose" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Dose #
              </label>
              <input
                id="vac-dose"
                type="text"
                required
                maxLength={LIMITS.DOSE_MAX}
                value={doseNumber}
                onChange={(e) => setDoseNumber(e.target.value)}
                placeholder="1"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vac-completed" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Completed date <span className="text-[#7A756C] font-normal">(optional)</span>
              </label>
              <input
                id="vac-completed"
                type="date"
                value={completedDate}
                onChange={(e) => setCompletedDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="vac-next" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Next due date <span className="text-[#7A756C] font-normal">(optional)</span>
              </label>
              <input
                id="vac-next"
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vac-doctor" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Doctor <span className="text-[#7A756C] font-normal">(optional)</span>
              </label>
              <input
                id="vac-doctor"
                type="text"
                maxLength={LIMITS.DOCTOR_MAX}
                value={doctor}
                onChange={(e) => setDoctor(e.target.value)}
                placeholder="Dr. name"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="vac-clinic" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Clinic <span className="text-[#7A756C] font-normal">(optional)</span>
              </label>
              <input
                id="vac-clinic"
                type="text"
                maxLength={LIMITS.CLINIC_MAX}
                value={clinic}
                onChange={(e) => setClinic(e.target.value)}
                placeholder="Clinic or hospital"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="vac-notes" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Notes <span className="text-[#7A756C] font-normal">(optional)</span>
            </label>
            <textarea
              id="vac-notes"
              rows={2}
              maxLength={LIMITS.VACCINE_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Lot number, reactions, or remarks..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none resize-y"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Certificate <span className="text-[#7A756C] font-normal">(PDF / JPG / PNG)</span>
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleCertChange(e.target.files?.[0] ?? null)}
            />
            {certFileId ? (
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F3EFE7] border border-[#EAE5DC]">
                <div className="min-w-0 flex items-center gap-2 text-xs text-[#2C2A26]">
                  <Paperclip className="w-4 h-4 text-[#5C7A67] shrink-0" />
                  <span className="truncate">{certFileName}</span>
                  <span className="text-[#7A756C] shrink-0 tabular-nums">({formatBytes(certSizeBytes)})</span>
                </div>
                <button
                  type="button"
                  onClick={handleClearCert}
                  aria-label="Remove certificate"
                  className="p-1 text-[#A85454] hover:bg-[#FAF0F0] rounded-lg cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EBF1F6] text-[#365166] text-sm font-medium hover:bg-[#DFE9F1] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
                {uploading ? 'Uploading...' : 'Attach certificate'}
              </button>
            )}
          </div>

          {error && (
            <p className="text-sm text-[#A85454] bg-[#FAF0F0] border border-[#E8CECE] rounded-xl px-4 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#5C5850] hover:bg-[#F3EFE7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-6 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Save vaccination'}
            </button>
          </div>
        </form>
      </Modal>

      <FilePreviewModal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        userId={userId}
        fileId={preview?.fileId ?? ''}
        title={preview?.title}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleConfirmDelete}
        busy={busyDelete}
        title="Delete vaccination record?"
        description={
          deleting
            ? `"${deleting.vaccineName}" (Dose ${deleting.doseNumber}) and its certificate will be removed.`
            : ''
        }
      />
    </div>
  );
}
