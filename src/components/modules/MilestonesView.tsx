import { useMemo, useRef, useState, type FormEvent } from 'react';
import { ImagePlus, Loader2, Milestone as MilestoneIcon, Pencil, Plus, Trash2, X } from 'lucide-react';
import { createMilestone, deleteMilestone, updateMilestone } from '../../lib/db';
import { deletePrivateFile, uploadPrivateFile } from '../../lib/files';
import { formatDisplayDate, getTodayISO, getUserFriendlyError } from '../../lib/utils';
import {
  LIMITS,
  MILESTONE_CATEGORIES,
  type Memory,
  type Milestone,
  type MilestoneCategory,
} from '../../types/journal';
import { ConfirmDialog } from '../ConfirmDialog';
import { FilePreviewModal } from '../FilePreviewModal';
import { Modal } from '../Modal';
import { PrivateImage } from '../PrivateImage';

interface MilestonesViewProps {
  userId: string;
  milestones: Milestone[];
  memories: Memory[];
  onRefresh: () => Promise<void>;
}

export function MilestonesView({ userId, milestones, memories, onRefresh }: MilestonesViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | MilestoneCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Milestone | null>(null);
  const [deleting, setDeleting] = useState<Milestone | null>(null);
  const [previewFile, setPreviewFile] = useState<{ fileId: string; title: string } | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState<MilestoneCategory>('Firsts');
  const [photoFileIds, setPhotoFileIds] = useState<string[]>([]);
  const [newlyUploadedIds, setNewlyUploadedIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const list =
      categoryFilter === 'All'
        ? milestones
        : milestones.filter((m) => m.category === categoryFilter);
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [milestones, categoryFilter]);

  // Group chronologically by Year - Month
  const grouped = useMemo(() => {
    const map = new Map<string, Milestone[]>();
    filtered.forEach((m) => {
      const [y, mo] = m.date.split('-');
      const label = new Date(Number(y), Number(mo) - 1, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(m);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const linkedMemoriesByMilestone = useMemo(() => {
    const map = new Map<string, Memory[]>();
    memories.forEach((mem) => {
      if (!mem.milestoneId) return;
      if (!map.has(mem.milestoneId)) map.set(mem.milestoneId, []);
      map.get(mem.milestoneId)!.push(mem);
    });
    return map;
  }, [memories]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setDate(getTodayISO());
    setCategory('Firsts');
    setPhotoFileIds([]);
    setNewlyUploadedIds([]);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (m: Milestone) => {
    setEditing(m);
    setTitle(m.title);
    setDescription(m.description);
    setDate(m.date);
    setCategory(m.category);
    setPhotoFileIds(m.photoFileIds || []);
    setNewlyUploadedIds([]);
    setError('');
    setModalOpen(true);
  };

  const closeModal = async () => {
    // Clean up unsaved uploaded photos if user cancels
    if (newlyUploadedIds.length > 0 && !saving) {
      for (const fid of newlyUploadedIds) {
        await deletePrivateFile(userId, fid).catch(() => {});
      }
    }
    setNewlyUploadedIds([]);
    setModalOpen(false);
  };

  const handleUploadPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError('');
    const remaining = LIMITS.MAX_MILESTONE_PHOTOS - photoFileIds.length;
    if (remaining <= 0) {
      setError(`You can attach up to ${LIMITS.MAX_MILESTONE_PHOTOS} photos per milestone.`);
      return;
    }

    const toUpload = Array.from(files).slice(0, remaining);
    setUploading(true);
    try {
      const uploadedIds: string[] = [];
      for (const file of toUpload) {
        const res = await uploadPrivateFile(userId, file, { allowPdf: false, maxImageDimension: 1200 });
        uploadedIds.push(res.fileId);
      }
      setPhotoFileIds((prev) => [...prev, ...uploadedIds]);
      setNewlyUploadedIds((prev) => [...prev, ...uploadedIds]);
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = async (fid: string) => {
    setPhotoFileIds((prev) => prev.filter((id) => id !== fid));
    if (newlyUploadedIds.includes(fid)) {
      setNewlyUploadedIds((prev) => prev.filter((id) => id !== fid));
      await deletePrivateFile(userId, fid).catch(() => {});
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Please enter a milestone title.');
      return;
    }
    if (!date) {
      setError('Please choose a date.');
      return;
    }

    setSaving(true);
    try {
      const removedOldPhotos = editing
        ? (editing.photoFileIds || []).filter((id) => !photoFileIds.includes(id))
        : [];

      if (editing) {
        await updateMilestone(userId, editing.id, {
          title,
          description,
          date,
          category,
          photoFileIds,
        });
      } else {
        await createMilestone(userId, {
          title,
          description,
          date,
          category,
          photoFileIds,
        });
      }

      for (const fid of removedOldPhotos) {
        await deletePrivateFile(userId, fid).catch(() => {});
      }

      setNewlyUploadedIds([]);
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      const linked = linkedMemoriesByMilestone.get(deleting.id) ?? [];
      await deleteMilestone(userId, deleting, linked);
      for (const fid of deleting.photoFileIds || []) {
        await deletePrivateFile(userId, fid).catch(() => {});
      }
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
          <h1 className="font-serif text-3xl text-[#2C2A26]">Milestones</h1>
          <p className="text-sm text-[#5C5850] mt-1">
            A chronological timeline of firsts, achievements, and everyday leaps.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add milestone
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['All', ...MILESTONE_CATEGORIES] as const).map((cat) => (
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

      {/* Timeline */}
      {grouped.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#EAE5DC] py-16 px-6 text-center">
          <MilestoneIcon className="w-8 h-8 text-[#B8B0A3] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#2C2A26] mb-1">
            {categoryFilter === 'All' ? 'No milestones yet' : `No ${categoryFilter.toLowerCase()} milestones`}
          </h2>
          <p className="text-sm text-[#7A756C] max-w-sm mx-auto mb-6">
            Capture a first smile, first steps, or proud achievement with notes and photographs.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer"
          >
            Log first milestone
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([monthLabel, items]) => (
            <section key={monthLabel} className="space-y-4">
              <h2 className="font-serif text-lg text-[#5C5850]">{monthLabel}</h2>
              <div className="relative pl-6 sm:pl-8 space-y-4 before:content-[''] before:absolute before:left-[7px] sm:before:left-[9px] before:top-3 before:bottom-3 before:w-px before:bg-[#DED7C9]">
                {items.map((m) => {
                  const linked = linkedMemoriesByMilestone.get(m.id) ?? [];
                  const combinedFileIds = [
                    ...(m.photoFileIds || []),
                    ...linked.map((mem) => mem.fileId).filter((fid) => !(m.photoFileIds || []).includes(fid)),
                  ];

                  return (
                    <article
                      key={m.id}
                      className="relative rounded-3xl bg-white border border-[#EAE5DC] p-5 sm:p-6"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -left-[22px] sm:-left-[26px] top-7 w-2.5 h-2.5 rounded-full bg-[#6D8EA8] ring-4 ring-[#FAF8F4]"
                      />
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-xs text-[#7A756C] tabular-nums mb-1">
                            {m.category} · {formatDisplayDate(m.date)}
                          </p>
                          <h3 className="font-serif text-xl text-[#2C2A26] leading-snug">
                            {m.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            aria-label={`Edit ${m.title}`}
                            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#5C5850] hover:bg-[#F3EFE7] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(m)}
                            aria-label={`Delete ${m.title}`}
                            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#A85454] hover:bg-[#FAF0F0] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {m.description && (
                        <p className="text-sm text-[#5C5850] leading-relaxed mt-3 whitespace-pre-wrap">
                          {m.description}
                        </p>
                      )}

                      {combinedFileIds.length > 0 && (
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 mt-4">
                          {combinedFileIds.map((fid) => (
                            <button
                              key={fid}
                              type="button"
                              onClick={() => setPreviewFile({ fileId: fid, title: m.title })}
                              className="aspect-square rounded-2xl overflow-hidden bg-[#F3EFE7] border border-[#EAE5DC] cursor-pointer focus:outline-none"
                            >
                              <PrivateImage
                                userId={userId}
                                fileId={fid}
                                alt={m.title}
                                className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-200"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? 'Edit milestone' : 'Add milestone'}
        subtitle="Milestones appear chronologically in your timeline."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="ms-title" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Title
            </label>
            <input
              id="ms-title"
              type="text"
              required
              maxLength={LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., First unassisted steps"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ms-date" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Date
              </label>
              <input
                id="ms-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ms-category" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Category
              </label>
              <select
                id="ms-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MilestoneCategory)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              >
                {MILESTONE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ms-desc" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Description
            </label>
            <textarea
              id="ms-desc"
              rows={3}
              maxLength={LIMITS.DESCRIPTION_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write a short note about this moment..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none resize-y"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-[#2C2A26]">
                Photographs <span className="text-[#7A756C] font-normal">({photoFileIds.length}/{LIMITS.MAX_MILESTONE_PHOTOS})</span>
              </label>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleUploadPhotos(e.target.files)}
              />
              <button
                type="button"
                disabled={uploading || photoFileIds.length >= LIMITS.MAX_MILESTONE_PHOTOS}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EBF1F6] text-[#365166] text-xs font-medium hover:bg-[#DFE9F1] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                Add photo
              </button>
            </div>
            {photoFileIds.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {photoFileIds.map((fid) => (
                  <div key={fid} className="relative aspect-square rounded-2xl overflow-hidden bg-[#F3EFE7] border border-[#EAE5DC]">
                    <PrivateImage userId={userId} fileId={fid} alt="Milestone attachment" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(fid)}
                      aria-label="Remove photo"
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#2C2A26]/75 text-white flex items-center justify-center hover:bg-[#2C2A26] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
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
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Save milestone'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleConfirmDelete}
        busy={busyDelete}
        title="Delete milestone?"
        description={
          deleting
            ? `"${deleting.title}" and its attached photos will be removed. Photos uploaded inside Memories will stay in your gallery.`
            : ''
        }
      />

      <FilePreviewModal
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        userId={userId}
        fileId={previewFile?.fileId ?? ''}
        title={previewFile?.title}
      />
    </div>
  );
}
