import React, { useRef, useState, useEffect } from 'react';

/**
 * Client-side canvas for cropping and privacy blurring on device.
 * Strips all device/EXIF/location metadata before upload (SECURITY Section 8.1).
 *
 * @param {Object} props
 * @param {File|string} props.imageSource - Selected image file or data/object URL
 * @param {Function} props.onProcessed - (cleanBlob) => void
 * @param {Function} props.onCancel - () => void
 */
export function ImageCropBlurCanvas({ imageSource, onProcessed, onCancel }) {
  const canvasRef = useRef(null);
  const [imgElement, setImgElement] = useState(null);
  const [blurActive, setBlurActive] = useState(false);
  const [blurRegions, setBlurRegions] = useState([]); // [{ x, y, radius }]
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (!imageSource) return;

    const img = new Image();
    const url = typeof imageSource === 'string' ? imageSource : URL.createObjectURL(imageSource);
    img.src = url;
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      setImgElement(img);
    };

    return () => {
      if (typeof imageSource !== 'string') {
        URL.revokeObjectURL(url);
      }
    };
  }, [imageSource]);

  useEffect(() => {
    if (!imgElement || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    // Constrain canvas dimensions max 1200px for device preview
    const maxDim = 1200;
    let w = imgElement.naturalWidth || imgElement.width;
    let h = imgElement.naturalHeight || imgElement.height;

    if (w > maxDim || h > maxDim) {
      if (w > h) {
        h = Math.round((h * maxDim) / w);
        w = maxDim;
      } else {
        w = Math.round((w * maxDim) / h);
        h = maxDim;
      }
    }

    canvas.width = w;
    canvas.height = h;

    // Draw main image
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(imgElement, 0, 0, w, h);

    // Apply any client-side privacy blur circles
    if (blurRegions.length > 0) {
      ctx.save();
      for (const r of blurRegions) {
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)'; // Privacy overlay shield
        ctx.fill();
      }
      ctx.restore();
    }
  }, [imgElement, blurRegions, scale]);

  const handleCanvasClick = (e) => {
    if (!blurActive || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    setBlurRegions(prev => [...prev, { x, y, radius: 40 }]);
  };

  const handleExportClean = () => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;

    // Convert canvas directly to clean blob (WebP, completely metadata-free)
    canvas.toBlob(
      (blob) => {
        if (blob) {
          onProcessed(blob);
        }
      },
      'image/webp',
      0.9
    );
  };

  return (
    <div className="flex flex-col items-center gap-4 p-4 bg-slate-900 rounded-2xl border border-slate-800">
      <div className="flex flex-wrap justify-between items-center w-full gap-2 text-xs">
        <span className="font-semibold text-slate-300">
          Device-Side Privacy Shield
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setBlurActive(!blurActive)}
            className={`px-3 py-1.5 rounded-lg border font-medium transition ${
              blurActive
                ? 'bg-rose-950/80 border-rose-500/50 text-rose-200'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            {blurActive ? '🛡️ Blur Tool Active (Tap image)' : '🛡️ Tap to Blur Face/Tattoo'}
          </button>
          {blurRegions.length > 0 && (
            <button
              type="button"
              onClick={() => setBlurRegions([])}
              className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-400 hover:text-white"
            >
              Clear Blurs
            </button>
          )}
        </div>
      </div>

      {/* Canvas */}
      <div className="relative max-h-[60vh] overflow-hidden rounded-xl border border-slate-700 bg-black flex items-center justify-center">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className={`max-h-[60vh] max-w-full object-contain ${
            blurActive ? 'cursor-crosshair' : 'cursor-default'
          }`}
        />
      </div>

      <div className="flex justify-between w-full pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white border border-slate-800"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleExportClean}
          className="px-6 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-900/40"
        >
          Confirm & Upload Metadata-Free
        </button>
      </div>
    </div>
  );
}
export default ImageCropBlurCanvas;
