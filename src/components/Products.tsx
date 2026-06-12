import React, { useState, useRef, useEffect, useMemo, useCallback, useLayoutEffect } from "react";
import { FixedSizeList } from "react-window";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  Plus,
  FileText,
  ChevronDown,
  LayoutGrid,
  List,
  FileSpreadsheet,
  Edit2,
  Trash2,
  Calendar,
  Filter,
  ArrowUpRight,
  ArrowLeft,
  Package,
  Barcode,
  Tag,
  Sparkles,
  Image as ImageIcon,
  MapPin,
  Calendar as CalendarIcon,
  Clock,
  AlertCircle,
  X,
  Save,
} from "lucide-react";
import { Product, MOCK_PRODUCTS } from "../types";
import { useNotifications } from "./NotificationProvider";
import { logAuditAction } from "../utils/audit";
import { getExpirationStatus } from "../utils/expiration";

function useElementSize<T extends HTMLElement = HTMLDivElement>() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        if (entry.contentBoxSize || entry.contentRect) {
          const newWidth = entry.contentRect.width;
          const newHeight = entry.contentRect.height;
          setSize(prev => {
            if (Math.abs(prev.width - newWidth) > 1 || Math.abs(prev.height - newHeight) > 1) {
              return { width: newWidth, height: newHeight };
            }
            return prev;
          });
        }
      }
    });

    observer.observe(ref.current);
    const rect = ref.current.getBoundingClientRect();
    setSize({ width: rect.width, height: rect.height });

    return () => observer.disconnect();
  }, []);

  return { ref, size };
}

interface VirtualizedListContext {
  products: Product[];
  handleEditProduct: (p: Product) => void;
  handleDeleteProduct: (p: Product) => void;
  calculateMargin: (cost: number, price: number) => number;
  formatCurrency: (value: number) => string;
  itemsPerRow?: number;
}

