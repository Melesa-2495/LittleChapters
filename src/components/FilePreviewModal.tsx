import { useEffect, useState } from 'react';
import { Download, FileText, Loader2 } from 'lucide-react';
import { loadPrivateFile, triggerFileDownload } from '../lib/files';
import { formatBytes, getUserFriendlyError } from '../lib/utils';
import type { PrivateFileData } from '../types/journal';
import { Modal } from './Modal';

interface FilePreviewModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  fileId: string;
  title?: string;
}

export function FilePreviewModal({
  open,
  onClose,
  userId,
  fileId,
  title,
}: FilePreviewModalProps) {
  const [file, setFile] = useState<PrivateFileData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !userId || !fileId) return;
    let active = true;
    setLoading(true);
    setError('');
    setFile(null);
    loadPrivateFile(userId, fileId)
      .then((res) => {
        if (!active) return;
        if (!res) {
          setError('Attachment could not be found.');
        } else {
          setFile(res);
        }
      })
      .catch((err) => {
        if (active) setError(getUserFriendlyError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, userId, fileId]);

  const isPdf = file?.mimeType === 'application/pdf';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title || file?.fileName || 'Attachment Preview'}
      subtitle={file ? `${file.fileName} · ${formatBytes(file.sizeBytes)}` : undefined}
      maxWidthClass="max-w-3xl"
    >
      {loading && (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#7A756C]">
          <Loader2 className="w-6 h-6 animate-spin" />
          <p className="text-sm">Loading private file...</p>
        </div>
      )}

      {!loading && error && (
        <div className="py-12 text-center">
          <FileText className="w-8 h-8 text-[#A85454] mx-auto mb-3 opacity-80" />
          <p className="text-sm text-[#A85454]">{error}</p>
        </div>
      )}

      {!loading && file && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#EAE5DC] bg-[#F3EFE7] overflow-hidden min-h-[280px] flex items-center justify-center">
            {isPdf ? (
              <iframe
                src={file.objectUrl}
                title={file.fileName}
                className="w-full h-[60vh] bg-white"
              />
            ) : (
              <img
                src={file.objectUrl}
                alt={title || file.fileName}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] w-auto object-contain"
              />
            )}
          </div>
          <div className="flex items-center justify-between gap-4 pt-1">
            <p className="text-xs text-[#7A756C]">
              Stored privately in your journal.
            </p>
            <button
              type="button"
              onClick={() => triggerFileDownload(file)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
