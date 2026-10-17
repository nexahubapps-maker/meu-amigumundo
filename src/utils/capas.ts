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

// A capa é gerada a partir do próprio PDF, então o ID que está nela é o ID do PDF no Drive.
// Isso permite abrir o PDF sem fazer nenhuma consulta ao Drive. Devolve null se a imagem
// não for uma capa do Drive (ex.: imagem própria no ImageKit, ou receita ainda sem capa).
export function idArquivoDaCapa(url: string): string | null {
  if (!url) return null;
  const m = url.match(RE_LH3) || url.match(RE_DRIVE_THUMB);
  return m ? m[1] : null;
}

// ID do arquivo a partir de um link do Drive: .../file/d/<ID>/view, ...?id=<ID> ou ...&id=<ID>.
export function idArquivoDoLink(link: string): string | null {
  if (!link) return null;
  const m = link.match(/\/file\/d\/([A-Za-z0-9_-]+)/) || link.match(/[?&]id=([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}

// Imagens no ImageKit podem ser redimensionadas na hora, pela própria URL. Útil para capas de
// packs e banners, que estavam sendo baixados em tamanho cheio para aparecer num card pequeno.
// Qualquer outra imagem (ou uma URL que já tenha "tr=") volta como está.
export function imagekitLeve(url: string, largura: number, qualidade = 75): string {
  if (!url || !url.startsWith("https://ik.imagekit.io/") || /[?&]tr=/.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}tr=w-${largura},q-${qualidade}`;
}
