import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Download, Eye, FileText, Loader2, Paperclip, Pencil, Plus, Trash2, X } from 'lucide-react';
import { deleteHealthRecord, saveHealthRecord } from '../../lib/db';
import { deletePrivateFile, loadPrivateFile, triggerFileDownload, uploadPrivateFile } from '../../lib/files';
import { formatBytes, formatDisplayDate, getTodayISO, getUserFriendlyError } from '../../lib/utils';
import {
  HEALTH_RECORD_CATEGORIES,
  LIMITS,
  type HealthRecord,
  type HealthRecordCategory,
} from '../../types/journal';
import { ConfirmDialog } from '../ConfirmDialog';
import { FilePreviewModal } from '../FilePreviewModal';
import { Modal } from '../Modal';

interface HealthRecordsViewProps {
  userId: string;
  records: HealthRecord[];
  onRefresh: () => Promise<void>;
}

export function HealthRecordsView({ userId, records, onRefresh }: HealthRecordsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | HealthRecordCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HealthRecord | null>(null);
  const [deleting, setDeleting] = useState<HealthRecord | null>(null);
  const [preview, setPreview] = useState<{ fileId: string; title: string } | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HealthRecordCategory>('Prescription');
  const [doctor, setDoctor] = useState('');
  const [consultationDate, setConsultationDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [fileId, setFileId] = useState('');
  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState<HealthRecord['mimeType']>('');
  const [sizeBytes, setSizeBytes] = useState(0);
  const [newUploadedFileId, setNewUploadedFileId] = useState('');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const list =
      categoryFilter === 'All'
        ? records
        : records.filter((r) => r.category === categoryFilter);
    return [...list].sort((a, b) => b.consultationDate.localeCompare(a.consultationDate));
  }, [records, categoryFilter]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory('Prescription');
    setDoctor('');
    setConsultationDate(getTodayISO());
    setNotes('');
    setFileId('');
    setFileName('');
    setMimeType('');
    setSizeBytes(0);
    setNewUploadedFileId('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (rec: HealthRecord) => {
    setEditing(rec);
    setTitle(rec.title);
    setCategory(rec.category);
    setDoctor(rec.doctor);
    setConsultationDate(rec.consultationDate);
    setNotes(rec.notes);
    setFileId(rec.fileId);
    setFileName(rec.fileName);
    setMimeType(rec.mimeType);
    setSizeBytes(rec.sizeBytes);
    setNewUploadedFileId('');
    setError('');
    setModalOpen(true);
  };

  const closeModal = async () => {
    if (newUploadedFileId && !saving) {
      await deletePrivateFile(userId, newUploadedFileId).catch(() => {});
    }
    setNewUploadedFileId('');
    setModalOpen(false);
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const uploaded = await uploadPrivateFile(userId, file, {
        allowPdf: true,
        maxImageDimension: 1400,
      });
      if (newUploadedFileId) {
        await deletePrivateFile(userId, newUploadedFileId).catch(() => {});
      }
      setFileId(uploaded.fileId);
      setFileName(uploaded.fileName);
      setMimeType(uploaded.mimeType);
      setSizeBytes(uploaded.sizeBytes);
      setNewUploadedFileId(uploaded.fileId);
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleClearFile = async () => {
    if (newUploadedFileId) {
      await deletePrivateFile(userId, newUploadedFileId).catch(() => {});
      setNewUploadedFileId('');
    }
    setFileId('');
    setFileName('');
    setMimeType('');
    setSizeBytes(0);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Please enter a record title.');
      return;
    }
    if (!consultationDate) {
      setError('Please select a consultation date.');
      return;
    }

    setSaving(true);
    try {
      const prevFileId = editing?.fileId && editing.fileId !== fileId ? editing.fileId : '';
      await saveHealthRecord(
        userId,
        {
          title,
          category,
          doctor,
          consultationDate,
          notes,
          fileId,
          fileName,
          mimeType,
          sizeBytes,
        },
        editing?.id
      );
      if (prevFileId) {
        await deletePrivateFile(userId, prevFileId).catch(() => {});
      }
      setNewUploadedFileId('');
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleQuickDownload = async (rec: HealthRecord) => {
    if (!rec.fileId) return;
    try {
      const data = await loadPrivateFile(userId, rec.fileId);
      if (data) triggerFileDownload(data);
    } catch (err) {
      setError(getUserFriendlyError(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      await deleteHealthRecord(userId, deleting);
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
          <h1 className="font-serif text-3xl text-[#2C2A26]">Health Records</h1>
          <p className="text-sm text-[#5C5850] mt-1">
            Store prescriptions, medical reports, and lab results privately (PDF, JPG, PNG).
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add record
        </button>
      </div>

      {/* Category Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['All', ...HEALTH_RECORD_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              categoryFilter === cat
                ? 'bg-[#2C2A26] text-white'
                : 'bg-[#F3EFE7] text-[#5C5850] hover:bg-[#EAE3D5]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#EAE5DC] py-16 px-6 text-center">
          <FileText className="w-8 h-8 text-[#B8B0A3] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#2C2A26] mb-1">No health records yet</h2>
          <p className="text-sm text-[#7A756C] max-w-sm mx-auto mb-6">
            Keep pediatric prescriptions, consultation notes, and lab PDFs organized in one secure place.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer"
          >
            Add first record
          </button>
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-[#EAE5DC] divide-y divide-[#EAE5DC]">
          {filtered.map((rec) => (
            <article key={rec.id} className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-xs text-[#7A756C] tabular-nums">
                  {rec.category} · {formatDisplayDate(rec.consultationDate)}
                  {rec.doctor ? ` · ${rec.doctor}` : ''}
                </p>
                <h3 className="font-serif text-xl text-[#2C2A26] leading-snug">{rec.title}</h3>
                {rec.notes && (
                  <p className="text-sm text-[#5C5850] leading-relaxed whitespace-pre-wrap pt-1">
                    {rec.notes}
                  </p>
                )}
                {rec.fileId && (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#5C5850] tabular-nums">
                      <Paperclip className="w-3.5 h-3.5 text-[#7A756C]" />
                      {rec.fileName} ({formatBytes(rec.sizeBytes)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreview({ fileId: rec.fileId, title: rec.title })}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#365166] hover:underline cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickDownload(rec)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#5C7A67] hover:underline cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                <button
                  type="button"
                  onClick={() => openEdit(rec)}
                  aria-label={`Edit ${rec.title}`}
                  className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#5C5850] hover:bg-[#F3EFE7] transition-colors cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(rec)}
                  aria-label={`Delete ${rec.title}`}
                  className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#A85454] hover:bg-[#FAF0F0] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? 'Edit health record' : 'Add health record'}
        subtitle="Attach a PDF, JPG, or PNG document up to 2 MB."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="hr-title" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Title
            </label>
            <input
              id="hr-title"
              type="text"
              required
              maxLength={LIMITS.HEALTH_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Pediatric check-up prescription"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="hr-category" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Category
              </label>
              <select
                id="hr-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as HealthRecordCategory)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              >
                {HEALTH_RECORD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="hr-date" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Consultation date
              </label>
              <input
                id="hr-date"
                type="date"
                required
                value={consultationDate}
                onChange={(e) => setConsultationDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="hr-doctor" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Doctor <span className="text-[#7A756C] font-normal">(optional)</span>
            </label>
            <input
              id="hr-doctor"
              type="text"
              maxLength={LIMITS.DOCTOR_MAX}
              value={doctor}
              onChange={(e) => setDoctor(e.target.value)}
              placeholder="e.g., Dr. Hannah Brooks"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="hr-notes" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Notes <span className="text-[#7A756C] font-normal">(optional)</span>
            </label>
            <textarea
              id="hr-notes"
              rows={3}
              maxLength={LIMITS.NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key details, instructions, or follow-up questions..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none resize-y"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Document attachment <span className="text-[#7A756C] font-normal">(PDF / JPG / PNG)</span>
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
            />
            {fileId ? (
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F3EFE7] border border-[#EAE5DC]">
                <div className="min-w-0 flex items-center gap-2 text-xs text-[#2C2A26]">
                  <Paperclip className="w-4 h-4 text-[#5C7A67] shrink-0" />
                  <span className="truncate">{fileName}</span>
                  <span className="text-[#7A756C] shrink-0 tabular-nums">({formatBytes(sizeBytes)})</span>
                </div>
                <button
                  type="button"
                  onClick={handleClearFile}
                  aria-label="Remove attachment"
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
                {uploading ? 'Uploading...' : 'Attach PDF or image'}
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
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Save record'}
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
        title="Delete health record?"
        description={
          deleting
            ? `"${deleting.title}" and any attached document will be permanently removed.`
            : ''
        }
      />
    </div>
  );
}
