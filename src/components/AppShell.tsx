'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LayoutDashboard, Flame, Wallet, LogOut, Sparkles, GraduationCap, BarChart3,CheckSquare } from 'lucide-react';

const LINKS = [
  { href: '/', label: 'Visão Geral', icon: LayoutDashboard },
  { href: '/forte', label: 'Forte (Calorias)', icon: Flame },
  { href: '/rico', label: 'Rico (Finanças)', icon: Wallet },
  { href: '/estudos', label: 'Estudos (Acadêmico)', icon: GraduationCap },
  { href: '/relatorios', label: 'Relatórios', icon: BarChart3 },
  { href: '/habitos', label: 'Hábitos', icon: CheckSquare },
];
  

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/login');
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#f4f7f5]">
      {/* Menu Lateral (Desktop) */}
      <aside className="hidden md:flex md:flex-col md:w-64 bg-white border-r border-slate-200/80 p-5 justify-between sticky top-0 h-screen">
        <div>
          <div className="flex items-center gap-2.5 px-2 mb-8">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 leading-tight">Forte & Rico</h1>
              <p className="text-xs text-slate-500">Saúde e Capital</p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {LINKS.map((item) => {
              const Icon = item.icon;
              const ativo = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    ativo
                      ? 'bg-emerald-50 text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${ativo ? 'text-emerald-600' : 'text-slate-400'}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-5 h-5" />
          Sair da conta
        </button>
      </aside>

      {/* Cabeçalho Mobile */}
      <header className="md:hidden sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200/80 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white">
            <Sparkles className="w-4 h-4" />
          </div>
          <span className="font-bold text-slate-900">Forte & Rico</span>
        </div>
        <button
          onClick={handleLogout}
          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50"
          title="Sair"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8 max-w-6xl w-full mx-auto">
        {children}
      </main>

      {/* Navegação Inferior (Mobile) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-20 bg-white border-t border-slate-200/80 px-2 py-2 flex justify-around items-center">
        {LINKS.map((item) => {
          const Icon = item.icon;
          const ativo = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                ativo ? 'text-emerald-600 bg-emerald-50' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label.split(' ')[0]}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
