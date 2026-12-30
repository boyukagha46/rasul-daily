/** Tactile feedback helper — safely no-ops on platforms without Vibration API */
export function triggerHaptic(kind: 'tap' | 'complete' | 'snooze' | 'delete' | 'alert' = 'tap'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    switch (kind) {
      case 'tap':
        navigator.vibrate(10);
        break;
      case 'complete':
        navigator.vibrate([16, 36, 28]);
        break;
      case 'snooze':
        navigator.vibrate([12, 24, 12]);
        break;
      case 'delete':
        navigator.vibrate(24);
        break;
      case 'alert':
        navigator.vibrate([200, 100, 200, 100, 300]);
        break;
    }
  } catch {
    // Ignore unsupported vibration exceptions
  }
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iOSUA = /iPhone|iPad|iPod/i.test(ua);
  const iPadOSDesktop = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iOSUA || iPadOSDesktop;
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  );
}

export function isIOSSafariBrowser(): boolean {
  if (!isIOSDevice() || isStandalonePWA()) return false;
  const ua = navigator.userAgent || '';
  // Exclude Chrome/Firefox/Edge iOS wrappers when detecting Safari
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
}
