'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';

type TipoBloco = 'estudo' | 'revisao' | 'prova' | 'tarefa';
type Prioridade = 'baixa' | 'media' | 'alta';

interface BlocoEstudo {
  id: string;
  data: string;
  hora_inicio: string;
  duracao_min: number;
  materia: string;
  titulo: string;
  tipo: TipoBloco;
  prioridade: Prioridade;
  concluido: boolean;
}

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const TIPO_BADGE: Record<TipoBloco, { label: string; cor: string }> = {
  estudo: { label: 'Estudo', cor: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  revisao: { label: 'Revisão', cor: 'bg-sky-50 text-sky-700 border-sky-200' },
  prova: { label: 'Prova', cor: 'bg-rose-50 text-rose-700 border-rose-200' },
  tarefa: { label: 'Tarefa', cor: 'bg-amber-50 text-amber-700 border-amber-200' },
};

const PRIORIDADE_COR: Record<Prioridade, string> = {
  baixa: 'text-slate-500',
  media: 'text-amber-600',
  alta: 'text-rose-600 font-semibold',
};

function formatarISO(ano: number, mesZero: number, dia: number): string {
  return `${ano}-${String(mesZero + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function formatarDataPorExtenso(iso: string): string {
  if (!iso) return 'Carregando...';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  });
}

function formatarDuracao(min: number): string {
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r > 0 ? `${h}h ${r}min` : `${h}h`;
}

export default function EstudosPage() {
  const [hojeISO, setHojeISO] = useState('');
  const [dataSelecionada, setDataSelecionada] = useState('');
  const [mesVisivel, setMesVisivel] = useState<{ ano: number; mes: number } | null>(null);

  const [blocosMes, setBlocosMes] = useState<BlocoEstudo[]>([]);
  const [carregando, setCarregando] = useState(true);

  // Modal de novo bloco
  const [modalAberto, setModalAberto] = useState(false);
  const [horaInicio, setHoraInicio] = useState('19:00');
  const [duracaoMin, setDuracaoMin] = useState('60');
  const [materia, setMateria] = useState('');
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState<TipoBloco>('estudo');
  const [prioridade, setPrioridade] = useState<Prioridade>('media');
  const [salvando, setSalvando] = useState(false);

  // Inicializa datas apenas no cliente (evita erro de prerender no Next.js)
  useEffect(() => {
    const agora = new Date();
    const iso = formatarISO(agora.getFullYear(), agora.getMonth(), agora.getDate());
    setHojeISO(iso);
    setDataSelecionada(iso);
    setMesVisivel({ ano: agora.getFullYear(), mes: agora.getMonth() });
  }, []);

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

    const primeiroDia = formatarISO(mesVisivel.ano, mesVisivel.mes, 1);
    const ultimoDiaNum = new Date(mesVisivel.ano, mesVisivel.mes + 1, 0).getDate();
    const ultimoDia = formatarISO(mesVisivel.ano, mesVisivel.mes, ultimoDiaNum);

    const { data, error } = await supabase
      .from('estudos_agenda')
      .select('*')
      .eq('user_id', user.id)
      .gte('data', primeiroDia)
      .lte('data', ultimoDia)
      .order('hora_inicio', { ascending: true });

    if (!error && data) {
      setBlocosMes(data as BlocoEstudo[]);
    }
    setCarregando(false);
  }, [mesVisivel]);

  useEffect(() => {
    carregarMes();
  }, [carregarMes]);

  // Mapa de indicadores por dia para desenhar as bolinhas no calendário
  const indicadoresPorDia = useMemo(() => {
    const mapa: Record<string, { total: number; concluidos: number; temProva: boolean }> = {};
    for (const b of blocosMes) {
      if (!mapa[b.data]) {
        mapa[b.data] = { total: 0, concluidos: 0, temProva: false };
      }
      mapa[b.data].total += 1;
      if (b.concluido) mapa[b.data].concluidos += 1;
      if (b.tipo === 'prova') mapa[b.data].temProva = true;
    }
    return mapa;
  }, [blocosMes]);

  const blocosDoDia = useMemo(() => {
    return blocosMes
      .filter((b) => b.data === dataSelecionada)
      .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
  }, [blocosMes, dataSelecionada]);

  const resumoDia = useMemo(() => {
    const total = blocosDoDia.length;
    const concluidos = blocosDoDia.filter((b) => b.concluido).length;
    const minutos = blocosDoDia.reduce((acc, b) => acc + Number(b.duracao_min || 0), 0);
    return { total, concluidos, minutos };
  }, [blocosDoDia]);

  const celulasCalendario = useMemo(() => {
    if (!mesVisivel) return [];
    const primeiroDiaSemana = new Date(mesVisivel.ano, mesVisivel.mes, 1).getDay();
    const diasNoMes = new Date(mesVisivel.ano, mesVisivel.mes + 1, 0).getDate();

    const celulas: ({ dia: number; iso: string } | null)[] = [];
    for (let i = 0; i < primeiroDiaSemana; i++) celulas.push(null);
    for (let dia = 1; dia <= diasNoMes; dia++) {
      celulas.push({ dia, iso: formatarISO(mesVisivel.ano, mesVisivel.mes, dia) });
    }
    return celulas;
  }, [mesVisivel]);

  const tituloMes = useMemo(() => {
    if (!mesVisivel) return '';
    return new Date(mesVisivel.ano, mesVisivel.mes, 1).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
  }, [mesVisivel]);

  function mudarMes(delta: number) {
    if (!mesVisivel) return;
    const nova = new Date(mesVisivel.ano, mesVisivel.mes + delta, 1);
    setMesVisivel({ ano: nova.getFullYear(), mes: nova.getMonth() });
  }

  function irParaHoje() {
    if (!hojeISO) return;
    const [y, m] = hojeISO.split('-').map(Number);
    setMesVisivel({ ano: y, mes: m - 1 });
    setDataSelecionada(hojeISO);
  }

  function abrirModal() {
    setHoraInicio('19:00');
    setDuracaoMin('60');
    setMateria('');
    setTitulo('');
    setTipo('estudo');
    setPrioridade('media');
    setModalAberto(true);
  }

  async function salvarBloco(e: React.FormEvent) {
    e.preventDefault();
    if (!materia.trim() || !titulo.trim() || !dataSelecionada) return;

    setSalvando(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSalvando(false);
      return;
    }

    const { error } = await supabase.from('estudos_agenda').insert({
      user_id: user.id,
      data: dataSelecionada,
      hora_inicio: horaInicio,
      duracao_min: Math.max(10, Number(duracaoMin) || 60),
      materia: materia.trim(),
      titulo: titulo.trim(),
      tipo,
      prioridade,
      concluido: false,
    });

    setSalvando(false);
    if (!error) {
      setModalAberto(false);
      carregarMes();
    }
  }

  async function alternarConcluido(bloco: BlocoEstudo) {
    const novoEstado = !bloco.concluido;
    setBlocosMes((prev) =>
      prev.map((b) => (b.id === bloco.id ? { ...b, concluido: novoEstado } : b))
    );
    await supabase
      .from('estudos_agenda')
      .update({ concluido: novoEstado })
      .eq('id', bloco.id);
  }

  async function excluirBloco(id: string) {
    setBlocosMes((prev) => prev.filter((b) => b.id !== id));
    await supabase.from('estudos_agenda').delete().eq('id', id);
  }

  return (
    <AuthGuard>
      <AppShell>
        <div className="max-w-6xl mx-auto space-y-6 pb-12">
          {/* Cabeçalho */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Agenda de Estudos</h1>
              <p className="text-sm text-slate-500">
                Organize suas matérias, revisões e provas no calendário e acompanhe sua rotina diária
              </p>
            </div>

            <div className="flex items-center gap-2 self-start">
              <button
                onClick={irParaHoje}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Ir para hoje
              </button>
              <button
                onClick={abrirModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Novo bloco
              </button>
            </div>
          </div>

          {/* Grid Principal: Calendário à esquerda + Planner Diário à direita */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Calendário Mensal */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => mudarMes(-1)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
                  aria-label="Mês anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <h2 className="text-sm font-bold text-slate-800 capitalize">
                  {tituloMes}
                </h2>
                <button
                  onClick={() => mudarMes(1)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
                  aria-label="Próximo mês"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {DIAS_SEMANA.map((d) => (
                  <div key={d} className="text-[11px] font-semibold text-slate-400 py-1">
                    {d}
                  </div>
                ))}

                {celulasCalendario.map((celula, idx) => {
                  if (!celula) return <div key={`vazio-${idx}`} />;

                  const info = indicadoresPorDia[celula.iso];
                  const selecionado = celula.iso === dataSelecionada;
                  const ehHoje = celula.iso === hojeISO;

                  let corBolinha = '';
                  if (info) {
                    if (info.temProva) corBolinha = 'bg-rose-500';
                    else if (info.concluidos === info.total) corBolinha = 'bg-emerald-500';
                    else corBolinha = 'bg-amber-500';
                  }

                  return (
                    <button
                      key={celula.iso}
                      onClick={() => setDataSelecionada(celula.iso)}
                      className={`relative h-11 rounded-2xl flex flex-col items-center justify-center text-sm transition ${
                        selecionado
                          ? 'bg-emerald-600 text-white font-bold shadow-sm'
                          : ehHoje
                          ? 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-200'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{celula.dia}</span>
                      {info && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                            selecionado ? 'bg-white' : corBolinha
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Legenda */}
              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" /> Pendente
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Concluído
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500" /> Prova
                </span>
              </div>
            </div>

            {/* Planner Diário (Agenda do dia selecionado) */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <CalendarIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 capitalize">
                      {formatarDataPorExtenso(dataSelecionada)}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {resumoDia.concluidos}/{resumoDia.total} concluídos ·{' '}
                      {formatarDuracao(resumoDia.minutos)} planejados
                    </p>
                  </div>
                </div>

                <button
                  onClick={abrirModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar neste dia
                </button>
              </div>

              {carregando ? (
                <div className="flex justify-center py-12 text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : blocosDoDia.length === 0 ? (
                <div className="text-center py-12 space-y-2">
                  <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-medium text-slate-600">
                    Nenhum bloco agendado para este dia
                  </p>
                  <p className="text-xs text-slate-400">
                    Clique em &quot;Adicionar neste dia&quot; para montar sua rotina.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {blocosDoDia.map((bloco) => {
                    const badge = TIPO_BADGE[bloco.tipo] || TIPO_BADGE.estudo;
                    return (
                      <div
                        key={bloco.id}
                        className={`flex items-start gap-3 p-4 rounded-2xl border transition ${
                          bloco.concluido
                            ? 'bg-slate-50/70 border-slate-200/70 opacity-75'
                            : 'bg-white border-slate-200 hover:border-emerald-300'
                        }`}
                      >
                        <button
                          onClick={() => alternarConcluido(bloco)}
                          className="mt-0.5 text-emerald-600 hover:scale-105 transition"
                          aria-label="Marcar como concluído"
                        >
                          {bloco.concluido ? (
                            <CheckCircle2 className="w-5 h-5" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-300 hover:text-emerald-500" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg">
                              <Clock className="w-3 h-3 text-slate-500" />
                              {bloco.hora_inicio} · {formatarDuracao(bloco.duracao_min)}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg border ${badge.cor}`}
                            >
                              {badge.label}
                            </span>
                            <span className="text-xs font-semibold text-emerald-700">
                              {bloco.materia}
                            </span>
                          </div>

                          <p
                            className={`text-sm font-medium ${
                              bloco.concluido
                                ? 'line-through text-slate-400'
                                : 'text-slate-800'
                            }`}
                          >
                            {bloco.titulo}
                          </p>

                          <p className={`text-[11px] capitalize ${PRIORIDADE_COR[bloco.prioridade]}`}>
                            Prioridade {bloco.prioridade}
                          </p>
                        </div>

                        <button
                          onClick={() => excluirBloco(bloco.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          aria-label="Excluir bloco"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Novo Bloco */}
        {modalAberto && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-md shadow-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Novo bloco na agenda</h3>
                  <p className="text-xs text-slate-500 capitalize">
                    {formatarDataPorExtenso(dataSelecionada)}
                  </p>
                </div>
                <button
                  onClick={() => setModalAberto(false)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={salvarBloco} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Horário
                    </label>
                    <input
                      type="time"
                      required
                      value={horaInicio}
                      onChange={(e) => setHoraInicio(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Duração (minutos)
                    </label>
                    <input
                      type="number"
                      min={10}
                      step={5}
                      required
                      value={duracaoMin}
                      onChange={(e) => setDuracaoMin(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Matéria
                  </label>
                  <input
                    required
                    value={materia}
                    onChange={(e) => setMateria(e.target.value)}
                    placeholder="Ex: Matemática, Português, Direito..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Conteúdo / Tarefa
                  </label>
                  <input
                    required
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Ex: Funções do 2º grau + 15 exercícios"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Tipo
                    </label>
                    <select
                      value={tipo}
                      onChange={(e) => setTipo(e.target.value as TipoBloco)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                    >
                      <option value="estudo">Estudo</option>
                      <option value="revisao">Revisão</option>
                      <option value="prova">Prova</option>
                      <option value="tarefa">Tarefa</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Prioridade
                    </label>
                    <select
                      value={prioridade}
                      onChange={(e) => setPrioridade(e.target.value as Prioridade)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                    >
                      <option value="baixa">Baixa</option>
                      <option value="media">Média</option>
                      <option value="alta">Alta</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full py-2.5 rounded-2xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 transition inline-flex items-center justify-center gap-2 mt-2"
                >
                  {salvando && <Loader2 className="w-4 h-4 animate-spin" />}
                  Salvar na agenda
                </button>
              </form>
            </div>
          </div>
        )}
      </AppShell>
    </AuthGuard>
  );
}
