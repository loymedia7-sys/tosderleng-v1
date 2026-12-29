import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Upload } from 'lucide-react';
import { uploadToCloudinary } from '../../lib/cloudinary';

interface ImageUploaderProps {
  folder?: string;
  label?: string;
  multiple?: boolean;
  onUploaded: (urls: string[]) => void;
  compact?: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  folder = 'tosderleng/destinations',
  label = 'Upload image to Cloudinary',
  multiple = false,
  onUploaded,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const res = await uploadToCloudinary(file, folder);
        uploadedUrls.push(res.secureUrl);
      }
      onUploaded(uploadedUrls);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {compact ? (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#054722]/20 bg-[#F2F9F4] px-4 py-2 text-sm font-semibold text-[#054722] transition hover:bg-[#E5F3EA] disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ImagePlus className="h-4 w-4" />
          )}
          <span>{uploading ? 'Uploading...' : label}</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#054722]/25 bg-[#F2F9F4]/60 px-4 py-6 text-center transition hover:border-[#054722] hover:bg-[#E5F3EA]/60 disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="h-7 w-7 animate-spin text-[#054722]" />
          ) : (
            <Upload className="h-7 w-7 text-[#054722]" />
          )}
          <span className="text-sm font-semibold text-[#111E16]">
            {uploading ? 'Uploading photo...' : label}
          </span>
          <span className="text-xs text-[#6C8073]">JPG, PNG, WebP or AVIF • max 10 MB</span>
        </button>
      )}

      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
};
