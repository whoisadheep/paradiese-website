import { useCallback, useState } from 'react';

/**
 * Progressive image wrapper that renders a GPU-composited skeleton shimmer
 * until the image finishes loading or is already decoded in browser cache.
 */
export default function SmartImage({
  src,
  alt = '',
  className = '',
  containerClassName = '',
  skeletonClassName = '',
  onLoad,
  onError,
  ...rest
}) {
  const [settledSrc, setSettledSrc] = useState(null);
  const isReady = settledSrc === src;

  const attachRef = useCallback(
    (node) => {
      if (node && node.complete && node.naturalWidth > 0 && settledSrc !== src) {
        setSettledSrc(src);
      }
    },
    [src, settledSrc]
  );

  const handleLoad = (e) => {
    setSettledSrc(src);
    onLoad?.(e);
  };

  const handleError = (e) => {
    setSettledSrc(src);
    onError?.(e);
  };

  return (
    <div className={`relative overflow-hidden ${containerClassName}`}>
      <div
        aria-hidden="true"
        data-testid="image-skeleton"
        className={`skeleton-shimmer absolute inset-0 pointer-events-none transition-opacity duration-300 ease-out ${
          isReady ? 'opacity-0' : 'opacity-100'
        } ${skeletonClassName}`}
      />
      <div
        className={`w-full h-full transition-opacity duration-300 ease-out ${
          isReady ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <img
          ref={attachRef}
          src={src}
          alt={alt}
          onLoad={handleLoad}
          onError={handleError}
          className={className}
          {...rest}
        />
      </div>
    </div>
  );
}
