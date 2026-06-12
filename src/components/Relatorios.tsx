import React, { useState, useEffect, useMemo } from "react";
import {
  BarChart3,
  Search,
  Calendar,
  Filter,
  RefreshCw,
  ChevronRight,
  ArrowRight,
  ShoppingBag,
  Users,
  TrendingUp,
  DollarSign,
  CreditCard,
  Wallet,
  Clock,
  Download,
  Eye,
  FileText,
  ChevronDown,
  X,
  Printer,
  Package,
  Trash2,
  Sparkles,
  Brain,
  Cpu,
  MessageSquare,
  Zap,
  Shield,
  Settings2,
  Power,
  Loader2,
  CheckCircle2,
  Plus,
  ArrowLeft,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { GoogleGenAI } from "../utils/gemini";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useNotifications } from "./NotificationProvider";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface Agent {
  id: string;
  name: string;
  description: string;
  icon: any;
  status: "idle" | "running" | "completed";
  type: "analysis" | "automation" | "support" | "functional";
  color: string;
}

interface SaleItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  total: number;
  location?: string;
}

interface Sale {
  id: string;
  date: string;
  total: number;
  paymentMethod: string;
  installments: number;
  items: number;
  itemsList: SaleItem[];
  clientId: string | null;
  deleted?: boolean;
}

interface Client {
  id: string;
  name: string;
  empresa?: string;
  phone?: string;
}

