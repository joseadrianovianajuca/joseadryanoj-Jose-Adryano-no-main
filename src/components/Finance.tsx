import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  DollarSign,
  Plus,
  Search,
  Clock,
  AlertTriangle,
  Calendar,
  Database,
  X,
  Barcode,
  Landmark,
  FilePlus,
  Users,
  PhoneIcon,
  Mail,
  Receipt,
  ChevronDown,
  CheckCircle2,
  FileText,
  Trash2,
  Eye,
  Edit2,
  Sparkles,
  Handshake,
  Paperclip,
  Percent,
  CreditCard,
  ExternalLink,
  FileX2,
  ShoppingCart,
  FileDown,
  ArrowUpCircle,
  ArrowDownCircle,
  PlusCircle,
  ListFilter
} from "lucide-react";
import { useNotifications } from "./NotificationProvider";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { logAuditAction } from "../utils/audit";
import { GoogleGenAI } from "../utils/gemini";
import { InadimplenciaReport } from "./Inadimplencia";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const openBase64InNewTab = (dataUrl: string | undefined) => {
  if (!dataUrl) return;
  if (dataUrl.startsWith("data:")) {
    try {
      const arr = dataUrl.split(",");
      const mime = arr[0].match(/:(.*?);/)?.[1] || "";
      const bstr = atob(arr[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      const blob = new Blob([u8arr], { type: mime });
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
    } catch (e) {
      console.error("Erro ao abrir arquivo:", e);
      // Fallback
      window.open(dataUrl, "_blank");
    }
  } else {
    window.open(dataUrl, "_blank");
  }
};

interface Expense {
  id: string;
  description: string;
  category?: string;
  value: number;
  dueDate: string;
  type: "Fixa" | "Variável";
  supplier?: string;
  invoiceNumber?: string;
  bankSlipNumber?: string;
  barcode?: string;
  status: "Pendente" | "Pago";
  files: {
    invoiceName?: string;
    invoiceData?: string;
    bankSlipName?: string;
    bankSlipData?: string;
    receiptName?: string;
    receiptData?: string;
  };
}

interface CaixaTransaction {
  id: string;
  type: "recebimento" | "retirada" | "adicao";
  amount: number;
  description: string;
  date: string;
}

export function Finance() {
  const { addNotification } = useNotifications();
  const [isCaixaModalOpen, setIsCaixaModalOpen] = useState(false);
  const [caixaTransactions, setCaixaTransactions] = useState<CaixaTransaction[]>(() => {
    try {
      const data = localStorage.getItem("db_caixa_transactions");
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  });

  const [isNewExpenseOpen, setIsNewExpenseOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "a_pagar" | "a_receber" | "inadimplencia"
  >("a_pagar");
  const [expandedClient, setExpandedClient] = useState<number | null>(null);

  // Data State
  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const saved = localStorage.getItem("db_expenses");
    if (!saved) return [];
    try {
      const parsed = JSON.parse(saved);
      // Migration: Ensure all expenses have the files object
      return parsed.map((e: any) => ({
        ...e,
        files: e.files || {},
      }));
    } catch {
      return [];
    }
  });

  // Form State
  const [formData, setFormData] = useState({
    description: "",
    category: "",
    supplier: "",
    value: "0,00",
    dueDate: new Date().toISOString().split("T")[0],
    type: "Fixa" as "Fixa" | "Variável",
    invoiceNumber: "",
    bankSlipNumber: "",
    barcode: "",
  });

  const [files, setFiles] = useState<{
    invoice?: { name: string; data: string };
    bankSlip?: { name: string; data: string };
    receipt?: { name: string; data: string };
  }>({});

  const [error, setError] = useState<string | null>(null);

  // File Input Refs
  const invoiceRef = useRef<HTMLInputElement>(null);
  const bankSlipRef = useRef<HTMLInputElement>(null);
  const receiptRef = useRef<HTMLInputElement>(null);

  const [searchFilters, setSearchFilters] = useState({
    supplier: "",
    cnpj: "",
    bankSlip: "",
    invoice: "",
    dueDateStart: "",
    dueDateEnd: "",
  });

  // Caixa Form State
  const [caixaFormData, setCaixaFormData] = useState({
    type: "adicao" as "adicao" | "retirada",
    amount: "0,00",
    description: "",
    date: new Date().toISOString().split("T")[0],
  });
  const [caixaFilterDate, setCaixaFilterDate] = useState("");

  const saveCaixaTransactions = (newTransactions: CaixaTransaction[]) => {
    setCaixaTransactions(newTransactions);
    localStorage.setItem("db_caixa_transactions", JSON.stringify(newTransactions));
  };

  const handleCaixaSubmit = () => {
    const numericAmount = parseFloat(
      caixaFormData.amount.replace(/\./g, "").replace(",", ".")
    );
    if (!numericAmount || numericAmount <= 0) {
      addNotification({ title: "Valor Inválido", message: "Informe um valor maior que zero", type: "error" });
      return;
    }
    if (!caixaFormData.description.trim()) {
      addNotification({ title: "Descrição Inválida", message: "Informe uma descrição", type: "error" });
      return;
    }

    const newTransaction: CaixaTransaction = {
      id: Date.now().toString(),
      type: caixaFormData.type,
      amount: numericAmount,
      description: caixaFormData.description,
      date: caixaFormData.date,
    };

    saveCaixaTransactions([...caixaTransactions, newTransaction]);
    setCaixaFormData({
      type: "adicao",
      amount: "0,00",
      description: "",
      date: new Date().toISOString().split("T")[0],
    });
    addNotification({ title: "Sucesso", message: "Movimentação registrada com sucesso!", type: "success" });
  };

  const [clientSearchTerm, setClientSearchTerm] = useState("");

  // Card Rates State
  const [cardRates, setCardRates] = useState<{
    debit: number;
    pix: number;
    credit: number[];
  }>(() => {
    try {
      const saved = localStorage.getItem("db_card_rates");
      return saved
        ? JSON.parse(saved)
        : {
            debit: 0,
            pix: 0,
            credit: Array(24).fill(0),
          };
    } catch {
      return {
        debit: 0,
        pix: 0,
        credit: Array(24).fill(0),
      };
    }
  });
  const [isCardRatesOpen, setIsCardRatesOpen] = useState(false);

  const [isBankConfigOpen, setIsBankConfigOpen] = useState(false);
  const [bankConfig, setBankConfig] = useState(() => {
    const saved = localStorage.getItem("db_bank_config");
    return saved ? JSON.parse(saved) : {
      bankName: "BANCO DO BRASIL",
      agency: "0000-0",
      account: "00000-0",
      assignor: "NOME DA EMPRESA LTDA",
      document: "00.000.000/0001-00",
      wallet: "17",
      instructions: "Não receber após o vencimento"
    };
  });

  const [isBoletoModalOpen, setIsBoletoModalOpen] = useState(false);
  const [boletoClient, setBoletoClient] = useState<any>(null);
  const [boletoDueDate, setBoletoDueDate] = useState(() => new Date().toISOString().split("T")[0]);

  // Persistence
  useEffect(() => {
    localStorage.setItem("db_expenses", JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem("db_card_rates", JSON.stringify(cardRates));
  }, [cardRates]);

  useEffect(() => {
    localStorage.setItem("db_bank_config", JSON.stringify(bankConfig));
  }, [bankConfig]);

  const [isSuggesting, setIsSuggesting] = useState(false);

  const handleSuggestWithAI = async () => {
    if (!formData.description && !formData.supplier) {
      setError("Informe a descrição ou fornecedor antes de pedir sugestão à IA.");
      return;
    }
    setError(null);
    setIsSuggesting(true);
    try {
      const prompt = `Você é um assistente financeiro de uma empresa. Analise a seguinte despesa:
Descrição: ${formData.description || 'Não informada'}
Fornecedor: ${formData.supplier || 'Não informado'}

Determine o Tipo (Fixa ou Variável) e uma Categoria Principal curta e clara (ex: Aluguel, Escritório, Impostos, Mercadoria, Despesas Bancárias, etc).
Responda APENAS com um objeto JSON válido, contendo as chaves: "type" (exatamente "Fixa" ou "Variável") e "category" (string). Se não tiver certeza, sugira Variável e uma categoria genérica, como "Outros". A resposta não deve conter formatação markdown de código, apenas o JSON puro, exemplo: {"type": "Variável", "category": "Mercadoria"}`;

      const aiResponse = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt
      });

      if (aiResponse?.text) {
        let jsonStr = aiResponse.text;
        if (jsonStr.startsWith("```json")) {
          jsonStr = jsonStr.replace(/```json/g, "").replace(/```/g, "").trim();
        } else if (jsonStr.startsWith("```")) {
          jsonStr = jsonStr.replace(/```/g, "").trim();
        }
         const data = JSON.parse(jsonStr);
        setFormData(prev => ({
          ...prev,
          type: data.type === "Fixa" ? "Fixa" : "Variável",
          category: data.category || "Outros",
        }));
        addNotification({
          title: "Sugestão da IA",
          message: `Classificado como ${data.type} - ${data.category}`,
          type: "success",
        });
      }
    } catch (error: any) {
      if (
        error?.status === 429 ||
        error?.status === 503 ||
        error?.message?.includes("quota") ||
        error?.message?.includes("JSON") ||
        error?.message?.includes("High demand")
      ) {
        addNotification({
          title: "IA Indisponível",
          message: "O serviço limitou o uso ou está indisponível. Sugestão manual necessária.",
          type: "alert",
        });
      } else {
        console.error(error);
        addNotification({
          title: "Erro na IA",
          message: "Não foi possível sugerir automaticamente.",
          type: "alert",
        });
      }
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleFileChange = (
    type: "invoice" | "bankSlip" | "receipt",
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        setFiles((prev) => ({
          ...prev,
          [type]: { name: file.name, data: reader.result as string },
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveExpense = () => {
    setError(null);
    const numericValue = parseFloat(formData.value.replace(",", "."));

    if (!formData.description.trim()) {
      setError("A descrição é obrigatória.");
      return;
    }
    if (isNaN(numericValue) || numericValue <= 0) {
      setError("O valor deve ser maior que zero.");
      return;
    }

    if (isEditMode && selectedExpense) {
      const updatedExpenses = expenses.map((e) =>
        e.id === selectedExpense.id
          ? {
              ...e,
              description: formData.description.trim(),
              category: formData.category.trim(),
              supplier: formData.supplier.trim(),
              value: numericValue,
              dueDate: formData.dueDate,
              type: formData.type,
              invoiceNumber: formData.invoiceNumber.trim(),
              bankSlipNumber: formData.bankSlipNumber.trim(),
              barcode: formData.barcode.trim(),
              files: {
                invoiceName: files.invoice?.name || e.files.invoiceName,
                invoiceData: files.invoice?.data || e.files.invoiceData,
                bankSlipName: files.bankSlip?.name || e.files.bankSlipName,
                bankSlipData: files.bankSlip?.data || e.files.bankSlipData,
                receiptName: files.receipt?.name || e.files.receiptName,
                receiptData: files.receipt?.data || e.files.receiptData,
              },
            }
          : e,
      );
      setExpenses(updatedExpenses);
    } else {
      const newExpense: Expense = {
        id: Math.random().toString(36).substr(2, 9),
        description: formData.description.trim(),
        category: formData.category.trim(),
        supplier: formData.supplier.trim(),
        value: numericValue,
        dueDate: formData.dueDate,
        type: formData.type,
        invoiceNumber: formData.invoiceNumber.trim(),
        bankSlipNumber: formData.bankSlipNumber.trim(),
        barcode: formData.barcode.trim(),
        status: "Pendente",
        files: {
          invoiceName: files.invoice?.name,
          invoiceData: files.invoice?.data,
          bankSlipName: files.bankSlip?.name,
          bankSlipData: files.bankSlip?.data,
          receiptName: files.receipt?.name,
          receiptData: files.receipt?.data,
        },
      };
      setExpenses([newExpense, ...expenses]);
    }

    setIsNewExpenseOpen(false);
    setIsEditMode(false);
    setSelectedExpense(null);
    setFormData({
      description: "",
      category: "",
      supplier: "",
      value: "0,00",
      dueDate: new Date().toISOString().split("T")[0],
      type: "Fixa",
      invoiceNumber: "",
      bankSlipNumber: "",
      barcode: "",
    });
    setFiles({});
  };

  const handleEditExpense = (expense: Expense) => {
    setSelectedExpense(expense);
    setFormData({
      description: expense.description,
      category: expense.category || "",
      supplier: expense.supplier || "",
      value: expense.value.toFixed(2).replace(".", ","),
      dueDate: expense.dueDate,
      type: expense.type,
      invoiceNumber: expense.invoiceNumber || "",
      bankSlipNumber: expense.bankSlipNumber || "",
      barcode: expense.barcode || "",
    });
    setIsEditMode(true);
    setIsNewExpenseOpen(true);
  };

  const handleViewExpense = (expense: Expense) => {
    setSelectedExpense(expense);
    setIsViewModalOpen(true);
  };

  const handleToggleStatus = (expense: Expense) => {
    const nextStatus = expense.status === "Pendente" ? "Pago" : "Pendente";
    setExpenses(
      expenses.map((e) =>
        e.id === expense.id ? { ...e, status: nextStatus } : e,
      ),
    );

    if (nextStatus === "Pago") {
      addNotification({
        title: "Despesa Paga",
        message: `A despesa "${expense.description}" foi marcada como paga.`,
        type: "success",
      });
    }
  };

  const handleDeleteExpense = (expense: Expense) => {
    if (
      confirm(`Deseja realmente excluir a despesa "${expense.description}"?`)
    ) {
      setExpenses(expenses.filter((e) => e.id !== expense.id));
      logAuditAction(
        "Exclusão de Despesa",
        `A despesa "${expense.description}" de R$ ${expense.value.toFixed(2)} foi excluída.`,
      );
      addNotification({
        title: "Despesa Excluída",
        message: "A despesa foi removida com sucesso.",
        type: "info",
      });
    }
  };

  const totalAPagar = expenses
    .filter((e) => e.status === "Pendente")
    .reduce((acc, curr) => acc + curr.value, 0);
  const totalPago = expenses
    .filter((e) => e.status === "Pago")
    .reduce((acc, curr) => acc + curr.value, 0);

  // --- Mês Atual - Cálculos ---
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();

  // Buscar vendas reais se existirem (do POS ou outro lugar)
  const salesData = (() => {
    try {
      const saved = localStorage.getItem("db_sales");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  })();

  const totalSalesAllTime = salesData
    .filter((s: any) => !s.deleted)
    .reduce((acc: number, curr: any) => acc + curr.total, 0);

  const salesThisMonth = salesData.filter((s: any) => {
    if (s.deleted) return false;
    const d = new Date(s.date);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });

  const totalSalesMonth = salesThisMonth.reduce(
    (acc: number, curr: any) => acc + curr.total,
    0,
  );

  // Se não houver vendas reais cadastradas, vamos usar um valor simulado baseado nos clientes
  // para não deixar o gráfico vazio nesta demonstração inicial
  const displaySalesMonth = totalSalesMonth > 0 ? totalSalesMonth : 12450.8;

  const totalExpensesMonth = expenses.reduce(
    (acc, curr) => acc + curr.value,
    0,
  );

  const calculateOperationalProfit = () => {
    if (totalSalesMonth === 0) return displaySalesMonth - totalExpensesMonth;

    const totalNetProfit = salesThisMonth.reduce((acc: number, sale: any) => {
      let feePercentage = 0;
      if (sale.paymentMethod === "debit") feePercentage = cardRates.debit;
      else if (sale.paymentMethod === "pix") feePercentage = cardRates.pix;
      else if (sale.paymentMethod === "credit") {
        const inst = (sale.installments || 1) - 1;
        feePercentage = cardRates.credit[inst] || 0;
      }

      const saleTotal = sale.total;
      const cardFee = saleTotal * (feePercentage / 100);

      const totalItemCost = (sale.itemsList || []).reduce(
        (sum: number, item: any) => {
          return sum + (item.cost || 0) * (item.quantity || 1);
        },
        0,
      );

      const saleNet = saleTotal - totalItemCost - cardFee;
      return acc + saleNet;
    }, 0);

    return totalNetProfit - totalExpensesMonth;
  };

  const operationalProfit = calculateOperationalProfit();

  const getDaysText = (dueDate: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dueDate);
    target.setHours(0, 0, 0, 0);

    const diff = target.getTime() - today.getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));

    if (days < 0) return `Atrasado ${Math.abs(days)} dias`;
    if (days === 0) return "Vence hoje";
    return `Faltam ${days} dias`;
  };

  // Load suppliers from Cadastros if available
  const [suppliers] = useState(() => {
    try {
      const saved = localStorage.getItem("db_fornecedores");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isReceivingPayment, setIsReceivingPayment] = useState<any>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);

  // Load clients with debt from localStorage or use defaults
  const [registeredClients, setRegisteredClients] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem("db_registered_clients");
      const initialClients = [
        {
          id: 1,
          name: "Construtora Silva",
          cnpj: "12.345.678/0001-99",
          phone: "(62) 99999-1111",
          debt: 3500.0,
          sales: [
            {
              id: "1020",
              date: "01/04/2026",
              value: 1500.0,
              items: "Cimento, Areia, Brita",
            },
            {
              id: "1045",
              date: "10/04/2026",
              value: 2000.0,
              items: "Ferramentas, EPIs",
            },
          ],
          payments: [],
        },
        {
          id: 2,
          name: "João Obras (Mestre de Obras)",
          cnpj: "CPF: 123.456.789-00",
          phone: "(62) 99999-2222",
          debt: 450.0,
          sales: [
            {
              id: "1050",
              date: "15/04/2026",
              value: 450.0,
              items: "Tintas, Pincéis, Lixas",
            },
          ],
          payments: [],
        },
        {
          id: 3,
          name: "Marcos Eletricista",
          cnpj: "CPF: 098.765.432-11",
          phone: "(62) 99999-4444",
          debt: 1250.0,
          sales: [
            {
              id: "1012",
              date: "28/03/2026",
              value: 1250.0,
              items: "Fios 2.5mm, Disjuntores, Quadro",
            },
          ],
          payments: [],
        },
      ];
      return saved ? JSON.parse(saved) : initialClients;
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(
      "db_registered_clients",
      JSON.stringify(registeredClients),
    );
  }, [registeredClients]);

  const handlePayment = () => {
    if (!isReceivingPayment) return;

    const amount = paymentAmount;
    const clientId = isReceivingPayment.id;

    setRegisteredClients((prev) =>
      prev.map((c) => {
        if (c.id === clientId) {
          const newDebt = Math.max(0, c.debt - amount);
          return {
            ...c,
            debt: newDebt,
            payments: [
              ...(c.payments || []),
              { date: new Date().toLocaleDateString("pt-BR"), value: amount },
            ],
          };
        }
        return c;
      }),
    );

    // Tracking total payments from fiado to update saldo correctly
    const totalReceivedFiado = parseFloat(
      localStorage.getItem("db_total_fiado_received") || "0",
    );
    localStorage.setItem(
      "db_total_fiado_received",
      (totalReceivedFiado + amount).toString(),
    );

    // Sync back to db_clientes
    try {
      const dbCl = JSON.parse(localStorage.getItem("db_clientes") || "[]");
      const updatedDbCl = dbCl.map((c: any) => {
        if (c.id.toString() === clientId.toString()) {
          return {
            ...c,
            dividaAtual: Math.max(0, (c.dividaAtual || 0) - amount),
          };
        }
        return c;
      });
      localStorage.setItem("db_clientes", JSON.stringify(updatedDbCl));
    } catch (e) {}

    addNotification({
      title: "Pagamento Recebido",
      message: `Recebido R$ ${amount.toFixed(2)} de ${isReceivingPayment.name}.`,
      type: "success",
    });

    setIsReceivingPayment(null);
    setPaymentAmount(0);
  };

  const handleWhatsappCobrar = (client: any) => {
    const formattedPhone = client.phone?.replace(/\D/g, "");
    if (!formattedPhone) {
      addNotification({
        title: "Erro",
        message: "Cliente não possui telefone cadastrado.",
        type: "alert"
      });
      return;
    }
    const message = `Olá, ${client.name}! Tudo bem? Gostaríamos de lembrar que há um débito em aberto no valor de R$ ${client.debt.toFixed(2).replace(".", ",")} em nossa loja. Por favor, entre em contato para regularizarmos.`;
    const encodedMessage = encodeURIComponent(message);
    window.open(`https://api.whatsapp.com/send?phone=55${formattedPhone}&text=${encodedMessage}`, "_blank");
  };

  const handleGerarBoleto = (client: any) => {
    setBoletoClient(client);
    setIsBoletoModalOpen(true);
  };

  const handleGerarPromissoria = (client: any) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Nota Promissória - ${client.name}</title>
        <style>
          body { font-family: 'Times New Roman', serif; padding: 40px; color: #000; }
          .container { border: 2px solid #000; padding: 40px; background: #fff; max-width: 800px; margin: 0 auto; box-shadow: 0 4px 10px rgba(0,0,0,0.1); }
          .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #000; padding-bottom: 20px;}
          .title { font-size: 28px; font-weight: bold; text-transform: uppercase; letter-spacing: 2px;}
          .value { font-size: 20px; font-weight: bold; margin-top: 10px; }
          .content { font-size: 16px; line-height: 1.8; text-align: justify; }
          .footer { margin-top: 60px; text-align: center; }
          .signature-box { border-top: 1px solid #000; width: 60%; margin: 80px auto 10px auto; }
          .print-btn { display: block; margin: 20px auto; padding: 10px 20px; font-size: 16px; cursor: pointer; border: 1px solid #ccc; border-radius: 8px; background: #f8f9fa; font-weight: bold; }
          @media print { .print-btn { display: none; } .container { border: none; box-shadow: none; padding: 0; } body { padding: 0; } }
        </style>
      </head>
      <body>
        <button class="print-btn" onclick="window.print()">🖨️ Imprimir Nota Promissória</button>
        <div class="container">
          <div class="header">
            <div class="title">NOTA PROMISSÓRIA</div>
            <div class="value">R$ ${client.debt.toFixed(2).replace(".", ",")}</div>
          </div>
          <div class="content">
            <p><strong>VENCIMENTO:</strong> À Vista</p>
            <p>
              Ao(s) ____________ dia(s) do mês de _____________________ do ano de __________,
              pagarei(emos) por esta única via de NOTA PROMISSÓRIA, a <strong>${bankConfig.assignor.toUpperCase()}</strong>,
              ou a sua ordem, a quantia de <strong>R$ ${client.debt.toFixed(2).replace(".", ",")}</strong> (valor por extenso: ________________________________________________________________), em moeda corrente deste país.
            </p>
            <p style="margin-top: 30px;">
              <strong>EMITENTE:</strong> ${client.name}<br>
              <strong>CPF/CNPJ:</strong> ${client.cpfCnpj || "_________________________________"}<br>
              <strong>ENDEREÇO:</strong> ${client.address || "__________________________________"}<br>
            </p>
          </div>
          <div class="footer">
            <div style="margin-bottom: 40px; text-align: right;">Local e Data: ____________________________, _____/_____/_______</div>
            <div class="signature-box"></div>
            <div>Assinatura do Emitente (${client.name})</div>
          </div>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  const totalAReceber = registeredClients.reduce(
    (acc, curr) => acc + curr.debt,
    0,
  );

  const generatePDFReport = (client: any) => {
    const doc = new jsPDF();

    // Company Header
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("FERRAGISTA JUCA CNPJ 31.951.565/0001-88", 14, 15);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text("RUA PILADE BAIOCCHI QD 34 LT45, SN VEIGA JARDIM", 14, 20);
    doc.text("PIX 62995008688 JOSE ADRIANO", 14, 25);

    // Line separator
    doc.setDrawColor(240);
    doc.line(14, 30, 196, 30);

    // Report Title
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0);
    doc.text("Relatório Detalhado de Dívida", 14, 40);

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80);
    doc.text(`Cliente: ${client.name}`, 14, 50);
    doc.text(`Documento: ${client.cnpj}`, 14, 56);
    doc.text(`Telefone: ${client.phone}`, 14, 62);
    doc.text(
      `Data do Relatório: ${new Date().toLocaleDateString("pt-BR")}`,
      14,
      68,
    );

    // Summary Box
    const summaryY = 75;
    doc.setDrawColor(230);
    doc.setFillColor(252, 252, 252);
    doc.rect(14, summaryY, 182, 30, "FD");

    doc.setFont("helvetica", "bold");
    doc.setTextColor(0);
    doc.text("RESUMO FINANCEIRO", 18, summaryY + 8);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text(
      `Total de Vendas Realizadas: R$ ${client.sales
        .reduce((acc: number, s: any) => acc + s.value, 0)
        .toFixed(2)
        .replace(".", ",")}`,
      18,
      summaryY + 15,
    );
    doc.text(
      `Total de Pagamentos Recebidos: R$ ${(client.payments || [])
        .reduce((acc: number, p: any) => acc + p.value, 0)
        .toFixed(2)
        .replace(".", ",")}`,
      18,
      summaryY + 21,
    );

    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(220, 50, 50);
    doc.text(
      `SALDO DEVEDOR ATUAL: R$ ${client.debt.toFixed(2).replace(".", ",")}`,
      18,
      summaryY + 28,
    );

    // Sales Table
    doc.setTextColor(0);
    doc.setFontSize(12);
    const tableTitleY = summaryY + 45;
    doc.text("Detalhamento das Vendas", 14, tableTitleY);

    autoTable(doc, {
      startY: tableTitleY + 5,
      head: [["ID", "Data", "Itens", "Valor (R$)"]],
      body: client.sales.map((sale: any) => [
        `#${sale.id}`,
        sale.date,
        sale.items,
        sale.value.toFixed(2).replace(".", ","),
      ]),
      headStyles: { fillColor: [90, 69, 255] as any },
      theme: "grid",
      styles: { fontSize: 9 },
    });

    // Payments Table
    const finalYSales = (doc as any).lastAutoTable.finalY + 15;
    doc.setFontSize(14);
    doc.text("Detalhamento dos Pagamentos", 14, finalYSales);

    if (!client.payments || client.payments.length === 0) {
      doc.setFontSize(10);
      doc.setFont("helvetica", "italic");
      doc.text(
        "Nenhum pagamento parcial registrado para este cliente.",
        14,
        finalYSales + 8,
      );
    } else {
      autoTable(doc, {
        startY: finalYSales + 5,
        head: [["Data do Pagamento", "Valor Pago (R$)"]],
        body: client.payments.map((p: any) => [
          p.date,
          p.value.toFixed(2).replace(".", ","),
        ]),
        headStyles: { fillColor: [16, 185, 129] as any },
        theme: "grid",
      });
    }

    // Final total if debt is 0
    if (client.debt <= 0) {
      const finalY = (doc as any).lastAutoTable
        ? (doc as any).lastAutoTable.finalY + 10
        : finalYSales + 20;
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(16, 185, 129);
      doc.text("Dívida Total: R$ 0,00 (QUITADA)", 14, finalY);
    }

    const totalPages = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(
        `Página ${i} de ${totalPages} - Gerado por GP-3 Sistema de Gestão`,
        14,
        doc.internal.pageSize.getHeight() - 10,
      );
    }

    doc.save(
      `extrato-divida-${client.name.replace(/\s+/g, "-").toLowerCase()}.pdf`,
    );

    addNotification({
      title: "PDF Gerado",
      message: `Extrato detalhado de ${client.name} gerado com sucesso.`,
      type: "success",
    });
  };

  const filteredExpenses = expenses.filter((e) => {
    const matchSupplier =
      !searchFilters.supplier ||
      (e.supplier &&
        e.supplier
          .toLowerCase()
          .includes(searchFilters.supplier.toLowerCase()));
    const matchBoleto =
      !searchFilters.bankSlip ||
      (e.bankSlipNumber && e.bankSlipNumber.includes(searchFilters.bankSlip));
    const matchInvoice =
      !searchFilters.invoice ||
      (e.invoiceNumber && e.invoiceNumber.includes(searchFilters.invoice));

    let matchDueDate = true;
    if (searchFilters.dueDateStart && e.dueDate) {
      matchDueDate = matchDueDate && e.dueDate >= searchFilters.dueDateStart;
    }
    if (searchFilters.dueDateEnd && e.dueDate) {
      matchDueDate = matchDueDate && e.dueDate <= searchFilters.dueDateEnd;
    }

    // CNPJ is not explicitly in Expense type but we can add filter if needed, currently let's stick to these
    return matchSupplier && matchBoleto && matchInvoice && matchDueDate;
  });

  const totalFilteredValue = filteredExpenses.reduce(
    (acc, curr) => acc + curr.value,
    0,
  );

  const filteredClients = registeredClients.filter((c) => {
    return (
      !clientSearchTerm ||
      (c.name &&
        c.name.toLowerCase().includes(clientSearchTerm.toLowerCase())) ||
      (c.cnpj && c.cnpj.includes(clientSearchTerm)) ||
      (c.phone && c.phone.includes(clientSearchTerm))
    );
  });
  const totalFiadoReceived = parseFloat(
    localStorage.getItem("db_total_fiado_received") || "0",
  );

  // Saldo Caixa = (Sales that are not fiado) + (Fiado Received) - (Paid Expenses) + (Manual Additions) - (Manual Withdrawals)
  const totalSalesNonFiado = salesData
    .filter((s: any) => s.paymentMethod !== "a_receber" && !s.deleted)
    .reduce((acc: number, curr: any) => acc + curr.total, 0);

  const manualAdicoes = caixaTransactions.filter(t => t.type === 'adicao').reduce((acc, curr) => acc + curr.amount, 0);
  const manualRetiradas = caixaTransactions.filter(t => t.type === 'retirada').reduce((acc, curr) => acc + curr.amount, 0);

  const saldoCaixa = totalSalesNonFiado + totalFiadoReceived - totalPago + manualAdicoes - manualRetiradas;

  return (
    <div className="p-8 max-w-[1400px] mx-auto space-y-8 animate-in fade-in duration-500 relative">
      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Saldo Caixa */}
        <div 
          onClick={() => setIsCaixaModalOpen(true)}
          className="bg-white rounded-3xl p-5 flex items-center gap-4 shadow-[0_2px_15px_rgba(0,0,0,0.02)] border border-gray-100 cursor-pointer hover:shadow-[0_4px_20px_rgba(0,0,0,0.06)] hover:border-[#10b981]/30 transition-all group relative overflow-hidden"
        >
          <div className="absolute right-0 top-0 w-16 h-16 bg-gradient-to-bl from-[#10b981]/5 to-transparent rounded-bl-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="w-12 h-12 rounded-2xl bg-[#dcfce7] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
            <DollarSign className="w-6 h-6 text-[#10b981]" strokeWidth={2.5} />
          </div>
          <div className="flex-1 relative z-10 w-full overflow-hidden">
            <div className="flex items-center justify-between w-full">
              <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1 leading-none shrink-0 truncate max-w-[calc(100%-16px)]">
                Saldo em Caixa
              </h3>
              <Edit2 className="w-3 h-3 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity ml-1 shrink-0" />
            </div>
            <p className="text-[18px] lg:text-[20px] font-black text-[#10b981] tracking-tight truncate w-full" title={`R$ ${saldoCaixa.toFixed(2).replace(".", ",")}`}>
              R$ {saldoCaixa.toFixed(2).replace(".", ",")}
            </p>
          </div>
        </div>

        {/* Saldo Líquido (Mês) */}
        <div className="bg-white rounded-3xl p-5 flex items-center gap-4 shadow-[0_2px_15px_rgba(0,0,0,0.02)] border border-gray-100 ring-2 ring-[#5a45ff]/5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6 text-[#5a45ff]" strokeWidth={2.5} />
          </div>
          <div>
            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1 leading-none">
              Saldo Líquido (Mês)
            </h3>
            <p className="text-[20px] font-black text-[#5a45ff] tracking-tight whitespace-nowrap">
              R$ {operationalProfit.toFixed(2).replace(".", ",")}
            </p>
          </div>
        </div>

        {/* Total Pago Top */}
        <div className="bg-white rounded-3xl p-5 flex items-center gap-4 shadow-[0_2px_15px_rgba(0,0,0,0.02)] border border-gray-100">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center shrink-0">
            <CheckCircle2
              className="w-6 h-6 text-amber-500"
              strokeWidth={2.5}
            />
          </div>
          <div>
            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1 leading-none">
              Total Pago
            </h3>
            <p className="text-[20px] font-black text-amber-600 tracking-tight whitespace-nowrap">
              R$ {totalPago.toFixed(2).replace(".", ",")}
            </p>
          </div>
        </div>

        {/* Contas a Receber Top */}
        <div className="bg-white rounded-3xl p-5 flex items-center gap-4 shadow-[0_2px_15px_rgba(0,0,0,0.02)] border border-gray-100">
          <div className="w-12 h-12 rounded-2xl bg-cyan-50 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6 text-cyan-500" strokeWidth={2.5} />
          </div>
          <div>
            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1 leading-none">
              Total à Receber
            </h3>
            <p className="text-[20px] font-black text-cyan-600 tracking-tight whitespace-nowrap">
              R$ {totalAReceber.toFixed(2).replace(".", ",")}
            </p>
          </div>
        </div>

        {/* Contas a Pagar (Pendentes) */}
        <div className="bg-white rounded-3xl p-5 flex items-center gap-4 shadow-[0_2px_15px_rgba(0,0,0,0.02)] border border-gray-100">
          <div className="w-12 h-12 rounded-2xl bg-[#fee2e2] flex items-center justify-center shrink-0">
            <DollarSign className="w-6 h-6 text-[#ef4444]" strokeWidth={2.5} />
          </div>
          <div>
            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1 leading-none">
              Contas a Pagar
            </h3>
            <p className="text-[20px] font-black text-[#ef4444] tracking-tight whitespace-nowrap">
              R$ {totalAPagar.toFixed(2).replace(".", ",")}
            </p>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        {/* Tabs */}
        <div className="flex bg-white rounded-2xl p-2 w-full sm:w-auto border border-gray-100 shadow-sm mx-auto xl:mx-0 overflow-x-auto">
          <button
            onClick={() => setActiveTab("a_pagar")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 sm:px-8 py-3 rounded-xl font-bold transition-all whitespace-nowrap ${
              activeTab === "a_pagar"
                ? "bg-[#fee2e2] text-[#ef4444] shadow-sm"
                : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
            }`}
          >
            <Clock className="w-5 h-5" />
            Contas a Pagar
          </button>
          <button
            onClick={() => setActiveTab("a_receber")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 sm:px-8 py-3 rounded-xl font-bold transition-all whitespace-nowrap ${
              activeTab === "a_receber"
                ? "bg-cyan-50 text-cyan-600 shadow-sm"
                : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
            }`}
          >
            <Users className="w-5 h-5" />A Receber (Fiado)
          </button>
          <button
            onClick={() => setActiveTab("inadimplencia")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 sm:px-8 py-3 rounded-xl font-bold transition-all whitespace-nowrap ${
              activeTab === "inadimplencia"
                ? "bg-rose-50 text-rose-600 shadow-sm"
                : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
            Inadimplência (IA)
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
          <button
            onClick={() => setIsCardRatesOpen(true)}
            className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-2xl px-6 py-4 flex items-center justify-center gap-2 font-bold shadow-sm transition-all active:scale-95 whitespace-nowrap"
          >
            <Percent className="w-5 h-5 text-cyan-600" />
            Despesas Cartões
          </button>
          
          <button
            onClick={() => setIsBankConfigOpen(true)}
            className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-2xl px-6 py-4 flex items-center justify-center gap-2 font-bold shadow-sm transition-all active:scale-95 whitespace-nowrap"
          >
            <Landmark className="w-5 h-5 text-indigo-600" />
            Configuração Bancária
          </button>

          <button
            onClick={() => setIsNewExpenseOpen(true)}
            className="bg-[#5a45ff] hover:bg-[#4a35df] transition-all text-white rounded-2xl px-12 py-4 flex items-center justify-center gap-2 font-bold text-lg shadow-lg active:scale-95 whitespace-nowrap"
          >
            <Plus className="w-6 h-6" strokeWidth={3} />
            Nova Despesa
          </button>
        </div>
      </div>

      {activeTab !== "inadimplencia" && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100">
          <div className="flex items-center gap-3 mb-8">
            <Search
              className={
                activeTab === "a_pagar"
                  ? "w-6 h-6 text-[#5a45ff]"
                  : "w-6 h-6 text-cyan-500"
              }
            />
            <h2 className="text-xl font-bold text-gray-900">
              {activeTab === "a_pagar"
                ? "Pesquisar Contas a Pagar"
                : "Pesquisar Clientes a Receber"}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-6">
            {activeTab === "a_pagar" ? (
              <>
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Fornecedor
                  </label>
                  <input
                    type="text"
                    placeholder="Nome do fornecedor"
                    value={searchFilters.supplier}
                    onChange={(e) =>
                      setSearchFilters((prev) => ({
                        ...prev,
                        supplier: e.target.value,
                      }))
                    }
                    className="bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] focus:bg-white transition-all text-gray-700 placeholder-gray-400"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    CNPJ
                  </label>
                  <input
                    type="text"
                    placeholder="00.000.000/0000-00"
                    value={searchFilters.cnpj}
                    onChange={(e) =>
                      setSearchFilters((prev) => ({
                        ...prev,
                        cnpj: e.target.value,
                      }))
                    }
                    className="bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] focus:bg-white transition-all text-gray-700 placeholder-gray-400"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Boleto
                  </label>
                  <input
                    type="text"
                    placeholder="Nº do boleto"
                    value={searchFilters.bankSlip}
                    onChange={(e) =>
                      setSearchFilters((prev) => ({
                        ...prev,
                        bankSlip: e.target.value,
                      }))
                    }
                    className="bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] focus:bg-white transition-all text-gray-700 placeholder-gray-400"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Nota Fiscal
                  </label>
                  <input
                    type="text"
                    placeholder="Nº da nota"
                    value={searchFilters.invoice}
                    onChange={(e) =>
                      setSearchFilters((prev) => ({
                        ...prev,
                        invoice: e.target.value,
                      }))
                    }
                    className="bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] focus:bg-white transition-all text-gray-700 placeholder-gray-400"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Data Inicial
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={searchFilters.dueDateStart}
                      onChange={(e) =>
                        setSearchFilters((prev) => ({
                          ...prev,
                          dueDateStart: e.target.value,
                        }))
                      }
                      className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] focus:bg-white transition-all text-gray-700 custom-date-input"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Data Final
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={searchFilters.dueDateEnd}
                      onChange={(e) =>
                        setSearchFilters((prev) => ({
                          ...prev,
                          dueDateEnd: e.target.value,
                        }))
                      }
                      className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] focus:bg-white transition-all text-gray-700 custom-date-input"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="col-span-full">
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Buscar Cliente
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Nome, CNPJ ou Telefone do cliente..."
                      value={clientSearchTerm}
                      onChange={(e) => setClientSearchTerm(e.target.value)}
                      className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl pl-12 pr-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 focus:bg-white transition-all text-gray-700 placeholder-gray-400 font-bold"
                    />
                    <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {activeTab === "a_pagar" &&
            (searchFilters.dueDateStart || searchFilters.dueDateEnd) && (
              <div className="mt-6 flex flex-col gap-2">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                  Valor Total (Período Selecionado)
                </label>
                <div className="bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 text-lg font-bold text-gray-800">
                  R$ {totalFilteredValue.toFixed(2).replace(".", ",")}
                </div>
              </div>
            )}
        </div>
      )}

      {/* Main Split */}
      <div className="flex flex-col xl:flex-row gap-8 pb-10">
        {/* List Contas */}
        <div className="flex-1 bg-white rounded-3xl p-4 sm:p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 min-h-[400px] overflow-hidden">
          {activeTab === "a_pagar" ? (
            <>
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <Clock className="w-6 h-6 text-[#5a45ff]" />
                  <h2 className="text-xl font-bold text-gray-900">
                    Contas a Pagar
                  </h2>
                </div>
                <div className="bg-[#fef3c7] text-[#b45309] px-4 py-1.5 rounded-xl text-[11px] font-bold tracking-wider">
                  {expenses.filter((e) => e.status === "Pendente").length}{" "}
                  PENDENTES
                </div>
              </div>

              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <div className="min-w-[800px]">
                  <div className="grid grid-cols-[1.2fr_3fr_1.5fr_1.5fr_1.8fr] gap-4 pb-4 border-b border-gray-100 mb-6 px-4">
                    <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Vencimento
                    </div>
                    <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Descrição / Fornecedor
                    </div>
                    <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Valor
                    </div>
                    <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Status
                    </div>
                    <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-right px-4">
                      Ações
                    </div>
                  </div>

                  <div className="divide-y divide-gray-50 bg-white rounded-3xl overflow-hidden border border-gray-50">
                    {filteredExpenses.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-16 text-[#94a3b8]">
                        <p className="italic text-[15px]">
                          Nenhuma despesa encontrada com estes filtros.
                        </p>
                      </div>
                    ) : (
                      filteredExpenses.map((expense) => (
                        <div
                          key={expense.id}
                          className="grid grid-cols-[1.2fr_3fr_1.5fr_1.5fr_1.8fr] gap-4 items-center p-6 bg-white hover:bg-gray-50/50 transition-all group"
                        >
                          <div>
                            <p className="text-sm font-bold text-gray-900">
                              {new Date(expense.dueDate).toLocaleDateString(
                                "pt-BR",
                              )}
                            </p>
                            {expense.status === "Pendente" && (
                              <p className="text-[10px] text-gray-400 font-medium mt-0.5">
                                {getDaysText(expense.dueDate)}
                              </p>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-black text-gray-900 uppercase tracking-tight">
                                {expense.description}
                              </p>
                              {(expense.files.invoiceData ||
                                expense.files.bankSlipData ||
                                expense.files.receiptData) && (
                                <Paperclip className="w-3 h-3 text-[#5a45ff]" />
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px] uppercase font-bold tracking-wider">
                              <span className="text-gray-400">
                                {expense.supplier || "-"}
                              </span>
                              {expense.category && (
                                <>
                                  <span className="text-gray-300">•</span>
                                  <span className="text-indigo-400">{expense.category}</span>
                                </>
                              )}
                              <span className="text-gray-300">•</span>
                              <span className={expense.type === "Fixa" ? "text-blue-400" : "text-amber-400"}>
                                {expense.type}
                              </span>
                            </div>
                          </div>
                          <div className="text-sm font-black text-gray-900">
                            R$ {expense.value.toFixed(2).replace(".", ",")}
                          </div>
                          <div>
                            <span
                              onClick={() => handleToggleStatus(expense)}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 w-fit cursor-pointer hover:opacity-80 transition-all ${
                                expense.status === "Pago"
                                  ? "bg-[#dcfce7] text-[#10b981]"
                                  : "bg-[#ffedd5] text-[#f59e0b]"
                              }`}
                            >
                              {expense.status === "Pago" ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5" />
                              )}
                              {expense.status === "Pago" ? "PAGO" : "PENDENTE"}
                            </span>
                          </div>
                          <div className="flex items-center justify-end gap-3 px-4">
                            {expense.status === "Pendente" && (
                              <button
                                onClick={() => handleToggleStatus(expense)}
                                className="text-[#5a45ff] text-[10px] font-black uppercase tracking-[0.1em] hover:underline whitespace-nowrap mr-2"
                              >
                                DAR BAIXA
                              </button>
                            )}
                            <button
                              onClick={() => handleViewExpense(expense)}
                              className="p-2 text-gray-300 hover:text-[#5a45ff] hover:bg-indigo-50 rounded-xl transition-all"
                              title="Ver Detalhes"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleEditExpense(expense)}
                              className="p-2 text-gray-300 hover:text-[#5a45ff] hover:bg-indigo-50 rounded-xl transition-all"
                              title="Editar"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteExpense(expense)}
                              className="p-2 text-gray-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                              title="Excluir"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : activeTab === "a_receber" ? (
            <>
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <Users className="w-6 h-6 text-cyan-500" />
                  <h2 className="text-xl font-bold text-gray-900">
                    Clientes com Dívida (Fiado)
                  </h2>
                </div>
                <div className="bg-cyan-50 text-cyan-700 px-4 py-1.5 rounded-xl text-[11px] font-bold tracking-wider">
                  {registeredClients.length} REGISTROS
                </div>
              </div>

              <div className="space-y-4">
                {filteredClients.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                    <p className="italic">
                      Nenhum cliente encontrado com esta busca.
                    </p>
                  </div>
                ) : (
                  filteredClients.map((client) => (
                    <div
                      key={client.id}
                      className="border border-gray-100 rounded-2xl overflow-hidden shadow-sm"
                    >
                      {/* Header/Summary */}
                      <div
                        className="bg-white p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between cursor-pointer hover:bg-gray-50 transition-colors gap-4"
                        onClick={() =>
                          setExpandedClient(
                            expandedClient === client.id ? null : client.id,
                          )
                        }
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-cyan-100 text-cyan-700 rounded-full flex items-center justify-center font-bold shrink-0">
                            {client.name.charAt(0)}
                          </div>
                          <div>
                            <h3 className="font-bold text-gray-900 text-lg line-clamp-1">
                              {client.name}
                            </h3>
                            <p className="text-sm text-gray-500 line-clamp-1">
                              {client.cnpj} • {client.phone}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-6 border-t sm:border-t-0 pt-4 sm:pt-0">
                          <div className="text-left sm:text-right">
                            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                              Dívida Total
                            </p>
                            <p className="text-xl font-black text-rose-500">
                              R$ {client.debt.toFixed(2).replace(".", ",")}
                            </p>
                          </div>
                          <ChevronDown
                            className={`w-5 h-5 text-gray-400 transition-transform ${expandedClient === client.id ? "rotate-180" : ""}`}
                          />
                        </div>
                      </div>

                      {/* Expanded Details - Detailed Report */}
                      {expandedClient === client.id && (
                        <div className="bg-gray-50 p-6 sm:p-8 border-t border-gray-100 animate-in slide-in-from-top-2">
                          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8 pb-6 border-b border-gray-200">
                            <div>
                              <h4 className="text-lg font-black text-gray-900 flex items-center gap-2">
                                <FileText className="w-5 h-5 text-[#5a45ff]" />
                                Relatório de Dívida Detalhado
                              </h4>
                              <p className="text-xs text-gray-500 font-bold uppercase tracking-widest mt-1">
                                Extrato consolidado de vendas e pagamentos
                              </p>
                            </div>
                            <div className="flex gap-4">
                              <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm px-5">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">
                                  Total de Vendas
                                </p>
                                <p className="text-lg font-black text-gray-900">
                                  R${" "}
                                  {client.sales
                                    .reduce(
                                      (acc: number, s: any) => acc + s.value,
                                      0,
                                    )
                                    .toFixed(2)
                                    .replace(".", ",")}
                                </p>
                              </div>
                              <div className="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm px-5">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">
                                  Total Pago
                                </p>
                                <p className="text-lg font-black text-emerald-600">
                                  R${" "}
                                  {(client.payments || [])
                                    .reduce(
                                      (acc: number, p: any) => acc + p.value,
                                      0,
                                    )
                                    .toFixed(2)
                                    .replace(".", ",")}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* Coluna de Vendas */}
                            <div className="space-y-4">
                              <h5 className="text-[11px] font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                                <ShoppingCart className="w-3.5 h-3.5" />
                                Histórico de Compras (Fiado)
                              </h5>
                              <div className="space-y-3">
                                {client.sales.map(
                                  (sale: any, index: number) => (
                                    <div
                                      key={index}
                                      className="flex justify-between items-center p-4 bg-white rounded-xl border border-gray-100 shadow-sm hover:border-[#5a45ff]/20 transition-all"
                                    >
                                      <div>
                                        <div className="flex items-center gap-2">
                                          <p className="font-black text-gray-800 text-sm">
                                            VENDA #{sale.id}
                                          </p>
                                          <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                                            {sale.date}
                                          </span>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-1 font-medium italic">
                                          "{sale.items}"
                                        </p>
                                      </div>
                                      <p className="font-black text-gray-900">
                                        R${" "}
                                        {sale.value
                                          .toFixed(2)
                                          .replace(".", ",")}
                                      </p>
                                    </div>
                                  ),
                                )}
                              </div>
                            </div>

                            {/* Coluna de Pagamentos / Resumo Final */}
                            <div className="space-y-6">
                              <div className="space-y-4">
                                <h5 className="text-[11px] font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                                  <Handshake className="w-3.5 h-3.5 text-emerald-500" />
                                  Histórico de Pagamentos (Baixas)
                                </h5>
                                {!client.payments ||
                                client.payments.length === 0 ? (
                                  <div className="p-4 bg-slate-100/50 rounded-xl border border-dashed border-slate-200 text-center">
                                    <p className="text-xs text-gray-400 font-medium italic">
                                      Nenhum pagamento parcial registrado até o
                                      momento.
                                    </p>
                                  </div>
                                ) : (
                                  <div className="space-y-3">
                                    {client.payments.map(
                                      (p: any, idx: number) => (
                                        <div
                                          key={idx}
                                          className="flex justify-between items-center p-4 bg-[#f0fdf4] rounded-xl border border-emerald-100 shadow-sm"
                                        >
                                          <div>
                                            <p className="font-bold text-emerald-800 text-sm">
                                              PAGAMENTO PARCIAL
                                            </p>
                                            <p className="text-[10px] text-emerald-600/60 font-bold uppercase tracking-widest">
                                              {p.date}
                                            </p>
                                          </div>
                                          <p className="font-black text-emerald-600">
                                            R${" "}
                                            {p.value
                                              .toFixed(2)
                                              .replace(".", ",")}
                                          </p>
                                        </div>
                                      ),
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="bg-slate-900 rounded-[2rem] p-6 shadow-xl relative overflow-hidden text-white">
                                <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full blur-2xl -translate-y-12 translate-x-12"></div>
                                <div className="relative z-10 space-y-4">
                                  <div className="flex justify-between items-center">
                                    <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">
                                      Cálculo Restante
                                    </p>
                                    <Receipt className="w-4 h-4 text-white/40" />
                                  </div>
                                  <div className="flex justify-between items-end">
                                    <div>
                                      <p className="text-[10px] font-black text-white/60 uppercase tracking-widest mb-1">
                                        Valor Restante para Quitar
                                      </p>
                                      <p
                                        className={`text-4xl font-black tracking-tighter ${client.debt <= 0 ? "text-emerald-400" : "text-rose-400"}`}
                                      >
                                        R${" "}
                                        {client.debt
                                          .toFixed(2)
                                          .replace(".", ",")}
                                      </p>
                                    </div>
                                    {client.debt <= 0 && (
                                      <div className="bg-emerald-500/20 text-emerald-400 px-3 py-1 rounded-lg text-[10px] font-black tracking-widest mb-1 uppercase">
                                        QUITADO
                                      </div>
                                    )}
                                  </div>
                                  <div className="pt-4 border-t border-white/5 flex justify-between items-center text-[11px] font-bold text-white/40">
                                    <span>Dívida Total</span>
                                    <span
                                      className={
                                        client.debt <= 0
                                          ? "text-emerald-400"
                                          : "text-rose-400 font-black"
                                      }
                                    >
                                      R${" "}
                                      {client.debt.toFixed(2).replace(".", ",")}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200">
                            <button
                              onClick={() => {
                                setIsReceivingPayment(client);
                                setPaymentAmount(client.debt);
                              }}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-colors text-sm shadow-md"
                            >
                              <Handshake className="w-4 h-4" />
                              Dar Baixa (Receber)
                            </button>
                            <button 
                              onClick={() => handleGerarBoleto(client)}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-gray-900 text-white font-medium rounded-xl hover:bg-black transition-colors text-sm shadow-sm"
                            >
                              <Barcode className="w-4 h-4" />
                              Gerar Boleto
                            </button>
                            <button
                              onClick={() => handleGerarPromissoria(client)}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition-colors text-sm shadow-sm"
                            >
                              <FileText className="w-4 h-4" />
                              Nota Promissória
                            </button>
                            <button 
                              onClick={() => handleWhatsappCobrar(client)}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#25D366] text-white font-medium rounded-xl hover:bg-[#20bd5a] transition-colors text-sm shadow-sm"
                            >
                              <PhoneIcon className="w-4 h-4 fill-current" />
                              Cobrar por WhatsApp
                            </button>
                            <button
                              onClick={() => generatePDFReport(client)}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-600 text-white font-medium rounded-xl hover:bg-rose-700 transition-colors text-sm shadow-sm"
                            >
                              <FileDown className="w-4 h-4" />
                              Imprimir Detalhado (PDF)
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          ) : activeTab === "inadimplencia" ? (
            <InadimplenciaReport clients={registeredClients} />
          ) : null}
        </div>

        {/* Modal de Baixa de Pagamento */}
        <AnimatePresence>
          {isReceivingPayment && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsReceivingPayment(null)}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="bg-white rounded-[2rem] p-8 w-full max-w-md relative z-10 shadow-2xl border border-gray-100"
              >
                <div className="flex justify-between items-center mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                      <Handshake className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-gray-900">
                        Receber Pagamento
                      </h3>
                      <p className="text-sm text-gray-500">
                        {isReceivingPayment.name}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsReceivingPayment(null)}
                    className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="space-y-6">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">
                      Dívida Atual
                    </p>
                    <p className="text-2xl font-black text-rose-500">
                      R$ {isReceivingPayment.debt.toFixed(2).replace(".", ",")}
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wide">
                      Valor a Ser Pago (R$)
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">
                        R$
                      </span>
                      <input
                        type="number"
                        autoFocus
                        value={paymentAmount}
                        onChange={(e) =>
                          setPaymentAmount(
                            Math.max(0, parseFloat(e.target.value) || 0),
                          )
                        }
                        className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-200 rounded-2xl text-xl font-black text-gray-900 focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all placeholder:text-gray-300"
                        placeholder="0,00"
                      />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() =>
                          setPaymentAmount(isReceivingPayment.debt)
                        }
                        className="text-[10px] font-black uppercase tracking-widest px-3 py-1 bg-gray-100 text-gray-500 rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        Pagar Total
                      </button>
                      <button
                        onClick={() =>
                          setPaymentAmount(isReceivingPayment.debt / 2)
                        }
                        className="text-[10px] font-black uppercase tracking-widest px-3 py-1 bg-gray-100 text-gray-500 rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        Pagar Metade
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      onClick={handlePayment}
                      disabled={paymentAmount <= 0}
                      className="w-full py-5 bg-emerald-600 text-white font-black text-lg rounded-2xl flex items-center justify-center gap-3 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 active:scale-[0.98] disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-5 h-5" strokeWidth={3} />
                      Confirmar Recebimento
                    </button>
                    <p className="text-center text-[11px] text-gray-400 mt-4 font-medium uppercase tracking-tight">
                      O valor pago será creditado no seu{" "}
                      <span className="text-emerald-500 font-bold">
                        Saldo em Caixa
                      </span>
                      .
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Right Widgets */}
        <div className="w-full xl:w-[380px] flex flex-col gap-8 relative">
          {/* Alerts */}
          <div className="bg-white rounded-[2.5rem] p-6 sm:p-10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100/50">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-[#fb923c]" />
              </div>
              <h2 className="text-2xl font-black text-gray-900 tracking-tight">
                Alertas Financeiros
              </h2>
            </div>
            <div className="space-y-4 max-h-[300px] overflow-y-auto custom-scrollbar pr-2">
              {expenses.filter((e) => e.status === "Pendente").length === 0 ? (
                <p className="text-[#94a3b8] italic text-[17px] font-medium leading-relaxed">
                  Nenhum vencimento pendente.
                </p>
              ) : (
                expenses
                  .filter((e) => e.status === "Pendente")
                  .sort(
                    (a, b) =>
                      new Date(a.dueDate).getTime() -
                      new Date(b.dueDate).getTime(),
                  )
                  .slice(0, 3) // Show top 3
                  .map((expense) => (
                    <div
                      key={expense.id}
                      className="flex items-center justify-between p-4 bg-orange-50/50 rounded-2xl border border-orange-100"
                    >
                      <div className="flex-1">
                        <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight truncate max-w-[180px]">
                          {expense.description}
                        </h4>
                        <div className="flex items-center gap-2 mt-1">
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                            {new Date(expense.dueDate).toLocaleDateString(
                              "pt-BR",
                            )}
                          </p>
                          <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest leading-none">
                            • {getDaysText(expense.dueDate)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right pl-4">
                        <p className="text-sm font-black text-gray-900">
                          R$ {expense.value.toFixed(2).replace(".", ",")}
                        </p>
                      </div>
                    </div>
                  ))
              )}
              {expenses.filter((e) => e.status === "Pendente").length > 3 && (
                <p
                  className="text-right text-[10px] font-black text-[#5a45ff] uppercase tracking-widest cursor-pointer hover:underline pt-2"
                  onClick={() => setActiveTab("a_pagar")}
                >
                  Ver mais{" "}
                  {expenses.filter((e) => e.status === "Pendente").length - 3}{" "}
                  pendências
                </p>
              )}
            </div>
          </div>

          {/* Resumo */}
          <div className="bg-[#4f46e5] rounded-[2.5rem] p-4 flex-1 min-h-[350px] relative overflow-hidden shadow-2xl shadow-indigo-200">
            {/* Background elements */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full blur-3xl translate-x-10 -translate-y-10"></div>
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-black/10 rounded-full blur-2xl -translate-x-10 translate-y-10"></div>

            <div className="h-full w-full bg-[#6366f1] rounded-[2rem] p-8 flex flex-col relative z-10 border border-white/10">
              <h3 className="text-xs font-black uppercase tracking-[0.2em] text-white/90 mb-6 font-sans">
                Resumo do Mês
              </h3>

              <div className="flex-1 space-y-5">
                <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-md border border-white/5">
                  <p className="text-[10px] font-black text-white/60 uppercase tracking-widest mb-1">
                    Total em Vendas
                  </p>
                  <p className="text-xl font-black text-white">
                    R${" "}
                    {displaySalesMonth.toLocaleString("pt-BR", {
                      minimumFractionDigits: 2,
                    })}
                  </p>
                </div>

                <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-md border border-white/5">
                  <p className="text-[10px] font-black text-white/60 uppercase tracking-widest mb-1">
                    Total em Despesas
                  </p>
                  <p className="text-xl font-black text-white">
                    R${" "}
                    {totalExpensesMonth.toLocaleString("pt-BR", {
                      minimumFractionDigits: 2,
                    })}
                  </p>
                </div>

                <div
                  className={`p-5 rounded-2xl border flex flex-col items-center justify-center transition-all ${operationalProfit >= 0 ? "bg-emerald-400/20 border-emerald-400/30" : "bg-rose-400/20 border-rose-400/30"}`}
                >
                  <p className="text-[10px] font-black text-white/80 uppercase tracking-[0.2em] mb-2">
                    {operationalProfit >= 0
                      ? "LUCRO OPERACIONAL"
                      : "PREJUÍZO OPERACIONAL"}
                  </p>
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center ${operationalProfit >= 0 ? "bg-emerald-400 text-emerald-900" : "bg-rose-400 text-rose-900"}`}
                    >
                      {operationalProfit >= 0 ? (
                        <Plus className="w-5 h-5" />
                      ) : (
                        <div className="w-4 h-1 bg-current rounded-full" />
                      )}
                    </div>
                    <p className="text-3xl font-black text-white tracking-tighter">
                      R${" "}
                      {Math.abs(operationalProfit).toLocaleString("pt-BR", {
                        minimumFractionDigits: 2,
                      })}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* AI FAB - Positioned relative to this container for the screenshot look */}
          <button className="absolute -bottom-6 -right-6 w-16 h-16 bg-[#0ea5e9] text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all z-20 cursor-pointer">
            <Sparkles className="w-8 h-8 fill-white/20" />
          </button>
        </div>
      </div>

      {/* MODAL SALDO EM CAIXA */}
      {isCaixaModalOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[2rem] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
            <div className="p-8 border-b border-gray-100 flex items-center justify-between shrink-0 bg-gray-50/50">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#dcfce7] flex items-center justify-center">
                  <DollarSign className="w-6 h-6 text-[#10b981]" strokeWidth={2.5} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900 leading-tight">
                    Movimentar Caixa
                  </h2>
                  <p className="text-sm font-medium text-gray-500">
                    Adicione ou retire valores do caixa atual
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCaixaModalOpen(false)}
                className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all border border-gray-100 shadow-sm"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-8 space-y-8">
              {/* Saldo Atual */}
              <div className="bg-gradient-to-br from-[#10b981] to-emerald-600 rounded-3xl p-6 text-white shadow-lg shadow-emerald-500/20 relative overflow-hidden">
                 <div className="absolute top-0 right-0 p-8 opacity-10">
                   <DollarSign className="w-32 h-32" />
                 </div>
                 <div className="relative z-10">
                   <p className="text-sm font-bold text-emerald-100 uppercase tracking-widest mb-1 leading-none">
                     Saldo Atual
                   </p>
                   <p className="text-4xl font-black tracking-tight">
                     R$ {saldoCaixa.toFixed(2).replace(".", ",")}
                   </p>
                 </div>
              </div>

              {/* FormNova Movimentacao */}
              <div className="bg-white border text-left border-gray-100 rounded-3xl p-6 shadow-sm space-y-5">
                 <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide flex items-center gap-2">
                   <PlusCircle className="w-4 h-4 text-[#5a45ff]" />
                   Nova Movimentação
                 </h3>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block ml-1">
                        Tipo
                      </label>
                      <div className="flex gap-2 p-1 bg-gray-50 rounded-xl border border-gray-100">
                         <button
                           onClick={() => setCaixaFormData({...caixaFormData, type: "adicao"})}
                           className={`flex-1 flex justify-center items-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all ${caixaFormData.type === 'adicao' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-400 hover:text-gray-600'}`}
                         >
                           <ArrowUpCircle className={`w-4 h-4 ${caixaFormData.type === 'adicao' ? 'text-emerald-500' : ''}`} />
                           Adição (+)
                         </button>
                         <button
                           onClick={() => setCaixaFormData({...caixaFormData, type: "retirada"})}
                           className={`flex-1 flex justify-center items-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all ${caixaFormData.type === 'retirada' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-400 hover:text-gray-600'}`}
                         >
                           <ArrowDownCircle className={`w-4 h-4 ${caixaFormData.type === 'retirada' ? 'text-rose-500' : ''}`} />
                           Retirada (-)
                         </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block ml-1">
                        Valor (R$)
                      </label>
                      <input
                        type="text"
                        value={caixaFormData.amount}
                        onChange={(e) => setCaixaFormData({...caixaFormData, amount: e.target.value})}
                        className="w-full bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] font-bold text-gray-900"
                        placeholder="0,00"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block ml-1">
                        Data
                      </label>
                      <input
                        type="date"
                        value={caixaFormData.date}
                        onChange={(e) => setCaixaFormData({...caixaFormData, date: e.target.value})}
                        className="w-full bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] font-bold text-gray-700 font-mono"
                      />
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                       <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block ml-1">
                         Descrição / Motivo
                       </label>
                       <input
                         type="text"
                         value={caixaFormData.description}
                         onChange={(e) => setCaixaFormData({...caixaFormData, description: e.target.value})}
                         className="w-full bg-[#f8fafc] border border-gray-100 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] font-medium text-gray-700"
                         placeholder="Ex: Troco inicial, Sangria..."
                       />
                    </div>
                 </div>

                 <button
                   onClick={handleCaixaSubmit}
                   className="w-full py-3.5 bg-[#5a45ff] hover:bg-[#4a35df] transition-colors text-white rounded-xl font-bold shadow-lg shadow-indigo-500/20 active:-translate-y-0 hover:-translate-y-0.5 flex items-center justify-center gap-2"
                 >
                   Registar Movimentação
                 </button>
              </div>

              {/* Historico de Movimentações */}
              <div className="space-y-4">
                 <div className="flex items-center justify-between">
                   <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide flex items-center gap-2">
                     <ListFilter className="w-4 h-4 text-gray-400" />
                     Histórico
                   </h3>
                   <input
                     type="date"
                     value={caixaFilterDate}
                     onChange={(e) => setCaixaFilterDate(e.target.value)}
                     className="bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold text-gray-600 focus:outline-none focus:border-[#5a45ff]"
                   />
                 </div>
                 
                 <div className="bg-gray-50 rounded-2xl p-2 border border-gray-100 max-h-[300px] overflow-y-auto">
                    {caixaTransactions.filter((t) => !caixaFilterDate || t.date === caixaFilterDate).length > 0 ? (
                       caixaTransactions
                         .filter((t) => !caixaFilterDate || t.date === caixaFilterDate)
                         .sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                         .map((t) => (
                           <div key={t.id} className="bg-white p-4 rounded-xl border border-gray-100 mb-2 flex items-center justify-between shadow-[0_2px_10px_rgba(0,0,0,0.01)] group">
                             <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${t.type === 'adicao' ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                                  {t.type === 'adicao' ? <ArrowUpCircle className="w-5 h-5 text-emerald-500" /> : <ArrowDownCircle className="w-5 h-5 text-rose-500" />}
                                </div>
                                <div>
                                  <p className="font-bold text-gray-900 text-sm">{t.description}</p>
                                  <p className="text-xs text-gray-500 font-mono mt-0.5">{t.date}</p>
                                </div>
                             </div>
                             <div className="text-right flex items-center gap-3">
                               <p className={`font-black tracking-tight ${t.type === 'adicao' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                 {t.type === 'adicao' ? '+' : '-'} R$ {t.amount.toFixed(2).replace(".", ",")}
                               </p>
                               <button 
                                  onClick={() => saveCaixaTransactions(caixaTransactions.filter(item => item.id !== t.id))}
                                  className="p-1.5 text-gray-300 hover:text-rose-500 hover:bg-rose-50 rounded-md transition-all opacity-0 group-hover:opacity-100"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                             </div>
                           </div>
                         ))
                    ) : (
                      <div className="p-8 text-center text-gray-400">
                        <ListFilter className="w-8 h-8 mx-auto mb-3 opacity-20" />
                        <p className="font-bold text-sm">Nenhuma movimentação</p>
                        <p className="text-xs mt-1">Nenhum registro encontrado{caixaFilterDate ? ' para esta data' : ''}.</p>
                      </div>
                    )}
                 </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NOVA DESPESA / EDITAR */}
      {isNewExpenseOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[2rem] w-full max-w-2xl shadow-2xl overflow-y-auto max-h-[90vh] animate-in zoom-in-95 duration-200">
            <div className="p-8 space-y-6">
              <div className="flex justify-between items-start relative flex-col gap-2">
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Ex: Aluguel, Conta de Luz, Boleto Fornecedor"
                  className={`w-full text-2xl font-semibold text-gray-800 placeholder-gray-400 focus:outline-none border-b-2 pb-2 transition-all mr-12 ${
                    error === "A descrição é obrigatória."
                      ? "border-rose-500 bg-rose-50/30"
                      : "border-transparent focus:border-[#5a45ff]"
                  }`}
                />
                <button
                  onClick={() => {
                    setIsNewExpenseOpen(false);
                    setIsEditMode(false);
                    setSelectedExpense(null);
                  }}
                  className="text-gray-400 hover:text-gray-600 bg-gray-100 hover:bg-gray-200 p-2 rounded-full transition-colors absolute right-0 top-0"
                >
                  <X className="w-5 h-5" />
                </button>
                <button
                  onClick={handleSuggestWithAI}
                  disabled={isSuggesting}
                  className="mt-2 text-sm text-[#0ea5e9] hover:text-[#0284c7] font-bold flex items-center gap-1 transition-colors self-start bg-sky-50 px-3 py-1.5 rounded-lg disabled:opacity-50"
                  type="button"
                >
                  <Sparkles className="w-4 h-4" />
                  {isSuggesting ? "Analisando..." : "Sugerir com IA (Tipo/Categoria)"}
                </button>
              </div>

              {error && (
                <div className="bg-rose-50 border border-rose-100 p-4 rounded-xl flex items-center gap-3 text-rose-600 animate-in slide-in-from-top-2">
                  <AlertTriangle className="w-5 h-5" />
                  <span className="font-bold text-sm tracking-tight">
                    {error}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4">
                {/* Fornecedor */}
                <div className="flex flex-col gap-2 relative">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Fornecedor (Opcional)
                  </label>
                  <div className="relative w-full group">
                    <input
                      type="text"
                      className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl pl-5 pr-10 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700 cursor-text peer"
                      placeholder="Selecione ou digite um fornecedor"
                      value={formData.supplier}
                      onChange={(e) =>
                        setFormData({ ...formData, supplier: e.target.value })
                      }
                      onFocus={(e) => {
                        const target = e.target as HTMLInputElement;
                        target.select();
                      }}
                    />
                    <ChevronDown className="w-4 h-4 text-gray-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />

                    <div
                      tabIndex={-1}
                      className="absolute top-full mt-2 left-0 w-full bg-white border border-gray-100 rounded-2xl shadow-xl z-50 max-h-48 overflow-y-auto custom-scrollbar opacity-0 invisible group-focus-within:opacity-100 group-focus-within:visible transition-all"
                    >
                      <div className="p-2 space-y-1">
                        {suppliers.length > 0 ? (
                          suppliers
                            .filter(
                              (s: any) =>
                                !formData.supplier ||
                                (s.empresa &&
                                  s.empresa
                                    .toLowerCase()
                                    .includes(formData.supplier.toLowerCase())),
                            )
                            .map((s: any) => (
                              <button
                                key={s.id}
                                type="button"
                                className="w-full text-left px-4 py-3 hover:bg-indigo-50 hover:text-[#5a45ff] rounded-xl text-sm font-medium text-gray-700 transition-colors"
                                onMouseDown={(e) => {
                                  e.preventDefault(); // Prevent input blur before click fires
                                  setFormData({
                                    ...formData,
                                    supplier: s.empresa,
                                  });
                                }}
                              >
                                {s.empresa}
                              </button>
                            ))
                        ) : (
                          <div className="px-4 py-3 text-sm text-gray-400 italic">
                            Nenhum fornecedor cadastrado.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Categoria */}
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Categoria Principal
                  </label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) =>
                      setFormData({ ...formData, category: e.target.value })
                    }
                    placeholder="Ex: Impostos, Estoque, Equipamento..."
                    className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>

                {/* Valor */}
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Valor
                  </label>
                  <input
                    type="text"
                    value={formData.value}
                    onChange={(e) =>
                      setFormData({ ...formData, value: e.target.value })
                    }
                    placeholder="0,00"
                    className={`bg-white border rounded-2xl px-5 py-3.5 text-sm font-bold text-[#5a45ff] focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 ${
                      error === "O valor deve ser maior que zero."
                        ? "border-rose-500 bg-rose-50"
                        : "border-gray-100 focus:border-[#5a45ff]"
                    }`}
                  />
                </div>

                {/* Data Vencimento */}
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Data de Vencimento
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={formData.dueDate}
                      onChange={(e) =>
                        setFormData({ ...formData, dueDate: e.target.value })
                      }
                      className="w-full bg-white border border-gray-100 rounded-2xl pl-5 pr-5 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700 custom-date-input"
                    />
                  </div>
                </div>

                {/* Tipo */}
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Tipo
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) =>
                      setFormData({ ...formData, type: e.target.value as any })
                    }
                    className="bg-white border border-gray-100 rounded-2xl px-5 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700 appearance-none cursor-pointer"
                  >
                    <option value="Fixa">Fixa</option>
                    <option value="Variável">Variável</option>
                  </select>
                </div>

                {/* Nº Nota Fiscal */}
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Nº Nota Fiscal
                  </label>
                  <input
                    type="text"
                    value={formData.invoiceNumber}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        invoiceNumber: e.target.value,
                      })
                    }
                    placeholder="000.000"
                    className="bg-white border border-gray-100 rounded-2xl px-5 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>

                {/* Nº do Boleto */}
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Nº do Boleto
                  </label>
                  <input
                    type="text"
                    value={formData.bankSlipNumber}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        bankSlipNumber: e.target.value,
                      })
                    }
                    placeholder="Linha digitável"
                    className="bg-white border border-gray-100 rounded-2xl px-5 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700"
                  />
                </div>
              </div>

              {/* Código de barras do boleto */}
              <div className="flex flex-col gap-2">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                  Código de Barras do Boleto
                </label>
                <div className="relative">
                  <Barcode className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formData.barcode}
                    onChange={(e) =>
                      setFormData({ ...formData, barcode: e.target.value })
                    }
                    placeholder="00000000000-0 00000000000-0 ..."
                    className="w-full bg-white border border-gray-100 rounded-2xl pl-12 pr-5 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] text-gray-700 font-mono"
                  />
                </div>
              </div>

              {/* Uploads */}
              <div className="space-y-4">
                <input
                  type="file"
                  ref={invoiceRef}
                  className="hidden"
                  onChange={(e) => handleFileChange("invoice", e)}
                  accept=".pdf,.xml,image/*"
                />
                <input
                  type="file"
                  ref={bankSlipRef}
                  className="hidden"
                  onChange={(e) => handleFileChange("bankSlip", e)}
                  accept=".pdf,image/*"
                />
                <input
                  type="file"
                  ref={receiptRef}
                  className="hidden"
                  onChange={(e) => handleFileChange("receipt", e)}
                  accept=".pdf,image/*"
                />

                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Upload de PDF / Nota Fiscal
                  </label>
                  <button
                    onClick={() => invoiceRef.current?.click()}
                    className={`w-full border border-dashed rounded-2xl py-4 flex items-center justify-center gap-2 text-sm font-semibold transition-colors ${
                      files.invoice ||
                      (isEditMode && selectedExpense?.files.invoiceName)
                        ? "bg-green-50 border-green-300 text-green-600"
                        : "border-gray-300 hover:border-[#5a45ff] bg-white hover:bg-[#f8fafc] text-[#5a45ff]"
                    }`}
                  >
                    {files.invoice ||
                    (isEditMode && selectedExpense?.files.invoiceName) ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <FilePlus className="w-5 h-5" />
                    )}
                    {files.invoice
                      ? `Nova Nota: ${files.invoice.name}`
                      : isEditMode && selectedExpense?.files.invoiceName
                        ? `Atual: ${selectedExpense.files.invoiceName}`
                        : "Selecionar Nota Fiscal (PDF, XML ou Imagem)"}
                  </button>
                  {/* Pré-visualização da Imagem */}
                  {(files.invoice?.data ||
                    (isEditMode && selectedExpense?.files.invoiceData)) &&
                    (
                      files.invoice?.data || selectedExpense?.files.invoiceData
                    )?.startsWith("data:image/") && (
                      <div className="mt-2 rounded-xl overflow-hidden border border-gray-100 max-h-32 flex items-center justify-center bg-gray-50">
                        <img
                          src={
                            files.invoice?.data ||
                            selectedExpense?.files.invoiceData
                          }
                          alt="Preview Nota Fiscal"
                          className="max-h-full max-w-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Upload de PDF / Boleto
                  </label>
                  <button
                    onClick={() => bankSlipRef.current?.click()}
                    className={`w-full border border-dashed rounded-2xl py-4 flex items-center justify-center gap-2 text-sm font-semibold transition-colors ${
                      files.bankSlip ||
                      (isEditMode && selectedExpense?.files.bankSlipName)
                        ? "bg-green-50 border-green-300 text-green-600"
                        : "border-gray-300 hover:border-[#5a45ff] bg-white hover:bg-[#f8fafc] text-[#5a45ff]"
                    }`}
                  >
                    {files.bankSlip ||
                    (isEditMode && selectedExpense?.files.bankSlipName) ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <FilePlus className="w-5 h-5" />
                    )}
                    {files.bankSlip
                      ? `Novo Boleto: ${files.bankSlip.name}`
                      : isEditMode && selectedExpense?.files.bankSlipName
                        ? `Atual: ${selectedExpense.files.bankSlipName}`
                        : "Selecionar Boleto (PDF ou Imagem)"}
                  </button>
                  {/* Pré-visualização da Imagem */}
                  {(files.bankSlip?.data ||
                    (isEditMode && selectedExpense?.files.bankSlipData)) &&
                    (
                      files.bankSlip?.data ||
                      selectedExpense?.files.bankSlipData
                    )?.startsWith("data:image/") && (
                      <div className="mt-2 rounded-xl overflow-hidden border border-gray-100 max-h-32 flex items-center justify-center bg-gray-50">
                        <img
                          src={
                            files.bankSlip?.data ||
                            selectedExpense?.files.bankSlipData
                          }
                          alt="Preview Boleto"
                          className="max-h-full max-w-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                    Upload de PDF / Comprovante
                  </label>
                  <button
                    onClick={() => receiptRef.current?.click()}
                    className={`w-full border border-dashed rounded-2xl py-4 flex items-center justify-center gap-2 text-sm font-semibold transition-colors ${
                      files.receipt ||
                      (isEditMode && selectedExpense?.files.receiptName)
                        ? "bg-green-50 border-green-300 text-green-600"
                        : "border-gray-300 hover:border-[#5a45ff] bg-white hover:bg-[#f8fafc] text-[#5a45ff]"
                    }`}
                  >
                    {files.receipt ||
                    (isEditMode && selectedExpense?.files.receiptName) ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <FilePlus className="w-5 h-5" />
                    )}
                    {files.receipt
                      ? `Novo Comprovante: ${files.receipt.name}`
                      : isEditMode && selectedExpense?.files.receiptName
                        ? `Atual: ${selectedExpense.files.receiptName}`
                        : "Selecionar Comprovante (PDF ou Imagem)"}
                  </button>
                  {/* Pré-visualização da Imagem */}
                  {(files.receipt?.data ||
                    (isEditMode && selectedExpense?.files.receiptData)) &&
                    (
                      files.receipt?.data || selectedExpense?.files.receiptData
                    )?.startsWith("data:image/") && (
                      <div className="mt-2 rounded-xl overflow-hidden border border-gray-100 max-h-32 flex items-center justify-center bg-gray-50">
                        <img
                          src={
                            files.receipt?.data ||
                            selectedExpense?.files.receiptData
                          }
                          alt="Preview Comprovante"
                          className="max-h-full max-w-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 font-sans">
                <button
                  onClick={() => {
                    setIsNewExpenseOpen(false);
                    setIsEditMode(false);
                    setSelectedExpense(null);
                    setError(null);
                  }}
                  className="px-6 py-3 rounded-2xl font-semibold text-gray-500 hover:bg-gray-100 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSaveExpense}
                  className="px-8 py-3 rounded-2xl font-bold text-white bg-[#5a45ff] hover:bg-[#4a35df] shadow-lg shadow-[#5a45ff]/30 transition-all active:scale-95"
                >
                  {isEditMode ? "Salvar Alterações" : "Salvar Despesa"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL VISUALIZAR DESPESA */}
      {isViewModalOpen && selectedExpense && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[2.5rem] w-full max-w-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-10 space-y-8 max-h-[90vh] overflow-y-auto custom-scrollbar">
              <div className="flex justify-between items-start border-b border-gray-100 pb-6">
                <div>
                  <h2 className="text-2xl font-black text-gray-900 uppercase tracking-tight">
                    {selectedExpense.description}
                  </h2>
                  <p className="text-sm font-bold text-[#5a45ff] mt-1">
                    {selectedExpense.supplier || "Sem Fornecedor"}
                  </p>
                </div>
                <button
                  onClick={() => setIsViewModalOpen(false)}
                  className="bg-gray-100 text-gray-500 p-2 rounded-full hover:bg-gray-200 transition-all active:scale-95"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                    Valor da Conta
                  </p>
                  <p className="text-2xl font-black text-gray-900">
                    R$ {selectedExpense.value.toFixed(2).replace(".", ",")}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                    Vencimento
                  </p>
                  <p className="text-lg font-black text-gray-900">
                    {new Date(selectedExpense.dueDate).toLocaleDateString(
                      "pt-BR",
                    )}
                  </p>
                  <p className="text-xs font-bold text-rose-500">
                    {getDaysText(selectedExpense.dueDate)}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                    Tipo de Despesa
                  </p>
                  <p className="text-sm font-bold text-gray-700">
                    {selectedExpense.type}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                    Situação
                  </p>
                  <span
                    className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest inline-block ${
                      selectedExpense.status === "Pago"
                        ? "bg-green-100 text-green-600"
                        : "bg-amber-100 text-amber-600"
                    }`}
                  >
                    {selectedExpense.status}
                  </span>
                </div>
              </div>

              <div className="bg-gray-50 rounded-3xl p-6 space-y-4 border border-gray-100/50">
                <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4">
                  Informações de Documentos
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                      Nº Nota Fiscal
                    </p>
                    <p className="text-sm font-black text-gray-800">
                      {selectedExpense.invoiceNumber || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                      Nº do Boleto
                    </p>
                    <p className="text-sm font-black text-gray-800">
                      {selectedExpense.bankSlipNumber || "-"}
                    </p>
                  </div>
                </div>
                <div className="pt-2">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                    Código de Barras
                  </p>
                  <p className="text-sm font-mono text-gray-600 break-all bg-white p-3 rounded-xl border border-gray-100">
                    {selectedExpense.barcode || "-"}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                  Arquivos Anexados
                </h3>
                <div className="grid grid-cols-1 gap-8">
                  {/* Nota Fiscal */}
                  {selectedExpense.files?.invoiceData && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                          <FileText className="w-3 h-3 text-indigo-500" /> Nota
                          Fiscal
                        </p>
                        <a
                          href={selectedExpense.files.invoiceData}
                          download={
                            selectedExpense.files.invoiceName || "NotaFiscal"
                          }
                          className="text-[10px] font-black text-indigo-600 hover:text-indigo-700 underline flex items-center gap-1 transition-colors"
                        >
                          BAIXAR DOCUMENTO
                        </a>
                      </div>

                      <div className="rounded-[1.5rem] overflow-hidden border border-gray-100 bg-white shadow-sm ring-1 ring-gray-900/5 group relative min-h-[100px]">
                        {selectedExpense.files.invoiceData.includes("image/") ||
                        selectedExpense.files.invoiceData.startsWith(
                          "data:image/",
                        ) ? (
                          <>
                            <img
                              src={selectedExpense.files.invoiceData}
                              alt="NF"
                              className="w-full h-auto"
                              referrerPolicy="no-referrer"
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
                              <button
                                onClick={(e) => { e.preventDefault(); openBase64InNewTab(selectedExpense.files!.invoiceData); }}
                                className="opacity-0 group-hover:opacity-100 bg-white text-gray-900 px-4 py-2 rounded-full font-bold text-xs shadow-xl hover:scale-105 transition-all"
                              >
                                VER EM TELA CHEIA
                              </button>
                            </div>
                          </>
                        ) : selectedExpense.files.invoiceData.includes(
                            "pdf",
                          ) ? (
                          <div className="w-full h-[500px] flex flex-col">
                            <iframe
                              src={selectedExpense.files.invoiceData}
                              className="w-full h-full border-none"
                              title="Nota Fiscal"
                            />
                            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-center">
                              <button
                                onClick={(e) => { e.preventDefault(); openBase64InNewTab(selectedExpense.files!.invoiceData); }}
                                className="text-xs font-bold text-indigo-600 hover:underline"
                              >
                                Abrir PDF em tela cheia
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-indigo-50 p-6 flex flex-col items-center justify-center gap-4 py-12">
                            <FileText className="w-12 h-12 text-indigo-300" />
                            <div className="text-center">
                              <p className="text-sm font-bold text-indigo-900 mb-1">
                                {selectedExpense.files.invoiceName}
                              </p>
                              <button
                                onClick={(e) => { e.preventDefault(); openBase64InNewTab(selectedExpense.files!.invoiceData); }}
                                className="text-xs font-black text-indigo-600 underline"
                              >
                                ABRIR EM NOVA ABA
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Boleto */}
                  {selectedExpense.files?.bankSlipData && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                          <Barcode className="w-3 h-3 text-orange-500" /> Boleto
                          Bancário
                        </p>
                        <a
                          href={selectedExpense.files.bankSlipData}
                          download={
                            selectedExpense.files.bankSlipName || "Boleto"
                          }
                          className="text-[10px] font-black text-orange-600 hover:text-orange-700 underline flex items-center gap-1 transition-colors"
                        >
                          BAIXAR DOCUMENTO
                        </a>
                      </div>

                      <div className="rounded-[1.5rem] overflow-hidden border border-gray-100 bg-white shadow-sm ring-1 ring-gray-900/5 group relative min-h-[100px]">
                        {selectedExpense.files.bankSlipData.includes(
                          "image/",
                        ) ||
                        selectedExpense.files.bankSlipData.startsWith(
                          "data:image/",
                        ) ? (
                          <>
                            <img
                              src={selectedExpense.files.bankSlipData}
                              alt="Boleto"
                              className="w-full h-auto"
                              referrerPolicy="no-referrer"
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
                              <button
                                onClick={(e) => { e.preventDefault(); openBase64InNewTab(selectedExpense.files!.bankSlipData); }}
                                className="opacity-0 group-hover:opacity-100 bg-white text-gray-900 px-4 py-2 rounded-full font-bold text-xs shadow-xl hover:scale-105 transition-all"
                              >
                                VER EM TELA CHEIA
                              </button>
                            </div>
                          </>
                        ) : selectedExpense.files.bankSlipData.includes(
                            "pdf",
                          ) ? (
                          <div className="w-full h-[500px] flex flex-col">
                            <iframe
                              src={selectedExpense.files.bankSlipData}
                              className="w-full h-full border-none"
                              title="Boleto"
                            />
                            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-center">
                              <button
                                onClick={(e) => { e.preventDefault(); openBase64InNewTab(selectedExpense.files!.bankSlipData); }}
                                className="text-xs font-bold text-orange-600 hover:underline"
                              >
                                Abrir PDF em tela cheia
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-orange-50 p-6 flex flex-col items-center justify-center gap-4 py-12">
                            <Barcode className="w-12 h-12 text-orange-300" />
                            <div className="text-center">
                              <p className="text-sm font-bold text-orange-900 mb-1">
                                {selectedExpense.files.bankSlipName}
                              </p>
                              <button
                                onClick={(e) => { e.preventDefault(); openBase64InNewTab(selectedExpense.files!.bankSlipData); }}
                                className="text-xs font-black text-orange-600 underline"
                              >
                                ABRIR EM NOVA ABA
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Comprovante */}
                  {selectedExpense.files?.receiptData && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />{" "}
                          Comprovante de Pagamento
                        </p>
                        <a
                          href={selectedExpense.files.receiptData}
                          download={
                            selectedExpense.files.receiptName || "Comprovante"
                          }
                          className="text-[10px] font-black text-green-600 hover:text-green-700 underline flex items-center gap-1 transition-colors"
                        >
                          BAIXAR DOCUMENTO
                        </a>
                      </div>

                      <div className="rounded-[1.5rem] overflow-hidden border border-gray-100 bg-white shadow-sm ring-1 ring-gray-900/5 group relative min-h-[100px]">
                        {selectedExpense.files.receiptData.includes("image/") ||
                        selectedExpense.files.receiptData.startsWith(
                          "data:image/",
                        ) ? (
                          <>
                            <img
                              src={selectedExpense.files.receiptData}
                              alt="Comprovante"
                              className="w-full h-auto"
                              referrerPolicy="no-referrer"
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
                              <button
                                onClick={(e) => { e.preventDefault(); openBase64InNewTab(selectedExpense.files!.receiptData); }}
                                className="opacity-0 group-hover:opacity-100 bg-white text-gray-900 px-4 py-2 rounded-full font-bold text-xs shadow-xl hover:scale-105 transition-all"
                              >
                                VER EM TELA CHEIA
                              </button>
                            </div>
                          </>
                        ) : selectedExpense.files.receiptData.includes(
                            "pdf",
                          ) ? (
                          <div className="w-full h-[500px] flex flex-col">
                            <iframe
                              src={selectedExpense.files.receiptData}
                              className="w-full h-full border-none"
                              title="Comprovante"
                            />
                            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-center">
                              <button
                                onClick={(e) => { e.preventDefault(); openBase64InNewTab(selectedExpense.files!.receiptData); }}
                                className="text-xs font-bold text-emerald-600 hover:underline"
                              >
                                Abrir PDF em tela cheia
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-green-50 p-6 flex flex-col items-center justify-center gap-4 py-12">
                            <CheckCircle2 className="w-12 h-12 text-green-300" />
                            <div className="text-center">
                              <p className="text-sm font-bold text-green-900 mb-1">
                                {selectedExpense.files.receiptName}
                              </p>
                              <button
                                onClick={(e) => { e.preventDefault(); openBase64InNewTab(selectedExpense.files!.receiptData); }}
                                className="text-xs font-black text-green-600 underline"
                              >
                                ABRIR EM NOVA ABA
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {(!selectedExpense.files ||
                    (!selectedExpense.files.invoiceData &&
                      !selectedExpense.files.bankSlipData &&
                      !selectedExpense.files.receiptData)) && (
                    <p className="text-center text-gray-400 italic text-sm py-4">
                      Nenhum arquivo anexado.
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-4 flex gap-4">
                <button
                  onClick={() => setIsViewModalOpen(false)}
                  className="flex-1 bg-gray-100 text-gray-700 py-4 rounded-2xl font-black text-sm hover:bg-gray-200 transition-all active:scale-[0.98]"
                >
                  FECHAR
                </button>
                <button
                  onClick={() => {
                    setIsViewModalOpen(false);
                    handleEditExpense(selectedExpense);
                  }}
                  className="flex-1 bg-[#5a45ff] text-white py-4 rounded-2xl font-black text-sm hover:bg-[#4a35df] transition-all active:scale-[0.98] shadow-lg shadow-[#5a45ff]/20"
                >
                  <div className="flex items-center justify-center gap-2">
                    <Edit2 className="w-4 h-4" />
                    EDITAR DESPESA
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Taxas de Cartão */}
      <AnimatePresence>
        {isCardRatesOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCardRatesOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[2.5rem] w-full max-w-2xl relative z-10 shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-20">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-cyan-50 rounded-2xl text-cyan-600">
                    <Percent className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                      Despesas com Cartões
                    </h2>
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">
                      Configure as taxas das operadoras
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsCardRatesOpen(false)}
                  className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                      Taxa de Débito (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        value={cardRates.debit}
                        step="0.01"
                        onChange={(e) =>
                          setCardRates((prev) => ({
                            ...prev,
                            debit: Number(e.target.value),
                          }))
                        }
                        className="w-full bg-[#f8fafc] border border-gray-200 rounded-2xl px-5 py-4 font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all"
                      />
                      <span className="absolute right-5 top-1/2 -translate-y-1/2 text-gray-400 font-bold">
                        %
                      </span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                      Taxa de PIX (%)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        value={cardRates.pix}
                        step="0.01"
                        onChange={(e) =>
                          setCardRates((prev) => ({
                            ...prev,
                            pix: Number(e.target.value),
                          }))
                        }
                        className="w-full bg-[#f8fafc] border border-gray-200 rounded-2xl px-5 py-4 font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all"
                      />
                      <span className="absolute right-5 top-1/2 -translate-y-1/2 text-gray-400 font-bold">
                        %
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-cyan-600" />
                    Taxas de Crédito por Parcelas
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {cardRates.credit.map((rate, i) => (
                      <div
                        key={i}
                        className="bg-gray-50 p-4 rounded-2xl border border-gray-100 flex flex-col gap-2"
                      >
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">
                          {i + 1}x {i === 0 ? "(À vista)" : ""}
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            value={rate}
                            step="0.01"
                            onChange={(e) => {
                              const newCredit = [...cardRates.credit];
                              newCredit[i] = Number(e.target.value);
                              setCardRates((prev) => ({
                                ...prev,
                                credit: newCredit,
                              }));
                            }}
                            className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-cyan-500"
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-300 font-bold">
                            %
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-8 border-t border-gray-100 bg-gray-50/50">
                <button
                  onClick={() => {
                    setIsCardRatesOpen(false);
                    addNotification({
                      title: "Taxas Atualizadas",
                      message:
                        "As taxas das operadoras foram salvas e aplicadas ao saldo líquido.",
                      type: "success",
                    });
                  }}
                  className="w-full bg-gray-900 text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-gray-200 hover:bg-black transition-all active:scale-[0.98]"
                >
                  Salvar e Aplicar Taxas
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isBankConfigOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsBankConfigOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[2.5rem] w-full max-w-xl relative z-10 shadow-2xl border border-gray-100 overflow-hidden flex flex-col"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-white relative">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-indigo-50 rounded-2xl text-indigo-600">
                    <Landmark className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                      Configuração Bancária
                    </h2>
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">
                      Dados para emissão de boleto e Notas Promissórias
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsBankConfigOpen(false)}
                  className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-8 space-y-5">
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Nome do Banco</label>
                  <input type="text" className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20" value={bankConfig.bankName} onChange={e => setBankConfig({...bankConfig, bankName: e.target.value})} placeholder="BANCO DO BRASIL" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Agência</label>
                    <input type="text" className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20" value={bankConfig.agency} onChange={e => setBankConfig({...bankConfig, agency: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Conta</label>
                    <input type="text" className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20" value={bankConfig.account} onChange={e => setBankConfig({...bankConfig, account: e.target.value})} />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Nome Beneficiário / Empresa</label>
                  <input type="text" className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20" value={bankConfig.assignor} onChange={e => setBankConfig({...bankConfig, assignor: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">CNPJ Beneficiário</label>
                    <input type="text" className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20" value={bankConfig.document} onChange={e => setBankConfig({...bankConfig, document: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Carteira</label>
                    <input type="text" className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20" value={bankConfig.wallet} onChange={e => setBankConfig({...bankConfig, wallet: e.target.value})} />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Instruções Boleto</label>
                  <input type="text" className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20" value={bankConfig.instructions} onChange={e => setBankConfig({...bankConfig, instructions: e.target.value})} />
                </div>
              </div>
              <div className="p-8 border-t border-gray-100 bg-gray-50/50">
                <button
                  onClick={() => {
                    setIsBankConfigOpen(false);
                    addNotification({ title: "Salvo", message: "Configurações bancárias salvas com sucesso.", type: "success" });
                  }}
                  className="w-full bg-gray-900 text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-black transition-all active:scale-[0.98]"
                >
                  Salvar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isBoletoModalOpen && boletoClient && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsBoletoModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[2.5rem] w-full max-w-md relative z-10 shadow-2xl border border-gray-100 overflow-hidden flex flex-col"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-white relative">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-gray-900 rounded-2xl text-white">
                    <Barcode className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                      Gerar Boleto
                    </h2>
                  </div>
                </div>
                <button
                  onClick={() => setIsBoletoModalOpen(false)}
                  className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div>
                  <h3 className="text-sm font-bold text-gray-600 mb-1">Cliente</h3>
                  <p className="text-gray-900 font-black truncate">{boletoClient.name}</p>
                  <p className="text-xs text-gray-400">CPF/CNPJ: {boletoClient.cpfCnpj || "Não informado"}</p>
                </div>
                <div className="bg-gray-50 rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Valor do Boleto</p>
                    <p className="text-2xl font-black text-gray-900 mt-1">R$ {boletoClient.debt.toFixed(2).replace(".", ",")}</p>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Vencimento</label>
                  <input type="date" className="w-full bg-white border border-gray-200 rounded-2xl px-5 py-3.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-gray-900" 
                    value={boletoDueDate} onChange={e => setBoletoDueDate(e.target.value)} />
                </div>
              </div>
              <div className="p-8 border-t border-gray-100 bg-gray-50/50 flex gap-4">
                <button
                  onClick={() => {
                    setIsBoletoModalOpen(false);
                    // generate pure HTML printing boleto (mockup visual)
                    const printWindow = window.open("", "_blank");
                    if (!printWindow) return;
                    // Simple generic boleto print layout
                    const html = `
                      <!DOCTYPE html>
                      <html>
                      <head>
                        <title>Boleto - ${boletoClient.name}</title>
                        <style>
                          body { font-family: sans-serif; padding: 20px; color: #000; }
                          .boleto { border: 1px solid #000; width: 100%; max-width: 800px; margin: 0 auto; border-collapse: collapse; table-layout: fixed; }
                          .boleto td { border: 1px solid #000; padding: 4px 8px; font-size: 11px; vertical-align: top; }
                          .boleto .label { font-size: 9px; margin-bottom: 2px; }
                          .boleto .value { font-size: 12px; font-weight: bold; }
                          .header-bank { font-size: 18px; font-weight: bold; border-right: 2px solid #000; padding: 10px; width: 150px;}
                          .barcode-area { padding: 20px; text-align: left; }
                          .linha-digitavel { font-size: 14px; font-weight: bold; padding: 10px; text-align: right; }
                          .print-btn { display: block; margin: 20px auto; padding: 10px 20px; font-size: 16px; cursor: pointer; border: 1px solid #ccc; border-radius: 8px; font-weight: bold; background: #fff;}
                          @media print { .print-btn { display: none; } }
                        </style>
                      </head>
                      <body>
                        <button class="print-btn" onclick="window.print()">🖨️ Imprimir Boleto</button>
                        <table class="boleto">
                          <tr>
                            <td class="header-bank" colspan="2">${bankConfig.bankName}</td>
                            <td class="linha-digitavel" colspan="5">12345.67890 12345.678901 12345.67890 1 12345678901234</td>
                          </tr>
                          <tr>
                            <td colspan="5">
                              <div class="label">Local de Pagamento</div>
                              <div class="value">PAGÁVEL EM QUALQUER BANCO OU CORRESPONDENTE BANCÁRIO MESMO APÓS O VENCIMENTO</div>
                            </td>
                            <td colspan="2">
                              <div class="label">Vencimento</div>
                              <div class="value">${boletoDueDate.split('-').reverse().join('/')}</div>
                            </td>
                          </tr>
                          <tr>
                            <td colspan="5">
                              <div class="label">Beneficiário</div>
                              <div class="value">${bankConfig.assignor} - CNPJ: ${bankConfig.document}</div>
                            </td>
                            <td colspan="2">
                              <div class="label">Agência/Código Beneficiário</div>
                              <div class="value">${bankConfig.agency} / ${bankConfig.account}</div>
                            </td>
                          </tr>
                          <tr>
                            <td><div class="label">Data Documento</div><div class="value">${new Date().toLocaleDateString('pt-BR')}</div></td>
                            <td colspan="2"><div class="label">Número Documento</div><div class="value">000001</div></td>
                            <td><div class="label">Espécie Doc.</div><div class="value">DM</div></td>
                            <td><div class="label">Aceite</div><div class="value">N</div></td>
                            <td colspan="2"><div class="label">Carteira</div><div class="value">${bankConfig.wallet}</div></td>
                          </tr>
                          <tr>
                            <td colspan="5" rowspan="4">
                              <div class="label">Instruções</div>
                              <div class="value" style="font-weight: normal; margin-top:5px; line-height:1.5;">${bankConfig.instructions}</div>
                            </td>
                            <td colspan="2"><div class="label">Valor Documento</div><div class="value">R$ ${boletoClient.debt.toFixed(2).replace('.', ',')}</div></td>
                          </tr>
                          <tr><td colspan="2" style="height:30px;"><div class="label">(-) Desconto / Abatimentos</div></td></tr>
                          <tr><td colspan="2" style="height:30px;"><div class="label">(+) Mora / Multa</div></td></tr>
                          <tr><td colspan="2" style="height:30px;"><div class="label">(=) Valor Cobrado</div></td></tr>
                          <tr>
                            <td colspan="7">
                              <div class="label">Pagador</div>
                              <div class="value">${boletoClient.name} - CPF/CNPJ: ${boletoClient.cpfCnpj || 'Não Informado'}<br>${boletoClient.address || 'Endereço Não Informado'}</div>
                            </td>
                          </tr>
                          <tr>
                            <td colspan="7" class="barcode-area">
                              <!-- Simulation of Barcode -->
                              <div style="background: repeating-linear-gradient(90deg, #000, #000 2px, transparent 2px, transparent 4px, #000 4px, #000 5px, transparent 5px, transparent 8px); height: 50px; width: 60%;"></div>
                            </td>
                          </tr>
                        </table>
                      </body>
                      </html>
                    `;
                    printWindow.document.write(html);
                    printWindow.document.close();
                  }}
                  className="flex-1 bg-gray-900 text-white py-4 rounded-xl font-black text-sm uppercase tracking-widest hover:bg-black transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  <Barcode className="w-5 h-5"/> Imprimir
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
