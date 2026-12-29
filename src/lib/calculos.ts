export type NivelAtividade =
  | 'sedentario'
  | 'leve'
  | 'moderado'
  | 'intenso'
  | 'muito_intenso';

const FATORES_ATIVIDADE: Record<NivelAtividade, number> = {
  sedentario: 1.2,
  leve: 1.375,
  moderado: 1.55,
  intenso: 1.725,
  muito_intenso: 1.9,
};

export function calcularMetabolismo(params: {
  pesoAtual: number;
  metaPeso: number;
  alturaCm: number;
  idade: number;
  sexo: 'M' | 'F';
  nivelAtividade: NivelAtividade;
}) {
  const { pesoAtual, metaPeso, alturaCm, idade, sexo, nivelAtividade } = params;

  // Fórmula de Mifflin-St Jeor
  const tmb =
    sexo === 'M'
      ? 10 * pesoAtual + 6.25 * alturaCm - 5 * idade + 5
      : 10 * pesoAtual + 6.25 * alturaCm - 5 * idade - 161;

  const gastoDiario = Math.round(tmb * FATORES_ATIVIDADE[nivelAtividade]);

  // Défice seguro de 500 kcal para perda de peso (com piso mínimo de segurança)
  let metaCalorica = gastoDiario;
  if (metaPeso < pesoAtual) {
    const pisoMinimo = sexo === 'M' ? 1500 : 1200;
    metaCalorica = Math.max(pisoMinimo, gastoDiario - 500);
  } else if (metaPeso > pesoAtual) {
    metaCalorica = gastoDiario + 300;
  }

  return {
    tmb: Math.round(tmb),
    gastoDiario,
    metaCalorica: Math.round(metaCalorica),
  };
}

export function dataHojeISO() {
  const hoje = new Date();
  const offset = hoje.getTimezoneOffset();
  const local = new Date(hoje.getTime() - offset * 60 * 1000);
  return local.toISOString().split('T')[0];
}