export function Relatorios() {
  const { addNotification } = useNotifications();
  const [activeView, setActiveView] = useState<"overview" | "history">(
    "overview",
  );
  const [sales, setSales] = useState<Sale[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterClient, setFilterClient] = useState("all");
  const [filterProduct, setFilterProduct] = useState("all");
  const [filterPeriod, setFilterPeriod] = useState("tudo"); // tudo, hoje, semana, mes, personalizado
  const [customDateStart, setCustomDateStart] = useState("");
  const [customDateEnd, setCustomDateEnd] = useState("");
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [receiptType, setReceiptType] = useState<"thermal" | "a4" | null>(null);
  const [printingSale, setPrintingSale] = useState<Sale | null>(null);
  const [saleToDelete, setSaleToDelete] = useState<Sale | null>(null);

  const deductionAmount = useMemo(() => {
    if (!saleToDelete) return 0;
    if (saleToDelete.paymentMethod === "a_receber" && saleToDelete.clientId) {
      try {
        const dbRegClientsStr = localStorage.getItem("db_registered_clients");
        if (dbRegClientsStr) {
          const dbRegClients = JSON.parse(dbRegClientsStr);
          const cliT = dbRegClients.find(
            (c: any) => c.id.toString() === saleToDelete.clientId?.toString(),
          );
          if (cliT) {
            const oldDebt = cliT.debt || 0;
            if (oldDebt < saleToDelete.total) {
              return saleToDelete.total - oldDebt;
            }
            return 0;
          }
        }
      } catch (e) {}
      return 0;
    }
    return saleToDelete.total;
  }, [saleToDelete]);

  useEffect(() => {
    const handleAfterPrint = () => {
      setReceiptType(null);
      setPrintingSale(null);
    };
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  // AI Agents State (Transferred from AIAgents.tsx)
  const [agents, setAgents] = useState<Agent[]>([
    {
      id: "history",
      name: "Histórico de Vendas",
      description:
        "Acesse todas as transações, comprovantes e histórico detalhado de pagamentos.",
      icon: ShoppingBag,
      status: "idle",
      type: "functional",
      color: "indigo",
    },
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

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setLoading(true);
    setTimeout(() => {
      const savedSales = JSON.parse(localStorage.getItem("db_sales") || "[]");
      const savedClients = JSON.parse(
        localStorage.getItem("db_registered_clients") || "[]",
      );
      setSales(savedSales);
      setClients(savedClients);
      setLoading(false);
    }, 500);
  };

  const addToHistory = (type: "cmd" | "resp", text: string) => {
    setCliHistory((prev) => [...prev, { type, text }].slice(-20));
  };

  const runAgent = async (agentId: string) => {
    if (agentId === "history") {
      setActiveView("history");
      return;
    }

    setIsProcessing(agentId);
    setAgents((prev) =>
      prev.map((a) => (a.id === agentId ? { ...a, status: "running" } : a)),
    );

    try {
      const agent = agents.find((a) => a.id === agentId);
      const prompt = `Aja como um agente de IA especializado: ${agent?.name}. Sua tarefa é: ${agent?.description}. Gere um relatório breve simulando uma análise real. Use dados fictícios.`;
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });
      setActiveResults(response.text || "");
      setAgents((prev) =>
        prev.map((a) => (a.id === agentId ? { ...a, status: "completed" } : a)),
      );
    } catch (error: any) {
      console.error(`Error running agent ${agentId}:`, error);
      if (error?.status === 429 || error?.message?.includes("quota")) {
        setActiveResults(
          "Limite de uso da IA atingido para este agente. Por favor, tente novamente mais tarde.",
        );
      } else {
        setActiveResults("Erro ao processar a inteligência do agente.");
      }
      setAgents((prev) =>
        prev.map((a) => (a.id === agentId ? { ...a, status: "idle" } : a)),
      );
    } finally {
      setIsProcessing(null);
    }
  };

  const handleCliSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliInput.trim()) return;
    const input = cliInput.trim().toLowerCase();
    addToHistory("cmd", cliInput);
    setCliInput("");
    if (input === "history") {
      runAgent("history");
    } else if (input === "help") {
      addToHistory("resp", "Comandos: help, list, run [nome], clear, history");
    } else if (input === "list") {
      addToHistory("resp", `Agentes: ${agents.map((a) => a.name).join(", ")}`);
    } else if (input === "clear") {
      setCliHistory([]);
      setActiveResults(null);
    } else {
      addToHistory("resp", "Comando processado via Kernel Juca...");
    }
  };

  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      // Filter by Client
      if (filterClient !== "all" && sale.clientId !== filterClient)
        return false;

      // Filter by Product
      if (filterProduct !== "all") {
        const hasProduct = sale.itemsList?.some(
          (item) => item.name === filterProduct,
        );
        if (!hasProduct) return false;
      }

      // Filter by Period
      const saleDate = new Date(sale.date);
      const now = new Date();

      if (filterPeriod === "hoje") {
        if (saleDate.toDateString() !== now.toDateString()) return false;
      } else if (filterPeriod === "semana") {
        const weekAgo = new Date();
        weekAgo.setDate(now.getDate() - 7);
        if (saleDate < weekAgo) return false;
      } else if (filterPeriod === "mes") {
        if (
          saleDate.getMonth() !== now.getMonth() ||
          saleDate.getFullYear() !== now.getFullYear()
        )
          return false;
      } else if (filterPeriod === "personalizado") {
        const saleYMD = new Date(
          saleDate.getTime() - saleDate.getTimezoneOffset() * 60000,
        )
          .toISOString()
          .split("T")[0];
        if (customDateStart && saleYMD < customDateStart) return false;
        if (customDateEnd && saleYMD > customDateEnd) return false;
      }

      // Search term (Client name, Sale ID or Product name)
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const client = clients.find(
          (c) => c.id.toString() === sale.clientId?.toString(),
        );
        const clientName = client
          ? client.name.toLowerCase()
          : "consumidor final";

        const matchesClient = clientName.includes(term);
        const matchesId = sale.id.toLowerCase().includes(term);
        const matchesItems = sale.itemsList?.some((item) =>
          item.name.toLowerCase().includes(term),
        );

        if (!matchesClient && !matchesId && !matchesItems) {
          return false;
        }
      }

      return true;
    });
  }, [
    sales,
    clients,
    filterClient,
    filterProduct,
    filterPeriod,
    searchTerm,
    customDateStart,
    customDateEnd,
  ]);

  const uniqueProducts = useMemo(() => {
    const products = new Set<string>();
    sales.forEach((sale) => {
      sale.itemsList?.forEach((item) => {
        products.add(item.name);
      });
    });
    return Array.from(products).sort();
  }, [sales]);

  const stats = useMemo(() => {
    const validSales = sales.filter((s) => !s.deleted);
    const now = new Date();
    const todaySales = validSales.filter(
      (s) => new Date(s.date).toDateString() === now.toDateString(),
    );

    const weekAgo = new Date();
    weekAgo.setDate(now.getDate() - 7);
    const weekSales = validSales.filter((s) => new Date(s.date) >= weekAgo);

    const monthSales = validSales.filter((s) => {
      const d = new Date(s.date);
      return (
        d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
      );
    });

    const periodTotal = filteredSales
      .filter((s) => !s.deleted)
      .reduce((acc, s) => acc + s.total, 0);
    const clientTotal =
      filterClient !== "all"
        ? validSales
            .filter((s) => s.clientId === filterClient)
            .reduce((acc, s) => acc + s.total, 0)
        : validSales.reduce((acc, s) => acc + s.total, 0);

    return {
      today: todaySales.reduce((acc, s) => acc + s.total, 0),
      week: weekSales.reduce((acc, s) => acc + s.total, 0),
      month: monthSales.reduce((acc, s) => acc + s.total, 0),
      period: periodTotal,
      client: clientTotal,
    };
  }, [sales, filteredSales, filterClient]);

  const getPaymentMethodLabel = (method: string) => {
    switch (method) {
      case "cash":
        return "Dinheiro";
      case "credit":
        return "Cartão de Crédito";
      case "debit":
        return "Cartão de Débito";
      case "pix":
        return "PIX";
      case "a_receber":
        return "A Receber (Fiado)";
      default:
        return method;
    }
  };

  const generateReceiptPDF = (sale: Sale, format: "thermal" | "a4" = "a4") => {
    const isThermal = format === "thermal";
    const doc = isThermal
      ? new jsPDF({ unit: "mm", format: [80, 200] })
      : new jsPDF();

    const margin = isThermal ? 5 : 14;
    let currY = margin + 5;

    // Header
    doc.setFontSize(isThermal ? 10 : 12);
    doc.setFont("helvetica", "bold");
    doc.text("FERRAGISTA JUCA", margin, currY);
    currY += isThermal ? 5 : 7;

    doc.setFontSize(isThermal ? 7 : 9);
    doc.setFont("helvetica", "normal");
    doc.text("CNPJ: 31.951.565/0001-88", margin, currY);
    currY += isThermal ? 4 : 5;
    doc.text(
      "RUA PILADE BAIOCCHI QD 34 LT45, SN",
      margin,
      currY,
    );
    currY += isThermal ? 4 : 5;
    doc.text(
      "VEIGA JARDIM AP DE GOIANIA",
      margin,
      currY,
    );
    currY += isThermal ? 4 : 5;
    doc.text("(62)995008688 | vendaconstrutor@gmail.com", margin, currY);
    currY += isThermal ? 6 : 8;

    doc.setDrawColor(200);
    doc.line(margin, currY, isThermal ? 75 : 196, currY);
    currY += isThermal ? 8 : 10;

    doc.setFontSize(isThermal ? 12 : 18);
    doc.setFont("helvetica", "bold");
    doc.text("COMPROVANTE DE VENDA", margin, currY);
    currY += isThermal ? 8 : 12;

    const clientData = clients.find(
      (c) => c.id.toString() === sale.clientId?.toString(),
    );
    const clientName = clientData ? clientData.name : "Consumidor Final";

    doc.setFontSize(isThermal ? 8 : 11);
    doc.setFont("helvetica", "normal");
    doc.text(`Venda ID: #${sale.id}`, margin, currY);
    currY += isThermal ? 4 : 6;
    doc.text(`Cliente: ${clientName}`, margin, currY);
    currY += isThermal ? 4 : 6;
    doc.text(
      `Data: ${new Date(sale.date).toLocaleString("pt-BR")}`,
      margin,
      currY,
    );
    currY += isThermal ? 4 : 6;
    doc.text(
      `Método: ${getPaymentMethodLabel(sale.paymentMethod)}`,
      margin,
      currY,
    );
    currY += isThermal ? 6 : 10;

    autoTable(doc, {
      startY: currY,
      margin: { left: margin, right: margin },
      head: [["Qtd", "Produto", "Preço", "Total"]],
      body: (sale.itemsList || []).map((item) => [
        item.quantity,
        item.name.toUpperCase(),
        `R$ ${item.price.toFixed(2)}`,
        `R$ ${(item.price * item.quantity).toFixed(2)}`,
      ]),
      headStyles: { fillColor: [255, 255, 255] as any, textColor: [0, 0, 0] as any, fontStyle: 'bold' },
      styles: { fontSize: isThermal ? 7 : 9, cellPadding: isThermal ? 1 : 2, lineWidth: 0.1, lineColor: [0, 0, 0] as any },
      theme: "grid",
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFontSize(isThermal ? 10 : 12);
    doc.setFont("helvetica", "bold");
    doc.text(
      `TOTAL: R$ ${sale.total.toFixed(2).replace(".", ",")}`,
      margin,
      finalY,
    );

    if (sale.paymentMethod === "a_receber") {
      doc.setFontSize(isThermal ? 6 : 9);
      doc.setTextColor(220, 50, 50);
      doc.text(
        "ESTA VENDA FOI REALIZADA COMO CONTA A RECEBER (FIADO).",
        margin,
        finalY + (isThermal ? 6 : 10),
      );
    }

    doc.setFontSize(isThermal ? 5 : 8);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(100);
    doc.text(
      "Controle Interno - Não é Documento Fiscal. Obrigado!",
      margin,
      finalY + (isThermal ? 12 : 18),
    );

    doc.save(`${isThermal ? "termica" : "a4"}-venda-${sale.id}.pdf`);

    addNotification({
      title: "PDF Gerado",
      message: `Comprovante ${isThermal ? "Térmico" : "A4"} #${sale.id} gerado com sucesso.`,
      type: "success",
    });
  };

  const exportToPDF = (data: Sale[], title: string) => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(title, 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Data de Geração: ${new Date().toLocaleString("pt-BR")}`, 14, 28);

    autoTable(doc, {
      startY: 35,
      head: [["ID", "Data", "Cliente", "Itens", "Método", "Total"]],
      body: data.map((sale) => {
        const client = clients.find(
          (c) => c.id.toString() === sale.clientId?.toString(),
        );
        return [
          `#${sale.id.toUpperCase()}`,
          new Date(sale.date).toLocaleDateString("pt-BR"),
          client ? client.name : "Consumidor Final",
          sale.items,
          getPaymentMethodLabel(sale.paymentMethod),
          `R$ ${sale.total.toFixed(2).replace(".", ",")}`,
        ];
      }),
      headStyles: { fillColor: [17, 24, 39] as any },
      theme: "grid",
      styles: { fontSize: 8 },
    });

    const total = data.reduce((acc, sale) => acc + sale.total, 0);
    const finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.setFont("helvetica", "bold");
    doc.text(
      `TOTAL DO RELATÓRIO: R$ ${total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
      14,
      finalY,
    );

    addNotification({
      title: "Relatório Exportado",
      message: `${title} gerado com sucesso.`,
      type: "success",
    });

    doc.save(
      `${title.toLowerCase().replace(/\s+/g, "-")}-${new Date().getTime()}.pdf`,
    );
  };

  const handlePrint = (sale: Sale, format: "thermal" | "a4") => {
    generateReceiptPDF(sale, format);
  };

  const requestDeleteSale = (sale: Sale) => {
    setSaleToDelete(sale);
  };

  const confirmDeleteSale = async () => {
    if (!saleToDelete) return;

    // 1. Marcar como deleted no bd_sales
    const updatedSales = sales.map((s) =>
      s.id === saleToDelete.id ? { ...s, deleted: true } : s,
    );
    setSales(updatedSales);
    localStorage.setItem("db_sales", JSON.stringify(updatedSales));

    // 2. Retornar os produtos ao estoque
    try {
      const { getProductsDb, saveProductsDb } = await import("../utils/db");
      const dbProducts = await getProductsDb();
      if (dbProducts && saleToDelete.itemsList) {
        saleToDelete.itemsList.forEach((soldItem: any) => {
          const productIndex = dbProducts.findIndex(
            (p: any) => p.id.toString() === soldItem.id.toString(),
          );
          if (productIndex !== -1) {
            dbProducts[productIndex].stock =
              (dbProducts[productIndex].stock || 0) + soldItem.quantity;
          }
        });
        await saveProductsDb(dbProducts);
      }
    } catch (error) {}

    // 3. Se for 'a_receber', remover da dívida do cliente
    let refundAmount = 0;
    if (saleToDelete.paymentMethod === "a_receber" && saleToDelete.clientId) {
      try {
        const dbRegClientsStr = localStorage.getItem("db_registered_clients");
        if (dbRegClientsStr) {
          let dbRegClients = JSON.parse(dbRegClientsStr);
          const cliIdx = dbRegClients.findIndex(
            (c: any) => c.id.toString() === saleToDelete.clientId?.toString(),
          );
          if (cliIdx !== -1) {
            const oldDebt = dbRegClients[cliIdx].debt || 0;
            if (oldDebt < saleToDelete.total) {
              refundAmount = saleToDelete.total - oldDebt;
            }
            dbRegClients[cliIdx].debt = Math.max(
              0,
              oldDebt - saleToDelete.total,
            );
            if (dbRegClients[cliIdx].sales) {
              dbRegClients[cliIdx].sales = dbRegClients[cliIdx].sales.filter(
                (s: any) => s.id !== saleToDelete.id,
              );
            }
          }
          localStorage.setItem(
            "db_registered_clients",
            JSON.stringify(dbRegClients),
          );
        }

        const dbCliStr = localStorage.getItem("db_clientes");
        if (dbCliStr) {
          let dbCli = JSON.parse(dbCliStr);
          const cliIdx2 = dbCli.findIndex(
            (c: any) => c.id.toString() === saleToDelete.clientId?.toString(),
          );
          if (cliIdx2 !== -1) {
            dbCli[cliIdx2].dividaAtual = Math.max(
              0,
              (dbCli[cliIdx2].dividaAtual || 0) - saleToDelete.total,
            );
          }
          localStorage.setItem("db_clientes", JSON.stringify(dbCli));
        }

        // Diminuir do total fiado recebido para constar a saída do caixa
        if (refundAmount > 0) {
          const totalFiadoReceived = parseFloat(
            localStorage.getItem("db_total_fiado_received") || "0",
          );
          localStorage.setItem(
            "db_total_fiado_received",
            Math.max(0, totalFiadoReceived - refundAmount).toString(),
          );
        }
      } catch (error) {}
    }

    addNotification({
      title: "Venda Deletada",
      message: `A venda #${saleToDelete.id} foi deletada. Estoque e financeiro revertidos.`,
      type: "success",
    });
    setSaleToDelete(null);
  };

  const getPaymentIcon = (method: string) => {
    switch (method) {
      case "cash":
        return <DollarSign className="w-4 h-4 text-emerald-500" />;
      case "credit":
        return <CreditCard className="w-4 h-4 text-blue-500" />;
      case "debit":
        return <CreditCard className="w-4 h-4 text-purple-500" />;
      case "pix":
        return <TrendingUp className="w-4 h-4 text-cyan-500" />;
      case "a_receber":
        return <Clock className="w-4 h-4 text-rose-500" />;
      default:
        return <Wallet className="w-4 h-4 text-gray-500" />;
    }
  };

  if (activeView === "overview") {
    return (
      <div className="p-8 max-w-[1400px] mx-auto space-y-8 animate-in fade-in duration-500">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-3">
              Central de Relatórios & IA
              <span className="bg-[#5a45ff] text-white text-[10px] px-2 py-0.5 rounded-full uppercase tracking-tighter">
                Powered by Juca
              </span>
            </h1>
            <p className="text-gray-500 font-medium mt-1">
              Acesse dados históricos ou utilize nossos agentes para análises
              avançadas.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-indigo-50 px-4 py-2 rounded-2xl border border-indigo-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span className="text-xs font-black text-indigo-900 uppercase">
                IA Ativa
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
            {agents.map((agent) => (
              <div
                key={agent.id}
                onClick={() =>
                  agent.id === "history" && setActiveView("history")
                }
                className={`bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 group relative overflow-hidden cursor-pointer ${isProcessing === agent.id ? "ring-2 ring-indigo-500" : ""}`}
              >
                <div className="flex items-start justify-between mb-6">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner ${
                      agent.color === "blue"
                        ? "bg-blue-50 text-blue-600"
                        : agent.color === "purple"
                          ? "bg-purple-50 text-purple-600"
                          : agent.color === "cyan"
                            ? "bg-cyan-50 text-cyan-600"
                            : agent.color === "indigo"
                              ? "bg-indigo-50 text-indigo-600"
                              : "bg-amber-50 text-amber-600"
                    }`}
                  >
                    <agent.icon className="w-6 h-6" />
                  </div>
                  {agent.id === "history" ? (
                    <div className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                      <span className="text-[10px] font-black uppercase tracking-widest">
                        Base de Dados
                      </span>
                    </div>
                  ) : agent.status === "running" ? (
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
                      <Zap className="w-3.5 h-3.5" />
                      <span className="text-[11px] font-black uppercase tracking-widest">
                        IA Lab
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 mb-8">
                  <h3 className="text-xl font-black text-gray-900 group-hover:text-indigo-600 transition-colors">
                    {agent.name}
                  </h3>
                  <p className="text-sm text-gray-500 font-medium leading-relaxed">
                    {agent.description}
                  </p>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    runAgent(agent.id);
                  }}
                  disabled={isProcessing !== null}
                  className={`w-full py-4 rounded-2xl font-black text-sm transition-all active:scale-95 flex items-center justify-center gap-2 ${
                    agent.id === "history"
                      ? "bg-indigo-600 text-white hover:bg-indigo-700"
                      : "bg-gray-900 text-white hover:bg-black"
                  }`}
                >
                  {agent.id === "history" ? (
                    <ArrowRight className="w-4 h-4" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  {agent.id === "history"
                    ? "Acessar Histórico"
                    : "Consultar Agente"}
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-6">
            <div className="bg-[#1a1c23] rounded-[2.5rem] p-6 text-white h-auto min-h-[450px] flex flex-col shadow-2xl relative overflow-hidden border border-gray-800">
              <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 blur-[80px]"></div>
              <div className="flex-1 font-mono text-[13px] space-y-3 relative z-10 overflow-y-auto max-h-[300px]">
                {cliHistory.length === 0 && !activeResults && (
                  <div className="text-gray-600 italic">
                    Central de Comando Juca IA pronta.
                  </div>
                )}
                {cliHistory.map((item, i) => (
                  <div
                    key={i}
                    className={
                      item.type === "cmd" ? "text-gray-400" : "text-indigo-400"
                    }
                  >
                    {item.type === "cmd" ? `> ${item.text}` : item.text}
                  </div>
                ))}
                {activeResults && (
                  <div className="text-gray-300 mt-4 border-l-2 border-indigo-500/30 pl-4 relative group">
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
              </div>
              <form
                onSubmit={handleCliSubmit}
                className="mt-4 pt-4 border-t border-white/5"
              >
                <input
                  type="text"
                  value={cliInput}
                  onChange={(e) => setCliInput(e.target.value)}
                  placeholder="Comando..."
                  className="w-full bg-black/40 border border-white/5 rounded-xl px-4 py-3 text-sm font-mono text-white outline-none focus:border-indigo-500/50"
                />
              </form>
            </div>

            <div className="bg-gradient-to-br from-indigo-600 to-blue-700 rounded-[2rem] p-6 text-white shadow-xl">
              <div className="flex items-center gap-3 mb-3">
                <TrendingUp className="w-5 h-5 text-white/80" />
                <h4 className="text-[10px] font-black uppercase tracking-[0.2em]">
                  Desempenho Global
                </h4>
              </div>
              <p className="text-2xl font-black">
                R${" "}
                {sales
                  .reduce((acc, s) => acc + s.total, 0)
                  .toLocaleString("pt-BR")}
              </p>
              <p className="text-[10px] text-white/60 font-bold mt-1 uppercase tracking-wider">
                Total de Vendas Acumuladas
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header with Back Button */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <button
            onClick={() => setActiveView("overview")}
            className="w-12 h-12 bg-white border border-gray-100 rounded-2xl flex items-center justify-center text-gray-400 hover:text-[#5a45ff] hover:border-[#5a45ff]/20 transition-all shadow-sm active:scale-90"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <h1 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-3">
              Histórico de Vendas
            </h1>
            <p className="text-gray-500 font-medium mt-1">
              Gerenciamento completo das transações PDV.
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={loadData}
              className="p-3 bg-white border border-gray-100 rounded-2xl text-gray-400 hover:text-gray-900 shadow-sm transition-all active:scale-95"
            >
              <RefreshCw
                className={`w-5 h-5 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <div className="bg-white p-1 rounded-2xl border border-gray-100 flex shadow-sm">
              {[
                { id: "tudo", label: "Tudo" },
                { id: "hoje", label: "Hoje" },
                { id: "semana", label: "Semana" },
                { id: "mes", label: "Mês" },
                { id: "personalizado", label: "Personalizado" },
              ].map((period) => (
                <button
                  key={period.id}
                  onClick={() => setFilterPeriod(period.id)}
                  className={`px-5 py-2 rounded-xl text-sm font-bold transition-all ${
                    filterPeriod === period.id
                      ? "bg-[#5a45ff] text-white shadow-lg shadow-[#5a45ff]/20"
                      : "text-gray-400 hover:text-gray-600"
                  }`}
                >
                  {period.label}
                </button>
              ))}
            </div>
          </div>
          {filterPeriod === "personalizado" && (
            <div className="flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
              <input
                type="date"
                value={customDateStart}
                onChange={(e) => setCustomDateStart(e.target.value)}
                className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 focus:outline-none focus:border-[#5a45ff]"
              />
              <span className="text-gray-400 text-sm">até</span>
              <input
                type="date"
                value={customDateEnd}
                onChange={(e) => setCustomDateEnd(e.target.value)}
                className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-700 focus:outline-none focus:border-[#5a45ff]"
              />
            </div>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row gap-4 w-full bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm">
          <div className="flex-1 min-w-[200px] space-y-4">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
              Filtrar por Cliente
            </label>
            <div className="relative">
              <Users className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <select
                value={filterClient}
                onChange={(e) => setFilterClient(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:ring-2 focus:ring-[#5a45ff]/10 focus:border-[#5a45ff] appearance-none"
              >
                <option value="all">Todos os Clientes</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
          <div className="w-[1px] bg-gray-100 hidden sm:block mx-2"></div>
          <div className="flex-1 min-w-[200px] space-y-4">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
              Filtrar por Produto
            </label>
            <div className="relative">
              <Package className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <select
                value={filterProduct}
                onChange={(e) => setFilterProduct(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:ring-2 focus:ring-[#5a45ff]/10 focus:border-[#5a45ff] appearance-none"
              >
                <option value="all">Todos os Produtos</option>
                {uniqueProducts.map((product, idx) => (
                  <option key={idx} value={product}>
                    {product}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="w-full grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {[
            {
              label: "Total Hoje",
              value: stats.today,
              color: "text-emerald-500",
              bg: "bg-emerald-50",
            },
            {
              label: "Total Semana",
              value: stats.week,
              color: "text-blue-500",
              bg: "bg-blue-50",
            },
            {
              label: "Total Mês",
              value: stats.month,
              color: "text-purple-500",
              bg: "bg-purple-50",
            },
            {
              label: "Total do Período",
              value: stats.period,
              color: "text-[#5a45ff]",
              bg: "bg-indigo-50",
            },
            {
              label:
                filterClient !== "all"
                  ? "Total Geral (Cliente)"
                  : "Total Geral",
              value: stats.client,
              color: "text-gray-900",
              bg: "bg-gray-50",
            },
          ].map((card, i) => (
            <div
              key={i}
              className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col justify-center gap-1"
            >
              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest truncate">
                {card.label}
              </p>
              <p className={`text-xl font-black ${card.color}`}>
                R${" "}
                {card.value.toLocaleString("pt-BR", {
                  minimumFractionDigits: 2,
                })}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Sales List Table */}
      <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-gray-50 flex items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por ID ou Cliente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-medium outline-none focus:ring-2 focus:ring-[#5a45ff]/10 transition-all"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const latestSale = filteredSales[0];
                if (latestSale) handlePrint(latestSale, "thermal");
              }}
              className="p-3 bg-white border border-gray-100 rounded-2xl text-rose-500 hover:bg-rose-50 transition-all shadow-sm group"
              title="Reimprimir Última Venda (Cupom Original)"
            >
              <Printer className="w-5 h-5 group-hover:scale-110 transition-transform" />
            </button>
            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="flex items-center gap-2 px-6 py-3 bg-gray-900 text-white rounded-2xl font-bold text-sm hover:bg-black transition-all active:scale-95"
              >
                <Download className="w-4 h-4" />
                Exportar Relatório
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showExportMenu ? "rotate-180" : ""}`}
                />
              </button>

              <AnimatePresence>
                {showExportMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setShowExportMenu(false)}
                    ></div>
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50 py-2"
                    >
                      <button
                        onClick={() => {
                          exportToPDF(
                            filteredSales,
                            "Relatório de Vendas (Filtrado)",
                          );
                          setShowExportMenu(false);
                        }}
                        className="w-full px-6 py-4 text-left hover:bg-gray-50 flex flex-col gap-1 transition-colors"
                      >
                        <span className="text-sm font-black text-gray-900">
                          Exportar Filtrados
                        </span>
                        <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                          {filteredSales.length} registros no período
                          selecionado
                        </span>
                      </button>
                      <div className="h-px bg-gray-50 mx-4"></div>
                      <button
                        onClick={() => {
                          exportToPDF(sales, "Relatório de Vendas (Completo)");
                          setShowExportMenu(false);
                        }}
                        className="w-full px-6 py-4 text-left hover:bg-gray-50 flex flex-col gap-1 transition-colors"
                      >
                        <span className="text-sm font-black text-gray-900">
                          Exportar Completo
                        </span>
                        <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                          {sales.length} registros no total histórico
                        </span>
                      </button>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50/50">
                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                  ID / Data
                </th>
                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                  Cliente
                </th>
                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">
                  Itens
                </th>
                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                  Método
                </th>
                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">
                  Total
                </th>
                <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCw className="w-8 h-8 text-[#5a45ff] animate-spin" />
                      <p className="text-gray-400 font-bold uppercase tracking-widest text-xs">
                        Carregando transações...
                      </p>
                    </div>
                  </td>
                </tr>
              ) : filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-40">
                      <ShoppingBag className="w-12 h-12 text-gray-300" />
                      <p className="text-gray-500 font-bold text-lg">
                        Nenhuma venda encontrada para este período.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredSales.map((sale) => {
                  const client = clients.find(
                    (c) => c.id.toString() === sale.clientId?.toString(),
                  );
                  const isDeleted = sale.deleted === true;
                  return (
                    <tr
                      key={sale.id}
                      className={`hover:bg-gray-50/50 transition-colors group ${isDeleted ? "opacity-60" : ""}`}
                    >
                      <td className="px-8 py-6">
                        <div>
                          <p
                            className={`text-xs font-black ${isDeleted ? "text-rose-500 line-through" : "text-gray-900 group-hover:text-[#5a45ff] transition-colors"}`}
                          >
                            #{sale.id.toUpperCase()}
                          </p>
                          <p className="text-[10px] font-bold text-gray-400 mt-0.5">
                            {new Date(sale.date).toLocaleDateString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                          {isDeleted && (
                            <span className="text-[9px] text-white bg-rose-500 px-1 py-0.5 rounded font-bold uppercase mt-1 inline-block">
                              Deletada
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full ${isDeleted ? "bg-rose-50" : "bg-gray-100"} flex items-center justify-center text-gray-500 font-black text-[10px]`}
                          >
                            {client ? client.name.charAt(0) : "C"}
                          </div>
                          <div>
                            <p
                              className={`text-sm font-bold ${isDeleted ? "text-gray-500 line-through" : "text-gray-800"}`}
                            >
                              {client ? client.name : "Consumidor Final"}
                            </p>
                            <p className="text-[10px] text-gray-400">
                              {client?.empresa || "Venda Balcão"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-6 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span
                            className={`${isDeleted ? "bg-rose-50 text-rose-500 line-through" : "bg-gray-100 text-gray-600"} px-3 py-1 rounded-full text-[10px] font-black`}
                          >
                            {sale.items} {sale.items === 1 ? "ITEM" : "ITENS"}
                          </span>
                          {sale.itemsList &&
                            sale.itemsList.length > 0 &&
                            !isDeleted && (
                              <div className="flex flex-wrap justify-center gap-1 mt-1">
                                {Array.from(
                                  new Set(
                                    sale.itemsList
                                      .filter((i: any) => i.location)
                                      .map((i: any) => i.location),
                                  ),
                                )
                                  .slice(0, 2)
                                  .map((loc: any, idx) => (
                                    <span
                                      key={idx}
                                      className="text-[9px] bg-amber-50 text-amber-600 px-1.5 py-0.5 rounded border border-amber-100 font-bold uppercase"
                                    >
                                      {loc}
                                    </span>
                                  ))}
                                {new Set(
                                  sale.itemsList
                                    .filter((i: any) => i.location)
                                    .map((i: any) => i.location),
                                ).size > 2 && (
                                  <span className="text-[9px] text-gray-400 font-bold">
                                    ...
                                  </span>
                                )}
                              </div>
                            )}
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-2">
                          {getPaymentIcon(sale.paymentMethod)}
                          <span
                            className={`text-[11px] font-bold ${isDeleted ? "text-gray-400 line-through" : "text-gray-700"}`}
                          >
                            {getPaymentMethodLabel(sale.paymentMethod)}
                          </span>
                        </div>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <p
                          className={`text-sm font-black ${isDeleted ? "text-rose-500 line-through" : "text-gray-900"}`}
                        >
                          R${" "}
                          {sale.total.toLocaleString("pt-BR", {
                            minimumFractionDigits: 2,
                          })}
                        </p>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => requestDeleteSale(sale)}
                            disabled={isDeleted}
                            className="p-2 bg-gray-50 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Deletar Venda"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => handlePrint(sale, "thermal")}
                            className="p-2 bg-gray-50 text-gray-400 hover:text-[#5a45ff] hover:bg-indigo-50 rounded-xl transition-all active:scale-95"
                            title="Imprimir Cupom"
                          >
                            <Printer className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => setSelectedSale(sale)}
                            className="p-2 bg-gray-50 text-gray-400 hover:text-[#5a45ff] hover:bg-indigo-50 rounded-xl transition-all active:scale-95"
                            title="Ver Detalhes"
                          >
                            <Eye className="w-5 h-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sale Detail Modal */}
      <AnimatePresence>
        {selectedSale && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedSale(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[2.5rem] w-full max-w-2xl relative z-10 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-[#5a45ff]">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-gray-900 uppercase">
                      Detalhes da Venda
                    </h2>
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">
                      #{selectedSale.id.toUpperCase()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedSale(null)}
                  className="p-3 bg-gray-50 text-gray-400 hover:text-gray-900 rounded-full transition-all"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
                {/* Sale Info */}
                <div className="grid grid-cols-3 gap-6">
                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">
                      Data
                    </p>
                    <p className="text-sm font-bold text-gray-900">
                      {new Date(selectedSale.date).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">
                      Pagamento
                    </p>
                    <p className="text-sm font-bold text-gray-900">
                      {getPaymentMethodLabel(selectedSale.paymentMethod)}
                    </p>
                  </div>
                  <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100">
                    <p className="text-[10px] font-black text-[#5a45ff] uppercase tracking-widest mb-1">
                      Valor Total
                    </p>
                    <p className="text-sm font-black text-[#5a45ff]">
                      R${" "}
                      {selectedSale.total.toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                      })}
                    </p>
                  </div>
                </div>

                {/* Items Table */}
                <div className="space-y-4">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">
                    Itens da Venda
                  </h3>
                  <div className="border border-gray-100 rounded-2xl overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                            Descrição
                          </th>
                          <th className="px-6 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">
                            Localiz.
                          </th>
                          <th className="px-6 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">
                            Qtd
                          </th>
                          <th className="px-6 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">
                            Unitário
                          </th>
                          <th className="px-6 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {selectedSale.itemsList?.map((item, idx) => (
                          <tr key={idx}>
                            <td className="px-6 py-4 text-sm font-medium text-gray-700">
                              {item.name}
                            </td>
                            <td className="px-6 py-4 text-center">
                              <span className="text-[10px] bg-amber-50 text-amber-700 px-2 py-1 rounded-lg font-black border border-amber-100 uppercase tracking-tight">
                                {item.location || "N/A"}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-600 text-center">
                              {item.quantity}
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-600 text-right">
                              R$ {item.price.toFixed(2)}
                            </td>
                            <td className="px-6 py-4 text-sm font-bold text-gray-900 text-right">
                              R$ {item.total.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="p-8 border-t border-gray-100 bg-gray-50/50 flex gap-4">
                <button
                  className="flex-1 bg-gray-900 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-black transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                  onClick={() => handlePrint(selectedSale, "thermal")}
                >
                  <Printer className="w-4 h-4" />
                  Reimprimir Comprovante
                </button>
                <button
                  onClick={() => setSelectedSale(null)}
                  className="px-8 py-4 bg-white border border-gray-200 text-gray-600 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-gray-50 transition-all active:scale-[0.98]"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {saleToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSaleToDelete(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-3xl p-8 shadow-2xl flex flex-col items-center text-center"
            >
              <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mb-6">
                <Trash2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">
                Excluir Venda?
              </h3>
              <p className="text-gray-500 mb-6 max-w-sm">
                Tem certeza que deseja deletar a venda{" "}
                <strong>#{saleToDelete.id.toUpperCase()}</strong>? Isso
                retornará os itens ao estoque e desfará os valores financeiros.
                Essa ação não pode ser desfeita.
              </p>

              <div className="bg-rose-50 border border-rose-100 rounded-2xl p-4 w-full mb-8">
                <p className="text-[11px] font-black text-rose-500 uppercase tracking-widest mb-1">
                  Dedução no Saldo em Caixa
                </p>
                <p className="text-2xl font-black text-rose-600">
                  - R${" "}
                  {deductionAmount.toLocaleString("pt-BR", {
                    minimumFractionDigits: 2,
                  })}
                </p>
              </div>

              <div className="flex w-full gap-4">
                <button
                  onClick={() => setSaleToDelete(null)}
                  className="flex-1 py-4 bg-gray-100 text-gray-700 font-bold rounded-2xl hover:bg-gray-200 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmDeleteSale}
                  className="flex-1 py-4 bg-rose-500 text-white font-bold rounded-2xl hover:bg-rose-600 transition-colors"
                >
                  Excluir Venda
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PDF generation handles the layout directly */}
    </div>
  );
}
