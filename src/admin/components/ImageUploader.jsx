import { useRef, useState } from 'react';
import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { uploadImage, validateImage, cldUrl, MAX_IMAGE_MB } from '../../services/cloudinary';
import './ImageUploader.css';

/**
 * Picks an image, uploads it to Cloudinary and returns
 * { url, publicId, width, height } through onChange (null when removed).
 */
export default function ImageUploader({ value, onChange, onBusyChange, compact = false }) {
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(null); // null = idle
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  const setBusy = (busy) => onBusyChange && onBusyChange(busy);

  const handleFile = async (file) => {
    const problem = validateImage(file);
    if (problem) { setError(problem); return; }
    setError('');
    setProgress(0);
    setBusy(true);
    try {
      const image = await uploadImage(file, setProgress);
      onChange(image);
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(null);
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const openPicker = () => inputRef.current?.click();
  const uploading = progress !== null;

  return (
    <div className={`img-up${compact ? ' img-up--compact' : ''}`}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {value?.url && !uploading ? (
        <div className="img-up__preview">
          <img src={cldUrl(value.url, 'c_limit,w_900')} alt="" />
          <div className="img-up__actions">
            <button type="button" className="admin-btn-secondary" onClick={openPicker}>
              <RefreshCw size={14} strokeWidth={2} /> Replace
            </button>
            <button type="button" className="admin-btn-secondary img-up__remove" onClick={() => onChange(null)}>
              <Trash2 size={14} strokeWidth={2} /> Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={`img-up__drop${dragging ? ' is-dragging' : ''}`}
          onClick={openPicker}
          disabled={uploading}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files?.[0]); }}
        >
          {uploading ? (
            <>
              <span className="img-up__bar"><span style={{ width: `${progress}%` }} /></span>
              <span className="img-up__hint">Uploading… {progress}%</span>
            </>
          ) : (
            <>
              <ImagePlus size={26} strokeWidth={1.6} />
              <strong>Click to upload or drag an image here</strong>
              <span className="img-up__hint">JPG, PNG or WEBP · up to {MAX_IMAGE_MB} MB</span>
            </>
          )}
        </button>
      )}

      {error && <p className="img-up__error">{error}</p>}
    </div>
  );
}
