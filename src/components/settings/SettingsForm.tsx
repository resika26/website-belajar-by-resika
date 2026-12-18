'use client';

import { useState } from 'react';
import { LogOut, Plus, Save, Settings, Trash2 } from 'lucide-react';
import { MODE_LABELS } from '@/lib/schedule';
import type { ModeRange, StudyMode, UserSettings } from '@/types/database';

interface SettingsFormProps {
  userEmail: string;
  initialSettings: UserSettings;
}

export function SettingsForm({ userEmail, initialSettings }: SettingsFormProps) {
  const [activeMode, setActiveMode] = useState<StudyMode>(initialSettings.active_mode);
  const [autoModeEnabled, setAutoModeEnabled] = useState<boolean>(
    initialSettings.auto_mode_enabled
  );
  const [semester2Start, setSemester2Start] = useState<string>(
    initialSettings.semester2_start_date ?? ''
  );
  const [modeRanges, setModeRanges] = useState<ModeRange[]>(
    Array.isArray(initialSettings.mode_ranges) ? initialSettings.mode_ranges : []
  );
  const [sportBranch, setSportBranch] = useState<string>(initialSettings.sport_branch);
  const [programStart, setProgramStart] = useState<string>(
    initialSettings.program_start_date
  );
  const [regStart, setRegStart] = useState<string>(initialSettings.utbk_reg_start);
  const [regEnd, setRegEnd] = useState<string>(initialSettings.utbk_reg_end);
  const [examStart, setExamStart] = useState<string>(initialSettings.utbk_exam_start);
  const [examEnd, setExamEnd] = useState<string>(initialSettings.utbk_exam_end);

  // State tambah rentang tanggal mode baru
  const [newRangeMode, setNewRangeMode] = useState<StudyMode>('sekolah');
  const [newRangeStart, setNewRangeStart] = useState('');
  const [newRangeEnd, setNewRangeEnd] = useState('');
  const [newRangeLabel, setNewRangeLabel] = useState('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  function handleAddRange() {
    if (!newRangeStart || !newRangeEnd || newRangeEnd < newRangeStart) {
      setFeedback('Pastikan tanggal mulai dan selesai rentang mode valid.');
      return;
    }
    const item: ModeRange = {
      id: `${newRangeMode}_${newRangeStart}_${Date.now()}`,
      mode: newRangeMode,
      start_date: newRangeStart,
      end_date: newRangeEnd,
      label: newRangeLabel.trim() || MODE_LABELS[newRangeMode],
    };
    setModeRanges((prev) => [...prev, item]);
    setNewRangeStart('');
    setNewRangeEnd('');
    setNewRangeLabel('');
    setFeedback('Rentang ditambahkan. Klik "Simpan Pengaturan" untuk menerapkan.');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          active_mode: activeMode,
          auto_mode_enabled: autoModeEnabled,
          mode_ranges: modeRanges,
          semester2_start_date: semester2Start || null,
          sport_branch: sportBranch,
          program_start_date: programStart,
          utbk_reg_start: regStart,
          utbk_reg_end: regEnd,
          utbk_exam_start: examStart,
          utbk_exam_end: examEnd,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || 'Gagal menyimpan pengaturan.');
        return;
      }
      setFeedback('Pengaturan berhasil disimpan dan jadwal hari ini diperbarui.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="space-y-4 pt-2">
      <header className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <div>
          <h1 className="text-xl font-bold text-white">Pengaturan</h1>
          <p className="text-xs text-slate-400">Akun tunggal: {userEmail}</p>
        </div>
        <Settings className="h-5 w-5 text-sky-400" />
      </header>

      {feedback && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">
          {feedback}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Mode & Pergantian Otomatis */}
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
          <h2 className="text-sm font-bold text-white">Mode Belajar & Semester 2</h2>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Mode Bawaan Saat Ini
            </label>
            <select
              value={activeMode}
              onChange={(e) => setActiveMode(e.target.value as StudyMode)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            >
              <option value="libur">Mode Libur</option>
              <option value="sekolah">Mode Sekolah</option>
              <option value="ujian_sekolah">Mode Ujian Sekolah</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={autoModeEnabled}
              onChange={(e) => setAutoModeEnabled(e.target.checked)}
              className="rounded border-slate-600 bg-slate-900"
            />
            Ganti mode otomatis sesuai rentang tanggal di bawah
          </label>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Tanggal Masuk Semester 2 (otomatis pindah dari Libur ke Sekolah)
            </label>
            <input
              type="date"
              value={semester2Start}
              onChange={(e) => setSemester2Start(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-3">
            <p className="text-xs font-semibold text-slate-300">
              Rentang Tanggal Mode Khusus (Libur / Sekolah / Ujian)
            </p>
            {modeRanges.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">
                    {r.label || MODE_LABELS[r.mode]} ({MODE_LABELS[r.mode]})
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {r.start_date} s.d. {r.end_date}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setModeRanges((prev) => prev.filter((item) => item.id !== r.id))
                  }
                  className="rounded-lg p-1.5 text-rose-300 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <select
                value={newRangeMode}
                onChange={(e) => setNewRangeMode(e.target.value as StudyMode)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white"
              >
                <option value="libur">Libur</option>
                <option value="sekolah">Sekolah</option>
                <option value="ujian_sekolah">Ujian Sekolah</option>
              </select>
              <input
                type="text"
                placeholder="Label (misal: PTS / PAS)"
                value={newRangeLabel}
                onChange={(e) => setNewRangeLabel(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white"
              />
              <input
                type="date"
                value={newRangeStart}
                onChange={(e) => setNewRangeStart(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white"
              />
              <input
                type="date"
                value={newRangeEnd}
                onChange={(e) => setNewRangeEnd(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white"
              />
            </div>
            <button
              type="button"
              onClick={handleAddRange}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah Rentang Tanggal
            </button>
          </div>
        </section>

        {/* Olahraga & Tanggal Target UTBK */}
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
          <h2 className="text-sm font-bold text-white">Olahraga & Target UTBK 2027</h2>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Cabang Olahraga Pilihan
            </label>
            <input
              type="text"
              value={sportBranch}
              onChange={(e) => setSportBranch(e.target.value)}
              placeholder="Contoh: Badminton, Basket, Futsal, Lari"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Mulai Program 17 Minggu
            </label>
            <input
              type="date"
              value={programStart}
              onChange={(e) => setProgramStart(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Daftar UTBK Mulai
              </label>
              <input
                type="date"
                value={regStart}
                onChange={(e) => setRegStart(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Daftar UTBK Selesai
              </label>
              <input
                type="date"
                value={regEnd}
                onChange={(e) => setRegEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Tes UTBK Mulai
              </label>
              <input
                type="date"
                value={examStart}
                onChange={(e) => setExamStart(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Tes UTBK Selesai
              </label>
              <input
                type="date"
                value={examEnd}
                onChange={(e) => setExamEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </form>

      <form action="/api/auth/logout" method="post">
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
        >
          <LogOut className="h-4 w-4" /> Keluar dari Akun
        </button>
      </form>
    </main>
  );
}
