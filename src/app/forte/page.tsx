'use client';

import { useEffect, useState, useMemo } from 'react';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';
import { ALIMENTOS_TACO, Alimento } from '@/data/alimentosTaco';
import { calcularMetabolismo, dataHojeISO, NivelAtividade } from '@/lib/calculos';
import {
  Flame,
  Plus,
  Trash2,
  Settings,
  Search,
  CheckCircle2,
  AlertTriangle,
  Utensils,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';

interface Refeicao {
  id: string;
  data: string;
  tipo_refeicao: string;
  alimento_nome: string;
  quantidade: number;
  unidade: string;
  calorias: number;
}

const TIPOS_REFEICAO = ['Café da Manhã', 'Almoço', 'Lanche', 'Jantar', 'Ceia'];

export default function FortePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [dataSelecionada, setDataSelecionada] = useState('');

  // Perfil metabólico
  const [mostrarPerfil, setMostrarPerfil] = useState(false);
  const [pesoAtual, setPesoAtual] = useState(80);
  const [metaPeso, setMetaPeso] = useState(72);
  const [alturaCm, setAlturaCm] = useState(175);
  const [idade, setIdade] = useState(28);
  const [sexo, setSexo] = useState<'M' | 'F'>('M');
  const [nivelAtividade, setNivelAtividade] = useState<NivelAtividade>('moderado');
  const [metaCalorica, setMetaCalorica] = useState(2000);

  // Alimentos e registo
  const [alimentosCustom, setAlimentosCustom] = useState<Alimento[]>([]);
  const [busca, setBusca] = useState('');
  const [alimentoSelecionado, setAlimentoSelecionado] = useState<Alimento | null>(null);
  const [quantidade, setQuantidade] = useState('100');
  const [tipoRefeicao, setTipoRefeicao] = useState('Almoço');

  // Novo alimento personalizado
  const [mostrarNovoAlimento, setMostrarNovoAlimento] = useState(false);
  const [novoNome, setNovoNome] = useState('');
  const [novasKcal100, setNovasKcal100] = useState('');

  // Refeições (últimos 7 dias)
  const [refeicoesSemana, setRefeicoesSemana] = useState<Refeicao[]>([]);
  const [salvando, setSalvando] = useState(false);

  const carregarDados = async (uid: string) => {
    // 1. Perfil
    const { data: perfil } = await supabase
      .from('perfis_metabolicos')
      .select('*')
      .eq('user_id', uid)
      .maybeSingle();

    if (perfil) {
      setPesoAtual(Number(perfil.peso_atual));
      setMetaPeso(Number(perfil.meta_peso));
      setAlturaCm(Number(perfil.altura_cm));
      setIdade(Number(perfil.idade));
      setSexo(perfil.sexo);
      setNivelAtividade(perfil.nivel_atividade);
      setMetaCalorica(Number(perfil.meta_calorica_diaria));
    } else {
      setMostrarPerfil(true);
    }

    // 2. Alimentos personalizados
    const { data: custom } = await supabase
      .from('alimentos_custom')
      .select('*')
      .eq('user_id', uid)
      .order('nome');

    if (custom) {
      setAlimentosCustom(
        custom.map((c) => ({
          id: c.id,
          nome: c.nome,
          calorias_por_100g: Number(c.calorias_por_100g),
          unidade_padrao: c.unidade_padrao || 'g',
          peso_unidade_g: Number(c.peso_unidade_g || 100),
          custom: true,
        }))
      );
    }

    // 3. Refeições dos últimos 7 dias
    const seteDiasAtras = new Date();
    seteDiasAtras.setDate(seteDiasAtras.getDate() - 6);
    const dataInicio = seteDiasAtras.toISOString().split('T')[0];

    const { data: refs } = await supabase
      .from('refeicoes')
      .select('*')
      .eq('user_id', uid)
      .gte('data', dataInicio)
      .order('created_at', { ascending: false });

    if (refs) setRefeicoesSemana(refs);
  };

  useEffect(() => {
     setDataSelecionada(dataHojeISO());
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserId(data.user.id);
        carregarDados(data.user.id);
      }
    });
  }, []);

  const todosAlimentos = useMemo(
    () => [...alimentosCustom, ...ALIMENTOS_TACO],
    [alimentosCustom]
  );

  const resultadosBusca = useMemo(() => {
    if (!busca.trim()) return [];
    const termo = busca.toLowerCase();
    return todosAlimentos
      .filter((a) => a.nome.toLowerCase().includes(termo))
      .slice(0, 6);
  }, [busca, todosAlimentos]);

  const caloriasEstimadas = useMemo(() => {
    if (!alimentoSelecionado) return 0;
    const qtd = parseFloat(quantidade) || 0;
    if (alimentoSelecionado.unidade_padrao === 'g' || alimentoSelecionado.unidade_padrao === 'ml') {
      return Math.round((alimentoSelecionado.calorias_por_100g * qtd) / 100);
    }
    return Math.round(
      (alimentoSelecionado.calorias_por_100g * alimentoSelecionado.peso_unidade_g * qtd) / 100
    );
  }, [alimentoSelecionado, quantidade]);

  const salvarPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSalvando(true);
    const calc = calcularMetabolismo({
      pesoAtual,
      metaPeso,
      alturaCm,
      idade,
      sexo,
      nivelAtividade,
    });

    const { error } = await supabase.from('perfis_metabolicos').upsert(
      {
        user_id: userId,
        peso_atual: pesoAtual,
        meta_peso: metaPeso,
        altura_cm: alturaCm,
        idade,
        sexo,
        nivel_atividade: nivelAtividade,
        meta_calorica_diaria: calc.metaCalorica,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (!error) {
      setMetaCalorica(calc.metaCalorica);
      setMostrarPerfil(false);
    }
    setSalvando(false);
  };

  const adicionarRefeicao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !alimentoSelecionado) return;
    setSalvando(true);

    const { error } = await supabase.from('refeicoes').insert({
      user_id: userId,
      data: dataSelecionada,
      tipo_refeicao: tipoRefeicao,
      alimento_nome: alimentoSelecionado.nome,
      quantidade: parseFloat(quantidade) || 1,
      unidade: alimentoSelecionado.unidade_padrao,
      calorias: caloriasEstimadas,
    });

    if (!error) {
      setAlimentoSelecionado(null);
      setBusca('');
      setQuantidade('100');
      await carregarDados(userId);
    }
    setSalvando(false);
  };

  const salvarAlimentoCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !novoNome.trim() || !novasKcal100) return;

    const { error } = await supabase.from('alimentos_custom').insert({
      user_id: userId,
      nome: novoNome.trim(),
      calorias_por_100g: parseFloat(novasKcal100),
      unidade_padrao: 'g',
      peso_unidade_g: 100,
    });

    if (!error) {
      setNovoNome('');
      setNovasKcal100('');
      setMostrarNovoAlimento(false);
      await carregarDados(userId);
    }
  };

  const removerRefeicao = async (id: string) => {
    if (!userId) return;
    await supabase.from('refeicoes').delete().eq('id', id);
    await carregarDados(userId);
  };

  const refeicoesDia = refeicoesSemana.filter((r) => r.data === dataSelecionada);
  const totalDia = Math.round(refeicoesDia.reduce((acc, r) => acc + Number(r.calorias), 0));
  const restante = metaCalorica - totalDia;
  const percentual = Math.min(100, Math.round((totalDia / metaCalorica) * 100));

  // Dados para gráfico dos últimos 7 dias
  const dadosGrafico = useMemo(() => {
  if (!dataSelecionada) return [];
  const [ano, mes, dia] = dataSelecionada.split('-').map(Number);
  const base = new Date(ano, mes - 1, dia);
  const dias = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const iso = d.toISOString().split('T')[0];
    const label = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    const soma = Math.round(
      refeicoesSemana
        .filter((r) => r.data === iso)
        .reduce((acc, r) => acc + Number(r.calorias), 0)
    );
    dias.push({ dia: label, calorias: soma });
  }
  return dias;
}, [refeicoesSemana, dataSelecionada]);

  const totalSemana = dadosGrafico.reduce((acc, d) => acc + d.calorias, 0);

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          {/* Cabeçalho */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <Flame className="w-6 h-6 text-orange-500" />
                Módulo Forte
              </h2>
              <p className="text-sm text-slate-500">
                Controlo de défice calórico diário e semanal
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dataSelecionada}
                onChange={(e) => setDataSelecionada(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
              <button
                onClick={() => setMostrarPerfil(!mostrarPerfil)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                Meta
              </button>
            </div>
          </div>

          {/* Formulário de Perfil Metabólico */}
          {mostrarPerfil && (
            <form
              onSubmit={salvarPerfil}
              className="bg-white p-6 rounded-3xl border border-emerald-200 shadow-xs space-y-4"
            >
              <h3 className="font-bold text-slate-900">O teu Perfil Metabólico</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Peso atual (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={pesoAtual}
                    onChange={(e) => setPesoAtual(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Meta de peso (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={metaPeso}
                    onChange={(e) => setMetaPeso(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Altura (cm)</label>
                  <input
                    type="number"
                    value={alturaCm}
                    onChange={(e) => setAlturaCm(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Idade</label>
                  <input
                    type="number"
                    value={idade}
                    onChange={(e) => setIdade(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Sexo</label>
                  <select
                    value={sexo}
                    onChange={(e) => setSexo(e.target.value as 'M' | 'F')}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="M">Masculino</option>
                    <option value="F">Feminino</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Atividade Física</label>
                  <select
                    value={nivelAtividade}
                    onChange={(e) => setNivelAtividade(e.target.value as NivelAtividade)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="sedentario">Sedentário</option>
                    <option value="leve">Leve (1-3x/sem)</option>
                    <option value="moderado">Moderado (3-5x/sem)</option>
                    <option value="intenso">Intenso (6-7x/sem)</option>
                    <option value="muito_intenso">Muito intenso</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={salvando}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
              >
                Calcular e Guardar Meta
              </button>
            </form>
          )}

          {/* Resumo Diário */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Consumido no dia
                </p>
                <p className="text-3xl font-bold text-slate-900">
                  {totalDia} <span className="text-base font-normal text-slate-500">/ {metaCalorica} kcal</span>
                </p>
              </div>
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                  restante >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                {restante >= 0 ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Faltam {restante} kcal para a meta
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4" />
                    Ultrapassaste {Math.abs(restante)} kcal
                  </>
                )}
              </div>
            </div>

            <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  restante >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
                style={{ width: `${percentual}%` }}
              />
            </div>
          </div>

          {/* Registo de Refeição */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Utensils className="w-4 h-4 text-emerald-600" />
                Adicionar Alimento
              </h3>
              <button
                type="button"
                onClick={() => setMostrarNovoAlimento(!mostrarNovoAlimento)}
                className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                + Cadastrar alimento personalizado
              </button>
            </div>

            {mostrarNovoAlimento && (
              <form onSubmit={salvarAlimentoCustom} className="p-4 rounded-2xl bg-slate-50 flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-[180px]">
                  <label className="text-xs font-semibold text-slate-600">Nome do alimento</label>
                  <input
                    type="text"
                    required
                    value={novoNome}
                    onChange={(e) => setNovoNome(e.target.value)}
                    placeholder="Ex: Vitamina de banana"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                  />
                </div>
                <div className="w-36">
                  <label className="text-xs font-semibold text-slate-600">Kcal por 100g</label>
                  <input
                    type="number"
                    required
                    value={novasKcal100}
                    onChange={(e) => setNovasKcal100(e.target.value)}
                    placeholder="120"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
                >
                  Guardar
                </button>
              </form>
            )}

            <form onSubmit={adicionarRefeicao} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2 relative">
                  <label className="text-xs font-semibold text-slate-600">Procurar alimento</label>
                  <div className="relative mt-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={busca}
                      onChange={(e) => {
                        setBusca(e.target.value);
                        setAlimentoSelecionado(null);
                      }}
                      placeholder="Ex: arroz, frango, ovo, pão..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  {resultadosBusca.length > 0 && !alimentoSelecionado && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
                      {resultadosBusca.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setAlimentoSelecionado(item);
                            setBusca(item.nome);
                            setQuantidade(item.unidade_padrao === 'g' || item.unidade_padrao === 'ml' ? '100' : '1');
                          }}
                          className="w-full text-left px-4 py-2.5 text-sm hover:bg-emerald-50 flex justify-between items-center cursor-pointer"
                        >
                          <span className="font-medium text-slate-800">{item.nome}</span>
                          <span className="text-xs text-slate-500">{item.calorias_por_100g} kcal/100g</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Refeição</label>
                  <select
                    value={tipoRefeicao}
                    onChange={(e) => setTipoRefeicao(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {TIPOS_REFEICAO.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              {alimentoSelecionado && (
                <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                  <div className="flex items-center gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-600">
                        Quantidade ({alimentoSelecionado.unidade_padrao})
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={quantidade}
                        onChange={(e) => setQuantidade(e.target.value)}
                        className="w-28 mt-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Estimativa</p>
                      <p className="text-lg font-bold text-emerald-700">{caloriasEstimadas} kcal</p>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={salvando}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Registar
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Lista do Dia + Gráfico Semanal */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900">Refeições de {dataSelecionada}</h3>
              {refeicoesDia.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">
                  Nenhum alimento registado neste dia.
                </p>
              ) : (
                <div className="space-y-2">
                  {refeicoesDia.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{r.alimento_nome}</p>
                        <p className="text-xs text-slate-500">
                          {r.tipo_refeicao} • {r.quantidade} {r.unidade}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-orange-600">
                          {Math.round(Number(r.calorias))} kcal
                        </span>
                        <button
                          onClick={() => removerRefeicao(r.id)}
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
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900">Últimos 7 dias</h3>
                <span className="text-xs font-semibold text-slate-500">
                  Total: {totalSemana} kcal
                </span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dadosGrafico}>
                    <XAxis dataKey="dia" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <ReferenceLine y={metaCalorica} stroke="#10b981" strokeDasharray="4 4" />
                    <Bar dataKey="calorias" fill="#f97316" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
