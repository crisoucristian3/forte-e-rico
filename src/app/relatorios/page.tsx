'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  BookOpen,
  Flame,
  Loader2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';

type Periodo = '7d' | '30d' | 'mes';

interface RefeicaoRow {
  data: string;
  calorias: number;
  proteinas: number;
  carboidratos: number;
  gorduras: number;
}

interface FinanceiroRow {
  data: string;
  valor: number;
  tipo: 'receita' | 'despesa';
  categoria: string;
}

interface EstudoRow {
  data: string;
  duracao_min: number;
  materia: string;
  concluido: boolean;
}

const CORES_MACROS = ['#10b981', '#3b82f6', '#f59e0b'];

function formatarISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatarDiaCurto(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function calcularStreak(datasUnicas: string[], hojeISO: string): number {
  if (!datasUnicas.length || !hojeISO) return 0;
  const setDatas = new Set(datasUnicas);
  let streak = 0;
  const [y, m, d] = hojeISO.split('-').map(Number);
  const cursor = new Date(y, m - 1, d);

  // Se hoje ainda não teve atividade, começa verificando ontem
  if (!setDatas.has(formatarISO(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (setDatas.has(formatarISO(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export default function RelatoriosPage() {
  const [periodo, setPeriodo] = useState<Periodo>('7d');
  const [hojeISO, setHojeISO] = useState('');
  const [metaCalorias, setMetaCalorias] = useState(2000);
  const [carregando, setCarregando] = useState(true);

  const [refeicoes, setRefeicoes] = useState<RefeicaoRow[]>([]);
  const [financeiro, setFinanceiro] = useState<FinanceiroRow[]>([]);
  const [estudos, setEstudos] = useState<EstudoRow[]>([]);

  useEffect(() => {
    setHojeISO(formatarISO(new Date()));
    const salva = localStorage.getItem('forte_meta_calorias');
    if (salva && Number(salva) > 0) setMetaCalorias(Number(salva));
  }, []);

  const intervalo = useMemo(() => {
    if (!hojeISO) return null;
    const [y, m, d] = hojeISO.split('-').map(Number);
    const fim = new Date(y, m - 1, d);
    const inicio = new Date(y, m - 1, d);

    if (periodo === '7d') {
      inicio.setDate(fim.getDate() - 6);
    } else if (periodo === '30d') {
      inicio.setDate(fim.getDate() - 29);
    } else {
      inicio.setDate(1);
    }

    return {
      inicioISO: formatarISO(inicio),
      fimISO: formatarISO(fim),
    };
  }, [hojeISO, periodo]);

  const carregarFinanceiro = useCallback(
    async (userId: string, inicioISO: string, fimISO: string): Promise<FinanceiroRow[]> => {
      // Tenta os nomes de tabela mais comuns no módulo Rico
      const tabelas = ['transacoes', 'financas', 'despesas'];
      for (const tabela of tabelas) {
        const { data, error } = await supabase
          .from(tabela)
          .select('*')
          .eq('user_id', userId)
          .gte('data', inicioISO)
          .lte('data', fimISO);

        if (!error && data) {
          return (data as Record<string, unknown>[]).map((row) => {
            const tipoRaw = String(row.tipo || 'despesa').toLowerCase();
            const ehReceita =
              tipoRaw.includes('receita') ||
              tipoRaw.includes('entrada') ||
              tipoRaw === 'income';
            return {
              data: String(row.data || ''),
              valor: Math.abs(Number(row.valor ?? row.amount ?? 0)),
              tipo: ehReceita ? 'receita' : 'despesa',
              categoria: String(row.categoria || 'Outros'),
            };
          });
        }
      }
      return [];
    },
    []
  );

  const carregarDados = useCallback(async () => {
    if (!intervalo) return;
    setCarregando(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setCarregando(false);
      return;
    }

    const [resForte, resEstudos, dadosRico] = await Promise.all([
      supabase
        .from('refeicao_itens')
        .select('data, calorias, proteinas, carboidratos, gorduras')
        .eq('user_id', user.id)
        .gte('data', intervalo.inicioISO)
        .lte('data', intervalo.fimISO),
      supabase
        .from('estudos_agenda')
        .select('data, duracao_min, materia, concluido')
        .eq('user_id', user.id)
        .gte('data', intervalo.inicioISO)
        .lte('data', intervalo.fimISO),
      carregarFinanceiro(user.id, intervalo.inicioISO, intervalo.fimISO),
    ]);

    setRefeicoes((resForte.data as RefeicaoRow[]) || []);
    setEstudos((resEstudos.data as EstudoRow[]) || []);
    setFinanceiro(dadosRico);
    setCarregando(false);
  }, [intervalo, carregarFinanceiro]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  // --- ANALYTICS FORTE ---
  const forteStats = useMemo(() => {
    const porDia: Record<string, number> = {};
    let prot = 0;
    let carb = 0;
    let gord = 0;

    for (const r of refeicoes) {
      porDia[r.data] = (porDia[r.data] || 0) + Number(r.calorias || 0);
      prot += Number(r.proteinas || 0);
      carb += Number(r.carboidratos || 0);
      gord += Number(r.gorduras || 0);
    }

    const diasOrdenados = Object.keys(porDia).sort();
    const serieCalorias = diasOrdenados.map((dt) => ({
      dia: formatarDiaCurto(dt),
      calorias: Math.round(porDia[dt]),
    }));

    const diasRegistrados = diasOrdenados.length;
    const totalKcal = diasOrdenados.reduce((acc, dt) => acc + porDia[dt], 0);
    const mediaDiaria = diasRegistrados > 0 ? Math.round(totalKcal / diasRegistrados) : 0;
    const diasNoDeficit = diasOrdenados.filter((dt) => porDia[dt] <= metaCalorias).length;

    const macrosPie = [
      { name: 'Proteínas (g)', value: Math.round(prot) },
      { name: 'Carboidratos (g)', value: Math.round(carb) },
      { name: 'Gorduras (g)', value: Math.round(gord) },
    ].filter((m) => m.value > 0);

    return { serieCalorias, mediaDiaria, diasNoDeficit, diasRegistrados, macrosPie };
  }, [refeicoes, metaCalorias]);

  // --- ANALYTICS RICO ---
  const ricoStats = useMemo(() => {
    let receitas = 0;
    let despesas = 0;
    const porCategoria: Record<string, number> = {};

    for (const f of financeiro) {
      if (f.tipo === 'receita') {
        receitas += f.valor;
      } else {
        despesas += f.valor;
        porCategoria[f.categoria] = (porCategoria[f.categoria] || 0) + f.valor;
      }
    }

    const saldo = receitas - despesas;
    const taxaEconomia = receitas > 0 ? Math.round((saldo / receitas) * 100) : 0;

    const comparativo = [
      { nome: 'Receitas', valor: Number(receitas.toFixed(2)) },
      { nome: 'Despesas', valor: Number(despesas.toFixed(2)) },
    ];

    const rankingCategorias = Object.entries(porCategoria)
      .map(([categoria, valor]) => ({ categoria, valor: Number(valor.toFixed(2)) }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 6);

    return { receitas, despesas, saldo, taxaEconomia, comparativo, rankingCategorias };
  }, [financeiro]);

  // --- ANALYTICS ESTUDOS ---
  const estudosStats = useMemo(() => {
    const totalBlocos = estudos.length;
    const concluidos = estudos.filter((e) => e.concluido).length;
    const taxaConclusao = totalBlocos > 0 ? Math.round((concluidos / totalBlocos) * 100) : 0;

    const minutosPorMateria: Record<string, number> = {};
    const datasAtivas: string[] = [];
    let totalMinutos = 0;

    for (const e of estudos) {
      if (e.concluido) {
        const min = Number(e.duracao_min || 0);
        totalMinutos += min;
        minutosPorMateria[e.materia] = (minutosPorMateria[e.materia] || 0) + min;
        datasAtivas.push(e.data);
      }
    }

    const horasPorMateria = Object.entries(minutosPorMateria)
      .map(([materia, min]) => ({
        materia,
        horas: Number((min / 60).toFixed(1)),
      }))
      .sort((a, b) => b.horas - a.horas);

    const streak = calcularStreak(datasAtivas, hojeISO);

    return {
      totalHoras: (totalMinutos / 60).toFixed(1),
      taxaConclusao,
      concluidos,
      totalBlocos,
      streak,
      horasPorMateria,
    };
  }, [estudos, hojeISO]);

  return (
    <AuthGuard>
      <AppShell>
        <div className="max-w-6xl mx-auto space-y-8 pb-12">
          {/* Cabeçalho + Filtro de Período */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-6 h-6 text-emerald-600" />
                Relatórios &amp; Analytics
              </h1>
              <p className="text-sm text-slate-500">
                Acompanhe sua evolução em saúde, finanças e estudos em um só lugar
              </p>
            </div>

            <div className="inline-flex bg-white border border-slate-200 rounded-2xl p-1 shadow-sm self-start">
              {(
                [
                  { id: '7d', label: '7 dias' },
                  { id: '30d', label: '30 dias' },
                  { id: 'mes', label: 'Mês atual' },
                ] as { id: Periodo; label: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPeriodo(p.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                    periodo === p.id
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {carregando ? (
            <div className="flex justify-center py-20 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin" />
            </div>
          ) : (
            <>
              {/* ==================== SEÇÃO FORTE ==================== */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Flame className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-lg font-bold text-slate-800">Forte (Nutrição)</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                    <p className="text-xs text-slate-500">Média diária</p>
                    <p className="text-2xl font-bold text-slate-900">
                      {forteStats.mediaDiaria} <span className="text-sm font-normal text-slate-500">kcal</span>
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                    <p className="text-xs text-slate-500">Dias dentro da meta ({metaCalorias} kcal)</p>
                    <p className="text-2xl font-bold text-emerald-600">
                      {forteStats.diasNoDeficit} / {forteStats.diasRegistrados}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                    <p className="text-xs text-slate-500">Meta diária atual</p>
                    <p className="text-2xl font-bold text-slate-900">
                      {metaCalorias} <span className="text-sm font-normal text-slate-500">kcal</span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="lg:col-span-2 bg-white border border-slate-200 rounded-3xl p-5 shadow-xs">
                    <h3 className="text-sm font-semibold text-slate-700 mb-4">
                      Calorias consumidas vs. Meta diária
                    </h3>
                    {forteStats.serieCalorias.length === 0 ? (
                      <p className="text-xs text-slate-400 py-16 text-center">
                        Sem registros de refeições neste período.
                      </p>
                    ) : (
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={forteStats.serieCalorias}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="dia" tick={{ fontSize: 12 }} />
                            <YAxis tick={{ fontSize: 12 }} />
                            <Tooltip />
                            <ReferenceLine
                              y={metaCalorias}
                              stroke="#ef4444"
                              strokeDasharray="4 4"
                              label={{ value: 'Meta', position: 'insideTopRight', fill: '#ef4444', fontSize: 11 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="calorias"
                              name="Calorias"
                              stroke="#059669"
                              strokeWidth={2.5}
                              dot={{ r: 4 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs">
                    <h3 className="text-sm font-semibold text-slate-700 mb-4">
                      Distribuição de Macros
                    </h3>
                    {forteStats.macrosPie.length === 0 ? (
                      <p className="text-xs text-slate-400 py-16 text-center">
                        Sem dados de macronutrientes.
                      </p>
                    ) : (
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={forteStats.macrosPie}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={50}
                              outerRadius={80}
                              paddingAngle={4}
                            >
                              {forteStats.macrosPie.map((_, i) => (
                                <Cell key={i} fill={CORES_MACROS[i % CORES_MACROS.length]} />
                              ))}
                            </Pie>
                            <Tooltip />
                            <Legend wrapperStyle={{ fontSize: 12 }} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* ==================== SEÇÃO RICO ==================== */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-lg font-bold text-slate-800">Rico (Finanças)</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                    <p className="text-xs text-slate-500">Receitas no período</p>
                    <p className="text-2xl font-bold text-emerald-600">
                      {formatarMoeda(ricoStats.receitas)}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                    <p className="text-xs text-slate-500">Despesas no período</p>
                    <p className="text-2xl font-bold text-rose-600">
                      {formatarMoeda(ricoStats.despesas)}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                    <p className="text-xs text-slate-500">Taxa de economia</p>
                    <p className="text-2xl font-bold text-slate-900">
                      {ricoStats.taxaEconomia}%
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs">
                    <h3 className="text-sm font-semibold text-slate-700 mb-4">
                      Receitas vs. Despesas
                    </h3>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={ricoStats.comparativo}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="nome" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip formatter={(v) => formatarMoeda(Number(v))} />
                          <Bar dataKey="valor" radius={[10, 10, 0, 0]}>
                            <Cell fill="#10b981" />
                            <Cell fill="#f43f5e" />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs">
                    <h3 className="text-sm font-semibold text-slate-700 mb-4">
                      Ranking de categorias (Despesas)
                    </h3>
                    {ricoStats.rankingCategorias.length === 0 ? (
                      <p className="text-xs text-slate-400 py-16 text-center">
                        Nenhuma despesa registrada neste período.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {ricoStats.rankingCategorias.map((cat) => {
                          const pct =
                            ricoStats.despesas > 0
                              ? Math.round((cat.valor / ricoStats.despesas) * 100)
                              : 0;
                          return (
                            <div key={cat.categoria} className="space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className="font-medium text-slate-700">{cat.categoria}</span>
                                <span className="font-semibold text-slate-900">
                                  {formatarMoeda(cat.valor)} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-rose-500 rounded-full"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* ==================== SEÇÃO ESTUDOS ==================== */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-lg font-bold text-slate-800">Estudos (Acadêmico)</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                    <p className="text-xs text-slate-500">Horas concluídas</p>
                    <p className="text-2xl font-bold text-slate-900">
                      {estudosStats.totalHoras}h
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                    <p className="text-xs text-slate-500">Taxa de conclusão</p>
                    <p className="text-2xl font-bold text-emerald-600">
                      {estudosStats.taxaConclusao}%{' '}
                      <span className="text-xs font-normal text-slate-500">
                        ({estudosStats.concluidos}/{estudosStats.totalBlocos})
                      </span>
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5 text-amber-500" />
                      Sequência ativa (Streak)
                    </p>
                    <p className="text-2xl font-bold text-amber-600">
                      {estudosStats.streak}{' '}
                      <span className="text-sm font-normal text-slate-500">
                        {estudosStats.streak === 1 ? 'dia' : 'dias'}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs">
                  <h3 className="text-sm font-semibold text-slate-700 mb-4">
                    Horas estudadas por matéria
                  </h3>
                  {estudosStats.horasPorMateria.length === 0 ? (
                    <p className="text-xs text-slate-400 py-12 text-center">
                      Marque blocos como concluídos na Agenda de Estudos para ver o gráfico.
                    </p>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={estudosStats.horasPorMateria} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis type="number" unit="h" tick={{ fontSize: 12 }} />
                          <YAxis
                            type="category"
                            dataKey="materia"
                            width={110}
                            tick={{ fontSize: 12 }}
                          />
                          <Tooltip formatter={(v) => `${v}h`} />
                          <Bar dataKey="horas" name="Horas" fill="#059669" radius={[0, 8, 8, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </AppShell>
    </AuthGuard>
  );
}
