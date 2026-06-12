/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense, lazy } from "react";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { AIChatbot } from "./components/AIChatbot";
import { Login } from "./components/Login";
import { User } from "./types";
import { Lock, Loader2 } from "lucide-react";
import { NotificationProvider } from "./components/NotificationProvider";
import { GuidedTour } from "./components/GuidedTour";

// Lazy loaded modules
const POS = lazy(() =>
  import("./components/POS").then((m) => ({ default: m.POS })),
);
const Dashboard = lazy(() =>
  import("./components/Dashboard").then((m) => ({ default: m.Dashboard })),
);
const Products = lazy(() =>
  import("./components/Products").then((m) => ({ default: m.Products })),
);
const Cadastros = lazy(() =>
  import("./components/Cadastros").then((m) => ({ default: m.Cadastros })),
);
const Finance = lazy(() =>
  import("./components/Finance").then((m) => ({ default: m.Finance })),
);
const DatabaseManager = lazy(() =>
  import("./components/DatabaseManager").then((m) => ({
    default: m.DatabaseManager,
  })),
);
const FiscalGoiaseNfce = lazy(() =>
  import("./components/FiscalGoiaseNfce").then((m) => ({
    default: m.FiscalGoiaseNfce,
  })),
);
const Compras = lazy(() =>
  import("./components/Compras").then((m) => ({ default: m.Compras })),
);
const Relatorios = lazy(() =>
  import("./components/Relatorios").then((m) => ({ default: m.Relatorios })),
);
const Auditoria = lazy(() =>
  import("./components/Auditoria").then((m) => ({ default: m.Auditoria })),
);
const GoogleDrive = lazy(() =>
  import("./components/GoogleDrive").then((m) => ({ default: m.GoogleDrive })),
);
const AIAgents = lazy(() =>
  import("./components/AIAgents").then((m) => ({ default: m.AIAgents })),
);
const UsersControl = lazy(() =>
  import("./components/Users").then((m) => ({ default: m.Users })),
);

class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: Error | null}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center p-8 bg-red-50 text-red-600 rounded-2xl m-8">
          <h2 className="text-xl font-bold mb-4">Ocorreu um erro ao carregar o módulo.</h2>
          <p className="text-sm mb-6">{this.state.error?.message}</p>
          <button 
            onClick={() => window.location.reload()} 
            className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium"
          >
            Recarregar Página
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

