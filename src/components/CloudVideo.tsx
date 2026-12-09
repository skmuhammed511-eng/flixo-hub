import React, { forwardRef, useEffect, useState } from 'react';
import { resolveVideoMediaUrl } from '../services/flixoStore';
import { extractYouTubeId } from '../utils/format';

interface CloudVideoProps
  extends Omit<React.VideoHTMLAttributes<HTMLVideoElement>, 'src'> {
  source: string;
  mimeType?: string;
}

export const CloudVideo = forwardRef<HTMLVideoElement, CloudVideoProps>(
  function CloudVideo({ source, mimeType, className, title, ...rest }, ref) {
    const youtubeId = extractYouTubeId(source);
    const [resolvedUrl, setResolvedUrl] = useState<string | null>(
      source.startsWith('firestore://') ? null : source
    );
    const [loading, setLoading] = useState(source.startsWith('firestore://'));

    useEffect(() => {
      if (youtubeId) {
        setResolvedUrl(null);
        setLoading(false);
        return;
      }
      if (!source.startsWith('firestore://')) {
        setResolvedUrl(source);
        setLoading(false);
        return;
      }

      let cancelled = false;
      setLoading(true);
      resolveVideoMediaUrl(source, mimeType)
        .then((url) => {
          if (!cancelled) {
            setResolvedUrl(url);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setLoading(false);
          }
        });

      return () => {
        cancelled = true;
      };
    }, [source, mimeType, youtubeId]);

    if (youtubeId) {
      return (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&playsinline=1`}
          title={title || 'Video player'}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className={`border-0 ${className || 'aspect-video w-full'}`}
        />
      );
    }

    if (!resolvedUrl) {
      return (
        <div
          className={`flex items-center justify-center bg-black text-xs text-zinc-400 ${className || ''}`}
        >
          {loading ? 'Loading video...' : 'Video unavailable'}
        </div>
      );
    }

    return <video ref={ref} src={resolvedUrl} className={className} {...rest} />;
  }
);
