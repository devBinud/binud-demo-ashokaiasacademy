import { CLOUDINARY } from '../config';

export const MAX_IMAGE_MB = 5;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Returns an error message, or '' if the file can be uploaded. */
export function validateImage(file) {
  if (!file) return 'Choose an image.';
  if (!ALLOWED_TYPES.includes(file.type)) return 'Only JPG, PNG or WEBP images are allowed.';
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return `Image must be smaller than ${MAX_IMAGE_MB} MB.`;
  return '';
}

/**
 * Uploads an image with the unsigned preset.
 * Resolves to { url, publicId, width, height } — the object saved in Firestore.
 */
export function uploadImage(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/image/upload`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };

    xhr.onload = () => {
      let res = null;
      try { res = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300 && res?.secure_url) {
        resolve({ url: res.secure_url, publicId: res.public_id, width: res.width, height: res.height });
      } else {
        reject(new Error(res?.error?.message || `Upload failed (status ${xhr.status}).`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading. Check your connection and try again.'));

    const body = new FormData();
    body.append('file', file);
    body.append('upload_preset', CLOUDINARY.uploadPreset);
    xhr.send(body);
  });
}

/**
 * Adds Cloudinary delivery settings to an image URL, e.g.
 * cldUrl(url, 'c_fill,w_800,h_450') → resized, auto format + quality.
 * The original upload is never changed.
 */
export function cldUrl(url, transform = '') {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  const t = ['f_auto', 'q_auto', transform].filter(Boolean).join(',');
  return url.replace('/upload/', `/upload/${t}/`);
}
