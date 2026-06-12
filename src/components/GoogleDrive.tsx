import React, { useState, useEffect } from "react";
import {
  FileText,
  Folder,
  HardDrive,
  Search,
  Download,
  Trash2,
  ExternalLink,
  Loader2,
  RefreshCw,
  CloudUpload,
} from "lucide-react";
import { googleSignIn, initAuth, getAccessToken } from "../utils/firebaseAuth";
import { User } from "firebase/auth";

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink: string;
  modifiedTime: string;
}

export function GoogleDrive() {
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isBackingUp, setIsBackingUp] = useState(false);

  useEffect(() => {
    const unsubscribe = initAuth(
      (u, t) => {
        setUser(u);
        setToken(t);
        setNeedsAuth(false);
      },
      () => setNeedsAuth(true),
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (token) {
      fetchFiles();
    }
  }, [token]);

  const handleImmediateBackup = async () => {
    if (!token) return;
    setIsBackingUp(true);
    try {
      let folderId = null;
      const searchRes = await fetch("https://www.googleapis.com/drive/v3/files?q=" + encodeURIComponent("mimeType='application/vnd.google-apps.folder' and name='Meus_Backups_PDV' and trashed=false"), {
          headers: { Authorization: `Bearer ${token}` }
      });
      const searchData = await searchRes.json();
      if (searchData.files && searchData.files.length > 0) {
          folderId = searchData.files[0].id;
      } else {
          const folderMeta = {
              name: 'Meus_Backups_PDV',
              mimeType: 'application/vnd.google-apps.folder'
          };
          const createRes = await fetch("https://www.googleapis.com/drive/v3/files", {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
              body: JSON.stringify(folderMeta)
          });
          const createData = await createRes.json();
          folderId = createData.id;
      }

      const keys = Object.keys(localStorage).filter((k) => k.startsWith("db_") || k.includes("currentUser"));
      const backupData: any = {};
      keys.forEach((k) => {
        backupData[k] = localStorage.getItem(k);
      });

      const fileContent = JSON.stringify(backupData, null, 2);
      const fileName = `Backup_PDV_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;

      const metadata = {
        name: fileName,
        parents: [folderId]
      };

      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', new Blob([fileContent], { type: 'application/json' }));

      const uploadRes = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form
      });
      
      if (uploadRes.ok) {
        // alert("Backup imediato realizado com sucesso no Google Drive.");
        fetchFiles();
      } else {
        alert("Erro ao realizar backup no Google Drive. Verifique a conexão.");
      }
    } catch (err) {
      console.error(err);
      alert("Erro ao realizar backup no Google Drive. Tente novamente.");
    } finally {
      setIsBackingUp(false);
    }
  };

  const fetchFiles = async (query = "") => {
    if (!token) return;
    setIsLoading(true);
    try {
      let q = "trashed = false";
      if (query) {
        q += ` and name contains '${query}'`;
      }

      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&orderBy=modifiedTime desc&pageSize=50`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await res.json();
      if (data.files) {
        setFiles(data.files);
      }
    } catch (err) {
      console.error("Failed to fetch files:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchFiles(searchTerm);
  };

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setToken(result.accessToken);
        setUser(result.user);
        setNeedsAuth(false);
      }
    } catch (err) {
      console.error("Login failed:", err);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.includes("folder"))
      return <Folder className="w-5 h-5 text-gray-400" />;
    return <FileText className="w-5 h-5 text-gray-400" />;
  };

  if (needsAuth) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-white rounded-3xl border border-gray-200 shadow-sm p-8 max-w-2xl mx-auto mt-20 text-center animate-in fade-in duration-500">
        <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center mb-6">
          <HardDrive className="w-10 h-10 text-blue-500" />
        </div>
        <h1 className="text-3xl font-black text-gray-900 mb-4 tracking-tight">
          Conectar Google Drive
        </h1>
        <p className="text-gray-500 font-medium mb-8 max-w-md">
          Acesse e gerencie seus arquivos e relatórios do Google Drive
          diretamente do sistema.
        </p>
        <button
          onClick={handleLogin}
          disabled={isLoggingIn}
          className="gsi-material-button hover:shadow-md transition-shadow relative"
        >
          <div className="gsi-material-button-state"></div>
          <div className="gsi-material-button-content-wrapper flex items-center bg-white border border-gray-300 rounded-md px-4 py-2 hover:bg-gray-50 active:bg-gray-100 transition-colors">
            <div className="gsi-material-button-icon mr-3 flex-shrink-0">
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="w-5 h-5"
                style={{ display: "block" }}
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                ></path>
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                ></path>
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                ></path>
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                ></path>
                <path fill="none" d="M0 0h48v48H0z"></path>
              </svg>
            </div>
            <span className="gsi-material-button-contents font-medium text-gray-700 font-sans text-[14px]">
              {isLoggingIn ? "Conectando..." : "Sign in with Google"}
            </span>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#f8f9fa] animate-in fade-in duration-300">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-3">
            <HardDrive className="w-8 h-8 text-blue-500" />
            Google Drive Workspace
          </h1>
          <p className="text-gray-500 mt-2 font-medium">
            Conta conectada: {user?.email}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
          <button
            onClick={handleImmediateBackup}
            disabled={isBackingUp}
            className="bg-emerald-500 hover:bg-emerald-600 w-full sm:w-auto text-white font-bold py-3 px-5 rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50 flex items-center justify-center gap-2 text-sm whitespace-nowrap"
          >
            {isBackingUp ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <CloudUpload className="w-5 h-5" />
            )}
            Backup Imediato
          </button>
          <form onSubmit={handleSearch} className="relative w-full lg:w-80">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Pesquisar arquivos..."
              className="w-full bg-white border border-gray-200 rounded-xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium transition-all"
            />
            <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
          </form>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="border-b border-gray-100 p-4 shrink-0 flex items-center justify-between bg-gray-50/50">
          <h3 className="font-bold text-gray-700 text-sm flex items-center gap-2">
            Meus Arquivos Recentes
          </h3>
          <button
            onClick={() => fetchFiles(searchTerm)}
            disabled={isLoading}
            className="p-2 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors flex items-center gap-2 text-xs font-bold uppercase tracking-wider"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            Em tempo real
          </button>
        </div>
        <div className="flex-1 overflow-auto custom-scrollbar">
          {isLoading && files.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-gray-400">
              <Loader2 className="w-8 h-8 animate-spin mb-4 text-blue-500" />
              <p className="font-medium text-sm">Carregando seus arquivos...</p>
            </div>
          ) : files.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-gray-400">
              <HardDrive className="w-16 h-16 opacity-20 mb-4" />
              <p className="font-medium text-lg">Nenhum arquivo encontrado.</p>
              <p className="text-sm">Seu Drive ou a pesquisa estão vazios.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center gap-4 p-4 hover:bg-gray-50 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                    {getFileIcon(file.mimeType)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-gray-900 text-sm truncate">
                      {file.name}
                    </h4>
                    <p className="text-xs text-gray-500 font-medium">
                      Modificado em{" "}
                      {new Date(file.modifiedTime).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <div className="px-3 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <a
                      href={file.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg flex items-center gap-2 font-bold text-xs transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Abrir
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
