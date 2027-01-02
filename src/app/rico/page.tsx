'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';

type TipoTransacao = 'receita' | 'despesa';
type StatusTransacao = 'pago' | 'a_receber';

interface Transacao {
  id: string;
  descricao: string;
  valor: number;
  tipo: TipoTransacao;
  categoria: string;
  data: string;
  recorrente: boolean;
  status: StatusTransacao;
}

const CATEGORIAS_DESPESA = [
  'Alimentação',
  'Moradia',
  'Transporte',
  'Saúde',
  'Educação',
  'Lazer',
  'Empréstimo',
  'Assinaturas',
  'Outros',
];

const CATEGORIAS_RECEITA = [
  'Salário',
  'Freelance',
  'Investimentos',
  'Reembolso / Empréstimo',
  'Outros',
];

function formatarISO(ano: number, mesZero: number, dia: number): string {
  return `${ano}-${String(mesZero + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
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

export default function RicoPage() {
  const [hojeISO, setHojeISO] = useState('');
  const [mesVisivel, setMesVisivel] = useState<{ ano: number; mes: number } | null>(null);
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [repetindo, setRepetindo] = useState(false);

  // Modal de criar / editar
  const [modalAberto, setModalAberto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [tipo, setTipo] = useState<TipoTransacao>('despesa');
  const [categoria, setCategoria] = useState('Alimentação');
  const [data, setData] = useState('');
  const [recorrente, setRecorrente] = useState(false);
  const [status, setStatus] = useState<StatusTransacao>('pago');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const agora = new Date();
    const iso = formatarISO(agora.getFullYear(), agora.getMonth(), agora.getDate());
    setHojeISO(iso);
    setData(iso);
    setMesVisivel({ ano: agora.getFullYear(), mes: agora.getMonth() });
  }, []);

  const tituloMes = useMemo(() => {
    if (!mesVisivel) return '';
    return new Date(mesVisivel.ano, mesVisivel.mes, 1).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
  }, [mesVisivel]);

  const carregarMes = useCallback(async () => {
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

    const { data: rows } = await supabase
      .from('transacoes')
      .select('*')
      .eq('user_id', user.id)
      .gte('data', inicioMes)
      .lte('data', fimMes)
      .order('data', { ascending: false });

    const normalizadas: Transacao[] = ((rows as Record<string, unknown>[]) || []).map((r) => ({
      id: String(r.id),
      descricao: String(r.descricao || ''),
      valor: Math.abs(Number(r.valor || 0)),
      tipo: String(r.tipo || 'despesa').toLowerCase().includes('receita') ? 'receita' : 'despesa',
      categoria: String(r.categoria || 'Outros'),
      data: String(r.data || ''),
      recorrente: Boolean(r.recorrente),
      status: r.status === 'a_receber' ? 'a_receber' : 'pago',
    }));

    setTransacoes(normalizadas);
    setCarregando(false);
  }, [mesVisivel]);

  useEffect(() => {
    carregarMes();
  }, [carregarMes]);

  const resumo = useMemo(() => {
    let receitas = 0;
    let despesas = 0;
    let aReceber = 0;

    for (const t of transacoes) {
      if (t.status === 'a_receber') {
        aReceber += t.valor;
      } else if (t.tipo === 'receita') {
        receitas += t.valor;
      } else {
        despesas += t.valor;
      }
    }

    return {
      receitas,
      despesas,
      aReceber,
      saldo: receitas - despesas,
    };
  }, [transacoes]);

  function mudarMes(delta: number) {
    if (!mesVisivel) return;
    const nova = new Date(mesVisivel.ano, mesVisivel.mes + delta, 1);
    setMesVisivel({ ano: nova.getFullYear(), mes: nova.getMonth() });
  }

  function abrirModalNovo() {
    setEditandoId(null);
    setDescricao('');
    setValor('');
    setTipo('despesa');
    setCategoria('Alimentação');
    setData(hojeISO);
    setRecorrente(false);
    setStatus('pago');
    setModalAberto(true);
  }

  function abrirModalEditar(t: Transacao) {
    setEditandoId(t.id);
    setDescricao(t.descricao);
    setValor(String(t.valor));
    setTipo(t.tipo);
    setCategoria(t.categoria);
    setData(t.data);
    setRecorrente(t.recorrente);
    setStatus(t.status);
    setModalAberto(true);
  }

  async function salvarTransacao(e: React.FormEvent) {
    e.preventDefault();
    const valorNum = Number(valor.replace(',', '.'));
    if (!descricao.trim() || isNaN(valorNum) || valorNum <= 0 || !data) return;

    setSalvando(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSalvando(false);
      return;
    }

    const payload = {
      user_id: user.id,
      descricao: descricao.trim(),
      valor: valorNum,
      tipo,
      categoria,
      data,
      recorrente,
      status,
    };

    const { error } = editandoId
      ? await supabase.from('transacoes').update(payload).eq('id', editandoId)
      : await supabase.from('transacoes').insert(payload);

    setSalvando(false);
    if (!error) {
      setModalAberto(false);
      carregarMes();
    }
  }

  async function marcarComoRecebido(t: Transacao) {
    setTransacoes((prev) =>
      prev.map((item) =>
        item.id === t.id ? { ...item, status: 'pago', tipo: 'receita' } : item
      )
    );
    await supabase
      .from('transacoes')
      .update({ status: 'pago', tipo: 'receita' })
      .eq('id', t.id);
  }

  async function excluirTransacao(id: string) {
    setTransacoes((prev) => prev.filter((t) => t.id !== id));
    await supabase.from('transacoes').delete().eq('id', id);
  }

  async function repetirRecorrentesMesAnterior() {
    if (!mesVisivel) return;
    setRepetindo(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setRepetindo(false);
      return;
    }

    const mesAntDate = new Date(mesVisivel.ano, mesVisivel.mes - 1, 1);
    const inicioAnt = formatarISO(mesAntDate.getFullYear(), mesAntDate.getMonth(), 1);
    const fimAnt = formatarISO(
      mesAntDate.getFullYear(),
      mesAntDate.getMonth(),
      new Date(mesAntDate.getFullYear(), mesAntDate.getMonth() + 1, 0).getDate()
    );

    const { data: anteriores } = await supabase
      .from('transacoes')
      .select('descricao, valor, tipo, categoria, data, status')
      .eq('user_id', user.id)
      .eq('recorrente', true)
      .gte('data', inicioAnt)
      .lte('data', fimAnt);

    if (anteriores && anteriores.length > 0) {
      const ultimoDiaAtual = new Date(mesVisivel.ano, mesVisivel.mes + 1, 0).getDate();
      const novos = anteriores.map((item) => {
        const diaOriginal = Number(String(item.data).split('-')[2] || 1);
        const diaAjustado = Math.min(diaOriginal, ultimoDiaAtual);
        return {
          user_id: user.id,
          descricao: item.descricao,
          valor: item.valor,
          tipo: item.tipo,
          categoria: item.categoria,
          data: formatarISO(mesVisivel.ano, mesVisivel.mes, diaAjustado),
          recorrente: true,
          status: item.status || 'pago',
        };
      });

      await supabase.from('transacoes').insert(novos);
      await carregarMes();
    }

    setRepetindo(false);
  }

  const categoriasAtuais = tipo === 'receita' ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;

  return (
    <AuthGuard>
      <AppShell>
        <div className="max-w-6xl mx-auto space-y-6 pb-12">
          {/* Cabeçalho */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Módulo Rico</h1>
              <p className="text-sm text-slate-500">
                Controle suas receitas, despesas recorrentes e valores a receber
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start">
              <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-2xl p-1 shadow-xs">
                <button
                  onClick={() => mudarMes(-1)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
                  aria-label="Mês anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 text-xs font-bold text-slate-700 capitalize min-w-[125px] text-center">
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
                onClick={repetirRecorrentesMesAnterior}
                disabled={repetindo}
                title="Copia todos os lançamentos marcados como recorrentes do mês passado"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition"
              >
                {repetindo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Repeat className="w-4 h-4 text-emerald-600" />
                )}
                Repetir recorrentes
              </button>

              <button
                onClick={abrirModalNovo}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition shadow-xs"
              >
                <Plus className="w-4 h-4" />
                Novo lançamento
              </button>
            </div>
          </div>

          {/* Cards de Resumo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <p className="text-xs text-slate-500">Saldo do mês</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {formatarMoeda(resumo.saldo)}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <p className="text-xs text-slate-500">Receitas</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">
                {formatarMoeda(resumo.receitas)}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <p className="text-xs text-slate-500">Despesas</p>
              <p className="text-2xl font-bold text-rose-600 mt-1">
                {formatarMoeda(resumo.despesas)}
              </p>
            </div>

            <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-xs">
              <p className="text-xs text-amber-700 font-medium">A receber (empréstimos)</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">
                {formatarMoeda(resumo.aReceber)}
              </p>
            </div>
          </div>

          {/* Lista de Lançamentos */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-800">Lançamentos do mês</h2>

            {carregando ? (
              <div className="flex justify-center py-14 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : transacoes.length === 0 ? (
              <div className="text-center py-14 space-y-2">
                <Wallet className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-600">
                  Nenhum lançamento neste mês
                </p>
                <p className="text-xs text-slate-400">
                  Adicione um novo lançamento ou clique em &quot;Repetir recorrentes&quot;.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {transacoes.map((t) => {
                  const ehReceita = t.tipo === 'receita';
                  const ehAReceber = t.status === 'a_receber';

                  return (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                            ehAReceber
                              ? 'bg-amber-50 text-amber-600'
                              : ehReceita
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {ehAReceber ? (
                            <Clock className="w-5 h-5" />
                          ) : ehReceita ? (
                            <ArrowUpCircle className="w-5 h-5" />
                          ) : (
                            <ArrowDownCircle className="w-5 h-5" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-slate-800 truncate">
                              {t.descricao}
                            </p>
                            {t.recorrente && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                                <Repeat className="w-2.5 h-2.5" />
                                Recorrente
                              </span>
                            )}
                            {ehAReceber && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                                A receber
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {t.categoria} · {formatarDataBR(t.data)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm font-bold mr-2 ${
                            ehAReceber
                              ? 'text-amber-600'
                              : ehReceita
                              ? 'text-emerald-600'
                              : 'text-rose-600'
                          }`}
                        >
                          {ehReceita ? '+' : ehAReceber ? '' : '-'} {formatarMoeda(t.valor)}
                        </span>

                        {ehAReceber && (
                          <button
                            onClick={() => marcarComoRecebido(t)}
                            title="Marcar como recebido"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] font-semibold hover:bg-emerald-100 transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Recebido
                          </button>
                        )}

                        <button
                          onClick={() => abrirModalEditar(t)}
                          className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition"
                          aria-label="Editar lançamento"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => excluirTransacao(t.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          aria-label="Excluir lançamento"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Modal Criar / Editar Lançamento */}
        {modalAberto && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-md shadow-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">
                  {editandoId ? 'Editar lançamento' : 'Novo lançamento'}
                </h3>
                <button
                  onClick={() => setModalAberto(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={salvarTransacao} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTipo('despesa');
                      setCategoria('Alimentação');
                    }}
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      tipo === 'despesa'
                        ? 'bg-rose-50 border-rose-300 text-rose-700'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    Despesa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTipo('receita');
                      setCategoria('Salário');
                    }}
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      tipo === 'receita'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    Receita
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Descrição
                  </label>
                  <input
                    required
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder="Ex.: Supermercado, Empréstimo Brandão..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Valor (R$)
                    </label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={valor}
                      onChange={(e) => setValor(e.target.value)}
                      placeholder="0,00"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Data
                    </label>
                    <input
                      required
                      type="date"
                      value={data}
                      onChange={(e) => setData(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Categoria
                    </label>
                    <select
                      value={categoria}
                      onChange={(e) => setCategoria(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                    >
                      {categoriasAtuais.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as StatusTransacao)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                    >
                      <option value="pago">Pago / Recebido</option>
                      <option value="a_receber">A receber (empréstimo)</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={recorrente}
                    onChange={(e) => setRecorrente(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Lançamento recorrente (repete todo mês)
                </label>

                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full py-2.5 rounded-2xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition inline-flex items-center justify-center gap-2 mt-2"
                >
                  {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editandoId ? 'Salvar alterações' : 'Adicionar lançamento'}
                </button>
              </form>
            </div>
          </div>
        )}
      </AppShell>
    </AuthGuard>
  );
}
