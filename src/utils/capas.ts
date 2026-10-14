// As capas das receitas são a 1ª página do PDF, guardado no Google Drive.
//
// O endereço antigo (drive.google.com/thumbnail?id=...&sz=w800) redireciona para o
// lh3.googleusercontent.com e entrega PNG: uma capa de 800px chega a ~900 KB.
// Pedindo direto no lh3 com o sufixo "-rj" (JPEG) no tamanho certo, o peso cai bastante
// (medido numa receita real: 480px = ~58 KB, 1000px = ~152 KB).

const RE_LH3 = /^https:\/\/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]+)/;
const RE_DRIVE_THUMB = /^https:\/\/drive\.google\.com\/thumbnail\?(?:[^#]*&)?id=([A-Za-z0-9_-]+)/;

// Largura usada para ampliar a foto (lightbox) e como padrão guardado no banco.
export const LARGURA_CAPA_GRANDE = 1000;
// Largura usada nos cards das listas.
export const LARGURA_CAPA_CARD = 480;
// Carrosséis e vitrines (imagens médias).
export const LARGURA_CAPA_MEDIA = 360;
// Miniaturas pequenas (carrinho, favoritos, pedidos).
export const LARGURA_CAPA_MINI = 240;

export function montarUrlCapa(fileId: string, largura: number): string {
  return `https://lh3.googleusercontent.com/d/${fileId}=w${largura}-rj`;
}

// Recebe a URL guardada da capa e devolve a mesma capa na largura pedida.
// Se a imagem não for uma capa do Drive (ex.: imagem própria no ImageKit), devolve como está.
export function urlCapa(url: string, largura: number): string {
  if (!url) return url;
  const m = url.match(RE_LH3) || url.match(RE_DRIVE_THUMB);
  return m ? montarUrlCapa(m[1], largura) : url;
}
