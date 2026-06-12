import React, { useEffect, useState } from "react";
import {
  DollarSign,
  ShoppingBag,
  Users,
  TrendingUp,
  Sparkles,
  Loader2,
  ShoppingCart,
  Package,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
import { Product, MOCK_PRODUCTS } from "../types";
import { GoogleGenAI } from "../utils/gemini";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const data = [
  { name: "Seg", vendas: 4000 },
  { name: "Ter", vendas: 3000 },
  { name: "Qua", vendas: 2000 },
  { name: "Qui", vendas: 2780 },
  { name: "Sex", vendas: 1890 },
  { name: "Sáb", vendas: 2390 },
  { name: "Dom", vendas: 3490 },
];

interface DashboardProps {
  setActiveTab?: (tab: string) => void;
}

export function Dashboard({ setActiveTab }: DashboardProps) {
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [isLoadingRecs, setIsLoadingRecs] = useState(true);
  const [topProducts, setTopProducts] = useState<
    { name: string; vendas: number }[]
  >([]);
  const [expiringProducts, setExpiringProducts] = useState<Product[]>([]);

  useEffect(() => {
    try {
      const salesStr = localStorage.getItem("db_sales");
      let sales = [];
      if (salesStr) sales = JSON.parse(salesStr);

      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      const monthSales = sales.filter((s: any) => {
        if (s.deleted) return false;
        const d = new Date(s.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      });

      const productCounts: Record<string, number> = {};
      const productNames: Record<string, string> = {};

      monthSales.forEach((sale: any) => {
        (sale.itemsList || []).forEach((item: any) => {
          productCounts[item.id] =
            (productCounts[item.id] || 0) + item.quantity;
          productNames[item.id] = item.name;
        });
      });

      const sortedProducts = Object.entries(productCounts)
        .map(([id, quantity]) => ({
          name: productNames[id] || `Prod ${id}`,
          vendas: quantity,
        }))
        .sort((a, b) => b.vendas - a.vendas)
        .slice(0, 5);

      if (sortedProducts.length === 0) {
        setTopProducts([
          { name: "Cimento CP II 50kg", vendas: 145 },
          { name: "Tinta Acrílica 18L", vendas: 89 },
          { name: "Argamassa ACIII", vendas: 76 },
          { name: "Tubo PVC 100mm", vendas: 54 },
          { name: "Fio Cobre 2.5mm", vendas: 42 },
        ]);
      } else {
        setTopProducts(sortedProducts);
      }

      // Check for expiring products
      const productsStr = localStorage.getItem("db_products");
      if (productsStr) {
        const _products = JSON.parse(productsStr);
        const threeMonthsFromNow = new Date();
        threeMonthsFromNow.setMonth(threeMonthsFromNow.getMonth() + 3);

        const expiring = _products.filter((p: any) => {
          if (!p.isPerishable || !p.expiryDate) return false;
          const expDate = new Date(p.expiryDate);
          return expDate > new Date() && expDate <= threeMonthsFromNow;
        });
        setExpiringProducts(expiring);
      }
    } catch (e) {
      console.error(e);
    }
    const fetchRecommendations = async () => {
      try {
        const prompt = `
          Você é um sistema de recomendação de produtos de um e-commerce/PDV.
          O histórico recente do usuário indica que ele comprou: "Furadeira de Impacto 500W" e "Tinta Acrílica Branca 18L".
          
          Catálogo disponível:
          ${MOCK_PRODUCTS.map((p) => `${p.id}: ${p.name} (${p.category})`).join("\n")}
          
          Com base no histórico, sugira 3 produtos do catálogo que o usuário tem grande chance de comprar (cross-sell/upsell).
          Retorne APENAS os IDs dos produtos separados por vírgula.
        `;

        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt,
        });

        const suggestedIds =
          response.text?.split(",").map((id) => id.trim()) || [];
        const recs = MOCK_PRODUCTS.filter((p) => suggestedIds.includes(p.id));
        setRecommendations(recs.slice(0, 3));
      } catch (error: any) {
        if (error?.status === 429 || error?.message?.includes("quota") || error?.status === 503 || error?.message?.includes("high demand")) {
          console.warn("Dashboard recommendations: AI API unavailable or quota exceeded (high demand).");
        } else {
          console.error("Error fetching recommendations:", error);
        }
      } finally {
        setIsLoadingRecs(false);
      }
    };

    fetchRecommendations();
  }, []);

  const stats = [
    {
      label: "Vendas Hoje",
      value: "R$ 2.450,00",
      icon: DollarSign,
      color: "text-emerald-600",
      bg: "bg-emerald-100",
      trend: "+12% vs ontem",
    },
    {
      label: "Pedidos",
      value: "45",
      icon: ShoppingBag,
      color: "text-blue-600",
      bg: "bg-blue-100",
      trend: "+5% vs ontem",
    },
    {
      label: "Novos Clientes",
      value: "12",
      icon: Users,
      color: "text-purple-600",
      bg: "bg-purple-100",
      trend: "+2 vs ontem",
    },
    {
      label: "Ticket Médio",
      value: "R$ 54,44",
      icon: TrendingUp,
      color: "text-orange-600",
      bg: "bg-orange-100",
      trend: "+8% vs ontem",
    },
  ];

  return (
    <div className="p-4 sm:p-8 space-y-6 sm:space-y-8 max-w-[1600px] mx-auto">
      {/* Header & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Olá, Juca! 👋
          </h1>
          <p className="text-gray-500 mt-1">
            Aqui está o resumo da sua ferragista hoje.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setActiveTab?.("pos")}
            className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300 px-4 py-2.5 rounded-xl font-medium flex items-center gap-2 transition-all shadow-sm"
          >
            <ShoppingCart className="w-4 h-4 text-gray-500" /> Nova Venda
          </button>
          <button
            onClick={() => setActiveTab?.("estoque")}
            className="bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300 px-4 py-2.5 rounded-xl font-medium flex items-center gap-2 transition-all shadow-sm"
          >
            <Package className="w-4 h-4 text-gray-500" /> Novo Produto
          </button>
          <button
            onClick={() => setActiveTab?.("cadastros")}
            className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white px-5 py-2.5 rounded-xl font-medium flex items-center gap-2 transition-all shadow-[0_4px_12px_rgba(6,182,212,0.2)] hover:shadow-[0_6px_16px_rgba(6,182,212,0.3)] hover:-translate-y-0.5"
          >
            <Users className="w-4 h-4" /> Cadastrar Cliente
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div
              key={index}
              className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col gap-4 hover:shadow-md transition-shadow group"
            >
              <div className="flex items-center justify-between">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center ${stat.bg} group-hover:scale-110 transition-transform`}
                >
                  <Icon className={`w-6 h-6 ${stat.color}`} />
                </div>
                <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">
                  {stat.trend}
                </span>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                <p className="text-sm text-gray-500 font-medium mt-1">
                  {stat.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Charts Column */}
        <div className="xl:col-span-2 flex flex-col gap-6 min-w-0">
          {/* Chart Section */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col min-w-0">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-gray-900">
                Faturamento Semanal
              </h2>
              <select className="bg-gray-50 border border-gray-200 text-gray-700 text-sm rounded-lg focus:ring-cyan-500 focus:border-cyan-500 block p-2 outline-none">
                <option>Últimos 7 dias</option>
                <option>Este mês</option>
              </select>
            </div>
            <div className="h-[350px] w-full min-h-[350px]">
              <ResponsiveContainer width="100%" height="100%" minHeight={350}>
                <AreaChart
                  data={data}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="colorVendas"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#9ca3af", fontSize: 12 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#9ca3af", fontSize: 12 }}
                    tickFormatter={(value: any) => `R$ ${value}`}
                  />
                  <CartesianGrid
                    vertical={false}
                    stroke="#f3f4f6"
                    strokeDasharray="4 4"
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #f3f4f6",
                      boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    }}
                    formatter={(value: any) => [`R$ ${value}`, "Vendas"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="vendas"
                    stroke="#06b6d4"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorVendas)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top 5 Produtos (Bar Chart) */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col min-w-0">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-gray-900">
                Top 5 Produtos Mais Vendidos (Mês)
              </h2>
            </div>
            <div className="h-[300px] w-full min-h-[300px]">
              <ResponsiveContainer width="100%" height="100%" minHeight={300}>
                <BarChart
                  data={topProducts}
                  layout="vertical"
                  margin={{ top: 10, right: 30, left: 10, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={true}
                    vertical={false}
                    stroke="#f3f4f6"
                  />
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#9ca3af", fontSize: 12 }}
                  />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={140}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#4b5563", fontSize: 11, fontWeight: 600 }}
                  />
                  <Tooltip
                    cursor={{ fill: "#f3f4f6" }}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #f3f4f6",
                      boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    }}
                    formatter={(value: any) => [
                      `${value} un`,
                      "Quantidade Vendida",
                    ]}
                  />
                  <Bar
                    dataKey="vendas"
                    fill="#06b6d4"
                    radius={[0, 4, 4, 0]}
                    barSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right Sidebar (Alerts & AI) */}
        <div className="space-y-6 flex flex-col">
          {/* System Alerts */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle className="w-5 h-5 text-orange-500" />
              <h2 className="text-lg font-semibold text-gray-900">
                Alertas do Sistema
              </h2>
            </div>
            <div className="space-y-3">
              {expiringProducts.length > 0 && (
                <button
                  onClick={() => setActiveTab?.("estoque")}
                  className="w-full flex items-start gap-3 p-3 bg-yellow-50/50 border border-yellow-100 rounded-xl hover:bg-yellow-100/50 transition-all text-left"
                >
                  <div className="w-2 h-2 mt-2 rounded-full bg-yellow-500 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      Vencimento Próximo
                    </p>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {expiringProducts.length} produto(s) vence(m) em até 3 meses.
                    </p>
                  </div>
                </button>
              )}
              <button
                onClick={() => setActiveTab?.("estoque")}
                className="w-full flex items-start gap-3 p-3 bg-orange-50/50 border border-orange-100 rounded-xl hover:bg-orange-100/50 transition-all text-left"
              >
                <div className="w-2 h-2 mt-2 rounded-full bg-orange-500 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    Estoque Baixo
                  </p>
                  <p className="text-xs text-gray-600 mt-0.5">
                    Parafusadeira a Bateria 12V (Restam 2 un)
                  </p>
                </div>
              </button>
              <button
                onClick={() => setActiveTab?.("finance")}
                className="w-full flex items-start gap-3 p-3 bg-red-50/50 border border-red-100 rounded-xl hover:bg-red-100/50 transition-all text-left"
              >
                <div className="w-2 h-2 mt-2 rounded-full bg-red-500 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    Contas a Pagar
                  </p>
                  <p className="text-xs text-gray-600 mt-0.5">
                    Boleto Votorantim vence hoje (R$ 4.500)
                  </p>
                </div>
              </button>
            </div>
            <button
              onClick={() => setActiveTab?.("estoque")}
              className="w-full mt-4 text-sm text-cyan-600 font-medium hover:text-cyan-700 flex items-center justify-center gap-1"
            >
              Ver todos os alertas <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* AI Recommendations */}
          <div className="bg-gradient-to-br from-[#1a1c23] to-[#2d313f] p-6 rounded-2xl shadow-lg border border-gray-800 flex-1 flex flex-col relative overflow-hidden">
            {/* Decorative background element */}
            <div className="absolute top-0 right-0 -mr-8 -mt-8 w-32 h-32 rounded-full bg-cyan-500/10 blur-2xl"></div>

            <div className="flex items-center gap-2 mb-6 relative z-10">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/20 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-cyan-400" />
              </div>
              <h2 className="text-lg font-semibold text-white">
                IA Sugere (Upsell)
              </h2>
            </div>

            <div className="flex-1 space-y-3 relative z-10">
              {isLoadingRecs ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-400 space-y-3">
                  <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
                  <span className="text-sm">Analisando tendências...</span>
                </div>
              ) : recommendations.length > 0 ? (
                recommendations.map((product, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gray-800 flex items-center justify-center text-gray-400 group-hover:text-cyan-400 transition-colors">
                        <ShoppingBag className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-200 group-hover:text-white transition-colors line-clamp-1">
                          {product.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {product.category}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-gray-500 text-center mt-8">
                  Nenhuma recomendação no momento.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
