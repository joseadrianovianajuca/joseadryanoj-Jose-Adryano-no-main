import React, { useState } from "react";
import { User, UserRole, MOCK_USERS } from "../types";
import {
  Plus,
  Search,
  Trash2,
  Edit2,
  Shield,
  Mail,
  User as UserIcon,
  X,
  Check,
} from "lucide-react";

export function Users() {
  const [users, setUsers] = useState<User[]>(MOCK_USERS);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("vendedor");
  const [permissions, setPermissions] = useState<string[]>([
    "pos",
    "cadastros",
    "fiscal",
  ]);

  const availableModules = [
    { id: "dashboard", label: "Dashboard" },
    { id: "pos", label: "PDV / Caixa" },
    { id: "cadastros", label: "Cadastros" },
    { id: "estoque", label: "Estoque" },
    { id: "finance", label: "Financeiro" },
    { id: "compras", label: "Compras" },
    { id: "fiscal", label: "Fiscal" },
    { id: "relatorios", label: "Relatórios" },
    { id: "auditoria", label: "Auditoria" },
    { id: "database", label: "Banco de Dados" },
    { id: "integracoes", label: "Integrações" },
    { id: "usuarios", label: "Usuários" },
  ];

  const handleOpenModal = (user: User | null = null) => {
    if (user) {
      setEditingUser(user);
      setName(user.name);
      setEmail(user.email);
      setPassword(user.password || "");
      setRole(user.role);
      setPermissions(
        user.permissions ||
          (user.role === "gerente"
            ? availableModules.map((m) => m.id)
            : ["pos", "cadastros", "fiscal"]),
      );
    } else {
      setEditingUser(null);
      setName("");
      setEmail("");
      setPassword("");
      setRole("vendedor");
      setPermissions(["pos", "cadastros", "fiscal"]);
    }
    setIsModalOpen(true);
  };

  const togglePermission = (moduleId: string) => {
    setPermissions((prev) =>
      prev.includes(moduleId)
        ? prev.filter((p) => p !== moduleId)
        : [...prev, moduleId],
    );
  };

  const handleSave = () => {
    if (!name || !email || !password) return;

    if (editingUser) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === editingUser.id
            ? { ...u, name, email, password, role, permissions }
            : u,
        ),
      );
    } else {
      const newUser: User = {
        id: Math.random().toString(36).substr(2, 9),
        name,
        email,
        password,
        role,
        permissions,
      };
      setUsers((prev) => [...prev, newUser]);
    }
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    if (confirm("Deseja realmente excluir este usuário?")) {
      setUsers((prev) => prev.filter((u) => u.id !== id));
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="p-8 max-w-[1400px] mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">
            Gestão de Usuários
          </h1>
          <p className="text-gray-500 font-medium mt-1">
            Controle de acesso e permissões do sistema
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="bg-[#5a45ff] hover:bg-[#4a35df] text-white px-6 py-3 rounded-2xl flex items-center gap-2 font-bold shadow-lg shadow-[#5a45ff]/20 transition-all active:scale-95"
        >
          <Plus className="w-5 h-5" />
          Novo Usuário
        </button>
      </div>

      <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100 bg-gray-50/50">
          <div className="relative max-w-md">
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Pesquisar por nome ou e-mail..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-gray-200 rounded-2xl pl-12 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff] transition-all"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50/50">
                <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                  Usuário
                </th>
                <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                  Função / Nível
                </th>
                <th className="px-6 py-4 text-left text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                  Acesso
                </th>
                <th className="px-6 py-4 text-right text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredUsers.map((user) => (
                <tr
                  key={user.id}
                  className="hover:bg-gray-50/50 transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-400">
                        <UserIcon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-gray-900">{user.name}</p>
                        <p className="text-xs text-gray-500">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider ${
                        user.role === "gerente"
                          ? "bg-purple-100 text-purple-700"
                          : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      {user.role === "gerente" &&
                      (!user.permissions ||
                        user.permissions.length === availableModules.length) ? (
                        <span className="text-xs font-semibold text-green-600 bg-green-50 px-3 py-1 rounded-lg flex items-center gap-1.5 border border-green-100">
                          <Shield className="w-3.5 h-3.5" /> Administrador Total
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {(user.permissions || []).slice(0, 3).map((p) => (
                            <span
                              key={p}
                              className="text-[10px] font-bold bg-gray-100 text-gray-600 px-2.5 py-1 rounded-md border border-gray-200"
                            >
                              {availableModules.find((m) => m.id === p)
                                ?.label || p}
                            </span>
                          ))}
                          {(user.permissions || []).length > 3 && (
                            <span className="text-[10px] font-bold bg-gray-50 text-gray-400 px-2.5 py-1 rounded-md border border-dashed border-gray-200">
                              +{(user.permissions || []).length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => handleOpenModal(user)}
                        className="p-2 text-gray-400 hover:text-[#5a45ff] hover:bg-[#5a45ff]/10 rounded-xl transition-all"
                      >
                        <Edit2 className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleDelete(user.id)}
                        className="p-2 text-gray-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[2rem] w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-8 space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-black text-gray-900 tracking-tight">
                  {editingUser ? "Editar Usuário" : "Novo Usuário"}
                </h2>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 bg-gray-100 p-2 rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 max-h-[60vh] overflow-y-auto px-1 custom-scrollbar">
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest ml-1">
                    Nome Completo
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest ml-1">
                    E-mail
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest ml-1">
                    Senha
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[#f8fafc] border border-gray-100 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#5a45ff]/20 focus:border-[#5a45ff]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest ml-1">
                    Nível de Acesso (Perfil)
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { id: "gerente", label: "Gerente", icon: Shield },
                      { id: "vendedor", label: "Vendedor", icon: UserIcon },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setRole(opt.id as UserRole);
                          if (opt.id === "gerente") {
                            setPermissions(availableModules.map((m) => m.id));
                          }
                        }}
                        className={`flex items-center justify-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                          role === opt.id
                            ? "border-[#5a45ff] bg-[#5a45ff]/5 text-[#5a45ff]"
                            : "border-gray-100 text-gray-400 hover:border-gray-200"
                        }`}
                      >
                        <opt.icon className="w-5 h-5" />
                        <span className="font-bold">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest ml-1">
                    Módulos Permitidos
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {availableModules.map((mod) => {
                      const isSelected = permissions.includes(mod.id);
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => togglePermission(mod.id)}
                          className={`flex items-center justify-between px-4 py-3 rounded-xl border text-xs font-bold transition-all ${
                            isSelected
                              ? "bg-[#5a45ff]/5 border-[#5a45ff]/20 text-[#5a45ff]"
                              : "bg-white border-gray-100 text-gray-400 grayscale"
                          }`}
                        >
                          {mod.label}
                          {isSelected ? (
                            <div className="w-4 h-4 bg-[#5a45ff] text-white rounded-md flex items-center justify-center">
                              <Check className="w-2.5 h-2.5" />
                            </div>
                          ) : (
                            <div className="w-4 h-4 border-2 border-gray-100 rounded-md"></div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-6 py-4 rounded-2xl font-bold text-gray-500 hover:bg-gray-100 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSave}
                  className="flex-1 px-6 py-4 rounded-2xl font-bold text-white bg-[#5a45ff] hover:bg-[#4a35df] shadow-lg shadow-[#5a45ff]/20 transition-all active:scale-95"
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
