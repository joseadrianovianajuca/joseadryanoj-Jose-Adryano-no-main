import React, { useState, useEffect } from "react";
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Users,
  Truck,
  Phone,
  MapPin,
  Building2,
  User,
  Mail,
  ChevronRight,
  X,
  PhoneIcon as WhatsApp,
  Sparkles,
  History,
  ShoppingCart,
  CreditCard,
  ChevronDown,
  CheckCircle2,
  Package,
  Calendar,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface Cliente {
  id: string;
  nome: string;
  dataCadastro: string;
  telefone: string;
  email: string;
  documento?: string; // CPF ou CNPJ
  endereco?: string;
  totalCompras: number;
  dividaAtual: number;
  comentarios?: string;
}

interface Fornecedor {
  id: string;
  empresa: string;
  cnpj: string;
  endereco: string;
  telefone: string;
  telVendedor?: string;
  telFinanceiro?: string;
  telEstoque?: string;
}

const MOCK_CLIENTES: Cliente[] = [
  {
    id: "1",
    nome: "Andre",
    dataCadastro: "2026-03-08",
    telefone: "6299002152",
    email: "andre@email.com",
    documento: "123.456.789-00",
    endereco: "Rua das Flores, 123",
    totalCompras: 0,
    dividaAtual: 0,
  },
  {
    id: "2",
    nome: "RICARDO BARBEARIA",
    dataCadastro: "2026-03-13",
    telefone: "6295080223",
    email: "ricardo@email.com",
    documento: "12.345.678/0001-90",
    endereco: "Av. Industrial, 500",
    totalCompras: 1,
    dividaAtual: 450.0,
  },
];

const MOCK_FORNECEDORES: Fornecedor[] = [
  {
    id: "1",
    empresa: "Votorantim Cimentos",
    cnpj: "01.234.567/0001-89",
    endereco: "Rodovia BR 101, Km 50",
    telefone: "(11) 4000-1234",
    telVendedor: "(11) 91111-2222",
  },
  {
    id: "2",
    empresa: "Tigre Tubos e Conexões",
    cnpj: "98.765.432/0001-10",
    endereco: "Av. das Indústrias, 500",
    telefone: "(11) 4111-0000",
    telVendedor: "(11) 92222-3333",
  },
];

