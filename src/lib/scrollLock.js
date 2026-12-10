const activeLocks = new Set();

export function setBodyScrollLocked(lockId, locked, lenis) {
  if (typeof document === 'undefined') return;

  if (locked) {
    activeLocks.add(lockId);
  } else {
    activeLocks.delete(lockId);
  }

  const shouldLock = activeLocks.size > 0;
  document.body.style.overflow = shouldLock ? 'hidden' : '';

  if (shouldLock) {
    lenis?.stop();
  } else {
    lenis?.start();
  }
}
