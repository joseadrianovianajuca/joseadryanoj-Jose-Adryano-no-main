import React, { useState, useEffect } from "react";
import { GoogleGenAI } from "../utils/gemini";
import { AlertTriangle, Users, Bot, Loader2, RefreshCw, X } from "lucide-react";
import { logAuditAction } from "../utils/audit";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface Client {
  id: number;
  name: string;
  cnpj: string;
  phone: string;
  debt: number;
  sales: any[];
  payments: any[];
}

export function InadimplenciaReport({ clients }: { clients: Client[] }) {
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Record<number, string>>(() => {
    try {
      const saved = localStorage.getItem("db_inadimplencia_suggestions");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem(
      "db_inadimplencia_suggestions",
      JSON.stringify(suggestions),
    );
  }, [suggestions]);

  // Derive the oldest debt date for each client
  const clientsWithDebt = clients
    .filter((c) => c.debt > 0)
    .map((c) => {
      let oldestSaleDate = new Date();
      let hasSale = false;

      if (c.sales && c.sales.length > 0) {
        c.sales.forEach((sale) => {
          // Parse dd/mm/yyyy
          const parts = sale.date.split("/");
          if (parts.length === 3) {
            const d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
            if (d < oldestSaleDate) {
              oldestSaleDate = d;
              hasSale = true;
            }
          }
        });
      }

      const timeInDays = hasSale
        ? Math.floor(
            (new Date().getTime() - oldestSaleDate.getTime()) /
              (1000 * 3600 * 24),
          )
        : 0;

      return {
        ...c,
        oldestSaleDate: hasSale ? oldestSaleDate : null,
        daysOpen: timeInDays,
      };
    })
    .sort((a, b) => b.daysOpen - a.daysOpen); // Descending by days open

  const handleGenerateSuggestion = async (client: any) => {
    setLoading(true);
    try {
      const prompt = `Atuo numa loja de ferragens. Tenho um cliente inadimplente chamado "${client.name}". A dívida total dele é de R$ ${client.debt.toFixed(2)}. O tempo da dívida mais antiga em aberto é de ${client.daysOpen} dias. Meu objetivo é fazer uma cobrança educada mas firme, talvez oferecendo um parcelamento ou acordo, mantendo um bom relacionamento. Sugira uma abordagem personalizada e uma mensagem curta de texto (WhatsApp) para usar com este cliente. Responda diretamente com a sugestão, sem introduções.`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      if (response.text) {
        setSuggestions((prev) => ({
          ...prev,
          [client.id]: response.text as string,
        }));
        logAuditAction(
          "Geração de Sugestão IA",
          `Sugestão de cobrança gerada para o cliente ${client.name} (Dívida: R$ ${client.debt.toFixed(2)}).`,
        );
      }
    } catch (error: any) {
      if (
        error?.status === 429 ||
        error?.status === 503 ||
        error?.message?.includes("quota") ||
        error?.message?.includes("JSON") ||
        error?.message?.includes("High demand")
      ) {
        alert("Serviço de IA indisponível. Muitas requisições no momento.");
      } else {
        console.error("Failure generating suggestion:", error);
        alert("Erro ao gerar sugestão com IA. Verifique o console.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateAll = async () => {
    setLoading(true);
    try {
      for (const client of clientsWithDebt) {
        if (!suggestions[client.id]) {
          const prompt = `Atuo numa loja de ferragens. Tenho um cliente inadimplente chamado "${client.name}". A dívida total dele é de R$ ${client.debt.toFixed(2)}. A dívida mais antiga tem ${client.daysOpen} dias. Sugira uma mensagem curta e firme de WhatsApp para tentar renegociar a dívida com esse cliente. Não use formatação markdown extravagante.`;
          const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
          });
          if (response.text) {
            setSuggestions((prev) => ({
              ...prev,
              [client.id]: response.text as string,
            }));
          }
          // add small delay to avoid rate limiting
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
      logAuditAction(
        "Geração de Sugestão IA",
        `Múltiplas sugestões de cobrança foram geradas em lote.`,
      );
    } catch (error: any) {
      if (
        error?.status === 429 ||
        error?.status === 503 ||
        error?.message?.includes("quota") ||
        error?.message?.includes("JSON") ||
        error?.message?.includes("High demand")
      ) {
        alert("Serviço de IA indisponível. Muitas requisições no momento.");
      } else {
        console.error("Failure generating suggestions:", error);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <AlertTriangle className="w-6 h-6 text-rose-500" />
          <h2 className="text-xl font-bold text-gray-900">
            Relatório de Inadimplência
          </h2>
        </div>
        <button
          onClick={handleGenerateAll}
          disabled={loading}
          className="bg-slate-900 hover:bg-black text-white px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Bot className="w-4 h-4 text-cyan-400" />
          )}
          Gerar Abordagens p/ Todos
        </button>
      </div>

      {clientsWithDebt.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-gray-400">
          <Users className="w-12 h-12 opacity-20 mb-4" />
          <p className="font-bold text-lg">Nenhum cliente inadimplente.</p>
          <p className="text-sm">Todos os fiados estão quitados!</p>
        </div>
      ) : (
        <div className="space-y-6">
          {clientsWithDebt.map((client) => (
            <div
              key={client.id}
              className="bg-white border text-left border-rose-100/50 rounded-2xl shadow-sm p-6 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-2 h-full bg-rose-500"></div>

              <div className="flex flex-col xl:flex-row gap-6">
                <div className="flex-1 min-w-[250px]">
                  <h3 className="text-lg font-black text-gray-900 mb-1">
                    {client.name}
                  </h3>
                  <div className="flex gap-4 mb-4">
                    <p className="text-xs font-bold text-gray-500">
                      {client.cnpj}
                    </p>
                    <p className="text-xs font-bold text-gray-500">
                      {client.phone}
                    </p>
                  </div>

                  <div className="bg-rose-50 p-4 rounded-xl border border-rose-100 flex justify-between items-center">
                    <div>
                      <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest mb-1">
                        Dívida Total
                      </p>
                      <p className="text-xl font-black text-rose-600">
                        R$ {client.debt.toFixed(2).replace(".", ",")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest mb-1">
                        Tempo em Aberto
                      </p>
                      <p className="text-xl font-black text-rose-600">
                        {client.daysOpen} dias
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex-[2] bg-slate-50 rounded-xl p-5 border border-slate-100">
                  <div className="flex justify-between items-center mb-3 border-b border-slate-200 pb-3">
                    <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                      <Bot className="w-4 h-4 text-cyan-500" />
                      Abordagem Sugerida (IA)
                    </h4>
                    <div className="flex gap-2 items-center">
                      {!suggestions[client.id] && (
                        <button
                          onClick={() => handleGenerateSuggestion(client)}
                          disabled={loading}
                          className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 disabled:opacity-50 shadow-sm"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Gerar
                        </button>
                      )}
                      {suggestions[client.id] && (
                        <button
                          onClick={() => setSuggestions(prev => {
                            const next = { ...prev };
                            delete next[client.id];
                            return next;
                          })}
                          className="p-1.5 hover:bg-slate-200 text-slate-400 hover:text-slate-600 rounded-full transition-colors"
                          title="Fechar insight"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="min-h-[60px] text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {suggestions[client.id] ? (
                      suggestions[client.id]
                    ) : (
                      <span className="text-slate-400 italic">
                        Clique em gerar para obter uma sugestão de abordagem e
                        mensagem para o WhatsApp.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
