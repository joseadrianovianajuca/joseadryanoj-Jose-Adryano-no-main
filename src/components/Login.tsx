import React, { useState } from "react";
import { Lock, Mail, Eye, EyeOff, Loader2 } from "lucide-react";
import { User, MOCK_USERS } from "../types";

interface LoginProps {
  onLogin: (user: User) => void;
}

export function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError("Por favor, insira um e-mail válido.");
      return;
    }

    setIsLoading(true);

    // Simulate login delay
    setTimeout(() => {
      const user = MOCK_USERS.find(
        (u) => u.email === email && u.password === password,
      );

      if (user) {
        onLogin(user);
      } else {
        setError("E-mail ou senha incorretos.");
        setIsLoading(false);
      }
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 border border-gray-100 animate-in fade-in zoom-in duration-500">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-[#5a45ff] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[#5a45ff]/20">
            <Lock className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">
            Ferragista Juca
          </h1>
          <p className="text-gray-500 font-medium mt-1">
            Bem-vindo ao Sistema de Gestão
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest ml-1">
              E-mail
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="exemplo@ferragista.com"
                className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl pl-12 pr-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all text-gray-700 placeholder-gray-400"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest ml-1">
              Senha
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl pl-12 pr-12 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all text-gray-700 placeholder-gray-400 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 text-rose-600 p-4 rounded-xl text-sm font-medium border border-rose-100 animate-in slide-in-from-top-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#5a45ff] hover:bg-[#4a35df] text-white rounded-2xl py-4 font-bold text-lg shadow-lg shadow-[#5a45ff]/20 transition-all active:scale-95 disabled:opacity-70 disabled:active:scale-100 flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Acessando...
              </>
            ) : (
              "Entrar no Sistema"
            )}
          </button>
        </form>

        <div className="mt-8 text-center text-xs text-gray-400 space-y-2">
          <p>© 2026 Ferragista Juca - Todos os direitos reservados</p>
          <div className="flex justify-center gap-4">
            <span className="text-green-500 font-bold">• Homologado SEFAZ</span>
            <span className="text-blue-500 font-bold">
              • Certificado Digital A1 OK
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
