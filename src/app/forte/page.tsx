'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coffee,
  Cookie,
  Flame,
  Loader2,
  Moon,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';

type TipoRefeicao = 'cafe' | 'almoco' | 'jantar' | 'lanche';

interface RefeicaoItem {
  id: string;
  data: string;
  tipo_refeicao: TipoRefeicao;
  alimento_nome: string;
  quantidade: string;
  calorias: number;
  proteinas: number;
  carboidratos: number;
  gorduras: number;
}

interface CatalogoItem {
  id: string;
  nome: string;
  quantidade_padrao: string;
  calorias: number;
  proteinas: number;
  carboidratos: number;
  gorduras: number;
  origem_ia: boolean;
}

const REFEICOES: {
  id: TipoRefeicao;
  label: string;
  icon: typeof Coffee;
  cor: string;
}[] = [
  { id: 'cafe', label: 'Café da Manhã', icon: Coffee, cor: 'text-amber-600 bg-amber-50' },
  { id: 'almoco', label: 'Almoço', icon: Utensils, cor: 'text-emerald-600 bg-emerald-50' },
  { id: 'jantar', label: 'Jantar', icon: Moon, cor: 'text-indigo-600 bg-indigo-50' },
  { id: 'lanche', label: 'Lanches', icon: Cookie, cor: 'text-rose-600 bg-rose-50' },
];

function formatarDataISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatarDataBonita(iso: string): string {
  if (!iso) return 'Hoje';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const hoje = formatarDataISO(new Date());
  if (iso === hoje) return 'Hoje';
  return dt.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

export default function FortePage() {
  const [dataAtual, setDataAtual] = useState<string>('');
  const [metaCalorias, setMetaCalorias] = useState<number>(2000);
  const [editandoMeta, setEditandoMeta] = useState(false);

  const [itens, setItens] = useState<RefeicaoItem[]>([]);
  const [catalogo, setCatalogo] = useState<CatalogoItem[]>([]);
  const [carregando, setCarregando] = useState(true);

  const [abertas, setAbertas] = useState<Record<TipoRefeicao, boolean>>({
    cafe: true,
    almoco: true,
    jantar: true,
    lanche: true,
  });

  // Modal de adicionar ingrediente
  const [modalRefeicao, setModalRefeicao] = useState<TipoRefeicao | null>(null);
  const [buscaIA, setBuscaIA] = useState('');
  const [consultandoIA, setConsultandoIA] = useState(false);
  const [erroIA, setErroIA] = useState<string | null>(null);

  // Campos do formulário do ingrediente
  const [nome, setNome] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [calorias, setCalorias] = useState('');
  const [proteinas, setProteinas] = useState('');
  const [carboidratos, setCarboidratos] = useState('');
  const [gorduras, setGorduras] = useState('');
  const [veioDaIA, setVeioDaIA] = useState(false);
  const [salvarNoCatalogo, setSalvarNoCatalogo] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [filtroCatalogo, setFiltroCatalogo] = useState('');

  useEffect(() => {
  setDataAtual(formatarDataISO(new Date()));
  const salva = localStorage.getItem('forte_meta_calorias');
  if (salva && Number(salva) > 0) setMetaCalorias(Number(salva));
}, []);

  const carregarDados = useCallback(async () => {
    if (!dataAtual) return;
    setCarregando(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setCarregando(false);
      return;
    }

    const [resItens, resCatalogo] = await Promise.all([
      supabase
        .from('refeicao_itens')
        .select('*')
        .eq('user_id', user.id)
        .eq('data', dataAtual)
        .order('created_at', { ascending: true }),
      supabase
        .from('alimentos_catalogo')
        .select('*')
        .eq('user_id', user.id)
        .order('nome', { ascending: true }),
    ]);

    if (!resItens.error && resItens.data) {
      setItens(resItens.data as RefeicaoItem[]);
    }
    if (!resCatalogo.error && resCatalogo.data) {
      setCatalogo(resCatalogo.data as CatalogoItem[]);
    }
    setCarregando(false);
  }, [dataAtual]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  const totaisDia = useMemo(() => {
    return itens.reduce(
      (acc, item) => ({
        calorias: acc.calorias + Number(item.calorias || 0),
        proteinas: acc.proteinas + Number(item.proteinas || 0),
        carboidratos: acc.carboidratos + Number(item.carboidratos || 0),
        gorduras: acc.gorduras + Number(item.gorduras || 0),
      }),
      { calorias: 0, proteinas: 0, carboidratos: 0, gorduras: 0 }
    );
  }, [itens]);

  const catalogoFiltrado = useMemo(() => {
    const termo = filtroCatalogo.trim().toLowerCase();
    if (!termo) return catalogo.slice(0, 8);
    return catalogo
      .filter((c) => c.nome.toLowerCase().includes(termo))
      .slice(0, 8);
  }, [catalogo, filtroCatalogo]);

  function mudarDia(delta: number) {
    if (!dataAtual) return;
    const [y, m, d] = dataAtual.split('-').map(Number);
    const nova = new Date(y, m - 1, d + delta);
    setDataAtual(formatarDataISO(nova));
  }

  function abrirModal(tipo: TipoRefeicao) {
    setModalRefeicao(tipo);
    setBuscaIA('');
    setErroIA(null);
    setNome('');
    setQuantidade('');
    setCalorias('');
    setProteinas('');
    setCarboidratos('');
    setGorduras('');
    setVeioDaIA(false);
    setSalvarNoCatalogo(true);
    setFiltroCatalogo('');
  }

  async function consultarIA() {
    if (!buscaIA.trim()) return;
    setConsultandoIA(true);
    setErroIA(null);

    try {
      const res = await fetch('/api/ai/alimento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ descricao: buscaIA.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErroIA(data.error || 'Erro ao consultar a IA.');
      } else {
        setNome(data.nome || buscaIA.trim());
        setQuantidade(data.quantidade || '1 porção');
        setCalorias(String(data.calorias ?? 0));
        setProteinas(String(data.proteinas ?? 0));
        setCarboidratos(String(data.carboidratos ?? 0));
        setGorduras(String(data.gorduras ?? 0));
        setVeioDaIA(true);
      }
    } catch {
      setErroIA('Falha de conexão ao consultar a IA.');
    } finally {
      setConsultandoIA(false);
    }
  }

  function preencherDoCatalogo(item: CatalogoItem) {
    setNome(item.nome);
    setQuantidade(item.quantidade_padrao);
    setCalorias(String(item.calorias));
    setProteinas(String(item.proteinas));
    setCarboidratos(String(item.carboidratos));
    setGorduras(String(item.gorduras));
    setVeioDaIA(false);
    setSalvarNoCatalogo(false);
  }

  async function salvarIngrediente(e: React.FormEvent) {
    e.preventDefault();
    if (!modalRefeicao || !nome.trim()) return;

    setSalvando(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSalvando(false);
      return;
    }

    const kcal = Math.round(Number(calorias) || 0);
    const prot = Number(proteinas) || 0;
    const carb = Number(carboidratos) || 0;
    const gord = Number(gorduras) || 0;

    const { error } = await supabase.from('refeicao_itens').insert({
      user_id: user.id,
      data: dataAtual,
      tipo_refeicao: modalRefeicao,
      alimento_nome: nome.trim(),
      quantidade: quantidade.trim() || '1 porção',
      calorias: kcal,
      proteinas: prot,
      carboidratos: carb,
      gorduras: gord,
    });

    if (!error && salvarNoCatalogo) {
      const jaExiste = catalogo.some(
        (c) => c.nome.toLowerCase() === nome.trim().toLowerCase()
      );
      if (!jaExiste) {
        await supabase.from('alimentos_catalogo').insert({
          user_id: user.id,
          nome: nome.trim(),
          quantidade_padrao: quantidade.trim() || '1 porção',
          calorias: kcal,
          proteinas: prot,
          carboidratos: carb,
          gorduras: gord,
          origem_ia: veioDaIA,
        });
      }
    }

    setSalvando(false);
    if (!error) {
      setModalRefeicao(null);
      carregarDados();
    }
  }

  async function removerItem(id: string) {
    await supabase.from('refeicao_itens').delete().eq('id', id);
    setItens((prev) => prev.filter((i) => i.id !== id));
  }

  const percentual = Math.min(
    100,
    metaCalorias > 0 ? Math.round((totaisDia.calorias / metaCalorias) * 100) : 0
  );
  const saldo = metaCalorias - totaisDia.calorias;

  return (
    <AuthGuard>
      <AppShell>
        <div className="max-w-4xl mx-auto space-y-6 pb-12">
          {/* Cabeçalho + Seletor de Data */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Módulo Forte</h1>
              <p className="text-sm text-slate-500">
                Monte suas refeições por ingredientes com cálculo nutricional por IA
              </p>
            </div>

            <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-2xl p-1.5 shadow-sm self-start">
              <button
                onClick={() => mudarDia(-1)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
                aria-label="Dia anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-sm font-semibold text-slate-700 capitalize min-w-[110px] text-center">
                {formatarDataBonita(dataAtual)}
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

          {/* Card Resumo do Dia */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Flame className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                    Consumido no dia
                  </p>
                  <p className="text-2xl font-bold text-slate-900">
                    {Math.round(totaisDia.calorias)}{' '}
                    <span className="text-sm font-normal text-slate-500">
                      / {metaCalorias} kcal
                    </span>
                  </p>
                </div>
              </div>

              <div className="text-right">
                {editandoMeta ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={metaCalorias}
                      onChange={(e) => setMetaCalorias(Number(e.target.value))}
                      className="w-24 px-2.5 py-1.5 text-sm border border-slate-300 rounded-xl"
                    />
                    <button
                      onClick={() => {
                        localStorage.setItem('forte_meta_calorias', String(metaCalorias));
                        setEditandoMeta(false);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-xl"
                    >
                      OK
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setEditandoMeta(true)}
                    className="text-xs font-medium text-emerald-700 hover:underline"
                  >
                    {saldo >= 0
                      ? `Restam ${Math.round(saldo)} kcal`
                      : `Passou ${Math.abs(Math.round(saldo))} kcal`}{' '}
                    · Editar meta
                  </button>
                )}
              </div>
            </div>

            {/* Barra de Progresso */}
            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  saldo < 0 ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${percentual}%` }}
              />
            </div>

            {/* Macros */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-slate-50 rounded-2xl p-3 text-center">
                <p className="text-xs text-slate-500">Proteínas</p>
                <p className="text-base font-bold text-slate-800">
                  {totaisDia.proteinas.toFixed(1)}g
                </p>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3 text-center">
                <p className="text-xs text-slate-500">Carboidratos</p>
                <p className="text-base font-bold text-slate-800">
                  {totaisDia.carboidratos.toFixed(1)}g
                </p>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3 text-center">
                <p className="text-xs text-slate-500">Gorduras</p>
                <p className="text-base font-bold text-slate-800">
                  {totaisDia.gorduras.toFixed(1)}g
                </p>
              </div>
            </div>
          </div>

          {/* Lista das 4 Refeições */}
          {carregando ? (
            <div className="flex items-center justify-center py-12 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-4">
              {REFEICOES.map((ref) => {
                const Icon = ref.icon;
                const itensRef = itens.filter((i) => i.tipo_refeicao === ref.id);
                const subtotal = itensRef.reduce(
                  (sum, i) => sum + Number(i.calorias || 0),
                  0
                );
                const aberta = abertas[ref.id];

                return (
                  <div
                    key={ref.id}
                    className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm"
                  >
                    <div
                      onClick={() =>
                        setAbertas((prev) => ({ ...prev, [ref.id]: !prev[ref.id] }))
                      }
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50/70 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center ${ref.cor}`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <h2 className="font-semibold text-slate-800">{ref.label}</h2>
                          <p className="text-xs text-slate-500">
                            {itensRef.length}{' '}
                            {itensRef.length === 1 ? 'ingrediente' : 'ingredientes'} ·{' '}
                            <span className="font-semibold text-slate-700">
                              {Math.round(subtotal)} kcal
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            abrirModal(ref.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar
                        </button>
                        {aberta ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </div>

                    {aberta && (
                      <div className="border-t border-slate-100 divide-y divide-slate-100">
                        {itensRef.length === 0 ? (
                          <p className="px-5 py-4 text-xs text-slate-400">
                            Nenhum ingrediente adicionado nesta refeição.
                          </p>
                        ) : (
                          itensRef.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between px-5 py-3 hover:bg-slate-50/50"
                            >
                              <div>
                                <p className="text-sm font-medium text-slate-800">
                                  {item.alimento_nome}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {item.quantidade} · P {Number(item.proteinas).toFixed(1)}g · C{' '}
                                  {Number(item.carboidratos).toFixed(1)}g · G{' '}
                                  {Number(item.gorduras).toFixed(1)}g
                                </p>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="text-sm font-bold text-emerald-700">
                                  {Math.round(Number(item.calorias))} kcal
                                </span>
                                <button
                                  onClick={() => removerItem(item.id)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                                  aria-label="Remover ingrediente"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Adicionar Ingrediente + IA */}
        {modalRefeicao && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200 p-5 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Adicionar ingrediente
                  </h3>
                  <p className="text-xs text-slate-500">
                    Refeição:{' '}
                    <span className="font-semibold text-emerald-700">
                      {REFEICOES.find((r) => r.id === modalRefeicao)?.label}
                    </span>
                  </p>
                </div>
                <button
                  onClick={() => setModalRefeicao(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Bloco Consulta com IA */}
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <Sparkles className="w-4 h-4" />
                  Calcular calorias em tempo real com IA
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={buscaIA}
                    onChange={(e) => setBuscaIA(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        consultarIA();
                      }
                    }}
                    placeholder="Ex: 150g de frango grelhado ou 2 ovos mexidos"
                    className="flex-1 bg-white border border-emerald-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={consultarIA}
                    disabled={consultandoIA || !buscaIA.trim()}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    {consultandoIA ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    Calcular
                  </button>
                </div>
                {erroIA && <p className="text-xs text-rose-600">{erroIA}</p>}
              </div>

              {/* Atalho Meu Catálogo */}
              {catalogo.length > 0 && (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={filtroCatalogo}
                      onChange={(e) => setFiltroCatalogo(e.target.value)}
                      placeholder="Ou escolha do seu catálogo salvo..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {catalogoFiltrado.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => preencherDoCatalogo(c)}
                        className="text-xs px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-100 hover:text-emerald-800 text-slate-700 transition"
                      >
                        {c.nome} ({Math.round(Number(c.calorias))} kcal)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Formulário Final (editável) */}
              <form onSubmit={salvarIngrediente} className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Alimento
                    </label>
                    <input
                      required
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      placeholder="Ex: Arroz branco"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Quantidade
                    </label>
                    <input
                      required
                      value={quantidade}
                      onChange={(e) => setQuantidade(e.target.value)}
                      placeholder="Ex: 150g ou 2 colheres"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Calorias (kcal)
                    </label>
                    <input
                      required
                      type="number"
                      step="1"
                      value={calorias}
                      onChange={(e) => setCalorias(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Prot. (g)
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
                      Carb. (g)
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
                      Gord. (g)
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

                <label className="flex items-center gap-2 text-xs text-slate-600 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={salvarNoCatalogo}
                    onChange={(e) => setSalvarNoCatalogo(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Salvar este alimento no meu catálogo pessoal para reuso rápido
                </label>

                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full py-2.5 rounded-2xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition inline-flex items-center justify-center gap-2"
                >
                  {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
                  Salvar na refeição
                </button>
              </form>
            </div>
          </div>
        )}
      </AppShell>
    </AuthGuard>
  );
}
