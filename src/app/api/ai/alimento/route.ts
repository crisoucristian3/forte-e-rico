import { NextRequest, NextResponse } from 'next/server';

interface AlimentoIA {
  nome: string;
  quantidade: string;
  calorias: number;
  proteinas: number;
  carboidratos: number;
  gorduras: number;
}

const MODELOS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-flash-latest',
];

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Chave GEMINI_API_KEY não configurada no servidor.' },
        { status: 500 }
      );
    }

    const body = (await request.json()) as { descricao?: string };
    const descricao = body.descricao?.trim();

    if (!descricao) {
      return NextResponse.json(
        { error: 'Informe o alimento e a quantidade.' },
        { status: 400 }
      );
    }

    const prompt = `Você é um nutricionista brasileiro especialista em tabela TACO/TBCA.
Analise o alimento informado pelo usuário: "${descricao}".
Retorne APENAS um JSON válido (sem markdown, sem texto extra) no formato exato:
{
  "nome": "Nome limpo e padronizado do alimento em português",
  "quantidade": "Porção informada (ex: 150g, 2 unidades, 1 concha). Se o usuário não informou, use uma porção padrão realista",
  "calorias": 0,
  "proteinas": 0,
  "carboidratos": 0,
  "gorduras": 0
}
Use números arredondados para 1 casa decimal (calorias como inteiro).`;

    let lastStatus = 502;
    let lastError = 'Nenhum modelo Gemini respondeu.';

    for (const modelo of MODELOS) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.2,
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
      lastError = await response.text();
    }

    return NextResponse.json(
      { error: `Erro na API do Gemini: ${lastStatus}`, details: lastError },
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
