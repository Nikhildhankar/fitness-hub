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
    <div className="flex flex-col items-center gap-4 p-5 bg-white rounded-[28px] border-2 border-stone-900 shadow-xl">
      <div className="flex flex-wrap justify-between items-center w-full gap-2 text-xs">
        <span className="badge-skip text-[10px]">
          Device-Side Privacy Shield
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setBlurActive(!blurActive)}
            className={`px-3.5 py-1.5 rounded-full border-2 text-xs font-bold transition ${
              blurActive
                ? 'bg-rose-50 border-rose-500 text-rose-950 shadow-sm'
                : 'bg-[#FAF8F5] border-stone-200 text-stone-700 hover:border-stone-400'
            }`}
          >
            {blurActive ? '🛡️ Blur Tool Active (Tap image)' : '🛡️ Tap to Blur Face/Tattoo'}
          </button>
          {blurRegions.length > 0 && (
            <button
              type="button"
              onClick={() => setBlurRegions([])}
              className="px-3.5 py-1.5 rounded-full border-2 border-stone-200 text-stone-600 font-bold hover:border-stone-400 transition"
            >
              Clear Blurs
            </button>
          )}
        </div>
      </div>

      {/* Canvas */}
      <div className="relative max-h-[60vh] overflow-hidden rounded-2xl border-2 border-stone-900 bg-stone-950 flex items-center justify-center shadow-inner">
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
          className="px-5 py-2.5 rounded-full text-xs font-semibold text-stone-500 hover:text-stone-900 bg-[#FAF8F5] border border-stone-200 transition"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleExportClean}
          className="px-6 py-2.5 rounded-full text-xs font-bold text-white bg-[#D95338] hover:bg-[#C2432B] shadow-md transition"
        >
          Confirm & Upload Metadata-Free
        </button>
      </div>
    </div>
  );
}
export default ImageCropBlurCanvas;
