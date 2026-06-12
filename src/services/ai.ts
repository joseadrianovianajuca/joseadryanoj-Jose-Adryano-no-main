import { GoogleGenAI } from '../utils/gemini';
import { CartItem, Product } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function getProductSuggestions(
  cart: CartItem[],
  allProducts: Product[]
): Promise<Product[]> {
  if (cart.length === 0) return [];

  const cartDescriptions = cart.map(item => `${item.name} (${item.category})`);
  const availableProducts = allProducts
    .filter(p => !cart.find(c => c.id === p.id)) // Exclude items already in cart
    .map(p => `${p.id}: ${p.name} (${p.category}) - R$ ${p.price.toFixed(2)}`);

  const prompt = `
    Você é um assistente de vendas inteligente da Ferragista Juca, um sistema de PDV (Ponto de Venda) de materiais de construção e ferramentas.
    O cliente tem os seguintes itens no carrinho:
    ${cartDescriptions.join(', ')}

    Aqui estão os produtos disponíveis na loja:
    ${availableProducts.join('\n')}

    Com base no que o cliente já está comprando, sugira até 3 produtos adicionais que façam sentido (cross-sell ou upsell) para uma obra ou reparo.
    Retorne APENAS os IDs dos produtos sugeridos, separados por vírgula. Sem texto adicional.
    Exemplo de resposta: 2,5,8
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const suggestedIds = response.text?.split(',').map(id => id.trim()) || [];
    
    return allProducts.filter(p => suggestedIds.includes(p.id));
  } catch (error: any) {
    if (
      error?.status === 429 ||
      error?.status === 503 ||
      error?.message?.includes('quota') ||
      error?.message?.includes('JSON') ||
      error?.message?.includes('High demand')
    ) {
      console.warn('AI suggestions unavailable (quota/503/network issue).');
    } else {
      console.error('Error fetching AI suggestions:', error);
    }
    return [];
  }
}
