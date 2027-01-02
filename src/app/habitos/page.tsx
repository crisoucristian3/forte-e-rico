'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';

type FrequenciaTipo = 'diario' | 'semanal';
type AutoFonte = 'manual' | 'estudos' | 'financas' | 'forte';

interface Habito {
  id: string;
  nome: string;
  frequencia_tipo: FrequenciaTipo;
  meta_semanal: number;
  auto_fonte: AutoFonte;
}

interface HabitoRegistro {
  id: string;
  habito_id: string;
  data: string;
}

const FONTE_LABEL: Record<AutoFonte, { label: string; cor: string }> = {
  manual: { label: 'Manual', cor: 'bg-slate-100 text-slate-600' },
  estudos: { label: 'Auto · Estudos', cor: 'bg-indigo-50 text-indigo-700' },
  financas: { label: 'Auto · Finanças', cor: 'bg-emerald-50 text-emerald-700' },
  forte: { label: 'Auto · Forte', cor: 'bg-amber-50 text-amber-700' },
};

function formatarISO(ano: number, mesZero: number, dia: number): string {
  return `${ano}-${String(mesZero + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

// Sequência tolerante: não zera por uma única falha isolada
function calcularSequenciaTolerante(datasMarcadas: Set<string>, hojeISO: string): number {
  if (!hojeISO || datasMarcadas.size === 0) return 0;
  const [y, m, d] = hojeISO.split('-').map(Number);
  const cursor = new Date(y, m - 1, d);
  let sequencia = 0;
  let falhasSeguidas = 0;

  for (let i = 0; i < 60; i++) {
    const iso = formatarISO(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    if (datasMarcadas.has(iso)) {
      sequencia += 1;
      falhasSeguidas = 0;
    } else {
      // Ignora se hoje ainda não foi marcado, ou tolera 1 falta isolada
      falhasSeguidas += 1;
      if (i > 0 && falhasSeguidas > 1) break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return sequencia;
}

export default function HabitosPage() {
  const [hojeISO, setHojeISO] = useState('');
  const [mesVisivel, setMesVisivel] = useState<{ ano: number; mes: number } | null>(null);
  const [carregando, setCarregando] = useState(true);

  const [habitos, setHabitos] = useState<Habito[]>([]);
  const [registros, setRegistros] = useState<HabitoRegistro[]>([]);

  // Datas com atividade automática nos outros módulos
  const [autoDatas, setAutoDatas] = useState<{
    estudos: Set<string>;
    financas: Set<string>;
    forte: Set<string>;
  }>({
    estudos: new Set(),
    financas: new Set(),
    forte: new Set(),
  });

  // Modal de novo hábito
  const [modalAberto, setModalAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [frequenciaTipo, setFrequenciaTipo] = useState<FrequenciaTipo>('diario');
  const [metaSemanal, setMetaSemanal] = useState('5');
  const [autoFonte, setAutoFonte] = useState<AutoFonte>('manual');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const agora = new Date();
    setHojeISO(formatarISO(agora.getFullYear(), agora.getMonth(), agora.getDate()));
    setMesVisivel({ ano: agora.getFullYear(), mes: agora.getMonth() });
  }, []);

  const diasNoMes = useMemo(() => {
    if (!mesVisivel) return [];
    const total = new Date(mesVisivel.ano, mesVisivel.mes + 1, 0).getDate();
    return Array.from({ length: total }, (_, idx) => {
      const dia = idx + 1;
      return { dia, iso: formatarISO(mesVisivel.ano, mesVisivel.mes, dia) };
    });
  }, [mesVisivel]);

  const tituloMes = useMemo(() => {
    if (!mesVisivel) return '';
    return new Date(mesVisivel.ano, mesVisivel.mes, 1).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
  }, [mesVisivel]);

  const carregarDados = useCallback(async () => {
    if (!mesVisivel) return;
    setCarregando(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setCarregando(false);
      return;
    }

    const inicioMes = formatarISO(mesVisivel.ano, mesVisivel.mes, 1);
    const ultimoDia = new Date(mesVisivel.ano, mesVisivel.mes + 1, 0).getDate();
    const fimMes = formatarISO(mesVisivel.ano, mesVisivel.mes, ultimoDia);

    const [resHabitos, resRegistros, resEstudos, resFinancas, resForte] = await Promise.all([
      supabase
        .from('habitos')
        .select('*')
        .eq('user_id', user.id)
        .eq('ativo', true)
        .order('created_at', { ascending: true }),
      supabase
        .from('habito_registros')
        .select('*')
        .eq('user_id', user.id)
        .gte('data', inicioMes)
        .lte('data', fimMes),
      supabase
        .from('estudos_agenda')
        .select('data')
        .eq('user_id', user.id)
        .eq('concluido', true)
        .gte('data', inicioMes)
        .lte('data', fimMes),
      supabase
        .from('transacoes')
        .select('data')
        .eq('user_id', user.id)
        .gte('data', inicioMes)
        .lte('data', fimMes),
      supabase
        .from('refeicao_itens')
        .select('data')
        .eq('user_id', user.id)
        .gte('data', inicioMes)
        .lte('data', fimMes),
    ]);

    setHabitos((resHabitos.data as Habito[]) || []);
    setRegistros((resRegistros.data as HabitoRegistro[]) || []);
    setAutoDatas({
      estudos: new Set((resEstudos.data || []).map((r: { data: string }) => r.data)),
      financas: new Set((resFinancas.data || []).map((r: { data: string }) => r.data)),
      forte: new Set((resForte.data || []).map((r: { data: string }) => r.data)),
    });

    setCarregando(false);
  }, [mesVisivel]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  function mudarMes(delta: number) {
    if (!mesVisivel) return;
    const nova = new Date(mesVisivel.ano, mesVisivel.mes + delta, 1);
    setMesVisivel({ ano: nova.getFullYear(), mes: nova.getMonth() });
  }

  function estaMarcado(habito: Habito, iso: string): boolean {
    if (habito.auto_fonte === 'estudos') return autoDatas.estudos.has(iso);
    if (habito.auto_fonte === 'financas') return autoDatas.financas.has(iso);
    if (habito.auto_fonte === 'forte') return autoDatas.forte.has(iso);
    return registros.some((r) => r.habito_id === habito.id && r.data === iso);
  }

  async function alternarDia(habito: Habito, iso: string) {
    if (habito.auto_fonte !== 'manual') return; // Automáticos vêm dos outros módulos

    const existente = registros.find((r) => r.habito_id === habito.id && r.data === iso);
    if (existente) {
      setRegistros((prev) => prev.filter((r) => r.id !== existente.id));
      await supabase.from('habito_registros').delete().eq('id', existente.id);
    } else {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('habito_registros')
        .insert({ user_id: user.id, habito_id: habito.id, data: iso })
        .select()
        .single();

      if (data) {
        setRegistros((prev) => [...prev, data as HabitoRegistro]);
      }
    }
  }

  async function salvarHabito(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    setSalvando(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSalvando(false);
      return;
    }

    const meta = frequenciaTipo === 'diario' ? 7 : Math.min(7, Math.max(1, Number(metaSemanal) || 3));

    const { error } = await supabase.from('habitos').insert({
      user_id: user.id,
      nome: nome.trim(),
      frequencia_tipo: frequenciaTipo,
      meta_semanal: meta,
      auto_fonte: autoFonte,
    });

    setSalvando(false);
    if (!error) {
      setModalAberto(false);
      setNome('');
      setFrequenciaTipo('diario');
      setMetaSemanal('5');
      setAutoFonte('manual');
      carregarDados();
    }
  }

  async function excluirHabito(id: string) {
    setHabitos((prev) => prev.filter((h) => h.id !== id));
    await supabase.from('habitos').delete().eq('id', id);
  }

  function calcularMetricasHabito(habito: Habito) {
    const datasMarcadas = new Set<string>();
    for (const d of diasNoMes) {
      if (estaMarcado(habito, d.iso)) datasMarcadas.add(d.iso);
    }

    // Conta dias decorridos no mês (até hoje se for o mês atual, ou o mês inteiro se for passado)
    const diasDecorridos = diasNoMes.filter((d) => !hojeISO || d.iso <= hojeISO).length || 1;
    const metaProporcional =
      habito.frequencia_tipo === 'diario'
        ? diasDecorridos
        : Math.max(1, Math.round((diasDecorridos / 7) * habito.meta_semanal));

    const porcentagem = Math.min(100, Math.round((datasMarcadas.size / metaProporcional) * 100));
    const sequencia = calcularSequenciaTolerante(datasMarcadas, hojeISO);

    return { total: datasMarcadas.size, porcentagem, sequencia };
  }

  return (
    <AuthGuard>
      <AppShell>
        <div className="max-w-7xl mx-auto space-y-6 pb-12">
          {/* Cabeçalho */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Quadro de Hábitos</h1>
              <p className="text-sm text-slate-500">
                Marque seus hábitos com 1 clique ou conecte hábitos automáticos aos seus módulos
              </p>
            </div>

            <div className="flex items-center gap-3 self-start">
              <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-2xl p-1 shadow-xs">
                <button
                  onClick={() => mudarMes(-1)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
                  aria-label="Mês anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 text-xs font-bold text-slate-700 capitalize min-w-[120px] text-center">
                  {tituloMes}
                </span>
                <button
                  onClick={() => mudarMes(1)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
                  aria-label="Próximo mês"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                onClick={() => setModalAberto(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition shadow-xs"
              >
                <Plus className="w-4 h-4" />
                Novo hábito
              </button>
            </div>
          </div>

          {/* Grade Mensal */}
          <div className="bg-white border border-slate-200 rounded-3xl shadow-xs overflow-hidden">
            {carregando ? (
              <div className="flex justify-center py-16 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : habitos.length === 0 ? (
              <div className="text-center py-16 px-4 space-y-2">
                <Sparkles className="w-8 h-8 text-emerald-500 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  Nenhum hábito cadastrado ainda
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Crie hábitos manuais (ex.: Ler 20 min, Beber 2L de água) ou automáticos ligados a Estudos, Finanças e Forte.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70">
                      <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600 min-w-[220px]">
                        Hábito
                      </th>
                      {diasNoMes.map((d) => {
                        const ehHoje = d.iso === hojeISO;
                        return (
                          <th
                            key={d.iso}
                            className={`px-1 py-2 text-center text-[11px] font-semibold min-w-[30px] ${
                              ehHoje ? 'bg-emerald-100 text-emerald-800 rounded-t-lg' : 'text-slate-400'
                            }`}
                          >
                            {String(d.dia).padStart(2, '0')}
                          </th>
                        );
                      })}
                      <th className="px-3 py-3 text-center text-xs font-semibold text-slate-600 min-w-[90px]">
                        Mês
                      </th>
                      <th className="px-3 py-3 text-center text-xs font-semibold text-slate-600 min-w-[80px]">
                        Seq.
                      </th>
                      <th className="px-2 py-3 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {habitos.map((habito) => {
                      const badge = FONTE_LABEL[habito.auto_fonte];
                      const metricas = calcularMetricasHabito(habito);
                      const ehAuto = habito.auto_fonte !== 'manual';

                      return (
                        <tr key={habito.id} className="hover:bg-slate-50/50 transition">
                          <td className="sticky left-0 z-10 bg-white px-4 py-3 border-r border-slate-100">
                            <p className="text-sm font-semibold text-slate-800">{habito.nome}</p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${badge.cor}`}>
                                {badge.label}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {habito.frequencia_tipo === 'diario'
                                  ? 'Todo dia'
                                  : `${habito.meta_semanal}x / semana`}
                              </span>
                            </div>
                          </td>

                          {diasNoMes.map((d) => {
                            const marcado = estaMarcado(habito, d.iso);
                            const ehHoje = d.iso === hojeISO;
                            return (
                              <td
                                key={d.iso}
                                className={`px-0.5 py-2 text-center ${ehHoje ? 'bg-emerald-50/50' : ''}`}
                              >
                                <button
                                  type="button"
                                  disabled={ehAuto}
                                  onClick={() => alternarDia(habito, d.iso)}
                                  title={
                                    ehAuto
                                      ? 'Marcado automaticamente pelo módulo'
                                      : `Marcar dia ${d.dia}`
                                  }
                                  className={`w-6 h-6 rounded-lg inline-flex items-center justify-center transition ${
                                    marcado
                                      ? ehAuto
                                        ? 'bg-indigo-600 text-white'
                                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                      : ehAuto
                                      ? 'bg-slate-100 text-transparent cursor-default'
                                      : 'bg-slate-100 hover:bg-emerald-100 text-transparent'
                                  }`}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            );
                          })}

                          <td className="px-3 py-2 text-center">
                            <span className="text-xs font-bold text-emerald-700">
                              {metricas.porcentagem}%
                            </span>
                          </td>

                          <td className="px-3 py-2 text-center">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                              <Flame className="w-3.5 h-3.5" />
                              {metricas.sequencia}d
                            </span>
                          </td>

                          <td className="px-2 py-2 text-center">
                            <button
                              onClick={() => excluirHabito(habito.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                              aria-label="Excluir hábito"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Modal Novo Hábito */}
        {modalAberto && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-md shadow-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">Novo hábito</h3>
                <button
                  onClick={() => setModalAberto(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={salvarHabito} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nome do hábito
                  </label>
                  <input
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex.: Estudar, Registrar gastos, Treinar..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Marcação automática (integração)
                  </label>
                  <select
                    value={autoFonte}
                    onChange={(e) => setAutoFonte(e.target.value as AutoFonte)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="manual">Manual (eu marco com 1 clique)</option>
                    <option value="estudos">Automático · Ao concluir bloco em Estudos</option>
                    <option value="financas">Automático · Ao registrar lançamento em Finanças</option>
                    <option value="forte">Automático · Ao registrar refeição no Forte</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Frequência
                    </label>
                    <select
                      value={frequenciaTipo}
                      onChange={(e) => setFrequenciaTipo(e.target.value as FrequenciaTipo)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                    >
                      <option value="diario">Todo dia</option>
                      <option value="semanal">X vezes por semana</option>
                    </select>
                  </div>

                  {frequenciaTipo === 'semanal' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Vezes por semana
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={7}
                        value={metaSemanal}
                        onChange={(e) => setMetaSemanal(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full py-2.5 rounded-2xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition inline-flex items-center justify-center gap-2 mt-2"
                >
                  {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
                  Criar hábito
                </button>
              </form>
            </div>
          </div>
        )}
      </AppShell>
    </AuthGuard>
  );
}
