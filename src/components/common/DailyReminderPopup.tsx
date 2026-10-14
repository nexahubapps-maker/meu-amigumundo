"use client";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { getReceitaGratuita } from "@/utils/sheets";
import { urlCapa, LARGURA_CAPA_MINI } from "@/utils/capas";

const LAST_SHOWN_KEY = "amigumundo-lembrete-diario";
const ICONE_PADRAO = "https://ik.imagekit.io/51b3srlsg/icone_amigumundo.png";
const DURACAO_MS = 12000;

interface AvisoDiario {
  mensagem: string;
  imagemUrl: string;
}

// Leva a cliente até a seção do presente diário (fim da Home). Essa seção só aparece depois que
// os dados carregam, então tenta algumas vezes antes de desistir.
function irParaPresenteDiario() {
  let tentativas = 0;
  const tentar = () => {
    const alvo = document.getElementById("receitas-gratuitas");
    if (alvo) {
      alvo.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (++tentativas < 15) setTimeout(tentar, 200);
  };
  tentar();
}

// Aviso diário da receita grátis. É um componente próprio (e não um toast da biblioteca) para
// ter controle total do tamanho: os toasts medem a altura uma vez e cortavam o cartão embaixo.
export const DailyReminderPopup = () => {
  const location = useLocation();
  const [aviso, setAviso] = useState<AvisoDiario | null>(null);

  useEffect(() => {
    if (location.pathname !== "/") {
      setAviso(null); // só na Loja — nunca no Premium
      return;
    }

    let cancelado = false;

    const run = async () => {
      const now = new Date();
      const todayKey = now.toISOString().slice(0, 10);
      const lastShown = localStorage.getItem(LAST_SHOWN_KEY);
      const hour = now.getHours();

      if (lastShown === todayKey || hour < 9) return;

      const day = String(now.getDate()).padStart(2, "0");
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const year = now.getFullYear();
      const todayStr = `${day}/${month}/${year}`;

      const gratuitas = await getReceitaGratuita();
      if (cancelado) return;
      const hoje = gratuitas.find((g) => g.data === todayStr && g.ativo);

      setAviso({
        mensagem: hoje
          ? `${hoje.nome} está te esperando — não perca o presente diário.`
          : "Não esqueça de resgatar o presente diário antes que acabe o dia.",
        imagemUrl: hoje?.imagem_url ? urlCapa(hoje.imagem_url, LARGURA_CAPA_MINI) : ICONE_PADRAO,
      });
      localStorage.setItem(LAST_SHOWN_KEY, todayKey);
    };

    run();
    return () => {
      cancelado = true;
    };
  }, [location.pathname]);

  // Some sozinho depois de alguns segundos.
  useEffect(() => {
    if (!aviso) return;
    const timer = setTimeout(() => setAviso(null), DURACAO_MS);
    return () => clearTimeout(timer);
  }, [aviso]);

  if (!aviso) return null;

  const resgatar = () => {
    setAviso(null);
    irParaPresenteDiario();
  };

  return (
    <div
      className="fixed inset-x-0 top-3 z-[200] flex justify-center px-3 pointer-events-none"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      <div
        role="dialog"
        aria-live="polite"
        className="pointer-events-auto relative w-full max-w-md bg-[#5D0599] rounded-3xl p-4 shadow-[0_16px_40px_rgba(0,0,0,0.35)] animate-in slide-in-from-top-4 fade-in duration-300"
      >
        <button
          onClick={() => setAviso(null)}
          aria-label="Fechar aviso"
          className="absolute top-2.5 right-2.5 p-1.5 rounded-full text-white/70 hover:text-white active:scale-90 transition"
        >
          <X size={18} />
        </button>

        <div className="flex items-start gap-3.5 pr-6">
          <img
            src={aviso.imagemUrl}
            alt=""
            onError={(e) => {
              const img = e.currentTarget;
              if (img.dataset.original) return;
              img.dataset.original = "1";
              img.src = ICONE_PADRAO;
            }}
            className="w-20 h-20 rounded-2xl object-cover shrink-0 bg-white/10"
          />
          <div className="flex-1 min-w-0 py-0.5">
            <p className="text-base font-black text-white uppercase tracking-tight leading-tight">
              🔔 Sua Receita Grátis de Hoje!
            </p>
            <p className="text-sm text-white/90 font-bold leading-snug mt-1.5">{aviso.mensagem}</p>
          </div>
        </div>

        <button
          onClick={resgatar}
          className="mt-3.5 w-full rounded-2xl bg-[#44FF00] text-[#171717] font-black text-sm uppercase tracking-wide py-3 active:scale-95 transition-transform"
        >
          Vou resgatar
        </button>
      </div>
    </div>
  );
};
