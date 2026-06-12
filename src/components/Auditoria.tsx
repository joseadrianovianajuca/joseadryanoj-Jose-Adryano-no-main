import React, { useState, useEffect } from "react";
import { History, Search, FileText, User, Calendar, Tag } from "lucide-react";
import { AuditAction } from "../utils/audit";

export function Auditoria() {
  const [logs, setLogs] = useState<AuditAction[]>([]);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const fetchLogs = () => {
      try {
        const historyStr = localStorage.getItem("db_audit");
        if (historyStr) {
          setLogs(JSON.parse(historyStr));
        }
      } catch (e) {
        console.error("Failed to load audit logs", e);
      }
    };

    fetchLogs();

    // Set up polling to refresh logs when new actions are performed
    const interval = setInterval(fetchLogs, 5000);
    return () => clearInterval(interval);
  }, []);

  const filteredLogs = logs.filter(
    (log) =>
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.details.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="flex flex-col h-full bg-[#f8f9fa] animate-in fade-in duration-300">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-3">
            <History className="w-8 h-8 text-[#5a45ff]" />
            Auditoria de Sistema
          </h1>
          <p className="text-gray-500 mt-2 font-medium">
            Revisão das últimas 50 ações realizadas na plataforma.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden flex-1 flex flex-col min-h-0">
        <div className="p-6 border-b border-gray-100 bg-white sticky top-0 z-10 flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="relative w-full sm:w-96 group">
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 group-focus-within:text-[#5a45ff] transition-colors" />
            <input
              type="text"
              placeholder="Buscar por usuário, ação ou detalhe..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-11 pr-4 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all font-medium placeholder:text-gray-400"
            />
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-[#5a45ff]/5 text-[#5a45ff] rounded-lg font-bold text-sm">
            <History className="w-4 h-4" />
            <span>{filteredLogs.length} Registros Encontrados</span>
          </div>
        </div>

        <div className="flex-1 overflow-auto custom-scrollbar p-6">
          <div className="space-y-4">
            {filteredLogs.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-gray-400">
                <FileText className="w-16 h-16 opacity-20 mb-4" />
                <p className="font-medium text-lg">Nenhum log encontrado.</p>
                <p className="text-sm">
                  As ações relevantes registradas aparecerão aqui.
                </p>
              </div>
            ) : (
              filteredLogs.map((log) => (
                <div
                  key={log.id}
                  className="bg-gray-50 border border-gray-100 p-5 rounded-2xl hover:border-[#5a45ff]/30 transition-colors flex flex-col md:flex-row gap-4 md:items-center"
                >
                  <div className="flex flex-col gap-1 min-w-[180px] shrink-0 border-r border-gray-200 pr-4">
                    <span className="flex items-center gap-2 text-sm font-bold text-gray-700">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      {new Date(log.date).toLocaleString("pt-BR")}
                    </span>
                    <span className="flex items-center gap-2 text-xs font-bold text-[#5a45ff] uppercase tracking-wider">
                      <User className="w-4 h-4 opacity-70" />
                      {log.user}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-bold text-gray-900 mb-1 flex items-center gap-2">
                      <Tag className="w-4 h-4 text-gray-400" />
                      {log.action}
                    </h3>
                    <p className="text-sm text-gray-600 font-medium leading-relaxed">
                      {log.details}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
