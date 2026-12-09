import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Film, ImagePlus, Sliders, Type } from 'lucide-react';
import { resolveVideoMediaUrl } from '../services/flixoStore';
import type { VideoFormat } from '../types';

type ThumbSourceMode = 'frame' | 'gallery';
type TextPosition = 'top' | 'center' | 'bottom';
type TextColor = '#FFFFFF' | '#F472B6' | '#FACC15';

interface VideoThumbnailStudioProps {
  videoSourceUrl: string | null;
  existingThumbnailUrl: string | null;
  format: VideoFormat;
  durationSeconds: number;
  onThumbnailChange: (blob: Blob | null, previewUrl: string | null) => void;
}

export function VideoThumbnailStudio({
  videoSourceUrl,
  existingThumbnailUrl,
  format,
  durationSeconds,
  onThumbnailChange,
}: VideoThumbnailStudioProps) {
  const [mode, setMode] = useState<ThumbSourceMode>(
    existingThumbnailUrl ? 'gallery' : videoSourceUrl ? 'frame' : 'gallery'
  );
  const [filmstrip, setFilmstrip] = useState<{ time: number; dataUrl: string }[]>([]);
  const [selectedTime, setSelectedTime] = useState<number>(0.5);
  const [sliderMax, setSliderMax] = useState<number>(Math.max(1, durationSeconds || 10));
  const [baseImageUrl, setBaseImageUrl] = useState<string | null>(existingThumbnailUrl);
  const [overlayText, setOverlayText] = useState('');
  const [textPos, setTextPos] = useState<TextPosition>('bottom');
  const [textColor, setTextColor] = useState<TextColor>('#FFFFFF');
  const [bakedPreview, setBakedPreview] = useState<string | null>(existingThumbnailUrl);
  const [hasModified, setHasModified] = useState<boolean>(false);
  const [resolvedVideoSrc, setResolvedVideoSrc] = useState<string | null>(
    videoSourceUrl && !videoSourceUrl.startsWith('firestore://') ? videoSourceUrl : null
  );

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewObjectUrlRef = useRef<string | null>(null);
  const onThumbnailChangeRef = useRef(onThumbnailChange);
  onThumbnailChangeRef.current = onThumbnailChange;

  useEffect(() => {
    setBaseImageUrl(existingThumbnailUrl);
    setBakedPreview(existingThumbnailUrl);
    setOverlayText('');
    setHasModified(false);
    setMode(existingThumbnailUrl ? 'gallery' : videoSourceUrl ? 'frame' : 'gallery');
  }, [existingThumbnailUrl, videoSourceUrl]);

  useEffect(() => {
    if (!videoSourceUrl) {
      setResolvedVideoSrc(null);
      return;
    }
    if (!videoSourceUrl.startsWith('firestore://')) {
      setResolvedVideoSrc(videoSourceUrl);
      return;
    }
    let cancelled = false;
    resolveVideoMediaUrl(videoSourceUrl)
      .then((url) => {
        if (!cancelled) setResolvedVideoSrc(url);
      })
      .catch(() => {
        if (!cancelled) setResolvedVideoSrc(null);
      });
    return () => {
      cancelled = true;
    };
  }, [videoSourceUrl]);

  useEffect(() => {
    return () => {
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
        previewObjectUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setSliderMax(Math.max(1, durationSeconds || 10));
  }, [durationSeconds]);

  // Extract 6 filmstrip frames across the video timeline when a video is chosen
  useEffect(() => {
    if (!resolvedVideoSrc) {
      setFilmstrip([]);
      return;
    }

    let cancelled = false;
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    video.src = resolvedVideoSrc;
    hiddenVideoRef.current = video;

    const captureAt = (time: number): Promise<string | null> =>
      new Promise((resolve) => {
        const timer = window.setTimeout(() => resolve(null), 2500);
        video.onseeked = () => {
          window.clearTimeout(timer);
          try {
            const canvas = document.createElement('canvas');
            const w = 320;
            const h = Math.max(
              180,
              Math.round((video.videoHeight / Math.max(1, video.videoWidth)) * w)
            );
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.drawImage(video, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.72));
          } catch {
            resolve(null);
          }
        };
        try {
          video.currentTime = time;
        } catch {
          window.clearTimeout(timer);
          resolve(null);
        }
      });

    video.onloadedmetadata = async () => {
      if (cancelled) return;
      const total = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5;
      setSliderMax(total);
      const count = 6;
      const frames: { time: number; dataUrl: string }[] = [];
      for (let i = 0; i < count; i++) {
        if (cancelled) break;
        const t = (total * i) / (count - 1);
        const clamped = Math.min(Math.max(0.05, t), Math.max(0.1, total - 0.1));
        const dataUrl = await captureAt(clamped);
        if (dataUrl) {
          frames.push({ time: clamped, dataUrl });
        }
      }
      if (!cancelled) {
        setFilmstrip(frames);
        if (frames.length > 0 && !existingThumbnailUrl) {
          setSelectedTime(frames[0].time);
          setBaseImageUrl(frames[0].dataUrl);
          setHasModified(true);
        }
      }
    };

    return () => {
      cancelled = true;
      hiddenVideoRef.current = null;
    };
  }, [resolvedVideoSrc, existingThumbnailUrl]);

  // Capture exact frame when user scrubs timeline slider
  const captureExactFrame = useCallback(
    (time: number) => {
      if (!resolvedVideoSrc) return;
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.preload = 'auto';
      video.muted = true;
      video.playsInline = true;
      video.src = resolvedVideoSrc;

      video.onloadedmetadata = () => {
        const clamped = Math.min(
          Math.max(0.02, time),
          Math.max(0.05, (video.duration || 1) - 0.05)
        );
        video.currentTime = clamped;
        video.onseeked = () => {
          try {
            const canvas = document.createElement('canvas');
            const targetW = 720;
            const scale =
              video.videoWidth > targetW ? targetW / video.videoWidth : 1;
            canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
            canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            setHasModified(true);
            setBaseImageUrl(canvas.toDataURL('image/jpeg', 0.88));
          } catch {
            // Ignore seek failure
          }
        };
      };
    },
    [resolvedVideoSrc]
  );

  // Bake baseImageUrl + optional overlayText onto final JPEG blob
  useEffect(() => {
    if (!baseImageUrl) {
      setBakedPreview(null);
      onThumbnailChangeRef.current(null, null);
      return;
    }

    if (!hasModified && existingThumbnailUrl && baseImageUrl === existingThumbnailUrl && !overlayText.trim()) {
      setBakedPreview(existingThumbnailUrl);
      onThumbnailChangeRef.current(null, existingThumbnailUrl);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const targetW = format === 'short' ? 720 : 1280;
      const targetH = format === 'short' ? 1280 : 720;

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Cover-fit image into exact 16:9 or 9:16 thumbnail frame
      const imgRatio = img.width / Math.max(1, img.height);
      const canvasRatio = targetW / targetH;
      let drawW = targetW;
      let drawH = targetH;
      let dx = 0;
      let dy = 0;

      if (imgRatio > canvasRatio) {
        drawH = targetH;
        drawW = targetH * imgRatio;
        dx = (targetW - drawW) / 2;
      } else {
        drawW = targetW;
        drawH = targetW / Math.max(0.01, imgRatio);
        dy = (targetH - drawH) / 2;
      }
      ctx.drawImage(img, dx, dy, drawW, drawH);

      const trimmedText = overlayText.trim();
      if (trimmedText) {
        // Subtle gradient band behind text for WCAG legibility
        const bandH = targetH * 0.28;
        const gradY =
          textPos === 'top'
            ? 0
            : textPos === 'center'
            ? targetH * 0.36
            : targetH - bandH;
        const grad = ctx.createLinearGradient(0, gradY, 0, gradY + bandH);
        grad.addColorStop(0, 'rgba(0,0,0,0.0)');
        grad.addColorStop(0.5, 'rgba(0,0,0,0.72)');
        grad.addColorStop(1, 'rgba(0,0,0,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, gradY, targetW, bandH);

        const fontSize = format === 'short' ? 58 : 64;
        ctx.font = `700 ${fontSize}px Outfit, "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Word wrap text across up to 3 lines
        const maxTextW = targetW * 0.84;
        const words = trimmedText.split(/\s+/);
        const lines: string[] = [];
        let current = '';
        for (const w of words) {
          const test = current ? `${current} ${w}` : w;
          if (ctx.measureText(test).width <= maxTextW) {
            current = test;
          } else {
            if (current) lines.push(current);
            current = w;
          }
        }
        if (current) lines.push(current);
        const finalLines = lines.slice(0, 3);
        const lineHeight = fontSize * 1.2;

        const baseY =
          textPos === 'top'
            ? targetH * 0.16
            : textPos === 'center'
            ? targetH * 0.5
            : targetH * 0.82;
        const startY = baseY - ((finalLines.length - 1) * lineHeight) / 2;

        finalLines.forEach((line, idx) => {
          const ly = startY + idx * lineHeight;
          ctx.lineWidth = 10;
          ctx.strokeStyle = 'rgba(0,0,0,0.88)';
          ctx.strokeText(line, targetW / 2, ly);
          ctx.fillStyle = textColor;
          ctx.fillText(line, targetW / 2, ly);
        });
      }

      canvas.toBlob(
        (blob) => {
          if (cancelled) return;
          if (previewObjectUrlRef.current) {
            URL.revokeObjectURL(previewObjectUrlRef.current);
            previewObjectUrlRef.current = null;
          }
          if (blob) {
            const previewUrl = URL.createObjectURL(blob);
            previewObjectUrlRef.current = previewUrl;
            setBakedPreview(previewUrl);
            onThumbnailChangeRef.current(blob, previewUrl);
          }
        },
        'image/jpeg',
        0.9
      );
    };
    img.src = baseImageUrl;

    return () => {
      cancelled = true;
    };
  }, [baseImageUrl, overlayText, textPos, textColor, format, hasModified, existingThumbnailUrl]);

  const handleGalleryPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMode('gallery');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setHasModified(true);
        setBaseImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#16161B] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
          Thumbnail ({format === 'short' ? '9:16 Short' : '16:9 Long'})
        </span>

        <div className="flex gap-1.5">
          {videoSourceUrl && (
            <button
              type="button"
              onClick={() => {
                setMode('frame');
                if (filmstrip[0]) {
                  setHasModified(true);
                  setSelectedTime(filmstrip[0].time);
                  setBaseImageUrl(filmstrip[0].dataUrl);
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                mode === 'frame'
                  ? 'bg-[#EC4899] text-white'
                  : 'bg-white/[0.06] text-zinc-300 hover:bg-white/10'
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              <span>Pick Frame</span>
            </button>
          )}

          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleGalleryPick}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
              mode === 'gallery'
                ? 'bg-[#EC4899] text-white'
                : 'bg-white/[0.06] text-zinc-300 hover:bg-white/10'
            }`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>From Gallery</span>
          </button>
        </div>
      </div>

      {/* Live Thumbnail Preview */}
      {bakedPreview && (
        <div className="flex justify-center rounded-xl bg-black/70 p-2">
          <img
            src={bakedPreview}
            alt="Thumbnail preview"
            className={
              format === 'short'
                ? 'h-48 aspect-[9/16] rounded-lg object-cover border border-white/15'
                : 'h-36 aspect-video rounded-lg object-cover border border-white/15'
            }
          />
        </div>
      )}

      {/* YouTube-style Timeline Filmstrip & Scrubber */}
      {mode === 'frame' && videoSourceUrl && (
        <div className="space-y-2">
          {filmstrip.length > 0 && (
            <div className="grid grid-cols-6 gap-1 overflow-hidden rounded-lg border border-white/10 bg-black p-0.5">
              {filmstrip.map((frame, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setSelectedTime(frame.time);
                    captureExactFrame(frame.time);
                  }}
                  className={`relative overflow-hidden rounded ${
                    Math.abs(selectedTime - frame.time) < sliderMax / 10
                      ? 'ring-2 ring-[#EC4899]'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  <img
                    src={frame.dataUrl}
                    alt={`Frame ${i + 1}`}
                    className="h-12 w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-3">
            <Sliders className="h-4 w-4 shrink-0 text-zinc-400" />
            <input
              type="range"
              min={0}
              max={sliderMax}
              step={0.1}
              value={selectedTime}
              onChange={(e) => {
                const t = Number(e.target.value);
                setSelectedTime(t);
                captureExactFrame(t);
              }}
              aria-label="Select thumbnail frame time"
              className="w-full accent-[#EC4899]"
            />
            <span className="w-12 text-right font-mono text-xs text-zinc-400 tabular-nums">
              {selectedTime.toFixed(1)}s
            </span>
          </div>
        </div>
      )}

      {/* Thumbnail-Only Text Overlay Controls */}
      <div className="space-y-2.5 border-t border-white/[0.06] pt-3">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
          <Type className="h-3.5 w-3.5 text-[#F472B6]" />
          <span>Thumbnail Text (shown on thumbnail only, not inside video)</span>
        </div>

        <input
          type="text"
          maxLength={60}
          value={overlayText}
          onChange={(e) => setOverlayText(e.target.value)}
          placeholder="Optional text on thumbnail..."
          className="w-full rounded-xl border border-white/15 bg-[#111115] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#EC4899] focus:outline-none"
        />

        {overlayText.trim() && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1">
              {(['top', 'center', 'bottom'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setTextPos(pos)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize ${
                    textPos === pos
                      ? 'bg-white text-zinc-950'
                      : 'bg-white/[0.06] text-zinc-300'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { color: '#FFFFFF' as const, label: 'White' },
                  { color: '#F472B6' as const, label: 'Pink' },
                  { color: '#FACC15' as const, label: 'Yellow' },
                ] as const
              ).map((c) => (
                <button
                  key={c.color}
                  type="button"
                  aria-label={c.label}
                  onClick={() => setTextColor(c.color)}
                  className={`h-6 w-6 rounded-full border-2 ${
                    textColor === c.color ? 'border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c.color }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
