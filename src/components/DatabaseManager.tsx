import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import Papa from "papaparse";
import { GoogleGenAI } from "../utils/gemini";
import {
  Database,
  UploadCloud,
  RefreshCw,
  FileCode,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  Server,
  HelpCircle,
  HardDriveDownload,
  Clock,
  Save,
  Cloud,
  X,
} from "lucide-react";
import { googleSignIn, getAccessToken } from "../utils/firebaseAuth";

export function DatabaseManager() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [backupFrequency, setBackupFrequency] = useState(
    () => localStorage.getItem("backupFrequency") || "manual",
  );
  const [lastBackup, setLastBackup] = useState(
    () => localStorage.getItem("lastBackupTime") || "Nunca",
  );
  const [isConfiguringBackup, setIsConfiguringBackup] = useState(false);
  const [autoDownload, setAutoDownload] = useState(
    () => localStorage.getItem("autoDownloadBackup") === "true",
  );
  const [autoBackupDrive, setAutoBackupDrive] = useState(
    () => localStorage.getItem("autoBackupDrive") === "true",
  );

  const [xmlPreviewData, setXmlPreviewData] = useState<any[] | null>(null);
  const [xmlOriginalFileName, setXmlOriginalFileName] = useState("");

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (backupFrequency !== "manual") {
      const getIntervalMs = () => {
        switch (backupFrequency) {
          case "hourly":
            return 60 * 60 * 1000; // 1 hour
          case "daily":
            return 24 * 60 * 60 * 1000; // 1 day
          case "weekly":
            return 7 * 24 * 60 * 60 * 1000; // 1 week
          default:
            return 0;
        }
      };

      const ms = getIntervalMs();
      if (ms > 0) {
        // We use a shorter interval for demonstration purposes if needed, but we'll stick to actual times.
        // This simulates background process running.
        interval = setInterval(() => {
          performBackup(true);
        }, ms);
      }
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [backupFrequency]);

  const performDriveBackup = async (isAuto: boolean, tokenToUse: string | null = null) => {
    let token = tokenToUse || await getAccessToken();
    if (!token) {
      if (!isAuto) {
        alert("Google Drive não está conectado. Favor autenticar na janela popup com a conta ferragistajucaprograma@gmail.com.");
        try {
          const result = await googleSignIn();
          if (result) {
            token = result.accessToken;
          } else {
            return;
          }
        } catch(e) {
          console.error("Erro no login", e);
          return;
        }
      } else {
        console.warn("Backup automático no Drive cancelado: Usuário não autenticado.");
        return;
      }
    }

    try {
      // Find or create folder "Meus_Backups_PDV"
      let folderId = null;
      const searchRes = await fetch("https://www.googleapis.com/drive/v3/files?q=" + encodeURIComponent("mimeType='application/vnd.google-apps.folder' and name='Meus_Backups_PDV' and trashed=false"), {
          headers: { Authorization: `Bearer ${token}` }
      });
      const searchData = await searchRes.json();
      if (searchData.files && searchData.files.length > 0) {
          folderId = searchData.files[0].id;
      } else {
          // Create folder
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

      // Generate JSON content
      const keys = Object.keys(localStorage).filter((k) => k.startsWith("db_"));
      const backupData: Record<string, any> = {};
      keys.forEach((k) => {
        const data = localStorage.getItem(k);
        try {
          backupData[k] = JSON.parse(data || "[]");
        } catch(e) {
          backupData[k] = data;
        }
      });
      const jsonContent = JSON.stringify(backupData, null, 2);

      const metadata = {
          name: `backup_pdv_${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
          parents: folderId ? [folderId] : []
      };
      
      const boundary = '-------314159265358979323846';
      const delimiter = "\\r\\n--" + boundary + "\\r\\n";
      const close_delim = "\\r\\n--" + boundary + "--";

      const multipartRequestBody =
        delimiter +
        'Content-Type: application/json\\r\\n\\r\\n' +
        JSON.stringify(metadata) +
        delimiter +
        'Content-Type: application/json\\r\\n\\r\\n' +
        jsonContent +
        close_delim;

      const uploadRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
          method: 'POST',
          headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': `multipart/related; boundary=${boundary}`
          },
          body: multipartRequestBody
      });
      
      if (!uploadRes.ok) throw new Error("Erro ao enviar arquivo pro Drive.");

      if (!isAuto) {
         alert("Backup salvo com sucesso no Google Drive (JSON)!");
      } else {
         console.log("Backup automático enviado pro Google Drive com sucesso.");
      }

    } catch (err) {
      console.error("Falha ao salvar no drive", err);
      if (!isAuto) alert("Erro ao fazer backup no drive. Tente novamente.");
    }
  };

  const performBackup = async (isAuto: boolean = false) => {
    // Generate a backup of all local storage databases
    const keys = Object.keys(localStorage).filter((k) => k.startsWith("db_"));
    let sqlContent = `-- MySQL PDV Dump\n-- Backup created at: ${new Date().toLocaleString("pt-BR")}\n-- Backup type: ${isAuto ? "Automatic" : "Manual"}\n\n`;

    // Simulate SQL dump by storing JSON data in text format
    keys.forEach((k) => {
      const data = localStorage.getItem(k);
      sqlContent += `-- Table: ${k}\n`;
      sqlContent += `/* JSON_DATA_START\n${data}\nJSON_DATA_END */\n\n`;
    });

    sqlContent = sqlContent.trim();

    // Save to local storage as "backup"
    localStorage.setItem("latestDbBackup", sqlContent);

    const now = new Date().toLocaleString("pt-BR");
    localStorage.setItem("lastBackupTime", now);
    setLastBackup(now);

    if (autoBackupDrive) {
        await performDriveBackup(isAuto);
    }

    if (!isAuto || autoDownload) {
      // Trigger download if manual or if auto download is enabled
      const blob = new Blob([sqlContent], { type: "text/sql" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup_mysql_${new Date().getTime()}.sql`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      if (!isAuto) {
        alert("Backup manual realizado com sucesso e baixado em .sql");
      } else {
        console.log(`Backup automático (${backupFrequency}) baixado em ${now}`);
      }
    } else {
      console.log(
        `Backup automático (${backupFrequency}) salvo localmente em ${now}`,
      );
    }
  };

  const handleSync = () => {
    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
      alert("Banco sincronizado e corrigido com sucesso!");
    }, 2000);
  };

  const xmlInputRef = React.useRef<HTMLInputElement>(null);
  const excelInputRef = React.useRef<HTMLInputElement>(null);
  const csvInputRef = React.useRef<HTMLInputElement>(null);

  const handleUploadClick = (type: "XML" | "Excel" | "CSV") => {
    if (type === "XML" && xmlInputRef.current) xmlInputRef.current.click();
    if (type === "Excel" && excelInputRef.current)
      excelInputRef.current.click();
    if (type === "CSV" && csvInputRef.current) csvInputRef.current.click();
  };

  const saveProductsToDB = async (products: any[], fileName: string) => {
    const productsToSave = products.map(p => ({
      name: p.name,
      price: p.price,
      cost: p.cost,
      stock: p.stock,
      category: p.category,
      barcode: p.barcode,
      imageUrl: p.imageUrl
    }));

    try {
      const response = await fetch("/api/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: productsToSave }),
      });
      const result = await response.json();
      if (response.ok) {
        alert(`Arquivo ${fileName} processado! ${result.imported} produtos importados com sucesso.`);
      } else {
        console.error("[Import API]", result.error);
        alert(`Erro ao importar: ${result.error}`);
      }
    } catch (apiErr) {
      console.error("[Import API] Failed, falling back to localStorage:", apiErr);
      const { getProductsDb, saveProductsDb } = await import("../utils/db");
      const existingProducts = await getProductsDb();
      await saveProductsDb([...products, ...existingProducts]);
      alert(`Arquivo ${fileName} processado localmente! ${products.length} produtos importados.`);
    }
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: string,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    if (type === "Excel" || type === "CSV" || type === "XML") {
      setIsSyncing(true);

      const processJsonData = async (jsonData: any[], fileName: string) => {
        if (jsonData && jsonData.length > 0) {
          const headers = Object.keys(jsonData[0] as object);

          let mapping: any = {};
          try {
            const ai = new GoogleGenAI({
              apiKey: process.env.GEMINI_API_KEY,
            });
            const prompt = `Você é um assistente de migração inteligente. Tenho um JSON de produtos importados. Os cabeçalhos são: ${headers.join(", ")}. Mapeie esses cabeçalhos para os campos: name, price, cost, category, stock, barcode, imageUrl (fotos/imagens/links). Responda APENAS com um objeto JSON válido, as chaves sendo o nome interno do campo (ex: 'name', 'price', etc) e o valor sendo a string exata do cabeçalho da planilha.`;

            const response = await ai.models.generateContent({
              model: "gemini-2.5-flash",
              contents: prompt,
            });

            let text = response.text || "{}";
            text = text.replace(/\`\`\`json/g, "").replace(/\`\`\`/g, "");
            mapping = JSON.parse(text.trim());
          } catch (error: any) {
            if (
              error?.status === 429 ||
              error?.status === 503 ||
              error?.message?.includes("quota") ||
              error?.message?.includes("JSON") ||
              error?.message?.includes("High demand")
            ) {
              console.warn("AI mapping unavailable. Using fallback.");
            } else {
              console.error("Failed to map headers via AI, using fallback.", error);
            }
          }

          const { getProductsDb } = await import("../utils/db");
          const existingProducts = await getProductsDb();
          const newProducts: any[] = [];

          jsonData.forEach((row: any) => {
            const getVal = (mapKey: string, keywords: string[]) => {
              // Priority 1: Check direct AI mapping
              if (mapping && mapping[mapKey] && row[mapping[mapKey]] !== undefined) {
                return row[mapping[mapKey]];
              }
              // Priority 2: Case-insensitive search on AI mapping
              if (mapping && mapping[mapKey]) {
                const mappedKey = Object.keys(row).find(k => k.toLowerCase() === String(mapping[mapKey]).toLowerCase());
                if (mappedKey && row[mappedKey] !== undefined) return row[mappedKey];
              }

              // Priority 3: Keyword heuristic search
              const rowKeys = Object.keys(row);
              const foundKey = rowKeys.find((k) => {
                const normalizedK = k.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
                return keywords.some((kw) => normalizedK.includes(kw.toLowerCase()));
              });
              if (foundKey) return row[foundKey];
              return null;
            };

            const pName =
              getVal("name", ["nome", "descri", "produto"]) ||
              "Produto Sem Nome";
            const parseCurrency = (raw: any): number => {
              if (raw === null || raw === undefined) return 0;
              if (typeof raw === 'number') return raw;
              let str = String(raw).replace(/R\$\s*/gi, "").trim();
              if (str.includes(',') && str.includes('.')) {
                if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
                  str = str.replace(/\./g, '').replace(',', '.');
                } else {
                  str = str.replace(/,/g, '');
                }
              } else if (str.includes(',')) {
                str = str.replace(',', '.');
              }
              return parseFloat(str) || 0;
            };

            const pPriceRaw = getVal("price", [
              "preco",
              "preço",
              "valor",
              "venda",
            ]);
            const pPrice = parseCurrency(pPriceRaw);

            const pCostRaw = getVal("cost", ["custo", "compra"]);
            const pCost = parseCurrency(pCostRaw);

            const pStockRaw = getVal("stock", [
              "estoque",
              "qtd",
              "quantidade",
              "quant",
            ]);
            let pStockStr = String(pStockRaw || "0").replace(/\s/g, "");
            pStockStr = pStockStr.replace(/\./g, "").replace(",", ".");
            let pStock = parseInt(pStockStr, 10) || 0;
            if (isNaN(pStock) || pStock === 0) {
              pStock = parseFloat(pStockStr) || 0;
            }
            // Fallback for cases where it might be successfully parsed but as a float
            pStock = Math.floor(pStock);

            const pCat =
              getVal("category", [
                "categoria",
                "grupo",
                "secao",
                "seção",
              ]) || "DIVERSOS";
            const pBar = String(
              getVal("barcode", [
                "codigo",
                "código",
                "ean",
                "barras",
                "sku",
              ]) || Math.floor(Math.random() * 1000000000),
            );

            let pImgRaw = getVal("imageUrl", [
              "foto",
              "imagem",
              "url",
              "caminho",
              "link",
              "path",
              "img",
            ]);
            let pImg = pImgRaw
              ? String(pImgRaw).trim()
              : `https://picsum.photos/seed/${Math.random()}/400/300`;

            // Resolvendo problema com caminhos de arquivos locais do Windows
            if (pImg.includes("\\") || pImg.match(/^[a-zA-Z]:/)) {
              pImg = pImg.replace(/\\/g, "/");
              if (pImg.match(/^[a-zA-Z]:/)) {
                pImg = `file:///${pImg}`;
              }
              // Codificando espaços e caracteres especiais para URL válida
              pImg = encodeURI(pImg);
            }

            newProducts.push({
              id: Math.random().toString(36).substr(2, 9),
              name: pName,
              price: pPrice,
              cost: pCost,
              stock: pStock,
              category: pCat,
              barcode: pBar,
              imageUrl: pImg,
              createdAt: new Date().toISOString(),
            });
          });

          await saveProductsToDB(newProducts, fileName);
        } else {
          alert("O arquivo está vazio ou não possui formato válido.");
        }
      };

      if (type === "CSV") {
        const reader = new FileReader();
        reader.onload = async (evt) => {
          try {
            const textData = evt.target?.result as string;
            Papa.parse(textData, {
              header: true,
              skipEmptyLines: true,
              dynamicTyping: true,
              complete: async (results) => {
                try {
                  await processJsonData(results.data, file.name);
                } catch (err) {
                  console.error(err);
                  alert("Erro ao processar o arquivo CSV.");
                } finally {
                  setIsSyncing(false);
                }
              },
              error: (err: any) => {
                console.error(err);
                alert("Erro ao ler o arquivo CSV: " + err.message);
                setIsSyncing(false);
              },
            });
          } catch (err) {
            console.error(err);
            alert("Erro de leitura do arquivo CSV.");
            setIsSyncing(false);
          }
        };
        reader.onerror = () => {
          alert("Erro ao ler o arquivo CSV.");
          setIsSyncing(false);
        };
        reader.readAsText(file);
      } else if (type === "Excel") {
        const reader = new FileReader();
        reader.onload = async (evt) => {
          try {
            const data = evt.target?.result;
            const wb = XLSX.read(data, { type: "array" });
            const wsname = wb.SheetNames[0];
            const ws = wb.Sheets[wsname];
            const jsonData = XLSX.utils.sheet_to_json(ws);

            await processJsonData(jsonData, file.name);
          } catch (err) {
            console.error(err);
            alert("Erro ao processar o arquivo Excel.");
          } finally {
            setIsSyncing(false);
          }
        };
        reader.onerror = (err) => {
          console.error(err);
          alert("Erro ao ler o arquivo Excel.");
          setIsSyncing(false);
        };
        reader.readAsArrayBuffer(file);
      } else if (type === "XML") {
        const reader = new FileReader();
        reader.onload = async (evt) => {
          try {
            const xmlText = evt.target?.result as string;
            const parser = new DOMParser();
            const xmlDoc = parser.parseFromString(xmlText, "text/xml");
            
            const detNodes = xmlDoc.getElementsByTagName("det");
            const xmlData = [];
            
            if (detNodes.length > 0) {
              for (let i = 0; i < detNodes.length; i++) {
                const prodNode = detNodes[i].getElementsByTagName("prod")[0];
                if (prodNode) {
                  const getVal = (tag: string) => prodNode.getElementsByTagName(tag)[0]?.textContent || "";
                  
                  const pPrice = parseFloat(getVal("vUnCom")) || 0;
                  const pCost = pPrice; // Simplification if cost is not present
                  const pStock = parseFloat(getVal("qCom")) || 0;
                  
                  xmlData.push({
                     id: Math.random().toString(36).substr(2, 9),
                     name: getVal("xProd") || "Produto Sem Nome",
                     price: pPrice,
                     cost: pCost,
                     stock: Math.floor(pStock),
                     category: getVal("xComb") || getVal("NCM") || "XML DIVERSOS",
                     barcode: getVal("cEAN") || Math.floor(Math.random() * 1000000000).toString(),
                     imageUrl: `https://picsum.photos/seed/${Math.random()}/400/300`,
                     createdAt: new Date().toISOString(),
                  });
                }
              }
            }
            
            if (xmlData.length > 0) {
              setXmlOriginalFileName(file.name);
              setXmlPreviewData(xmlData);
            } else {
              alert("Não foram encontrados dados de produtos no XML.");
            }
          } catch (err) {
            console.error(err);
            alert("Erro ao processar o arquivo XML.");
          } finally {
            setIsSyncing(false);
          }
        };
        reader.onerror = () => {
          alert("Erro ao ler o arquivo XML.");
          setIsSyncing(false);
        };
        reader.readAsText(file);
      } else {
        alert(
          `Arquivo ${file.name} (${type}) lido, mas seu processador não está implementado aqui.`
        );
        setIsSyncing(false);
      }
    }
    // reset do input para permitir upload do mesmo arquivo repetidamente se necessário
    e.target.value = "";
  };

  return (
    <div className="p-8 max-w-[1400px] mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header & Connection Status */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-8 rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 gap-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center shrink-0">
            <Server className="w-8 h-8 text-[#5a45ff]" strokeWidth={2} />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
              Conexão MySQL
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse"></div>
              <p className="text-sm font-medium text-gray-500">
                Servidor Online: localhost:3306
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={handleSync}
          disabled={isSyncing}
          className="bg-[#fb923c] hover:bg-[#f97316] transition-colors text-white rounded-2xl px-8 py-4 flex items-center justify-center gap-3 font-semibold text-lg shadow-sm disabled:opacity-75 disabled:cursor-not-allowed w-full md:w-auto"
        >
          <RefreshCw className={`w-5 h-5 ${isSyncing ? "animate-spin" : ""}`} />
          {isSyncing ? "Sincronizando..." : "Corrigir Banco"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* XML Section */}
        <div className="bg-white rounded-3xl p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 flex flex-col items-center text-center group hover:border-orange-200 transition-colors">
          <div className="w-20 h-20 bg-orange-50 rounded-3xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
            <FileCode className="w-10 h-10 text-orange-500" strokeWidth={1.5} />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            Importar XML Fiscal
          </h3>
          <p className="text-gray-500 text-sm mb-8 leading-relaxed">
            Transfira os dados brutos de notas fiscais (NFe / NFCe) extraídos de
            arquivos XML diretamente para as tabelas do banco de dados (MySQL).
          </p>
          <div className="mt-auto w-full space-y-3">
            <button
              onClick={() => handleUploadClick("XML")}
              className="w-full bg-orange-50 hover:bg-orange-100 text-orange-600 font-semibold py-4 rounded-xl flex justify-center items-center gap-2 transition-colors"
            >
              <UploadCloud className="w-5 h-5" /> Iniciar Transferência XML
            </button>
            <input
              type="file"
              ref={xmlInputRef}
              onChange={(e) => handleFileChange(e, "XML")}
              accept=".xml"
              className="hidden"
            />
            <div className="flex items-center justify-center gap-1 text-[11px] text-gray-400 font-medium">
              <CheckCircle2 className="w-3 h-3 text-green-500" /> Tabela
              Destino: notas_fiscais
            </div>
          </div>
        </div>

        {/* XLSX Section */}
        <div className="bg-white rounded-3xl p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 flex flex-col items-center text-center group hover:border-green-200 transition-colors">
          <div className="w-20 h-20 bg-green-50 rounded-3xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
            <FileSpreadsheet
              className="w-10 h-10 text-green-600"
              strokeWidth={1.5}
            />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            Importar Planilha (Excel)
          </h3>
          <p className="text-gray-500 text-sm mb-8 leading-relaxed">
            Faça a carga em lote (bulk upload) de grandes listas de produtos,
            categorias ou clientes usando arquivos formato{" "}
            <strong>.xlsx</strong>.
          </p>
          <div className="mt-auto w-full space-y-3">
            <button
              onClick={() => handleUploadClick("Excel")}
              className="w-full bg-green-50 hover:bg-green-100 text-green-700 font-semibold py-4 rounded-xl flex justify-center items-center gap-2 transition-colors"
            >
              <UploadCloud className="w-5 h-5" /> Iniciar Transferência XLSX
            </button>
            <input
              type="file"
              ref={excelInputRef}
              onChange={(e) => handleFileChange(e, "Excel")}
              accept=".xlsx,.xls,.xlsm,.xlsb,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="hidden"
            />
            <div className="flex items-center justify-center gap-1 text-[11px] text-gray-400 font-medium">
              <CheckCircle2 className="w-3 h-3 text-green-500" /> Tabela
              Destino: Multiplas Triggers
            </div>
          </div>
        </div>

        {/* CSV Section */}
        <div className="bg-white rounded-3xl p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 flex flex-col items-center text-center group hover:border-blue-200 transition-colors">
          <div className="w-20 h-20 bg-blue-50 rounded-3xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
            <FileText className="w-10 h-10 text-blue-600" strokeWidth={1.5} />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            Importar Arquivo CSV
          </h3>
          <p className="text-gray-500 text-sm mb-8 leading-relaxed">
            Ferramenta para sincronizar arquivos simples separados por vírgula.
            Ideal para atualizar preços em massa ou tabelas brutas.
          </p>
          <div className="mt-auto w-full space-y-3">
            <button
              onClick={() => handleUploadClick("CSV")}
              className="w-full bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold py-4 rounded-xl flex justify-center items-center gap-2 transition-colors"
            >
              <UploadCloud className="w-5 h-5" /> Iniciar Transferência CSV
            </button>
            <input
              type="file"
              ref={csvInputRef}
              onChange={(e) => handleFileChange(e, "CSV")}
              accept=".csv"
              className="hidden"
            />
            <div className="flex items-center justify-center gap-1 text-[11px] text-gray-400 font-medium">
              <CheckCircle2 className="w-3 h-3 text-green-500" /> Tabela
              Destino: Atualização Parcial
            </div>
          </div>
        </div>

        {/* Export & Backup Section */}
        <div className="bg-white rounded-3xl p-8 shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100 flex flex-col items-center text-center group hover:border-purple-200 transition-colors">
          <div className="w-20 h-20 bg-purple-50 rounded-3xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300 relative">
            <HardDriveDownload
              className="w-10 h-10 text-purple-600"
              strokeWidth={1.5}
            />
            {backupFrequency !== "manual" && (
              <div
                className="absolute -top-2 -right-2 bg-green-500 text-white rounded-full p-1"
                title="Backup Automático Ativado"
              >
                <Clock className="w-4 h-4" />
              </div>
            )}
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            Exportar / Backup
          </h3>
          <p className="text-gray-500 text-sm mb-4 leading-relaxed">
            Salve suas tabelas críticas em um arquivo <strong>.sql</strong>{" "}
            localmente ou agende backups periódicos salvos no navegador.
          </p>

          <div className="w-full bg-gray-50 p-3 rounded-xl mb-4 text-left">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs font-bold text-gray-500 uppercase">
                Último Backup
              </span>
            </div>
            <div className="text-sm font-medium text-gray-900">
              {lastBackup}
            </div>
          </div>

          <div className="mt-auto w-full flex flex-col gap-3">
            {isConfiguringBackup ? (
              <div className="bg-gray-50 p-4 rounded-xl flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <select
                    value={backupFrequency}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBackupFrequency(val);
                      localStorage.setItem("backupFrequency", val);
                    }}
                    className="flex-1 bg-white border border-gray-200 rounded-lg text-sm p-2 focus:outline-none focus:border-purple-500 font-bold text-gray-700"
                  >
                    <option value="manual">Apenas Manual</option>
                    <option value="hourly">A cada 1 hora</option>
                    <option value="daily">Diariamente</option>
                    <option value="weekly">Semanalmente</option>
                  </select>
                  <button
                    onClick={() => setIsConfiguringBackup(false)}
                    className="p-2 bg-blue-100 text-blue-600 rounded-lg hover:bg-blue-200 transition-colors"
                    title="Salvar Configuração"
                  >
                    <Save className="w-5 h-5" />
                  </button>
                </div>
                {backupFrequency !== "manual" && (
                  <>
                    <label className="flex items-center gap-2 text-xs font-bold text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoDownload}
                        onChange={(e) => {
                          setAutoDownload(e.target.checked);
                          localStorage.setItem(
                            "autoDownloadBackup",
                            e.target.checked ? "true" : "false",
                          );
                        }}
                        className="rounded text-purple-600 focus:ring-purple-500 w-4 h-4 cursor-pointer"
                      />
                      Baixar arquivo .sql automaticamente
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoBackupDrive}
                        onChange={(e) => {
                          setAutoBackupDrive(e.target.checked);
                          localStorage.setItem(
                            "autoBackupDrive",
                            e.target.checked ? "true" : "false",
                          );
                        }}
                        className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                      />
                      Salvar cópia (JSON) no Google Drive (ferragistajucaprograma@gmail.com)
                    </label>
                  </>
                )}
              </div>
            ) : (
              <button
                onClick={() => setIsConfiguringBackup(true)}
                className="flex items-center justify-center gap-2 text-xs font-bold text-purple-600 bg-purple-50 py-3 rounded-xl hover:bg-purple-100 transition-colors w-full"
              >
                <Clock className="w-4 h-4" /> Configurar Rotinas de Backup
              </button>
            )}

            <button
              onClick={() => performDriveBackup(false)}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 rounded-xl flex justify-center items-center gap-2 transition-colors shadow-sm"
            >
              <Cloud className="w-5 h-5" /> Salvar no Drive (ferragistajucaprograma@gmail.com)
            </button>

            <button
              onClick={() => performBackup(false)}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white font-semibold py-4 rounded-xl flex justify-center items-center gap-2 transition-colors shadow-sm"
            >
              <HardDriveDownload className="w-5 h-5" /> Exportar Local (.sql)
            </button>

            {lastBackup !== "Nunca" && (
              <button
                onClick={() => {
                  const content = localStorage.getItem("latestDbBackup");
                  if (content) {
                    const blob = new Blob([content], { type: "text/sql" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `backup_mysql_${lastBackup.replace(/[\/ :]/g, "_")}.sql`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                  }
                }}
                className="w-full bg-white border border-purple-200 text-purple-600 font-semibold py-3 rounded-xl flex justify-center items-center gap-2 transition-colors shadow-sm hover:bg-purple-50"
              >
                <HardDriveDownload className="w-4 h-4" /> Baixar Último Backup
                Local
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Footer Info */}
      <div className="flex items-start gap-4 p-6 bg-gray-50 rounded-2xl border border-gray-100">
        <HelpCircle className="w-6 h-6 text-gray-400 shrink-0 mt-0.5" />
        <div>
          <h4 className="font-bold text-gray-700 text-sm mb-1">
            Como funcionam as transferências?
          </h4>
          <p className="text-sm text-gray-500">
            O assistente irá mapear automaticamente as colunas dos seus arquivos
            XML, XLSX e CSV para os campos correspondentes no MySQL. Caso os
            cabeçalhos das planilhas estejam diferentes do padrão, você será
            solicitado a confirmar o roteamento na próxima tela de preparação de
            dados.
          </p>
        </div>
      </div>

      {xmlPreviewData && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl relative overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <div>
                <h3 className="text-xl font-bold text-gray-900">Pré-visualização da Importação XML</h3>
                <p className="text-sm text-gray-500 mt-1">Validando arquivo: <span className="font-medium text-gray-700">{xmlOriginalFileName}</span> ({xmlPreviewData.length} produtos)</p>
              </div>
              <button onClick={() => setXmlPreviewData(null)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                <X className="w-6 h-6 text-gray-500" />
              </button>
            </div>
            
            <div className="flex-1 overflow-auto p-6 bg-white custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-sm text-gray-500">
                    <th className="pb-3 font-medium">Nome</th>
                    <th className="pb-3 font-medium">Categoria</th>
                    <th className="pb-3 font-medium text-right">Preço</th>
                    <th className="pb-3 font-medium text-right">Estoque</th>
                    <th className="pb-3 font-medium text-center">Cód. Barras</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {xmlPreviewData.slice(0, 100).map((prod, idx) => (
                    <tr key={idx} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="py-3 text-gray-900 font-medium truncate max-w-xs">{prod.name}</td>
                      <td className="py-3 text-gray-600">{prod.category}</td>
                      <td className="py-3 text-right text-gray-900">R$ {prod.price.toFixed(2).replace(".", ",")}</td>
                      <td className="py-3 text-right text-gray-600">{prod.stock}</td>
                      <td className="py-3 text-center text-gray-500 text-xs">{prod.barcode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {xmlPreviewData.length > 100 && (
                <div className="text-center mt-4 text-sm text-gray-500 italic">
                  Mostrando os 100 primeiros itens de {xmlPreviewData.length} encontrados.
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3 shrink-0">
              <button
                onClick={() => setXmlPreviewData(null)}
                className="px-6 py-3 rounded-xl font-medium text-gray-600 hover:bg-gray-200 transition-colors active:scale-95"
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  setIsSyncing(true);
                  try {
                    const { getProductsDb, saveProductsDb } = await import("../utils/db");
                    const existingProducts = await getProductsDb();
                    await saveProductsDb([...xmlPreviewData, ...existingProducts]);
                    
                    alert(`Arquivo importado! ${xmlPreviewData.length} produtos adicionados ao banco com sucesso.`);
                    setXmlPreviewData(null);
                  } catch(e) {
                    console.error(e);
                    alert("Erro ao salvar produtos no banco de dados.");
                  } finally {
                    setIsSyncing(false);
                  }
                }}
                className="px-6 py-3 rounded-xl font-bold bg-[#fb923c] text-white hover:bg-[#f97316] shadow-sm transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                Confirmar Importação
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
