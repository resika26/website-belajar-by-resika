import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function getOwner() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAllowedOwnerEmail(user.email)) return null;
  return { supabase, user };
}

export async function POST(request: Request) {
  const context = await getOwner();
  if (!context) return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }
  if (!isRecord(body) || !isRecord(body.keys)) {
    return NextResponse.json({ error: 'Data langganan push tidak valid.' }, { status: 400 });
  }
  const endpoint = typeof body.endpoint === 'string' ? body.endpoint : '';
  const p256dh = typeof body.keys.p256dh === 'string' ? body.keys.p256dh : '';
  const auth = typeof body.keys.auth === 'string' ? body.keys.auth : '';
  let endpointUrl: URL;
  try {
    endpointUrl = new URL(endpoint);
  } catch {
    return NextResponse.json({ error: 'Endpoint notifikasi tidak valid.' }, { status: 400 });
  }
  if (
    endpointUrl.protocol !== 'https:' ||
    endpoint.length > 2048 ||
    !p256dh ||
    !auth ||
    p256dh.length > 256 ||
    auth.length > 256
  ) {
    return NextResponse.json({ error: 'Data kunci notifikasi tidak valid.' }, { status: 400 });
  }

  const { supabase, user } = context;
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: user.id,
      endpoint,
      p256dh,
      auth,
      user_agent: request.headers.get('user-agent')?.slice(0, 500) ?? '',
    },
    { onConflict: 'user_id,endpoint' }
  );
  if (error) {
    return NextResponse.json({ error: `Gagal menyimpan notifikasi: ${error.message}` }, { status: 500 });
  }
  const { error: settingsError } = await supabase
    .from('user_settings')
    .update({ push_enabled: true })
    .eq('user_id', user.id);
  if (settingsError) {
    return NextResponse.json(
      { error: `Notifikasi tersimpan, tetapi pengaturan gagal diperbarui: ${settingsError.message}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ subscribed: true });
}

export async function DELETE(request: Request) {
  const context = await getOwner();
  if (!context) return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }
  if (!isRecord(body) || typeof body.endpoint !== 'string' || !body.endpoint) {
    return NextResponse.json({ error: 'Endpoint notifikasi tidak valid.' }, { status: 400 });
  }

  const { supabase, user } = context;
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', user.id)
    .eq('endpoint', body.endpoint);
  if (error) {
    return NextResponse.json({ error: `Gagal menghapus notifikasi: ${error.message}` }, { status: 500 });
  }
  const remaining = await supabase
    .from('push_subscriptions')
    .select('id')
    .eq('user_id', user.id)
    .limit(1);
  if (remaining.error) {
    return NextResponse.json(
      { error: `Langganan dihapus, tetapi status notifikasi gagal diperiksa: ${remaining.error.message}` },
      { status: 500 }
    );
  }
  const { error: settingsError } = await supabase
    .from('user_settings')
    .update({ push_enabled: Boolean(remaining.data?.length) })
    .eq('user_id', user.id);
  if (settingsError) {
    return NextResponse.json(
      { error: `Langganan dihapus, tetapi pengaturan gagal diperbarui: ${settingsError.message}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ subscribed: false });
}
