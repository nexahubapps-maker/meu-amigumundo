"use client";

import { supabase } from "@/lib/supabase";
import { montarUrlCapa, LARGURA_CAPA_GRANDE } from "./capas";

export interface SheetRecipe {
  id: string;
  nome: string;
  slug: string;
  preco: number;
  imagem_url: string;
  categoria: string;
  ativo: boolean;
  disparar_push: boolean;
}

export interface SheetInfoproduto {
  id: string;
  nome: string;
  slug: string;
  preco: number;
  imagem_url: string;
  descricao: string;
  ativo: boolean;
  disparar_push: boolean;
  link_entrega: string;
  bump_ativo: boolean;
}

export interface SheetPack {
  id: string;
  nome: string;
  slug: string;
  preco: number;
  imagem_url: string;
  descricao: string;
  ativo: boolean;
  disparar_push: boolean;
  link_entrega: string;
  receitas_incluidas: string;
}

export interface SheetNotification {
  id: string;
  ativo: boolean;
  data_hora: string;
  titulo: string;
  mensagem: string;
  imagem_url: string;
  link: string;
  disparar_push: boolean;
}

export interface SheetReceitaGratuita {
  codigo: string;
  data: string;
  nome: string;
  imagem_url: string;
  ativo: boolean;
}

export interface SheetCategoria {
  id: string;
  titulo: string;
  imagem_url: string;
  ativo: boolean;
}

export interface SheetLojaParceiro {
  codigo: string;
  nome: string;
  descricao: string;
  preco: number | null;
  imagem_url: string;
  link_externo: string;
  categoria: string;
  destaque: boolean;
  ativo: boolean;
}

export const GOOGLE_DRIVE_FOLDER_ID = "1yrrZX5yqhLC8pi4phyOt8fxNzMiG1BoV";
export const GOOGLE_DRIVE_RECEITAS_GRATUITAS_FOLDER_ID = "1gwkPEe6E74YxkDbrSRzoNfNpnjzztY8u";
export const GOOGLE_DRIVE_API_KEY = "AIzaSyBJiL8IdTPi25jPZM0P6kl3dDUO8YHvVu4";

let categoriaFolderPromise: Promise<Record<string, string>> | null = null;

async function buscarMapaDePastas(): Promise<Record<string, string>> {
  try {
    const url = `https://www.googleapis.com/drive/v3/files?q='${GOOGLE_DRIVE_FOLDER_ID}'+in+parents+and+mimeType='application/vnd.google-apps.folder'+and+trashed=false&fields=files(id,name)&key=${GOOGLE_DRIVE_API_KEY}&pageSize=100`;
    const res = await fetch(url);
    if (!res.ok) return {};
    const data = await res.json();
    const map: Record<string, string> = {};
    (data.files || []).forEach((f: any) => {
      const match = f.name.match(/^CARD(\d+)/i);
      if (match) {
        const code = `card${match[1].padStart(2, "0")}`;
        map[code.toLowerCase()] = f.id;
      }
    });
    return map;
  } catch (e) {
    console.warn("Erro ao mapear pastas de categoria no Drive:", e);
    return {};
  }
}

// Guarda a PROMESSA, e não só o resultado: antes, ao abrir uma lista com ~30 receitas sem capa,
// cada uma via o cache vazio e fazia a sua própria consulta de pastas (~30 chamadas repetidas ao
// Google). Agora todas compartilham a mesma consulta.
function getCategoriaFolderMap(): Promise<Record<string, string>> {
  if (!categoriaFolderPromise) {
    categoriaFolderPromise = buscarMapaDePastas().then((map) => {
      // Consulta que falhou (mapa vazio) não fica guardada, para tentar de novo depois.
      if (Object.keys(map).length === 0) categoriaFolderPromise = null;
      return map;
    });
  }
  return categoriaFolderPromise;
}

