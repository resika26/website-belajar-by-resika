import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAllowedOwnerEmail(user.email)) {
    return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }
  if (
    typeof body !== 'object' ||
    body === null ||
    !('blockId' in body) ||
    typeof body.blockId !== 'string' ||
    !body.blockId
  ) {
    return NextResponse.json({ error: 'Blok jadwal tidak valid.' }, { status: 400 });
  }

  const { data: block, error: blockError } = await supabase
    .from('schedule_blocks')
    .select('id, status')
    .eq('id', body.blockId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (blockError) {
    return NextResponse.json({ error: `Gagal memeriksa jadwal: ${blockError.message}` }, { status: 500 });
  }
  if (!block) return NextResponse.json({ error: 'Blok jadwal tidak ditemukan.' }, { status: 404 });
  if (block.status !== 'pending') {
    return NextResponse.json({ error: 'Hanya kegiatan yang belum selesai dapat ditunda.' }, { status: 409 });
  }

  const scheduledFor = new Date(Date.now() + 10 * 60_000).toISOString();
  const { error } = await supabase.from('notification_logs').insert({
    user_id: user.id,
    block_id: block.id,
    scheduled_for: scheduledFor,
    status: 'snoozed',
  });
  if (error) {
    return NextResponse.json({ error: `Gagal menunda notifikasi: ${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ scheduledFor });
}
