import React, { useState, useRef, useEffect } from "react";
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Loader2,
  ShoppingCart,
} from "lucide-react";
import { GoogleGenAI } from "../utils/gemini";
import { MOCK_PRODUCTS } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export function AIChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "assistant",
      content:
        "Olá! Sou o assistente de IA da Ferragista Juca. Como posso ajudar você com o sistema ou suas vendas hoje?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    setMessages((prev) => [
      ...prev,
      { id: Date.now().toString(), role: "user", content: userMessage },
    ]);
    setIsLoading(true);

    try {
      const catalogInfo = MOCK_PRODUCTS.map(
        (p) => `${p.name} (R$ ${p.price.toFixed(2)})`,
      ).join(", ");

      const prompt = `
        Você é um assistente virtual inteligente da Ferragista Juca, um sistema de gestão (ERP) e PDV inteligente.
        O usuário perguntou: "${userMessage}"
        
        Catálogo de produtos disponíveis na loja: ${catalogInfo}.
        
        Diretrizes:
        1. Responda de forma amigável, concisa e profissional.
        2. Se o usuário perguntar sobre produtos, recomende itens específicos do nosso catálogo que correspondam à necessidade dele.
        3. Se o usuário quiser comprar algo, sugira que ele vá até a aba "PDV / Caixa" para adicionar os itens ao carrinho.
        4. Você também pode ajudar com dúvidas sobre: PDV, estoque, notas fiscais, loja virtual e financeiro.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content:
            response.text ||
            "Desculpe, não consegui processar sua solicitação.",
        },
      ]);
    } catch (error: any) {
      console.error("Error in AI Chatbot:", error);
      let errorMessage =
        "Desculpe, ocorreu um erro ao conectar com a IA. Tente novamente mais tarde.";

      if (error?.status === 429 || error?.message?.includes("quota")) {
        errorMessage =
          "Desculpe, o limite de uso da IA foi atingido por hoje. Por favor, tente novamente amanhã ou contate o suporte.";
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: errorMessage,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Button */}
      <button
        onClick={() => setIsOpen(true)}
        className={`tour-chatbot fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-r from-blue-600 to-cyan-500 rounded-full shadow-[0_0_20px_rgba(6,182,212,0.4)] flex items-center justify-center text-white hover:scale-105 transition-transform z-50 ${isOpen ? "hidden" : "flex"}`}
      >
        <Sparkles className="w-6 h-6" />
      </button>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 w-96 bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 flex flex-col overflow-hidden z-50 h-[500px] animate-in slide-in-from-bottom-5">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#1a1c23] to-[#2d313f] p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-lg flex items-center justify-center shadow-inner">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-white font-semibold text-sm">
                  Assistente MarketUP
                </h3>
                <p className="text-cyan-400 text-xs">
                  Online e pronto para ajudar
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] p-3 rounded-2xl text-sm ${
                    msg.role === "user"
                      ? "bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-tr-none shadow-md"
                      : "bg-white border border-gray-100 text-gray-700 rounded-tl-none shadow-sm"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-gray-100 p-3 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-cyan-500 animate-spin" />
                  <span className="text-xs text-gray-500">Pensando...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-4 bg-white/50 border-t border-gray-100 backdrop-blur-md">
            <div className="relative flex items-center">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                placeholder="Pergunte algo ao assistente..."
                className="w-full pl-4 pr-12 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all shadow-sm"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className="absolute right-2 p-2 text-cyan-600 hover:bg-cyan-50 rounded-lg disabled:opacity-50 disabled:hover:bg-transparent transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
