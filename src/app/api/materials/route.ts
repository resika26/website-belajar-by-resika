import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedOwnerEmail(user.email)) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!isRecord(parsed)) {
      return NextResponse.json({ error: 'Isi permintaan tidak valid.' }, { status: 400 });
    }
    body = parsed;
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const topicId = typeof body.topicId === 'string' ? body.topicId : '';
  if (!topicId) {
    return NextResponse.json({ error: 'Topik tidak ditemukan.' }, { status: 400 });
  }

  let updates: Record<string, unknown>;
  if (body.action === 'complete' && typeof body.completed === 'boolean') {
    updates = {
      is_completed: body.completed,
      completed_at: body.completed ? new Date().toISOString() : null,
    };
  } else if (body.action === 'edit') {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const learningGoal =
      typeof body.learningGoal === 'string' ? body.learningGoal.trim() : '';
    const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
    const rawLinks = Array.isArray(body.sourceLinks) ? body.sourceLinks : [];

    if (!title || !learningGoal || !summary) {
      return NextResponse.json(
        { error: 'Judul, tujuan belajar, dan ringkasan tidak boleh kosong.' },
        { status: 400 }
      );
    }
    if (rawLinks.length > 10) {
      return NextResponse.json({ error: 'Maksimal 10 tautan sumber per topik.' }, { status: 400 });
    }

    const sourceLinks: Array<{ label: string; url: string }> = [];
    for (const rawLink of rawLinks) {
      if (!isRecord(rawLink)) {
        return NextResponse.json({ error: 'Format tautan sumber tidak valid.' }, { status: 400 });
      }
      const label = typeof rawLink.label === 'string' ? rawLink.label.trim() : '';
      const url = typeof rawLink.url === 'string' ? rawLink.url.trim() : '';
      if (!label || !url) {
        return NextResponse.json(
          { error: 'Nama dan alamat tautan sumber harus diisi.' },
          { status: 400 }
        );
      }
      try {
        const parsedUrl = new URL(url);
        if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
          return NextResponse.json(
            { error: 'Tautan sumber harus menggunakan HTTP atau HTTPS.' },
            { status: 400 }
          );
        }
      } catch {
        return NextResponse.json({ error: 'Alamat tautan sumber tidak valid.' }, { status: 400 });
      }
      sourceLinks.push({ label, url });
    }

    updates = {
      title,
      learning_goal: learningGoal,
      summary,
      source_links: sourceLinks,
    };
  } else {
    return NextResponse.json({ error: 'Aksi materi tidak valid.' }, { status: 400 });
  }

  const { data: topic, error } = await supabase
    .from('study_topics')
    .update(updates)
    .eq('id', topicId)
    .eq('user_id', user.id)
    .select('*')
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: `Gagal menyimpan materi: ${error.message}` },
      { status: 500 }
    );
  }
  if (!topic) {
    return NextResponse.json({ error: 'Materi tidak ditemukan.' }, { status: 404 });
  }

  return NextResponse.json({ topic });
}
