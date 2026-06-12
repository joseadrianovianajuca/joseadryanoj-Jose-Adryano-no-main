import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Sparkles,
  ShoppingBag,
  Loader2,
  Barcode,
  Receipt,
  Wallet,
  Banknote,
  FileText,
  CheckCircle2,
  Percent,
  ArrowLeft,
  Printer,
  Users,
  Mail,
  PhoneIcon,
  Save,
  History as HistoryIcon,
  X,
  ChevronDown,
  Calculator,
  FileSearch,
  ArrowRight,
  CalendarDays,
  FileDown,
  AlertTriangle,
  BarChart2,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Product, CartItem, MOCK_PRODUCTS } from "../types";
import { getProductSuggestions } from "../services/ai";
import { GoogleGenAI } from "../utils/gemini";
import { useNotifications } from "./NotificationProvider";
import { logAuditAction } from "../utils/audit";
import { getExpirationStatus } from "../utils/expiration";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface Quote {
  id: string;
  date: string;
  validUntil: string;
  items: CartItem[];
  total: number;
  clientId?: string;
  clientName?: string;
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const ProductCard = React.memo(
  ({
    product,
    addToCart,
  }: {
    product: Product;
    addToCart: (product: Product) => void;
  }) => {
    const expStatus = getExpirationStatus(product.expiryDate);
    return (
      <button
        onClick={() => addToCart(product)}
        disabled={product.stock <= 0}
        className={`bg-white p-4 rounded-xl border border-gray-200 shadow-sm hover:border-cyan-500 hover:shadow-md transition-all text-left flex flex-col h-full group ${product.stock <= 0 ? "opacity-60 grayscale cursor-not-allowed" : ""}`}
      >
        <div className="w-full aspect-square bg-gray-100 rounded-lg mb-3 overflow-hidden relative">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-400">
              Sem Imagem
            </div>
          )}
          {expStatus && (
            <div className="absolute top-2 left-2 pointer-events-none">
              <span className={`px-2 py-1 flex items-center text-[9px] font-black uppercase tracking-widest shadow-sm rounded-md border backdrop-blur text-left ${expStatus.colorClass}`}>
                {expStatus.text}
              </span>
            </div>
          )}
        </div>
        <div className="flex-1">
          <span className="text-[10px] font-bold text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded-md mb-2 inline-block uppercase tracking-wider">
            {product.category}
          </span>
          <h3 className="font-bold text-gray-900 leading-tight mb-1 group-hover:text-cyan-600 transition-colors line-clamp-2 min-h-[2.5rem] text-[13px] uppercase">
            {product.name}
          </h3>
          <div className="flex items-center gap-1 text-[10px] text-gray-400 font-mono mb-4">
            <Barcode className="w-3 h-3" /> {product.barcode}
          </div>

          <div className="flex justify-between items-end pt-3 border-t border-gray-50">
            <div className="space-y-0.5">
              <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                Preço
              </p>
              <p className="text-lg font-black text-gray-900 leading-none">
                R$ {product.price.toFixed(2).replace(".", ",")}
              </p>
            </div>
            <div className="text-right space-y-0.5">
              <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                Estoque
              </p>
              <p
                className={`text-lg font-black leading-none flex items-baseline justify-end gap-0.5 ${
                  product.stock <= 0
                    ? "text-rose-500"
                    : product.stock < 10
                      ? "text-amber-500"
                      : "text-gray-900"
                }`}
              >
                {product.stock}{" "}
                <span className="text-[10px] font-medium text-gray-400">
                  un
                </span>
              </p>
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-center w-full bg-gray-50 py-2 rounded-xl group-hover:bg-cyan-50 group-hover:text-cyan-600 text-gray-400 transition-colors font-bold text-xs gap-2">
          <Plus className="w-4 h-4" />
          Adicionar
        </div>
      </button>
    );
  },
);