export function Cadastros() {
  const [activeTab, setActiveTab] = useState<"clientes" | "fornecedores">(
    "clientes",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [selectedClientForHistory, setSelectedClientForHistory] =
    useState<Cliente | null>(null);

  // Data State
  const [clientes, setClientes] = useState<Cliente[]>(() => {
    const saved = localStorage.getItem("db_clientes");
    return saved ? JSON.parse(saved) : MOCK_CLIENTES;
  });
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>(() => {
    const saved = localStorage.getItem("db_fornecedores");
    return saved ? JSON.parse(saved) : MOCK_FORNECEDORES;
  });

  // Client Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [clientData, setClientData] = useState({
    nome: "",
    telefone: "",
    email: "",
    documento: "",
    cnpj: "",
    endereco: "",
    dividaAtual: 0,
    comentarios: "",
  });

  // Supplier Form State
  const [supplierData, setSupplierData] = useState({
    empresa: "",
    cnpj: "",
    telefone: "",
    endereco: "",
    telVendedor: "",
    telFinanceiro: "",
    telEstoque: "",
  });

  const [error, setError] = useState<string | null>(null);

  const handleOpenHistory = (cliente: Cliente) => {
    setSelectedClientForHistory(cliente);
    setIsHistoryOpen(true);
  };

  // Mask functions
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  const clientHistory = (() => {
    if (!selectedClientForHistory) return [];

    const salesHistory: any[] = [];
    const paymentsHistory: any[] = [];

    try {
      // Merged logic to find history from both possible lists
      const allSales = JSON.parse(localStorage.getItem("db_sales") || "[]");
      const filteredSales = allSales
        .filter(
          (s: any) =>
            s.clientId === selectedClientForHistory.id.toString() ||
            s.clientName === selectedClientForHistory.nome,
        )
        .map((s: any) => ({
          id: s.id,
          date: s.date,
          type: "Compra",
          amount: s.total,
          items: s.itemsList
            ? s.itemsList.map((i: any) => `${i.quantity}x ${i.name}`).join(", ")
            : s.items + " itens",
          paymentMethod: s.paymentMethod,
        }));
      salesHistory.push(...filteredSales);

      const allRegistered = JSON.parse(
        localStorage.getItem("db_registered_clients") || "[]",
      );
      const rClient = allRegistered.find(
        (c: any) =>
          c.id.toString() === selectedClientForHistory.id.toString() ||
          c.name === selectedClientForHistory.nome,
      );

      if (rClient) {
        // Add sales from registeredClients list if not already in salesHistory
        if (rClient.sales) {
          rClient.sales.forEach((s: any) => {
            if (!salesHistory.find((sh) => sh.id === s.id)) {
              salesHistory.push({
                id: s.id,
                date: s.date,
                type: "Compra",
                amount: s.value,
                items: s.items,
                paymentMethod: "a_receber",
              });
            }
          });
        }

        if (rClient.payments) {
          rClient.payments.forEach((p: any, idx: number) => {
            paymentsHistory.push({
              id: `pay-${idx}`,
              date: p.date,
              type: "Pagamento",
              amount: p.value,
            });
          });
        }
      }
    } catch (e) {
      console.error(e);
    }

    return [...salesHistory, ...paymentsHistory].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  })();

  const maskCPF = (value: string) => {
    return value
      .replace(/\D/g, "")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})/, "$1-$2")
      .replace(/(-\d{2})\d+?$/, "$1");
  };

  const maskCNPJ = (value: string) => {
    return value
      .replace(/\D/g, "")
      .replace(/(\d{2})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2")
      .replace(/(-\d{2})\d+?$/, "$1");
  };

  const validateCPF = (cpf: string) => {
    const raw = cpf.replace(/\D/g, "");
    if (raw.length === 0) return true; // Optional field
    return raw.length === 11;
  };

  const validateCNPJ = (cnpj: string) => {
    const raw = cnpj.replace(/\D/g, "");
    if (raw.length === 0) return true; // Optional field
    return raw.length === 14;
  };

  // Persistence Effects
  useEffect(() => {
    localStorage.setItem("db_clientes", JSON.stringify(clientes));
  }, [clientes]);

  useEffect(() => {
    localStorage.setItem("db_fornecedores", JSON.stringify(fornecedores));
  }, [fornecedores]);

  const filteredClientes = clientes.filter(
    (c) =>
      c.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.documento && c.documento.includes(searchTerm)) ||
      c.telefone.includes(searchTerm),
  );

  const filteredFornecedores = fornecedores.filter(
    (f) =>
      f.empresa.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.cnpj.includes(searchTerm),
  );

  const handleOpenEditClient = (cliente: Cliente) => {
    setEditingId(cliente.id);
    setClientData({
      nome: cliente.nome,
      telefone: cliente.telefone,
      email: cliente.email,
      documento: cliente.documento?.includes("/")
        ? ""
        : cliente.documento || "",
      cnpj: cliente.documento?.includes("/") ? cliente.documento || "" : "",
      endereco: cliente.endereco || "",
      dividaAtual: cliente.dividaAtual,
      comentarios: cliente.comentarios || "",
    });
    setIsModalOpen(true);
  };

  const handleSaveClient = () => {
    setError(null);
    if (!clientData.nome.trim() || !clientData.telefone.trim()) {
      setError("Nome e Telefone são campos obrigatórios.");
      return;
    }

    // Duplicate Check (only if creating new)
    if (!editingId) {
      const nameExists = clientes.some(
        (c) => c.nome.toLowerCase() === clientData.nome.toLowerCase().trim(),
      );
      const docExists =
        clientData.documento.trim() &&
        clientes.some((c) => c.documento === clientData.documento.trim());

      if (nameExists || docExists) {
        setError("Este cliente ou documento já está cadastrado.");
        return;
      }
    }

    if (clientData.documento && !validateCPF(clientData.documento)) {
      setError("CPF inválido. O CPF deve conter 11 dígitos.");
      return;
    }

    if (clientData.cnpj && !validateCNPJ(clientData.cnpj)) {
      setError("CNPJ inválido. O CNPJ deve conter 14 dígitos.");
      return;
    }

    if (editingId) {
      setClientes(
        clientes.map((c) =>
          c.id === editingId
            ? {
                ...c,
                nome: clientData.nome.trim(),
                telefone: clientData.telefone.trim(),
                email: clientData.email.trim(),
                documento:
                  clientData.documento.trim() || clientData.cnpj.trim(),
                endereco: clientData.endereco.trim(),
                dividaAtual: clientData.dividaAtual,
                comentarios: clientData.comentarios.trim(),
              }
            : c,
        ),
      );
    } else {
      const newClient: Cliente = {
        id: Math.random().toString(36).substr(2, 9),
        nome: clientData.nome.trim(),
        telefone: clientData.telefone.trim(),
        email: clientData.email.trim(),
        documento: clientData.documento.trim() || clientData.cnpj.trim(),
        endereco: clientData.endereco.trim(),
        dataCadastro: new Date().toLocaleDateString("pt-BR"),
        totalCompras: 0,
        dividaAtual: clientData.dividaAtual,
        comentarios: clientData.comentarios.trim(),
      };
      setClientes([newClient, ...clientes]);
    }

    setIsModalOpen(false);
    setEditingId(null);
    setClientData({
      nome: "",
      telefone: "",
      email: "",
      documento: "",
      cnpj: "",
      endereco: "",
      dividaAtual: 0,
      comentarios: "",
    });
  };

  const handleOpenEditSupplier = (supplier: Fornecedor) => {
    setEditingId(supplier.id);
    setSupplierData({
      empresa: supplier.empresa || "",
      cnpj: supplier.cnpj || "",
      telefone: supplier.telefone || "",
      endereco: supplier.endereco || "",
      telVendedor: supplier.telVendedor || "",
      telFinanceiro: supplier.telFinanceiro || "",
      telEstoque: supplier.telEstoque || "",
    });
    setIsModalOpen(true);
  };

  const handleSaveSupplier = () => {
    setError(null);
    if (!supplierData.empresa.trim() || !supplierData.cnpj.trim()) {
      setError("Nome da Empresa e CNPJ são campos obrigatórios.");
      return;
    }

    if (!editingId) {
      const empresaExists = fornecedores.some(
        (f) =>
          f.empresa.toLowerCase() === supplierData.empresa.toLowerCase().trim(),
      );
      const cnpjExists = fornecedores.some(
        (f) => f.cnpj === supplierData.cnpj.trim(),
      );

      if (empresaExists || cnpjExists) {
        setError("Esta empresa ou CNPJ já está cadastrado.");
        return;
      }
    }

    if (supplierData.cnpj && !validateCNPJ(supplierData.cnpj)) {
      setError("CNPJ inválido. O CNPJ do fornecedor deve conter 14 dígitos.");
      return;
    }

    if (editingId) {
      setFornecedores(
        fornecedores.map((f) =>
          f.id === editingId
            ? {
                ...f,
                empresa: supplierData.empresa.trim(),
                cnpj: supplierData.cnpj.trim(),
                telefone: supplierData.telefone.trim(),
                endereco: supplierData.endereco.trim(),
                telVendedor: supplierData.telVendedor.trim(),
                telFinanceiro: supplierData.telFinanceiro?.trim(),
                telEstoque: supplierData.telEstoque?.trim(),
              }
            : f,
        ),
      );
      setEditingId(null);
      setIsModalOpen(false);
    } else {
      const newSupplier: Fornecedor = {
        id: Math.random().toString(36).substr(2, 9),
        empresa: supplierData.empresa.trim(),
        cnpj: supplierData.cnpj.trim(),
        telefone: supplierData.telefone.trim(),
        endereco: supplierData.endereco.trim(),
        telVendedor: supplierData.telVendedor.trim(),
        telFinanceiro: supplierData.telFinanceiro?.trim(),
        telEstoque: supplierData.telEstoque?.trim(),
      };

      setFornecedores([newSupplier, ...fornecedores]);
    }
    
    // Reset is handled by closing or keeping modal open as per current UI
    setSupplierData({
      empresa: "",
      cnpj: "",
      telefone: "",
      endereco: "",
      telVendedor: "",
      telFinanceiro: "",
      telEstoque: "",
    });
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .substring(0, 2);
  };

  const formatWhatsAppUrl = (phone: string) => {
    const digits = phone.replace(/\D/g, "");
    if (!digits) return "#";
    const cleanNumbers = digits.length <= 11 ? `55${digits}` : digits;
    return `https://wa.me/${cleanNumbers}`;
  };

  return (
    <div className="p-4 sm:p-8 max-w-[1400px] mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
            Gerenciamento de{" "}
            {activeTab === "clientes" ? "Clientes" : "Fornecedores"}
          </h1>
          <p className="text-gray-500 font-medium mt-1">
            Cadastre e acompanhe o histórico de seus{" "}
            {activeTab === "clientes" ? "clientes" : "fornecedores"}.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingId(null);
            if (activeTab === "clientes") {
              setClientData({
                nome: "",
                telefone: "",
                email: "",
                documento: "",
                cnpj: "",
                endereco: "",
                dividaAtual: 0,
                comentarios: "",
              });
            } else {
              setSupplierData({
                empresa: "",
                cnpj: "",
                telefone: "",
                endereco: "",
                telVendedor: "",
                telFinanceiro: "",
                telEstoque: "",
              });
            }
            setIsModalOpen(true);
          }}
          className="w-full sm:w-auto bg-[#5a45ff] text-white px-6 py-3 rounded-2xl flex items-center justify-center gap-2 font-bold shadow-lg shadow-[#5a45ff]/20 hover:bg-[#4a35ff] hover:translate-y-[-2px] active:translate-y-0 transition-all font-sans"
        >
          <Plus className="w-5 h-5" />
          Novo {activeTab === "clientes" ? "Cliente" : "Fornecedor"}
        </button>
      </div>

      {/* Search & Tabs Row responsive */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        {/* Tabs */}
        <div className="flex gap-2 p-1 bg-gray-100 rounded-2xl w-full sm:w-fit overflow-x-auto">
          <button
            onClick={() => setActiveTab("clientes")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${activeTab === "clientes" ? "bg-white text-[#5a45ff] shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
          >
            <Users className="w-4 h-4" />
            Clientes
          </button>
          <button
            onClick={() => setActiveTab("fornecedores")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${activeTab === "fornecedores" ? "bg-white text-[#5a45ff] shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
          >
            <Truck className="w-4 h-4" />
            Fornecedores
          </button>
        </div>

        {/* Search */}
        <div className="relative flex-1 max-w-md w-full">
          <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={`Buscar ${activeTab === "clientes" ? "cliente" : "fornecedor"}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all"
          />
        </div>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {activeTab === "clientes"
          ? filteredClientes.map((cliente) => (
              <div
                key={cliente.id}
                onClick={() => handleOpenHistory(cliente)}
                className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100 hover:shadow-xl hover:translate-y-[-4px] transition-all duration-300 group cursor-pointer"
              >
                <div className="flex items-start justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center text-[#5a45ff] font-black text-xl shadow-inner uppercase">
                      {getInitials(cliente.nome)}
                    </div>
                    <div>
                      <h3 className="font-black text-gray-900 group-hover:text-[#5a45ff] transition-colors">
                        {cliente.nome}
                      </h3>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-0.5">
                        Cliente desde {cliente.dataCadastro}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-200 group-hover:text-[#5a45ff] transition-all" />
                </div>

                <div className="space-y-4 mb-8">
                  <a
                    href={formatWhatsAppUrl(cliente.telefone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-sm text-gray-500 font-medium hover:text-[#5a45ff] transition-colors w-fit"
                  >
                    <Phone className="w-4 h-4 text-gray-400" />
                    {cliente.telefone}
                  </a>
                  <div className="flex items-center gap-3 text-sm text-gray-500 font-medium">
                    <Mail className="w-4 h-4 text-gray-400" />
                    {cliente.email || "E-mail não cadastrado"}
                  </div>
                  <div className="pt-2">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                      Whats Zapp
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-6 border-t border-gray-50">
                  <div className="flex gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenEditClient(cliente);
                      }}
                      className="p-2 text-gray-400 hover:text-[#5a45ff] hover:bg-indigo-50 rounded-xl transition-all"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setClientes(
                          clientes.filter((item) => item.id !== cliente.id),
                        );
                      }}
                      className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex flex-col items-end">
                      <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">
                        Dívida
                      </span>
                      <span
                        className={`text-xs font-black ${cliente.dividaAtual > 0 ? "text-rose-500" : "text-gray-400"}`}
                      >
                        {formatCurrency(cliente.dividaAtual)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 bg-indigo-50 text-[#5a45ff] px-4 py-1.5 rounded-full">
                      <span className="text-[11px] font-black uppercase tracking-widest">
                        Compras
                      </span>
                      <span className="text-sm font-black">
                        {cliente.totalCompras}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          : filteredFornecedores.map((f) => (
              <div
                key={f.id}
                className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100 hover:shadow-xl hover:translate-y-[-4px] transition-all duration-300 group"
              >
                <div className="flex items-start justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-purple-50 rounded-2xl flex items-center justify-center text-purple-600 font-black text-xl shadow-inner uppercase">
                      {getInitials(f.empresa)}
                    </div>
                    <div>
                      <h3 className="font-black text-gray-900 group-hover:text-purple-600 transition-colors uppercase text-sm">
                        {f.empresa}
                      </h3>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-0.5">
                        CNPJ: {f.cnpj}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-200 group-hover:text-purple-600 transition-all" />
                </div>

                <div className="space-y-4 mb-8">
                  <a
                    href={formatWhatsAppUrl(f.telefone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-sm text-gray-500 font-medium hover:text-purple-600 transition-colors w-fit"
                  >
                    <Building2 className="w-4 h-4 text-gray-400" />
                    {f.telefone}
                  </a>
                  <a
                    href={formatWhatsAppUrl(f.telVendedor || "")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-sm text-gray-500 font-medium hover:text-purple-600 transition-colors w-fit"
                  >
                    <User className="w-4 h-4 text-gray-400" />
                    Vendedor: {f.telVendedor}
                  </a>
                  <div className="flex items-center gap-3 text-sm text-gray-500 font-medium">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    {f.endereco}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-6 border-t border-gray-50">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenEditSupplier(f);
                    }}
                    className="p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition-all"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setFornecedores(
                        fornecedores.filter((item) => item.id !== f.id),
                      );
                    }}
                    className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
      </div>

      {/* Modal Novo Cliente / Fornecedor */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div
            className={`bg-white rounded-[3rem] w-full ${activeTab === "clientes" ? "max-w-lg" : "max-w-4xl"} max-h-[90vh] shadow-2xl border border-gray-100 overflow-hidden animate-in slide-in-from-bottom-4 duration-500 flex flex-col`}
          >
            <div className="p-8 md:p-10 space-y-8 overflow-y-auto custom-scrollbar">
              <div className="flex items-center justify-between sticky top-0 bg-white z-10 pb-4">
                <div className="flex items-center gap-3 text-[#5a45ff]">
                  {editingId ? (
                    <Edit2 className="w-6 h-6" />
                  ) : activeTab === "clientes" ? (
                    <Plus className="w-6 h-6" />
                  ) : (
                    <Truck className="w-6 h-6" />
                  )}
                  <h2 className="text-2xl font-black text-gray-900">
                    {editingId
                      ? "Editar Cliente"
                      : activeTab === "clientes"
                        ? "Novo Cliente"
                        : "Cadastro de Fornecedores"}
                  </h2>
                </div>
                <button
                  onClick={() => {
                    setIsModalOpen(false);
                    setError(null);
                    setEditingId(null);
                    setClientData({
                      nome: "",
                      telefone: "",
                      email: "",
                      documento: "",
                      cnpj: "",
                      endereco: "",
                      dividaAtual: 0,
                      comentarios: "",
                    });
                  }}
                  className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {error && (
                <div className="bg-rose-50 border border-rose-100 p-4 rounded-2xl flex items-center gap-3 text-rose-600 animate-in slide-in-from-top-2">
                  <span className="font-bold text-sm tracking-tight">
                    {error}
                  </span>
                </div>
              )}

              <div className="space-y-6">
                {activeTab === "clientes" ? (
                  <>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                        Nome Completo
                      </label>
                      <input
                        type="text"
                        value={clientData.nome}
                        onChange={(e) =>
                          setClientData({ ...clientData, nome: e.target.value })
                        }
                        placeholder="Ex: João da Silva"
                        className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                        Telefone / WhatsApp
                      </label>
                      <input
                        type="text"
                        value={clientData.telefone}
                        onChange={(e) =>
                          setClientData({
                            ...clientData,
                            telefone: e.target.value,
                          })
                        }
                        placeholder="(00) 00000-0000"
                        className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                        E-mail
                      </label>
                      <input
                        type="email"
                        value={clientData.email}
                        onChange={(e) =>
                          setClientData({
                            ...clientData,
                            email: e.target.value,
                          })
                        }
                        placeholder="cliente@email.com"
                        className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                        CPF (Opcional)
                      </label>
                      <input
                        type="text"
                        value={clientData.documento}
                        onChange={(e) =>
                          setClientData({
                            ...clientData,
                            documento: maskCPF(e.target.value),
                          })
                        }
                        placeholder="000.000.000-00"
                        className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                        CNPJ (Opcional)
                      </label>
                      <input
                        type="text"
                        value={clientData.cnpj}
                        onChange={(e) =>
                          setClientData({
                            ...clientData,
                            cnpj: maskCNPJ(e.target.value),
                          })
                        }
                        placeholder="00.000.000/0000-00"
                        className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                        Dívida Atual (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={clientData.dividaAtual}
                        onChange={(e) =>
                          setClientData({
                            ...clientData,
                            dividaAtual: parseFloat(e.target.value) || 0,
                          })
                        }
                        placeholder="0,00"
                        className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-bold text-rose-500"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                        Endereço (Opcional)
                      </label>
                      <input
                        type="text"
                        value={clientData.endereco}
                        onChange={(e) =>
                          setClientData({
                            ...clientData,
                            endereco: e.target.value,
                          })
                        }
                        placeholder="Rua, Número, Bairro, Cidade"
                        className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                        Comentários Adicionais
                      </label>
                      <textarea
                        value={clientData.comentarios}
                        onChange={(e) =>
                          setClientData({
                            ...clientData,
                            comentarios: e.target.value,
                          })
                        }
                        placeholder="Notas sobre o cliente, preferências, histórico de negociações..."
                        rows={4}
                        className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700 resize-none"
                      />
                    </div>
                  </>
                ) : (
                  <div className="space-y-6">
                    <div className="bg-[#f8fafc]/50 p-6 rounded-3xl space-y-4">
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                        Novo Fornecedor
                      </span>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                            Nome da Empresa
                          </label>
                          <button className="text-[10px] font-bold text-[#5a45ff]/60 flex items-center gap-1 hover:text-[#5a45ff] transition-colors uppercase">
                            <Sparkles className="w-3 h-3" /> Corrigir com IA
                          </button>
                        </div>
                        <input
                          type="text"
                          value={supplierData.empresa}
                          onChange={(e) =>
                            setSupplierData({
                              ...supplierData,
                              empresa: e.target.value,
                            })
                          }
                          placeholder="Razão Social ou Nome Fantasia"
                          className="w-full bg-white border border-gray-100 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                            CNPJ
                          </label>
                          <input
                            type="text"
                            value={supplierData.cnpj}
                            onChange={(e) =>
                              setSupplierData({
                                ...supplierData,
                                cnpj: maskCNPJ(e.target.value),
                              })
                            }
                            placeholder="00.000.000/0000-00"
                            className="w-full bg-white border border-gray-100 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700 font-mono"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                            Telefone da Empresa
                          </label>
                          <input
                            type="text"
                            value={supplierData.telefone}
                            onChange={(e) =>
                              setSupplierData({
                                ...supplierData,
                                telefone: e.target.value,
                              })
                            }
                            placeholder="(00) 0000-0000"
                            className="w-full bg-white border border-gray-100 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                          Endereço
                        </label>
                        <input
                          type="text"
                          value={supplierData.endereco}
                          onChange={(e) =>
                            setSupplierData({
                              ...supplierData,
                              endereco: e.target.value,
                            })
                          }
                          placeholder="Rua, Número, Bairro, Cidade - UF"
                          className="w-full bg-white border border-gray-100 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                            Telefone do Vendedor
                          </label>
                          <input
                            type="text"
                            value={supplierData.telVendedor}
                            onChange={(e) =>
                              setSupplierData({
                                ...supplierData,
                                telVendedor: e.target.value,
                              })
                            }
                            placeholder="(00) 00000-0000"
                            className="w-full bg-white border border-gray-100 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                            Telefone do Financeiro
                          </label>
                          <input
                            type="text"
                            value={supplierData.telFinanceiro}
                            onChange={(e) =>
                              setSupplierData({
                                ...supplierData,
                                telFinanceiro: e.target.value,
                              })
                            }
                            placeholder="(00) 00000-0000"
                            className="w-full bg-white border border-gray-100 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                          Telefone do Estoque
                        </label>
                        <input
                          type="text"
                          value={supplierData.telEstoque}
                          onChange={(e) =>
                            setSupplierData({
                              ...supplierData,
                              telEstoque: e.target.value,
                            })
                          }
                          placeholder="(00) 00000-0000"
                          className="w-full bg-white border border-gray-100 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700 w-1/2"
                        />
                      </div>

                      <div className="flex justify-end pt-4">
                        <button
                          onClick={handleSaveSupplier}
                          className="bg-[#5a45ff] text-white px-8 py-4 rounded-2xl font-black shadow-lg shadow-[#5a45ff]/20 hover:bg-[#4a35ff] hover:translate-y-[-2px] active:translate-y-0 transition-all font-bold"
                        >
                          {editingId ? "Salvar Alterações" : "Cadastrar Fornecedor"}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                        Fornecedores Cadastrados
                      </span>
                      <div className="space-y-3">
                        {filteredFornecedores.map((f) => (
                          <div
                            key={f.id}
                            className="bg-white border border-gray-100 rounded-2xl p-6 flex items-center justify-between group hover:shadow-md transition-all"
                          >
                            <div className="space-y-1">
                              <h4 className="font-black text-gray-900 uppercase text-sm tracking-tight">
                                {f.empresa}
                              </h4>
                              <div className="flex flex-wrap items-center gap-4 text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                <span>CNPJ: {f.cnpj}</span>
                                <a
                                  href={formatWhatsAppUrl(f.telefone)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="hover:text-purple-600 transition-colors"
                                >
                                  EMPRESA: {f.telefone}
                                </a>
                                <a
                                  href={formatWhatsAppUrl(f.telVendedor || "")}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="hover:text-purple-600 transition-colors"
                                >
                                  VENDEDOR: {f.telVendedor || "N/A"}
                                </a>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenEditSupplier(f);
                                }}
                                className="flex items-center gap-2 bg-[#fbbd23] text-white px-5 py-2 rounded-xl font-black text-[11px] uppercase tracking-widest hover:bg-[#ebae20] transition-all"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                Editar
                              </button>
                              <button
                                onClick={() =>
                                  setFornecedores(
                                    fornecedores.filter(
                                      (item) => item.id !== f.id,
                                    ),
                                  )
                                }
                                className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-all border border-gray-100"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {activeTab === "clientes" && (
                <button
                  onClick={handleSaveClient}
                  className="w-full bg-[#5a45ff] text-white py-5 rounded-[1.5rem] font-black text-lg shadow-xl shadow-[#5a45ff]/20 hover:bg-[#4a35ff] hover:translate-y-[-2px] active:translate-y-0 transition-all uppercase"
                >
                  {editingId ? "Salvar Alterações" : "Cadastrar Cliente"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Modal Histórico do Cliente */}
      <AnimatePresence>
        {isHistoryOpen && selectedClientForHistory && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[3rem] w-full max-w-2xl max-h-[85vh] shadow-2xl border border-gray-100 overflow-hidden flex flex-col"
            >
              <div className="p-8 pb-4 flex items-center justify-between sticky top-0 bg-white z-10">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-[#5a45ff] font-black text-lg">
                    {getInitials(selectedClientForHistory.nome)}
                  </div>
                  <div className="flex flex-col">
                    <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                      {selectedClientForHistory.nome}
                    </h2>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest leading-none mt-1">
                      Histórico de Movimentações
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsHistoryOpen(false)}
                  className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-8 py-4 custom-scrollbar space-y-6">
                {/* Perfil Rápido */}
                <div className="grid grid-cols-2 gap-4 bg-[#f8fafc] p-4 rounded-2xl border border-gray-100">
                  <div>
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">
                      Telefone
                    </p>
                    <p className="text-sm font-bold text-gray-700">
                      {selectedClientForHistory.telefone}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">
                      Dívida Atual
                    </p>
                    <p className="text-sm font-black text-rose-500">
                      {formatCurrency(
                        selectedClientForHistory.dividaAtual || 0,
                      )}
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <p className="text-[11px] font-black text-gray-900 uppercase tracking-widest border-b border-gray-50 pb-2">
                    Linha do Tempo
                  </p>

                  {clientHistory.length > 0 ? (
                    <div className="space-y-3">
                      {clientHistory.map((item) => (
                        <div
                          key={item.id}
                          className="bg-white border border-gray-100 rounded-2xl p-5 hover:border-[#5a45ff]/20 transition-all group shadow-sm"
                        >
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <div
                                className={`p-2 rounded-xl ${item.type === "Compra" ? "bg-indigo-50 text-[#5a45ff]" : "bg-green-50 text-green-600"}`}
                              >
                                {item.type === "Compra" ? (
                                  <ShoppingCart className="w-4 h-4" />
                                ) : (
                                  <CreditCard className="w-4 h-4" />
                                )}
                              </div>
                              <div>
                                <p className="text-sm font-black text-gray-900 uppercase tracking-tight">
                                  {item.type}
                                </p>
                                <p className="text-[10px] text-gray-400 font-bold flex items-center gap-1 uppercase">
                                  <Calendar className="w-3 h-3" />{" "}
                                  {new Date(item.date).toLocaleDateString(
                                    "pt-BR",
                                  )}
                                </p>
                              </div>
                            </div>
                            <p
                              className={`text-sm font-black ${item.type === "Compra" ? "text-gray-900" : "text-green-600"}`}
                            >
                              {item.type === "Compra" ? "" : "+ "}{" "}
                              {formatCurrency(item.amount)}
                            </p>
                          </div>

                          {item.items && (
                            <div className="bg-[#f8fafc] p-3 rounded-xl border border-gray-50 mt-2">
                              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 flex items-center gap-1">
                                <Package className="w-3 h-3" /> Itens Comprados
                              </p>
                              <p className="text-xs text-gray-600 leading-relaxed italic">
                                {item.items}
                              </p>
                            </div>
                          )}

                          {item.paymentMethod && (
                            <div className="mt-2 flex items-center gap-2">
                              <span
                                className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                                  item.paymentMethod === "a_receber"
                                    ? "bg-rose-50 text-rose-600"
                                    : "bg-indigo-50 text-[#5a45ff]"
                                }`}
                              >
                                {item.paymentMethod === "a_receber"
                                  ? "Venda Fiado"
                                  : item.paymentMethod.toUpperCase()}
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-10 space-y-3">
                      <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto">
                        <History className="w-8 h-8 text-gray-200" />
                      </div>
                      <p className="text-gray-400 text-sm italic">
                        Nenhum histórico encontrado para este cliente.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-8 pt-4 border-t border-gray-50 flex justify-end">
                <button
                  onClick={() => setIsHistoryOpen(false)}
                  className="px-8 py-3 bg-gray-900 text-white rounded-2xl font-black text-sm hover:translate-y-[-2px] active:scale-95 transition-all shadow-lg shadow-gray-200"
                >
                  FECHAR HISTÓRICO
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
