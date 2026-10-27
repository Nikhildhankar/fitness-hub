import React, { useState, useRef } from 'react';
import { ImageCropBlurCanvas } from './ImageCropBlurCanvas.jsx';

/**
 * Progress photo capture modal with pose silhouette guides and device privacy processing.
 * (PRD P2, P3, PROG-02)
 *
 * @param {Object} props
 * @param {boolean} props.isOpen
 * @param {string} props.weekStart - YYYY-MM-DD
 * @param {Function} props.onUploadPhoto - (blob, angle, weekStart) => Promise<void>
 * @param {Function} props.onClose - () => void
 */
export function PhotoCaptureModal({
  isOpen,
  weekStart,
  onUploadPhoto,
  onClose
}) {
  const [selectedAngle, setSelectedAngle] = useState('front');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleProcessedBlob = async (cleanBlob) => {
    setIsProcessing(true);
    try {
      await onUploadPhoto(cleanBlob, selectedAngle, weekStart);
      setSelectedFile(null);
      onClose();
    } catch (err) {
      console.error('Photo upload failed:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-capture-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
    >
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex justify-between items-center">
          <div>
            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
              Private Progress Photo
            </span>
            <h2 id="photo-capture-title" className="text-lg font-bold text-white">
              {selectedAngle.toUpperCase()} View — Week of {weekStart}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 flex-1 overflow-y-auto">
          {selectedFile ? (
            <ImageCropBlurCanvas
              imageSource={selectedFile}
              onProcessed={handleProcessedBlob}
              onCancel={() => setSelectedFile(null)}
            />
          ) : (
            <div className="space-y-6">
              {/* Angle Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Select Pose Angle
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'front', label: 'Front' },
                    { id: 'side', label: 'Side' },
                    { id: 'back', label: 'Back' }
                  ].map(angle => (
                    <button
                      key={angle.id}
                      type="button"
                      onClick={() => setSelectedAngle(angle.id)}
                      className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                        selectedAngle === angle.id
                          ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg shadow-emerald-900/30'
                          : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-750'
                      }`}
                    >
                      {angle.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Silhouette Pose Alignment Guide Box */}
              <div className="relative h-64 bg-slate-950 border-2 border-dashed border-slate-700 rounded-2xl flex flex-col items-center justify-center p-4 overflow-hidden">
                {/* SVG Silhouette Overlay */}
                <svg
                  className="w-32 h-44 text-slate-700 opacity-40 pointer-events-none mb-2"
                  viewBox="0 0 100 150"
                  fill="currentColor"
                >
                  <circle cx="50" cy="20" r="14" />
                  <path d="M30 45 Q50 38 70 45 L78 90 L62 90 L62 140 L52 140 L52 95 L48 95 L48 140 L38 140 L38 90 L22 90 Z" />
                </svg>

                <p className="text-xs text-slate-400 text-center max-w-xs font-medium">
                  {selectedAngle === 'front' && 'Stand facing forward, arms slightly out from sides, feet shoulder-width.'}
                  {selectedAngle === 'side' && 'Turn 90 degrees, keep posture upright with arms relaxed.'}
                  {selectedAngle === 'back' && 'Stand facing away, back straight, shoulders relaxed.'}
                </p>

                <div className="mt-4 flex gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-900/40 transition flex items-center gap-2"
                  >
                    📷 Take Photo / Select Image
                  </button>
                </div>
              </div>

              {/* Privacy Notice */}
              <div className="p-3.5 bg-slate-800/40 border border-slate-800 rounded-xl space-y-1.5 text-[11px] text-slate-400">
                <div className="text-slate-300 font-semibold flex items-center gap-1.5">
                  🔒 Privacy Guarantee (SECURITY S-52, S-21)
                </div>
                <p>
                  • EXIF, GPS and camera metadata are stripped on your device before transmission.
                </p>
                <p>
                  • Stored in a private, non-public bucket with signed links that strictly expire in 10 minutes.
                </p>
                <p>
                  • Progress photos never appear in emails, notifications, logs, or AI requests.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export default PhotoCaptureModal;
