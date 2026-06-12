import React, { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import {
  ShoppingBag,
  FileDown,
  Search,
  Plus,
  Truck,
  CheckCircle2,
  ArrowRight,
  FileText,
  PackagePlus,
  Printer,
  Download,
  Building2,
  MapPin,
  Phone,
  UploadCloud,
  Sparkles,
  Trophy,
  AlertCircle,
  Save,
  History,
  Trash2,
  Loader2,
  BrainCircuit,
  Coins,
  ChevronDown,
  RefreshCw,
  X,
} from "lucide-react";
import { GoogleGenAI } from "../utils/gemini";
import { useNotifications } from "./NotificationProvider";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface SavedQuote {
  id: string;
  date: string;
  items: any[];
}

export function Compras() {
  const { addNotification } = useNotifications();
  const [activeTab, setActiveTab] = useState("cotacao"); // 'pedidos', 'cotacao', 'comparador'
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [savedQuotes, setSavedQuotes] = useState<SavedQuote[]>([]);
  const [showSavedQuotes, setShowSavedQuotes] = useState(false);
  const [budgetLimit, setBudgetLimit] = useState<number>(5000);
  const [safetyFactor, setSafetyFactor] = useState<number>(1.2); // Fator de segurança padrão 20%
  const [isSuggestingReposition, setIsSuggestingReposition] = useState(false);
  const [aiRecommendation, setAiRecommendation] = useState<string | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<
    { name: string; type: string; size: number; data?: string }[]
  >([]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [activeUploadSlot, setActiveUploadSlot] = useState<number | null>(null);
  const [comparisonData, setComparisonData] = useState<any[]>([]);
  const [comparisonSuppliers, setComparisonSuppliers] = useState<string[]>([]);

  const [dbProducts, setDbProducts] = useState<any[]>([]);
  const [restockItems, setRestockItems] = useState<any[]>([]);

  useEffect(() => {
    const initDb = async () => {
      try {
        const { getProductsDb } = await import("../utils/db");
        const parsed = await getProductsDb();
        if (parsed) {
          setDbProducts(parsed);

          const lowStockProducts = parsed.filter(
            (p: any) => (p.stock || 0) <= (p.minStock || 5),
          );
          if (lowStockProducts.length > 0) {
            const initialRestock = lowStockProducts.map((p: any) => ({
              id: p.id,
              nome: p.name,
              embalagem: p.unit || "UN",
              estoque: p.stock || 0,
              min: p.minStock || 5,
              sugerido: 0,
              solicitar: Math.max(
                1,
                Math.ceil((p.minStock || 5) * 1.2 - (p.stock || 0)),
              ),
              precoUnitario: p.cost || 0,
              observacao: "",
            }));
            setRestockItems(initialRestock);
          }
        }
      } catch {
        // ignore
      }
    };
    initDb();
  }, []);

  // --- MOCK DATABASE: Fornecedores (Histórico e Saúde) ---
  const supplierDatabase = {
    "Goiás Cimentos": {
      entrega: 98,
      saude: "A+",
      risco: "Baixo",
      observação: "Entrega em 24h garantida.",
    },
    "Dist. Central": {
      entrega: 85,
      saude: "B",
      risco: "Médio",
      observação: "Atrasos frequentes em feriados.",
    },
    "Atacadão Construção": {
      entrega: 70,
      saude: "C-",
      risco: "Alto",
      observação: "Processo de recuperação judicial em andamento.",
    },
  };

  // --- MOCK DATA: Loja ---
  const storeInfo = {
    nome: "FERRAGISTA JUCA",
    cnpj: "31.951.565/0001-88",
    endereco: "RUA PILADE BAIOCCHI QD 34 LT45, SN VEIGA JARDIM AP DE GOIANIA",
    telefone: "(62)995008688",
    email: "vendaconstrutor@gmail.com",
  };

  // --- Persistence ---
  useEffect(() => {
    const saved = localStorage.getItem("db_saved_quotes");
    if (saved) setSavedQuotes(JSON.parse(saved));
  }, []);

  const saveCurrentQuote = () => {
    const newQuote: SavedQuote = {
      id: Math.random().toString(36).substr(2, 9),
      date: new Date().toISOString(),
      items: restockItems,
    };
    const updated = [newQuote, ...savedQuotes];
    setSavedQuotes(updated);
    localStorage.setItem("db_saved_quotes", JSON.stringify(updated));
    alert("Cotação salva com sucesso!");
  };

  const loadQuote = (quote: SavedQuote) => {
    setRestockItems(quote.items);
    setShowSavedQuotes(false);
  };

  const deleteQuote = (id: string) => {
    const updated = savedQuotes.filter((q) => q.id !== id);
    setSavedQuotes(updated);
    localStorage.setItem("db_saved_quotes", JSON.stringify(updated));
  };

  const updateQuantity = (id: number, newQty: number) => {
    setRestockItems((items) =>
      items.map((item) =>
        item.id === id ? { ...item, solicitar: newQty } : item,
      ),
    );
  };

  const updatePrice = (id: number, newPrice: number) => {
    setRestockItems((items) =>
      items.map((item) =>
        item.id === id ? { ...item, precoUnitario: newPrice } : item,
      ),
    );
  };

  const updateObservation = (id: number, val: string) => {
    setRestockItems((items) =>
      items.map((item) =>
        item.id === id ? { ...item, observacao: val } : item,
      ),
    );
  };

  const handleItemNameChange = (id: number, newName: string) => {
    setRestockItems((items) =>
      items.map((item) => {
        if (item.id === id) {
          const matchingProduct = dbProducts.find(
            (p: any) => p.name === newName,
          );
          if (matchingProduct) {
            return {
              ...item,
              nome: newName,
              estoque: matchingProduct.stock || 0,
              min: matchingProduct.minStock || 0,
            };
          }
          return { ...item, nome: newName };
        }
        return item;
      }),
    );
  };

  const addManualItem = () => {
    const newItem = {
      id: Date.now(),
      nome: "Novo Produto",
      embalagem: "UN",
      estoque: 0,
      min: 0,
      sugerido: 0,
      solicitar: 1,
      precoUnitario: 0,
      observacao: "",
    };
    setRestockItems([...restockItems, newItem]);
    addNotification({
      title: "Produto Adicionado",
      message: "Novo item incluído na lista de cotação.",
      type: "success",
    });
  };

  const deleteRestockItem = (id: number) => {
    setRestockItems((items) => items.filter((item) => item.id !== id));
  };

  const suggestRepositionWithAI = async () => {
    setIsSuggestingReposition(true);
    try {
      const prompt = `
        Aja como um especialista em logística e reposição de estoque para uma ferragista.
        Dados atuais do estoque:
        ${JSON.stringify(
          restockItems.map((i) => ({
            id: i.id,
            nome: i.nome,
            estoque: i.estoque,
            min: i.min,
          })),
          null,
          2,
        )}
        
        Fator de Segurança solicitado: ${safetyFactor} (multiplicador sobre o estoque mínimo).
        
        Sua tarefa:
        1. Calcule a quantidade ideal para solicitar de cada item. 
        2. A fórmula base deve ser: (Mínimo * Fator de Segurança) - Estoque Atual. 
        3. Arredonde para números inteiros lógicos (ex: se der 14.4 para cimento, sugira 15 ou 20 dependendo do volume).
        4. Retorne APENAS um array JSON no seguinte formato: [{"id": number, "sugerido": number, "justificativa": string}]
      `;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });

      const text = response.text || "";
      let suggestions = [];
      try {
        let cleanText = text.trim();
        const match = cleanText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
        if (match) {
          cleanText = match[1];
        }
        const jsonStart = cleanText.indexOf("[");
        const jsonEnd = cleanText.lastIndexOf("]") + 1;
        if (jsonStart >= 0 && jsonEnd > 0) {
          suggestions = JSON.parse(cleanText.substring(jsonStart, jsonEnd));
        } else {
          suggestions = JSON.parse(cleanText);
        }
      } catch(e) {
        console.warn("Failed to parse array", e, text);
      }

      setRestockItems((items) =>
        items.map((item) => {
          const suggestion = suggestions.find((s: any) => s.id === item.id);
          if (suggestion) {
            return {
              ...item,
              sugerido: suggestion.sugerido,
              solicitar: suggestion.sugerido,
              observacao: suggestion.justificativa,
            };
          }
          return item;
        }),
      );

      addNotification({
        title: "Sugestões IA Aplicadas",
        message:
          "Quantidades de reposição calculadas com base no fator de segurança.",
        type: "success",
      });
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
          message:
            "O serviço está com alta demanda ou limite de uso atingido. Tente novamente mais tarde.",
          type: "alert",
        });
      } else {
        console.error("Erro na sugestão IA:", error);
        addNotification({
          title: "Erro na IA",
          message: "Não foi possível gerar sugestões automáticas.",
          type: "alert",
        });
      }
    } finally {
      setIsSuggestingReposition(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    const tableData = restockItems
      .filter((i) => i.solicitar > 0)
      .map((item) => [
        item.id.toString().padStart(4, "0"),
        item.nome,
        item.embalagem,
        item.solicitar.toString(),
        item.precoUnitario > 0
          ? `R$ ${item.precoUnitario.toFixed(2).replace(".", ",")}`
          : "",
        item.precoUnitario > 0
          ? `R$ ${(item.solicitar * item.precoUnitario).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
          : "",
      ]);

    // Header
    doc.setFontSize(18);
    doc.text(storeInfo.nome, 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`CNPJ: ${storeInfo.cnpj}`, 14, 28);
    doc.text(storeInfo.endereco, 14, 33);
    doc.text(`${storeInfo.telefone} | ${storeInfo.email}`, 14, 38);

    doc.setFillColor(40, 40, 40);
    doc.rect(140, 15, 60, 10, "F");
    doc.setTextColor(255);
    doc.setFontSize(10);
    doc.text("PEDIDO DE COTAÇÃO", 145, 21.5);

    doc.setTextColor(0);
    doc.text(`Data: ${new Date().toLocaleDateString("pt-BR")}`, 140, 33);
    doc.text(
      `Vencimento: ${new Date(Date.now() + 86400000 * 2).toLocaleDateString("pt-BR")}`,
      140,
      38,
    );

    autoTable(doc, {
      startY: 50,
      head: [
        [
          "Cód.",
          "Descrição do Produto (Mercadoria)",
          "Embalagen",
          "Quantidade",
          "Preço Unitário",
          "Total Bruto",
        ],
      ],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [40, 40, 40], textColor: [255, 255, 255] },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: "auto" },
        2: { cellWidth: 20, halign: "center" },
        3: { cellWidth: 25, halign: "center" },
        4: { cellWidth: 30, halign: "center" },
        5: { cellWidth: 35, halign: "right" },
      },
    });

    addNotification({
      title: "PDF Gerado",
      message: "Cotação exportada com sucesso.",
      type: "success",
    });

    doc.save(`cotacao-${new Date().getTime()}.pdf`);
  };

  // --- MOCK DATA: Comparador de Preços ---
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisComplete, setAnalysisComplete] = useState(false);
  const [generatedOrders, setGeneratedOrders] = useState<any[]>([]);

  const simulateAnalysis = async () => {
    if (uploadedFiles.length === 0) {
      alert(
        "Por favor, faça o upload de pelo menos uma proposta para análise.",
      );
      return;
    }
    setIsAnalyzing(true);
    setAnalysisComplete(false);
    setAiRecommendation(null);
    setGeneratedOrders([]);

    try {
      const prompt = `
        Analise estas propostas em anexo e consolide as informações para Cotação. Identifique os produtos, as unidades (KG, UN, CX, MT, M2, M3, PACOTE) e faça a equalização de todas as quantidades para encontrar o valor unitário real da unidade de medida do item para que sejam comparáveis, então aponte o de menor valor.
        Exemplo de equalização de medidas: 
        Se um vende "Cimento 50kg" por R$ 42,00 o valor total é R$ 42,00 e o valor unitário do KG é 0.84. Se outro Vende "Cimento 25kg" por R$ 23,00 o KG é 0.92, logo o primeiro fornecedor tem o melhor preço e vence para o "Cimento".
        Retorne TODOS os produtos encontrados, mesmo aqueles que não têm comparação com outros fornecedores.
        Retorne um JSON válido estritamente neste formato:
        {
          "suppliers": ["Fornecedor A", "Fornecedor B"],
          "products": [
             {
               "produto": "Nome do Produto Detectado",
               "qtd": 10,
               "fornecedores": {
                 "Fornecedor A": { "codigo": "12345", "preco": 0.84, "unidadeOriginal": "50 KG", "precoOriginal": 42.00, "valorTotalST": 420.00 }
               }
             }
          ],
          "recommendation": "Breve recomendação estratégica baseada nos riscos."
        }
        
        BANCO DE DADOS DE FORNECEDORES (Histórico conhecido para considerar na avaliação):
        ${JSON.stringify(supplierDatabase, null, 2)}
      `;

      const parts: any[] = [{ text: prompt }];
      for (const file of uploadedFiles) {
        if (file.data) {
          parts.push({
            inlineData: {
              data: file.data.replace(/^data:.*?;base64,/, ""),
              mimeType: file.type,
            },
          });
        }
      }

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: { parts: parts },
        config: {
          responseMimeType: "application/json"
        }
      });

      const text = response.text || "";
      let data: any = {};
      try {
        let cleanText = text.trim();
        const match = cleanText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
        if (match) {
          cleanText = match[1];
        }
        const jsonStart = cleanText.indexOf("{");
        const jsonEnd = cleanText.lastIndexOf("}") + 1;
        if (jsonStart >= 0 && jsonEnd > 0) {
           data = JSON.parse(cleanText.substring(jsonStart, jsonEnd));
        } else {
           data = JSON.parse(cleanText);
        }
      } catch (parseError) {
         console.warn("Failed to parse JSON, falling back", parseError, text);
         throw new Error("Formato de resposta da IA inválido ou não contém os dados esperados");
      }

      setComparisonSuppliers(data.suppliers || []);
      setComparisonData(data.products || []);
      setAiRecommendation(data.recommendation || "");
      setAnalysisComplete(true);

      // Auto-generate editable orders
      const newOrders = (data.suppliers || [])
        .map((name: string) => {
          const winningItems = (data.products || [])
            .filter((item: any) => {
              if (!item?.fornecedores || !item.fornecedores[name]) return false;
              const prices = Object.values(item.fornecedores)
                .map((f: any) => {
                  let p = f.preco;
                  if (typeof p === "string") {
                    p = parseFloat(p.replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", "."));
                  }
                  return Number(p);
                })
                .filter((p) => !isNaN(p) && p > 0);
              if (prices.length === 0) return false;
              const minPrice = Math.min(...prices);
              let myPrice = item.fornecedores[name].preco;
              if (typeof myPrice === "string") {
                myPrice = parseFloat(myPrice.replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", "."));
              }
              return Number(myPrice) === minPrice;
            })
            .map((item: any) => {
              const fData = item.fornecedores[name] || {};
              let packageSize = 1;
              const extractNumbers = String(fData.unidadeOriginal || "").match(
                /\d+/,
              );
              if (extractNumbers) {
                packageSize = parseInt(extractNumbers[0], 10);
              } else {
                const prodMatch = String(item.produto || "").match(
                  /C\/\s*(\d+)|CX\/\s*(\d+)|CAIXA\/\s*(\d+)|(\d+)\s*UN/i,
                );
                if (prodMatch) {
                  packageSize = parseInt(
                    prodMatch[1] ||
                      prodMatch[2] ||
                      prodMatch[3] ||
                      prodMatch[4],
                    10,
                  );
                }
              }
              let precoUnitario = fData.precoOriginal || fData.preco;
              if (typeof precoUnitario === "string") {
                  precoUnitario = parseFloat(precoUnitario.replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", "."));
              }
              
              let mathPreco = fData.preco;
              if (typeof mathPreco === "string") {
                  mathPreco = parseFloat(mathPreco.replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", "."));
              }
              
              let valorTotal = fData.valorTotalST_edited ? fData.valorTotalST : (item.qtd || 1) * packageSize * Number(mathPreco || 0);
              if (typeof valorTotal === "string") {
                  valorTotal = parseFloat(valorTotal.replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", "."));
              }
              
              return {
                id: Math.random().toString(36).substr(2, 9),
                nome: item.produto,
                solicitar: item.qtd || 1,
                precoUnitario: Number(precoUnitario),
                embalagem: fData.unidadeOriginal || "UN",
                packageSize: packageSize,
                valorTotal: Number(valorTotal),
              };
            });

          return {
            id: Math.random().toString(36).substr(2, 9),
            fornecedor: name,
            items: winningItems,
          };
        })
        .filter((order: any) => order.items.length > 0);

      setGeneratedOrders(newOrders);
    } catch (error: any) {
      if (
        error?.status === 429 ||
        error?.status === 503 ||
        error?.message?.includes("quota") ||
        error?.message?.includes("JSON") ||
        error?.message?.includes("JSON") ||
        error?.message?.includes("High demand") ||
        error?.message?.includes("high demand")
      ) {
        addNotification({
          title: "Serviço IA Indisponível",
          message: "Atenção: O serviço da inteligência artificial está temporariamente indisponível. Por favor, tente novamente mais tarde.",
          type: "alert"
        });
      } else {
        console.error("Erro na análise IA:", error);
        addNotification({
          title: "Erro na Análise IA",
          message: "Falha ao processar análise inteligente. Verifique sua conexão. Detalhes: " + error.message,
          type: "alert"
        });
      }
      setAnalysisComplete(false); // Do not show the empty comparative report
    } finally {
      setIsAnalyzing(false);
    }
  };

  const updateOrderQuantity = (
    orderId: string,
    itemId: string,
    newQty: number,
  ) => {
    setGeneratedOrders((orders) =>
      orders.map((order) =>
        order.id === orderId
          ? {
              ...order,
              items: order.items.map((item: any) =>
                item.id === itemId ? { ...item, solicitar: newQty } : item,
              ),
            }
          : order,
      ),
    );
  };

  const removeOrderItem = (orderId: string, itemId: string) => {
    setGeneratedOrders((orders) =>
      orders
        .map((order) =>
          order.id === orderId
            ? {
                ...order,
                items: order.items.filter((item: any) => item.id !== itemId),
              }
            : order,
        )
        .filter((order) => order.items.length > 0),
    );
  };

  const addProductToOrder = (orderId: string) => {
    const newItem = {
      id: Math.random().toString(36).substr(2, 9),
      nome: "Novo Produto",
      solicitar: 1,
      precoUnitario: 0,
    };
    setGeneratedOrders((orders) =>
      orders.map((order) =>
        order.id === orderId
          ? { ...order, items: [...order.items, newItem] }
          : order,
      ),
    );
  };

  const emitFinalOrder = (order: any) => {
    // Gerar PDF do Pedido
    const doc = new jsPDF();
    const tableData = order.items.map((item: any, idx: number) => [
      (idx + 1).toString().padStart(4, "0"),
      item.nome,
      item.embalagem || "UN",
      item.solicitar.toString(),
      item.precoUnitario > 0
        ? `R$ ${item.precoUnitario.toFixed(4).replace(".", ",")}`
        : "",
      item.valorTotal > 0
        ? `R$ ${item.valorTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
        : "",
    ]);

    doc.setFontSize(18);
    doc.text(storeInfo.nome, 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`CNPJ: ${storeInfo.cnpj}`, 14, 28);
    doc.text(storeInfo.endereco, 14, 33);
    doc.text(`${storeInfo.telefone} | ${storeInfo.email}`, 14, 38);

    doc.setFillColor(40, 40, 40);
    doc.rect(140, 15, 60, 10, "F");
    doc.setTextColor(255);
    doc.setFontSize(10);
    doc.text("PEDIDO DE COMPRA", 145, 21.5);

    doc.setTextColor(0);
    doc.text(`Fornecedor: ${order.fornecedor}`, 14, 50);
    doc.text(`Data: ${new Date().toLocaleDateString("pt-BR")}`, 140, 50);

    autoTable(doc, {
      startY: 60,
      head: [
        [
          "Item",
          "Descrição do Produto",
          "Embalagem",
          "Qtd",
          "Preço Unit.",
          "Total Aproximado",
        ],
      ],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [40, 40, 40], textColor: [255, 255, 255] },
    });

    const total = order.items.reduce(
      (acc: number, item: any) =>
        acc + (item.valorTotal || item.solicitar * item.precoUnitario),
      0,
    );

    // Total label
    const finalY = (doc as any).lastAutoTable.finalY || 60;
    doc.setFontSize(12);
    doc.text(
      `TOTAL DO PEDIDO: R$ ${total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
      14,
      finalY + 15,
    );

    doc.save(
      `pedido-${order.fornecedor.replace(/[^a-z0-9]/gi, "_").toLowerCase()}-${new Date().getTime()}.pdf`,
    );

    addNotification({
      title: "Pedido Emitido e PDF Gerado",
      message: `O pedido para ${order.fornecedor} no valor de R$ ${total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} foi enviado com sucesso!`,
      type: "success",
    });

    // Remove o pedido emitido da lista de pendentes
    setGeneratedOrders((prev) => prev.filter((o) => o.id !== order.id));

    // Se não houver mais pedidos, volta para a aba inicial ou mostra sucesso
    if (generatedOrders.length <= 1) {
      alert("Todos os pedidos foram emitidos com sucesso!");
      setAnalysisComplete(false);
      setActiveTab("pedidos");
      setUploadedFiles([]);
    }
  };

  const updateComparisonQuantity = (productIndex: number, newQtd: number) => {
    setComparisonData((prev) => {
      const updated = JSON.parse(JSON.stringify(prev));
      updated[productIndex].qtd = newQtd;
      Object.keys(updated[productIndex].fornecedores || {}).forEach((sup) => {
        if (updated[productIndex].fornecedores[sup]) {
          updated[productIndex].fornecedores[sup].valorTotalST_edited = false;
        }
      });
      return updated;
    });
  };

  const updateComparisonProductField = (
    productIndex: number,
    field: string,
    value: string,
  ) => {
    setComparisonData((prev) => {
      const updated = [...prev];
      updated[productIndex] = { ...updated[productIndex], [field]: value };
      if (field === "produto") {
        Object.keys(updated[productIndex].fornecedores || {}).forEach((sup) => {
          if (updated[productIndex].fornecedores[sup]) {
            updated[productIndex].fornecedores[sup].valorTotalST_edited = false;
          }
        });
      }
      return updated;
    });
  };

  const updateComparisonSupplierField = (
    productIndex: number,
    supplier: string,
    field: string,
    value: any,
  ) => {
    setComparisonData((prev) => {
      const updated = JSON.parse(JSON.stringify(prev));
      const fData = updated[productIndex].fornecedores[supplier] || {};
      fData[field] = value;
      if (field === "preco") {
        fData.precoOriginal = value;
        fData.valorTotalST_edited = false;
      }
      if (field === "valorTotalST") {
        fData.valorTotalST_edited = true;
      }
      if (field === "unidadeOriginal") {
        fData.valorTotalST_edited = false;
      }

      updated[productIndex].fornecedores[supplier] = fData;
      return updated;
    });
  };

  const deleteComparisonProductSpecific = (
    productIndex: number,
    supplier: string,
  ) => {
    setComparisonData((prev) => {
      const updated = JSON.parse(JSON.stringify(prev));
      if (
        updated[productIndex] &&
        updated[productIndex].fornecedores[supplier]
      ) {
        delete updated[productIndex].fornecedores[supplier];
      }
      return updated;
    });
  };

  const addComparisonProductSpecific = (supplier: string) => {
    setComparisonData((prev) => [
      ...prev,
      {
        produto: "",
        qtd: 1,
        fornecedores: {
          [supplier]: {
            codigo: "",
            preco: 0,
            unidadeOriginal: "UN",
            precoOriginal: 0,
            valorTotalST: 0,
            valorTotalST_edited: false,
          },
        },
      },
    ]);
  };

  const handleApproveAll = () => {
    // Regenerate orders based on latest edited comparisonData
    const newOrders = comparisonSuppliers
      .map((name: string) => {
        const winningItems = comparisonData
          .filter((item: any) => {
            if (!item.fornecedores[name]) return false;
            const prices = Object.values(item.fornecedores)
              .map((f: any) => f.preco)
              .filter((p) => !isNaN(p));
            if (prices.length === 0) return false;
            const minPrice = Math.min(...prices);
            return item.fornecedores[name].preco === minPrice;
          })
          .map((item: any) => {
            const fData = item.fornecedores[name] || {};
            let packageSize = 1;
            const extractNumbers = String(fData.unidadeOriginal || "").match(
              /\d+/,
            );
            if (extractNumbers) {
              packageSize = parseInt(extractNumbers[0], 10);
            } else {
              const prodMatch = String(item.produto || "").match(
                /C\/\s*(\d+)|CX\/\s*(\d+)|CAIXA\/\s*(\d+)|(\d+)\s*UN/i,
              );
              if (prodMatch) {
                packageSize = parseInt(
                  prodMatch[1] || prodMatch[2] || prodMatch[3] || prodMatch[4],
                  10,
                );
              }
            }
            return {
              id: Math.random().toString(36).substr(2, 9),
              nome: item.produto,
              solicitar: item.qtd || 1,
              precoUnitario: fData.precoOriginal || fData.preco,
              embalagem: fData.unidadeOriginal || "UN",
              packageSize: packageSize,
              valorTotal: fData.valorTotalST_edited
                ? fData.valorTotalST
                : (item.qtd || 1) * packageSize * (fData.preco || 0),
            };
          });

        return {
          id: Math.random().toString(36).substr(2, 9),
          fornecedor: name,
          items: winningItems,
        };
      })
      .filter((order: any) => order.items.length > 0);

    setGeneratedOrders(newOrders);

    const totalItems = newOrders.reduce(
      (acc, order) =>
        acc + (Array.isArray(order.items) ? order.items.length : 0),
      0,
    );

    addNotification({
      title: "Vencedores Aprovados",
      message: `${totalItems} itens divididos entre ${newOrders.length} fornecedores prontos para emissão.`,
      type: "success",
    });

    // Rola para a área dos pedidos
    const ordersSection = document.getElementById("generated-orders-section");
    if (ordersSection) {
      ordersSection.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleFileClick = (num: number) => {
    setActiveUploadSlot(num);
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const newFilesPromises = Array.from(files).map(async (f) => {
        return new Promise<any>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            const base64 = reader.result as string;
            const base64Data = base64.split(",")[1] || base64;
            let mimeType = f.type;
            if (f.name.toLowerCase().endsWith(".xml")) mimeType = "text/xml";

            resolve({
              name: f.name,
              type: mimeType,
              size: f.size,
              data: base64Data,
            });
          };
          reader.readAsDataURL(f);
        });
      });

      const newFiles = await Promise.all(newFilesPromises);
      setUploadedFiles((prev) => [...prev, ...newFiles]);

      addNotification({
        title: "Arquivos Carregados",
        message: `${newFiles.length} proposta(s) adicionada(s) para análise IA.`,
        type: "success",
      });
    }
    e.target.value = "";
  };

  return (
    <div className="p-8 max-w-[1400px] mx-auto space-y-8 animate-in fade-in duration-500">
      <datalist id="products-list">
        {dbProducts.map((p: any, idx: number) => (
          <option key={idx} value={p.name} />
        ))}
      </datalist>

      {/* Header & Main Actions */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Gestão de Compras & Inteligência
          </h1>
          <p className="text-gray-500 text-lg">
            Gere cotações e compare propostas automaticamente usando IA.
          </p>
        </div>
      </div>

      {/* Navegação de Abas do Módulo */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-1 print:hidden">
        <button
          onClick={() => {
            setActiveTab("cotacao");
            setShowPdfPreview(false);
          }}
          className={`px-5 py-3 text-sm font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "cotacao"
              ? "border-[#5a45ff] text-[#5a45ff] bg-[#5a45ff]/5"
              : "border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50"
          }`}
        >
          <PackagePlus className="w-4 h-4" /> Relatório de Reposição (Gerar
          Cotação)
        </button>
        <button
          onClick={() => {
            setActiveTab("comparador");
            setShowPdfPreview(false);
          }}
          className={`px-5 py-3 text-sm font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "comparador"
              ? "border-[#10b981] text-[#10b981] bg-[#10b981]/5"
              : "border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50"
          }`}
        >
          <Sparkles className="w-4 h-4" /> Comparador de Propostas (Mapa IA)
        </button>
        <button
          onClick={() => {
            setActiveTab("pedidos");
            setShowPdfPreview(false);
          }}
          className={`px-5 py-3 text-sm font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "pedidos"
              ? "border-gray-900 text-gray-900 bg-gray-100"
              : "border-transparent text-gray-500 hover:text-gray-900 hover:bg-gray-50"
          }`}
        >
          <ShoppingBag className="w-4 h-4" /> Pedidos em Andamento
        </button>
      </div>

      {/* CONTEÚDO: ABA COTAÇÃO (Relatório de Saída / Pedido de Compra) */}
      {activeTab === "cotacao" && !showPdfPreview && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Sugestão de Reposição de Estoque
                </h2>
                <div className="flex items-center gap-4 mt-1">
                  <p className="text-sm text-gray-500">
                    Ajuste as quantidades desejadas antes de gerar o PDF para
                    cotação.
                  </p>
                  <div className="flex items-center gap-2 px-3 py-1 bg-indigo-50 rounded-lg border border-indigo-100">
                    <span className="text-[10px] font-black text-indigo-400 uppercase">
                      Fator Segurança:
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      value={safetyFactor}
                      onChange={(e) => setSafetyFactor(Number(e.target.value))}
                      className="w-12 bg-transparent border-none focus:ring-0 p-0 text-xs font-black text-indigo-600"
                    />
                  </div>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={suggestRepositionWithAI}
                  disabled={isSuggestingReposition}
                  className="bg-indigo-600 text-white rounded-xl px-5 py-2.5 flex items-center justify-center gap-2 font-bold hover:bg-indigo-700 transition-all disabled:bg-gray-300 shadow-lg shadow-indigo-200"
                >
                  {isSuggestingReposition ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Sparkles className="w-5 h-5" />
                  )}
                  Sugerir via IA
                </button>
                <button
                  onClick={() => setShowSavedQuotes(!showSavedQuotes)}
                  className="bg-gray-100 text-gray-700 rounded-xl px-5 py-2.5 flex items-center justify-center gap-2 font-bold hover:bg-gray-200 transition-all"
                >
                  <History className="w-5 h-5" />
                  {showSavedQuotes ? "Fechar Histórico" : "Ver Salvas"}
                </button>
                <button
                  onClick={saveCurrentQuote}
                  className="bg-emerald-50 text-emerald-600 rounded-xl px-5 py-2.5 flex items-center justify-center gap-2 font-bold hover:bg-emerald-100 transition-all"
                >
                  <Save className="w-5 h-5" />
                  Salvar Esta Cotação
                </button>
                <button
                  onClick={() => setShowPdfPreview(true)}
                  className="bg-[#5a45ff] hover:bg-[#4a35df] transition-colors text-white rounded-xl px-5 py-2.5 flex items-center justify-center gap-2 font-bold shadow-lg shadow-[#5a45ff]/20"
                >
                  <FileText className="w-5 h-5" />
                  Pré-visualizar PDF de Cotação
                </button>
              </div>
            </div>

            {showSavedQuotes && (
              <div className="mb-8 p-6 bg-gray-50 rounded-2xl border border-gray-200 animate-in slide-in-from-top-2">
                <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-4">
                  Cotações Antigas Salvas
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {savedQuotes.length > 0 ? (
                    savedQuotes.map((quote) => (
                      <div
                        key={quote.id}
                        className="bg-white p-4 rounded-xl border border-gray-100 flex items-center justify-between group shadow-sm"
                      >
                        <div>
                          <p className="font-bold text-gray-900 text-sm">
                            {new Date(quote.date).toLocaleDateString("pt-BR")}{" "}
                            {new Date(quote.date).toLocaleTimeString("pt-BR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                            {quote.items.length} itens registrados
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => loadQuote(quote)}
                            className="p-2 text-[#5a45ff] hover:bg-indigo-50 rounded-lg transition-all"
                            title="Carregar"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteQuote(quote.id)}
                            className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-full py-8 text-center bg-white rounded-xl border border-dashed border-gray-200">
                      <p className="text-gray-400 text-sm">
                        Nenhuma cotação salva encontrada.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-gray-100">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#f8fafc]">
                  <tr className="border-b border-gray-100">
                    <th className="py-3 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-widest">
                      Produto (Falta/Baixo Estoque)
                    </th>
                    <th className="py-3 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-widest">
                      Embalagen
                    </th>
                    <th className="py-3 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-widest">
                      Detalhes/OBS
                    </th>
                    <th className="py-3 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-widest text-center">
                      Estoque Atual
                    </th>
                    <th className="py-3 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-widest text-center">
                      Mínimo Ideal
                    </th>
                    <th className="py-3 px-4 text-[11px] font-bold text-[#5a45ff] uppercase tracking-widest text-center">
                      Sugerido IA
                    </th>
                    <th className="py-3 px-4 text-[11px] font-bold text-gray-900 uppercase tracking-widest text-center">
                      Qtd. a Solicitar
                    </th>
                    <th className="py-3 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-widest text-center">
                      Preço Unitário
                    </th>
                    <th className="py-3 px-4 text-[11px] font-bold text-gray-900 uppercase tracking-widest text-right">
                      Total Bruto
                    </th>
                    <th className="py-3 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-widest text-center">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-gray-50">
                  {restockItems.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-gray-900">
                        <input
                          type="text"
                          list="products-list"
                          value={item.nome}
                          onChange={(e) =>
                            handleItemNameChange(item.id, e.target.value)
                          }
                          className="w-full bg-transparent border-none focus:ring-0 p-0 font-semibold text-gray-900"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={item.embalagem || "UN"}
                          onChange={(e) =>
                            setRestockItems((items) =>
                              items.map((i) =>
                                i.id === item.id
                                  ? { ...i, embalagem: e.target.value }
                                  : i,
                              ),
                            )
                          }
                          className="w-20 bg-white border border-gray-200 rounded-lg p-2 text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/50"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          placeholder="Obs..."
                          value={item.observacao || ""}
                          onChange={(e) =>
                            updateObservation(item.id, e.target.value)
                          }
                          className="w-full bg-white border border-gray-200 rounded-lg p-2 text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/50"
                        />
                      </td>
                      <td className="py-3 px-4 text-center text-rose-600 font-bold">
                        {item.estoque}
                      </td>
                      <td className="py-3 px-4 text-center text-gray-500">
                        {item.min}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-[#5a45ff]/70 bg-indigo-50/30">
                        {item.sugerido}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <input
                          type="number"
                          value={item.solicitar}
                          onChange={(e) =>
                            updateQuantity(item.id, Number(e.target.value))
                          }
                          className="w-20 text-center bg-white border border-gray-200 rounded-lg p-2 font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/50"
                        />
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="relative inline-block w-32">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">
                            R$
                          </span>
                          <input
                            type="number"
                            value={item.precoUnitario}
                            step="0.01"
                            onChange={(e) =>
                              updatePrice(item.id, Number(e.target.value))
                            }
                            className="w-full text-right bg-white border border-gray-200 rounded-lg p-2 pl-9 font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/50"
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <p className="font-bold text-gray-900">
                          R${" "}
                          {(item.solicitar * item.precoUnitario).toLocaleString(
                            "pt-BR",
                            { minimumFractionDigits: 2 },
                          )}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => deleteRestockItem(item.id)}
                          className="p-2 text-gray-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                          title="Remover"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  <tr
                    onClick={addManualItem}
                    className="bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors text-center border-t border-dashed border-gray-200"
                  >
                    <td
                      colSpan={9}
                      className="py-4 text-sm font-semibold text-[#5a45ff] flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" /> Adicionar produto
                      manualmente...
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CONTEÚDO: MODO IMPRESSÃO A4 (PDF) */}
      {activeTab === "cotacao" && showPdfPreview && (
        <div className="space-y-6 print:m-0 print:p-0">
          <div className="flex items-center justify-between print:hidden">
            <button
              onClick={() => setShowPdfPreview(false)}
              className="text-gray-500 py-2 px-4 border border-gray-200 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
            >
              Voltar à Edição
            </button>
            <div className="flex gap-3">
              <button
                onClick={handlePrint}
                className="bg-gray-900 text-white py-2 px-5 rounded-xl font-bold flex items-center gap-2 hover:bg-gray-800 transition-colors"
              >
                <Printer className="w-4 h-4" /> Imprimir
              </button>
              <button
                onClick={generatePDF}
                className="bg-[#10b981] text-white py-2 px-5 rounded-xl font-bold flex items-center gap-2 hover:bg-[#059669] shadow-lg shadow-[#10b981]/20 transition-colors"
              >
                <Download className="w-4 h-4" /> Baixar PDF para Envio
              </button>
            </div>
          </div>

          {/* O documento "A4" */}
          <div className="bg-white mx-auto shadow-2xl overflow-hidden w-full max-w-[210mm] min-h-[297mm] p-12 text-black print:shadow-none print:max-w-none print:w-full print:p-8">
            {/* Header do Documento */}
            <div className="border-b-2 border-gray-800 pb-6 mb-8 flex justify-between items-start">
              <div className="space-y-1">
                <h1 className="text-3xl font-black tracking-tight">
                  {storeInfo.nome}
                </h1>
                <p className="text-sm font-semibold flex items-center gap-1">
                  CNPJ: {storeInfo.cnpj}
                </p>
                <p className="text-sm text-gray-700">{storeInfo.endereco}</p>
                <p className="text-sm text-gray-700">
                  {storeInfo.telefone} | {storeInfo.email}
                </p>
              </div>
              <div className="text-right">
                <h2 className="text-xl font-bold uppercase tracking-widest text-gray-800 border-2 border-gray-800 p-2 inline-block">
                  Pedido de Cotação
                </h2>
                <p className="mt-2 text-sm">
                  Data: {new Date().toLocaleDateString("pt-BR")}
                </p>
                <p className="text-sm">
                  Vencimento:{" "}
                  {new Date(Date.now() + 86400000 * 2).toLocaleDateString(
                    "pt-BR",
                  )}
                </p>
              </div>
            </div>

            {/* Tabela do PDF */}
            <table className="w-full text-left border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100 border-b-2 border-gray-300">
                  <th className="py-3 px-4 font-bold text-sm border-r border-gray-300">
                    Cód.
                  </th>
                  <th className="py-3 px-4 font-bold text-sm border-r border-gray-300">
                    Descrição do Produto (Mercadoria)
                  </th>
                  <th className="py-3 px-4 font-bold text-sm text-center border-r border-gray-300">
                    Embalagen
                  </th>
                  <th className="py-3 px-4 font-bold text-sm text-center border-r border-gray-300">
                    Quantidade
                  </th>
                  <th className="py-3 px-4 font-bold text-sm text-center border-r border-gray-300">
                    Preço Unitário
                  </th>
                  <th className="py-3 px-4 font-bold text-sm text-right">
                    Total Bruto
                  </th>
                </tr>
              </thead>
              <tbody>
                {restockItems
                  .filter((i) => i.solicitar > 0)
                  .map((item, index) => (
                    <tr key={item.id} className="border-b border-gray-300">
                      <td className="py-3 px-4 text-sm font-mono border-r border-gray-300">
                        {item.id.toString().padStart(4, "0")}
                      </td>
                      <td className="py-3 px-4 border-r border-gray-300">
                        <p className="text-sm font-bold">{item.nome}</p>
                      </td>
                      <td className="py-3 px-4 text-sm font-bold text-center border-r border-gray-300">
                        {item.embalagem || "UN"}
                      </td>
                      <td className="py-3 px-4 text-sm font-bold text-center border-r border-gray-300">
                        {item.solicitar}
                      </td>
                      <td className="py-3 px-4 text-sm text-center border-r border-gray-300 font-bold">
                        {item.precoUnitario > 0
                          ? `R$ ${item.precoUnitario.toFixed(2).replace(".", ",")}`
                          : ""}
                      </td>
                      <td className="py-3 px-4 text-sm text-right font-black">
                        {item.precoUnitario > 0
                          ? `R$ ${(item.solicitar * item.precoUnitario).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                          : ""}
                      </td>
                    </tr>
                  ))}
                {[1, 2, 3].map((i) => (
                  <tr key={`empty-${i}`} className="border-b border-gray-300">
                    <td className="py-5 border-r border-gray-300"></td>
                    <td className="border-r border-gray-300"></td>
                    <td className="border-r border-gray-300"></td>
                    <td className="border-r border-gray-300"></td>
                    <td className="border-r border-gray-300"></td>
                    <td></td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-16 text-center">
              <div className="w-64 border-t border-gray-400 mx-auto pt-2">
                <p className="text-sm font-bold">Setor de Compras</p>
                <p className="text-xs">{storeInfo.nome}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONTEÚDO: ABA COMPARADOR (MAPA IA) */}
      {activeTab === "comparador" && (
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-[#0f172a] to-[#1e293b] rounded-3xl p-8 shadow-xl text-white relative overflow-hidden">
            <div className="absolute right-0 top-0 w-96 h-96 bg-[#5a45ff]/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />
            <div className="relative z-10 flex flex-col md:flex-row gap-6 items-center">
              <div className="w-16 h-16 bg-[#5a45ff]/20 rounded-2xl flex items-center justify-center shrink-0 border border-[#5a45ff]/30">
                <Sparkles className="w-8 h-8 text-[#818cf8]" />
              </div>
              <div>
                <h2 className="text-2xl font-bold mb-2">
                  Mapa de Cotação Inteligente (OCR + IA)
                </h2>
                <p className="text-blue-100 text-sm max-w-2xl">
                  Recebeu as propostas dos distribuidores? Faça o upload dos
                  PDFs ou Imagens abaixo. Nossa IA irá ler os documentos,
                  alinhar as mercadorias idênticas e separar{" "}
                  <strong className="text-emerald-400">o melhor preço</strong>{" "}
                  para você não perder dinheiro.
                </p>
              </div>
            </div>
          </div>

          {!analysisComplete ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Upload Zone Principal */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="col-span-1 md:col-span-2 lg:col-span-1 bg-white border-2 border-dashed border-gray-200 rounded-3xl p-8 flex flex-col items-center justify-center text-center transition-all cursor-pointer group hover:border-[#5a45ff] hover:bg-[#5a45ff]/5 min-h-[250px]"
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    multiple
                    accept=".pdf,.xml,image/*"
                    onChange={handleFileChange}
                  />
                  <div className="w-14 h-14 bg-gray-50 rounded-full flex items-center justify-center mb-4 shadow relative transition-colors group-hover:bg-white text-gray-400 group-hover:text-[#5a45ff]">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <p className="font-bold mb-1 text-gray-700">
                    Anexar Propostas
                  </p>
                  <p className="text-[11px] text-gray-400 uppercase tracking-widest font-bold">
                    PDF, XML ou Imagens
                  </p>
                  <p className="text-[10px] text-gray-400 mt-2">
                    Você pode selecionar múltiplos arquivos para comparar preços
                    simultaneamente.
                  </p>
                </div>

                {/* Lista de Arquivos Carregados */}
                <div className="col-span-1 md:col-span-2 lg:col-span-2 bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">
                      Documentos na Fila ({uploadedFiles.length})
                    </h4>
                    {uploadedFiles.length > 0 && (
                      <button
                        onClick={() => setUploadedFiles([])}
                        className="text-[10px] font-bold text-rose-500 hover:bg-rose-50 px-2 py-1 rounded-lg"
                      >
                        Limpar Tudo
                      </button>
                    )}
                  </div>

                  <div className="flex-1 overflow-auto max-h-[160px] space-y-2 pr-2 custom-scrollbar">
                    {uploadedFiles.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-gray-300 py-4">
                        <FileText className="w-8 h-8 opacity-20 mb-2" />
                        <p className="text-xs italic">
                          Nenhum arquivo anexado ainda.
                        </p>
                      </div>
                    ) : (
                      uploadedFiles.map((file, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100 animate-in slide-in-from-right-2 duration-300"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-indigo-500 shadow-sm">
                              <FileDown className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-gray-900 truncate max-w-[200px]">
                                {file.name}
                              </p>
                              <p className="text-[9px] text-gray-400 font-medium uppercase">
                                {(file.size / 1024).toFixed(1)} KB
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() =>
                              setUploadedFiles((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            className="p-2 text-gray-400 hover:text-rose-500 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Supplier Database Section (Contexto) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {Object.entries(supplierDatabase).map(([name, data]) => (
                  <div
                    key={name}
                    className="bg-white/50 backdrop-blur-sm p-4 rounded-2xl border border-white/20 flex flex-col gap-3 shadow-sm"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-[11px] font-black text-gray-400 uppercase tracking-tighter">
                        {name}
                      </span>
                      <div
                        className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                          data.risco === "Baixo"
                            ? "bg-emerald-100 text-emerald-700"
                            : data.risco === "Médio"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        Risco {data.risco}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex-1">
                        <div className="flex justify-between text-[9px] font-bold text-gray-500 mb-1">
                          <span>Eficiência Entrega</span>
                          <span>{data.entrega}%</span>
                        </div>
                        <div className="w-full bg-gray-200 h-1 rounded-full overflow-hidden">
                          <div
                            className="bg-indigo-500 h-full"
                            style={{ width: `${data.entrega}%` }}
                          />
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[8px] font-bold text-gray-400 uppercase">
                          Saúde Fin.
                        </p>
                        <p className="text-sm font-black text-gray-900">
                          {data.saude}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {!analysisComplete && (
            <div className="flex flex-col items-center gap-6 mt-4">
              <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row items-center gap-4 w-full max-w-xl">
                <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 shrink-0">
                  <Coins className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">
                    Limite de Orçamento (R$)
                  </label>
                  <input
                    type="number"
                    value={budgetLimit}
                    onChange={(e) => setBudgetLimit(Number(e.target.value))}
                    className="w-full text-xl font-black text-gray-900 bg-transparent border-none outline-none focus:ring-0 p-0"
                  />
                </div>
              </div>

              <button
                onClick={simulateAnalysis}
                disabled={isAnalyzing}
                className={`px-12 py-5 rounded-2xl font-black flex items-center gap-4 transition-all text-white shadow-2xl ${
                  isAnalyzing
                    ? "bg-gray-400 cursor-not-allowed scale-95"
                    : "bg-gradient-to-r from-[#5a45ff] to-[#4a35df] hover:scale-105 shadow-[#5a45ff]/40"
                }`}
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span>Processando inteligência de mercado...</span>
                  </>
                ) : (
                  <>
                    <BrainCircuit className="w-6 h-6" />
                    <div className="text-left">
                      <p className="text-sm font-bold opacity-90 uppercase tracking-tighter text-white">
                        Executar Analista
                      </p>
                      <p className="text-[10px] opacity-70">
                        Otimizar compra: R$ {budgetLimit.toLocaleString()}
                      </p>
                    </div>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Resultado da Análise */}
          {analysisComplete && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
              {/* AI Insight Box */}
              {aiRecommendation && (
                <div className="bg-white border-2 border-indigo-100 rounded-[2.5rem] p-8 shadow-xl relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50/50 blur-[100px] -translate-y-1/2 translate-x-1/2"></div>
                  <button 
                    onClick={() => setAiRecommendation(null)}
                    className="absolute top-6 right-6 p-2 bg-indigo-50 text-indigo-400 hover:text-indigo-600 hover:bg-indigo-100 rounded-full transition-colors z-20 opacity-0 group-hover:opacity-100"
                    title="Fechar insight"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
                        <BrainCircuit className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-lg font-black text-gray-900 tracking-tight">
                          Recomendação Estratégica IA
                        </h4>
                        <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest">
                          Analista de Compras v1.0
                        </p>
                      </div>
                    </div>

                    <div className="prose prose-sm max-w-none prose-p:text-gray-600 prose-headings:text-gray-900 prose-strong:text-indigo-700 prose-ul:list-disc prose-li:text-gray-600 bg-indigo-50/30 p-6 rounded-2xl border border-indigo-100/50">
                      <ReactMarkdown>{aiRecommendation}</ReactMarkdown>
                    </div>

                    <div className="mt-6 flex flex-col md:flex-row items-center justify-between gap-4 border-t border-indigo-100 pt-6">
                      <div className="flex items-center gap-2 text-indigo-900">
                        <AlertCircle className="w-4 h-4" />
                        <span className="text-xs font-bold italic">
                          Esta análise prioriza saúde de estoque vs menor custo
                          global.
                        </span>
                      </div>
                      <button
                        onClick={() => setAnalysisComplete(false)}
                        className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-indigo-600 hover:bg-indigo-50 px-4 py-2 rounded-xl transition-all"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Refazer Análise
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-white rounded-3xl p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                      <CheckCircle2 className="w-6 h-6 text-emerald-500" />{" "}
                      Comparativo Concluído
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                      3 propostas analisadas. O sistema já destacou as melhores
                      opções de compra.
                    </p>
                  </div>
                  <button
                    onClick={handleApproveAll}
                    className="bg-[#10b981] hover:bg-[#059669] transition-colors text-white py-2.5 px-6 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-[#10b981]/20"
                  >
                    Aprovar Vencedores e Gerar Pedidos
                  </button>
                </div>

                <div className="overflow-x-auto pb-4">
                  <div className="flex gap-6 min-w-max">
                    {comparisonSuppliers.map((supplier, sIdx) => (
                      <div
                        key={sIdx}
                        className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex-1 min-w-[600px]"
                      >
                        <div className="p-3 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
                          <h4 className="text-sm font-black text-indigo-700 uppercase tracking-wider flex items-center gap-2">
                            <Building2 className="w-4 h-4" />
                            {supplier}
                          </h4>
                          <button
                            onClick={() => {
                              const supplierItems = comparisonData
                                .filter((item) => item.fornecedores[supplier])
                                .map((item: any) => {
                                  const fData =
                                    item.fornecedores[supplier] || {};
                                  let packageSize = 1;
                                  const extractNumbers = String(
                                    fData.unidadeOriginal || "",
                                  ).match(/\d+/);
                                  if (extractNumbers) {
                                    packageSize = parseInt(
                                      extractNumbers[0],
                                      10,
                                    );
                                  } else {
                                    const prodMatch = String(
                                      item.produto || "",
                                    ).match(
                                      /C\/\s*(\d+)|CX\/\s*(\d+)|CAIXA\/\s*(\d+)|(\d+)\s*UN/i,
                                    );
                                    if (prodMatch) {
                                      packageSize = parseInt(
                                        prodMatch[1] ||
                                          prodMatch[2] ||
                                          prodMatch[3] ||
                                          prodMatch[4],
                                        10,
                                      );
                                    }
                                  }
                                  const valorTotal = fData.valorTotalST_edited
                                    ? fData.valorTotalST
                                    : (item.qtd || 1) *
                                      packageSize *
                                      (fData.preco || 0);
                                  return {
                                    id: Math.random().toString(36).substr(2, 9),
                                    nome: item.produto,
                                    solicitar: item.qtd || 1,
                                    precoUnitario:
                                      fData.precoOriginal || fData.preco,
                                    embalagem: fData.unidadeOriginal || "UN",
                                    valorTotal: valorTotal,
                                  };
                                });

                              if (supplierItems.length === 0) {
                                alert(
                                  `Não há itens associados para o fornecedor ${supplier}`,
                                );
                                return;
                              }

                              const total = supplierItems.reduce(
                                (acc, item) => acc + (item.valorTotal || 0),
                                0,
                              );

                              const doc = new jsPDF();
                              const tableData = supplierItems.map(
                                (item: any, idx: number) => [
                                  (idx + 1).toString().padStart(4, "0"),
                                  item.nome,
                                  item.embalagem || "UN",
                                  item.solicitar.toString(),
                                  item.precoUnitario > 0
                                    ? `R$ ${item.precoUnitario.toFixed(4).replace(".", ",")}`
                                    : "",
                                  item.valorTotal > 0
                                    ? `R$ ${item.valorTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                                    : "",
                                ],
                              );

                              doc.setFontSize(18);
                              doc.text(storeInfo.nome, 14, 20);
                              doc.setFontSize(10);
                              doc.setTextColor(100);
                              doc.text(`CNPJ: ${storeInfo.cnpj}`, 14, 28);
                              doc.text(storeInfo.endereco, 14, 33);
                              doc.text(
                                `${storeInfo.telefone} | ${storeInfo.email}`,
                                14,
                                38,
                              );

                              doc.setFillColor(40, 40, 40);
                              doc.rect(140, 15, 60, 10, "F");
                              doc.setTextColor(255);
                              doc.setFontSize(10);
                              doc.text("PEDIDO DE COMPRA", 145, 21.5);

                              doc.setTextColor(0);
                              doc.text(`Fornecedor: ${supplier}`, 14, 50);
                              doc.text(
                                `Data: ${new Date().toLocaleDateString("pt-BR")}`,
                                140,
                                50,
                              );

                              autoTable(doc, {
                                startY: 60,
                                head: [
                                  [
                                    "Item",
                                    "Descrição do Produto",
                                    "Embalagem",
                                    "Qtd",
                                    "Preço Unit.",
                                    "Total Aproximado",
                                  ],
                                ],
                                body: tableData,
                                theme: "grid",
                                headStyles: {
                                  fillColor: [40, 40, 40],
                                  textColor: [255, 255, 255],
                                },
                              });

                              const finalY =
                                (doc as any).lastAutoTable.finalY || 60;
                              doc.setFontSize(12);
                              doc.text(
                                `TOTAL DO PEDIDO: R$ ${total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
                                14,
                                finalY + 15,
                              );

                              doc.save(
                                `pedido-${supplier.replace(/[^a-z0-9]/gi, "_").toLowerCase()}-${new Date().getTime()}.pdf`,
                              );
                            }}
                            className="text-xs bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                          >
                            <Printer className="w-3.5 h-3.5" /> PDF
                          </button>
                        </div>
                        <table className="w-full text-left border-collapse text-[13px]">
                          <thead>
                            <tr className="bg-gray-100/50 border-b border-gray-200">
                              <th className="py-2.5 px-3 font-bold text-gray-700 w-16">
                                Código
                              </th>
                              <th className="py-2.5 px-3 font-bold text-gray-700">
                                Nome do Produto
                              </th>
                              <th className="py-2.5 px-3 font-bold text-gray-700">
                                Embalagem
                              </th>
                              <th className="py-2.5 px-3 font-bold text-gray-700 text-center w-16">
                                Qtde
                              </th>
                              <th className="py-2.5 px-3 font-bold text-gray-700 text-right w-24">
                                Preço Unitário
                              </th>
                              <th className="py-2.5 px-3 font-bold text-gray-700 text-right w-24">
                                Valor Total (+ST)
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {comparisonData
                              .map((row, idx) => ({
                                ...row,
                                originalIndex: idx,
                              }))
                              .filter((row) => row.fornecedores[supplier])
                              .sort((a, b) => {
                                const countA = Object.keys(
                                  a.fornecedores,
                                ).length;
                                const countB = Object.keys(
                                  b.fornecedores,
                                ).length;
                                if (countA !== countB) return countB - countA;
                                return a.produto.localeCompare(b.produto);
                              })
                              .map((row, rIdx) => {
                                const prices = Object.values(row.fornecedores)
                                  .map((f: any) => f.preco)
                                  .filter((p) => !isNaN(p));
                                const minPrice = Math.min(...prices);
                                const maxPrice = Math.max(...prices);
                                const hasMultiple = prices.length > 1;

                                const fData =
                                  (row.fornecedores[supplier] as any) || {};

                                let packageSize = 1;
                                const extractNumbers = String(
                                  fData.unidadeOriginal || "",
                                ).match(/\d+/);
                                if (extractNumbers) {
                                  packageSize = parseInt(extractNumbers[0], 10);
                                } else {
                                  const prodMatch = String(
                                    row.produto || "",
                                  ).match(
                                    /C\/\s*(\d+)|CX\/\s*(\d+)|CAIXA\/\s*(\d+)|(\d+)\s*UN/i,
                                  );
                                  if (prodMatch) {
                                    packageSize = parseInt(
                                      prodMatch[1] ||
                                        prodMatch[2] ||
                                        prodMatch[3] ||
                                        prodMatch[4],
                                      10,
                                    );
                                  }
                                }

                                const computedValorTotalST =
                                  (row.qtd || 1) *
                                  packageSize *
                                  (fData.preco || 0);
                                const displayValorTotalST =
                                  fData.valorTotalST_edited
                                    ? fData.valorTotalST || ""
                                    : computedValorTotalST
                                      ? computedValorTotalST.toFixed(2)
                                      : "";

                                const isMin =
                                  fData.preco === minPrice && hasMultiple;
                                const isMax =
                                  fData.preco === maxPrice && hasMultiple;

                                let textColor = "text-gray-700";
                                let bgColor =
                                  "bg-transparent hover:bg-gray-50/50";

                                if (isMin && fData.preco) {
                                  textColor = "text-emerald-700 font-bold";
                                  bgColor =
                                    "bg-emerald-50 hover:bg-emerald-100/50";
                                } else if (isMax && fData.preco) {
                                  textColor = "text-rose-700";
                                  bgColor = "bg-rose-50 hover:bg-rose-100/50";
                                }

                                const codigo = fData.codigo || "";

                                return (
                                  <tr
                                    key={rIdx}
                                    className={`h-[45px] transition-colors border-l-4 ${isMin && fData.preco ? "border-l-emerald-500" : isMax && fData.preco ? "border-l-rose-500" : "border-l-transparent"} ${bgColor}`}
                                  >
                                    <td
                                      className={`py-2 px-3 font-mono text-xs ${textColor}`}
                                    >
                                      <input
                                        value={codigo}
                                        placeholder="Código"
                                        onChange={(e) =>
                                          updateComparisonSupplierField(
                                            row.originalIndex,
                                            supplier,
                                            "codigo",
                                            e.target.value,
                                          )
                                        }
                                        className="w-16 bg-transparent border-none focus:ring-1 focus:ring-indigo-500 outline-none p-0 text-xs"
                                      />
                                    </td>
                                    <td className={`py-2 px-3 ${textColor}`}>
                                      <div className="flex items-center gap-2">
                                        <button
                                          onClick={() =>
                                            deleteComparisonProductSpecific(
                                              row.originalIndex,
                                              supplier,
                                            )
                                          }
                                          className="text-gray-300 hover:text-red-500 transition-colors"
                                          title="Excluir produto deste fornecedor"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                        <input
                                          value={row.produto}
                                          placeholder="Nome do Produto"
                                          onChange={(e) =>
                                            updateComparisonProductField(
                                              row.originalIndex,
                                              "produto",
                                              e.target.value,
                                            )
                                          }
                                          className="w-full bg-transparent border-none focus:ring-1 focus:ring-indigo-500 outline-none p-0"
                                        />
                                      </div>
                                    </td>
                                    <td
                                      className={`py-2 px-3 uppercase text-[11px] font-bold ${textColor}`}
                                    >
                                      <input
                                        value={fData.unidadeOriginal || "UN"}
                                        onChange={(e) =>
                                          updateComparisonSupplierField(
                                            row.originalIndex,
                                            supplier,
                                            "unidadeOriginal",
                                            e.target.value,
                                          )
                                        }
                                        className="w-10 bg-transparent border-none focus:ring-1 focus:ring-indigo-500 outline-none p-0 uppercase"
                                      />
                                    </td>
                                    <td className={`py-2 px-3 text-center`}>
                                      <input
                                        type="number"
                                        value={row.qtd || 1}
                                        onChange={(e) =>
                                          updateComparisonQuantity(
                                            row.originalIndex,
                                            Number(e.target.value),
                                          )
                                        }
                                        className={`w-14 bg-white/50 border border-gray-200 text-center rounded px-1 py-0.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] ${textColor}`}
                                      />
                                    </td>
                                    <td
                                      className={`py-2 px-3 text-right font-mono ${textColor}`}
                                    >
                                      <div className="flex items-center justify-end gap-1">
                                        <span>R$</span>
                                        <input
                                          type="number"
                                          step="0.0001"
                                          value={fData.preco || ""}
                                          onChange={(e) =>
                                            updateComparisonSupplierField(
                                              row.originalIndex,
                                              supplier,
                                              "preco",
                                              Number(e.target.value),
                                            )
                                          }
                                          className="w-20 bg-transparent border-none focus:ring-1 focus:ring-indigo-500 outline-none p-0 text-right"
                                        />
                                      </div>
                                    </td>
                                    <td
                                      className={`py-2 px-3 text-right font-mono font-bold ${textColor}`}
                                    >
                                      <div className="flex items-center justify-end gap-1">
                                        <span>R$</span>
                                        <input
                                          type="number"
                                          step="0.01"
                                          value={displayValorTotalST}
                                          onChange={(e) =>
                                            updateComparisonSupplierField(
                                              row.originalIndex,
                                              supplier,
                                              "valorTotalST",
                                              Number(e.target.value),
                                            )
                                          }
                                          className="w-20 bg-transparent border-none focus:ring-1 focus:ring-indigo-500 outline-none p-0 text-right font-bold"
                                        />
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                        <div className="p-3 border-t border-gray-100/50 bg-gray-50 text-center">
                          <button
                            onClick={() =>
                              addComparisonProductSpecific(supplier)
                            }
                            className="text-xs text-indigo-500 font-bold hover:text-indigo-700 uppercase tracking-widest inline-flex items-center gap-1"
                          >
                            <PackagePlus className="w-4 h-4" />
                            Adicionar Pós-Orçamento a esta planilha
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  id="generated-orders-section"
                  className="mt-8 pt-8 border-t border-gray-100"
                >
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center text-emerald-600 shadow-sm">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-lg font-black text-gray-900 leading-tight">
                        Pedidos Sugeridos (Divisão por Fornecedor)
                      </h4>
                      <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">
                        Baseado no melhor custo-benefício encontrado
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {generatedOrders.map((order) => (
                      <div
                        key={order.id}
                        className="bg-gray-50 rounded-[2rem] p-6 border border-gray-200 flex flex-col h-full hover:shadow-lg transition-shadow"
                      >
                        <div className="flex justify-between items-center mb-4">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-gray-400" />
                            <span className="font-black text-xs uppercase tracking-widest text-[#5a45ff]">
                              {order.fornecedor}
                            </span>
                          </div>
                          <button
                            onClick={() => addProductToOrder(order.id)}
                            className="p-2 bg-white rounded-lg border border-gray-200 text-gray-400 hover:text-emerald-500 hover:border-emerald-200 transition-colors"
                            title="Adicionar Produto"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="space-y-3 flex-1 overflow-auto max-h-[300px] mb-6 pr-2 custom-scrollbar">
                          {order.items.map((item: any) => (
                            <div
                              key={item.id}
                              className="bg-white p-4 rounded-2xl border border-gray-100 flex flex-col gap-3 group relative"
                            >
                              <div className="flex justify-between items-start">
                                <div className="flex-1 min-w-0">
                                  <input
                                    className="font-bold text-gray-900 text-sm bg-transparent border-none focus:ring-0 w-full p-0 leading-tight truncate"
                                    list="products-list"
                                    value={item.nome}
                                    onChange={(e) => {
                                      setGeneratedOrders((orders) =>
                                        orders.map((o) =>
                                          o.id === order.id
                                            ? {
                                                ...o,
                                                items: o.items.map((i: any) =>
                                                  i.id === item.id
                                                    ? {
                                                        ...i,
                                                        nome: e.target.value,
                                                      }
                                                    : i,
                                                ),
                                              }
                                            : o,
                                        ),
                                      );
                                    }}
                                  />
                                  <p className="text-[10px] text-gray-400 font-bold uppercase">
                                    Preço: R$ {item.precoUnitario.toFixed(2)}
                                  </p>
                                </div>
                                <button
                                  onClick={() =>
                                    removeOrderItem(order.id, item.id)
                                  }
                                  className="text-gray-300 hover:text-rose-500 transition-colors p-1"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center bg-gray-50 rounded-xl px-3 py-1 border border-gray-100">
                                  <span className="text-[10px] font-black text-gray-400 mr-2 uppercase">
                                    Qtd:
                                  </span>
                                  <input
                                    type="number"
                                    className="w-12 bg-transparent border-none focus:ring-0 text-sm font-black text-gray-900 p-0 text-center"
                                    value={item.solicitar || 0}
                                    onChange={(e) =>
                                      updateOrderQuantity(
                                        order.id,
                                        item.id,
                                        Number(e.target.value),
                                      )
                                    }
                                  />
                                </div>
                                <p className="font-bold text-sm text-gray-900">
                                  R${" "}
                                  {(item.solicitar * item.precoUnitario)
                                    .toFixed(2)
                                    .replace(".", ",")}
                                </p>
                              </div>
                            </div>
                          ))}

                          <button
                            onClick={() => addProductToOrder(order.id)}
                            className="w-full py-4 border-2 border-dashed border-gray-200 rounded-2xl text-xs font-bold text-gray-400 hover:border-[#5a45ff] hover:text-[#5a45ff] hover:bg-white transition-all flex items-center justify-center gap-2 mt-2"
                          >
                            <Plus className="w-4 h-4" />
                            Adicionar produto manualmente...
                          </button>
                        </div>

                        <div className="pt-4 border-t border-gray-200 mt-auto">
                          <div className="flex justify-between items-center mb-4">
                            <span className="text-gray-500 font-bold text-xs uppercase tracking-widest">
                              Total Pedido:
                            </span>
                            <span className="text-xl font-black text-gray-900">
                              R${" "}
                              {order.items
                                .reduce(
                                  (acc: number, item: any) =>
                                    acc + item.solicitar * item.precoUnitario,
                                  0,
                                )
                                .toLocaleString("pt-BR", {
                                  minimumFractionDigits: 2,
                                })}
                            </span>
                          </div>
                          <button
                            onClick={() => emitFinalOrder(order)}
                            className="w-full bg-white border-2 border-gray-900 text-gray-900 py-3 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-gray-900 hover:text-white transition-all shadow-sm"
                          >
                            Emitir Pedido Final
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-3 bg-blue-50 text-blue-800 p-4 rounded-xl text-sm">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <p>
                    Resultados extraídos via OCR/IA das propostas anexadas. Ao
                    clicar em <strong>Aprovar Vencedores</strong>, o sistema
                    pode separar os pedidos gerando 2 compras distintas: uma
                    para a Dist. Central e outra para Atacadão Construção,
                    economizando o máximo possível.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CONTEÚDO: ABA PEDIDOS (Mock da aba anterior só pra manter coerencia) */}
      {activeTab === "pedidos" && (
        <div className="bg-white rounded-3xl p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 flex items-center justify-center h-[400px]">
          <div className="text-center">
            <Truck className="w-16 h-16 text-gray-200 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-gray-700">
              Acompanhamento de Entregas
            </h3>
            <p className="text-gray-400 mt-2">
              Nenhum pedido ativo aguardando faturamento (NFe).
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
