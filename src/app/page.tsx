'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  CheckSquare,
  Circle,
  Flame,
  GraduationCap,
  Loader2,
  Sparkles,
  Wallet,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';

interface BlocoHoje {
  id: string;
  hora_inicio: string;
  duracao_min: number;
  materia: string;
  titulo: string;
  tipo: string;
  concluido: boolean;
}

interface ProximaProva {
  id: string;
  data: string;
  hora_inicio: string;
  materia: string;
  titulo: string;
}

interface HabitoHoje {
  id: string;
  nome: string;
  auto_fonte: 'manual' | 'estudos' | 'financas' | 'forte';
  concluido: boolean;
  registroId?: string;
}

function formatarISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatarDataBR(iso: string): string {
  if (!iso || !iso.includes('-')) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export default function HomePage() {
  const [hojeISO, setHojeISO] = useState('');
  const [carregando, setCarregando] = useState(true);

  // Forte
  const [caloriasHoje, setCaloriasHoje] = useState(0);
  const [metaCalorica, setMetaCalorica] = useState(2000);

  // Rico
  const [receitasMes, setReceitasMes] = useState(0);
  const [despesasMes, setDespesasMes] = useState(0);
  const [aReceberTotal, setAReceberTotal] = useState(0);

  // Estudos
  const [horasEstudadasSemana, setHorasEstudadasSemana] = useState(0);
  const [metaHorasSemana, setMetaHorasSemana] = useState(0);
  const [blocosHoje, setBlocosHoje] = useState<BlocoHoje[]>([]);
  const [proximaProva, setProximaProva] = useState<ProximaProva | null>(null);

  // Hábitos de hoje
  const [habitosHoje, setHabitosHoje] = useState<HabitoHoje[]>([]);

  useEffect(() => {
    setHojeISO(formatarISO(new Date()));
  }, []);

  const carregarResumo = useCallback(async () => {
    if (!hojeISO) return;
    setCarregando(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setCarregando(false);
      return;
    }

    const [ano, mes, dia] = hojeISO.split('-').map(Number);
    const mesAtual = hojeISO.slice(0, 7);
    const inicioMes = `${mesAtual}-01`;
    const ultimoDia = new Date(ano, mes, 0).getDate();
    const fimMes = `${mesAtual}-${String(ultimoDia).padStart(2, '0')}`;

    const seteDiasAtras = new Date(ano, mes - 1, dia);
    seteDiasAtras.setDate(seteDiasAtras.getDate() - 6);
    const inicioSemana = formatarISO(seteDiasAtras);

    const [
      perfilRes,
      refeicoesRes,
      transacoesMesRes,
      transacoesHojeRes,
      estudosSemanaRes,
      blocosHojeRes,
      provaRes,
      habitosRes,
      habitoRegHojeRes,
    ] = await Promise.all([
      supabase
        .from('perfis_metabolicos')
        .select('meta_calorica_diaria')
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('refeicao_itens')
        .select('calorias')
        .eq('user_id', user.id)
        .eq('data', hojeISO),
      supabase
        .from('transacoes')
        .select('tipo, valor, status')
        .eq('user_id', user.id)
        .gte('data', inicioMes)
        .lte('data', fimMes),
      supabase
        .from('transacoes')
        .select('id')
        .eq('user_id', user.id)
        .eq('data', hojeISO)
        .limit(1),
      supabase
        .from('estudos_agenda')
        .select('duracao_min, concluido')
        .eq('user_id', user.id)
        .gte('data', inicioSemana)
        .lte('data', hojeISO),
      supabase
        .from('estudos_agenda')
        .select('id, hora_inicio, duracao_min, materia, titulo, tipo, concluido')
        .eq('user_id', user.id)
        .eq('data', hojeISO)
        .order('hora_inicio', { ascending: true }),
      supabase
        .from('estudos_agenda')
        .select('id, data, hora_inicio, materia, titulo')
        .eq('user_id', user.id)
        .eq('tipo', 'prova')
        .eq('concluido', false)
        .gte('data', hojeISO)
        .order('data', { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('habitos')
        .select('id, nome, auto_fonte')
        .eq('user_id', user.id)
        .eq('ativo', true)
        .order('created_at', { ascending: true }),
      supabase
        .from('habito_registros')
        .select('id, habito_id')
        .eq('user_id', user.id)
        .eq('data', hojeISO),
    ]);

    // Meta calórica
    const metaLocal = Number(localStorage.getItem('forte_meta_calorias'));
    if (metaLocal > 0) {
      setMetaCalorica(metaLocal);
    } else if (perfilRes.data?.meta_calorica_diaria) {
      setMetaCalorica(Number(perfilRes.data.meta_calorica_diaria));
    }

    // Calorias de hoje
    const itensForte = refeicoesRes.data || [];
    const somaKcal = itensForte.reduce((acc, item) => acc + Number(item.calorias || 0), 0);
    setCaloriasHoje(Math.round(somaKcal));

    // Finanças do mês
    let rec = 0;
    let desp = 0;
    let aRec = 0;
    for (const t of transacoesMesRes.data || []) {
      const val = Math.abs(Number(t.valor || 0));
      const tipoRaw = String(t.tipo || '').toLowerCase();
      if (t.status === 'a_receber') {
        aRec += val;
      } else if (tipoRaw.includes('receita') || tipoRaw.includes('entrada')) {
        rec += val;
      } else {
        desp += val;
      }
    }
    setReceitasMes(rec);
    setDespesasMes(desp);
    setAReceberTotal(aRec);

    // Estudos (7 dias + hoje + próxima prova)
    const semana = estudosSemanaRes.data || [];
    const minPlanejados = semana.reduce((acc, b) => acc + Number(b.duracao_min || 0), 0);
    const minConcluidos = semana
      .filter((b) => b.concluido)
      .reduce((acc, b) => acc + Number(b.duracao_min || 0), 0);

    setMetaHorasSemana(Number((minPlanejados / 60).toFixed(1)));
    setHorasEstudadasSemana(Number((minConcluidos / 60).toFixed(1)));

    const listaHoje = (blocosHojeRes.data as BlocoHoje[]) || [];
    setBlocosHoje(listaHoje);
    setProximaProva((provaRes.data as ProximaProva) || null);

    // Hábitos de hoje (manuais + automáticos)
    const temEstudoHoje = listaHoje.some((b) => b.concluido);
    const temFinancasHoje = (transacoesHojeRes.data || []).length > 0;
    const temForteHoje = itensForte.length > 0;
    const regsHoje = habitoRegHojeRes.data || [];

    const listaHabitos: HabitoHoje[] = ((habitosRes.data as HabitoHoje[]) || []).map((h) => {
      if (h.auto_fonte === 'estudos') return { ...h, concluido: temEstudoHoje };
      if (h.auto_fonte === 'financas') return { ...h, concluido: temFinancasHoje };
      if (h.auto_fonte === 'forte') return { ...h, concluido: temForteHoje };
      const reg = regsHoje.find((r) => r.habito_id === h.id);
      return { ...h, concluido: Boolean(reg), registroId: reg?.id };
    });
    setHabitosHoje(listaHabitos);

    setCarregando(false);
  }, [hojeISO]);

  useEffect(() => {
    carregarResumo();
  }, [carregarResumo]);

  async function alternarBlocoHoje(bloco: BlocoHoje) {
    const novoEstado = !bloco.concluido;
    setBlocosHoje((prev) =>
      prev.map((b) => (b.id === bloco.id ? { ...b, concluido: novoEstado } : b))
    );
    await supabase.from('estudos_agenda').update({ concluido: novoEstado }).eq('id', bloco.id);
    carregarResumo();
  }

  async function alternarHabitoManual(habito: HabitoHoje) {
    if (habito.auto_fonte !== 'manual' || !hojeISO) return;

    if (habito.concluido && habito.registroId) {
      setHabitosHoje((prev) =>
        prev.map((h) =>
          h.id === habito.id ? { ...h, concluido: false, registroId: undefined } : h
        )
      );
      await supabase.from('habito_registros').delete().eq('id', habito.registroId);
    } else {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('habito_registros')
        .insert({ user_id: user.id, habito_id: habito.id, data: hojeISO })
        .select('id')
        .single();

      if (data) {
        setHabitosHoje((prev) =>
          prev.map((h) =>
            h.id === habito.id ? { ...h, concluido: true, registroId: data.id } : h
          )
        );
      }
    }
  }

  const saldoMes = receitasMes - despesasMes;
  const pctCalorias = Math.min(100, Math.round((caloriasHoje / (metaCalorica || 1)) * 100));
  const pctEstudos =
    metaHorasSemana > 0
      ? Math.min(100, Math.round((horasEstudadasSemana / metaHorasSemana) * 100))
      : 0;
  const habitosConcluidos = habitosHoje.filter((h) => h.concluido).length;

  return (
    <AuthGuard>
      <AppShell>
        <div className="max-w-6xl mx-auto space-y-6 pb-12">
          {/* Cabeçalho */}
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Visão Geral</h1>
            <p className="text-sm text-slate-500">
              Seu resumo de saúde, finanças, estudos e hábitos · {formatarDataBR(hojeISO)}
            </p>
          </div>

          {carregando ? (
            <div className="flex justify-center py-20 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin" />
            </div>
          ) : (
            <>
              {/* 3 Cartões de Resumo */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Forte */}
                <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center">
                          <Flame className="w-5 h-5" />
                        </div>
                        <div>
                          <h2 className="text-sm font-bold text-slate-900">Módulo Forte</h2>
                          <p className="text-xs text-slate-500">Calorias de hoje</p>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                        {caloriasHoje <= metaCalorica ? 'No alvo' : 'Acima'}
                      </span>
                    </div>

                    <div>
                      <p className="text-2xl font-bold text-slate-900">
                        {caloriasHoje}{' '}
                        <span className="text-sm font-normal text-slate-500">
                          / {metaCalorica} kcal
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {caloriasHoje <= metaCalorica
                          ? `Ainda restam ${metaCalorica - caloriasHoje} kcal disponíveis hoje.`
                          : `Você passou ${caloriasHoje - metaCalorica} kcal da meta hoje.`}
                      </p>
                    </div>

                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          caloriasHoje > metaCalorica ? 'bg-rose-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${pctCalorias}%` }}
                      />
                    </div>
                  </div>

                  <Link
                    href="/forte"
                    className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 transition"
                  >
                    Registrar refeição
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                {/* Rico */}
                <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <Wallet className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">Módulo Rico</h2>
                        <p className="text-xs text-slate-500">Saldo do mês atual</p>
                      </div>
                    </div>

                    <p className="text-2xl font-bold text-slate-900">
                      {formatarMoeda(saldoMes)}
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-emerald-50/70 rounded-2xl p-2.5">
                        <p className="text-[11px] text-emerald-700 font-medium">Receitas</p>
                        <p className="text-xs font-bold text-emerald-800">
                          {formatarMoeda(receitasMes)}
                        </p>
                      </div>
                      <div className="bg-rose-50/70 rounded-2xl p-2.5">
                        <p className="text-[11px] text-rose-700 font-medium">Despesas</p>
                        <p className="text-xs font-bold text-rose-800">
                          {formatarMoeda(despesasMes)}
                        </p>
                      </div>
                    </div>

                    {aReceberTotal > 0 && (
                      <p className="text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl font-medium">
                        A receber: {formatarMoeda(aReceberTotal)}
                      </p>
                    )}
                  </div>

                  <Link
                    href="/rico"
                    className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 transition"
                  >
                    Gerenciar finanças
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                {/* Estudos */}
                <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">Módulo Estudos</h2>
                        <p className="text-xs text-slate-500">Últimos 7 dias</p>
                      </div>
                    </div>

                    <div>
                      <p className="text-2xl font-bold text-slate-900">
                        {horasEstudadasSemana}h{' '}
                        <span className="text-sm font-normal text-slate-500">
                          / {metaHorasSemana}h
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {metaHorasSemana > 0
                          ? `${pctEstudos}% do planejado concluído nos últimos 7 dias.`
                          : 'Agende seus blocos de estudo no calendário.'}
                      </p>
                    </div>

                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full transition-all"
                        style={{ width: `${pctEstudos}%` }}
                      />
                    </div>
                  </div>

                  <Link
                    href="/estudos"
                    className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 transition"
                  >
                    Gerenciar estudos
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              {/* O QUE FAZER HOJE: Hábitos de hoje + Agenda de hoje / Próxima prova */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Hábitos de hoje */}
                <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <CheckSquare className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">Hábitos de hoje</h2>
                        <p className="text-xs text-slate-500">
                          {habitosConcluidos}/{habitosHoje.length} concluídos hoje
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/habitos"
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      Ver quadro
                    </Link>
                  </div>

                  {habitosHoje.length === 0 ? (
                    <div className="text-center py-8 space-y-1">
                      <Sparkles className="w-6 h-6 text-slate-300 mx-auto" />
                      <p className="text-xs text-slate-500">
                        Nenhum hábito criado ainda.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {habitosHoje.map((habito) => {
                        const ehAuto = habito.auto_fonte !== 'manual';
                        return (
                          <button
                            key={habito.id}
                            type="button"
                            disabled={ehAuto}
                            onClick={() => alternarHabitoManual(habito)}
                            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl border text-left transition ${
                              habito.concluido
                                ? 'bg-emerald-50/60 border-emerald-200'
                                : 'bg-white border-slate-200 hover:border-emerald-300'
                            } ${ehAuto ? 'cursor-default' : ''}`}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`w-5 h-5 rounded-md flex items-center justify-center ${
                                  habito.concluido
                                    ? ehAuto
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </span>
                              <span
                                className={`text-sm font-medium ${
                                  habito.concluido ? 'line-through text-slate-400' : 'text-slate-800'
                                }`}
                              >
                                {habito.nome}
                              </span>
                            </div>

                            {ehAuto && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                                Automático
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Agenda de Estudos de Hoje + Próxima Prova */}
                <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <CalendarClock className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">Agenda de hoje</h2>
                        <p className="text-xs text-slate-500">
                          Seus blocos de estudo para {formatarDataBR(hojeISO)}
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/estudos"
                      className="text-xs font-semibold text-indigo-700 hover:underline"
                    >
                      Abrir agenda
                    </Link>
                  </div>

                  {proximaProva && (
                    <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold text-rose-700 uppercase">
                          Próxima prova · {formatarDataBR(proximaProva.data)}
                        </p>
                        <p className="text-xs font-semibold text-rose-900">
                          {proximaProva.materia}: {proximaProva.titulo}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-rose-700">
                        {proximaProva.hora_inicio}
                      </span>
                    </div>
                  )}

                  {blocosHoje.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">
                      Nenhum bloco de estudo agendado para hoje.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {blocosHoje.map((bloco) => (
                        <button
                          key={bloco.id}
                          type="button"
                          onClick={() => alternarBlocoHoje(bloco)}
                          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl border text-left transition ${
                            bloco.concluido
                              ? 'bg-slate-50 border-slate-200/70 opacity-75'
                              : 'bg-white border-slate-200 hover:border-indigo-300'
                          }`}
                        >
                          {bloco.concluido ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-300 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm font-medium truncate ${
                                bloco.concluido ? 'line-through text-slate-400' : 'text-slate-800'
                              }`}
                            >
                              {bloco.materia} — {bloco.titulo}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {bloco.hora_inicio} · {bloco.duracao_min}min
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </AppShell>
    </AuthGuard>
  );
}
