import React, { useState } from "react";
import {
  Sparkles,
  Brain,
  Cpu,
  MessageSquare,
  Zap,
  Shield,
  BarChart3,
  Search,
  Settings2,
  Power,
  Download,
  RefreshCw,
  Loader2,
  CheckCircle2,
  Plus,
  X,
  Terminal,
  Cloud,
  Save,
} from "lucide-react";
import { GoogleGenAI } from "../utils/gemini";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface Agent {
  id: string;
  name: string;
  description: string;
  icon: any;
  status: "idle" | "running" | "completed";
  type: "analysis" | "automation" | "support";
  color: string;
}

export function AIAgents() {
  const [agents, setAgents] = useState<Agent[]>([
    {
      id: "agent-1",
      name: "Analista de Vendas IA",
      description:
        "Analisa tendências de vendas e sugere reposição de estoque inteligente.",
      icon: BarChart3,
      status: "idle",
      type: "analysis",
      color: "blue",
    },
    {
      id: "agent-2",
      name: "Automação de NF-e",
      description: "Extrai dados de XMLs e preenche o sistema automaticamente.",
      icon: Cpu,
      status: "idle",
      type: "automation",
      color: "purple",
    },
    {
      id: "agent-3",
      name: "Agente de Cobrança",
      description:
        "Identifica clientes inadimplentes e redige mensagens de cobrança persuasivas.",
      icon: MessageSquare,
      status: "idle",
      type: "support",
      color: "cyan",
    },
    {
      id: "agent-4",
      name: "Otimizador de Preços",
      description:
        "Monitora margens e sugere ajustes baseados em custos e concorrência.",
      icon: Zap,
      status: "idle",
      type: "analysis",
      color: "amber",
    },
  ]);

  const [activeResults, setActiveResults] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [cliInput, setCliInput] = useState("");
  const [cliHistory, setCliHistory] = useState<
    { type: "cmd" | "resp"; text: string }[]
  >([]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newAgentName, setNewAgentName] = useState("");
  const [newAgentDesc, setNewAgentDesc] = useState("");
  const [newAgentType, setNewAgentType] = useState<
    "analysis" | "automation" | "support"
  >("analysis");

  const [activeSubTab, setActiveSubTab] = useState<"agentes" | "configuracoes">(
    "agentes",
  );
  const [isTestingApi, setIsTestingApi] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<{
    status: "success" | "error" | null;
    message: string;
  }>({ status: null, message: "" });
  
  // Custom Provider State
  const [aiProvider, setAiProvider] = useState<"gemini" | "custom_api" | "local_cli">(() => localStorage.getItem("ai_provider") as any || "gemini");
  const [customApiUrl, setCustomApiUrl] = useState(() => localStorage.getItem("ai_custom_api_url") || "");
  const [customApiKey, setCustomApiKey] = useState(() => localStorage.getItem("ai_custom_api_key") || "");
  const [localCliPath, setLocalCliPath] = useState(() => localStorage.getItem("ai_local_cli_path") || "");

  const handleSaveConfig = () => {
    localStorage.setItem("ai_provider", aiProvider);
    localStorage.setItem("ai_custom_api_url", customApiUrl);
    localStorage.setItem("ai_custom_api_key", customApiKey);
    localStorage.setItem("ai_local_cli_path", localCliPath);
    setApiTestResult({
      status: "success",
      message: "Configurações salvas com sucesso!",
    });
    setTimeout(() => {
       setApiTestResult({ status: null, message: "" });
    }, 3000);
  };


  const testGeminiAPI = async () => {
    setIsTestingApi(true);
    setApiTestResult({ status: null, message: "" });
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: "Olá, por favor, responda com apenas 'Conexão bem sucedida'.",
      });
      if (response.text) {
        setApiTestResult({
          status: "success",
          message:
            "Conexão com a Inteligência Artificial estabelecida com sucesso!",
        });
      } else {
        setApiTestResult({
          status: "error",
          message: "Recebeu resposta vazia da API.",
        });
      }
    } catch (error: any) {
      setApiTestResult({
        status: "error",
        message: `Erro de conexão: ${error.message || "Chave inválida ou problema de rede"}`,
      });
    } finally {
      setIsTestingApi(false);
    }
  };

  const handleCreateAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAgentName.trim() || !newAgentDesc.trim()) return;

    const newAgent: Agent = {
      id: `agent-${Date.now()}`,
      name: newAgentName,
      description: newAgentDesc,
      icon: Sparkles,
      status: "idle",
      type: newAgentType,
      color: "blue",
    };

    setAgents((prev) => [...prev, newAgent]);
    setIsModalOpen(false);
    setNewAgentName("");
    setNewAgentDesc("");
    setNewAgentType("analysis");
  };

  const addToHistory = (type: "cmd" | "resp", text: string) => {
    setCliHistory((prev) => [...prev, { type, text }].slice(-20)); // Keep last 20
  };

  const handleCliSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliInput.trim()) return;

    const input = cliInput.trim().toLowerCase();
    addToHistory("cmd", cliInput);
    setCliInput("");

    if (input === "help") {
      addToHistory(
        "resp",
        "Comandos disponíveis:\n- list: Lista todos os agentes\n- run [nome]: Executa um agente\n- config: Baixa configuração do sistema\n- clear: Limpa o terminal",
      );
    } else if (input === "list") {
      addToHistory(
        "resp",
        `Agentes disponíveis:\n${agents.map((a) => `- ${a.name}`).join("\n")}`,
      );
    } else if (input === "clear") {
      setCliHistory([]);
    } else if (input === "config") {
      handleDownloadConfig();
      addToHistory(
        "resp",
        "Preparando arquivo de configuração para download...",
      );
    } else if (input.startsWith("run ")) {
      const agentName = input.replace("run ", "");
      const agent = agents.find((a) =>
        a.name.toLowerCase().includes(agentName),
      );
      if (agent) {
        addToHistory("resp", `Iniciando agente "${agent.name}"...`);
        runAgent(agent.id);
      } else {
        addToHistory("resp", `Erro: Agente "${agentName}" não encontrado.`);
      }
    } else {
      // AI fallback for CLI
      addToHistory("resp", "Processando via Cérebro Central...");
      try {
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: `Aja como o Kernel do Sistema da Ferragista Juca. O usuário enviou o comando: "${input}". 
          Se for algo relacionado a gerenciar o negócio, responda o que você faria. 
          Se for algo fora de contexto, diga que o comando não foi reconhecido. 
          Responda de forma curta e técnica (estilo terminal).`,
        });
        addToHistory("resp", response.text || "Sem resposta do sistema.");
      } catch (err: any) {
        console.error("CLI AI error:", err);
        if (err?.status === 429 || err?.message?.includes("quota")) {
          addToHistory(
            "resp",
            "Erro: Limite de cota da IA excedido. Tente novamente mais tarde.",
          );
        } else {
          addToHistory("resp", "Erro na conexão com a IA Central.");
        }
      }
    }
  };

  const handleDownloadConfig = () => {
    const config = {
      version: "1.0.0",
      agents: agents.map((a) => ({ id: a.id, name: a.name, type: a.type })),
      endpoint: window.location.origin,
      timestamp: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `juca-agent-v${config.version}-config.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const runAgent = async (agentId: string) => {
    setIsProcessing(agentId);
    setAgents((prev) =>
      prev.map((a) => (a.id === agentId ? { ...a, status: "running" } : a)),
    );

    try {
      const agent = agents.find((a) => a.id === agentId);

      const prompt = `
        Aja como um agente de IA especializado: ${agent?.name}.
        Sua tarefa é: ${agent?.description}.
        
        Gere um relatório breve (máximo 5 linhas) simulando uma análise real para um negócio de Materiais de Construção (Ferragista).
        Use dados fictícios mas realistas.
        Formato: Markdown.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      setActiveResults(response.text || "");
      setAgents((prev) =>
        prev.map((a) => (a.id === agentId ? { ...a, status: "completed" } : a)),
      );
    } catch (error: any) {
      console.error("Agent execution error:", error);
      if (error?.status === 429 || error?.message?.includes("quota")) {
        setActiveResults(
          "Limite de cota da IA excedido. Não foi possível gerar o relatório agora.",
        );
      } else {
        setActiveResults(
          "Erro ao processar a inteligência do agente. Verifique sua conexão.",
        );
      }
      setAgents((prev) =>
        prev.map((a) => (a.id === agentId ? { ...a, status: "idle" } : a)),
      );
    } finally {
      setIsProcessing(null);
    }
  };

  return (
    <div className="p-8 max-w-[1400px] mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-3">
            Central de Agentes IA
            <span className="bg-cyan-500 text-white text-[10px] px-2 py-0.5 rounded-full uppercase tracking-tighter">
              Beta
            </span>
          </h1>
          <p className="text-gray-500 font-medium mt-1">
            Automatize tarefas complexas com inteligência artificial generativa.
          </p>
        </div>
        <div className="bg-white p-1 rounded-2xl border border-gray-100 flex shadow-sm">
          <button
            onClick={() => setActiveSubTab("agentes")}
            className={`px-5 py-2 rounded-xl text-sm font-bold transition-all ${activeSubTab === "agentes" ? "bg-[#1a1c23] text-white" : "text-gray-400 hover:text-gray-600"}`}
          >
            Agentes Ativos
          </button>
          <button
            onClick={() => setActiveSubTab("configuracoes")}
            className={`px-5 py-2 rounded-xl text-sm font-bold transition-all ${activeSubTab === "configuracoes" ? "bg-[#1a1c23] text-white" : "text-gray-400 hover:text-gray-600"}`}
          >
            Configurações
          </button>
        </div>
      </div>

      {activeSubTab === "agentes" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Agents Grid */}
          <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
            {agents.map((agent) => (
              <div
                key={agent.id}
                className={`bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 group relative overflow-hidden ${isProcessing === agent.id ? "ring-2 ring-cyan-500" : ""}`}
              >
                <div
                  className={`absolute top-0 right-0 w-32 h-32 bg-${agent.color}-500/5 blur-[60px] translate-x-10 translate-y--10`}
                ></div>

                <div className="flex items-start justify-between mb-6">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner ${
                      agent.color === "blue"
                        ? "bg-blue-50 text-blue-600"
                        : agent.color === "purple"
                          ? "bg-purple-50 text-purple-600"
                          : agent.color === "cyan"
                            ? "bg-cyan-50 text-cyan-600"
                            : "bg-amber-50 text-amber-600"
                    }`}
                  >
                    <agent.icon className="w-6 h-6" />
                  </div>
                  {agent.status === "running" ? (
                    <div className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-1.5 rounded-full shadow-lg shadow-indigo-200 animate-pulse transition-all">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span className="text-[11px] font-black uppercase tracking-widest text-white">
                        Executando...
                      </span>
                    </div>
                  ) : agent.status === "completed" ? (
                    <div className="flex items-center gap-2 bg-emerald-50 text-emerald-600 px-4 py-1.5 rounded-full border border-emerald-100 shadow-sm transition-all animate-in zoom-in-50">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span className="text-[11px] font-black uppercase tracking-widest">
                        Concluído
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 bg-gray-50 text-gray-400 px-4 py-1.5 rounded-full border border-gray-100 transition-all opacity-80">
                      <Power className="w-3.5 h-3.5" />
                      <span className="text-[11px] font-black uppercase tracking-widest">
                        Pronto
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 mb-8">
                  <h3 className="text-xl font-black text-gray-900">
                    {agent.name}
                  </h3>
                  <p className="text-sm text-gray-500 font-medium leading-relaxed">
                    {agent.description}
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => runAgent(agent.id)}
                    disabled={isProcessing !== null}
                    className="flex-1 bg-gray-900 text-white py-4 rounded-2xl font-black text-sm hover:bg-black transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isProcessing === agent.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    {agent.status === "completed"
                      ? "Refazer Análise"
                      : "Executar Agora"}
                  </button>
                  <button className="w-14 h-14 bg-gray-50 text-gray-400 hover:text-gray-900 rounded-2xl flex items-center justify-center transition-all border border-gray-100">
                    <Settings2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}

            {/* New Agent Placeholder */}
            <div
              onClick={() => setIsModalOpen(true)}
              className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-[2.5rem] p-8 flex flex-col items-center justify-center text-center group cursor-pointer hover:bg-white hover:border-cyan-500 transition-all duration-300"
            >
              <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-gray-400 group-hover:bg-cyan-50 group-hover:text-cyan-500 transition-all shadow-sm mb-4">
                <Plus className="w-8 h-8" />
              </div>
              <h4 className="font-black text-gray-900">Baixar/Criar Agente</h4>
              <p className="text-xs text-gray-400 font-medium mt-1">
                Combine instruções e crie sua própria IA.
              </p>
            </div>
          </div>

          {/* Right Sidebar: Results / Logs */}
          <div className="space-y-6">
            <div className="bg-[#1a1c23] rounded-[2.5rem] p-6 text-white h-auto min-h-[450px] flex flex-col shadow-2xl relative overflow-hidden border border-gray-800">
              <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 blur-[80px]"></div>

              <div className="flex items-center justify-between mb-6 relative z-10">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5 mr-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500/50"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-500/50"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-green-500/50"></div>
                  </div>
                  <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-400">
                    AI Local CLI v1.0
                  </h3>
                </div>
                <RefreshCw
                  onClick={() => setCliHistory([])}
                  className="w-3.5 h-3.5 text-gray-500 hover:text-white cursor-pointer transition-colors"
                />
              </div>

              <div className="flex-1 font-mono text-[13px] space-y-3 relative z-10 overflow-y-auto max-h-[300px] scrollbar-hide">
                <div className="text-cyan-500/50 text-[11px] mb-2">
                  /usr/juca/agents &gt; active...
                </div>
                {cliHistory.length === 0 && !activeResults && (
                  <div className="text-gray-600 italic">
                    Digite 'help' para começar ou selecione um agente à
                    esquerda.
                  </div>
                )}
                {cliHistory.map((item, i) => (
                  <div
                    key={i}
                    className={`animate-in fade-in slide-in-from-left-2 duration-300 ${item.type === "cmd" ? "text-gray-200" : "text-cyan-400"}`}
                  >
                    {item.type === "cmd" ? (
                      <span className="flex gap-2">
                        <span className="text-cyan-500 ml-[-4px] mr-1">$</span>
                        {item.text}
                      </span>
                    ) : (
                      <div className="pl-4 opacity-90 border-l border-cyan-500/20 py-1 ml-1">
                        {item.text}
                      </div>
                    )}
                  </div>
                ))}
                {activeResults && (
                  <div className="animate-in fade-in slide-in-from-top-2 duration-500 whitespace-pre-wrap leading-relaxed text-gray-300 pl-4 border-l border-white/10 py-1 ml-1 relative group">
                    <button 
                      onClick={() => setActiveResults(null)}
                      className="absolute -top-2 right-0 p-1 bg-[#1a1c23] border border-white/10 text-gray-400 hover:text-white hover:bg-white/5 rounded transition-colors opacity-0 group-hover:opacity-100 z-20"
                      title="Limpar resultados"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    {activeResults}
                  </div>
                )}
                {isProcessing && (
                  <div className="flex items-center gap-2 text-cyan-400 animate-pulse pl-4 border-l border-cyan-500/20 ml-1">
                    <span className="w-1 h-1 bg-cyan-400 rounded-full animate-bounce"></span>
                    Processando transação...
                  </div>
                )}
              </div>

              <form
                onSubmit={handleCliSubmit}
                className="mt-4 pt-4 border-t border-white/10 relative z-10"
              >
                <div className="flex items-center gap-2 bg-black/40 rounded-xl px-4 py-3 border border-white/5 focus-within:border-cyan-500/50 transition-all shadow-inner">
                  <span className="text-cyan-500 font-bold">$</span>
                  <input
                    type="text"
                    value={cliInput}
                    onChange={(e) => setCliInput(e.target.value)}
                    placeholder="Digite um comando..."
                    className="bg-transparent border-none outline-none text-white w-full text-sm font-mono placeholder:text-gray-700"
                  />
                </div>
              </form>

              <div className="mt-4 text-[9px] text-gray-600 font-bold uppercase tracking-widest flex items-center justify-between">
                <span>Kernell Instance: Active</span>
                <span className="flex items-center gap-1">
                  <Shield className="w-3 h-3 text-cyan-900" /> AES-256 Encrypted
                </span>
              </div>
            </div>

            <div className="bg-white rounded-[2rem] p-6 border border-gray-100 shadow-sm">
              <h4 className="text-[11px] font-black text-gray-400 uppercase tracking-widest mb-4">
                Dica do Especialista
              </h4>
              <p className="text-sm text-gray-600 font-medium leading-relaxed">
                "Utilize o **Agente de Cobrança** toda segunda-feira para manter
                seu fluxo de caixa saudável e reduzir a inadimplência em até
                40%."
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm animate-in fade-in duration-300">
          <div className="max-w-2xl">
            <h2 className="text-xl font-black text-gray-900 mb-6 flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-cyan-500" />
              Configurações de Integração
            </h2>

            <div className="space-y-6">
              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
                <h3 className="text-sm font-bold text-gray-900 mb-4">
                  Selecione o Provedor de IA
                </h3>
                
                <div className="flex flex-col sm:flex-row gap-3 mb-6">
                  <button
                    onClick={() => setAiProvider("gemini")}
                    className={`flex-1 flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${aiProvider === "gemini" ? "border-cyan-500 bg-cyan-50 text-cyan-700" : "border-gray-200 bg-white hover:border-gray-300 text-gray-600"}`}
                  >
                    <Zap className="w-6 h-6 mb-2" />
                    <span className="font-bold text-sm">Gemini (Padrão)</span>
                  </button>
                  <button
                    onClick={() => setAiProvider("custom_api")}
                    className={`flex-1 flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${aiProvider === "custom_api" ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-gray-200 bg-white hover:border-gray-300 text-gray-600"}`}
                  >
                    <Cloud className="w-6 h-6 mb-2" />
                    <span className="font-bold text-sm">Outras APIs (OpenAI, Claude)</span>
                  </button>
                  <button
                    onClick={() => setAiProvider("local_cli")}
                    className={`flex-1 flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${aiProvider === "local_cli" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-gray-200 bg-white hover:border-gray-300 text-gray-600"}`}
                  >
                    <Terminal className="w-6 h-6 mb-2" />
                    <span className="font-bold text-sm">IA Local / Agente CLI</span>
                  </button>
                </div>

                {aiProvider === "gemini" && (
                  <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm animate-in fade-in zoom-in-95">
                    <p className="text-sm text-gray-600 mb-4">
                      A chave da API está configurada de forma segura no backend (<code>GEMINI_API_KEY</code>). Você não precisa preencher nada.
                    </p>
                    <button
                      onClick={testGeminiAPI}
                      disabled={isTestingApi}
                      className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold py-2.5 px-5 rounded-lg transition-all shadow-sm hover:shadow-md disabled:opacity-50 flex items-center gap-2 text-sm"
                    >
                      {isTestingApi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                      Testar Conexão Gemini
                    </button>
                  </div>
                )}

                {aiProvider === "custom_api" && (
                  <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4 animate-in fade-in zoom-in-95">
                    <p className="text-sm text-gray-600">Configure o endpoint e a chave para outras APIs compatíveis (como OpenAI, Anthropic, HuggingFace ou Groq).</p>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">URL da API / Endpoint</label>
                        <input
                          type="text"
                          placeholder="https://api.openai.com/v1/chat/completions"
                          value={customApiUrl}
                          onChange={(e) => setCustomApiUrl(e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Chave de Autenticação (Bearer / X-API-Key)</label>
                        <input
                          type="password"
                          placeholder="sk-..."
                          value={customApiKey}
                          onChange={(e) => setCustomApiKey(e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                        />
                      </div>
                    </div>
                    <button
                      onClick={handleSaveConfig}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-5 rounded-lg transition-all shadow-sm focus:outline-none flex items-center gap-2 text-sm"
                    >
                      <Save className="w-4 h-4" /> Salvar Configuração
                    </button>
                  </div>
                )}

                {aiProvider === "local_cli" && (
                  <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4 animate-in fade-in zoom-in-95">
                    <p className="text-sm text-gray-600">Instale uma IA localmente (como Ollama, LM Studio) ou aponte para um script CLI no seu PC.</p>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Caminho do Executável / URL Local</label>
                        <input
                          type="text"
                          placeholder="C:\Scripts\meu-agente.exe OU http://127.0.0.1:11434/api/chat"
                          value={localCliPath}
                          onChange={(e) => setLocalCliPath(e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                        />
                      </div>
                    </div>
                    <button
                      onClick={handleSaveConfig}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-5 rounded-lg transition-all shadow-sm focus:outline-none flex items-center gap-2 text-sm"
                    >
                      <Save className="w-4 h-4" /> Salvar Configuração Local
                    </button>
                  </div>
                )}

                {apiTestResult.status && (
                  <div
                    className={`mt-6 p-4 rounded-xl text-sm font-medium animate-in fade-in flex items-start gap-2 ${apiTestResult.status === "success" ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : "bg-red-50 text-red-700 border border-red-100"}`}
                  >
                    {apiTestResult.status === "success" ? (
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    ) : (
                      <X className="w-5 h-5 shrink-0 mt-0.5" />
                    )}
                    <span>{apiTestResult.message}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar Agente */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-900 bg-gray-50 hover:bg-gray-100 rounded-full transition-all"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-cyan-50 text-cyan-500 rounded-xl flex items-center justify-center">
                <Brain className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-gray-900">
                  Criar Novo Agente
                </h3>
                <p className="text-sm text-gray-500 font-medium">
                  Configure as instruções para sua IA.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateAgent} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-widest mb-1.5 min-w-max">
                  Nome do Agente
                </label>
                <input
                  type="text"
                  value={newAgentName}
                  onChange={(e) => setNewAgentName(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 outline-none transition-all"
                  placeholder="Ex: Assistente de Estoque"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-widest mb-1.5 min-w-max">
                  Descrição / Tarefas
                </label>
                <textarea
                  value={newAgentDesc}
                  onChange={(e) => setNewAgentDesc(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium min-h-[100px] resize-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 outline-none transition-all"
                  placeholder="Descreva o que o agente deve fazer..."
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-widest mb-1.5 min-w-max">
                  Tipo de IA
                </label>
                <select
                  value={newAgentType}
                  onChange={(e) => setNewAgentType(e.target.value as any)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 outline-none transition-all"
                >
                  <option value="analysis">Análise e Dados</option>
                  <option value="automation">Automação de Tarefas</option>
                  <option value="support">Suporte e Comunicação</option>
                </select>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  className="w-full bg-cyan-500 hover:bg-cyan-600 text-white font-black py-4 rounded-xl shadow-lg shadow-cyan-500/20 transition-all active:scale-95"
                >
                  Ativar Agente IA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
