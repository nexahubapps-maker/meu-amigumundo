// Regras de acesso ao Premium (sem dependências, para poderem ser testadas isoladamente).
// - "ativo": assinatura em dia, renovando.
// - "encerrando": assinatura cancelada/pausada, mas o período já pago ainda não acabou (vale até assinatura_ate).
export interface DadosAssinatura {
  assinatura_status: string | null;
  assinatura_ate?: string | null;
}

export function fimDoAcesso(p: DadosAssinatura | null | undefined, agora: number = Date.now()): Date | null {
  if (!p || p.assinatura_status !== "encerrando" || !p.assinatura_ate) return null;
  const fim = new Date(p.assinatura_ate);
  return !isNaN(fim.getTime()) && fim.getTime() > agora ? fim : null;
}

export function temAcessoPremium(p: DadosAssinatura | null | undefined, agora: number = Date.now()): boolean {
  if (!p) return false;
  return p.assinatura_status === "ativo" || fimDoAcesso(p, agora) !== null;
}

export function formatarDataFim(d: Date): string {
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
}