const CartItemRow = React.memo(
  ({
    item,
    currentStock,
    isExceedingStock,
    updateQuantity,
    removeFromCart,
  }: {
    item: CartItem;
    currentStock: number;
    isExceedingStock: boolean;
    updateQuantity: (id: string, delta: number) => void;
    removeFromCart: (id: string) => void;
  }) => {
    const expStatus = getExpirationStatus(item.expiryDate);
    return (
      <div
        className={`flex items-center gap-4 bg-gray-50 p-3 rounded-xl transition-all ${isExceedingStock ? "border-2 border-red-500 shadow-[0_0_12px_rgba(239,68,68,0.5)] animate-pulse" : "border border-gray-100"}`}
      >
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.name}
            className="w-12 h-12 object-cover rounded-md"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-12 h-12 bg-gray-200 rounded-md"></div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-medium text-gray-900 truncate">
              {item.name}
            </h4>
            {expStatus && (
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border truncate whitespace-nowrap ${expStatus.colorClass}`}>
                {expStatus.text}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            R$ {item.price.toFixed(2)} un
          </p>
          {isExceedingStock && (
            <p className="text-[10px] text-red-600 font-bold mt-1 uppercase tracking-wider">
              Estoque insuficiente: restam {currentStock}
            </p>
          )}
        </div>

        <div
          className={`flex items-center gap-2 bg-white rounded-lg border p-1 ${isExceedingStock ? "border-red-200" : "border-gray-200"}`}
        >
          <button
            onClick={() => updateQuantity(item.id, -1)}
            className="p-1 hover:bg-gray-100 rounded text-gray-500"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span
            className={`text-sm font-medium w-6 text-center ${isExceedingStock ? "text-red-600 font-black" : ""}`}
          >
            {item.quantity}
          </span>
          <button
            onClick={() => updateQuantity(item.id, 1)}
            disabled={item.quantity >= currentStock}
            className={`p-1 rounded text-gray-500 transition-colors ${item.quantity >= currentStock ? "opacity-30 cursor-not-allowed" : "hover:bg-gray-100"}`}
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        <div className="text-right min-w-[4.5rem]">
          <p className="text-sm font-bold text-gray-900">
            R$ {(item.price * item.quantity).toFixed(2)}
          </p>
        </div>

        <button
          onClick={() => removeFromCart(item.id)}
          className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    );
  },
);

interface POSProps {
  setActiveTab?: (tab: string) => void;
}

export function POS({ setActiveTab }: POSProps) {
  const { addNotification } = useNotifications();
  const knownStockInfo = useRef<Record<string, number>>({});
  const [lowStockAlerts, setLowStockAlerts] = useState<Product[]>([]);

  useEffect(() => {
    // Carregamento inicial: preenche o conhecimento do estoque para não alertar logo de cara tudo que já está baixo
    const initStockInfo = async () => {
      try {
        const { getProductsDb } = await import("../utils/db");
        const products: Product[] = await getProductsDb();
        if (products.length > 0) {
          products.forEach((p) => {
            knownStockInfo.current[p.id] = p.stock || 0;
          });
        }
      } catch (e) {}
    };
    initStockInfo();

    const playAlertSound = () => {
      try {
        const AudioContext =
          window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContext) {
          const audioCtx = new AudioContext();
          const playBeep = (
            freq: number,
            timeOffset: number,
            duration: number,
          ) => {
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            oscillator.type = "sawtooth";
            oscillator.frequency.setValueAtTime(
              freq,
              audioCtx.currentTime + timeOffset,
            );
            gainNode.gain.setValueAtTime(0, audioCtx.currentTime + timeOffset);
            gainNode.gain.linearRampToValueAtTime(
              0.3,
              audioCtx.currentTime + timeOffset + duration * 0.1,
            );
            gainNode.gain.linearRampToValueAtTime(
              0,
              audioCtx.currentTime + timeOffset + duration,
            );
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            oscillator.start(audioCtx.currentTime + timeOffset);
            oscillator.stop(audioCtx.currentTime + timeOffset + duration);
          };
          playBeep(800, 0, 0.2);
          playBeep(600, 0.2, 0.2);
          playBeep(800, 0.4, 0.2);
          playBeep(600, 0.6, 0.4);
        }
      } catch (err) {
        console.log("Falha ao tocar alerta sonoro", err);
      }
    };

    const checkStock = async () => {
      try {
        const { getProductsDb } = await import("../utils/db");
        const products: Product[] = await getProductsDb();
        if (products.length > 0) {
          const newAlerts: Product[] = [];

          products.forEach((p) => {
            const min = p.minStock !== undefined ? p.minStock : 5; // Padrão se não informado
            const prevStock = knownStockInfo.current[p.id];

            // Alerta apenas quando o estoque cai do nível seguro para o mínimo ou abaixo
            if (prevStock !== undefined && prevStock > min && p.stock <= min) {
              newAlerts.push(p);
            }

            knownStockInfo.current[p.id] = p.stock; // atualiza estado rastreado
          });

          if (newAlerts.length > 0) {
            setLowStockAlerts((prev) => {
              const existingIds = prev.map((a) => a.id);
              const uniques = newAlerts.filter(
                (a) => !existingIds.includes(a.id),
              );
              return [...prev, ...uniques];
            });

            playAlertSound();
          }
        }
      } catch (e) {}
    };

    const interval = setInterval(checkStock, 80000); // Polling a cada 80s

    // Configura o serviço de monitoramento exposto globalmente para ser chamado pela UI
    (window as any).triggerStockAlert = (product: Product) => {
      setLowStockAlerts((prev) => {
        if (!prev.find((p) => p.id === product.id)) {
          playAlertSound();
          return [...prev, product];
        }
        return prev;
      });
    };

    return () => {
      clearInterval(interval);
      delete (window as any).triggerStockAlert;
    };
  }, []);

  const [searchTerm, setSearchTerm] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [savedCarts, setSavedCarts] = useState<
    { id: string; date: string; items: CartItem[]; total: number }[]
  >(() => {
    const saved = localStorage.getItem("db_pos_saved_carts");
    return saved ? JSON.parse(saved) : [];
  });
  const [quotes, setQuotes] = useState<Quote[]>(() => {
    const saved = localStorage.getItem("db_pos_quotes");
    return saved ? JSON.parse(saved) : [];
  });
  const [isSavedCartsModalOpen, setIsSavedCartsModalOpen] = useState(false);
  const [isQuotesModalOpen, setIsQuotesModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [salesHistory, setSalesHistory] = useState<any[]>([]);

  useEffect(() => {
    if (isHistoryModalOpen) {
      const savedSalesStr = localStorage.getItem("db_sales");
      if (savedSalesStr) {
        setSalesHistory(
          JSON.parse(savedSalesStr).sort(
            (a: any, b: any) =>
              new Date(b.date).getTime() - new Date(a.date).getTime(),
          ),
        );
      }
    }
  }, [isHistoryModalOpen]);

  const getPaymentMethodLabel = (method: string) => {
    switch (method) {
      case "dinheiro": return "Dinheiro";
      case "pix": return "PIX";
      case "debito": return "Cartão de Débito";
      case "credito": return "Cartão de Crédito";
      case "a_receber": return "A Receber (Fiado)";
      default: return method;
    }
  };

  const reprintReceiptPDF = (sale: any, format: "thermal" | "a4" = "a4") => {
    const isThermal = format === "thermal";
    const doc = isThermal
      ? new jsPDF({ unit: "mm", format: [80, 200] })
      : new jsPDF();

    const margin = isThermal ? 5 : 14;
    let currY = margin + 5;

    doc.setFontSize(isThermal ? 10 : 12);
    doc.setFont("helvetica", "bold");
    doc.text("FERRAGISTA JUCA", margin, currY);
    currY += isThermal ? 5 : 7;

    doc.setFontSize(isThermal ? 7 : 9);
    doc.setFont("helvetica", "normal");
    doc.text("CNPJ: 31.951.565/0001-88", margin, currY);
    currY += isThermal ? 4 : 5;
    doc.text("RUA PILADE BAIOCCHI QD 34 LT45, SN", margin, currY);
    currY += isThermal ? 4 : 5;
    doc.text("VEIGA JARDIM AP DE GOIANIA", margin, currY);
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

    const clientsLocal = JSON.parse(localStorage.getItem("db_clients") || "[]");
    const clientData = clientsLocal.find(
      (c: any) => c.id.toString() === sale.clientId?.toString(),
    );
    const clientName = clientData ? clientData.name : "Consumidor Final";

    doc.setFontSize(isThermal ? 8 : 11);
    doc.setFont("helvetica", "normal");
    doc.text(`Venda ID: #${sale.id}`, margin, currY);
    currY += isThermal ? 4 : 6;
    doc.text(`Cliente: ${clientName}`, margin, currY);
    currY += isThermal ? 4 : 6;
    doc.text(`Data: ${new Date(sale.date).toLocaleString("pt-BR")}`, margin, currY);
    currY += isThermal ? 6 : 10;

    autoTable(doc, {
      startY: currY,
      margin: { left: margin, right: margin },
      head: [["Qtd", "Produto", "Preço", "Total"]],
      body: (sale.itemsList || []).map((item: any) => [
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
    doc.text(`TOTAL: R$ ${sale.total.toFixed(2).replace(".", ",")}`, margin, finalY);

    if (sale.paymentMethod === "a_receber") {
      doc.setFontSize(isThermal ? 6 : 9);
      doc.setTextColor(220, 50, 50);
      doc.text("ESTA VENDA FOI REALIZADA COMO CONTA A RECEBER (FIADO).", margin, finalY + (isThermal ? 6 : 10));
    }

    doc.setFontSize(isThermal ? 5 : 8);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(100);
    doc.text("Controle Interno - Não é Documento Fiscal. Obrigado!", margin, finalY + (isThermal ? 12 : 18));

    doc.save(`${isThermal ? "termica" : "a4"}-venda-${sale.id}.pdf`);
    addNotification({
      title: "PDF Gerado",
      message: `Comprovante ${isThermal ? "Térmico" : "A4"} #${sale.id} gerado com sucesso.`,
      type: "success",
    });
  };

  const [isDailyReportModalOpen, setIsDailyReportModalOpen] = useState(false);
  const [dailySalesData, setDailySalesData] = useState<{
    totalValue: number;
    operationsCount: number;
    ticketMedio: number;
    paymentMethods: {
      dinheiro: number;
      pix: number;
      debito: number;
      credito: number;
      creditoParcelado: number;
      aReceber: number;
    };
    productsData: {
      id: string;
      name: string;
      quantity: number;
      price: number;
      total: number;
    }[];
  } | null>(null);

  const generateDailyReport = () => {
    try {
      const today = new Date().toDateString();
      const savedSalesStr = localStorage.getItem("db_sales");
      let todaySales: any[] = [];
      if (savedSalesStr) {
        const sales = JSON.parse(savedSalesStr);
        todaySales = sales.filter(
          (s: any) => new Date(s.date).toDateString() === today,
        );
      }

      let totalValue = 0;
      let operationsCount = todaySales.length;
      let ticketMedio = 0;
      let paymentMethods = {
        dinheiro: 0,
        pix: 0,
        debito: 0,
        credito: 0,
        creditoParcelado: 0,
        aReceber: 0,
      };

      const productMap: Record<
        string,
        {
          id: string;
          name: string;
          quantity: number;
          price: number;
          total: number;
        }
      > = {};

      todaySales.forEach((sale) => {
        totalValue += sale.total;
        if (sale.paymentMethod === "cash")
          paymentMethods.dinheiro += sale.total;
        if (sale.paymentMethod === "pix") paymentMethods.pix += sale.total;
        if (sale.paymentMethod === "debit") paymentMethods.debito += sale.total;
        if (sale.paymentMethod === "credit" && sale.installments === 1)
          paymentMethods.credito += sale.total;
        if (sale.paymentMethod === "credit" && sale.installments > 1)
          paymentMethods.creditoParcelado += sale.total;
        if (sale.paymentMethod === "a_receber")
          paymentMethods.aReceber += sale.total;

        if (sale.itemsList) {
          sale.itemsList.forEach((item: any) => {
            if (!productMap[item.id]) {
              productMap[item.id] = {
                id: item.id,
                name: item.name,
                quantity: 0,
                price: item.price,
                total: 0,
              };
            }
            productMap[item.id].quantity += item.quantity;
            productMap[item.id].total += item.total;
          });
        }
      });

      if (operationsCount > 0) {
        ticketMedio = totalValue / operationsCount;
      }

      setDailySalesData({
        totalValue,
        operationsCount,
        ticketMedio,
        paymentMethods,
        productsData: Object.values(productMap),
      });
      setIsDailyReportModalOpen(true);
    } catch (e) {
      console.error(e);
    }
  };

  const [isCreateQuoteModalOpen, setIsCreateQuoteModalOpen] = useState(false);
  const [quoteValidityDays, setQuoteValidityDays] = useState(7);
  const [quoteClientName, setQuoteClientName] = useState("");
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isSearchingAI, setIsSearchingAI] = useState(false);
  const [isShowingAiResults, setIsShowingAiResults] = useState(false);

  // Load products from localStorage or defaults
  const [productsList, setProductsList] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);

  useEffect(() => {
    import("../utils/db").then(({ getProductsDb }) => {
      getProductsDb().then((saved) => {
        const p = saved.length > 0 ? saved : MOCK_PRODUCTS;
        setProductsList(p);
        setFilteredProducts(p);
      });
    });
  }, []);

  // Monitora interações no carrinho em tempo real para o PDV
  useEffect(() => {
    cart.forEach((item) => {
      const p = productsList.find((prod) => prod.id === item.id);
      if (p) {
        const min = p.minStock !== undefined ? p.minStock : 5;
        const projectedStock = p.stock - item.quantity;
        // Se acabou de atingir o minimo no carrinho e ainda não tem alerta
        if (projectedStock === min && p.stock > min) {
          if ((window as any).triggerStockAlert) {
            (window as any).triggerStockAlert({ ...p, stock: projectedStock });
          }
        }
      }
    });
  }, [cart, productsList]);

  // Checkout State
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  // Payment Method state needs update: 'pix' | 'credit' | 'debit' | 'cash' | 'a_receber'
  const [paymentMethod, setPaymentMethod] = useState<
    "pix" | "credit" | "debit" | "cash" | "a_receber"
  >("credit");
  const [installments, setInstallments] = useState<number>(1);
  const [selectedClient, setSelectedClient] = useState("");

  const defaultClients = [
    {
      id: 1,
      name: "Construtora Silva",
      phone: "(62) 99999-1111",
      email: "contato@silva.com",
      debt: 3500.0,
    },
    {
      id: 2,
      name: "João Obras (Mestre de Obras)",
      phone: "(62) 99999-2222",
      email: "joao@obras.com",
      debt: 450.0,
    },
    {
      id: 3,
      name: "Encanador Zé",
      phone: "(62) 99999-3333",
      email: "ze@encanador.com",
      debt: 0.0,
    },
  ];

  const [registeredClients, setRegisteredClients] = useState<any[]>(() => {
    const saved = localStorage.getItem("db_clientes");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed.map((c: any) => ({
          id: c.id,
          name: c.nome,
          phone: c.telefone || "",
          email: c.email || "",
          debt: c.dividaAtual || 0,
        }));
      } catch (e) {
        return defaultClients;
      }
    }
    return defaultClients;
  });
  const [discountType, setDiscountType] = useState<
    "none" | "value" | "percentage"
  >("none");
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [issueInvoice, setIssueInvoice] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);
  const [aiPaymentSuggestion, setAiPaymentSuggestion] = useState<string | null>(
    null,
  );
  const [isLoadingAISuggestion, setIsLoadingAISuggestion] = useState(false);

  const handleBarcodeSearch = (code: string) => {
    const exactMatch = productsList.find((p) => p.barcode === code);
    if (exactMatch) {
      addToCart(exactMatch);
      setSearchTerm("");
      return true;
    }
    return false;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && searchTerm) {
      handleBarcodeSearch(searchTerm);
    }
  };

  // Implementação de busca fuzzy: ignora acentos e caracteres especiais
  const normalizeStr = (str: string) =>
    str
      ? str
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
      : "";

  // Memoized normalized list instead of running normalize and regex inside the loop
  const normalizedProductsList = useMemo(() => {
    return productsList.map((p) => ({
      ...p,
      _normName: normalizeStr(p.name),
      _normBarcode: normalizeStr(p.barcode),
      _normId: normalizeStr(p.id),
      _normCategory: normalizeStr(p.category),
      _normInternalCode: p.internalCode ? normalizeStr(p.internalCode) : "",
    }));
  }, [productsList]);

  useEffect(() => {
    if (!searchTerm) {
      setFilteredProducts(productsList);
      setIsShowingAiResults(false);
      return;
    }

    const timer = setTimeout(() => {
      const normalizedSearch = normalizeStr(searchTerm);
      const searchTerms = normalizedSearch.split(/\s+/).filter(Boolean);

      // Local Search (Fast & Fuzzy) - Uses pre-normalized strings
      const localResults = normalizedProductsList.filter((p) => {
        return searchTerms.every((term) =>
          p._normName.includes(term) ||
          p._normBarcode.includes(term) ||
          p._normId.includes(term) ||
          p._normCategory.includes(term) ||
          p._normInternalCode.includes(term) ||
          (term.startsWith("torn") && p._normName.includes("torneira")) ||
          (term.startsWith("cem") && p._normName.includes("cimento")) ||
          (term.startsWith("tub") && p._normName.includes("tubo")) ||
          (term.startsWith("arg") && p._normName.includes("argamassa")) ||
          (term.startsWith("con") && p._normName.includes("conex")) ||
          (term.startsWith("par") && p._normName.includes("parafuso"))
        );
      }).sort((a, b) => {
        const aStartsWithFull = a._normName.startsWith(normalizedSearch);
        const bStartsWithFull = b._normName.startsWith(normalizedSearch);

        if (aStartsWithFull && !bStartsWithFull) return -1;
        if (!aStartsWithFull && bStartsWithFull) return 1;

        // Check if any word starts with the first search term
        const firstTerm = searchTerms[0] || "";
        const aWordStartsWith = a._normName.split(" ").some(word => word.startsWith(firstTerm));
        const bWordStartsWith = b._normName.split(" ").some(word => word.startsWith(firstTerm));

        if (aWordStartsWith && !bWordStartsWith) return -1;
        if (!aWordStartsWith && bWordStartsWith) return 1;

        // Default alphabetical sort for tie-breaker
        return a._normName.localeCompare(b._normName);
      });

      // Map back to original products list
      // It's faster to map by ID using a lookup table or just return the items with omitted properties.
      // But since TS typing only requires Product interface, stripping the extra fields using destructuring is O(1).
      const originalResults = localResults.map(
        ({
          _normName,
          _normBarcode,
          _normId,
          _normCategory,
          _normInternalCode,
          ...product
        }) => product as Product,
      );

      setFilteredProducts(originalResults);
      setIsShowingAiResults(false);
    }, 150);

    return () => clearTimeout(timer);
  }, [searchTerm, normalizedProductsList, productsList]);

  const addToCart = useCallback(
    (product: Product) => {
      setCart((prevCart) => {
        const existing = prevCart.find((item) => item.id === product.id);
        const currentQty = existing ? existing.quantity : 0;

        if (currentQty + 1 > product.stock) {
          addNotification({
            title: "Estoque Insuficiente",
            message: `A quantidade de ${product.name} não pode exceder o estoque disponível (${product.stock} unidades).`,
            type: "warning",
          });
          return prevCart;
        }

        if (existing) {
          return prevCart.map((item) =>
            item.id === product.id
              ? { ...item, quantity: item.quantity + 1 }
              : item,
          );
        } else {
          return [...prevCart, { ...product, quantity: 1 }];
        }
      });
    },
    [addNotification],
  );

  const updateQuantity = useCallback(
    (id: string, delta: number) => {
      setCart((prevCart) => {
        const item = prevCart.find((i) => i.id === id);
        if (!item) return prevCart;

        const newQuantity = item.quantity + delta;

        if (delta > 0 && newQuantity > item.stock) {
          addNotification({
            title: "Estoque Insuficiente",
            message: `A quantidade de ${item.name} não pode exceder o estoque disponível (${item.stock} unidades).`,
            type: "warning",
          });
          return prevCart;
        }

        if (newQuantity < 1) return prevCart;

        return prevCart.map((item) =>
          item.id === id ? { ...item, quantity: newQuantity } : item,
        );
      });
    },
    [addNotification],
  );

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    localStorage.setItem("db_pos_saved_carts", JSON.stringify(savedCarts));
  }, [savedCarts]);

  useEffect(() => {
    localStorage.setItem("db_pos_quotes", JSON.stringify(quotes));
  }, [quotes]);

  const handleSaveCart = () => {
    if (cart.length === 0) return;

    const newSavedCart = {
      id: Math.random().toString(36).substr(2, 9),
      date: new Date().toLocaleString("pt-BR"),
      items: [...cart],
      total: cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    };

    setSavedCarts((prev) => [newSavedCart, ...prev]);
    setCart([]);
    addNotification({
      title: "Carrinho Salvo",
      message: `Carrinho com ${newSavedCart.items.length} itens foi salvo com sucesso.`,
      type: "success",
    });
  };

  const handleLoadCart = (savedCart: { id: string; items: CartItem[] }) => {
    setCart(savedCart.items);
    setSavedCarts((prev) => prev.filter((c) => c.id !== savedCart.id));
    setIsSavedCartsModalOpen(false);
  };

  const handleDeleteSavedCart = (id: string) => {
    setSavedCarts((prev) => prev.filter((c) => c.id !== id));
    logAuditAction(
      "Exclusão de Carrinho Salvo",
      `Carrinho Salvo #${id} foi excluído.`,
    );
  };

  const subtotal = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  const discountAmount =
    discountType === "value"
      ? discountValue
      : discountType === "percentage"
        ? subtotal * (discountValue / 100)
        : 0;

  const baseTotal = Math.max(0, subtotal - discountAmount);

  const installmentFee = React.useMemo(() => {
    if (paymentMethod === "credit" && installments >= 2) {
      try {
        const savedRatesStr = localStorage.getItem("db_card_rates");
        if (savedRatesStr) {
          const savedRates = JSON.parse(savedRatesStr);
          if (
            savedRates &&
            savedRates.credit &&
            savedRates.credit.length >= installments
          ) {
            const rate = savedRates.credit[installments - 1] || 0;
            return baseTotal * (rate / 100);
          }
        }
      } catch (e) {}
    }
    return 0;
  }, [paymentMethod, installments, baseTotal]);

  const total = Math.max(0, baseTotal + installmentFee);
  const changeAmount =
    paymentMethod === "cash" ? Math.max(0, amountPaid - total) : 0;

  useEffect(() => {
    const getAISuggestion = async () => {
      if (isCheckoutModalOpen && total > 0) {
        setIsLoadingAISuggestion(true);
        try {
          const prompt = `
            Você é um assistente financeiro especializado em varejo de materiais de construção.
            O cliente está finalizando uma compra de R$ ${total.toFixed(2)}.
            Sugira o melhor método de pagamento ou planos de parcelamento (com ou sem juros) para incentivar a venda e manter o fluxo de caixa saudável.
            Responda de forma curta e direta (máximo 3 frases).
            Considere:
            - Pix para descontos à vista.
            - Cartão para parcelamentos em até 10x (até 3x sem juros).
            - Fiado (A Receber) apenas para clientes recorrentes de confiança.
          `;

          const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
          });

          setAiPaymentSuggestion(response.text || "Sugestão não disponível.");
        } catch (error: any) {
          if (
            error?.status === 429 ||
            error?.status === 503 ||
            error?.message?.includes("quota") ||
            error?.message?.includes("JSON") ||
            error?.message?.includes("High demand")
          ) {
            setAiPaymentSuggestion(
              "Serviço de IA temporariamente indisponível.",
            );
          } else {
            console.error("AI Payment Suggestion error:", error);
            setAiPaymentSuggestion(null);
          }
        } finally {
          setIsLoadingAISuggestion(false);
        }
      } else {
        setAiPaymentSuggestion(null);
      }
    };

    getAISuggestion();
  }, [isCheckoutModalOpen, total]);

  useEffect(() => {
    const fetchSuggestions = async () => {
      if (cart.length > 0) {
        setIsSuggesting(true);
        const sugs = await getProductSuggestions(cart, MOCK_PRODUCTS);
        setSuggestions(sugs);
        setIsSuggesting(false);
      } else {
        setSuggestions([]);
      }
    };

    const timeoutId = setTimeout(fetchSuggestions, 1000);
    return () => clearTimeout(timeoutId);
  }, [cart]);

  const [receiptType, setReceiptType] = useState<"thermal" | "a4" | null>(null);

  const handleCheckout = () => {
    if (paymentMethod === "a_receber" && !selectedClient) {
      addNotification({
        title: "Cliente Obrigatório",
        message:
          "Para vendas fiado (A Receber), é obrigatório selecionar um cliente cadastrado.",
        type: "alert",
      });
      return;
    }

    setIsProcessing(true);

    // Calcular o total final (considerando que state total está disponível via useMemo ou similar)
    // No POS.tsx o total já é calculado no corpo do componente

    // Simulate API call and save to localStorage
    setTimeout(() => {
      const savedSales = JSON.parse(localStorage.getItem("db_sales") || "[]");
      const newSale = {
        id: Math.random().toString(36).substr(2, 9),
        date: new Date().toISOString(),
        total: total,
        paymentMethod,
        installments: paymentMethod === "credit" ? installments : 1,
        items: cart.length,
        itemsList: cart.map((item) => ({
          id: item.id,
          name: item.name,
          quantity: item.quantity,
          price: item.price,
          cost: item.cost || 0,
          location: item.location || "N/A",
          total: item.price * item.quantity,
        })),
        clientId: selectedClient || null,
      };

      localStorage.setItem(
        "db_sales",
        JSON.stringify([newSale, ...savedSales]),
      );

      logAuditAction(
        "Nova Venda",
        `Venda #${newSale.id} realizada no valor de R$ ${total.toFixed(2)} (${paymentMethod}).`,
      );

      addNotification({
        title: "Venda Realizada",
        message: `Venda no valor de R$ ${total.toFixed(2)} finalizada com sucesso.`,
        type: "success",
      });

      // Se for venda "A Receber", atualizar a dívida do cliente
      if (paymentMethod === "a_receber" && selectedClient) {
        const savedClients = JSON.parse(
          localStorage.getItem("db_registered_clients") || "[]",
        );
        let updatedRegistered = false;

        const updatedClients = savedClients.map((c: any) => {
          if (c.id.toString() === selectedClient.toString()) {
            updatedRegistered = true;
            return {
              ...c,
              debt: (c.debt || 0) + total,
              sales: [
                ...(c.sales || []),
                {
                  id: newSale.id,
                  date: new Date().toLocaleDateString("pt-BR"),
                  value: total,
                  items: cart
                    .map(
                      (item) =>
                        `${item.name}${item.location ? ` (${item.location})` : ""}`,
                    )
                    .join(", "),
                },
              ],
            };
          }
          return c;
        });

        // Fetch from db_clientes to get the name, etc. if not in db_registered_clients
        const dbCl = JSON.parse(localStorage.getItem("db_clientes") || "[]");
        if (!updatedRegistered) {
          const theClient = dbCl.find(
            (c: any) => c.id.toString() === selectedClient.toString(),
          );
          if (theClient) {
            updatedClients.push({
              id: theClient.id,
              name: theClient.nome || "Cliente Desconhecido",
              cnpj: theClient.documento || "",
              phone: theClient.telefone || "",
              debt: total,
              sales: [
                {
                  id: newSale.id,
                  date: new Date().toLocaleDateString("pt-BR"),
                  value: total,
                  items: cart
                    .map(
                      (item) =>
                        `${item.name}${item.location ? ` (${item.location})` : ""}`,
                    )
                    .join(", "),
                },
              ],
              payments: [],
            });
          }
        }
        localStorage.setItem(
          "db_registered_clients",
          JSON.stringify(updatedClients),
        );

        // Sync back to db_clientes
        const updatedDbCl = dbCl.map((c: any) => {
          if (c.id.toString() === selectedClient.toString()) {
            return { ...c, dividaAtual: (c.dividaAtual || 0) + total };
          }
          return c;
        });
        localStorage.setItem("db_clientes", JSON.stringify(updatedDbCl));
      }

      // Atualizar o estoque
      const updateStockDb = async () => {
        const { getProductsDb, saveProductsDb } = await import("../utils/db");
        const savedProducts = await getProductsDb();
        if (savedProducts.length > 0) {
          const updatedProducts = savedProducts.map((p: any) => {
            const cartItem = cart.find((item) => item.id === p.id);
            if (cartItem) {
              return {
                ...p,
                stock: Math.max(0, (p.stock || 0) - cartItem.quantity),
              };
            }
            return p;
          });
          await saveProductsDb(updatedProducts);
          setProductsList(updatedProducts);
        }
      };

      updateStockDb().then(() => {
        setIsProcessing(false);
        setCheckoutSuccess(true);
      });
    }, 1500);
  };

  const handleNewSale = () => {
    setCheckoutSuccess(false);
    setIsCheckoutModalOpen(false);
    setCart([]);
    setDiscountType("none");
    setDiscountValue(0);
    setAmountPaid(0);
    setIssueInvoice(false);
  };

  const generateSalePDF = (
    type: "thermal" | "a4",
    action: "print" | "download" = "download",
  ) => {
    const isThermal = type === "thermal";
    const doc = isThermal
      ? new jsPDF({ unit: "mm", format: [80, 200] })
      : new jsPDF();

    const clientData = registeredClients.find(
      (c) => c.id.toString() === selectedClient.toString(),
    );
    const clientName = clientData ? clientData.name : "Consumidor Final";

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

    doc.setFontSize(isThermal ? 8 : 10);
    doc.setFont("helvetica", "normal");
    doc.text(`Data: ${new Date().toLocaleString("pt-BR")}`, margin, currY);
    currY += isThermal ? 4 : 6;
    doc.text(`Cliente: ${clientName}`, margin, currY);
    currY += isThermal ? 4 : 6;
    doc.text(
      `Pagamento: ${paymentMethod === "a_receber" ? "FIADO / A RECEBER" : paymentMethod.toUpperCase()}`,
      margin,
      currY,
    );
    currY += isThermal ? 6 : 10;

    autoTable(doc, {
      startY: currY,
      margin: { left: margin, right: margin },
      head: [["Qtd", "Produto", "Preço", "Total"]],
      body: cart.map((item) => [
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
    doc.text(`TOTAL: R$ ${total.toFixed(2).replace(".", ",")}`, margin, finalY);

    if (paymentMethod === "credit" && installments > 1) {
      doc.setFontSize(isThermal ? 8 : 10);
      doc.setFont("helvetica", "normal");
      doc.text(
        `Parcelamento: ${installments}x de R$ ${(total / installments).toFixed(2).replace(".", ",")}`,
        margin,
        finalY + 6,
      );
    }

    doc.setFontSize(isThermal ? 6 : 8);
    doc.setFont("helvetica", "italic");
    doc.text(
      "Documento não fiscal. Obrigado pela preferência!",
      margin,
      finalY + (paymentMethod === "credit" && installments > 1 ? 14 : 8),
    );

    if (action === "print") {
      doc.autoPrint();
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      globalThis.open(url, "_blank");
    } else {
      doc.save(`${isThermal ? "termica" : "a4"}-venda-${Date.now()}.pdf`);
    }

    addNotification({
      title: action === "print" ? "Pronto para Impressão" : "PDF Gerado",
      message: `Comprovante ${isThermal ? "Térmico" : "A4"} ${action === "print" ? "enviado para impressão" : "baixado com sucesso"}.`,
      type: "success",
    });
  };

  const handlePrint = (type: "thermal" | "a4") => {
    generateSalePDF(type, "print");
  };

  useEffect(() => {
    // Escuta evento afterprint para limpar o layout de impressão
    const handleAfterPrint = () => setReceiptType(null);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  const generateDailyReportPDF = () => {
    if (!dailySalesData) return;

    const doc = new jsPDF();
    const isThermal = false; // Relatório diário normalmente é em folha A4. Caso queira térmico, é necessário alterar format e widths.

    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("Relatório de Vendas Diárias", 14, 20);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Data: ${new Date().toLocaleDateString("pt-BR")}`, 14, 28);

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Resumo Financeiro", 14, 38);

    autoTable(doc, {
      startY: 42,
      head: [["Total de Vendas", "Operações", "Ticket Médio"]],
      body: [
        [
          `R$ ${dailySalesData.totalValue.toFixed(2).replace(".", ",")}`,
          dailySalesData.operationsCount.toString(),
          `R$ ${dailySalesData.ticketMedio.toFixed(2).replace(".", ",")}`,
        ],
      ],
      theme: "striped",
      headStyles: { fillColor: [79, 70, 229] },
    });

    const currentY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFont("helvetica", "bold");
    doc.text("Métodos de Pagamento", 14, currentY);

    autoTable(doc, {
      startY: currentY + 4,
      head: [["Método", "Valor"]],
      body: [
        [
          "Dinheiro",
          `R$ ${dailySalesData.paymentMethods.dinheiro.toFixed(2).replace(".", ",")}`,
        ],
        [
          "PIX",
          `R$ ${dailySalesData.paymentMethods.pix.toFixed(2).replace(".", ",")}`,
        ],
        [
          "Débito",
          `R$ ${dailySalesData.paymentMethods.debito.toFixed(2).replace(".", ",")}`,
        ],
        [
          "Crédito (À vista)",
          `R$ ${dailySalesData.paymentMethods.credito.toFixed(2).replace(".", ",")}`,
        ],
        [
          "Crédito (Parcelado)",
          `R$ ${dailySalesData.paymentMethods.creditoParcelado.toFixed(2).replace(".", ",")}`,
        ],
        [
          "A Receber",
          `R$ ${dailySalesData.paymentMethods.aReceber.toFixed(2).replace(".", ",")}`,
        ],
      ],
      theme: "striped",
      headStyles: { fillColor: [79, 70, 229] },
    });

    const productsY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFont("helvetica", "bold");
    doc.text("Detalhes de Produtos Vendidos", 14, productsY);

    autoTable(doc, {
      startY: productsY + 4,
      head: [["Produto", "Qtd", "Pr. Unitário", "Total"]],
      body: dailySalesData.productsData.map((item) => [
        item.name,
        item.quantity.toString(),
        `R$ ${item.price.toFixed(2).replace(".", ",")}`,
        `R$ ${item.total.toFixed(2).replace(".", ",")}`,
      ]),
      theme: "striped",
      headStyles: { fillColor: [79, 70, 229] },
      styles: { fontSize: 8 },
    });

    doc.autoPrint();
    const blob = doc.output("blob");
    const url = URL.createObjectURL(blob);
    globalThis.open(url, "_blank"); // O IFrame requer window origin targetting if inside popup
  };

  const generateQuotePDF = (quote: Quote) => {
    const doc = new jsPDF();

    // Header (Same as Finance.tsx style requests)
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("FERRAGISTA JUCA CNPJ 31.951.565/0001-88", 14, 15);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text("RUA PILADE BAIOCCHI QD 34 LT45, SN VEIGA JARDIM", 14, 20);
    doc.text("PIX 62995008688 JOSE ADRIANO", 14, 25);

    doc.setDrawColor(240);
    doc.line(14, 30, 196, 30);

    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0);
    doc.text("ORÇAMENTO DE MATERIAIS", 14, 40);

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80);
    doc.text(`Orçamento ID: #${quote.id}`, 14, 50);
    doc.text(`Cliente: ${quote.clientName || "Consumidor Final"}`, 14, 56);
    doc.text(`Data: ${quote.date}`, 14, 62);
    doc.setTextColor(220, 50, 50);
    doc.text(`VÁLIDO ATÉ: ${quote.validUntil}`, 14, 68);

    autoTable(doc, {
      startY: 75,
      head: [["Qtd", "Produto", "Localiz.", "Preço Unit.", "Total"]],
      body: quote.items.map((item) => [
        item.quantity,
        item.name.toUpperCase(),
        (item as any).location || "-",
        `R$ ${item.price.toFixed(2).replace(".", ",")}`,
        `R$ ${(item.price * item.quantity).toFixed(2).replace(".", ",")}`,
      ]),
      headStyles: { fillColor: [75, 85, 99] as any },
      theme: "grid",
      styles: { fontSize: 9 },
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0);
    doc.text(
      `VALOR TOTAL DO ORÇAMENTO: R$ ${quote.total.toFixed(2).replace(".", ",")}`,
      14,
      finalY,
    );

    doc.setFontSize(9);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(120);
    doc.text(
      "* Este documento não é uma venda e não gera débito no estoque.",
      14,
      finalY + 10,
    );
    doc.text(
      "* Preços e disponibilidade sujeitos a alteração após o prazo de validade.",
      14,
      finalY + 15,
    );

    doc.save(
      `orcamento-${quote.id}-${quote.clientName?.replace(/\s+/g, "-").toLowerCase() || "cliente"}.pdf`,
    );
  };

  const handleGenerateQuote = () => {
    if (cart.length === 0) return;
    setIsCreateQuoteModalOpen(true);
  };

  const confirmGenerateQuote = () => {
    const validUntilDate = new Date();
    validUntilDate.setDate(validUntilDate.getDate() + quoteValidityDays);

    const newQuote: Quote = {
      id: Math.random().toString(36).substr(2, 6).toUpperCase(),
      date: new Date().toLocaleDateString("pt-BR"),
      validUntil: validUntilDate.toLocaleDateString("pt-BR"),
      items: [...cart],
      total: subtotal,
      clientName: quoteClientName,
    };

    setQuotes((prev) => [newQuote, ...prev]);
    generateQuotePDF(newQuote);
    setCart([]);
    setIsCreateQuoteModalOpen(false);
    setQuoteClientName("");

    addNotification({
      title: "Orçamento Gerado",
      message: `Orçamento #${newQuote.id} criado com sucesso e PDF gerado.`,
      type: "success",
    });
  };

  const handleLoadQuoteToCart = (quote: Quote) => {
    // Check stock for each item
    const outOfStockItems = quote.items.filter((item) => {
      const product = productsList.find((p) => p.id === item.id);
      return !product || product.stock < item.quantity;
    });

    if (outOfStockItems.length > 0) {
      addNotification({
        title: "Estoque Insuficiente",
        message: `Não foi possível carregar ${outOfStockItems.length} itens por falta de estoque.`,
        type: "warning",
      });
    }

    // Only load items with sufficient stock
    const availableItems = quote.items
      .map((item) => {
        const product = productsList.find((p) => p.id === item.id);
        const stock = product ? product.stock : 0;
        return { ...item, quantity: Math.min(item.quantity, stock) };
      })
      .filter((item) => item.quantity > 0);

    setCart(availableItems);
    setIsQuotesModalOpen(false);
    addNotification({
      title: "Orçamento Carregado",
      message: `Itens do orçamento #${quote.id} foram movidos para o carrinho.`,
      type: "info",
    });
  };

  const handleDeleteQuote = (id: string) => {
    setQuotes((prev) => prev.filter((q) => q.id !== id));
    logAuditAction("Exclusão de Orçamento", `Orçamento #${id} foi excluído.`);
  };

  const printLayoutNode = receiptType && (
    <div className="hidden print:!block print:bg-white print:text-black font-mono w-full">
      <div
        className={`${receiptType === "thermal" ? "w-[80mm] p-2" : "w-[210mm] p-10"} mx-auto bg-white`}
      >
        <div className="text-center mb-6">
          <h1
            className={`${receiptType === "thermal" ? "text-lg" : "text-3xl"} font-extrabold mb-1 uppercase tracking-tighter`}
          >
            FERRAGISTA JUCA
          </h1>
          <p className="text-[10px] font-bold">CNPJ: 31.951.565/0001-88</p>
          <p className="text-[10px]">RUA PILADE BAIOCCHI QD 34 LT 45, SN</p>
          <p className="text-[10px]">VEIGA JARDIM AP DE GOIANIA</p>
          <p className="text-[10px] font-bold text-gray-700">
            (62)995008688 | vendaconstrutor@gmail.com
          </p>
          <div className="my-4 border-b border-black border-dashed"></div>
          <p className="font-bold text-lg uppercase tracking-[0.2em]">
            Comprovante de Venda
          </p>
          <div className="my-4 border-b border-black border-dashed"></div>
        </div>

        <div className="mb-6 text-[11px] space-y-1">
          <p className="flex justify-between">
            <span>VENDA:</span>{" "}
            <span>
              #{Math.random().toString(36).substr(2, 6).toUpperCase()}
            </span>
          </p>
          <p className="flex justify-between">
            <span>DATA:</span> <span>{new Date().toLocaleString("pt-BR")}</span>
          </p>
          <p className="flex justify-between uppercase">
            <span>CLIENTE:</span>{" "}
            <span>
              {registeredClients.find((c) => c.id.toString() === selectedClient)
                ?.name || "Consumidor Final"}
            </span>
          </p>
          <p className="flex justify-between">
            <span>METODO:</span>{" "}
            <span className="uppercase font-bold">
              {paymentMethod === "a_receber"
                ? "FIADO / A RECEBER"
                : paymentMethod === "debit"
                  ? "DÉBITO"
                  : paymentMethod === "credit"
                    ? "CRÉDITO"
                    : paymentMethod.toUpperCase()}
            </span>
          </p>
        </div>

        <table className="w-full mb-6 text-[11px]">
          <thead>
            <tr className="border-b border-black border-dashed text-left">
              <th className="py-2">QTD</th>
              <th className="py-2">DESCRIÇÃO</th>
              <th className="py-2 text-right">UN($)</th>
              <th className="py-2 text-right">TOT($)</th>
            </tr>
          </thead>
          <tbody>
            {cart.map((item, idx) => (
              <tr key={idx} className="border-b border-gray-100 border-dotted">
                <td className="py-2 align-top">{item.quantity}</td>
                <td className="py-2 pr-2">
                  {item.name.toUpperCase()}{" "}
                  {item.location ? `(${item.location})` : ""}
                </td>
                <td className="py-2 text-right align-top">
                  {item.price.toFixed(2)}
                </td>
                <td className="py-2 text-right align-top">
                  {(item.price * item.quantity).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div
          className={`flex flex-col items-end gap-1 mb-8 ${receiptType === "thermal" ? "text-[11px]" : "text-base"}`}
        >
          <p className="flex justify-between w-full max-w-[200px]">
            <span>Subtotal:</span>{" "}
            <span>R$ {subtotal.toFixed(2).replace(".", ",")}</span>
          </p>
          {discountAmount > 0 && (
            <p className="flex justify-between w-full max-w-[200px] text-gray-600">
              <span>Desconto:</span>{" "}
              <span>- R$ {discountAmount.toFixed(2).replace(".", ",")}</span>
            </p>
          )}
          {installmentFee > 0 && (
            <p className="flex justify-between w-full max-w-[200px] text-gray-600">
              <span>Taxa Parc.:</span>{" "}
              <span>+ R$ {installmentFee.toFixed(2).replace(".", ",")}</span>
            </p>
          )}
          <p className="flex justify-between w-full max-w-[250px] font-bold text-xl mt-4 border-t-2 border-black pt-2 uppercase">
            <span>TOTAL:</span>{" "}
            <span>R$ {total.toFixed(2).replace(".", ",")}</span>
          </p>
          {paymentMethod === "credit" && installments > 1 && (
            <p className="flex justify-between w-full max-w-[250px] text-gray-600 mt-1 font-bold text-xs">
              <span>Parcelas:</span>{" "}
              <span>
                {installments}x R${" "}
                {(total / installments).toFixed(2).replace(".", ",")}
              </span>
            </p>
          )}
        </div>

        <div className="text-center mt-8 pb-10">
          <div className="my-4 border-b border-black border-dashed"></div>
          <p className="font-bold text-sm tracking-widest">
            OBRIGADO PELA PREFERÊNCIA!
          </p>
          <p className="mt-4 text-[9px] text-gray-500 uppercase font-black tracking-widest">
            Controle Interno - Não é Documento Fiscal
          </p>
        </div>
      </div>
    </div>
  );

  if (isCheckoutModalOpen) {
    return (
      <>
        <div className="flex flex-col h-[calc(100vh-4rem)] bg-white w-full animate-in fade-in slide-in-from-bottom-4 duration-300 print:hidden">
          {/* Checkout Header */}
          <div className="h-16 flex items-center px-8 border-b border-gray-200 shrink-0">
            <button
              onClick={() =>
                checkoutSuccess
                  ? handleNewSale()
                  : setIsCheckoutModalOpen(false)
              }
              className="flex items-center gap-2 text-gray-500 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="font-medium">
                {checkoutSuccess ? "Nova Venda" : "Voltar ao Carrinho"}
              </span>
            </button>
            <div className="ml-auto text-sm text-gray-500">
              Resumo: {cart.reduce((sum, item) => sum + item.quantity, 0)} itens
            </div>
          </div>

          {checkoutSuccess ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6 animate-bounce">
                <CheckCircle2 className="w-10 h-10 text-green-600" />
              </div>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">
                Venda Finalizada!
              </h2>
              <p className="text-gray-500 mb-8">
                Pagamento registrado com sucesso.
              </p>
              {issueInvoice && (
                <p className="text-sm font-medium text-cyan-600 bg-cyan-50 px-4 py-2 rounded-lg flex items-center gap-2 mb-8">
                  <Receipt className="w-4 h-4" />
                  Nota Fiscal sendo processada (SEFAZ)
                </p>
              )}

              {paymentMethod === "a_receber" &&
                selectedClient &&
                (() => {
                  const client = registeredClients.find(
                    (c) => c.id.toString() === selectedClient,
                  );
                  return client ? (
                    <div className="bg-[#f8fafc] border border-cyan-200 rounded-xl p-6 w-full max-w-2xl mb-8 flex flex-col gap-4 animate-in slide-in-from-bottom-2">
                      <h3 className="text-sm font-bold text-cyan-800 uppercase tracking-widest text-center border-b border-cyan-100 pb-3 mb-2">
                        Comprovante de Venda a Receber
                      </h3>
                      <div className="grid grid-cols-2 gap-4 bg-white p-4 rounded-lg border border-cyan-50">
                        <div>
                          <p className="text-xs text-gray-500 font-bold uppercase">
                            Cliente
                          </p>
                          <p className="font-semibold text-gray-900">
                            {client.name}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-gray-500 font-bold uppercase">
                            Venda Atual
                          </p>
                          <p className="font-bold text-cyan-700">
                            R$ {total.toFixed(2).replace(".", ",")}
                          </p>
                        </div>
                        <div className="col-span-2 border-t border-gray-100 pt-3 mt-1 flex justify-between items-center">
                          <p className="text-sm text-gray-600 font-medium tracking-wide">
                            Dívida Total Acumulada:
                          </p>
                          <p className="text-xl font-black text-rose-500 border-b-2 border-rose-500/30">
                            R${" "}
                            {(client.debt + total).toFixed(2).replace(".", ",")}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 pt-2">
                        <button
                          onClick={() => {
                            const phone = client.phone.replace(/\D/g, "");
                            const message = `Olá ${client.name}, aqui está o resumo da sua compra:\n\nVenda Atual: R$ ${total.toFixed(2).replace(".", ",")}\nDívida Total: R$ ${(client.debt + total).toFixed(2).replace(".", ",")}\n\nObrigado!`;
                            window.open(
                              `https://wa.me/55${phone}?text=${encodeURIComponent(message)}`,
                              "_blank",
                            );
                          }}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-[#25D366] text-white font-medium rounded-xl hover:bg-[#20bd5a] transition-colors shadow-sm text-sm"
                        >
                          <PhoneIcon className="w-4 h-4 fill-current" />
                          Enviar via WhatsApp
                        </button>
                        <button
                          onClick={() => {
                            const email = client.email || "";
                            const subject = `Comprovante de Compra`;
                            const body = `Olá ${client.name},\n\nAqui está o resumo da sua compra:\n\nVenda Atual: R$ ${total.toFixed(2).replace(".", ",")}\nDívida Total: R$ ${(client.debt + total).toFixed(2).replace(".", ",")}\n\nObrigado!`;
                            window.open(
                              `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
                              "_blank",
                            );
                          }}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-white border border-gray-300 text-gray-700 font-medium rounded-xl hover:bg-gray-50 transition-colors shadow-sm text-sm"
                        >
                          <Mail className="w-4 h-4" />
                          Enviar por E-mail
                        </button>
                      </div>
                    </div>
                  ) : null;
                })()}

              <div className="flex flex-col sm:flex-row gap-4 w-full max-w-4xl justify-center mt-4">
                <button
                  onClick={() => handlePrint("thermal")}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-gray-800 text-white font-medium rounded-xl hover:bg-gray-900 transition-colors shadow-sm"
                >
                  <Printer className="w-5 h-5" />
                  Imprimir Térmica
                </button>
                <button
                  onClick={() => handlePrint("a4")}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-white border border-gray-300 text-gray-700 font-medium rounded-xl hover:bg-gray-50 transition-colors shadow-sm"
                >
                  <Printer className="w-5 h-5" />
                  Imprimir A4
                </button>
                <button
                  onClick={() => generateSalePDF("thermal", "download")}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-indigo-50 border border-indigo-100 text-indigo-700 font-medium rounded-xl hover:bg-indigo-100 transition-colors shadow-sm whitespace-nowrap"
                >
                  <FileDown className="w-5 h-5" />
                  PDF Térmica
                </button>
                <button
                  onClick={() => generateSalePDF("a4", "download")}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-indigo-50 border border-indigo-100 text-indigo-700 font-medium rounded-xl hover:bg-indigo-100 transition-colors shadow-sm whitespace-nowrap"
                >
                  <FileDown className="w-5 h-5" />
                  PDF A4
                </button>
                <button
                  onClick={handleNewSale}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-cyan-50 border border-cyan-100 text-cyan-700 font-medium rounded-xl hover:bg-cyan-100 transition-colors shadow-sm"
                >
                  <Plus className="w-5 h-5" />
                  Nova Venda
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden h-full">
              {/* Left side: Payment details */}
              <div className="flex-1 overflow-y-auto p-8 lg:p-12">
                <div className="max-w-xl mx-auto space-y-8">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-gray-400" />
                      Forma de Pagamento
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        { id: "credit", label: "Crédito", icon: CreditCard },
                        { id: "debit", label: "Débito", icon: CreditCard },
                        { id: "pix", label: "PIX", icon: Sparkles },
                        { id: "cash", label: "Dinheiro", icon: Banknote },
                        {
                          id: "a_receber",
                          label: "A Receber (Fiado)",
                          icon: Users,
                        },
                      ].map((method) => (
                        <button
                          key={method.id}
                          onClick={() => {
                            setPaymentMethod(method.id as any);
                            if (method.id !== "cash") setAmountPaid(0);
                            if (method.id !== "credit") setInstallments(1);
                          }}
                          className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${
                            paymentMethod === method.id
                              ? "border-cyan-500 bg-cyan-50 text-cyan-700"
                              : "border-gray-200 bg-white hover:border-gray-300 text-gray-600"
                          }`}
                        >
                          <method.icon
                            className={`w-6 h-6 mb-2 ${paymentMethod === method.id ? "text-cyan-600" : "text-gray-400"}`}
                          />
                          <span className="font-medium text-xs sm:text-sm text-center">
                            {method.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {paymentMethod === "credit" && (
                    <div className="bg-gray-50 p-6 rounded-xl border border-gray-200 animate-in slide-in-from-top-2">
                      <h3 className="text-sm font-semibold text-gray-900 mb-3">
                        Número de Parcelas
                      </h3>
                      <div className="relative">
                        <select
                          value={installments}
                          onChange={(e) =>
                            setInstallments(Number(e.target.value))
                          }
                          className="w-full bg-white border border-gray-300 rounded-lg p-3 font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-cyan-500 appearance-none"
                        >
                          {[...Array(24)].map((_, i) => (
                            <option key={i + 1} value={i + 1}>
                              {i + 1}x {i === 0 ? "(À vista)" : ""}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-5 h-5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  )}

                  {paymentMethod === "a_receber" && (
                    <div className="bg-[#f8fafc] p-6 rounded-xl border border-cyan-200 animate-in slide-in-from-top-2">
                      <h3 className="text-sm font-bold text-cyan-800 mb-3 uppercase tracking-widest flex items-center gap-2">
                        Vincular Cliente / Empresa
                      </h3>
                      <div className="relative mb-4">
                        <select
                          value={selectedClient}
                          onChange={(e) => setSelectedClient(e.target.value)}
                          className="w-full bg-white border border-cyan-200 rounded-xl pl-4 pr-10 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 text-gray-700 appearance-none font-bold"
                        >
                          <option value="" disabled>
                            Selecione o Cliente / Empresa...
                          </option>
                          {registeredClients.map((c) => (
                            <option key={c.id} value={c.id.toString()}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      {selectedClient &&
                        (() => {
                          const client = registeredClients.find(
                            (c) => c.id.toString() === selectedClient,
                          );
                          if (!client) return null;
                          return (
                            <div className="bg-white p-4 rounded-lg border border-gray-100 flex justify-between items-center shadow-sm">
                              <div>
                                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                                  Dívida Atual
                                </p>
                                <p className="text-lg font-black text-rose-500">
                                  R$ {client.debt.toFixed(2).replace(".", ",")}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                                  Esta Venda
                                </p>
                                <p className="text-lg font-black text-gray-900">
                                  + R$ {total.toFixed(2).replace(".", ",")}
                                </p>
                              </div>
                            </div>
                          );
                        })()}
                    </div>
                  )}

                  {paymentMethod === "cash" && (
                    <div className="bg-gray-50 p-6 rounded-xl border border-gray-200 animate-in slide-in-from-top-2">
                      <h3 className="text-sm font-semibold text-gray-900 mb-3">
                        Valor Recebido (R$)
                      </h3>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium tracking-wide">
                          R$
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={amountPaid || ""}
                          onChange={(e) =>
                            setAmountPaid(parseFloat(e.target.value) || 0)
                          }
                          className="w-full pl-12 pr-4 py-3 bg-white border border-gray-300 rounded-lg text-lg font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        />
                      </div>
                      {amountPaid > 0 && (
                        <div className="mt-4 flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200">
                          <span className="text-gray-600 font-medium">
                            Troco
                          </span>
                          <span
                            className={`text-xl font-bold ${changeAmount > 0 ? "text-green-600" : "text-gray-900"}`}
                          >
                            R$ {changeAmount.toFixed(2)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* AI Payment Suggestion */}
                  {(isLoadingAISuggestion || aiPaymentSuggestion) && (
                    <div className="bg-gradient-to-br from-cyan-50 to-blue-50 p-6 rounded-2xl border border-cyan-100 shadow-sm relative overflow-hidden group">
                      <div className="absolute top-0 right-0 w-24 h-24 bg-white/40 rounded-full blur-2xl translate-x-8 -translate-y-8"></div>
                      {!isLoadingAISuggestion && (
                        <button 
                          onClick={() => setAiPaymentSuggestion(null)}
                          className="absolute top-2 right-2 p-1.5 text-cyan-400 hover:text-cyan-700 hover:bg-cyan-100 rounded-full transition-colors z-20 opacity-0 group-hover:opacity-100"
                          title="Fechar sugestão"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                      <div className="relative z-10">
                        <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="w-5 h-5 text-cyan-600" />
                        <h3 className="text-sm font-bold text-cyan-900 uppercase tracking-widest">
                          Sugestão da IA
                        </h3>
                      </div>
                      {isLoadingAISuggestion ? (
                        <div className="flex items-center gap-3 text-cyan-600">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="text-sm font-medium animate-pulse">
                            Analisando melhor condição para R${" "}
                            {total.toFixed(2)}...
                          </span>
                        </div>
                      ) : aiPaymentSuggestion ? (
                        <p className="text-sm text-cyan-800 leading-relaxed font-medium italic">
                          "{aiPaymentSuggestion}"
                        </p>
                      ) : (
                        <p className="text-sm text-gray-400 italic">
                          Carregando sugestão...
                        </p>
                      )}
                    </div>
                  </div>
                  )}

                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <Percent className="w-5 h-5 text-gray-400" />
                      Desconto
                    </h3>
                    <div className="flex gap-4 mb-4">
                      <button
                        onClick={() => {
                          setDiscountType("none");
                          setDiscountValue(0);
                        }}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${discountType === "none" ? "bg-gray-800 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                      >
                        Nenhum
                      </button>
                      <button
                        onClick={() => setDiscountType("value")}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${discountType === "value" ? "bg-gray-800 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                      >
                        Valor (R$)
                      </button>
                      <button
                        onClick={() => setDiscountType("percentage")}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${discountType === "percentage" ? "bg-gray-800 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                      >
                        Porcentagem (%)
                      </button>
                    </div>

                    {discountType !== "none" && (
                      <div className="relative max-w-xs animate-in fade-in slide-in-from-top-1">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                          {discountType === "value" ? "R$" : "%"}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step={discountType === "percentage" ? "1" : "0.01"}
                          value={discountValue || ""}
                          onChange={(e) =>
                            setDiscountValue(parseFloat(e.target.value) || 0)
                          }
                          className="w-full pl-12 pr-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        />
                      </div>
                    )}
                  </div>

                  <div className="pt-6 border-t border-gray-200">
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <div
                        className={`w-6 h-6 rounded border flex items-center justify-center transition-colors ${issueInvoice ? "bg-cyan-500 border-cyan-500" : "bg-white border-gray-300 group-hover:border-cyan-400"}`}
                      >
                        {issueInvoice && (
                          <CheckCircle2 className="w-4 h-4 text-white" />
                        )}
                      </div>
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={issueInvoice}
                        onChange={(e) => setIssueInvoice(e.target.checked)}
                      />
                      <div className="flex flex-col">
                        <span className="font-medium text-gray-900">
                          Emitir Nota Fiscal (NFC-e)
                        </span>
                        <span className="text-sm text-gray-500">
                          Gera um documento fiscal para o cliente
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Right side: Summary */}
              <div className="w-full lg:w-[400px] bg-gray-50 border-t lg:border-t-0 lg:border-l border-gray-200 flex flex-col items-center justify-center p-6 lg:p-8 shrink-0">
                <div className="w-full bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
                  <h3 className="text-lg font-bold text-gray-900 mb-6 border-b border-gray-100 pb-4">
                    Resumo da Venda
                  </h3>

                  <div className="space-y-3 mb-6 font-medium">
                    <div className="flex justify-between text-gray-600">
                      <span>Subtotal</span>
                      <span>R$ {subtotal.toFixed(2)}</span>
                    </div>

                    {discountAmount > 0 && (
                      <div className="flex justify-between text-green-600">
                        <span>Desconto</span>
                        <span>- R$ {discountAmount.toFixed(2)}</span>
                      </div>
                    )}

                    {installmentFee > 0 && (
                      <div className="flex justify-between text-cyan-600">
                        <span>Taxa Parc. ({installments}x)</span>
                        <span>+ R$ {installmentFee.toFixed(2)}</span>
                      </div>
                    )}

                    <div className="flex flex-col justify-end text-right pt-4 border-t border-gray-100">
                      <div className="flex justify-between text-2xl font-bold text-gray-900">
                        <span>Total</span>
                        <span>R$ {total.toFixed(2)}</span>
                      </div>
                      {paymentMethod === "credit" && installments > 1 && (
                        <span className="text-sm font-bold text-gray-500 mt-1">
                          {installments}x de R${" "}
                          {(total / installments).toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={handleCheckout}
                    disabled={
                      isProcessing ||
                      (paymentMethod === "cash" && amountPaid < total) ||
                      (paymentMethod === "a_receber" && !selectedClient)
                    }
                    className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 disabled:from-gray-300 disabled:to-gray-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-lg"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5" />
                        {paymentMethod === "a_receber" && !selectedClient
                          ? "(Selecione um cliente ou empresa)"
                          : "Confirmar e Pagar"}
                      </>
                    )}
                  </button>

                  {paymentMethod === "cash" && amountPaid < total && (
                    <p className="text-center text-sm text-red-500 mt-3">
                      Valor recebido insuficiente.
                    </p>
                  )}

                  {paymentMethod === "a_receber" && !selectedClient && (
                    <p className="text-center text-sm text-red-500 mt-3 font-semibold">
                      É obrigatório selecionar um cliente para a venda fiado.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
        {printLayoutNode}
      </>
    );
  }

  // --- Main POS View ---
  return (
    <>
      <AnimatePresence>
        {lowStockAlerts.length > 0 && (
          <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] flex flex-col gap-3 w-full max-w-lg px-4 pointer-events-none">
            {lowStockAlerts.map((alertProd) => (
              <motion.div
                key={alertProd.id}
                initial={{ opacity: 0, y: -50, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.9 }}
                className="bg-red-600 shadow-[0_8px_30px_rgba(220,38,38,0.3)] rounded-2xl p-4 flex items-center justify-between gap-4 pointer-events-auto border border-red-500 ring-4 ring-red-600/20"
              >
                <div className="flex items-center gap-4">
                  <div className="bg-white/20 p-3 rounded-full text-white shrink-0 animate-pulse">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-white font-black text-sm uppercase tracking-widest leading-none mb-1.5">
                      Alerta Imediato: Estoque Mínimo
                    </h4>
                    <p className="text-white/90 text-sm font-medium">
                      <strong className="font-bold text-white">
                        {alertProd.name}
                      </strong>{" "}
                      acaba de atingir limite de estoque crítico (
                      {alertProd.stock} unidade
                      {alertProd.stock !== 1 ? "s" : ""}).
                    </p>
                  </div>
                </div>
                <button
                  onClick={() =>
                    setLowStockAlerts((prev) =>
                      prev.filter((p) => p.id !== alertProd.id),
                    )
                  }
                  className="bg-black/20 hover:bg-black/40 text-white p-2.5 rounded-lg transition-colors shrink-0 active:scale-95"
                >
                  <X className="w-5 h-5" />
                </button>
              </motion.div>
            ))}
          </div>
        )}
      </AnimatePresence>
      <div className="flex flex-col lg:flex-row h-full lg:h-[calc(100vh-4rem)] bg-gray-50 overflow-hidden print:hidden">
        {/* Left Side: Products */}
        <div className="flex-1 flex flex-col border-r border-gray-200 overflow-hidden h-full">
          <div className="p-4 sm:p-6 bg-white border-b border-gray-200">
            <div className="relative group">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500 to-cyan-400 rounded-xl blur opacity-0 group-hover:opacity-20 transition duration-500"></div>
              <div className="relative flex items-center">
                {isSearchingAI ? (
                  <Loader2 className="w-5 h-5 text-cyan-500 absolute left-4 animate-spin" />
                ) : (
                  <Barcode className="w-5 h-5 text-gray-400 absolute left-4" />
                )}
                <input
                  type="text"
                  placeholder="Busca por nome, código de barras ou use a IA..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all shadow-sm"
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                  <Sparkles
                    className={`w-4 h-4 ${isSearchingAI ? "text-cyan-500 animate-pulse" : "text-gray-300"}`}
                  />
                  <span
                    className={`text-[10px] uppercase font-bold tracking-widest ${isSearchingAI ? "text-cyan-600" : "text-gray-300"}`}
                  >
                    {isSearchingAI ? "IA Buscando..." : "IA Ativa"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {isShowingAiResults && (
              <div className="flex items-center gap-2 mb-6 p-4 bg-gradient-to-r from-cyan-50 to-blue-50 border border-cyan-100 rounded-2xl animate-in slide-in-from-top-2 duration-500 shadow-sm">
                <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
                  <Sparkles className="w-4 h-4 text-cyan-500 animate-pulse" />
                </div>
                <div>
                  <p className="text-[11px] font-black text-cyan-900 uppercase tracking-widest">
                    Busca Inteligente ativada
                  </p>
                  <p className="text-[10px] text-cyan-700/70 font-medium leading-none mt-0.5">
                    Exibindo correspondências sugeridas pela IA
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setIsShowingAiResults(false);
                  }}
                  className="ml-auto text-cyan-400 hover:text-cyan-600 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {filteredProducts.length === 0 && !isSearchingAI ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-400">
                <Search className="w-12 h-12 mb-4 opacity-20" />
                <p>Nenhum produto encontrado.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredProducts.slice(0, 100).map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    addToCart={addToCart}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Cart & AI */}
        <div className="w-full lg:w-[420px] bg-white flex flex-col shadow-[-4px_0_24px_rgba(0,0,0,0.02)] z-10 shrink-0 border-t lg:border-t-0 lg:border-l border-gray-200 h-[600px] lg:h-auto">
          <div className="p-4 sm:p-6 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-cyan-600" />
              Carrinho
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsHistoryModalOpen(true)}
                className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors relative"
                title="Histórico de Vendas"
              >
                <HistoryIcon className="w-5 h-5" />
              </button>
              <button
                onClick={generateDailyReport}
                className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors relative"
                title="Relatório de Vendas Diárias"
              >
                <BarChart2 className="w-5 h-5" />
              </button>
              {quotes.length > 0 && (
                <button
                  onClick={() => setIsQuotesModalOpen(true)}
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors relative"
                  title="Lista de Orçamentos"
                >
                  <FileSearch className="w-5 h-5" />
                  <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center border-2 border-white">
                    {quotes.length}
                  </span>
                </button>
              )}
              {savedCarts.length > 0 && (
                <button
                  onClick={() => setIsSavedCartsModalOpen(true)}
                  className="p-2 text-cyan-600 hover:bg-cyan-50 rounded-lg transition-colors relative"
                  title="Carrinhos Salvos"
                >
                  <HistoryIcon className="w-5 h-5" />
                  <span className="absolute -top-1 -right-1 bg-cyan-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center border-2 border-white">
                    {savedCarts.length}
                  </span>
                </button>
              )}
              {cart.length > 0 && (
                <button
                  onClick={handleSaveCart}
                  className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                  title="Salvar Carrinho"
                >
                  <Save className="w-5 h-5" />
                </button>
              )}
              <span className="bg-gray-100 text-gray-600 text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap">
                {cart.reduce((sum, item) => sum + item.quantity, 0)} itens
              </span>
              {cart.length > 0 && (
                <button
                  onClick={() => setCart([])}
                  className="text-xs text-red-500 hover:text-red-600 hover:bg-red-50 px-2 py-1 rounded font-medium transition-colors"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-4">
                <ShoppingBag className="w-12 h-12 opacity-20" />
                <p>Carrinho vazio</p>
              </div>
            ) : (
              cart.map((item) => {
                const currentProduct = productsList.find(
                  (p) => p.id === item.id,
                );
                const currentStock = currentProduct
                  ? currentProduct.stock
                  : item.stock;
                const isExceedingStock = item.quantity > currentStock;

                return (
                  <CartItemRow
                    key={item.id}
                    item={item}
                    currentStock={currentStock}
                    isExceedingStock={isExceedingStock}
                    updateQuantity={updateQuantity}
                    removeFromCart={removeFromCart}
                  />
                );
              })
            )}
          </div>

          {/* AI Suggestions Panel */}
          {(suggestions.length > 0 || isSuggesting) && (
            <div className="border-t border-gray-200 bg-gradient-to-b from-cyan-50/50 to-white p-6">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-4 h-4 text-cyan-600" />
                <h3 className="text-sm font-semibold text-cyan-900">
                  Sugestões da IA
                </h3>
                {isSuggesting && (
                  <span className="text-xs text-cyan-500 animate-pulse ml-auto">
                    Analisando...
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {suggestions.map((product) => (
                  <div
                    key={product.id}
                    className={`w-full flex items-center justify-between p-2 bg-white rounded-xl border transition-all text-left group ${product.stock <= 0 ? "opacity-50 grayscale border-gray-200" : "border-cyan-100 hover:border-cyan-300 hover:shadow-sm"}`}
                  >
                    <div 
                      className="flex-1 min-w-0 px-2 cursor-pointer"
                      onClick={() => {
                        if (product.stock > 0) addToCart(product);
                      }}
                    >
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {product.name}
                      </p>
                      <p className="text-xs text-cyan-600 font-medium">
                        R$ {product.price.toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        title="Remover sugestão"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSuggestions(prev => prev.filter(p => p.id !== product.id));
                        }}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <button
                        disabled={product.stock <= 0}
                        onClick={() => addToCart(product)}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-cyan-600 bg-cyan-50 group-hover:bg-cyan-600 group-hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="p-6 border-t border-gray-200 bg-gray-50 flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-widest pl-1">
                Vincular Cliente (Opcional)
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedClient}
                  onChange={(e) => setSelectedClient(e.target.value)}
                  className="flex-1 bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 text-gray-700 font-medium"
                >
                  <option value="">Consumidor Final (Não Identificado)</option>
                  {registeredClients.map((c) => (
                    <option key={c.id} value={c.id.toString()}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => setActiveTab?.("cadastros")}
                  className="p-3 bg-cyan-50 text-cyan-600 hover:bg-cyan-100 hover:text-cyan-700 rounded-xl transition-colors border border-cyan-100 flex items-center justify-center shrink-0"
                  title="Cadastrar Novo Cliente"
                >
                  <Users className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="text-gray-600 font-medium">
                  Total Estimado
                </span>
                <span className="text-3xl font-bold text-gray-900">
                  R$ {subtotal.toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <button
                  disabled={cart.length === 0}
                  onClick={() => setIsCheckoutModalOpen(true)}
                  className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 disabled:from-gray-300 disabled:to-gray-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-lg"
                >
                  <CreditCard className="w-5 h-5" />
                  Finalizar Venda
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    disabled={cart.length === 0}
                    onClick={handleGenerateQuote}
                    className="bg-gray-800 hover:bg-gray-900 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-xl py-3 flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-lg font-bold text-xs uppercase tracking-widest"
                  >
                    <FileSearch className="w-4 h-4" />
                    Orçamento
                  </button>
                  <button
                    onClick={() =>
                      addNotification({
                        title: "Assistente MarketUP",
                        message:
                          "Analisando carrinho para sugestões de up-selling...",
                        type: "info",
                      })
                    }
                    className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3 flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-lg font-bold text-xs uppercase tracking-widest"
                  >
                    <Sparkles className="w-4 h-4" />
                    Assistente
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* Modal de Carrinhos Salvos */}
        {isSavedCartsModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-[2.5rem] w-full max-w-xl max-h-[80vh] shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-300 flex flex-col">
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-cyan-50 rounded-xl text-cyan-600">
                    <HistoryIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                      Carrinhos Salvos
                    </h2>
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">
                      Recupere vendas em andamento
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsSavedCartsModalOpen(false)}
                  className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 custom-scrollbar space-y-4">
                {savedCarts.length === 0 ? (
                  <div className="text-center py-12 space-y-4">
                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto">
                      <ShoppingBag className="w-8 h-8 text-gray-200" />
                    </div>
                    <p className="text-gray-400 italic">
                      Nenhum carrinho salvo no momento.
                    </p>
                  </div>
                ) : (
                  savedCarts.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white border border-gray-100 rounded-2xl p-5 hover:border-cyan-200 hover:shadow-md transition-all group"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-gray-50 rounded-xl text-gray-400 font-bold text-xs uppercase">
                            {item.id}
                          </div>
                          <div>
                            <p className="text-sm font-black text-gray-900">
                              {item.date}
                            </p>
                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                              {item.items.length} produtos • Total: R${" "}
                              {item.total.toFixed(2)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleLoadCart(item)}
                            className="flex items-center gap-2 bg-cyan-600 text-white px-4 py-2 rounded-xl font-black text-[11px] uppercase tracking-widest hover:bg-cyan-700 transition-all active:scale-95 shadow-lg shadow-cyan-100"
                          >
                            Recuperar
                          </button>
                          <button
                            onClick={() => handleDeleteSavedCart(item.id)}
                            className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-all border border-transparent hover:border-rose-100"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {item.items.slice(0, 3).map((cartItem, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] bg-gray-50 text-gray-500 px-2 py-1 rounded-lg font-medium whitespace-nowrap"
                          >
                            {cartItem.quantity}x {cartItem.name}{" "}
                            {cartItem.location ? `(${cartItem.location})` : ""}
                          </span>
                        ))}
                        {item.items.length > 3 && (
                          <span className="text-[10px] bg-gray-50 text-gray-400 px-2 py-1 rounded-lg font-medium">
                            +{item.items.length - 3} mais...
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-8 border-t border-gray-100 bg-gray-50/50">
                <button
                  onClick={() => setIsSavedCartsModalOpen(false)}
                  className="w-full bg-gray-900 text-white py-4 rounded-xl font-black text-sm uppercase tracking-widest shadow-lg shadow-gray-200 hover:bg-black transition-all active:scale-[0.98]"
                >
                  Voltar ao PDV
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Lista de Orçamentos */}
        {isQuotesModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-[2.5rem] w-full max-w-2xl max-h-[85vh] shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-300 flex flex-col">
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-rose-50 rounded-xl text-rose-600">
                    <FileSearch className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                      Orçamentos Ativos
                    </h2>
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">
                      Gerencie e converta orçamentos em vendas
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsQuotesModalOpen(false)}
                  className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 custom-scrollbar space-y-4 bg-gray-50/30">
                {quotes.length === 0 ? (
                  <div className="text-center py-20 space-y-4">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto">
                      <FileText className="w-10 h-10 text-gray-200" />
                    </div>
                    <p className="text-gray-400 font-medium italic">
                      Nenhum orçamento cadastrado.
                    </p>
                  </div>
                ) : (
                  quotes.map((quote) => (
                    <div
                      key={quote.id}
                      className="bg-white border border-gray-100 rounded-2xl p-6 hover:border-rose-200 hover:shadow-xl transition-all group relative overflow-hidden"
                    >
                      <div className="absolute top-0 right-0 w-24 h-24 bg-rose-50 rounded-full blur-3xl -translate-y-12 translate-x-12 opacity-50 group-hover:opacity-100 transition-opacity"></div>

                      <div className="relative z-10">
                        <div className="flex items-center justify-between mb-6">
                          <div className="flex items-center gap-4">
                            <div className="px-3 py-1.5 bg-rose-600 text-white rounded-lg font-black text-xs uppercase tracking-widest shadow-lg shadow-rose-100">
                              #{quote.id}
                            </div>
                            <div>
                              <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest leading-none mb-1">
                                Cliente
                              </p>
                              <h4 className="text-base font-bold text-gray-900 leading-none">
                                {quote.clientName || "Consumidor Final"}
                              </h4>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest leading-none mb-1">
                              Válido Até
                            </p>
                            <p className="text-sm font-bold text-rose-500 flex items-center gap-1">
                              <CalendarDays className="w-3 h-3" />
                              {quote.validUntil}
                            </p>
                          </div>
                        </div>

                        <div className="bg-gray-50/50 rounded-xl p-4 mb-6 border border-gray-50">
                          <div className="flex flex-wrap gap-2">
                            {quote.items.map((item, idx) => (
                              <span
                                key={idx}
                                className="text-[10px] bg-white border border-gray-100 text-gray-600 px-3 py-1 rounded-lg font-bold"
                              >
                                {item.quantity}x {item.name}{" "}
                                {item.location ? `(${item.location})` : ""}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                          <div>
                            <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest leading-none mb-1">
                              Total
                            </p>
                            <p className="text-xl font-black text-gray-900">
                              R$ {quote.total.toFixed(2).replace(".", ",")}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => generateQuotePDF(quote)}
                              className="p-3 text-gray-400 hover:text-cyan-600 hover:bg-cyan-50 rounded-xl transition-all"
                              title="Re-imprimir PDF"
                            >
                              <FileDown className="w-5 h-5" />
                            </button>
                            <button
                              onClick={() => handleDeleteQuote(quote.id)}
                              className="p-3 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                              title="Excluir Orçamento"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                            <button
                              onClick={() => handleLoadQuoteToCart(quote)}
                              className="flex items-center gap-2 bg-gradient-to-r from-rose-600 to-rose-500 text-white px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest hover:shadow-lg hover:shadow-rose-100 transition-all active:scale-95"
                            >
                              Converter em Venda
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-8 border-t border-gray-100 bg-white">
                <button
                  onClick={() => setIsQuotesModalOpen(false)}
                  className="w-full bg-gray-900 text-white py-4 rounded-xl font-black text-sm uppercase tracking-widest shadow-lg shadow-gray-100 hover:bg-black transition-all active:scale-[0.98]"
                >
                  Voltar ao PDV
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Histórico de Vendas */}
        {isHistoryModalOpen && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-[2.5rem] w-full max-w-3xl max-h-[85vh] shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-300 flex flex-col">
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600">
                    <HistoryIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                      Histórico de Vendas
                    </h2>
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">
                      Consulte ou re-imprima comprovantes
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsHistoryModalOpen(false)}
                  className="p-2 text-gray-400 hover:text-gray-900 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 custom-scrollbar space-y-4 bg-gray-50/30">
                {salesHistory.length === 0 ? (
                  <div className="text-center py-20 space-y-4">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto">
                      <FileText className="w-10 h-10 text-gray-200" />
                    </div>
                    <p className="text-gray-400 font-medium italic">
                      Nenhuma venda registrada.
                    </p>
                  </div>
                ) : (
                  salesHistory.map((sale) => (
                    <div
                      key={sale.id}
                      className="bg-white border border-gray-100 rounded-2xl p-6 hover:border-emerald-200 hover:shadow-xl transition-all relative overflow-hidden"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-3 mb-2">
                            <span className="text-xs font-black text-gray-500 uppercase tracking-widest">
                              Venda #{sale.id.slice(0, 8)}
                            </span>
                            <span className="text-xs text-gray-400 font-medium flex items-center gap-1">
                              <CalendarDays className="w-3.5 h-3.5" />
                              {new Date(sale.date).toLocaleString("pt-BR")}
                            </span>
                          </div>
                          <div className="text-2xl font-black text-gray-900 mb-2">
                            R$ {sale.total.toFixed(2).replace(".", ",")}
                          </div>
                          <div className="flex flex-wrap gap-2 text-sm text-gray-500">
                            <span className="bg-gray-100 px-2 py-1 rounded-md text-xs font-semibold">
                              {getPaymentMethodLabel(sale.paymentMethod)}
                            </span>
                            <span className="bg-gray-100 px-2 py-1 rounded-md text-xs font-semibold">
                              {sale.itemsList?.length || 0} itens
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2">
                          <button
                            onClick={() => reprintReceiptPDF(sale, "thermal")}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-emerald-100 transition-colors"
                          >
                            <Printer className="w-4 h-4" />
                            Térmica
                          </button>
                          <button
                            onClick={() => reprintReceiptPDF(sale, "a4")}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-gray-50 text-gray-600 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-gray-100 transition-colors"
                          >
                            <FileDown className="w-4 h-4" />
                            PDF A4
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-8 border-t border-gray-100 bg-white">
                <button
                  onClick={() => setIsHistoryModalOpen(false)}
                  className="w-full bg-gray-900 text-white py-4 rounded-xl font-black text-sm uppercase tracking-widest shadow-lg shadow-gray-100 hover:bg-black transition-all active:scale-[0.98]"
                >
                  Voltar ao PDV
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Relatório Diário */}
        {isDailyReportModalOpen && dailySalesData && (
          <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-[2.5rem] w-full max-w-4xl max-h-[90vh] shadow-2xl border border-gray-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-300">
              <div className="p-6 sm:p-8 bg-indigo-600 flex items-center justify-between text-white sticky top-0 z-10 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/20 rounded-xl backdrop-blur">
                    <BarChart2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black uppercase tracking-tight">
                      Relatório de Vendas Diárias
                    </h2>
                    <p className="text-sm font-medium text-indigo-200">
                      {new Date().toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsDailyReportModalOpen(false)}
                  className="p-2 hover:bg-white/20 rounded-full transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 sm:p-8 overflow-y-auto space-y-8 bg-gray-50/50">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white p-6 rounded-2xl border border-indigo-100 shadow-sm flex flex-col justify-center">
                    <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-1">
                      Total de Vendas
                    </p>
                    <p className="text-4xl font-black text-indigo-600 mb-2">
                      R${" "}
                      {dailySalesData.totalValue.toFixed(2).replace(".", ",")}
                    </p>
                    <p className="text-sm text-indigo-800 font-medium">
                      {dailySalesData.operationsCount} operações realizadas hoje
                    </p>
                  </div>

                  <div className="bg-[#eafefa] p-6 rounded-2xl border border-[#baf0e8] shadow-sm flex flex-col justify-center">
                    <p className="text-xs font-bold text-teal-600 uppercase tracking-widest mb-1">
                      Ticket Médio
                    </p>
                    <p className="text-4xl font-black text-teal-600 mb-2">
                      R${" "}
                      {dailySalesData.ticketMedio.toFixed(2).replace(".", ",")}
                    </p>
                    <p className="text-sm text-teal-800 font-medium">
                      Valor médio por venda
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <Wallet className="w-4 h-4" />
                    Métodos de Pagamento
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                    <div className="bg-[#effef4] border border-[#bbf7d0] p-4 rounded-2xl">
                      <p className="text-[10px] font-black text-green-600 uppercase tracking-widest mb-1">
                        Dinheiro
                      </p>
                      <p className="text-lg font-bold text-green-700">
                        R${" "}
                        {dailySalesData.paymentMethods.dinheiro
                          .toFixed(2)
                          .replace(".", ",")}
                      </p>
                    </div>
                    <div className="bg-[#eff6ff] border border-[#bfdbfe] p-4 rounded-2xl">
                      <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">
                        PIX
                      </p>
                      <p className="text-lg font-bold text-blue-700">
                        R${" "}
                        {dailySalesData.paymentMethods.pix
                          .toFixed(2)
                          .replace(".", ",")}
                      </p>
                    </div>
                    <div className="bg-[#f5f3ff] border border-[#ddd6fe] p-4 rounded-2xl">
                      <p className="text-[10px] font-black text-violet-600 uppercase tracking-widest mb-1">
                        Débito
                      </p>
                      <p className="text-lg font-bold text-violet-700">
                        R${" "}
                        {dailySalesData.paymentMethods.debito
                          .toFixed(2)
                          .replace(".", ",")}
                      </p>
                    </div>
                    <div className="bg-[#fffbeb] border border-[#fde68a] p-4 rounded-2xl">
                      <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-1 leading-tight">
                        Crédito (1x / À Vista)
                      </p>
                      <p className="text-lg font-bold text-amber-700 mt-2">
                        R${" "}
                        {dailySalesData.paymentMethods.credito
                          .toFixed(2)
                          .replace(".", ",")}
                      </p>
                    </div>
                    <div className="bg-[#fff1f2] border border-[#fecdd3] p-4 rounded-2xl relative group">
                      <p
                        className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-1 leading-tight line-clamp-2"
                        title="Crédito por parcela a partir da segunda parcela"
                      >
                        Crédito Parcelado
                      </p>
                      <p className="text-lg font-bold text-rose-700 mt-2">
                        R${" "}
                        {dailySalesData.paymentMethods.creditoParcelado
                          .toFixed(2)
                          .replace(".", ",")}
                      </p>
                    </div>
                    <div className="bg-gray-100 border border-gray-300 p-4 rounded-2xl">
                      <p className="text-[10px] font-black text-gray-600 uppercase tracking-widest mb-1">
                        A Receber
                      </p>
                      <p className="text-lg font-bold text-gray-700 mt-2">
                        R${" "}
                        {dailySalesData.paymentMethods.aReceber
                          .toFixed(2)
                          .replace(".", ",")}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4" />
                    Detalhes de Produtos Vendidos
                  </h3>
                  <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-100">
                          <th className="py-4 px-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                            Produto
                          </th>
                          <th className="py-4 px-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">
                            Qtd
                          </th>
                          <th className="py-4 px-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">
                            PrUni
                          </th>
                          <th className="py-4 px-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {dailySalesData.productsData.map((item, idx) => (
                          <tr
                            key={idx}
                            className="hover:bg-gray-50/50 transition-colors"
                          >
                            <td className="py-4 px-6 text-sm font-bold text-gray-900 uppercase">
                              {item.name}
                            </td>
                            <td className="py-4 px-6 text-sm text-gray-600 text-center font-medium">
                              {item.quantity}
                            </td>
                            <td className="py-4 px-6 text-sm font-bold text-gray-500 text-right">
                              R$ {item.price.toFixed(2).replace(".", ",")}
                            </td>
                            <td className="py-4 px-6 text-sm font-black text-indigo-600 text-right">
                              R$ {item.total.toFixed(2).replace(".", ",")}
                            </td>
                          </tr>
                        ))}
                        {dailySalesData.productsData.length === 0 && (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-12 text-center text-gray-400 italic"
                            >
                              Nenhum produto vendido hoje.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-gray-100 bg-white shrink-0 flex gap-4">
                <button
                  onClick={() => setIsDailyReportModalOpen(false)}
                  className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-600 font-black py-4 rounded-xl transition-all uppercase tracking-widest text-xs"
                >
                  Fechar
                </button>
                <button
                  onClick={generateDailyReportPDF}
                  className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white font-black py-4 rounded-xl transition-all shadow-lg hover:shadow-indigo-200 flex justify-center items-center gap-2 uppercase tracking-widest text-xs"
                >
                  <Printer className="w-4 h-4" /> Imprimir Relatório
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Gerar Orçamento */}
        {isCreateQuoteModalOpen && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-300">
              <div className="p-8 border-b border-gray-100 bg-gray-50/50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-rose-600 text-white rounded-xl">
                    <Calculator className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                      Novo Orçamento
                    </h2>
                    <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">
                      Configure os detalhes do orçamento
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-8 space-y-6">
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                    Nome do Cliente (Opcional)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={quoteClientName}
                      onChange={(e) => setQuoteClientName(e.target.value)}
                      placeholder="Ex: João da Silva"
                      className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all font-bold text-gray-700"
                    />
                    <Users className="w-5 h-5 text-gray-300 absolute right-4 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest flex justify-between">
                    Prazo de Validade
                    <span className="text-rose-500">
                      {quoteValidityDays} dias
                    </span>
                  </label>
                  <div className="flex gap-2">
                    {[3, 7, 15, 30].map((days) => (
                      <button
                        key={days}
                        onClick={() => setQuoteValidityDays(days)}
                        className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all border ${quoteValidityDays === days ? "bg-rose-600 border-rose-600 text-white shadow-lg" : "bg-white border-gray-100 text-gray-400 hover:border-rose-200"}`}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-rose-50 rounded-2xl p-6 border border-rose-100">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest">
                      Total do Orçamento
                    </span>
                    <span className="text-sm font-bold text-gray-500">
                      {cart.length} itens
                    </span>
                  </div>
                  <p className="text-3xl font-black text-rose-600">
                    R$ {subtotal.toFixed(2).replace(".", ",")}
                  </p>
                </div>
              </div>

              <div className="p-8 pt-0 flex gap-4">
                <button
                  onClick={() => setIsCreateQuoteModalOpen(false)}
                  className="flex-1 py-4 bg-gray-100 text-gray-500 font-black text-xs uppercase tracking-widest rounded-xl hover:bg-gray-200 transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmGenerateQuote}
                  className="flex-[2] py-4 bg-gray-900 text-white font-black text-xs uppercase tracking-widest rounded-xl hover:bg-black transition-all shadow-xl shadow-gray-200 flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  Gerar e Imprimir
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      {printLayoutNode}
    </>
  );
}
