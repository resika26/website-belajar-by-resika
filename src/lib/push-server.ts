import { sendNotification, setVapidDetails } from 'web-push';

export function configureWebPush(): boolean {
  const subject = process.env.VAPID_SUBJECT?.trim();
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!subject || !publicKey || !privateKey) return false;
  try {
    setVapidDetails(subject, publicKey, privateKey);
    return true;
  } catch {
    return false;
  }
}

export function getPushErrorStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null || !('statusCode' in error)) return null;
  const status = error.statusCode;
  return typeof status === 'number' ? status : null;
}

export const webpush = { sendNotification };
