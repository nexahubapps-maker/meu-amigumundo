// Guarda, neste navegador, o par (id, token) de cada pedido feito sem login.
// O token é o "segredo" que permite abrir o pedido; sem ele o pedido não é acessível.
const CHAVE = "amigumundo-pedidos-tokens";

export interface ParPedido {
  id: string;
  token: string;
}

export function lerPedidosDoNavegador(): ParPedido[] {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE) || "[]");
    return Array.isArray(lista)
      ? lista.filter((p) => p && typeof p.id === "string" && typeof p.token === "string")
      : [];
  } catch {
    return [];
  }
}

export function getTokenPedido(id: string): string | null {
  return lerPedidosDoNavegador().find((p) => p.id === String(id))?.token || null;
}

export function salvarPedidoNoNavegador(id: string | number, token: string): void {
  try {
    const idStr = String(id);
    const lista = lerPedidosDoNavegador().filter((p) => p.id !== idStr);
    lista.unshift({ id: idStr, token });
    localStorage.setItem(CHAVE, JSON.stringify(lista.slice(0, 50)));
  } catch (e) {
    console.warn("Não foi possível salvar o pedido no navegador:", e);
  }
}

export function caminhoPedido(id: string | number, token?: string | null): string {
  return token ? `/obrigado/${id}?t=${token}` : `/obrigado/${id}`;
}
