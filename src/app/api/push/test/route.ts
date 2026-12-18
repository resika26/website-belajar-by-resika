import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { configureWebPush, getPushErrorStatus, webpush } from '@/lib/push-server';
import type { PushSubscription } from 'web-push';

export const runtime = 'nodejs';

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAllowedOwnerEmail(user.email)) {
    return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
  }
  if (!configureWebPush()) {
    return NextResponse.json(
      { error: 'Web Push belum dikonfigurasi. Periksa variabel VAPID di environment server.' },
      { status: 503 }
    );
  }

  const { data: subscriptions, error } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', user.id);
  if (error) {
    return NextResponse.json({ error: `Gagal memuat langganan: ${error.message}` }, { status: 500 });
  }
  if (!subscriptions?.length) {
    return NextResponse.json({ error: 'Perangkat ini belum berlangganan notifikasi.' }, { status: 409 });
  }

  let delivered = 0;
  const failures: string[] = [];
  for (const subscription of subscriptions) {
    const payload: PushSubscription = {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth },
    };
    try {
      await webpush.sendNotification(
        payload,
        JSON.stringify({
          title: 'Tes notifikasi berhasil',
          body: 'Pengingat Jadwal Belajar Fleksibel dapat diterima di perangkat ini.',
          url: '/pengaturan',
          tag: 'jadwal-utbk-test',
        }),
        { TTL: 60 }
      );
      delivered++;
    } catch (error) {
      const status = getPushErrorStatus(error);
      if (status === 404 || status === 410) {
        const { error: deleteError } = await supabase
          .from('push_subscriptions')
          .delete()
          .eq('id', subscription.id)
          .eq('user_id', user.id);
        if (deleteError) failures.push(`Langganan kedaluwarsa gagal dihapus: ${deleteError.message}`);
      } else {
        failures.push(
          error instanceof Error ? error.message : 'Pengiriman notifikasi ke perangkat gagal.'
        );
      }
    }
  }

  if (!delivered) {
    return NextResponse.json(
      { error: failures[0] || 'Notifikasi tidak terkirim ke perangkat mana pun.' },
      { status: 502 }
    );
  }
  return NextResponse.json({ delivered, warning: failures[0] ?? null });
}
