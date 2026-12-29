'use client';

import { useEffect, useState, useMemo } from 'react';
import AuthGuard from '@/components/AuthGuard';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';
import { dataHojeISO } from '@/lib/calculos';
import {
  GraduationCap,
  BookOpen,
  Clock,
  Target,
  Plus,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';

interface Materia {
  id: string;
  nome: string;
  meta_horas_semanais: number;
}

interface SessaoEstudo {
  id: string;
  materia_id: string;
  materia_nome: string;
  data: string;
  minutos: number;
  topico: string | null;
  questoes_feitas: number;
  questoes_acertadas: number;
}

export default function EstudosPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [dataSessao, setDataSessao] = useState('');

  // Dados
  const [materias, setMaterias] = useState<Materia[]>([]);
  const [sessoes, setSessoes] = useState<SessaoEstudo[]>([]);

  // Formulário Nova Matéria
  const [novaMateria, setNovaMateria] = useState('');
  const [metaHoras, setMetaHoras] = useState('4');

  // Formulário Nova Sessão
  const [materiaSelecionadaId, setMateriaSelecionadaId] = useState('');
  const [topico, setTopico] = useState('');
  const [minutos, setMinutos] = useState('60');
  const [questoesFeitas, setQuestoesFeitas] = useState('');
  const [questoesAcertadas, setQuestoesAcertadas] = useState('');
  const [salvando, setSalvando] = useState(false);

  const carregarDados = async (uid: string, hojeISO: string) => {
    const { data: mats } = await supabase
      .from('materias_estudo')
      .select('*')
      .eq('user_id', uid)
      .order('nome');

    if (mats) {
      setMaterias(mats);
      if (mats.length > 0 && !materiaSelecionadaId) {
        setMateriaSelecionadaId(mats[0].id);
      }
    }

    // Últimos 7 dias
    const [ano, mes, dia] = hojeISO.split('-').map(Number);
    const inicio = new Date(ano, mes - 1, dia);
    inicio.setDate(inicio.getDate() - 6);
    const dataInicio = inicio.toISOString().split('T')[0];

    const { data: sess } = await supabase
      .from('sessoes_estudo')
      .select('*')
      .eq('user_id', uid)
      .gte('data', dataInicio)
      .order('data', { ascending: false })
      .order('created_at', { ascending: false });

    if (sess) setSessoes(sess);
  };

  useEffect(() => {
    const hoje = dataHojeISO();
    setDataSessao(hoje);

    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserId(data.user.id);
        carregarDados(data.user.id, hoje);
      }
    });
  }, []);

  const adicionarMateria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !novaMateria.trim()) return;
    setSalvando(true);

    const { error } = await supabase.from('materias_estudo').insert({
      user_id: userId,
      nome: novaMateria.trim(),
      meta_horas_semanais: parseFloat(metaHoras) || 4,
    });

    if (!error) {
      setNovaMateria('');
      setMetaHoras('4');
      await carregarDados(userId, dataSessao || dataHojeISO());
    }
    setSalvando(false);
  };

  const removerMateria = async (id: string) => {
    if (!userId) return;
    await supabase.from('materias_estudo').delete().eq('id', id);
    await carregarDados(userId, dataSessao || dataHojeISO());
  };

  const adicionarSessao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !materiaSelecionadaId || !minutos) return;

    const materiaObj = materias.find((m) => m.id === materiaSelecionadaId);
    if (!materiaObj) return;

    setSalvando(true);
    const feitas = parseInt(questoesFeitas) || 0;
    const acertadas = Math.min(feitas, parseInt(questoesAcertadas) || 0);

    const { error } = await supabase.from('sessoes_estudo').insert({
      user_id: userId,
      materia_id: materiaObj.id,
      materia_nome: materiaObj.nome,
      data: dataSessao,
      minutos: parseInt(minutos) || 30,
      topico: topico.trim() || null,
      questoes_feitas: feitas,
      questoes_acertadas: acertadas,
    });

    if (!error) {
      setTopico('');
      setMinutos('60');
      setQuestoesFeitas('');
      setQuestoesAcertadas('');
      await carregarDados(userId, dataSessao || dataHojeISO());
    }
    setSalvando(false);
  };

  const removerSessao = async (id: string) => {
    if (!userId) return;
    await supabase.from('sessoes_estudo').delete().eq('id', id);
    await carregarDados(userId, dataSessao || dataHojeISO());
  };

  // Métricas da semana
  const { totalHorasSemana, taxaAcerto, totalQuestoes } = useMemo(() => {
    const mins = sessoes.reduce((acc, s) => acc + Number(s.minutos), 0);
    const feitas = sessoes.reduce((acc, s) => acc + Number(s.questoes_feitas || 0), 0);
    const certas = sessoes.reduce((acc, s) => acc + Number(s.questoes_acertadas || 0), 0);
    return {
      totalHorasSemana: (mins / 60).toFixed(1),
      totalQuestoes: feitas,
      taxaAcerto: feitas > 0 ? Math.round((certas / feitas) * 100) : 0,
    };
  }, [sessoes]);

  // Progresso e gráfico por matéria
  const dadosPorMateria = useMemo(() => {
    return materias.map((m) => {
      const mins = sessoes
        .filter((s) => s.materia_id === m.id)
        .reduce((acc, s) => acc + Number(s.minutos), 0);
      const horas = Number((mins / 60).toFixed(1));
      const percentual = Math.min(100, Math.round((horas / Number(m.meta_horas_semanais)) * 100));
      return {
        ...m,
        horas,
        percentual,
      };
    });
  }, [materias, sessoes]);

  return (
    <AuthGuard>
      <AppShell>
        <div className="space-y-6">
          {/* Cabeçalho */}
          <div>
            <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-6 h-6 text-indigo-600" />
              Módulo Estudos
            </h2>
            <p className="text-sm text-slate-500">
              Organiza as tuas matérias, metas semanais e desempenho em questões
            </p>
          </div>

          {/* Cartões de Análise */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Estudado (7 dias)</span>
                <Clock className="w-4 h-4 text-indigo-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2">
                {totalHorasSemana} <span className="text-sm font-normal text-slate-500">horas</span>
              </p>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Precisão em Questões</span>
                <Target className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-emerald-600 mt-2">
                {totalQuestoes > 0 ? `${taxaAcerto}%` : '--'}
                <span className="text-xs font-normal text-slate-500 ml-2">
                  ({totalQuestoes} feitas)
                </span>
              </p>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Matérias Ativas</span>
                <BookOpen className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2">{materias.length}</p>
            </div>
          </div>

          {/* Gestão de Matérias */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-5">
            <h3 className="font-bold text-slate-900">Minhas Matérias e Metas Semanais</h3>

            <form onSubmit={adicionarMateria} className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="text-xs font-semibold text-slate-600">Nome da Matéria</label>
                <input
                  type="text"
                  required
                  value={novaMateria}
                  onChange={(e) => setNovaMateria(e.target.value)}
                  placeholder="Ex: Cálculo I, Direito Constitucional, Anatomia..."
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="w-40">
                <label className="text-xs font-semibold text-slate-600">Meta semanal (h)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={metaHoras}
                  onChange={(e) => setMetaHoras(e.target.value)}
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={salvando}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Adicionar
              </button>
            </form>

            {dadosPorMateria.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">
                Adiciona a tua primeira matéria acima para começar a organizar os estudos.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dadosPorMateria.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-slate-800">{m.nome}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-indigo-700">
                          {m.horas}h / {m.meta_horas_semanais}h
                        </span>
                        <button
                          onClick={() => removerMateria(m.id)}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remover matéria"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          m.percentual >= 100 ? 'bg-emerald-500' : 'bg-indigo-500'
                        }`}
                        style={{ width: `${m.percentual}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Registar Sessão de Estudo */}
          {materias.length > 0 && (
            <form
              onSubmit={adicionarSessao}
              className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4"
            >
              <h3 className="font-bold text-slate-900">Registar Sessão de Estudo</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Matéria</label>
                  <select
                    value={materiaSelecionadaId}
                    onChange={(e) => setMateriaSelecionadaId(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {materias.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Tópico / Assunto</label>
                  <input
                    type="text"
                    value={topico}
                    onChange={(e) => setTopico(e.target.value)}
                    placeholder="Ex: Derivadas, Cap. 3..."
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Tempo (minutos)</label>
                  <input
                    type="number"
                    min="5"
                    required
                    value={minutos}
                    onChange={(e) => setMinutos(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Questões (Feitas / Certas)
                  </label>
                  <div className="flex gap-2 mt-1">
                    <input
                      type="number"
                      min="0"
                      value={questoesFeitas}
                      onChange={(e) => setQuestoesFeitas(e.target.value)}
                      placeholder="Feitas"
                      className="w-1/2 px-2.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                    <input
                      type="number"
                      min="0"
                      value={questoesAcertadas}
                      onChange={(e) => setQuestoesAcertadas(e.target.value)}
                      placeholder="Certas"
                      className="w-1/2 px-2.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Data</label>
                  <input
                    type="date"
                    required
                    value={dataSessao}
                    onChange={(e) => setDataSessao(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={salvando}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Guardar Sessão
              </button>
            </form>
          )}

          {/* Histórico + Gráfico */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900">Sessões Recentes (7 dias)</h3>
              {sessoes.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  Nenhuma sessão registada nos últimos 7 dias.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {sessoes.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          {s.materia_nome}
                          {s.topico ? ` — ${s.topico}` : ''}
                        </p>
                        <p className="text-xs text-slate-500">
                          {s.data}
                          {s.questoes_feitas > 0 &&
                            ` • ${s.questoes_acertadas}/${s.questoes_feitas} acertos`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-indigo-600">{s.minutos} min</span>
                        <button
                          onClick={() => removerSessao(s.id)}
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
              <h3 className="font-bold text-slate-900">Horas por Matéria (7 dias)</h3>
              {dadosPorMateria.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  Adiciona matérias e sessões para ver o gráfico.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dadosPorMateria}>
                      <XAxis dataKey="nome" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(val: unknown) => `${val} h`} />
                      <Bar dataKey="horas" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                    </BarChart>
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