const ProductListRow = ({ index, style, data }: { index: number, style: React.CSSProperties, data: VirtualizedListContext }) => {
  const product = data.products[index];
  if (!product) return null;
  const expStatus = getExpirationStatus(product.expiryDate);
  return (
    <div style={style} className="border-b border-gray-50 flex items-center bg-white hover:bg-gray-50/50 transition-colors group">
      <div className="w-[35%] px-6 flex items-center gap-3">
        <img
          src={product.imageUrl}
          className="w-10 h-10 rounded-lg object-cover"
          referrerPolicy="no-referrer"
        />
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-bold text-gray-900 uppercase truncate">
              {product.name}
            </p>
            {expStatus && (
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm border ${expStatus.colorClass} truncate whitespace-nowrap`}>
                {expStatus.text}
              </span>
            )}
          </div>
          <p className="text-[10px] font-mono text-gray-400">
            {product.barcode}
          </p>
        </div>
      </div>
      <div className="w-[20%] px-6">
        <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-1 rounded uppercase tracking-widest">
          {product.category}
        </span>
      </div>
      <div className="w-[15%] px-6">
        <p className="text-sm font-black text-[#5a45ff]">
          {data.formatCurrency(product.price)}
        </p>
      </div>
      <div className="w-[15%] px-6">
        <p className="text-sm font-bold text-gray-900">
          {product.stock} un
        </p>
      </div>
      <div className="w-[15%] px-6 text-right">
        <div className="flex flex-row-reverse items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => data.handleDeleteProduct(product)}
            className="p-2 text-gray-400 hover:text-rose-500 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => data.handleEditProduct(product)}
            className="p-2 text-gray-400 hover:text-[#5a45ff] transition-colors"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

const ProductGridRow = ({ index, style, data }: { index: number, style: React.CSSProperties, data: VirtualizedListContext }) => {
  const itemsPerRow = data.itemsPerRow || 1;
  const startIndex = index * itemsPerRow;
  const rowProducts = data.products.slice(startIndex, startIndex + itemsPerRow);
  
  return (
    <div style={style} className="flex gap-6 pb-6 px-1">
      {rowProducts.map((product) => {
        const margin = data.calculateMargin(product.cost, product.price);
        const expStatus = getExpirationStatus(product.expiryDate);
        return (
          <div
            key={product.id}
            className="flex-1 min-w-0 bg-white rounded-[2.5rem] overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-gray-100 hover:shadow-xl hover:translate-y-[-4px] transition-all duration-300 group flex flex-col"
            style={{ maxWidth: `calc(${100 / itemsPerRow}% - ${(24 * (itemsPerRow - 1)) / itemsPerRow}px)` }}
          >
            <div className="relative aspect-[4/3] bg-gray-50 overflow-hidden">
              <img
                src={product.imageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute top-4 left-4 flex flex-col gap-2 items-start">
                <span className="bg-white/90 backdrop-blur px-3 py-1 rounded-lg text-[10px] font-black text-gray-800 uppercase tracking-widest shadow-sm">
                  {product.category}
                </span>
                {expStatus && (
                  <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-sm border ${expStatus.colorClass}`}>
                    {expStatus.text}
                  </span>
                )}
              </div>
              <div className="absolute top-4 right-4 flex gap-2 translate-y-[-10px] opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                <button
                  onClick={() => data.handleEditProduct(product)}
                  className="p-2 bg-white rounded-lg shadow-lg text-[#5a45ff] hover:bg-white transition-all active:scale-95 border border-gray-50"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => data.handleDeleteProduct(product)}
                  className="p-2 bg-white rounded-lg shadow-lg text-rose-500 hover:bg-white transition-all active:scale-95 border border-gray-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-4 flex-1 flex flex-col">
              <div className="space-y-1">
                <div className="flex justify-between items-start gap-2">
                  <h3 className="font-black text-gray-900 leading-tight uppercase text-sm line-clamp-2 min-h-[2.5rem]">
                    {product.name}
                  </h3>
                  <span className="text-[10px] font-mono text-gray-400 shrink-0 mt-0.5">
                    {product.barcode}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-end mt-auto pt-2">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                    Preço de Venda
                  </p>
                  <p className="text-xl font-black text-[#5a45ff] leading-none">
                    {data.formatCurrency(product.price)}
                  </p>
                </div>
                <div className="text-right space-y-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                    Estoque
                  </p>
                  <p className="text-xl font-black text-gray-900 leading-none flex items-baseline justify-end gap-1">
                    {product.stock}{" "}
                    <span className="text-sm font-medium text-gray-400">
                      un
                    </span>
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-50 flex justify-between items-center">
                <div className="space-y-0.5">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                    Custo
                  </p>
                  <p className="text-xs font-bold text-gray-700">
                    {data.formatCurrency(product.cost)}
                  </p>
                </div>
                <div className="text-right space-y-0.5">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                    Margem
                  </p>
                  <p className="text-xs font-black text-green-500 flex items-center justify-end">
                    <ArrowUpRight className="w-3 h-3 mr-0.5" />+
                    {margin.toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export function Products() {
  const { addNotification } = useNotifications();
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  // ... rest of state
  const { ref: containerRef, size: containerSize } = useElementSize<HTMLDivElement>();
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  // Data State
  const [products, setProducts] = useState<Product[]>([]);
  const [isProductsLoaded, setIsProductsLoaded] = useState(false);

  useEffect(() => {
    import("../utils/db").then(({ getProductsDb }) => {
      getProductsDb().then((saved) => {
        setProducts(saved.length > 0 ? saved : MOCK_PRODUCTS);
        setIsProductsLoaded(true);
      });
    });
  }, []);

  const [registeredSuppliers] = useState(() => {
    const saved = localStorage.getItem("db_fornecedores");
    return saved ? JSON.parse(saved) : [];
  });

  const [registeredLocations, setRegisteredLocations] = useState<string[]>(
    () => {
      const saved = localStorage.getItem("db_locations");
      return saved
        ? JSON.parse(saved)
        : [
            "Corredor A",
            "Corredor B",
            "Prateleira 1",
            "Prateleira 2",
            "Estoque Central",
          ];
    },
  );

  // Filter states
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todas");
  const [stockFilter, setStockFilter] = useState("Todos");
  const [sortOrder, setSortOrder] = useState("Nome");

  // Form state
  const [productName, setProductName] = useState("");
  const [barcode, setBarcode] = useState("");
  const [internalCode, setInternalCode] = useState("");
  const [category, setCategory] = useState("");
  const [supplier, setSupplier] = useState("");
  const [unit, setUnit] = useState("UN");
  const [ncm, setNcm] = useState("");
  const [location, setLocation] = useState("");
  const [isPerishable, setIsPerishable] = useState(false);
  const [expiryDate, setExpiryDate] = useState("");
  const [cost, setCost] = useState<number>(0);
  const [profit, setProfit] = useState<number>(30);
  const [salePrice, setSalePrice] = useState<number>(0);
  const [initialStock, setInitialStock] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(5);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isManagingLocations, setIsManagingLocations] = useState(false);
  const [isQuickEditingInline, setIsQuickEditingInline] = useState(false);
  const [originalLocationName, setOriginalLocationName] = useState("");
  const [editingLocationIndex, setEditingLocationIndex] = useState<
    number | null
  >(null);
  const [tempLocationName, setTempLocationName] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const xmlInputRef = useRef<HTMLInputElement>(null);

  const handleXMLUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const xmlText = event.target?.result as string;
          // Simple naive XML parser for NFE just to demonstrate functionality
          // Real mapping would depend on the XML structure
          if (xmlText.includes("<det")) {
            const parser = new DOMParser();
            const xmlDoc = parser.parseFromString(xmlText, "text/xml");
            const detNodes = xmlDoc.getElementsByTagName("det");

            let addedCount = 0;
            const newProducts: Product[] = [];

            for (let i = 0; i < detNodes.length; i++) {
              const prodNode = detNodes[i].getElementsByTagName("prod")[0];
              if (prodNode) {
                const name =
                  prodNode.getElementsByTagName("xProd")[0]?.textContent || "";
                const code =
                  prodNode.getElementsByTagName("cProd")[0]?.textContent || "";
                const priceStr =
                  prodNode.getElementsByTagName("vUnCom")[0]?.textContent ||
                  "0";
                const quantityStr =
                  prodNode.getElementsByTagName("qCom")[0]?.textContent || "0";

                if (name) {
                  newProducts.push({
                    id: Math.random().toString(36).substr(2, 9),
                    name: name.substring(0, 100), // Max length
                    barcode:
                      code ||
                      Math.random().toString(36).substr(2, 8).toUpperCase(),
                    cost: parseFloat(priceStr),
                    price: parseFloat(priceStr) * 1.5, // 50% profit margin mock
                    stock: parseInt(quantityStr, 10) || 1,
                    location: "Estoque",
                    category: "Sem Categoria",
                  } as Product);
                  addedCount++;
                }
              }
            }

            if (addedCount > 0) {
              setProducts((prev) => [...prev, ...newProducts]);
              addNotification({
                title: "XML Importado",
                message: `${addedCount} produtos importados com sucesso da Nota Fiscal.`,
                type: "success",
              });
            } else {
              throw new Error("Nenhum produto (tag <prod>) encontrado.");
            }
          } else {
            throw new Error("Formato XML não suportado.");
          }
        } catch (error) {
          addNotification({
            title: "Erro de Importação",
            message: `Não foi possível ler os produtos do XML.`,
            type: "alert",
          });
        }
      };
      reader.readAsText(file);
    }
    // reset input
    if (xmlInputRef.current) xmlInputRef.current.value = "";
  };

  // Persistence
  useEffect(() => {
    if (isProductsLoaded) {
      import("../utils/db").then(({ saveProductsDb }) =>
        saveProductsDb(products),
      );
    }
  }, [products, isProductsLoaded]);

  useEffect(() => {
    localStorage.setItem("db_locations", JSON.stringify(registeredLocations));
  }, [registeredLocations]);

  // Categories list for filter
  const categories = useMemo(() => [
    "Todas",
    ...Array.from(new Set(products.map((p) => p.category))).sort((a, b) =>
      (a || "").localeCompare(b || ""),
    ),
  ], [products]);

  // Implementação de busca fuzzy: ignora acentos e caracteres especiais
  const normalizeStr = (str: string) =>
    str
      ? str
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
      : "";

  const normalizedProducts = useMemo(() => {
    return products.map(p => ({
      ...p,
      _normName: normalizeStr(p.name),
      _normBarcode: normalizeStr(p.barcode),
      _normInternalCode: p.internalCode ? normalizeStr(p.internalCode) : "",
    }));
  }, [products]);

  // Filtering Logic
  const filteredProducts = useMemo(() => {
    const normalizedSearchTerm = normalizeStr(searchTerm);
    return normalizedProducts
      .filter((p) => {
        // 1. Search Term (Barcode or Name)
        const matchesSearch =
          p._normName.includes(normalizedSearchTerm) ||
          p._normBarcode.includes(normalizedSearchTerm) ||
          p._normInternalCode.includes(normalizedSearchTerm);

        // 2. Category Filter
        const matchesCategory =
          selectedCategory === "Todas" || p.category === selectedCategory;

        // 3. Stock Status Filter
        let matchesStock = true;
        if (stockFilter === "Baixo Estoque")
          matchesStock = p.stock <= (p.minStock || 5) && p.stock > 0;
        if (stockFilter === "Sem Estoque") matchesStock = p.stock === 0;
        if (stockFilter === "Disponível")
          matchesStock = p.stock > (p.minStock || 5);

        // 4. Date Filter (using createdAt)
        let matchesDate = true;
        if (startDate) {
          const start = new Date(startDate);
          const itemDate = p.createdAt ? new Date(p.createdAt) : null;
          if (itemDate && itemDate < start) matchesDate = false;
        }
        if (endDate && matchesDate) {
          const end = new Date(endDate);
          const itemDate = p.createdAt ? new Date(p.createdAt) : null;
          if (itemDate && itemDate > end) matchesDate = false;
        }

        return matchesSearch && matchesCategory && matchesStock && matchesDate;
      })
      .map(({ _normName, _normBarcode, _normInternalCode, ...product }) => product as Product)
      .sort((a, b) => {
        // Sorting Logic
        if (sortOrder === "Categoria")
          return (a.category || "").localeCompare(b.category || "");
        if (sortOrder === "Nome")
          return (a.name || "").localeCompare(b.name || "");
        if (sortOrder === "Preço Cresc") return a.price - b.price;
        if (sortOrder === "Preço Decresc") return b.price - a.price;
        if (sortOrder === "Estoque Cresc") return a.stock - b.stock;
        if (sortOrder === "Estoque Decresc") return b.stock - a.stock;
        return 0;
      });
  }, [normalizedProducts, products, searchTerm, selectedCategory, stockFilter, startDate, endDate, sortOrder]);

  const handleExportCSV = () => {
    if (filteredProducts.length === 0) {
      addNotification({
        title: "Nenhum produto",
        message: "Não há produtos para exportar no filtro atual.",
        type: "warning",
      });
      return;
    }

    const headers = [
      "ID",
      "Código de Barras",
      "Código Interno",
      "Nome",
      "Categoria",
      "Preço de Custo (R$)",
      "Preço de Venda (R$)",
      "Estoque",
      "Estoque Mínimo",
      "Marca/Fornecedor",
      "NCM",
      "Unidade",
      "Localização"
    ];

    const generateCSVRow = (row: any[]) => {
      return row
        .map((field) => {
          if (field === null || field === undefined) return '""';
          const stringField = String(field);
          // If the string contains a comma, quote or newline, encapsulate in quotes
          if (stringField.includes(',') || stringField.includes('"') || stringField.includes('\n')) {
            return `"${stringField.replace(/"/g, '""')}"`;
          }
          return stringField;
        })
        .join(',');
    };

    const csvContent = [
      generateCSVRow(headers),
      ...filteredProducts.map((p) =>
        generateCSVRow([
          p.id,
          p.barcode || "",
          p.internalCode || "",
          p.name || "",
          p.category || "",
          p.cost.toFixed(2).replace(".", ","),
          p.price.toFixed(2).replace(".", ","),
          p.stock || 0,
          p.minStock || 0,
          p.supplier || "",
          p.ncm || "",
          p.unit || "",
          p.location || ""
        ])
      ),
    ].join("\n");

    // Adicionado BOM universal para UTF-8 para o Excel reconhecer os acentos
    const BOM = "\uFEFF";
    const blob = new Blob([BOM + csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.setAttribute("download", `estoque_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addNotification({
      title: "Exportado com sucesso",
      message: `${filteredProducts.length} produtos foram exportados para CSV.`,
      type: "success",
    });
  };

  const calculateMargin = (cost: number, price: number) => {
    if (!cost || cost <= 0) return 0;
    return ((price - cost) / cost) * 100;
  };

  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  };

  const handleCostChange = (val: number) => {
    setCost(val);
    setSalePrice(val * (1 + profit / 100));
  };

  const handleProfitChange = (val: number) => {
    setProfit(val);
    setSalePrice(cost * (1 + val / 100));
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerImageUpload = () => {
    fileInputRef.current?.click();
  };

  const handleAddLocation = () => {
    if (location.trim() && !registeredLocations.includes(location.trim())) {
      setRegisteredLocations((prev) => [...prev, location.trim()]);
      addNotification({
        title: "Sucesso",
        message: `Localização "${location.trim()}" cadastrada com sucesso.`,
        type: "success",
      });
    } else if (!location.trim()) {
      addNotification({
        title: "Erro",
        message: "Digite um nome para a localização.",
        type: "alert",
      });
    } else {
      addNotification({
        title: "Aviso",
        message: "Esta localização já está cadastrada.",
        type: "warning",
      });
    }
  };

  const handleUpdateLocation = (index: number) => {
    if (!tempLocationName.trim()) return;

    const newLocations = [...registeredLocations];
    const oldName = newLocations[index];
    newLocations[index] = tempLocationName.trim();

    setRegisteredLocations(newLocations);
    setEditingLocationIndex(null);
    setTempLocationName("");

    // Update products that use this location
    setProducts((prev) =>
      prev.map((p) =>
        p.location === oldName
          ? { ...p, location: tempLocationName.trim() }
          : p,
      ),
    );

    addNotification({
      title: "Sucesso",
      message: "Localização atualizada com sucesso.",
      type: "success",
    });
  };

  const handleQuickEditLocation = () => {
    const trimmedLocation = location.trim();
    if (!trimmedLocation) {
      setIsManagingLocations(true);
      return;
    }

    const index = registeredLocations.findIndex(
      (loc) => loc.toLowerCase() === trimmedLocation.toLowerCase(),
    );

    if (index !== -1) {
      if (isQuickEditingInline) {
        addNotification({
          title: "Aviso",
          message: "Esta localização já está em modo de edição!",
          type: "warning",
        });
      } else {
        setIsQuickEditingInline(true);
        setOriginalLocationName(registeredLocations[index]);
        addNotification({
          title: "Pronto!",
          message: "Pronto para editar. Altere o nome e clique em salvar.",
          type: "success",
        });
      }
    } else {
      setIsManagingLocations(true);
      addNotification({
        title: "Gerenciar",
        message:
          "Localização não encontrada na lista. Abrindo gerenciador geral.",
        type: "info",
      });
    }
  };

  const handleSaveQuickEdit = () => {
    if (!location.trim()) return;

    const index = registeredLocations.indexOf(originalLocationName);
    if (index !== -1) {
      const newLocations = [...registeredLocations];
      newLocations[index] = location.trim();

      setRegisteredLocations(newLocations);

      // Update products that use this location
      setProducts((prev) =>
        prev.map((p) =>
          p.location === originalLocationName
            ? { ...p, location: location.trim() }
            : p,
        ),
      );

      setIsQuickEditingInline(false);
      setOriginalLocationName("");

      addNotification({
        title: "Sucesso!",
        message: "Localização atualizada e aplicada em todos os produtos.",
        type: "success",
      });
    }
  };

  const handleDeleteLocation = (index: number) => {
    const locationToRemove = registeredLocations[index];
    setRegisteredLocations((prev) => prev.filter((_, i) => i !== index));

    addNotification({
      title: "Removido",
      message: `Localização "${locationToRemove}" removida.`,
      type: "info",
    });
  };

  const handleRegister = () => {
    setValidationError(null);

    // Basic Validation
    if (!productName.trim()) {
      setValidationError("O nome do produto é obrigatório.");
      return;
    }

    if (editingProductId) {
      // Duplicate Checks for Editing (checking other products)
      const nameExists = products.some(
        (p) =>
          p.id !== editingProductId &&
          p.name &&
          p.name.toLowerCase() === productName.toLowerCase().trim(),
      );
      if (nameExists) {
        setValidationError("Outro produto já possui este nome.");
        return;
      }
      if (barcode && barcode.trim()) {
        const barcodeExists = products.some(
          (p) => p.id !== editingProductId && p.barcode === barcode.trim(),
        );
        if (barcodeExists) {
          // Warning notification instead of blocking
          addNotification({
            title: "Aviso de Código de Barras",
            message: "Este Código de Barras já está vinculado a outro produto.",
            type: "warning",
          });
        }
      }
    } else {
      // Duplicate Checks for New Products
      const nameExists = products.some(
        (p) =>
          p.name && p.name.toLowerCase() === productName.toLowerCase().trim(),
      );
      if (nameExists) {
        setValidationError("Já existe um produto cadastrado com este nome.");
        return;
      }

      if (barcode && barcode.trim()) {
        const barcodeExists = products.some(
          (p) => p.barcode === barcode.trim(),
        );
        if (barcodeExists) {
          // Warning notification instead of blocking
          addNotification({
            title: "Aviso de Código de Barras",
            message: "Este Código de Barras já está vinculado a outro produto.",
            type: "warning",
          });
        }
      }
    }

    const currentEditingId = editingProductId;

    // Create product data object
    const finalProductData: Product = {
      id: currentEditingId || Math.random().toString(36).substring(2, 9),
      name: productName.trim(),
      barcode: barcode ? barcode.trim() : "",
      internalCode: internalCode ? internalCode.trim() : "",
      category: category ? category.trim() : "HIDRAULICA",
      supplier: supplier ? supplier.trim() : "",
      unit: unit ? unit.trim() : "UN",
      ncm: ncm ? ncm.trim() : "",
      location: location ? location.trim() : "",
      isPerishable,
      expiryDate: isPerishable ? expiryDate : undefined,
      cost,
      price: salePrice,
      stock: initialStock,
      minStock,
      imageUrl: imagePreview || "https://picsum.photos/seed/product/400/300",
      createdAt: currentEditingId
        ? products.find((p) => p.id === currentEditingId)?.createdAt ||
          new Date().toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0],
    };

    setProducts((prev) => {
      if (currentEditingId) {
        logAuditAction(
          "Edição de Produto",
          `O produto ${finalProductData.name} (ID: ${finalProductData.id}) foi editado com saldo de ${finalProductData.stock}.`,
        );
        return prev.map((p) =>
          p.id === currentEditingId ? finalProductData : p,
        );
      } else {
        logAuditAction(
          "Novo Produto Cadastro",
          `O produto ${finalProductData.name} (ID: ${finalProductData.id}) foi cadastrado com saldo de ${finalProductData.stock}.`,
        );
        return [finalProductData, ...prev];
      }
    });

    // Close form and reset
    setIsAddingProduct(false);
    resetForm();
  };

  const handleDeleteProduct = (product: Product) => {
    setProductToDelete(product);
  };

  const confirmDeleteProduct = () => {
    if (productToDelete) {
      setProducts((prev) => prev.filter((p) => p.id !== productToDelete.id));
      logAuditAction(
        "Exclusão de Produto",
        `O produto ${productToDelete.name} (ID: ${productToDelete.id}) foi excluído do estoque.`,
      );
      addNotification({
        title: "Produto Excluído",
        message: "Produto removido com sucesso.",
        type: "info",
      });
      setProductToDelete(null);
    }
  };

  const handleEditProduct = (product: Product) => {
    setValidationError(null);
    setEditingProductId(product.id);
    setProductName(product.name);
    setBarcode(product.barcode);
    setInternalCode(product.internalCode || "");
    setCategory(product.category);
    setSupplier(product.supplier || "");
    setUnit(product.unit || "");
    setNcm(product.ncm || "");
    setLocation(product.location || "");
    setIsPerishable(product.isPerishable || false);
    setExpiryDate(product.expiryDate || "");
    setCost(product.cost);
    setProfit(
      Math.round(((product.price - product.cost) / product.cost) * 100) || 30,
    );
    setSalePrice(product.price);
    setInitialStock(product.stock);
    setMinStock(product.minStock || 0);
    setImagePreview(product.imageUrl || null);
    setIsAddingProduct(true);
  };

  const resetForm = () => {
    setEditingProductId(null);
    setProductName("");
    setBarcode("");
    setInternalCode("");
    setCategory("");
    setSupplier("");
    setUnit("UN");
    setNcm("");
    setLocation("");
    setIsPerishable(false);
    setExpiryDate("");
    setCost(0);
    setProfit(30);
    setSalePrice(0);
    setInitialStock(0);
    setMinStock(5);
    setImagePreview(null);
    setValidationError(null);
  };

  if (isAddingProduct) {
    return (
      <div className="p-8 max-w-[1400px] mx-auto space-y-8 animate-in slide-in-from-bottom-4 duration-500">
        <input
          type="file"
          ref={xmlInputRef}
          onChange={handleXMLUpload}
          accept=".xml"
          className="hidden"
        />
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                setIsAddingProduct(false);
                resetForm();
              }}
              className="p-2 bg-white border border-gray-100 rounded-xl shadow-sm hover:bg-gray-50 transition-all text-gray-500"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-3xl font-black text-gray-900 tracking-tight">
                Gestão de Estoque
              </h1>
              <p className="text-gray-500 font-medium mt-1">
                Controle total de mercadorias, custos e níveis de estoque.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <button className="bg-white border border-gray-100 text-gray-600 px-4 py-2 rounded-xl flex items-center gap-2 font-bold shadow-sm hover:bg-gray-50 transition-all focus:outline-none">
              <LayoutGrid className="w-4 h-4 text-[#5a45ff]" />
              Lista
            </button>
            <button
              onClick={() => {
                resetForm();
                setIsAddingProduct(true);
              }}
              className="bg-[#5a45ff] text-white px-6 py-2 rounded-xl flex items-center gap-2 font-bold shadow-lg hover:bg-[#4a35ff] transition-all focus:outline-none"
            >
              <Plus className="w-4 h-4" />
              Novo
            </button>
            <button
              onClick={() => xmlInputRef.current?.click()}
              className="bg-white border border-gray-100 text-gray-600 px-4 py-2 rounded-xl flex items-center gap-2 font-bold shadow-sm hover:bg-gray-50 transition-all"
            >
              <FileText className="w-4 h-4 text-purple-500" />
              XML
            </button>
          </div>
        </div>

        {validationError && (
          <div className="bg-rose-50 border border-rose-100 p-4 rounded-2xl flex items-center gap-3 text-rose-600 animate-in slide-in-from-top-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="font-bold text-sm tracking-tight">
              {validationError}
            </span>
          </div>
        )}

        <div className="bg-white rounded-[2rem] sm:rounded-[3rem] p-6 sm:p-10 shadow-xl border border-gray-50 flex flex-col gap-8 sm:gap-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12 xl:gap-x-20 gap-y-10">
            {/* Left Column: Informações Básicas */}
            <div className="space-y-8">
              <div className="flex items-center gap-3 text-[#5a45ff]">
                <Package className="w-6 h-6" />
                <h2 className="text-xl font-black text-gray-900">
                  Informações Básicas
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-6">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                      Nome do Produto
                    </label>
                    <button className="text-[10px] font-bold text-[#5a45ff]/60 flex items-center gap-1 hover:text-[#5a45ff] transition-colors uppercase">
                      <Sparkles className="w-3 h-3" /> Corrigir com IA
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      list="product-names"
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      placeholder="Ex: Teclado Mecânico RGB"
                      className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                    />
                    <Package className="w-5 h-5 text-gray-300 absolute right-4 top-1/2 -translate-y-1/2" />
                    <datalist id="product-names">
                      {products.map((p) => (
                        <option key={p.id} value={p.name} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                    Código de Barras
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      placeholder="Ex: 789..."
                      className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700 font-mono"
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center justify-center gap-1 text-gray-300">
                      <div className="w-0.5 h-4 bg-current"></div>
                      <div className="w-0.5 h-4 bg-current"></div>
                      <div className="w-0.5 h-4 bg-current"></div>
                      <div className="w-0.5 h-4 bg-current"></div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                      Categoria
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        list="category-names"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        placeholder="Ex: Periféricos"
                        className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                      />
                      <Tag className="w-5 h-5 text-gray-300 absolute right-4 top-1/2 -translate-y-1/2" />
                      <datalist id="category-names">
                        {Array.from(new Set(products.map((p) => p.category)))
                          .sort((a, b) => (a || "").localeCompare(b || ""))
                          .map((cat) => (
                            <option key={cat} value={cat} />
                          ))}
                      </datalist>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                      Fornecedor
                    </label>
                    <input
                      type="text"
                      list="supplier-names"
                      value={supplier}
                      onChange={(e) => setSupplier(e.target.value)}
                      placeholder="Ex: Distribuidora Tech"
                      className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                    />
                    <datalist id="supplier-names">
                      {registeredSuppliers.length > 0 ? (
                        registeredSuppliers.map((s: any) => (
                          <option key={s.id} value={s.empresa} />
                        ))
                      ) : (
                        <>
                          <option value="Distribuidora Tech" />
                          <option value="Votorantim Cimentos" />
                          <option value="Tigre Tubos e Conexões" />
                          <option value="Bosch Ferramentas" />
                        </>
                      )}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                      Cód. Interno
                    </label>
                    <input
                      type="text"
                      value={internalCode}
                      onChange={(e) => setInternalCode(e.target.value)}
                      placeholder="Ex: 001"
                      className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-3 sm:py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700 font-mono"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                      Unidade
                    </label>
                    <input
                      type="text"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder="Ex: UN"
                      className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-3 sm:py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                    />
                  </div>
                  <div className="space-y-2 col-span-2 sm:col-span-1">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                      NCM
                    </label>
                    <input
                      type="text"
                      value={ncm}
                      onChange={(e) => setNcm(e.target.value)}
                      placeholder="Ex: 8471..."
                      className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-3 sm:py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                    />
                  </div>
                </div>

                {/* Localização e Validade */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                          Localização (Estoque)
                        </label>
                        <button
                          onClick={handleQuickEditLocation}
                          type="button"
                          className="p-1 text-gray-300 hover:text-[#5a45ff] transition-colors rounded-lg hover:bg-gray-50"
                          title="Editar Localização Selecionada"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        onClick={handleAddLocation}
                        type="button"
                        title="Cadastrar Localização"
                        className="text-[10px] font-bold text-[#5a45ff]/60 flex items-center gap-1 hover:text-[#5a45ff] transition-colors uppercase"
                      >
                        <Plus className="w-3 h-3" /> Cadastrar Local
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        list="location-list"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Ex: Corredor A, Prateleira 2"
                        className={`w-full ${isQuickEditingInline ? "bg-amber-50 border-amber-300 ring-2 ring-amber-100" : "bg-[#f8fafc] border-gray-100"} border rounded-2xl px-5 py-3 sm:py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700`}
                      />
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                        {isQuickEditingInline ? (
                          <>
                            <button
                              onClick={() => {
                                setIsQuickEditingInline(false);
                                setLocation(originalLocationName);
                              }}
                              className="p-1.5 bg-gray-100 text-gray-400 rounded-lg hover:bg-gray-200"
                              title="Cancelar"
                            >
                              <X className="w-4 h-4" />
                            </button>
                            <button
                              onClick={handleSaveQuickEdit}
                              className="p-1.5 bg-amber-500 text-white rounded-lg hover:bg-amber-600 shadow-sm"
                              title="Salvar Alteração"
                            >
                              <Save className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <MapPin className="w-5 h-5 text-gray-300" />
                        )}
                      </div>
                      <datalist id="location-list">
                        {registeredLocations.map((loc, idx) => (
                          <option key={idx} value={loc} />
                        ))}
                      </datalist>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                        Mercadoria Perecível?
                      </label>
                      <button
                        onClick={() => setIsPerishable(!isPerishable)}
                        className={`w-12 h-6 rounded-full transition-all relative ${isPerishable ? "bg-[#5a45ff]" : "bg-gray-200"}`}
                      >
                        <div
                          className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all shadow-sm ${isPerishable ? "left-7" : "left-1"}`}
                        ></div>
                      </button>
                    </div>

                    <div
                      className={`transition-all duration-300 ${isPerishable ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-[-10px] scale-95 pointer-events-none absolute"}`}
                    >
                      <div className="relative">
                        <input
                          type="date"
                          value={expiryDate}
                          onChange={(e) => setExpiryDate(e.target.value)}
                          className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-3 sm:py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium text-gray-700"
                        />
                        <CalendarIcon className="w-5 h-5 text-gray-300 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    {!isPerishable && (
                      <div className="h-[60px] bg-gray-50 border border-dashed border-gray-200 rounded-2xl flex items-center justify-center">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          Validade não aplicável
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Precificação e Estoque */}
            <div className="space-y-8">
              <div className="flex items-center gap-3 text-[#5a45ff]">
                <Plus className="w-6 h-6" />
                <h2 className="text-xl font-black text-gray-900">
                  Precificação e Estoque
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                    Custo por Item
                  </label>
                  <input
                    type="number"
                    value={cost}
                    onChange={(e) => handleCostChange(Number(e.target.value))}
                    placeholder="0.00"
                    className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-black text-gray-700"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                    Lucro (%)
                  </label>
                  <input
                    type="number"
                    value={profit}
                    onChange={(e) => handleProfitChange(Number(e.target.value))}
                    placeholder="30"
                    className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-black text-gray-700"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                    Preço de Venda
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={salePrice.toFixed(2)}
                      readOnly
                      className="w-full bg-[#edf0ff] border border-transparent rounded-2xl px-5 py-4 focus:outline-none transition-all font-black text-[#5a45ff]"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                    Custo Total Lote
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formatCurrency(cost * initialStock)}
                    className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none transition-all font-black text-gray-700"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                    Estoque Inicial
                  </label>
                  <input
                    type="number"
                    value={initialStock}
                    onChange={(e) => setInitialStock(Number(e.target.value))}
                    placeholder="0"
                    className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-black text-gray-700"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                    Estoque Mínimo
                  </label>
                  <input
                    type="number"
                    value={minStock}
                    onChange={(e) => setMinStock(Number(e.target.value))}
                    placeholder="5"
                    className="w-full bg-[#f8fafc] border border-transparent rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-black text-gray-700"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6 pt-10">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageChange}
                  accept="image/*"
                  className="hidden"
                />
                <div
                  onClick={triggerImageUpload}
                  className="w-full sm:w-32 h-32 border-2 border-dashed border-gray-200 rounded-[2rem] overflow-hidden flex flex-col items-center justify-center text-gray-400 hover:bg-gray-50 hover:border-[#5a45ff]/30 transition-all cursor-pointer group"
                >
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <ImageIcon className="w-8 h-8 opacity-20 group-hover:opacity-40" />
                      <span className="text-[10px] font-black uppercase tracking-widest mt-2">
                        Foto
                      </span>
                    </>
                  )}
                </div>
                <div className="flex-1 w-full space-y-4">
                  <p className="text-sm text-gray-400 font-medium leading-relaxed">
                    Certifique-se de que todas as informações de precificação
                    estão corretas para garantir a margem de lucro desejada.
                  </p>
                  <button
                    onClick={handleRegister}
                    className="w-full bg-[#5a45ff] text-white py-5 rounded-[1.5rem] font-black text-lg shadow-xl shadow-[#5a45ff]/20 hover:bg-[#4a35ff] hover:translate-y-[-2px] active:translate-y-0 transition-all flex items-center justify-center gap-3"
                  >
                    <Plus className="w-6 h-6" />
                    {editingProductId
                      ? "Salvar Alterações"
                      : "Cadastrar Mercadoria"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 max-w-[1400px] mx-auto space-y-8 animate-in fade-in duration-500">
      <input
        type="file"
        ref={xmlInputRef}
        onChange={handleXMLUpload}
        accept=".xml"
        className="hidden"
      />
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start gap-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
            Gestão de Estoque
          </h1>
          <p className="text-gray-500 font-medium mt-1">
            Controle total de mercadorias, custos e níveis de estoque.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <button
            onClick={() => setViewMode(viewMode === "grid" ? "list" : "grid")}
            className="flex-1 sm:flex-none bg-white border border-gray-100 text-gray-600 px-4 py-2 rounded-xl flex items-center justify-center gap-2 font-bold shadow-sm hover:bg-gray-50 transition-all"
          >
            {viewMode === "grid" ? (
              <List className="w-4 h-4 text-[#5a45ff]" />
            ) : (
              <LayoutGrid className="w-4 h-4 text-[#5a45ff]" />
            )}
            {viewMode === "grid" ? "Lista" : "Grade"}
          </button>
          <button
            onClick={() => {
              resetForm();
              setIsAddingProduct(true);
            }}
            className="flex-1 sm:flex-none bg-white border border-gray-100 text-gray-600 px-4 py-2 rounded-xl flex items-center justify-center gap-2 font-bold shadow-sm hover:bg-gray-50 transition-all font-sans"
          >
            <Plus className="w-4 h-4 text-gray-400" />
            Novo
          </button>
          <button
            onClick={() => xmlInputRef.current?.click()}
            className="flex-1 sm:flex-none bg-white border border-gray-100 text-gray-600 px-4 py-2 rounded-xl flex items-center justify-center gap-2 font-bold shadow-sm hover:bg-gray-50 transition-all"
          >
            <FileText className="w-4 h-4 text-purple-500" />
            XML
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-[2.5rem] p-4 sm:p-6 shadow-sm border border-gray-100 space-y-6 text-sm">
        <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-6">
          <div className="relative flex-1 max-w-2xl w-full">
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nome ou código de barras..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#f8fafc] border border-transparent rounded-[1.25rem] pl-12 pr-4 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium"
            />
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-3">
            <div className="bg-[#f8fafc] p-1 rounded-xl flex border border-gray-100">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-lg transition-all ${viewMode === "grid" ? "bg-white shadow-sm text-[#5a45ff]" : "text-gray-400"}`}
              >
                <LayoutGrid className="w-5 h-5" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-2 rounded-lg transition-all ${viewMode === "list" ? "bg-white shadow-sm text-[#5a45ff]" : "text-gray-400"}`}
              >
                <List className="w-5 h-5" />
              </button>
            </div>
            <button 
              onClick={handleExportCSV}
              className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-sm hover:bg-gray-50 transition-all font-sans"
            >
              <FileSpreadsheet className="w-4 h-4 text-green-600" />
              <span className="hidden sm:inline">Exportar CSV</span>
              <span className="sm:hidden">CSV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 sm:gap-6 pt-2 text-[11px] font-bold text-gray-400 uppercase tracking-widest">
          <div className="flex items-center gap-4">
            <span className="shrink-0">Início:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-[#f8fafc] border border-gray-100 rounded-lg px-2 py-1.5 flex items-center gap-2 text-gray-600 focus:outline-none focus:ring-1 focus:ring-[#5a45ff]/20"
            />
            <span className="shrink-0">Fim:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-[#f8fafc] border border-gray-100 rounded-lg px-2 py-1.5 flex items-center gap-2 text-gray-600 focus:outline-none focus:ring-1 focus:ring-[#5a45ff]/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <span>Cat:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-[#f8fafc] border border-gray-100 rounded-lg px-3 py-1.5 text-gray-600 focus:outline-none min-w-[120px] appearance-none cursor-pointer"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span>Est:</span>
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="bg-[#f8fafc] border border-gray-100 rounded-lg px-3 py-1.5 text-gray-600 focus:outline-none min-w-[120px] appearance-none cursor-pointer"
            >
              <option value="Todos">Todos</option>
              <option value="Disponível">Disponível</option>
              <option value="Baixo Estoque">Baixo Estoque</option>
              <option value="Sem Estoque">Sem Estoque</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span>Ord:</span>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="bg-[#f8fafc] border border-gray-100 rounded-lg px-3 py-1.5 text-gray-600 focus:outline-none min-w-[120px] appearance-none cursor-pointer"
            >
              <option value="Nome">Nome (A-Z)</option>
              <option value="Categoria">Categoria (A-Z)</option>
              <option value="Preço Cresc">Preço (Menor)</option>
              <option value="Preço Decresc">Preço (Maior)</option>
              <option value="Estoque Cresc">Estoque (Menor)</option>
              <option value="Estoque Decresc">Estoque (Maior)</option>
            </select>
          </div>

          <div className="ml-auto lowercase tracking-normal font-normal text-gray-400">
            {filteredProducts.length} itens encontrados
          </div>
        </div>
      </div>

      {/* View Content */}
      <div ref={containerRef} className="flex-1 w-full" style={{ minHeight: '600px', height: 'calc(100vh - 350px)' }}>
          {containerSize.width > 100 && (() => {
            const width = containerSize.width;
            const height = containerSize.height;
            const itemsPerRow = viewMode === "grid" 
              ? (width >= 1024 ? 4 : width >= 640 ? 2 : 1) 
              : 1;
            const rowCount = Math.ceil(filteredProducts.length / itemsPerRow);
            
            const contextData: VirtualizedListContext = {
              products: filteredProducts,
              handleEditProduct,
              handleDeleteProduct,
              calculateMargin,
              formatCurrency,
              itemsPerRow
            };

            return viewMode === "grid" ? (
              <FixedSizeList
                height={height}
                width={width}
                itemCount={rowCount}
                itemSize={420}
                itemData={contextData}
                style={{ overflowX: 'hidden' }}
              >
                {ProductGridRow}
              </FixedSizeList>
            ) : (
              <div className="bg-white rounded-[2rem] border border-gray-100 overflow-hidden shadow-sm h-full flex flex-col">
                <div className="flex bg-gray-50/50 border-b border-gray-100 uppercase tracking-widest text-gray-400 font-black text-[10px]">
                  <div className="w-[35%] px-6 py-5">Produto</div>
                  <div className="w-[20%] px-6 py-5">Categoria</div>
                  <div className="w-[15%] px-6 py-5">Preço</div>
                  <div className="w-[15%] px-6 py-5">Estoque</div>
                  <div className="w-[15%] px-6 py-5 text-right">Ações</div>
                </div>
                <div className="flex-1 w-full">
                  <FixedSizeList
                    height={height - 56} // subtract header height
                    width={width}
                    itemCount={filteredProducts.length}
                    itemSize={89}
                    itemData={contextData}
                    style={{ overflowX: 'hidden' }}
                  >
                    {ProductListRow}
                  </FixedSizeList>
                </div>
              </div>
            );
          })()}
      </div>

      {/* Locations Management Modal */}
      <AnimatePresence>
        {isManagingLocations && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-sm bg-black/40">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl border border-gray-100"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#5a45ff]/10 rounded-xl flex items-center justify-center text-[#5a45ff]">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-gray-900 tracking-tight">
                      Locais no Estoque
                    </h3>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                      Gerenciar localizações cadastradas
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsManagingLocations(false);
                    setEditingLocationIndex(null);
                  }}
                  className="p-2 hover:bg-gray-100 rounded-xl transition-all text-gray-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 max-h-[400px] overflow-y-auto space-y-3">
                {registeredLocations.map((loc, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3 bg-white border border-gray-100 rounded-2xl hover:border-[#5a45ff]/20 transition-all shadow-sm group"
                  >
                    {editingLocationIndex === idx ? (
                      <div className="flex-1 flex gap-2">
                        <input
                          autoFocus
                          type="text"
                          value={tempLocationName}
                          onChange={(e) => setTempLocationName(e.target.value)}
                          onKeyDown={(e) =>
                            e.key === "Enter" && handleUpdateLocation(idx)
                          }
                          className="flex-1 bg-[#f8fafc] border border-[#5a45ff]/30 rounded-xl px-3 py-2 text-sm focus:outline-none font-bold text-gray-700"
                        />
                        <button
                          onClick={() => handleUpdateLocation(idx)}
                          className="p-2 bg-emerald-500 text-white rounded-xl hover:bg-emerald-600 shadow-sm"
                        >
                          <Save className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingLocationIndex(null);
                            setTempLocationName("");
                          }}
                          className="p-2 bg-gray-100 text-gray-500 rounded-xl hover:bg-gray-200"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 text-xs font-bold font-mono">
                          {idx + 1}
                        </div>
                        <span className="flex-1 text-sm font-bold text-gray-700">
                          {loc}
                        </span>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                          <button
                            onClick={() => {
                              setEditingLocationIndex(idx);
                              setTempLocationName(loc);
                            }}
                            className="p-2 text-gray-400 hover:text-[#5a45ff] hover:bg-[#5a45ff]/5 rounded-lg transition-all"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteLocation(idx)}
                            className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>

              <div className="p-6 bg-gray-50 text-center">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-relaxed">
                  As alterações refletirão em todos os produtos vinculados a
                  estes locais.
                </p>
              </div>
            </motion.div>
          </div>
        )}

        {productToDelete && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 pb-20 sm:pb-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm"
              onClick={() => setProductToDelete(null)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 sm:p-8 space-y-6">
                <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mx-auto text-rose-500">
                  <Trash2 className="w-8 h-8" />
                </div>
                <div className="text-center space-y-2">
                  <h3 className="text-xl font-black text-gray-900">
                    Excluir Produto
                  </h3>
                  <p className="text-sm font-medium text-gray-500">
                    Tem certeza de que deseja excluir{" "}
                    <span className="font-bold text-gray-900">
                      {productToDelete.name}
                    </span>
                    ? Esta ação não pode ser desfeita.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 pt-4">
                  <button
                    onClick={() => setProductToDelete(null)}
                    className="flex-1 px-6 py-4 rounded-xl font-bold text-gray-500 bg-gray-50 hover:bg-gray-100 hover:text-gray-700 transition-all font-sans"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={confirmDeleteProduct}
                    className="flex-1 px-6 py-4 rounded-xl font-bold text-white bg-rose-500 hover:bg-rose-600 shadow-lg shadow-rose-500/20 active:scale-[0.98] transition-all font-sans"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
