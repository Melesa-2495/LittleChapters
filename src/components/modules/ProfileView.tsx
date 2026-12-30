import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera, Check, Loader2, Trash2 } from 'lucide-react';
import { saveChildProfile } from '../../lib/db';
import { deletePrivateFile, uploadPrivateFile } from '../../lib/files';
import { calculateAge, formatDisplayDate, getInitials, getTodayISO, getUserFriendlyError } from '../../lib/utils';
import {
  BLOOD_GROUP_OPTIONS,
  GENDER_OPTIONS,
  LIMITS,
  type BloodGroupOption,
  type ChildProfile,
  type GenderOption,
} from '../../types/journal';
import { PrivateImage } from '../PrivateImage';

interface ProfileViewProps {
  userId: string;
  userEmail: string;
  profile: ChildProfile | null;
  onSaved: () => Promise<void>;
}

export function ProfileView({ userId, userEmail, profile, onSaved }: ProfileViewProps) {
  const [name, setName] = useState(profile?.name ?? '');
  const [dob, setDob] = useState(profile?.dob ?? '');
  const [gender, setGender] = useState<GenderOption>(profile?.gender ?? '');
  const [bloodGroup, setBloodGroup] = useState<BloodGroupOption>(profile?.bloodGroup ?? '');
  const [photoFileId, setPhotoFileId] = useState(profile?.photoFileId ?? '');

  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(profile?.name ?? '');
    setDob(profile?.dob ?? '');
    setGender(profile?.gender ?? '');
    setBloodGroup(profile?.bloodGroup ?? '');
    setPhotoFileId(profile?.photoFileId ?? '');
  }, [profile]);

  const age = dob ? calculateAge(dob) : null;

  const handlePhotoChange = async (file: File | null) => {
    if (!file) return;
    setError('');
    setSavedMessage('');
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadPrivateFile(userId, file, {
        allowPdf: false,
        maxImageDimension: 800,
      });
      const prevId = photoFileId;
      setPhotoFileId(uploaded.fileId);
      if (profile) {
        await saveChildProfile(
          userId,
          {
            name: name.trim() || profile.name,
            dob: dob || profile.dob,
            gender,
            bloodGroup,
            photoFileId: uploaded.fileId,
          },
          true
        );
        if (prevId && prevId !== uploaded.fileId) {
          await deletePrivateFile(userId, prevId);
        }
        await onSaved();
        setSavedMessage('Profile photo updated.');
      }
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    if (!photoFileId) return;
    setError('');
    setSavedMessage('');
    setUploadingPhoto(true);
    try {
      const prevId = photoFileId;
      setPhotoFileId('');
      if (profile) {
        await saveChildProfile(
          userId,
          {
            name: name.trim() || profile.name,
            dob: dob || profile.dob,
            gender,
            bloodGroup,
            photoFileId: '',
          },
          true
        );
        await onSaved();
      }
      await deletePrivateFile(userId, prevId);
      setSavedMessage('Profile photo removed.');
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMessage('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter your child’s name.');
      return;
    }
    if (!dob) {
      setError('Please select a date of birth.');
      return;
    }
    if (dob > getTodayISO()) {
      setError('Date of birth cannot be in the future.');
      return;
    }

    setSaving(true);
    try {
      await saveChildProfile(
        userId,
        {
          name: trimmedName,
          dob,
          gender,
          bloodGroup,
          photoFileId,
        },
        Boolean(profile)
      );
      await onSaved();
      setSavedMessage('Profile saved.');
    } catch (err) {
      setError(getUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-[#2C2A26]">Child Profile</h1>
        <p className="text-sm text-[#5C5850] mt-1">
          Personal details used to calculate age automatically across your journal.
        </p>
      </div>

      <div className="rounded-3xl bg-white border border-[#EAE5DC] p-6 sm:p-8 space-y-8">
        {/* Photo section */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#EAE5DC]">
          <div className="w-24 h-24 rounded-3xl overflow-hidden bg-[#EBF1EC] text-[#354C3E] flex items-center justify-center shrink-0 border border-[#D7E3DA]">
            {photoFileId ? (
              <PrivateImage
                userId={userId}
                fileId={photoFileId}
                alt={name || 'Child profile photo'}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-serif text-3xl font-medium">
                {name ? getInitials(name) : 'LC'}
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            <div>
              <p className="text-sm font-medium text-[#2C2A26]">Profile photo</p>
              <p className="text-xs text-[#7A756C]">
                JPG, PNG, or WebP. Stored privately and resized automatically.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handlePhotoChange(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EBF1EC] text-[#354C3E] text-sm font-medium hover:bg-[#DDE7DF] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {uploadingPhoto ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
                {photoFileId ? 'Change photo' : 'Upload photo'}
              </button>
              {photoFileId && (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={handleRemovePhoto}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm text-[#A85454] hover:bg-[#FAF0F0] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="child-name" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
              Child name
            </label>
            <input
              id="child-name"
              type="text"
              required
              maxLength={LIMITS.NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Maya Patel"
              className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="child-dob" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Date of birth
              </label>
              <input
                id="child-dob"
                type="date"
                required
                max={getTodayISO()}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] tabular-nums focus:bg-white focus:border-[#5C7A67] focus:outline-none transition-colors"
              />
            </div>

            <div className="rounded-xl bg-[#F4F0E8] px-4 py-2.5 flex flex-col justify-center">
              <p className="text-xs text-[#7A756C]">Calculated age</p>
              <p className="text-sm font-medium text-[#2C2A26] mt-0.5 tabular-nums">
                {age ? age.label : 'Select date of birth'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="child-gender" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Gender <span className="text-[#7A756C] font-normal">(optional)</span>
              </label>
              <select
                id="child-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderOption)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none transition-colors"
              >
                {GENDER_OPTIONS.map((opt) => (
                  <option key={opt || 'none'} value={opt}>
                    {opt || 'Not specified'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="child-blood" className="block text-sm font-medium text-[#2C2A26] mb-1.5">
                Blood group <span className="text-[#7A756C] font-normal">(optional)</span>
              </label>
              <select
                id="child-blood"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroupOption)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E2DCD0] text-sm text-[#2C2A26] focus:bg-white focus:border-[#5C7A67] focus:outline-none transition-colors"
              >
                {BLOOD_GROUP_OPTIONS.map((opt) => (
                  <option key={opt || 'none'} value={opt}>
                    {opt || 'Not specified'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <p className="text-sm text-[#A85454] bg-[#FAF0F0] border border-[#E8CECE] rounded-xl px-4 py-2.5">
              {error}
            </p>
          )}

          {savedMessage && (
            <p className="text-sm text-[#354C3E] bg-[#EBF1EC] border border-[#CFE0D4] rounded-xl px-4 py-2.5 inline-flex items-center gap-2">
              <Check className="w-4 h-4" />
              {savedMessage}
            </p>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#7A756C]">
              Signed in as {userEmail}
              {profile?.dob ? ` · Born ${formatDisplayDate(profile.dob)}` : ''}
            </p>
            <button
              type="submit"
              disabled={saving || uploadingPhoto}
              className="px-6 py-2.5 rounded-xl bg-[#5C7A67] text-white text-sm font-medium hover:bg-[#4B6655] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
