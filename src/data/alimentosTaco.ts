export interface Alimento {
  id: string;
  nome: string;
  calorias_por_100g: number;
  unidade_padrao: string;
  peso_unidade_g: number;
  custom?: boolean;
}

export const ALIMENTOS_TACO: Alimento[] = [
  { id: 'arroz-branco', nome: 'Arroz branco cozido', calorias_por_100g: 128, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'arroz-integral', nome: 'Arroz integral cozido', calorias_por_100g: 124, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'feijao-carioca', nome: 'Feijão carioca cozido', calorias_por_100g: 76, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'feijao-preto', nome: 'Feijão preto cozido', calorias_por_100g: 77, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'frango-grelhado', nome: 'Peito de frango grelhado', calorias_por_100g: 159, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'ovo-cozido', nome: 'Ovo cozido (unidade)', calorias_por_100g: 146, unidade_padrao: 'un', peso_unidade_g: 50 },
  { id: 'ovo-mexido', nome: 'Ovo mexido (unidade)', calorias_por_100g: 165, unidade_padrao: 'un', peso_unidade_g: 55 },
  { id: 'carne-moida', nome: 'Carne moída refogada (patinho)', calorias_por_100g: 219, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'bife-grelhado', nome: 'Bife bovino grelhado (contrafilé)', calorias_por_100g: 235, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'pao-frances', nome: 'Pão francês (unidade)', calorias_por_100g: 300, unidade_padrao: 'un', peso_unidade_g: 50 },
  { id: 'pao-forma-integral', nome: 'Pão de forma integral (fatia)', calorias_por_100g: 253, unidade_padrao: 'fatia', peso_unidade_g: 25 },
  { id: 'tapioca', nome: 'Goma de tapioca hidratada', calorias_por_100g: 240, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'cuscuz', nome: 'Cuscuz de milho cozido', calorias_por_100g: 113, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'batata-doce', nome: 'Batata-doce cozida', calorias_por_100g: 77, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'batata-inglesa', nome: 'Batata inglesa cozida', calorias_por_100g: 52, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'macarrao', nome: 'Macarrão cozido', calorias_por_100g: 131, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'banana', nome: 'Banana prata (unidade)', calorias_por_100g: 98, unidade_padrao: 'un', peso_unidade_g: 80 },
  { id: 'maca', nome: 'Maçã (unidade)', calorias_por_100g: 56, unidade_padrao: 'un', peso_unidade_g: 130 },
  { id: 'aveia', nome: 'Aveia em flocos', calorias_por_100g: 394, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'leite-desnatado', nome: 'Leite desnatado', calorias_por_100g: 35, unidade_padrao: 'ml', peso_unidade_g: 100 },
  { id: 'leite-integral', nome: 'Leite integral', calorias_por_100g: 61, unidade_padrao: 'ml', peso_unidade_g: 100 },
  { id: 'queijo-minas', nome: 'Queijo minas frescal (fatia)', calorias_por_100g: 264, unidade_padrao: 'fatia', peso_unidade_g: 30 },
  { id: 'queijo-mussarela', nome: 'Queijo mussarela (fatia)', calorias_por_100g: 330, unidade_padrao: 'fatia', peso_unidade_g: 20 },
  { id: 'iogurte-natural', nome: 'Iogurte natural integral', calorias_por_100g: 61, unidade_padrao: 'g', peso_unidade_g: 100 },
  { id: 'whey-protein', nome: 'Whey Protein (scoop 30g)', calorias_por_100g: 400, unidade_padrao: 'scoop', peso_unidade_g: 30 },
  { id: 'azeite', nome: 'Azeite de oliva (colher sopa)', calorias_por_100g: 884, unidade_padrao: 'colher', peso_unidade_g: 13 },
  { id: 'cafe-sem-acucar', nome: 'Café preto sem açúcar', calorias_por_100g: 2, unidade_padrao: 'ml', peso_unidade_g: 100 },
  { id: 'salada-verde', nome: 'Salada verde (alface/tomate)', calorias_por_100g: 18, unidade_padrao: 'g', peso_unidade_g: 100 },
];
