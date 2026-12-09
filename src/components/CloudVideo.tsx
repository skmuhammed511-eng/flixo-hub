import React, { forwardRef, useEffect, useState } from 'react';
import { resolveVideoMediaUrl } from '../services/flixoStore';

interface CloudVideoProps
  extends Omit<React.VideoHTMLAttributes<HTMLVideoElement>, 'src'> {
  source: string;
  mimeType?: string;
}

export const CloudVideo = forwardRef<HTMLVideoElement, CloudVideoProps>(
  function CloudVideo({ source, mimeType, className, ...rest }, ref) {
    const [resolvedUrl, setResolvedUrl] = useState<string | null>(
      source.startsWith('firestore://') ? null : source
    );
    const [loading, setLoading] = useState(source.startsWith('firestore://'));

    useEffect(() => {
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
    }, [source, mimeType]);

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
