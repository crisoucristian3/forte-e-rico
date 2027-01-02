'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coffee,
  Flame,
  Loader2,
  Moon,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';

type TipoRefeicao = 'cafe' | 'almoco' | 'lanche' | 'jantar';

interface RefeicaoItem {
  id: string;
  data: string;
  refeicao: TipoRefeicao;
  nome: string;
  quantidade: string;
  calorias: number;
  proteinas: number;
  carboidratos: number;
  gorduras: number;
}

interface ItemFavorito {
  nome: string;
  quantidade: string;
  calorias: number;
  proteinas: number;
  carboidratos: number;
  gorduras: number;
}

interface RefeicaoFavorita {
  id: string;
  nome: string;
  itens: ItemFavorito[];
}

const REFEICOES: { id: TipoRefeicao; label: string; icon: typeof Coffee; cor: string }[] = [
  { id: 'cafe', label: 'Café da Manhã', icon: Coffee, cor: 'bg-amber-50 text-amber-600' },
  { id: 'almoco', label: 'Almoço', icon: Utensils, cor: 'bg-emerald-50 text-emerald-600' },
  { id: 'lanche', label: 'Lanche', icon: Sun, cor: 'bg-sky-50 text-sky-600' },
  { id: 'jantar', label: 'Jantar', icon: Moon, cor: 'bg-indigo-50 text-indigo-600' },
];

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
function normalizarTipoRefeicao(valor: unknown): TipoRefeicao {
  const txt = String(valor || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (txt.includes('cafe')) return 'cafe';
  if (txt.includes('almoco')) return 'almoco';
  if (txt.includes('jantar') || txt.includes('ceia')) return 'jantar';
  return 'lanche';
}

export default function FortePage() {
  const [hojeISO, setHojeISO] = useState('');
  const [dataSelecionada, setDataSelecionada] = useState('');
  const [metaCalorias, setMetaCalorias] = useState(2000);
  const [editandoMeta, setEditandoMeta] = useState(false);
  const [novaMetaInput, setNovaMetaInput] = useState('2000');

  const [itens, setItens] = useState<RefeicaoItem[]>([]);
  const [favoritas, setFavoritas] = useState<RefeicaoFavorita[]>([]);
  const [carregando, setCarregando] = useState(true);

  // Modal Adicionar / Editar Ingrediente
  const [modalAberto, setModalAberto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [refeicaoAlvo, setRefeicaoAlvo] = useState<TipoRefeicao>('cafe');
  const [nome, setNome] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [calorias, setCalorias] = useState('');
  const [proteinas, setProteinas] = useState('');
  const [carboidratos, setCarboidratos] = useState('');
  const [gorduras, setGorduras] = useState('');
  const [calculandoIA, setCalculandoIA] = useState(false);
  const [erroIA, setErroIA] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Modal Aplicar Favorita
  const [modalFavoritasAberto, setModalFavoritasAberto] = useState(false);
  const [refeicaoFavoritaAlvo, setRefeicaoFavoritaAlvo] = useState<TipoRefeicao>('cafe');
  const [aplicandoFavorita, setAplicandoFavorita] = useState(false);

  useEffect(() => {
    const iso = formatarISO(new Date());
    setHojeISO(iso);
    setDataSelecionada(iso);
    const metaSalva = Number(localStorage.getItem('forte_meta_calorias'));
    if (metaSalva > 0) {
      setMetaCalorias(metaSalva);
      setNovaMetaInput(String(metaSalva));
    }
  }, []);

  const carregarDados = useCallback(async () => {
    if (!dataSelecionada) return;
    setCarregando(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setCarregando(false);
      return;
    }

    const [resItens, resFav] = await Promise.all([
      supabase
        .from('refeicao_itens')
        .select('*')
        .eq('user_id', user.id)
        .eq('data', dataSelecionada)
        .order('created_at', { ascending: true }),
      supabase
        .from('refeicoes_favoritas')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
    ]);

        const itensNormalizados: RefeicaoItem[] = (
      (resItens.data as Record<string, unknown>[]) || []
    ).map((row) => ({
      id: String(row.id),
      data: String(row.data || ''),
      refeicao: normalizarTipoRefeicao(row.refeicao ?? row.tipo_refeicao ?? row.tipo),
      nome: String(row.nome ?? row.alimento ?? 'Alimento'),
      quantidade: String(row.quantidade || '1 porção'),
      calorias: Number(row.calorias || 0),
      proteinas: Number(row.proteinas || 0),
      carboidratos: Number(row.carboidratos || 0),
      gorduras: Number(row.gorduras || 0),
    }));
    setItens(itensNormalizados);

    setFavoritas((resFav.data as RefeicaoFavorita[]) || []);
    setCarregando(false);
  }, [dataSelecionada]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  const totais = useMemo(() => {
    return itens.reduce(
      (acc, i) => ({
        calorias: acc.calorias + Number(i.calorias || 0),
        proteinas: acc.proteinas + Number(i.proteinas || 0),
        carboidratos: acc.carboidratos + Number(i.carboidratos || 0),
        gorduras: acc.gorduras + Number(i.gorduras || 0),
      }),
      { calorias: 0, proteinas: 0, carboidratos: 0, gorduras: 0 }
    );
  }, [itens]);

  function mudarDia(delta: number) {
    if (!dataSelecionada) return;
    const [y, m, d] = dataSelecionada.split('-').map(Number);
    const nova = new Date(y, m - 1, d + delta);
    setDataSelecionada(formatarISO(nova));
  }

  function salvarMeta() {
    const val = Number(novaMetaInput);
    if (val > 0) {
      setMetaCalorias(val);
      localStorage.setItem('forte_meta_calorias', String(val));
    }
    setEditandoMeta(false);
  }

  function abrirModalNovo(refeicao: TipoRefeicao) {
    setEditandoId(null);
    setRefeicaoAlvo(refeicao);
    setNome('');
    setQuantidade('');
    setCalorias('');
    setProteinas('');
    setCarboidratos('');
    setGorduras('');
    setErroIA('');
    setModalAberto(true);
  }

  function abrirModalEditar(item: RefeicaoItem) {
    setEditandoId(item.id);
    setRefeicaoAlvo(item.refeicao);
    setNome(item.nome);
    setQuantidade(item.quantidade || '');
    setCalorias(String(item.calorias));
    setProteinas(String(item.proteinas));
    setCarboidratos(String(item.carboidratos));
    setGorduras(String(item.gorduras));
    setErroIA('');
    setModalAberto(true);
  }

  async function calcularComIA() {
    if (!nome.trim()) return;
    setCalculandoIA(true);
    setErroIA('');

    try {
      const res = await fetch('/api/nutricao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alimento: quantidade.trim() ? `${quantidade.trim()} de ${nome.trim()}` : nome.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao calcular');

      setCalorias(String(Math.round(Number(data.calorias || 0))));
      setProteinas(String(Number(data.proteinas || 0).toFixed(1)));
      setCarboidratos(String(Number(data.carboidratos || 0).toFixed(1)));
      setGorduras(String(Number(data.gorduras || 0).toFixed(1)));
    } catch {
      setErroIA('Não foi possível calcular automaticamente. Preencha os valores manualmente.');
    } finally {
      setCalculandoIA(false);
    }
  }

  async function salvarItem(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim() || !dataSelecionada) return;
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
      data: dataSelecionada,
      refeicao: refeicaoAlvo,
      nome: nome.trim(),
      quantidade: quantidade.trim() || '1 porção',
      calorias: Number(calorias) || 0,
      proteinas: Number(proteinas) || 0,
      carboidratos: Number(carboidratos) || 0,
      gorduras: Number(gorduras) || 0,
    };

    const { error } = editandoId
      ? await supabase.from('refeicao_itens').update(payload).eq('id', editandoId)
      : await supabase.from('refeicao_itens').insert(payload);

    setSalvando(false);
    if (!error) {
      setModalAberto(false);
      carregarDados();
    }
  }

  async function excluirItem(id: string) {
    setItens((prev) => prev.filter((i) => i.id !== id));
    await supabase.from('refeicao_itens').delete().eq('id', id);
  }

  async function salvarComoFavorita(refeicaoLabel: string, itensRefeicao: RefeicaoItem[]) {
    if (itensRefeicao.length === 0) return;
    const nomeFav = window.prompt(
      'Nome para salvar esta refeição favorita:',
      `${refeicaoLabel} padrão`
    );
    if (!nomeFav || !nomeFav.trim()) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const itensLimpos: ItemFavorito[] = itensRefeicao.map((i) => ({
      nome: i.nome,
      quantidade: i.quantidade,
      calorias: Number(i.calorias || 0),
      proteinas: Number(i.proteinas || 0),
      carboidratos: Number(i.carboidratos || 0),
      gorduras: Number(i.gorduras || 0),
    }));

    const { error } = await supabase.from('refeicoes_favoritas').insert({
      user_id: user.id,
      nome: nomeFav.trim(),
      itens: itensLimpos,
    });

    if (!error) carregarDados();
  }

  async function aplicarFavorita(fav: RefeicaoFavorita) {
    if (!dataSelecionada || !fav.itens?.length) return;
    setAplicandoFavorita(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setAplicandoFavorita(false);
      return;
    }

    const novosItens = fav.itens.map((i) => ({
      user_id: user.id,
      data: dataSelecionada,
      refeicao: refeicaoFavoritaAlvo,
      nome: i.nome,
      quantidade: i.quantidade,
      calorias: i.calorias,
      proteinas: i.proteinas,
      carboidratos: i.carboidratos,
      gorduras: i.gorduras,
    }));

    await supabase.from('refeicao_itens').insert(novosItens);
    setAplicandoFavorita(false);
    setModalFavoritasAberto(false);
    carregarDados();
  }

  async function excluirFavorita(id: string) {
    setFavoritas((prev) => prev.filter((f) => f.id !== id));
    await supabase.from('refeicoes_favoritas').delete().eq('id', id);
  }

  const pct = Math.min(100, Math.round((totais.calorias / (metaCalorias || 1)) * 100));
  const restante = metaCalorias - Math.round(totais.calorias);

  return (
    <AuthGuard>
      <AppShell>
        <div className="max-w-5xl mx-auto space-y-6 pb-12">
          {/* Cabeçalho */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Módulo Forte</h1>
              <p className="text-sm text-slate-500">
                Monte suas refeições por ingredientes com cálculo nutricional por IA e favoritas
              </p>
            </div>

            <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-2xl p-1 shadow-xs self-start">
              <button
                onClick={() => mudarDia(-1)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
                aria-label="Dia anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-4 text-xs font-bold text-slate-800 min-w-[115px] text-center">
                {dataSelecionada === hojeISO ? 'Hoje' : formatarDataBR(dataSelecionada)}
              </span>
              <button
                onClick={() => mudarDia(1)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
                aria-label="Próximo dia"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Card Resumo Diário */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Flame className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Consumido no dia
                  </p>
                  <p className="text-2xl font-bold text-slate-900">
                    {Math.round(totais.calorias)}{' '}
                    <span className="text-sm font-normal text-slate-500">
                      / {metaCalorias} kcal
                    </span>
                  </p>
                </div>
              </div>

              <div className="text-xs font-medium text-emerald-700 flex items-center gap-2">
                <span>
                  {restante >= 0
                    ? `Restam ${restante} kcal`
                    : `Passou ${Math.abs(restante)} kcal`}
                </span>
                <span>·</span>
                {editandoMeta ? (
                  <div className="inline-flex items-center gap-1">
                    <input
                      type="number"
                      value={novaMetaInput}
                      onChange={(e) => setNovaMetaInput(e.target.value)}
                      className="w-20 px-2 py-1 text-xs border border-slate-300 rounded-lg text-slate-800"
                    />
                    <button
                      onClick={salvarMeta}
                      className="px-2 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                    >
                      OK
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setNovaMetaInput(String(metaCalorias));
                      setEditandoMeta(true);
                    }}
                    className="underline hover:text-emerald-800"
                  >
                    Editar meta
                  </button>
                )}
              </div>
            </div>

            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  restante < 0 ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-50 rounded-2xl p-3 text-center">
                <p className="text-xs text-slate-500">Proteínas</p>
                <p className="text-sm font-bold text-slate-900">{totais.proteinas.toFixed(1)}g</p>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3 text-center">
                <p className="text-xs text-slate-500">Carboidratos</p>
                <p className="text-sm font-bold text-slate-900">{totais.carboidratos.toFixed(1)}g</p>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3 text-center">
                <p className="text-xs text-slate-500">Gorduras</p>
                <p className="text-sm font-bold text-slate-900">{totais.gorduras.toFixed(1)}g</p>
              </div>
            </div>
          </div>

          {/* Lista de Refeições */}
          {carregando ? (
            <div className="flex justify-center py-14 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-4">
              {REFEICOES.map((ref) => {
                const Icon = ref.icon;
                const itensRef = itens.filter((i) => i.refeicao === ref.id);
                const kcalRef = Math.round(
                  itensRef.reduce((acc, i) => acc + Number(i.calorias || 0), 0)
                );

                return (
                  <div
                    key={ref.id}
                    className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center ${ref.cor}`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <h2 className="text-sm font-bold text-slate-900">{ref.label}</h2>
                          <p className="text-xs text-slate-500">
                            {itensRef.length}{' '}
                            {itensRef.length === 1 ? 'ingrediente' : 'ingredientes'} ·{' '}
                            <span className="font-semibold text-slate-700">{kcalRef} kcal</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {itensRef.length > 0 && (
                          <button
                            onClick={() => salvarComoFavorita(ref.label, itensRef)}
                            title="Salvar estes ingredientes como refeição favorita"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-xs font-semibold hover:bg-amber-100 transition"
                          >
                            <Star className="w-3.5 h-3.5" />
                            Salvar favorita
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setRefeicaoFavoritaAlvo(ref.id);
                            setModalFavoritasAberto(true);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 transition"
                        >
                          <Star className="w-3.5 h-3.5 text-amber-500" />
                          Favoritas
                        </button>

                        <button
                          onClick={() => abrirModalNovo(ref.id)}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar
                        </button>
                      </div>
                    </div>

                    {itensRef.length === 0 ? (
                      <p className="text-xs text-slate-400 pt-2 border-t border-slate-100">
                        Nenhum ingrediente adicionado nesta refeição.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 border-t border-slate-100">
                        {itensRef.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 py-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-800 truncate">
                                {item.nome}{' '}
                                <span className="font-normal text-slate-500">
                                  ({item.quantidade})
                                </span>
                              </p>
                              <p className="text-xs text-slate-500">
                                P: {Number(item.proteinas).toFixed(1)}g · C:{' '}
                                {Number(item.carboidratos).toFixed(1)}g · G:{' '}
                                {Number(item.gorduras).toFixed(1)}g
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-sm font-bold text-slate-800 mr-2">
                                {Math.round(item.calorias)} kcal
                              </span>
                              <button
                                onClick={() => abrirModalEditar(item)}
                                className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition"
                                aria-label="Editar ingrediente"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => excluirItem(item.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                                aria-label="Excluir ingrediente"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Adicionar / Editar Ingrediente */}
        {modalAberto && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-md shadow-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">
                  {editandoId ? 'Editar ingrediente' : 'Adicionar ingrediente'}
                </h3>
                <button
                  onClick={() => setModalAberto(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={salvarItem} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Alimento
                  </label>
                  <input
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex.: Peito de frango grelhado, Arroz branco..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Quantidade
                  </label>
                  <input
                    value={quantidade}
                    onChange={(e) => setQuantidade(e.target.value)}
                    placeholder="Ex.: 150g, 2 unidades, 1 xícara..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <button
                  type="button"
                  onClick={calcularComIA}
                  disabled={calculandoIA || !nome.trim()}
                  className="w-full py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 disabled:opacity-50 transition inline-flex items-center justify-center gap-1.5"
                >
                  {calculandoIA ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  Calcular calorias e macros com IA
                </button>

                {erroIA && <p className="text-xs text-rose-600">{erroIA}</p>}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Calorias (kcal)
                    </label>
                    <input
                      type="number"
                      step="1"
                      required
                      value={calorias}
                      onChange={(e) => setCalorias(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Proteínas (g)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={proteinas}
                      onChange={(e) => setProteinas(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Carboidratos (g)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={carboidratos}
                      onChange={(e) => setCarboidratos(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Gorduras (g)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={gorduras}
                      onChange={(e) => setGorduras(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full py-2.5 rounded-2xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition inline-flex items-center justify-center gap-2 mt-2"
                >
                  {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editandoId ? 'Salvar alterações' : 'Adicionar à refeição'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Modal Refeições Favoritas */}
        {modalFavoritasAberto && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-md shadow-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">Refeições favoritas</h3>
                <button
                  onClick={() => setModalFavoritasAberto(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {favoritas.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">
                  Nenhuma refeição favorita salva ainda. Monte uma refeição e clique em &quot;Salvar favorita&quot;.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto">
                  {favoritas.map((fav) => {
                    const kcalTotal = Math.round(
                      (fav.itens || []).reduce((acc, i) => acc + Number(i.calorias || 0), 0)
                    );
                    return (
                      <div
                        key={fav.id}
                        className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-slate-200"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate">
                            {fav.nome}
                          </p>
                          <p className="text-xs text-slate-500">
                            {fav.itens?.length || 0} itens · {kcalTotal} kcal
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            disabled={aplicandoFavorita}
                            onClick={() => aplicarFavorita(fav)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition"
                          >
                            Aplicar
                          </button>
                          <button
                            onClick={() => excluirFavorita(fav.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            aria-label="Excluir favorita"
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
        )}
      </AppShell>
    </AuthGuard>
  );
}
