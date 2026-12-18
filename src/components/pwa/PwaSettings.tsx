'use client';

import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function urlBase64ToUint8Array(value: string) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index++) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

export function PwaSettings() {
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [supported, setSupported] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? '';

  useEffect(() => {
    setSupported(
      'serviceWorker' in navigator &&
        'PushManager' in window &&
        'Notification' in window
    );
    setIsIos(/iPad|iPhone|iPod/.test(navigator.userAgent));
    setIsStandalone(
      window.matchMedia('(display-mode: standalone)').matches ||
        ('standalone' in window.navigator && Boolean(window.navigator.standalone))
    );
    const handleInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handleInstall);
    void loadSubscription();
    return () => window.removeEventListener('beforeinstallprompt', handleInstall);
  }, []);

  async function loadSubscription() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      const existing = await registration.pushManager.getSubscription();
      setSubscription(existing);
      if (existing && vapidPublicKey) {
        const response = await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(existing.toJSON()),
        });
        if (!response.ok) {
          const result = (await response.json()) as { error?: string };
          setFeedback(result.error || 'Perangkat terdaftar, tetapi sinkronisasi server gagal.');
        }
      }
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Notifikasi tidak dapat diperiksa: ${error.message}`
          : 'Notifikasi tidak dapat diperiksa.'
      );
    }
  }

  async function subscribe() {
    if (!vapidPublicKey) {
      setFeedback('Kunci publik VAPID belum dikonfigurasi di environment aplikasi.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setFeedback('Izin notifikasi belum diberikan. Ubah izin situs di pengaturan browser bila ingin mengaktifkannya.');
        return;
      }
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      const created = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
      const response = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(created.toJSON()),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        await created.unsubscribe();
        setFeedback(data.error || 'Langganan notifikasi gagal disimpan.');
        return;
      }
      setSubscription(created);
      setFeedback('Notifikasi aktif di perangkat ini.');
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Notifikasi tidak dapat diaktifkan: ${error.message}`
          : 'Notifikasi tidak dapat diaktifkan.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function unsubscribe() {
    if (!subscription) return;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/push/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setFeedback(data.error || 'Langganan server tidak dapat dihapus.');
        return;
      }
      await subscription.unsubscribe();
      setSubscription(null);
      setFeedback('Notifikasi dimatikan di perangkat ini.');
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `Notifikasi tidak dapat dimatikan: ${error.message}`
          : 'Notifikasi tidak dapat dimatikan.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/push/test', { method: 'POST' });
      const data = (await response.json()) as { error?: string; delivered?: number; warning?: string | null };
      if (!response.ok) {
        setFeedback(data.error || 'Notifikasi tes gagal dikirim.');
      } else {
        setFeedback(
          data.warning
            ? `Terkirim ke ${data.delivered} perangkat; ada perangkat lain yang gagal: ${data.warning}`
            : `Notifikasi tes terkirim ke ${data.delivered} perangkat.`
        );
      }
    } catch (error) {
      setFeedback(
        error instanceof Error ? `Tes notifikasi gagal: ${error.message}` : 'Tes notifikasi gagal.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function install() {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
    } catch (error) {
      setFeedback(
        error instanceof Error ? `Pemasangan gagal: ${error.message}` : 'Pemasangan gagal.'
      );
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#111827] p-4">
      <div>
        <h2 className="text-sm font-bold text-white">Aplikasi & Notifikasi</h2>
        <p className="mt-1 text-xs text-slate-400">
          Notifikasi bukan alarm dan dapat terlambat, bergantung pada perangkat serta koneksi.
        </p>
      </div>
      {!isStandalone && (
        <div className="space-y-2 rounded-xl bg-slate-900 p-3">
          <p className="text-xs font-medium text-white">Pasang aplikasi di layar utama</p>
          {installPrompt ? (
            <button
              type="button"
              onClick={() => void install()}
              className="rounded-lg bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950"
            >
              Pasang aplikasi
            </button>
          ) : (
            <p className="text-[11px] leading-relaxed text-slate-400">
              {isIos
                ? 'Di Safari iPhone/iPad: ketuk Bagikan, lalu pilih “Tambahkan ke Layar Utama”.'
                : 'Jika browser menyediakan opsi pemasangan, buka menu browser lalu pilih “Instal aplikasi” atau “Tambahkan ke layar utama”.'}
            </p>
          )}
        </div>
      )}
      {!supported ? (
        <p className="text-xs text-amber-200">Browser ini belum mendukung Web Push. Coba browser modern atau pasang aplikasi di layar utama pada iOS.</p>
      ) : !vapidPublicKey ? (
        <p className="text-xs text-slate-400">Notifikasi belum dikonfigurasi. Admin perlu memasang kunci VAPID di environment server dan kunci publik aplikasi.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {subscription ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendTest()}
                className="rounded-lg bg-sky-400 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
              >
                Kirim tes
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void unsubscribe()}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-200 disabled:opacity-60"
              >
                Matikan di perangkat ini
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void subscribe()}
              className="rounded-lg bg-emerald-400 px-3 py-2 text-xs font-semibold text-slate-950 disabled:opacity-60"
            >
              Aktifkan notifikasi
            </button>
          )}
        </div>
      )}
      {feedback && (
        <p role="status" className="rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-xs text-slate-200">
          {feedback}
        </p>
      )}
    </section>
  );
}
