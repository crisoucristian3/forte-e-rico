'use client';

import { useEffect, useState, useMemo } from 'react';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';
import { dataHojeISO } from '@/lib/calculos';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Trash2,
  Lightbulb,
  PiggyBank,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from 'recharts';

interface Transacao {
  id: string;
  data: string;
  tipo: 'receita' | 'despesa';
  categoria: string;
  descricao: string;
  valor: number;
}

const CATEGORIAS_DESPESA = [
  'Alimentação',
  'Moradia',
  'Transporte',
  'Saúde',
  'Lazer',
  'Educação',
  'Assinaturas',
  'Outros',
];

const CATEGORIAS_RECEITA = ['Salário', 'Freelance', 'Investimentos', 'Extra', 'Outros'];

const CORES_GRAFICO = [
  '#10b981',
  '#f97316',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#eab308',
  '#14b8a6',
  '#64748b',
];

function formatarMoeda(valor: number) {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export default function RicoPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [mesSelecionado, setMesSelecionado] = useState('');
  const [dataTransacao, setDataTransacao] = useState('');

  // Formulário
  const [tipo, setTipo] = useState<'receita' | 'despesa'>('despesa');
  const [categoria, setCategoria] = useState('Alimentação');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Lista
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);

  const carregarTransacoes = async (uid: string, mes: string) => {
    if (!mes) return;
    const inicio = `${mes}-01`;
    const [ano, m] = mes.split('-').map(Number);
    const ultimoDia = new Date(ano, m, 0).getDate();
    const fim = `${mes}-${String(ultimoDia).padStart(2, '0')}`;

    const { data } = await supabase
      .from('transacoes')
      .select('*')
      .eq('user_id', uid)
      .gte('data', inicio)
      .lte('data', fim)
      .order('data', { ascending: false })
      .order('created_at', { ascending: false });

    if (data) setTransacoes(data);
  };

  useEffect(() => {
    const hoje = dataHojeISO();
    const mesAtual = hoje.slice(0, 7);
    setDataTransacao(hoje);
    setMesSelecionado(mesAtual);

    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserId(data.user.id);
        carregarTransacoes(data.user.id, mesAtual);
      }
    });
  }, []);

  useEffect(() => {
    if (userId && mesSelecionado) {
      carregarTransacoes(userId, mesSelecionado);
    }
  }, [userId, mesSelecionado]);

  const handleTrocarTipo = (novoTipo: 'receita' | 'despesa') => {
    setTipo(novoTipo);
    setCategoria(novoTipo === 'despesa' ? CATEGORIAS_DESPESA[0] : CATEGORIAS_RECEITA[0]);
  };

  const adicionarTransacao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !descricao.trim() || !valor) return;
    setSalvando(true);

    const { error } = await supabase.from('transacoes').insert({
      user_id: userId,
      data: dataTransacao,
      tipo,
      categoria,
      descricao: descricao.trim(),
      valor: parseFloat(valor),
    });

    if (!error) {
      setDescricao('');
      setValor('');
      await carregarTransacoes(userId, mesSelecionado);
    }
    setSalvando(false);
  };

  const removerTransacao = async (id: string) => {
    if (!userId) return;
    await supabase.from('transacoes').delete().eq('id', id);
    await carregarTransacoes(userId, mesSelecionado);
  };

  const { totalReceitas, totalDespesas, saldo } = useMemo(() => {
    const receitas = transacoes
      .filter((t) => t.tipo === 'receita')
      .reduce((acc, t) => acc + Number(t.valor), 0);
    const despesas = transacoes
      .filter((t) => t.tipo === 'despesa')
      .reduce((acc, t) => acc + Number(t.valor), 0);
    return {
      totalReceitas: receitas,
      totalDespesas: despesas,
      saldo: receitas - despesas,
    };
  }, [transacoes]);

  const dadosGrafico = useMemo(() => {
    const mapa: Record<string, number> = {};
    transacoes
      .filter((t) => t.tipo === 'despesa')
      .forEach((t) => {
        mapa[t.categoria] = (mapa[t.categoria] || 0) + Number(t.valor);
      });
    return Object.entries(mapa)
      .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
      .sort((a, b) => b.value - a.value);
  }, [transacoes]);

  const dicaFinanceira = useMemo(() => {
    if (transacoes.length === 0) {
      return 'Regista as tuas primeiras receitas e despesas deste mês para receberes uma análise personalizada.';
    }
    if (saldo < 0) {
      return `Atenção: as tuas despesas ultrapassaram as receitas em ${formatarMoeda(Math.abs(saldo))}. Revê a categoria "${dadosGrafico[0]?.name || 'principal'}" para recuperar o equilíbrio.`;
    }
    if (totalReceitas > 0) {
      const taxaPoupanca = Math.round((saldo / totalReceitas) * 100);
      if (taxaPoupanca >= 20) {
        return `Excelente disciplina! Estás a poupar ${taxaPoupanca}% da tua receita este mês (${formatarMoeda(saldo)}).`;
      }
      return `Estás no azul com ${formatarMoeda(saldo)} de saldo (${taxaPoupanca}% da receita). Tenta aproximar-te dos 20% reduzindo gastos em "${dadosGrafico[0]?.name || 'Lazer'}".`;
    }
    return `Total de despesas registadas: ${formatarMoeda(totalDespesas)}. Regista também as tuas receitas para acompanhar o saldo real.`;
  }, [transacoes.length, saldo, totalReceitas, totalDespesas, dadosGrafico]);

  const categoriasAtuais = tipo === 'despesa' ? CATEGORIAS_DESPESA : CATEGORIAS_RECEITA;

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          {/* Cabeçalho */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <Wallet className="w-6 h-6 text-emerald-600" />
                Módulo Rico
              </h2>
              <p className="text-sm text-slate-500">
                Controlo de receitas, despesas e estabilidade financeira
              </p>
            </div>
            <input
              type="month"
              value={mesSelecionado}
              onChange={(e) => setMesSelecionado(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium"
            />
          </div>

          {/* Cartões de Resumo */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Receitas</span>
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-emerald-600 mt-2">
                {formatarMoeda(totalReceitas)}
              </p>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Despesas</span>
                <TrendingDown className="w-4 h-4 text-rose-500" />
              </div>
              <p className="text-2xl font-bold text-rose-600 mt-2">
                {formatarMoeda(totalDespesas)}
              </p>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Saldo do Mês</span>
                <PiggyBank className="w-4 h-4 text-slate-600" />
              </div>
              <p
                className={`text-2xl font-bold mt-2 ${
                  saldo >= 0 ? 'text-slate-900' : 'text-rose-600'
                }`}
              >
                {formatarMoeda(saldo)}
              </p>
            </div>
          </div>

          {/* Dica Inteligente */}
          <div className="bg-emerald-50/80 border border-emerald-200/70 p-4 rounded-2xl flex items-start gap-3">
            <Lightbulb className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <p className="text-sm text-emerald-900 font-medium">{dicaFinanceira}</p>
          </div>

          {/* Formulário de Nova Transação */}
          <form
            onSubmit={adicionarTransacao}
            className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-bold text-slate-900">Novo Registo</h3>
              <div className="flex bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => handleTrocarTipo('despesa')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    tipo === 'despesa'
                      ? 'bg-white text-rose-600 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  Despesa
                </button>
                <button
                  type="button"
                  onClick={() => handleTrocarTipo('receita')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    tipo === 'receita'
                      ? 'bg-white text-emerald-600 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  Receita
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Descrição</label>
                <input
                  type="text"
                  required
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder={tipo === 'despesa' ? 'Ex: Supermercado' : 'Ex: Salário'}
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600">Valor (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder="0,00"
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600">Categoria</label>
                <select
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {categoriasAtuais.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600">Data</label>
                <input
                  type="date"
                  required
                  value={dataTransacao}
                  onChange={(e) => setDataTransacao(e.target.value)}
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={salvando}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              Adicionar {tipo === 'despesa' ? 'Despesa' : 'Receita'}
            </button>
          </form>

          {/* Lista + Gráfico */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900">Movimentos do Mês</h3>
              {transacoes.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  Nenhum movimento registado neste mês.
                </p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {transacoes.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{t.descricao}</p>
                        <p className="text-xs text-slate-500">
                          {t.categoria} • {t.data}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`text-sm font-bold ${
                            t.tipo === 'receita' ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {t.tipo === 'receita' ? '+' : '-'} {formatarMoeda(Number(t.valor))}
                        </span>
                        <button
                          onClick={() => removerTransacao(t.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900">Despesas por Categoria</h3>
              {dadosGrafico.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  Adiciona despesas para ver o gráfico de distribuição.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dadosGrafico}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {dadosGrafico.map((entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={CORES_GRAFICO[index % CORES_GRAFICO.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: unknown) => formatarMoeda(Number(val))} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
