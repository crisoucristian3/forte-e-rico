import { NextRequest, NextResponse } from 'next/server';

interface AlimentoIA {
  nome: string;
  quantidade: string;
  calorias: number;
  proteinas: number;
  carboidratos: number;
  gorduras: number;
}

// Base instantânea (0ms) para itens simples do dia a dia
const BASE_RAPIDA: Record<string, AlimentoIA> = {
  cafe: { nome: 'Café preto sem açúcar', quantidade: '1 xícara (100ml)', calorias: 2, proteinas: 0.1, carboidratos: 0, gorduras: 0 },
  'cafe com leite': { nome: 'Café com leite', quantidade: '1 xícara (200ml)', calorias: 75, proteinas: 3.5, carboidratos: 5.5, gorduras: 4 },
  arroz: { nome: 'Arroz branco cozido', quantidade: '100g', calorias: 128, proteinas: 2.5, carboidratos: 28.1, gorduras: 0.2 },
  feijao: { nome: 'Feijão carioca cozido', quantidade: '1 concha (100g)', calorias: 76, proteinas: 4.8, carboidratos: 13.6, gorduras: 0.5 },
  ovo: { nome: 'Ovo cozido', quantidade: '1 unidade (50g)', calorias: 73, proteinas: 6.5, carboidratos: 0.6, gorduras: 4.8 },
  'ovo mexido': { nome: 'Ovo mexido', quantidade: '2 unidades (100g)', calorias: 155, proteinas: 11, carboidratos: 1.5, gorduras: 11.5 },
  frango: { nome: 'Peito de frango grelhado', quantidade: '100g', calorias: 159, proteinas: 32, carboidratos: 0, gorduras: 2.5 },
  pao: { nome: 'Pão francês', quantidade: '1 unidade (50g)', calorias: 150, proteinas: 4, carboidratos: 29.3, gorduras: 1.6 },
  'pao frances': { nome: 'Pão francês', quantidade: '1 unidade (50g)', calorias: 150, proteinas: 4, carboidratos: 29.3, gorduras: 1.6 },
  tapioca: { nome: 'Tapioca simples', quantidade: '1 unidade (80g)', calorias: 192, proteinas: 0, carboidratos: 48, gorduras: 0 },
  cuscuz: { nome: 'Cuscuz de milho cozido', quantidade: '100g', calorias: 113, proteinas: 2.2, carboidratos: 25.3, gorduras: 0.7 },
  banana: { nome: 'Banana prata', quantidade: '1 unidade (70g)', calorias: 68, proteinas: 0.9, carboidratos: 18.2, gorduras: 0.1 },
  maca: { nome: 'Maçã', quantidade: '1 unidade (130g)', calorias: 72, proteinas: 0.4, carboidratos: 19, gorduras: 0.2 },
  leite: { nome: 'Leite integral', quantidade: '1 copo (200ml)', calorias: 122, proteinas: 6.4, carboidratos: 9.4, gorduras: 6.4 },
  whey: { nome: 'Whey Protein', quantidade: '1 scoop (30g)', calorias: 120, proteinas: 24, carboidratos: 3, gorduras: 1.5 },
  aveia: { nome: 'Aveia em flocos', quantidade: '2 colheres (30g)', calorias: 118, proteinas: 4.2, carboidratos: 20, gorduras: 2.5 },
};

const MODELOS = [
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { descricao?: string };
    const descricao = body.descricao?.trim();

    if (!descricao) {
      return NextResponse.json(
        { error: 'Informe o alimento e a quantidade.' },
        { status: 400 }
      );
    }

    // 1. Tenta resposta instantânea na base local
    const chave = normalizar(descricao);
    if (BASE_RAPIDA[chave]) {
      return NextResponse.json(BASE_RAPIDA[chave]);
    }

    // 2. Se não estiver na base local (ex: quantidade específica ou prato composto), chama a IA
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Chave GEMINI_API_KEY não configurada no servidor.' },
        { status: 500 }
      );
    }

    const prompt = `Nutricionista TACO. Retorne APENAS JSON para "${descricao}":
{"nome":"Nome em PT-BR","quantidade":"Porção","calorias":0,"proteinas":0,"carboidratos":0,"gorduras":0}`;

    let lastStatus = 502;

    for (const modelo of MODELOS) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(6000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
  responseMimeType: 'application/json',
  temperature: 0.1,
  maxOutputTokens: 150,
  ...(modelo.startsWith('gemini-2.5')
    ? { thinkingConfig: { thinkingBudget: 0 } }
    : {}),
},
            }),
          }
        );

        if (response.ok) {
          const data = await response.json();
          const rawText: string | undefined =
            data?.candidates?.[0]?.content?.parts?.[0]?.text;

          if (!rawText) continue;

          const limpo = rawText.replace(/```json|```/g, '').trim();
          const parsed = JSON.parse(limpo) as AlimentoIA;

          return NextResponse.json({
            nome: String(parsed.nome || descricao),
            quantidade: String(parsed.quantidade || '1 porção'),
            calorias: Math.round(Number(parsed.calorias) || 0),
            proteinas: Number((Number(parsed.proteinas) || 0).toFixed(1)),
            carboidratos: Number((Number(parsed.carboidratos) || 0).toFixed(1)),
            gorduras: Number((Number(parsed.gorduras) || 0).toFixed(1)),
          });
        }

        lastStatus = response.status;
      } catch {
        lastStatus = 504;
      }
    }

    return NextResponse.json(
      { error: `A IA demorou ou recusou a consulta (${lastStatus}). Preencha manualmente.` },
      { status: 502 }
    );
  } catch (error) {
    console.error('Erro ao consultar IA:', error);
    return NextResponse.json(
      { error: 'Não foi possível calcular o alimento agora.' },
      { status: 500 }
    );
  }
}
