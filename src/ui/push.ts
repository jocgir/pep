// This device's push subscription (Web Push), for reminders: whether the browser can receive them, the subscription
// it has, and turning it off (the « Reminders » page, signing out). The page itself is reminders.ts.
import { api } from './api.ts';

/** The browser can receive Web Push. On iPhone and iPad, only once Pep is on the home screen (iOS 16.4+). */
export const pushSupported = (): boolean => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/** An iPhone or an iPad (iPadOS says it is a Mac, with a touch screen). */
export const isIos = (): boolean =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Pep runs from the home screen (an installed app), not in a browser tab. */
export const standalone = (): boolean =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** The service worker, when it is ready within a few seconds (it may fail to register: a private window…). */
export async function worker(): Promise<ServiceWorkerRegistration | null> {
  if (!pushSupported()) return null;
  return Promise.race([navigator.serviceWorker.ready, new Promise<null>(r => setTimeout(() => r(null), 5000))]);
}
/** This device's subscription, if it has one. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  // Without waiting for the service worker: none registered means no subscription.
  if (!pushSupported()) return null;
  try {
    return (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
}
/** Turns reminders off on this device: the server forgets it, and the browser drops its subscription. */
export async function pushOff(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await api('POST', '/reminders/off', { endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe().catch(() => false);
}
