import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Camera, Download, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { createMemoryWithPhoto, deleteMemory, updateMemory } from '../../lib/db';
import { loadPrivateFile, triggerFileDownload } from '../../lib/files';
import { formatDisplayDate, getTodayISO, getUserFriendlyError } from '../../lib/utils';
import { LIMITS, type Memory, type Milestone } from '../../types/journal';
import { ConfirmDialog } from '../ConfirmDialog';
import { Modal } from '../Modal';
import { PrivateImage } from '../PrivateImage';

interface MemoriesViewProps {
  userId: string;
  memories: Memory[];
  milestones: Milestone[];
  onRefresh: () => Promise<void>;
}

export function MemoriesView({ userId, memories, milestones, onRefresh }: MemoriesViewProps) {
  const [albumFilter, setAlbumFilter] = useState('All');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editing, setEditing] = useState<Memory | null>(null);
  const [viewing, setViewing] = useState<Memory | null>(null);
  const [deleting, setDeleting] = useState<Memory | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [album, setAlbum] = useState('Everyday Moments');
  const [milestoneId, setMilestoneId] = useState('');

  const [saving, setSaving] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const albums = useMemo(() => {
    const set = new Set<string>();
    memories.forEach((m) => set.add(m.album));
    return ['All', ...Array.from(set).sort()];
  }, [memories]);

  const milestoneLookup = useMemo(() => {
    const map = new Map<string, Milestone>();
    milestones.forEach((ms) => map.set(ms.id, ms));
    return map;
  }, [milestones]);

  const filtered = useMemo(() => {
    return albumFilter === 'All'
      ? memories
      : memories.filter((m) => m.album === albumFilter);
  }, [memories, albumFilter]);

  const openUpload = () => {
    setEditing(null);
    setSelectedFile(null);
    setCaption('');
    setDate(getTodayISO());
    setAlbum(albumFilter !== 'All' ? albumFilter : 'Everyday Moments');
    setMilestoneId('');
    setError('');
    setUploadOpen(true);
  };

  const openEdit = (mem: Memory) => {
    setViewing(null);
    setEditing(mem);
    setSelectedFile(null);
    setCaption(mem.caption);
    setDate(mem.date);
    setAlbum(mem.album);
    setMilestoneId(mem.milestoneId || '');
    setError('');
    setUploadOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!editing && !selectedFile) {
      setError('Please choose a photo to upload.');
      return;
    }
    if (!date) {
      setError('Please select a date.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateMemory(userId, editing.id, {
          caption,
          date,
          album: album.trim() || 'Everyday Moments',
          milestoneId,
        });
      } else if (selectedFile) {
        await createMemoryWithPhoto(userId, selectedFile, {
          caption,
          date,
          album: album.trim() || 'Everyday Moments',
          milestoneId,
        });
      }
      setUploadOpen(false);
      await onRefresh();
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async (mem: Memory) => {
    try {
      const file = await loadPrivateFile(userId, mem.fileId);
      if (file) triggerFileDownload(file);
    } catch (err) {
      setError(getUserFriendlyError(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setBusyDelete(true);
    try {
      await deleteMemory(userId, deleting);
      setDeleting(null);
      setViewing(null);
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
          <h1 className="font-serif text-3xl text-[#2C2A26]">Memories</h1>
          <p className="text-sm text-[#5C5850] mt-1">
            Private photo gallery organized by albums and linked to milestones.
          </p>
        </div>
        <button
          type="button"
          onClick={openUpload}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Upload photo
        </button>
      </div>

      {/* Album Filter */}
      {albums.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {albums.map((alb) => (
            <button
              key={alb}
              type="button"
              onClick={() => setAlbumFilter(alb)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                albumFilter === alb
                  ? 'bg-[#2C2A26] text-white'
                  : 'bg-[#F3EFE7] text-[#5C5850] hover:bg-[#EAE3D5]'
              }`}
            >
              {alb}
            </button>
          ))}
        </div>
      )}

      {/* Gallery Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#EAE5DC] py-16 px-6 text-center">
          <Camera className="w-8 h-8 text-[#B8B0A3] mx-auto mb-3" />
          <h2 className="font-serif text-xl text-[#2C2A26] mb-1">No photos yet</h2>
          <p className="text-sm text-[#7A756C] max-w-sm mx-auto mb-6">
            Upload keepsake photographs into albums and link them directly to developmental milestones.
          </p>
          <button
            type="button"
            onClick={openUpload}
            className="px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer"
          >
            Upload first photo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((mem) => {
            const linkedMs = mem.milestoneId ? milestoneLookup.get(mem.milestoneId) : null;
            return (
              <button
                key={mem.id}
                type="button"
                onClick={() => setViewing(mem)}
                className="group text-left rounded-2xl bg-white border border-[#EAE5DC] overflow-hidden hover:border-[#C2D3E0] transition-colors cursor-pointer flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3EFE7]">
                  <PrivateImage
                    userId={userId}
                    fileId={mem.fileId}
                    alt={mem.caption || mem.album}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                  <p className="text-sm text-[#2C2A26] line-clamp-2 leading-snug">
                    {mem.caption || 'Untitled memory'}
                  </p>
                  <p className="text-xs text-[#7A756C] tabular-nums truncate pt-1">
                    {mem.album} · {formatDisplayDate(mem.date)}
                    {linkedMs ? ` · ${linkedMs.title}` : ''}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Upload / Edit Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title={editing ? 'Edit memory' : 'Upload memory'}
        subtitle="JPG, PNG, or WebP photos are resized automatically and stored privately."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editing && (
            <div>
              <label className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Photograph
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="w-full text-sm text-[#5C5850] file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-medium file:bg-[#EBF1F6] file:text-[#365166] hover:file:bg-[#DFE9F1] cursor-pointer"
              />
              {selectedFile && (
                <p className="text-xs text-[#7A756C] mt-1.5">Selected: {selectedFile.name}</p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="mem-caption" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Caption
            </label>
            <textarea
              id="mem-caption"
              rows={2}
              maxLength={LIMITS.CAPTION_MAX}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="A brief memory about this photo..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mem-date" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Date
              </label>
              <input
                id="mem-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="mem-album" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Album
              </label>
              <input
                id="mem-album"
                type="text"
                list="album-suggestions"
                required
                maxLength={LIMITS.ALBUM_MAX}
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                placeholder="e.g., First Summer"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
              />
              <datalist id="album-suggestions">
                {albums.filter((a) => a !== 'All').map((a) => (
                  <option key={a} value={a} />
                ))}
                <option value="Everyday Moments" />
                <option value="First Year" />
                <option value="Family Days" />
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="mem-ms" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Link to milestone <span className="text-[#7A756C] font-normal">(optional)</span>
            </label>
            <select
              id="mem-ms"
              value={milestoneId}
              onChange={(e) => setMilestoneId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none"
            >
              <option value="">Not linked</option>
              {milestones.map((ms) => (
                <option key={ms.id} value={ms.id}>
                  {ms.title} ({formatDisplayDate(ms.date)})
                </option>
              ))}
            </select>
          </div>

          {error && (
            <p className="text-sm text-[#A85454] bg-[#FAF0F0] border border-[#E8CECE] rounded-xl px-4 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#5C5850] hover:bg-[#F3EFE7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Upload photo'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Viewer Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.caption || viewing?.album || 'Memory'}
        subtitle={
          viewing
            ? `${viewing.album} · ${formatDisplayDate(viewing.date)}${
                viewing.milestoneId && milestoneLookup.get(viewing.milestoneId)
                  ? ` · Linked to ${milestoneLookup.get(viewing.milestoneId)!.title}`
                  : ''
              }`
            : undefined
        }
        maxWidthClass="max-w-3xl"
      >
        {viewing && (
          <div className="space-y-4">
            <div className="rounded-2xl overflow-hidden bg-[#F3EFE7] border border-[#EAE5DC] flex items-center justify-center">
              <PrivateImage
                userId={userId}
                fileId={viewing.fileId}
                alt={viewing.caption || viewing.album}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(viewing)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F3EFE7] text-[#2C2A26] text-sm font-medium hover:bg-[#EAE3D5] cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  Edit details
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(viewing)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[#A85454] text-sm font-medium hover:bg-[#FAF0F0] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleDownload(viewing)}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleConfirmDelete}
        busy={busyDelete}
        title="Delete photo?"
        description="This photograph will be permanently removed from your private gallery."
      />
    </div>
  );
}
