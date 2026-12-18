import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';

type FocusPhase = 'focus' | 'break';
type TimerAction = 'start' | 'pause' | 'reset' | 'next_phase';

interface FocusTimerRow {
  user_id: string;
  phase: FocusPhase;
  duration_sec: number;
  started_at: string | null;
  accumulated_sec: number;
  is_running: boolean;
  linked_block_id: string | null;
}

const DEFAULT_TIMER: Omit<FocusTimerRow, 'user_id'> = {
  phase: 'focus',
  duration_sec: 1500,
  started_at: null,
  accumulated_sec: 0,
  is_running: false,
  linked_block_id: null,
};

function getElapsed(timer: FocusTimerRow, now = Date.now()) {
  const runningSeconds =
    timer.is_running && timer.started_at
      ? Math.max(0, Math.floor((now - new Date(timer.started_at).getTime()) / 1000))
      : 0;
  return Math.min(timer.duration_sec, timer.accumulated_sec + runningSeconds);
}

async function getOwner() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAllowedOwnerEmail(user.email)) return null;
  return { supabase, user };
}

export async function GET() {
  const context = await getOwner();
  if (!context) return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });

  const { supabase, user } = context;
  const { data, error } = await supabase
    .from('focus_timers')
    .select('user_id, phase, duration_sec, started_at, accumulated_sec, is_running, linked_block_id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) {
    return NextResponse.json({ error: `Gagal memuat timer fokus: ${error.message}` }, { status: 500 });
  }
  const timer = (data ?? { user_id: user.id, ...DEFAULT_TIMER }) as FocusTimerRow;
  const elapsedSec = getElapsed(timer);
  return NextResponse.json({
    timer,
    elapsedSec,
    remainingSec: Math.max(0, timer.duration_sec - elapsedSec),
    completed: timer.is_running && elapsedSec >= timer.duration_sec,
  });
}

export async function POST(request: Request) {
  const context = await getOwner();
  if (!context) return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
  const { supabase, user } = context;

  let action: TimerAction;
  try {
    const body: unknown = await request.json();
    if (
      typeof body !== 'object' ||
      body === null ||
      !('action' in body) ||
      !['start', 'pause', 'reset', 'next_phase'].includes(String(body.action))
    ) {
      return NextResponse.json({ error: 'Aksi timer tidak valid.' }, { status: 400 });
    }
    action = body.action as TimerAction;
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const { data: existing, error: loadError } = await supabase
    .from('focus_timers')
    .select('user_id, phase, duration_sec, started_at, accumulated_sec, is_running, linked_block_id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (loadError) {
    return NextResponse.json({ error: `Gagal memuat timer fokus: ${loadError.message}` }, { status: 500 });
  }
  const current = (existing ?? { user_id: user.id, ...DEFAULT_TIMER }) as FocusTimerRow;
  const now = new Date();
  const elapsedSec = getElapsed(current, now.getTime());
  let update: Omit<FocusTimerRow, 'user_id'>;

  if (action === 'start') {
    if (current.is_running && elapsedSec < current.duration_sec) {
      return NextResponse.json({ timer: current, elapsedSec, remainingSec: current.duration_sec - elapsedSec });
    }
    update = {
      ...current,
      started_at: now.toISOString(),
      accumulated_sec: 0,
      is_running: true,
    };
  } else if (action === 'pause') {
    update = {
      ...current,
      started_at: null,
      accumulated_sec: elapsedSec,
      is_running: false,
    };
  } else if (action === 'reset') {
    update = {
      ...current,
      started_at: null,
      accumulated_sec: 0,
      is_running: false,
    };
  } else {
    const phase: FocusPhase = current.phase === 'focus' ? 'break' : 'focus';
    update = {
      phase,
      duration_sec: phase === 'focus' ? 1500 : 300,
      started_at: null,
      accumulated_sec: 0,
      is_running: false,
      linked_block_id: null,
    };
  }

  const { data: saved, error: saveError } = await supabase
    .from('focus_timers')
    .upsert({ user_id: user.id, ...update }, { onConflict: 'user_id' })
    .select('user_id, phase, duration_sec, started_at, accumulated_sec, is_running, linked_block_id')
    .single();
  if (saveError || !saved) {
    return NextResponse.json(
      { error: `Gagal menyimpan timer fokus: ${saveError?.message ?? 'data tidak tersimpan'}` },
      { status: 500 }
    );
  }
  const timer = saved as FocusTimerRow;
  const savedElapsedSec = getElapsed(timer);
  return NextResponse.json({
    timer,
    elapsedSec: savedElapsedSec,
    remainingSec: Math.max(0, timer.duration_sec - savedElapsedSec),
    completed: timer.is_running && savedElapsedSec >= timer.duration_sec,
  });
}