async function getRecipeCoverFallback(codigo: string, categoria: string): Promise<string | null> {
  try {
    const folderMap = await getCategoriaFolderMap();
    const subfolderId = folderMap[(categoria || "").toLowerCase()];
    if (!subfolderId) return null;

    const url = `https://www.googleapis.com/drive/v3/files?q='${subfolderId}'+in+parents+and+name+contains+'${codigo}'+and+mimeType='application/pdf'+and+trashed=false&fields=files(id,name)&key=${GOOGLE_DRIVE_API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.files && data.files.length > 0) {
      return montarUrlCapa(data.files[0].id, LARGURA_CAPA_GRANDE);
    }
    return null;
  } catch (e) {
    console.warn("Erro ao buscar capa fallback no Drive:", e);
    return null;
  }
}

export function semImagemCadastrada(url?: string | null): boolean {
  return !url || url.trim() === "" || url.trim() === "-";
}

async function resolveImagensReceitas(recipes: SheetRecipe[]): Promise<SheetRecipe[]> {
  return Promise.all(
    recipes.map(async (r) => {
      if (!semImagemCadastrada(r.imagem_url)) return r;
      const fallback = await getRecipeCoverFallback(r.id, r.categoria);
      return fallback ? { ...r, imagem_url: fallback } : r;
    })
  );
}

// Usado pelo sincronizador: procura a capa (1ª página do PDF no Drive) das receitas que estão
// sem imagem na planilha, UMA vez e com poucas consultas simultâneas. O resultado é gravado no
// banco, e o app deixa de consultar o Drive a cada vez que alguém abre a lista de receitas.
// Se a capa de alguma receita não for encontrada, ela continua sem imagem (como antes).
export async function resolverCapasPendentes<T extends { id: string; categoria: string; imagem_url: string }>(
  recipes: T[],
  concorrencia = 6
): Promise<T[]> {
  const resultado = recipes.map((r) => ({ ...r }));
  const pendentes = resultado.filter((r) => semImagemCadastrada(r.imagem_url));
  let proximo = 0;

  const trabalhador = async () => {
    while (proximo < pendentes.length) {
      const r = pendentes[proximo++];
      const capa = await getRecipeCoverFallback(r.id, r.categoria);
      if (capa) r.imagem_url = capa;
    }
  };

  await Promise.all(Array.from({ length: Math.min(concorrencia, pendentes.length) }, trabalhador));
  return resultado;
}

async function buscarArquivoReceitaGratuita(codigo: string): Promise<string | null> {
  try {
    const url = `https://www.googleapis.com/drive/v3/files?q='${GOOGLE_DRIVE_RECEITAS_GRATUITAS_FOLDER_ID}'+in+parents+and+name+contains+'${codigo}'+and+mimeType='application/pdf'+and+trashed=false&fields=files(id,name)&key=${GOOGLE_DRIVE_API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    return data.files && data.files.length > 0 ? data.files[0].id : null;
  } catch (e) {
    console.warn("Erro ao buscar receita gratuita no Drive:", e);
    return null;
  }
}

export async function getReceitaGratuitaDownloadUrl(codigo: string): Promise<string | null> {
  const fileId = await buscarArquivoReceitaGratuita(codigo);
  return fileId ? `https://drive.google.com/uc?export=download&id=${fileId}` : null;
}

export async function getReceitaGratuitaCoverFallback(codigo: string): Promise<string | null> {
  const fileId = await buscarArquivoReceitaGratuita(codigo);
  return fileId ? `https://drive.google.com/thumbnail?id=${fileId}&sz=w800` : null;
}

export async function getRecipes(): Promise<SheetRecipe[]> {
  const { data, error } = await supabase
    .from("receitas")
    .select("codigo, nome, slug, preco, imagem_url, categoria, ativo, disparar_push");

  if (error) {
    console.warn("Erro ao buscar receitas no Supabase:", error);
    return [];
  }

  const mapped = (data || []).map((row) => ({
    id: row.codigo,
    nome: row.nome || "",
    slug: row.slug || "",
    preco: Number(row.preco) || 0,
    imagem_url: row.imagem_url || "",
    categoria: row.categoria || "",
    ativo: !!row.ativo,
    disparar_push: !!row.disparar_push
  }));

  return resolveImagensReceitas(mapped);
}

export async function getInfoprodutos(): Promise<SheetInfoproduto[]> {
  const { data, error } = await supabase
    .from("infoprodutos")
    .select("codigo, nome, slug, preco, imagem_url, descricao, ativo, disparar_push, link_entrega, bump_ativo");

  if (error) {
    console.warn("Erro ao buscar infoprodutos no Supabase:", error);
    return [];
  }

  return (data || []).map((row) => ({
    id: row.codigo,
    nome: row.nome || "",
    slug: row.slug || "",
    preco: Number(row.preco) || 0,
    imagem_url: row.imagem_url || "",
    descricao: row.descricao || "",
    ativo: !!row.ativo,
    disparar_push: !!row.disparar_push,
    link_entrega: row.link_entrega || "",
    bump_ativo: !!row.bump_ativo
  }));
}

