import React, { useState, useRef, useEffect } from "react";
import {
  Bell,
  Search,
  User,
  Sparkles,
  LogOut,
  Shield,
  X,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Info,
  Clock,
  Menu,
} from "lucide-react";
import { useNotifications } from "./NotificationProvider";
import { motion, AnimatePresence } from "motion/react";

interface HeaderProps {
  title: string;
  onLogout: () => void;
  onToggleSidebar: () => void;
}

export function Header({ title, onLogout, onToggleSidebar }: HeaderProps) {
  // Get user from localStorage for header display
  const user = JSON.parse(localStorage.getItem("currentUser") || "{}");
  const {
    notifications,
    unreadCount,
    markAsRead,
    deleteNotification,
    clearAll,
  } = useNotifications();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsNotificationsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const formatTimestamp = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "Agora mesmo";
    if (minutes < 60) return `Há ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `Há ${hours} h`;
    return new Date(timestamp).toLocaleDateString("pt-BR");
  };

  return (
    <header className="bg-white border-b border-gray-100 h-16 flex items-center justify-between px-4 sm:px-8 shadow-sm z-[50] shrink-0 print:hidden">
      <div className="flex items-center gap-3">
        {/* Mobile Menu Button */}
        <button
          onClick={onToggleSidebar}
          className="p-2 text-gray-500 hover:text-gray-900 md:hidden bg-gray-50 rounded-xl transition-all"
        >
          <Menu className="w-6 h-6" />
        </button>
        <h1 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight line-clamp-1">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-6">
        <div className="relative group hidden lg:block">
          <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500 to-cyan-400 rounded-lg blur opacity-0 group-hover:opacity-20 transition duration-500"></div>
          <div className="relative flex items-center">
            <Sparkles className="w-4 h-4 text-[#5a45ff] absolute left-3" />
            <input
              type="text"
              placeholder="Busca Inteligente com IA..."
              className="pl-9 pr-4 py-2 bg-gray-50 border border-transparent rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:bg-white w-72 transition-all font-medium"
            />
          </div>
        </div>

        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            className={`relative transition-colors p-2 rounded-xl ${isNotificationsOpen ? "bg-indigo-50 text-[#5a45ff]" : "text-gray-400 hover:text-[#5a45ff] hover:bg-gray-50"}`}
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-rose-500 text-white text-[10px] font-black flex items-center justify-center rounded-full border-2 border-white animate-in zoom-in duration-200">
                {unreadCount}
              </span>
            )}
          </button>

          <AnimatePresence>
            {isNotificationsOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="absolute right-0 mt-3 w-96 bg-white rounded-[2rem] shadow-2xl border border-gray-100 overflow-hidden z-[100]"
              >
                <div className="p-6 border-b border-gray-50 flex items-center justify-between">
                  <div>
                    <h3 className="font-black text-gray-900 tracking-tight">
                      Notificações
                    </h3>
                    <p className="text-[10px] font-bold text-[#5a45ff] uppercase tracking-widest mt-0.5">
                      Eventos do Sistema
                    </p>
                  </div>
                  {notifications.length > 0 && (
                    <button
                      onClick={clearAll}
                      className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                      title="Limpar Tudo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="max-h-[400px] overflow-y-auto custom-scrollbar">
                  {notifications.length === 0 ? (
                    <div className="p-12 text-center">
                      <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <Bell className="w-8 h-8 text-gray-200" />
                      </div>
                      <p className="text-gray-400 text-sm font-medium italic">
                        Nenhuma notificação por aqui.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-50">
                      {notifications.map((notif) => (
                        <div
                          key={notif.id}
                          onClick={() => markAsRead(notif.id)}
                          className={`p-5 flex gap-4 transition-all cursor-pointer group hover:bg-gray-50/50 ${!notif.read ? "bg-indigo-50/30" : ""}`}
                        >
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              notif.type === "success"
                                ? "bg-emerald-100 text-emerald-600"
                                : notif.type === "warning"
                                  ? "bg-amber-100 text-amber-600"
                                  : notif.type === "alert"
                                    ? "bg-rose-100 text-rose-600"
                                    : "bg-blue-100 text-blue-600"
                            }`}
                          >
                            {notif.type === "success" && (
                              <CheckCircle2 className="w-5 h-5" />
                            )}
                            {notif.type === "warning" && (
                              <AlertTriangle className="w-5 h-5" />
                            )}
                            {notif.type === "alert" && (
                              <Bell className="w-5 h-5" />
                            )}
                            {notif.type === "info" && (
                              <Info className="w-5 h-5" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h4
                                className={`text-sm tracking-tight ${!notif.read ? "font-black text-gray-900" : "font-bold text-gray-600"}`}
                              >
                                {notif.title}
                              </h4>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteNotification(notif.id);
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-rose-500 transition-all"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                            <p className="text-xs text-gray-500 mt-1 leading-relaxed line-clamp-2">
                              {notif.message}
                            </p>
                            <div className="flex items-center gap-1.5 mt-3 text-[9px] font-bold text-gray-400 uppercase tracking-widest">
                              <Clock className="w-3 h-3" />
                              {formatTimestamp(notif.timestamp)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {notifications.length > 0 && (
                  <div className="p-4 bg-gray-50 border-t border-gray-100 text-center">
                    <button className="text-[10px] font-black text-[#5a45ff] uppercase tracking-[0.2em] hover:underline">
                      Ver todas as notificações
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex items-center gap-4 pl-6 border-l border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-slate-900 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-black/10">
              {user.name?.charAt(0) || "U"}
            </div>
            <div className="text-sm hidden sm:block">
              <p className="font-bold text-gray-900 leading-tight">
                {user.name || "Usuário"}
              </p>
              <p className="text-[#5a45ff] text-[10px] font-bold uppercase tracking-widest mt-0.5 flex items-center gap-1">
                {user.role === "gerente" && <Shield className="w-3 h-3" />}
                {user.role || "Perfil"}
              </p>
            </div>
          </div>

          <button
            onClick={onLogout}
            title="Sair do Sistema"
            className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
