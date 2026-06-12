import React from "react";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  DollarSign,
  ShoppingBag,
  FileText,
  BarChart3,
  Settings,
  Sparkles,
  Database,
  UserCircle,
  X,
  History,
} from "lucide-react";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isSidebarOpen: boolean;
  onClose: () => void;
}

export function Sidebar({
  activeTab,
  setActiveTab,
  isSidebarOpen,
  onClose,
}: SidebarProps) {
  const menuItems = [
    { id: "dashboard", label: "Visão Geral", icon: LayoutDashboard },
    { id: "pos", label: "PDV / Caixa", icon: ShoppingCart },
    { id: "cadastros", label: "Cadastros", icon: Users },
    { id: "estoque", label: "Estoque", icon: Package },
    { id: "finance", label: "Financeiro", icon: DollarSign },
    { id: "compras", label: "Compras", icon: ShoppingBag },
    { id: "fiscal", label: "Fiscal", icon: FileText },
    { id: "relatorios", label: "Relatórios", icon: BarChart3 },
    { id: "auditoria", label: "Auditoria", icon: History },
    { id: "database", label: "Banco de Dados", icon: Database },
    { id: "drive", label: "Google Drive", icon: FileText },
    { id: "integracoes", label: "Integrações", icon: Settings },
    { id: "usuarios", label: "Usuários", icon: UserCircle },
  ];

  return (
    <>
      {/* Spacer to prevent main content from hiding behind the fixed sidebar */}
      <div className="w-[80px] shrink-0 hidden md:block bg-transparent z-0 print:hidden"></div>

      {/* Expandable Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-full group w-[260px] md:w-[80px] md:hover:w-[260px] transition-all duration-300 ease-in-out bg-[#1a1c23] flex flex-col text-gray-300 z-50 overflow-hidden shadow-[4px_0_24px_rgba(0,0,0,0.15)] hover:shadow-[8px_0_32px_rgba(0,0,0,0.3)] border-r border-white/5 print:hidden ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        {/* Logo Area */}
        <div className="h-16 flex items-center bg-black/20 border-b border-white/5 shrink-0 whitespace-nowrap relative">
          <div className="w-[80px] shrink-0 flex items-center justify-center">
            <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300 ease-in-out">
            Ferragista <span className="text-cyan-400">IA</span>
          </h1>

          {/* Close button for mobile */}
          <button
            onClick={onClose}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-white md:hidden"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-6 custom-scrollbar tour-sidebar">
          <div className="space-y-2 px-3">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center rounded-xl py-3 transition-all duration-200 group/btn relative tour-${item.id} ${
                    isActive
                      ? "bg-gradient-to-r from-cyan-500/20 to-blue-500/5 text-cyan-400"
                      : "hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {/* Active Indicator Line */}
                  {isActive && (
                    <div className="absolute left-[-12px] top-1/2 -translate-y-1/2 w-1.5 h-6 bg-cyan-400 rounded-r-md"></div>
                  )}

                  {/* Icon Container (centered in the collapsed width space) */}
                  <div className="w-[56px] shrink-0 flex items-center justify-center">
                    <Icon
                      className={`w-[22px] h-[22px] transition-transform duration-200 ${isActive ? "text-cyan-400 scale-110" : "text-gray-400 group-hover/btn:scale-110"}`}
                    />
                  </div>

                  {/* Label Container */}
                  <span className="whitespace-nowrap font-medium text-sm translate-x-0 md:translate-x-[-10px] opacity-100 md:opacity-0 md:group-hover:translate-x-0 md:group-hover:opacity-100 transition-all duration-300 ease-in-out">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </aside>
    </>
  );
}