export async function getPacks(): Promise<SheetPack[]> {
  const { data, error } = await supabase
    .from("packs")
    .select("codigo, nome, slug, preco, imagem_url, descricao, ativo, disparar_push, link_entrega, receitas_incluidas");

  if (error) {
    console.warn("Erro ao buscar packs no Supabase:", error);
    return [];
  }

  return (data || []).map((row) => ({
    id: row.codigo,
    nome: row.nome || "",
    slug: row.slug || "",
    preco: Number(row.preco) || 0,
    imagem_url: row.imagem_url || "",
    descricao: row.descricao || "",
    ativo: !!row.ativo,
    disparar_push: !!row.disparar_push,
    link_entrega: row.link_entrega || "",
    receitas_incluidas: row.receitas_incluidas || ""
  }));
}

export async function getNotifications(): Promise<SheetNotification[]> {
  const { data, error } = await supabase
    .from("notificacoes_internas")
    .select("id, ativo, data_hora, titulo, mensagem, imagem_url, link, disparar_push");

  if (error) {
    console.warn("Erro ao buscar notificações no Supabase:", error);
    return [];
  }

  return (data || []).map((row) => ({
    id: String(row.id),
    ativo: !!row.ativo,
    data_hora: row.data_hora || new Date().toISOString(),
    titulo: row.titulo || "",
    mensagem: row.mensagem || "",
    imagem_url: row.imagem_url || "",
    link: row.link || "",
    disparar_push: !!row.disparar_push
  }));
}

export async function getReceitaGratuita(): Promise<SheetReceitaGratuita[]> {
  const { data, error } = await supabase
    .from("receitas_gratuitas")
    .select("codigo, data, nome, imagem_url, ativo");

  if (error) {
    console.warn("Erro ao buscar receitas gratuitas no Supabase:", error);
    return [];
  }

  const mapped = (data || []).map((row) => ({
    codigo: row.codigo,
    data: row.data || "",
    nome: row.nome || "",
    imagem_url: row.imagem_url || "",
    ativo: !!row.ativo
  }));

  return Promise.all(
    mapped.map(async (r) => {
      const semImagem = !r.imagem_url || r.imagem_url.trim() === "-" || r.imagem_url.trim() === "";
      if (!semImagem) return r;
      const fallback = await getReceitaGratuitaCoverFallback(r.codigo);
      return fallback ? { ...r, imagem_url: fallback } : r;
    })
  );
}

export async function getCategories(): Promise<SheetCategoria[]> {
  const { data, error } = await supabase
    .from("categorias")
    .select("id, titulo, imagem_url, ativo");

  if (error) {
    console.warn("Erro ao buscar categorias no Supabase:", error);
    return [];
  }

  return (data || []).map((row) => ({
    id: row.id,
    titulo: row.titulo || "",
    imagem_url: row.imagem_url || "",
    ativo: !!row.ativo
  }));
}

export async function getLojaParceiros(): Promise<SheetLojaParceiro[]> {
  const { data, error } = await supabase
    .from("loja_parceiros")
    .select("codigo, nome, descricao, preco, imagem_url, link_externo, categoria, destaque, ativo");

  if (error) {
    console.warn("Erro ao buscar loja_parceiros no Supabase:", error);
    return [];
  }

  return (data || []).map((row) => ({
    codigo: row.codigo,
    nome: row.nome || "",
    descricao: row.descricao || "",
    preco: row.preco === null || row.preco === undefined ? null : Number(row.preco),
    imagem_url: row.imagem_url || "",
    link_externo: row.link_externo || "",
    categoria: row.categoria || "",
    destaque: !!row.destaque,
    ativo: !!row.ativo
  }));
}

export async function getDriveFileUrl(codigo: string, categoria: string): Promise<string | null> {
  try {
    const folderMap = await getCategoriaFolderMap();
    const subfolderId = folderMap[(categoria || "").toLowerCase()];
    if (!subfolderId) return null;

    const url = `https://www.googleapis.com/drive/v3/files?q='${subfolderId}'+in+parents+and+name+contains+'${codigo}'+and+mimeType='application/pdf'+and+trashed=false&fields=files(id,name)&key=${GOOGLE_DRIVE_API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.files && data.files.length > 0) {
      return `https://drive.google.com/uc?export=download&id=${data.files[0].id}`;
    }
    return null;
  } catch (e) {
    console.warn("Erro ao buscar arquivo no Google Drive:", e);
    return null;
  }
}

