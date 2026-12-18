'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Home,
  Settings,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'Hari Ini', icon: Home },
  { href: '/jadwal', label: 'Jadwal', icon: CalendarDays },
  { href: '/materi', label: 'Materi', icon: BookOpen },
  { href: '/kuis', label: 'Kuis', icon: ClipboardCheck },
  { href: '/progres', label: 'Progres', icon: BarChart3 },
  { href: '/pengaturan', label: 'Pengaturan', icon: Settings },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigasi Utama"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-[#0d1320]/95 backdrop-blur"
    >
      <div className="mx-auto grid max-w-2xl grid-cols-6">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition ${
                isActive
                  ? 'text-sky-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
