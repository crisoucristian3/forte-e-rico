'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';
import { dataHojeISO } from '@/lib/calculos';
import {
  Flame,
  Wallet,
  GraduationCap,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Target,
  Loader2,
} from 'lucide-react';

function formatarMoeda(valor: number) {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export default function HomePage() {
  const [carregando, setCarregando] = useState(true);

  // Resumo Forte (Hoje)
  const [caloriasHoje, setCaloriasHoje] = useState(0);
  const [metaCalorica, setMetaCalorica] = useState(2000);

  // Resumo Rico (Mês Atual)
  const [receitasMes, setReceitasMes] = useState(0);
  const [despesasMes, setDespesasMes] = useState(0);

  // Resumo Estudos (Últimos 7 dias)
  const [horasEstudadas, setHorasEstudadas] = useState(0);
  const [metaHorasSemana, setMetaHorasSemana] = useState(0);
  const [taxaAcerto, setTaxaAcerto] = useState(0);
  const [totalQuestoes, setTotalQuestoes] = useState(0);

  useEffect(() => {
    const carregarResumo = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const hoje = dataHojeISO();
      const mesAtual = hoje.slice(0, 7);
      const inicioMes = `${mesAtual}-01`;
      const [ano, mes, dia] = hoje.split('-').map(Number);
      const ultimoDia = new Date(ano, mes, 0).getDate();
      const fimMes = `${mesAtual}-${String(ultimoDia).padStart(2, '0')}`;

      const seteDiasAtras = new Date(ano, mes - 1, dia);
      seteDiasAtras.setDate(seteDiasAtras.getDate() - 6);
      const inicioSemana = seteDiasAtras.toISOString().split('T')[0];

      const [perfilRes, refeicoesRes, transacoesRes, materiasRes, sessoesRes] =
        await Promise.all([
          supabase
            .from('perfis_metabolicos')
            .select('meta_calorica_diaria')
            .eq('user_id', user.id)
            .maybeSingle(),
          supabase
            .from('refeicoes')
            .select('calorias')
            .eq('user_id', user.id)
            .eq('data', hoje),
          supabase
            .from('transacoes')
            .select('tipo, valor')
            .eq('user_id', user.id)
            .gte('data', inicioMes)
            .lte('data', fimMes),
          supabase
            .from('materias_estudo')
            .select('meta_horas_semanais')
            .eq('user_id', user.id),
          supabase
            .from('sessoes_estudo')
            .select('minutos, questoes_feitas, questoes_acertadas')
            .eq('user_id', user.id)
            .gte('data', inicioSemana),
        ]);

      if (perfilRes.data?.meta_calorica_diaria) {
        setMetaCalorica(Number(perfilRes.data.meta_calorica_diaria));
      }

      if (refeicoesRes.data) {
        const somaKcal = refeicoesRes.data.reduce(
          (acc, item) => acc + Number(item.calorias),
          0
        );
        setCaloriasHoje(Math.round(somaKcal));
      }

      if (transacoesRes.data) {
        const rec = transacoesRes.data
          .filter((t) => t.tipo === 'receita')
          .reduce((acc, t) => acc + Number(t.valor), 0);
        const desp = transacoesRes.data
          .filter((t) => t.tipo === 'despesa')
          .reduce((acc, t) => acc + Number(t.valor), 0);
        setReceitasMes(rec);
        setDespesasMes(desp);
      }

      if (materiasRes.data) {
        const metaTotal = materiasRes.data.reduce(
          (acc, m) => acc + Number(m.meta_horas_semanais || 0),
          0
        );
        setMetaHorasSemana(metaTotal);
      }

      if (sessoesRes.data) {
        const mins = sessoesRes.data.reduce(
          (acc, s) => acc + Number(s.minutos || 0),
          0
        );
        const feitas = sessoesRes.data.reduce(
          (acc, s) => acc + Number(s.questoes_feitas || 0),
          0
        );
        const certas = sessoesRes.data.reduce(
          (acc, s) => acc + Number(s.questoes_acertadas || 0),
          0
        );
        setHorasEstudadas(Number((mins / 60).toFixed(1)));
        setTotalQuestoes(feitas);
        setTaxaAcerto(feitas > 0 ? Math.round((certas / feitas) * 100) : 0);
      }

      setCarregando(false);
    };

    carregarResumo();
  }, []);

  const restanteKcal = metaCalorica - caloriasHoje;
  const percentualKcal = Math.min(100, Math.round((caloriasHoje / metaCalorica) * 100));
  const saldoMes = receitasMes - despesasMes;
  const percentualEstudos =
    metaHorasSemana > 0
      ? Math.min(100, Math.round((horasEstudadas / metaHorasSemana) * 100))
      : 0;

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Visão Geral</h2>
            <p className="text-sm text-slate-500 mt-1">
              O teu resumo de saúde, finanças e estudos no Forte & Rico.
            </p>
          </div>

          {carregando ? (
            <div className="bg-white p-10 rounded-3xl border border-slate-200/80 flex items-center justify-center gap-2 text-slate-500 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
              A carregar o teu resumo...
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Cartão Resumo Forte */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center">
                        <Flame className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900">Módulo Forte</h3>
                        <p className="text-xs text-slate-500">Calorias de hoje</p>
                      </div>
                    </div>
                    <span
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold ${
                        restanteKcal >= 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {restanteKcal >= 0 ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          No alvo
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Acima
                        </>
                      )}
                    </span>
                  </div>

                  <div>
                    <p className="text-3xl font-bold text-slate-900">
                      {caloriasHoje}{' '}
                      <span className="text-base font-normal text-slate-500">
                        / {metaCalorica} kcal
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {restanteKcal >= 0
                        ? `Ainda tens ${restanteKcal} kcal disponíveis hoje.`
                        : `Ultrapassaste a meta em ${Math.abs(restanteKcal)} kcal.`}
                    </p>
                  </div>

                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        restanteKcal >= 0 ? 'bg-orange-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${percentualKcal}%` }}
                    />
                  </div>
                </div>

                <Link
                  href="/forte"
                  className="inline-flex items-center justify-between px-4 py-3 rounded-2xl bg-slate-50 hover:bg-orange-50 text-sm font-semibold text-slate-700 hover:text-orange-700 transition-colors"
                >
                  Registar refeição
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {/* Cartão Resumo Rico */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">Módulo Rico</h3>
                      <p className="text-xs text-slate-500">Saldo do mês atual</p>
                    </div>
                  </div>

                  <div>
                    <p
                      className={`text-3xl font-bold ${
                        saldoMes >= 0 ? 'text-slate-900' : 'text-rose-600'
                      }`}
                    >
                      {formatarMoeda(saldoMes)}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-2xl bg-emerald-50/70">
                      <p className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5" />
                        Receitas
                      </p>
                      <p className="text-sm font-bold text-emerald-800 mt-1">
                        {formatarMoeda(receitasMes)}
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-rose-50/70">
                      <p className="text-xs text-rose-700 font-medium flex items-center gap-1">
                        <TrendingDown className="w-3.5 h-3.5" />
                        Despesas
                      </p>
                      <p className="text-sm font-bold text-rose-800 mt-1">
                        {formatarMoeda(despesasMes)}
                      </p>
                    </div>
                  </div>
                </div>

                <Link
                  href="/rico"
                  className="inline-flex items-center justify-between px-4 py-3 rounded-2xl bg-slate-50 hover:bg-emerald-50 text-sm font-semibold text-slate-700 hover:text-emerald-700 transition-colors"
                >
                  Gerir finanças
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {/* Cartão Resumo Estudos */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900">Módulo Estudos</h3>
                        <p className="text-xs text-slate-500">Últimos 7 dias</p>
                      </div>
                    </div>
                    {totalQuestoes > 0 && (
                      <span className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700">
                        <Target className="w-3.5 h-3.5" />
                        {taxaAcerto}%
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="text-3xl font-bold text-slate-900">
                      {horasEstudadas}h{' '}
                      <span className="text-base font-normal text-slate-500">
                        / {metaHorasSemana}h
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {totalQuestoes > 0
                        ? `${totalQuestoes} questões resolvidas na semana.`
                        : 'Regista as tuas matérias e sessões de estudo.'}
                    </p>
                  </div>

                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        percentualEstudos >= 100 ? 'bg-emerald-500' : 'bg-indigo-500'
                      }`}
                      style={{ width: `${percentualEstudos}%` }}
                    />
                  </div>
                </div>

                <Link
                  href="/estudos"
                  className="inline-flex items-center justify-between px-4 py-3 rounded-2xl bg-slate-50 hover:bg-indigo-50 text-sm font-semibold text-slate-700 hover:text-indigo-700 transition-colors"
                >
                  Gerir estudos
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </AppShell>
    </AuthGuard>
  );
}