export async function getRecipesByCategoria(categoriaId: string): Promise<SheetRecipe[]> {
  const { data, error } = await supabase
    .from("receitas")
    .select("codigo, nome, slug, preco, imagem_url, categoria, ativo, disparar_push")
    .ilike("categoria", categoriaId)
    .eq("ativo", true);

  if (error) {
    console.warn("Erro ao buscar receitas por categoria no Supabase:", error);
    return [];
  }

  const mapped = (data || []).map((row) => ({
    id: row.codigo,
    nome: row.nome || "",
    slug: row.slug || "",
    preco: Number(row.preco) || 0,
    imagem_url: row.imagem_url || "",
    categoria: row.categoria || "",
    ativo: !!row.ativo,
    disparar_push: !!row.disparar_push
  }));

  return resolveImagensReceitas(mapped);
}

// ---------------------------------------------------------------------------
// Aba "Todas as receitas" da Home: lista embaralhada e paginada.
//
// A ordem é sorteada UMA vez a cada abertura do app (fica guardada na memória) e a
// paginação anda em cima dessa ordem. Assim a cliente vê uma sequência diferente a cada
// visita, e o "Ver mais" continua a mesma sequência, sem repetir nem pular receita.
// ---------------------------------------------------------------------------
let ordemEmbaralhadaPromise: Promise<string[]> | null = null;

function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// Busca só a coluna "codigo" das receitas ativas (leve). O Supabase devolve no máximo
// 1000 linhas por requisição, então busca em lotes caso o catálogo cresça além disso.
async function buscarCodigosAtivos(): Promise<string[]> {
  const TAMANHO_LOTE = 1000;
  const codigos: string[] = [];

  for (let inicio = 0; ; inicio += TAMANHO_LOTE) {
    const { data, error } = await supabase
      .from("receitas")
      .select("codigo")
      .eq("ativo", true)
      .order("codigo", { ascending: true })
      .range(inicio, inicio + TAMANHO_LOTE - 1);

    if (error) throw error;

    const lote = (data || []).map((row) => row.codigo as string);
    codigos.push(...lote);
    if (lote.length < TAMANHO_LOTE) break;
  }

  return codigos;
}

export async function getRecipesPage(
  offset: number,
  limit: number
): Promise<{ recipes: SheetRecipe[]; hasMore: boolean; proximoOffset: number; error: boolean }> {
  try {
    // A promessa é criada de forma síncrona na primeira chamada, então chamadas simultâneas
    // (ex.: React em modo estrito) compartilham exatamente a mesma ordem sorteada.
    if (!ordemEmbaralhadaPromise) {
      ordemEmbaralhadaPromise = buscarCodigosAtivos().then(embaralhar);
    }
    const ordem = await ordemEmbaralhadaPromise;

    const codigosDaPagina = ordem.slice(offset, offset + limit);
    const proximoOffset = offset + codigosDaPagina.length;
    const hasMore = proximoOffset < ordem.length;

    if (codigosDaPagina.length === 0) {
      return { recipes: [], hasMore: false, proximoOffset, error: false };
    }

    const { data, error } = await supabase
      .from("receitas")
      .select("codigo, nome, slug, preco, imagem_url, categoria, ativo, disparar_push")
      .in("codigo", codigosDaPagina)
      .eq("ativo", true);

    if (error) throw error;

    // O banco não garante a ordem do "in", então reordena pela sequência sorteada.
    const porCodigo = new Map((data || []).map((row) => [row.codigo as string, row]));
    const mapped: SheetRecipe[] = [];
    for (const codigo of codigosDaPagina) {
      const row = porCodigo.get(codigo);
      if (!row) continue; // receita desativada depois do sorteio: simplesmente some da lista
      mapped.push({
        id: row.codigo,
        nome: row.nome || "",
        slug: row.slug || "",
        preco: Number(row.preco) || 0,
        imagem_url: row.imagem_url || "",
        categoria: row.categoria || "",
        ativo: !!row.ativo,
        disparar_push: !!row.disparar_push
      });
    }

    return { recipes: await resolveImagensReceitas(mapped), hasMore, proximoOffset, error: false };
  } catch (e) {
    console.warn("Erro ao buscar página de receitas no Supabase:", e);
    ordemEmbaralhadaPromise = null; // permite tentar de novo e sortear outra vez
    return { recipes: [], hasMore: false, proximoOffset: offset, error: true };
  }
}

