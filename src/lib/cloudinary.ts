import { auth } from './firebase';

const DEFAULT_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'xivrejrq';
const DEFAULT_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'derlerg';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  width: number;
  height: number;
}

export function getOptimizedImageUrl(
  url: string,
  options: { width?: number; quality?: string; aspectCrop?: string } = {}
): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com')) {
    return url;
  }
  const parts = url.split('/upload/');
  if (parts.length !== 2) return url;
  const transforms: string[] = ['f_auto', `q_${options.quality || 'auto'}`];
  if (options.width) transforms.push(`w_${options.width}`);
  if (options.aspectCrop) transforms.push(options.aspectCrop);
  else transforms.push('c_limit');
  return `${parts[0]}/upload/${transforms.join(',')}/${parts[1]}`;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return 'Please choose a JPG, PNG, WebP, or AVIF image.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'Image size must be 10 MB or smaller.';
  }
  return null;
}

export async function uploadToCloudinary(
  file: File,
  folder = 'tosderleng/destinations'
): Promise<CloudinaryUploadResult> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  let cloudName = DEFAULT_CLOUD_NAME;
  const formData = new FormData();
  formData.append('file', file);

  // Prefer server-signed upload when running on Vercel with authenticated user
  let usedSignedUpload = false;
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (idToken) {
      const signRes = await fetch('/api/cloudinary-sign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ folder }),
      });
      if (signRes.ok) {
        const signData = (await signRes.json()) as {
          cloudName: string;
          apiKey: string;
          timestamp: number;
          folder: string;
          signature: string;
        };
        cloudName = signData.cloudName || cloudName;
        formData.append('api_key', signData.apiKey);
        formData.append('timestamp', String(signData.timestamp));
        formData.append('folder', signData.folder);
        formData.append('signature', signData.signature);
        usedSignedUpload = true;
      }
    }
  } catch {
    // Fallback to configured unsigned preset below
  }

  if (!usedSignedUpload) {
    formData.append('upload_preset', DEFAULT_UPLOAD_PRESET);
    formData.append('folder', folder);
  }

  const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!uploadRes.ok) {
    const errPayload = await uploadRes.json().catch(() => ({}));
    const msg =
      (errPayload as { error?: { message?: string } })?.error?.message ||
      'Cloudinary upload failed. Please try again.';
    throw new Error(msg);
  }

  const payload = (await uploadRes.json()) as {
    secure_url: string;
    public_id: string;
    width: number;
    height: number;
  };

  return {
    secureUrl: payload.secure_url,
    publicId: payload.public_id,
    width: payload.width,
    height: payload.height,
  };
}
