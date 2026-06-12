import React, { useState, useEffect } from "react";
import {
  Building2,
  MapPin,
  FileKey,
  Server,
  UploadCloud,
  Save,
  CheckCircle2,
  Percent,
  AlertCircle,
  Hash,
  ShieldCheck,
  Mail,
  RefreshCw,
} from "lucide-react";
import { useNotifications } from "./NotificationProvider";

export function FiscalGoiaseNfce() {
  const [activeTab, setActiveTab] = useState("geral");
  const [ambiente, setAmbiente] = useState("homologacao");
  const { addNotification } = useNotifications();

  // Form states
  const [cnpj, setCnpj] = useState("");
  const [ie, setIe] = useState("");
  const [cscId, setCscId] = useState("");
  const [cscCode, setCscCode] = useState("");
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certPassword, setCertPassword] = useState("");

  const [sefazStatus, setSefazStatus] = useState<"checking" | "online" | "error" | "idle">("idle");
  const [statusMessage, setStatusMessage] = useState("Verificação pendente.");

  const handleVerifySefaz = () => {
    setSefazStatus("checking");
    setStatusMessage("Verificando comunicação com SEFAZ... Aguarde.");
    
    // Simulate deep check SEFAZ and Cert
    setTimeout(() => {
      // Basic validations
      if (!cnpj || cnpj.length < 14) {
        setSefazStatus("error");
        setStatusMessage("CNPJ inválido ou não preenchido.");
        addNotification({ title: "Erro na Validação", message: "Verifique o CNPJ na aba Empresa.", type: "error" });
        return;
      }
      if (!ie) {
        setSefazStatus("error");
        setStatusMessage("Inscrição Estadual obrigatória para emissão.");
        addNotification({ title: "Erro na Validação", message: "Inscrição Estadual não preenchida.", type: "error" });
        return;
      }
      if (!cscId || !cscCode) {
        setSefazStatus("error");
        setStatusMessage("CSC ausente (Necessário para NFC-e).");
        addNotification({ title: "Erro na Validação", message: "Configure o CSC completo na aba Tributos e CSC.", type: "error" });
        return;
      }
      if (!certFile || !certPassword) {
        setSefazStatus("error");
        setStatusMessage("Certificado digital ou senha incorretos.");
        addNotification({ title: "Erro de Certificado", message: "Cadastre um certificado A1 e a senha para autenticação Sefaz.", type: "error" });
        return;
      }

      setSefazStatus("online");
      setStatusMessage("Certificado Válido e Comunicação Sefaz (GO) Online.");
      addNotification({ title: "Comunicação SEFAZ OK", message: "Configurações Fiscais e Certificado Digital validados com sucesso!", type: "success" });
    }, 2500);
  };

  const handleSaveAll = () => {
    handleVerifySefaz();
  };

  const tabs = [
    { id: "geral", label: "Empresa", icon: Building2 },
    { id: "endereco", label: "Localização", icon: MapPin },
    { id: "tributacao", label: "Tributos e CSC", icon: Percent },
    { id: "emissao", label: "Ambiente", icon: Server },
    { id: "certificado", label: "Certificado", icon: FileKey },
  ];

  return (
    <div className="p-8 max-w-[1200px] mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Configurações Fiscais
          </h1>
          <p className="text-gray-500 text-lg">
            Parametrização completa para emissão de NFe, NFCe e NFSe.
          </p>
        </div>
        <button onClick={handleSaveAll} className="bg-[#5a45ff] hover:bg-[#4a35df] transition-colors text-white rounded-xl px-8 py-3.5 flex items-center justify-center gap-2 font-bold shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 mt-2 md:mt-0">
          <Save className="w-5 h-5" />
          Verificar e Salvar Tudo
        </button>
      </div>

      <div className="bg-white rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 overflow-hidden flex flex-col md:flex-row">
        {/* Sidebar Nav */}
        <div className="w-full md:w-64 bg-gray-50/50 border-r border-gray-100 p-6 flex flex-col gap-2 shrink-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-semibold transition-all ${
                activeTab === tab.id
                  ? "bg-blue-50 text-[#5a45ff] shadow-sm ring-1 ring-[#5a45ff]/20"
                  : "text-gray-600 hover:bg-gray-100/80 hover:text-gray-900"
              }`}
            >
              <tab.icon
                className={`w-5 h-5 ${activeTab === tab.id ? "text-[#5a45ff]" : "text-gray-400"}`}
              />
              {tab.label}
            </button>
          ))}

          <div className={`mt-8 p-4 border rounded-xl ${sefazStatus === 'online' ? 'bg-green-50 border-green-100' : sefazStatus === 'error' ? 'bg-red-50 border-red-100' : sefazStatus === 'checking' ? 'bg-blue-50 border-blue-100' : 'bg-gray-50 border-gray-100'}`}>
            <div className={`flex items-center gap-2 font-bold mb-1 ${sefazStatus === 'online' ? 'text-green-800' : sefazStatus === 'error' ? 'text-red-800' : sefazStatus === 'checking' ? 'text-blue-800' : 'text-gray-800'}`}>
              {sefazStatus === 'checking' ? <RefreshCw className="w-4 h-4 animate-spin text-blue-600" /> : <ShieldCheck className={`w-4 h-4 ${sefazStatus === 'online' ? 'text-green-600' : sefazStatus === 'error' ? 'text-red-600' : 'text-gray-600'}`} />}
              Status SEFAZ
            </div>
            <p className={`text-xs ${sefazStatus === 'online' ? 'text-green-700' : sefazStatus === 'error' ? 'text-red-700' : sefazStatus === 'checking' ? 'text-blue-700' : 'text-gray-700'}`}>
              {statusMessage}
            </p>
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-8 flex-1 bg-white min-h-[500px]">
          {/* TAB 1: GERAL */}
          {activeTab === "geral" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <Building2 className="w-6 h-6 text-indigo-500" /> Dados
                Principais
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-700">
                    CNPJ
                  </label>
                  <input
                    type="text"
                    placeholder="00.000.000/0000-00"
                    value={cnpj}
                    onChange={(e) => setCnpj(e.target.value)}
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-700">
                    Inscrição Estadual (IE)
                  </label>
                  <input
                    type="text"
                    placeholder="000000000"
                    value={ie}
                    onChange={(e) => setIe(e.target.value)}
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2 md:col-span-2">
                  <label className="text-sm font-semibold text-gray-700">
                    Razão Social
                  </label>
                  <input
                    type="text"
                    placeholder="Nome da sua empresa LTDA"
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2 md:col-span-2">
                  <label className="text-sm font-semibold text-gray-700">
                    Nome Fantasia
                  </label>
                  <input
                    type="text"
                    placeholder="Nome Fantasia"
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-700">
                    Inscrição Municipal (IM)
                  </label>
                  <input
                    type="text"
                    placeholder="Opcional para NFSe"
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-700">
                    Regime Tributário (CRT)
                  </label>
                  <select className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700">
                    <option value="1">1 - Simples Nacional</option>
                    <option value="2">
                      2 - Simples Nacional - Excesso de Sublimite
                    </option>
                    <option value="3">
                      3 - Regime Normal (Lucro Presumido/Real)
                    </option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ENDEREÇO */}
          {activeTab === "endereco" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <MapPin className="w-6 h-6 text-orange-500" /> Endereço do
                Emitente
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="flex flex-col gap-2 md:col-span-1">
                  <label className="text-sm font-semibold text-gray-700">
                    CEP
                  </label>
                  <input
                    type="text"
                    placeholder="00000-000"
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2 md:col-span-2">
                  <label className="text-sm font-semibold text-gray-700">
                    Logradouro (Rua, Av.)
                  </label>
                  <input
                    type="text"
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2 md:col-span-1">
                  <label className="text-sm font-semibold text-gray-700">
                    Número
                  </label>
                  <input
                    type="text"
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2 md:col-span-2">
                  <label className="text-sm font-semibold text-gray-700">
                    Complemento
                  </label>
                  <input
                    type="text"
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2 md:col-span-1">
                  <label className="text-sm font-semibold text-gray-700">
                    Bairro
                  </label>
                  <input
                    type="text"
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
                <div className="flex flex-col gap-2 md:col-span-1">
                  <label className="text-sm font-semibold text-gray-700">
                    Município
                  </label>
                  <input
                    type="text"
                    defaultValue="Aparecida de Goiânia"
                    readOnly
                    className="bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm text-gray-500 outline-none"
                  />
                </div>
                <div className="flex flex-col gap-2 md:col-span-1">
                  <label className="text-sm font-semibold text-gray-700">
                    UF / IBGE
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      defaultValue="GO"
                      readOnly
                      className="w-16 bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm text-center text-gray-500 outline-none"
                    />
                    <input
                      type="text"
                      defaultValue="5201406"
                      readOnly
                      className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm text-gray-500 outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="bg-blue-50/50 border border-blue-100 p-4 rounded-xl flex items-start gap-3 mt-4">
                <CheckCircle2 className="w-5 h-5 text-blue-500 mt-0.5 shrink-0" />
                <p className="text-sm text-blue-800">
                  A UF <b>Goiás (52)</b> exige a emissão pelo webservice oficial
                  estadual. NFSe municipal conectada a{" "}
                  <b>nfgoiana.sefaz.go.gov.br</b>.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: TRIBUTACÃO & CSC */}
          {activeTab === "tributacao" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <Percent className="w-6 h-6 text-rose-500" /> Tributação Padrão
                e CSC
              </h2>

              <div className="bg-orange-50 border border-orange-100 p-5 rounded-2xl flex flex-col gap-4 mb-6">
                <div>
                  <h3 className="font-bold text-orange-900 mb-1 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" /> Configuração do CSC
                    (NFC-e)
                  </h3>
                  <p className="text-sm text-orange-800">
                    O Código de Segurança do Contribuinte é obrigatório para
                    gerar o QR Code da NFC-e (Mod. 65).
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex flex-col gap-2 md:col-span-1">
                    <label className="text-xs font-bold text-orange-900 uppercase">
                      ID do CSC
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 000001"
                      value={cscId}
                      onChange={(e) => setCscId(e.target.value)}
                      className="bg-white border border-orange-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                    />
                  </div>
                  <div className="flex flex-col gap-2 md:col-span-2">
                    <label className="text-xs font-bold text-orange-900 uppercase">
                      Código Alfanumérico CSC
                    </label>
                    <input
                      type="password"
                      placeholder="Cole seu token CSC da Sefaz aqui"
                      value={cscCode}
                      onChange={(e) => setCscCode(e.target.value)}
                      className="bg-white border border-orange-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-700">
                    CSOSN / CST Padrão de Venda
                  </label>
                  <select className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700 truncate">
                    <option value="102">
                      102 - Tributada pelo Simples Nacional sem permissão de
                      crédito
                    </option>
                    <option value="103">
                      103 - Isenção do ICMS no Simples Nacional para faixa de
                      receita bruta
                    </option>
                    <option value="400">
                      400 - Não tributada pelo Simples Nacional
                    </option>
                    <option value="500">
                      500 - ICMS cobrado anteriormente por substituição
                      tributária (ST)
                    </option>
                  </select>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-700">
                    CFOP Padrão de Venda (Estadual)
                  </label>
                  <input
                    type="text"
                    defaultValue="5102 - Venda de mercadoria adquirida"
                    className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm text-gray-700 focus:outline-none focus:border-[#5a45ff]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AMBIENTE */}
          {activeTab === "emissao" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <Server className="w-6 h-6 text-purple-500" /> Ambiente e
                Sequência
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <button
                  onClick={() => setAmbiente("homologacao")}
                  className={`p-6 rounded-2xl border-2 flex items-start gap-4 text-left transition-all ${
                    ambiente === "homologacao"
                      ? "border-[#5a45ff] bg-blue-50/50"
                      : "border-gray-100 bg-white hover:border-gray-200"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                      ambiente === "homologacao"
                        ? "border-[#5a45ff]"
                        : "border-gray-300"
                    }`}
                  >
                    {ambiente === "homologacao" && (
                      <div className="w-2.5 h-2.5 rounded-full bg-[#5a45ff]" />
                    )}
                  </div>
                  <div>
                    <h3
                      className={`font-bold ${ambiente === "homologacao" ? "text-[#5a45ff]" : "text-gray-900"}`}
                    >
                      Homologação (Testes)
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                      Gera notas sem valor fiscal, focado em testes práticos de
                      validação no SEFAZ (Ambiente 2).
                    </p>
                  </div>
                </button>

                <button
                  onClick={() => setAmbiente("producao")}
                  className={`p-6 rounded-2xl border-2 flex items-start gap-4 text-left transition-all ${
                    ambiente === "producao"
                      ? "border-green-500 bg-green-50/50"
                      : "border-gray-100 bg-white hover:border-gray-200"
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                      ambiente === "producao"
                        ? "border-green-500"
                        : "border-gray-300"
                    }`}
                  >
                    {ambiente === "producao" && (
                      <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                    )}
                  </div>
                  <div>
                    <h3
                      className={`font-bold ${ambiente === "producao" ? "text-green-600" : "text-gray-900"}`}
                    >
                      Produção (Real)
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                      Gera notas válidas para seus clientes e consumidores
                      finais no SEFAZ (Ambiente 1).
                    </p>
                  </div>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-gray-100">
                <div className="space-y-4">
                  <h3 className="font-bold text-gray-900 flex items-center gap-2">
                    <Hash className="w-4 h-4 text-gray-400" /> Sequência NFC-e
                    (Mod. 65)
                  </h3>
                  <div className="flex gap-4">
                    <div className="flex flex-col gap-2 w-1/3">
                      <label className="text-xs font-semibold text-gray-500 uppercase">
                        Série
                      </label>
                      <input
                        type="number"
                        defaultValue="1"
                        className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-2.5 text-sm font-bold text-center"
                      />
                    </div>
                    <div className="flex flex-col gap-2 flex-1">
                      <label className="text-xs font-semibold text-gray-500 uppercase">
                        Próximo Número
                      </label>
                      <input
                        type="number"
                        defaultValue="124"
                        className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-2.5 text-sm font-bold text-center"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-bold text-gray-900 flex items-center gap-2">
                    <Hash className="w-4 h-4 text-gray-400" /> Sequência NF-e
                    (Mod. 55)
                  </h3>
                  <div className="flex gap-4">
                    <div className="flex flex-col gap-2 w-1/3">
                      <label className="text-xs font-semibold text-gray-500 uppercase">
                        Série
                      </label>
                      <input
                        type="number"
                        defaultValue="1"
                        className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-2.5 text-sm font-bold text-center"
                      />
                    </div>
                    <div className="flex flex-col gap-2 flex-1">
                      <label className="text-xs font-semibold text-gray-500 uppercase">
                        Próximo Número
                      </label>
                      <input
                        type="number"
                        defaultValue="89"
                        className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-2.5 text-sm font-bold text-center"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: CERTIFICADO */}
          {activeTab === "certificado" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <FileKey className="w-6 h-6 text-teal-500" /> Certificado A1
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-700">
                      Arquivo PFX/P12
                    </label>
                    <div className="relative">
                      <input
                        type="file"
                        className="hidden"
                        id="certificado"
                        accept=".pfx,.p12"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            setCertFile(e.target.files[0]);
                          }
                        }}
                      />
                      <label
                        htmlFor="certificado"
                        className="cursor-pointer border-2 border-dashed border-gray-300 hover:border-[#5a45ff] hover:bg-blue-50/50 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 transition-colors text-center"
                      >
                        <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 mb-2">
                          <UploadCloud className="w-6 h-6" />
                        </div>
                        <p className="font-semibold text-gray-900 text-sm">
                          {certFile ? certFile.name : "Clique para fazer upload"}
                        </p>
                        <p className="text-xs text-gray-500">
                          {certFile ? "Arquivo carregado" : "Ou arraste seu arquivo .pfx aqui"}
                        </p>
                      </label>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-700">
                      Senha do Certificado
                    </label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={certPassword}
                      onChange={(e) => setCertPassword(e.target.value)}
                      className="bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                    />
                  </div>
                </div>

                <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100 flex flex-col justify-center">
                  <div className={`w-16 h-16 rounded-2xl shadow-sm border flex items-center justify-center mb-6 ${certFile ? 'bg-teal-50 border-teal-100' : 'bg-white border-gray-100'}`}>
                    <FileKey className={`w-8 h-8 ${certFile ? 'text-teal-600' : 'text-teal-500'}`} />
                  </div>
                  <h3 className="font-bold text-gray-900 text-lg mb-1">
                    Status Atual
                  </h3>
                  <p className="text-sm text-gray-500 mb-6">
                    {certFile 
                      ? `Certificado local selecionado: ${certFile.name}. Salve para validar a senha e o arquivo.`
                      : 'Não há um certificado digital carregado para o servidor no momento.'
                    }
                  </p>

                  <div className={`p-4 rounded-xl text-sm border flex gap-3 ${certFile && sefazStatus === 'online' ? 'bg-green-50 text-green-800 border-green-100' : 'bg-yellow-50 text-yellow-800 border-yellow-100'}`}>
                    {certFile && sefazStatus === 'online' ? (
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-green-600" />
                    ) : (
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-yellow-600" />
                    )}
                    <p>
                      {certFile && sefazStatus === 'online'
                        ? 'Certificado validado com sucesso e pronto para uso!'
                        : 'Um certificado modelo A1 (arquivo .pfx) válido é estritamente necessário para assinar digitalmente os XMLs exigidos pela SEFAZ.'
                      }
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
