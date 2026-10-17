"use client";

import React from "react";
import { Heart, ExternalLink, Printer } from "lucide-react";
import { urlCapa, idArquivoDaCapa, LARGURA_CAPA_CARD, LARGURA_CAPA_GRANDE } from "@/utils/capas";
import { semImagemCadastrada } from "@/utils/sheets";

interface PremiumRecipeCardProps {
  item: { id: string; nome: string; imagem_url: string };
  isFav: boolean;
  onToggleFavorito: () => void;
  onZoomImage: (url: string) => void;
  onAbrir: () => void;
}

// Card de receita da área Premium (lista de categoria e aba "Todas as receitas").
// Na Premium não há compra: a receita só abre na tela ou é impressa.
export const PremiumRecipeCard = ({ item, isFav, onToggleFavorito, onZoomImage, onAbrir }: PremiumRecipeCardProps) => {
  const fallbackImagem = `https://picsum.photos/seed/${item.id}/400/400`;

  // A capa vem do próprio PDF: se ela existe, o PDF existe. Sem capa nenhuma ("-"), o PDF não
  // foi encontrado no Drive. Capa própria (outra origem) não diz nada, então deixa tentar abrir.
  const semPdf = !idArquivoDaCapa(item.imagem_url) && semImagemCadastrada(item.imagem_url);

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden flex flex-col justify-between p-1">
      <div className="relative aspect-square bg-gray-50 overflow-hidden rounded-lg">
        <img
          src={urlCapa(item.imagem_url, LARGURA_CAPA_CARD) || fallbackImagem}
          alt={item.nome}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover cursor-zoom-in"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.dataset.original) return;
            img.dataset.original = "1";
            img.src = item.imagem_url || fallbackImagem;
          }}
          onClick={() => onZoomImage(urlCapa(item.imagem_url, LARGURA_CAPA_GRANDE) || fallbackImagem)}
        />
        <button
          onClick={onToggleFavorito}
          className={`absolute top-1 right-1 bg-white/90 backdrop-blur-sm p-1 rounded-full shadow-md ${isFav ? "text-[#44FF00]" : "text-gray-400"}`}
        >
          <Heart size={13} fill={isFav ? "currentColor" : "none"} />
        </button>
        <div className="absolute bottom-1 left-1 bg-black/70 backdrop-blur-sm text-white text-[7px] lg:text-[9px] font-bold px-1.5 py-0.5 rounded-md">
          ({item.id})
        </div>
      </div>
      <div className="pt-1.5 flex flex-col justify-between flex-1">
        <h4 className="text-[9px] lg:text-xs font-black text-gray-800 uppercase tracking-tight line-clamp-1 leading-none mb-1.5">
          {item.nome}
        </h4>
        <div className="flex flex-col gap-1">
          {semPdf ? (
            <span className="text-[8px] font-bold text-amber-600 bg-amber-50 px-1.5 py-1 rounded-lg text-center">
              Indisponível
            </span>
          ) : (
            <>
              <button
                onClick={onAbrir}
                className="flex items-center justify-center gap-1 bg-[#5D0599] text-white py-1 rounded-lg font-black text-[8px] lg:text-[10px] uppercase tracking-wider transition-all hover:scale-105 active:scale-95"
              >
                <ExternalLink size={10} /> Abrir
              </button>
              <button
                onClick={onAbrir}
                className="flex items-center justify-center gap-1 bg-gray-100 text-gray-800 py-1 rounded-lg font-black text-[8px] lg:text-[10px] uppercase tracking-wider transition-all hover:scale-105 active:scale-95"
              >
                <Printer size={10} /> Imprimir
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