const SuspenseFallback = () => (
  <div className="flex flex-col items-center justify-center w-full h-full min-h-[400px] text-gray-400 font-sans">
    <Loader2 className="w-10 h-10 animate-spin mb-4 text-cyan-500" />
    <p className="text-sm font-medium">Carregando módulo...</p>
  </div>
);

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Recover session from localStorage
  useEffect(() => {
    try {
      const savedUser = localStorage.getItem("currentUser");
      if (savedUser) {
        setCurrentUser(JSON.parse(savedUser));
      }
    } catch (error) {
      console.error("Failed to parse saved user", error);
      localStorage.removeItem("currentUser");
    }
  }, []);

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    localStorage.setItem("currentUser", JSON.stringify(user));
    // Default tab for Seller is pos, for Manager is dashboard
    setActiveTab(user.role === "vendedor" ? "pos" : "dashboard");
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem("currentUser");
  };

  const hasAccess = (tab: string) => {
    if (!currentUser) return false;

    // If permissions array exists on user, use it
    if (currentUser.permissions && currentUser.permissions.length > 0) {
      return currentUser.permissions.includes(tab);
    }

    // Fallback logic for legacy users or if permissions not set
    if (currentUser.role === "gerente") return true;

    // Default Seller: "PDV, Cadastros, Fiscal"
    const sellerAllowedTabs = ["pos", "cadastros", "fiscal"];
    return sellerAllowedTabs.includes(tab);
  };

  const getTitle = () => {
    switch (activeTab) {
      case "dashboard":
        return "Visão Geral";
      case "cadastros":
        return "Cadastros";
      case "pos":
        return "Ponto de Venda";
      case "estoque":
        return "Estoque";
      case "finance":
        return "Financeiro";
      case "database":
        return "Banco de Dados (MySQL)";
      case "drive":
        return "Google Drive";
      case "compras":
        return "Compras";
      case "fiscal":
        return "Fiscal";
      case "relatorios":
        return "Relatórios";
      case "auditoria":
        return "Auditoria de Sistema";
      case "integracoes":
        return "Integrações";
      case "usuarios":
        return "Gestão de Usuários";
      default:
        return "Ferragista Juca IA";
    }
  };

  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <NotificationProvider>
      <div className="flex h-screen print:h-auto bg-[#f8f9fa] overflow-hidden print:overflow-visible font-sans relative">
        <GuidedTour />
        <Sidebar
          activeTab={activeTab}
          setActiveTab={(tab) => {
            setActiveTab(tab);
            setIsSidebarOpen(false); // Close on mobile after selection
          }}
          isSidebarOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        {/* Overlay for mobile sidebar */}
        {isSidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 sm:hidden animate-in fade-in duration-200"
            onClick={() => setIsSidebarOpen(false)}
          ></div>
        )}

        <div className="flex-1 flex flex-col min-w-0 h-full print:h-auto relative">
          <Header
            title={getTitle()}
            onLogout={handleLogout}
            onToggleSidebar={toggleSidebar}
          />
          <main className="flex-1 overflow-hidden print:overflow-visible">
            {!hasAccess(activeTab) ? (
              <div className="p-4 sm:p-8 flex flex-col items-center justify-center h-full text-center bg-white m-4 sm:m-8 rounded-[2rem] sm:rounded-[2.5rem] border-2 border-dashed border-gray-100 animate-in fade-in slide-in-from-bottom-4">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-rose-50 rounded-2xl flex items-center justify-center mb-6">
                  <Lock className="w-8 h-8 sm:w-10 sm:h-10 text-rose-500" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900 mb-3 tracking-tight">
                  Acesso Restrito
                </h2>
                <p className="text-gray-500 max-w-md font-medium text-base sm:text-lg leading-relaxed px-4">
                  Desculpe,{" "}
                  <span className="text-gray-900 font-bold">
                    {currentUser.name}
                  </span>
                  . Seu perfil de{" "}
                  <span className="text-[#5a45ff] font-bold uppercase tracking-wider">
                    {currentUser.role}
                  </span>{" "}
                  não possui permissão para acessar o módulo{" "}
                  <span className="text-gray-900 font-bold font-mono">
                    "{getTitle()}"
                  </span>
                  .
                </p>
                <button
                  onClick={() =>
                    setActiveTab(
                      currentUser.role === "vendedor" ? "pos" : "dashboard",
                    )
                  }
                  className="mt-8 px-8 py-3 bg-gray-900 text-white rounded-xl font-bold hover:bg-black transition-all active:scale-95"
                >
                  Voltar ao Início
                </button>
              </div>
            ) : (
              <ErrorBoundary>
                <Suspense fallback={<SuspenseFallback />}>
                  {activeTab === "pos" ? (
                    <POS setActiveTab={setActiveTab} />
                  ) : (
                    <div className="h-full overflow-y-auto">
                      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
                        {activeTab === "dashboard" && (
                          <Dashboard setActiveTab={setActiveTab} />
                        )}
                        {activeTab === "cadastros" && <Cadastros />}
                        {activeTab === "estoque" && <Products />}
                        {activeTab === "finance" && <Finance />}
                        {activeTab === "database" && <DatabaseManager />}
                        {activeTab === "drive" && <GoogleDrive />}
                        {activeTab === "fiscal" && <FiscalGoiaseNfce />}
                        {activeTab === "compras" && <Compras />}
                        {activeTab === "relatorios" && <Relatorios />}
                        {activeTab === "auditoria" && <Auditoria />}
                        {activeTab === "usuarios" && <UsersControl />}
                        {["integracoes"].includes(activeTab) && <AIAgents />}
                      </div>
                    </div>
                  )}
                </Suspense>
              </ErrorBoundary>
            )}
         </main>
       </div>
        {/* <AIChatbot /> */}
      </div>
    </NotificationProvider>
    );
}