export async function getRecipesByIds(ids: string[]): Promise<SheetRecipe[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("receitas")
    .select("codigo, nome, slug, preco, imagem_url, categoria, ativo, disparar_push")
    .in("codigo", ids);

  if (error) {
    console.warn("Erro ao buscar receitas por IDs no Supabase:", error);
    return [];
  }

  const mapped = (data || []).map((row) => ({
    id: row.codigo,
    nome: row.nome || "",
    slug: row.slug || "",
    preco: Number(row.preco) || 0,
    imagem_url: row.imagem_url || "",
    categoria: row.categoria || "",
    ativo: !!row.ativo,
    disparar_push: !!row.disparar_push
  }));

  return resolveImagensReceitas(mapped);
}

export async function getPacksByIds(ids: string[]): Promise<SheetPack[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("packs")
    .select("codigo, nome, slug, preco, imagem_url, descricao, ativo, disparar_push, link_entrega, receitas_incluidas")
    .in("codigo", ids);

  if (error) {
    console.warn("Erro ao buscar packs por IDs no Supabase:", error);
    return [];
  }

  return (data || []).map((row) => ({
    id: row.codigo,
    nome: row.nome || "",
    slug: row.slug || "",
    preco: Number(row.preco) || 0,
    imagem_url: row.imagem_url || "",
    descricao: row.descricao || "",
    ativo: !!row.ativo,
    disparar_push: !!row.disparar_push,
    link_entrega: row.link_entrega || "",
    receitas_incluidas: row.receitas_incluidas || ""
  }));
}

export async function getInfoprodutosByIds(ids: string[]): Promise<SheetInfoproduto[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("infoprodutos")
    .select("codigo, nome, slug, preco, imagem_url, descricao, ativo, disparar_push, link_entrega, bump_ativo")
    .in("codigo", ids);

  if (error) {
    console.warn("Erro ao buscar infoprodutos por IDs no Supabase:", error);
    return [];
  }

  return (data || []).map((row) => ({
    id: row.codigo,
    nome: row.nome || "",
    slug: row.slug || "",
    preco: Number(row.preco) || 0,
    imagem_url: row.imagem_url || "",
    descricao: row.descricao || "",
    ativo: !!row.ativo,
    disparar_push: !!row.disparar_push,
    link_entrega: row.link_entrega || "",
    bump_ativo: !!row.bump_ativo
  }));
}

export async function getBumpInfoprodutos(): Promise<SheetInfoproduto[]> {
  try {
    const { data, error } = await supabase
      .from("infoprodutos")
      .select("codigo, nome, slug, preco, imagem_url, descricao, ativo, disparar_push, link_entrega, bump_ativo")
      .eq("ativo", true)
      .eq("bump_ativo", true);

    if (error) {
      console.warn("Erro ao buscar infoprodutos de bump:", error);
      return [];
    }

    return (data || []).map((row: any) => ({
      id: row.codigo,
      nome: row.nome,
      slug: row.slug,
      preco: row.preco,
      imagem_url: row.imagem_url,
      descricao: row.descricao,
      ativo: row.ativo,
      disparar_push: row.disparar_push,
      link_entrega: row.link_entrega,
      bump_ativo: row.bump_ativo,
    }));
  } catch (e) {
    console.warn("Erro inesperado ao buscar bumps:", e);
    return [];
  }
}

export async function searchRecipes(termo: string): Promise<SheetRecipe[]> {
  const query = termo.trim();
  if (query.length === 0) return [];

  const { data, error } = await supabase.rpc("buscar_receitas", { termo: query });

  if (error) {
    console.warn("Erro ao buscar receitas:", error);
    return [];
  }

  const mapped = (data || []).map((row: any) => ({
    id: row.codigo,
    nome: row.nome || "",
    slug: row.slug || "",
    preco: Number(row.preco) || 0,
    imagem_url: row.imagem_url || "",
    categoria: row.categoria || "",
    ativo: !!row.ativo,
    disparar_push: !!row.disparar_push,
  }));

  return resolveImagensReceitas(mapped);
}