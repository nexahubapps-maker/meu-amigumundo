"use client";

import React from "react";
import { ExternalLink, Printer } from "lucide-react";
import { type SheetPack } from "@/utils/sheets";
import { idArquivoDoLink, imagekitLeve } from "@/utils/capas";
import { SOMBRA_3D } from "@/lib/style3d";

interface SuperPacksSectionProps {
  packs: SheetPack[];
  isLoading: boolean;
  onAbrir: (pack: SheetPack) => void;
  onZoomImage: (url: string) => void;
}

// Seção "Super Packs Temáticos" da área Premium. Na Premium não há compra: o pack (um PDF)
// só abre na tela ou é impresso, igual às receitas.
export const SuperPacksSection = ({ packs, isLoading, onAbrir, onZoomImage }: SuperPacksSectionProps) => {
  return (
    <div>
      <div className={`w-full py-3.5 px-4 rounded-2xl text-center bg-[#5D0599] ${SOMBRA_3D}`}>
        <h2 className="text-base sm:text-xl font-black uppercase tracking-wider text-white m-0 leading-tight">
          Super Packs Temáticos
        </h2>
      </div>
      <p className="text-gray-600 text-xs sm:text-sm font-bold text-center mt-3 mb-4">
        Suas coleções favoritas reunidas em pacotes completos
      </p>

      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-gray-100 rounded-2xl aspect-square animate-pulse" />
          ))}
        </div>
      ) : packs.length === 0 ? (
        <p className="text-center text-xs font-bold text-gray-400 py-6">Novos packs em breve.</p>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {packs.map((pack) => {
            const temPdf = !!idArquivoDoLink(pack.link_entrega);
            const fallbackImagem = `https://picsum.photos/seed/${pack.id}/400/400`;
            return (
              <div
                key={pack.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col justify-between p-1.5"
              >
                <div className="relative aspect-square bg-gray-50 overflow-hidden rounded-xl">
                  <img
                    src={imagekitLeve(pack.imagem_url, 480) || fallbackImagem}
                    alt={pack.nome}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover cursor-zoom-in"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.original) return;
                      img.dataset.original = "1";
                      img.src = pack.imagem_url || fallbackImagem;
                    }}
                    onClick={() => onZoomImage(pack.imagem_url || fallbackImagem)}
                  />
                </div>
                <div className="pt-2 px-0.5 flex flex-col gap-2 flex-1 justify-between">
                  <h3 className="text-[11px] sm:text-sm font-black text-gray-800 uppercase tracking-tight leading-tight line-clamp-2">
                    {pack.nome}
                  </h3>
                  <div className="flex flex-col gap-1.5">
                    {temPdf ? (
                      <>
                        <button
                          onClick={() => onAbrir(pack)}
                          className="flex items-center justify-center gap-1.5 bg-[#5D0599] text-white py-1.5 rounded-lg font-black text-[10px] sm:text-xs uppercase tracking-wider transition-all hover:scale-105 active:scale-95"
                        >
                          <ExternalLink size={12} /> Abrir
                        </button>
                        <button
                          onClick={() => onAbrir(pack)}
                          className="flex items-center justify-center gap-1.5 bg-gray-100 text-gray-800 py-1.5 rounded-lg font-black text-[10px] sm:text-xs uppercase tracking-wider transition-all hover:scale-105 active:scale-95"
                        >
                          <Printer size={12} /> Imprimir
                        </button>
                      </>
                    ) : (
                      <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-1.5 rounded-lg text-center">
                        Indisponível
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
