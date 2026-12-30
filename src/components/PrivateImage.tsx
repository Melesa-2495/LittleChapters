import { useEffect, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { loadPrivateFile } from '../lib/files';

interface PrivateImageProps {
  userId: string;
  fileId: string;
  alt: string;
  className?: string;
  fallbackText?: string;
}

export function PrivateImage({
  userId,
  fileId,
  alt,
  className = 'w-full h-full object-cover',
  fallbackText,
}: PrivateImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    if (!userId || !fileId) {
      setSrc(null);
      setFailed(true);
      return;
    }
    setFailed(false);
    loadPrivateFile(userId, fileId)
      .then((data) => {
        if (!active) return;
        if (data?.objectUrl) {
          setSrc(data.objectUrl);
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [userId, fileId]);

  if (failed || (!src && !fileId)) {
    return (
      <div className="w-full h-full bg-[#F3EFE7] flex flex-col items-center justify-center text-[#7A756C] gap-1.5 p-3 text-center">
        <ImageIcon className="w-5 h-5 opacity-70" />
        {fallbackText && <span className="text-xs leading-tight">{fallbackText}</span>}
      </div>
    );
  }

  if (!src) {
    return <div className="w-full h-full bg-[#F3EFE7] animate-pulse" aria-hidden="true" />;
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
