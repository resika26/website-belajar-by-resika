import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { getJakartaDateString } from '@/lib/timezone';
import { getReminderDate, isReminderDue } from '@/lib/push';
import { configureWebPush, getPushErrorStatus, webpush } from '@/lib/push-server';
import type { PushSubscription } from 'web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface ScheduleReminder {
  id: string;
  user_id: string;
  date: string;
  title: string;
  start_time: string;
}

interface StoredSubscription {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

function isUnauthorized(request: Request, secret: string) {
  return request.headers.get('authorization') !== `Bearer ${secret}`;
}

function responseError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function subscriptionPayload(subscription: StoredSubscription): PushSubscription {
  return {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: subscription.p256dh,
      auth: subscription.auth,
    },
  };
}

function statusCodeFromError(error: unknown) {
  return getPushErrorStatus(error);
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return responseError('CRON_SECRET belum dikonfigurasi.', 503);
  if (isUnauthorized(request, cronSecret)) return responseError('Tidak terautentikasi.', 401);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    return responseError('Konfigurasi server Supabase untuk cron belum lengkap.', 503);
  }
  if (!configureWebPush()) {
    return responseError('Konfigurasi VAPID server belum lengkap atau tidak valid.', 503);
  }

  const supabase = createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const now = new Date();
  const nowIso = now.toISOString();
  const snoozeWindowStart = new Date(now.getTime() - 3 * 60_000).toISOString();
  const today = getJakartaDateString(now);
  const blocksResult = await supabase
    .from('schedule_blocks')
    .select('id, user_id, date, title, start_time')
    .eq('date', today)
    .eq('status', 'pending');
  if (blocksResult.error) {
    return responseError(`Gagal memuat jadwal pengingat: ${blocksResult.error.message}`, 500);
  }

  const dueBlocks: ScheduleReminder[] = (blocksResult.data ?? []).filter((block) => {
    const reminder = getReminderDate(block.date, block.start_time);
    return reminder !== null && isReminderDue(reminder, now);
  });
  const snoozesResult = await supabase
      .from('notification_logs')
      .select('id, user_id, block_id, scheduled_for')
      .eq('status', 'snoozed')
      .lte('scheduled_for', nowIso)
      .gte('scheduled_for', snoozeWindowStart);
  if (snoozesResult.error) {
    return responseError(`Gagal memuat notifikasi tertunda: ${snoozesResult.error.message}`, 500);
  }

  const userIds = Array.from(
    new Set([
      ...dueBlocks.map((block) => block.user_id),
      ...(snoozesResult.data ?? []).map((snooze) => snooze.user_id),
    ])
  );
  const subscriptionsResult = userIds.length
    ? await supabase
        .from('push_subscriptions')
        .select('id, user_id, endpoint, p256dh, auth')
        .in('user_id', userIds)
    : { data: [], error: null };
  if (subscriptionsResult.error) {
    return responseError(`Gagal memuat perangkat notifikasi: ${subscriptionsResult.error.message}`, 500);
  }

  const subscriptions = (subscriptionsResult.data ?? []) as StoredSubscription[];
  const byUser = new Map<string, StoredSubscription[]>();
  for (const subscription of subscriptions) {
    const list = byUser.get(subscription.user_id) ?? [];
    list.push(subscription);
    byUser.set(subscription.user_id, list);
  }

  let sent = 0;
  let duplicates = 0;
  let failures = 0;

  async function deliver(
    logId: string,
    userId: string,
    blockId: string,
    title: string,
    isSnoozed = false
  ) {
    const targets = byUser.get(userId) ?? [];
    let deviceDeliveries = 0;
    for (const target of targets) {
      try {
        await webpush.sendNotification(
          subscriptionPayload(target),
          JSON.stringify({
            title: isSnoozed ? 'Pengingat kegiatan' : 'Kegiatan dimulai 10 menit lagi',
            body: title,
            url: '/',
            blockId,
            tag: `jadwal-${blockId}`,
          }),
          { TTL: 120, urgency: 'high' }
        );
        deviceDeliveries++;
      } catch (error) {
        const status = statusCodeFromError(error);
        if (status === 404 || status === 410) {
          const { error: deleteError } = await supabase
            .from('push_subscriptions')
            .delete()
            .eq('id', target.id)
            .eq('user_id', userId);
          if (deleteError) {
            console.error('Gagal menghapus langganan push yang kedaluwarsa:', deleteError.message);
          }
        } else {
          console.error(
            'Pengiriman push gagal:',
            error instanceof Error ? error.message : 'kesalahan tidak diketahui'
          );
        }
      }
    }

    const status = deviceDeliveries > 0 ? 'sent' : 'failed';
    const { error: updateError } = await supabase
      .from('notification_logs')
      .update({ status })
      .eq('id', logId);
    if (updateError) {
      console.error('Gagal memperbarui log notifikasi:', updateError.message);
      failures++;
      return;
    }
    if (deviceDeliveries > 0) sent++;
    else failures++;
  }

  for (const block of dueBlocks) {
    const targets = byUser.get(block.user_id) ?? [];
    if (!targets.length) continue;
    const reminder = getReminderDate(block.date, block.start_time);
    if (!reminder) continue;
    const { data: log, error } = await supabase
      .from('notification_logs')
      .insert({
        user_id: block.user_id,
        block_id: block.id,
        scheduled_for: reminder.toISOString(),
        status: 'sending',
      })
      .select('id')
      .single();
    if (error?.code === '23505') {
      duplicates++;
      continue;
    }
    if (error || !log) {
      console.error('Gagal mengklaim pengingat jadwal:', error?.message ?? 'log tidak dibuat');
      failures++;
      continue;
    }
    await deliver(log.id, block.user_id, block.id, block.title);
  }

  for (const snooze of snoozesResult.data ?? []) {
    const targets = byUser.get(snooze.user_id) ?? [];
    if (!targets.length) {
      const { error } = await supabase
        .from('notification_logs')
        .update({ status: 'failed' })
        .eq('id', snooze.id)
        .eq('status', 'snoozed');
      if (error) failures++;
      continue;
    }
    const { data: claimed, error: claimError } = await supabase
      .from('notification_logs')
      .update({ status: 'sending' })
      .eq('id', snooze.id)
      .eq('status', 'snoozed')
      .select('id')
      .maybeSingle();
    if (claimError) {
      console.error('Gagal mengklaim notifikasi tunda:', claimError.message);
      failures++;
      continue;
    }
    if (!claimed) {
      duplicates++;
      continue;
    }
    const blockResult = await supabase
      .from('schedule_blocks')
      .select('title, status')
      .eq('id', snooze.block_id)
      .eq('user_id', snooze.user_id)
      .maybeSingle();
    if (blockResult.error) {
      console.error('Gagal memuat kegiatan tunda:', blockResult.error.message);
      failures++;
      continue;
    }
    if (!blockResult.data || blockResult.data.status !== 'pending') {
      const { error } = await supabase
        .from('notification_logs')
        .update({ status: 'cancelled' })
        .eq('id', snooze.id);
      if (error) failures++;
      continue;
    }
    await deliver(claimed.id, snooze.user_id, snooze.block_id, blockResult.data.title, true);
  }

  return NextResponse.json({ sent, duplicates, failures });
}
