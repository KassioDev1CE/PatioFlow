import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import Papa from "papaparse";
import { XMLParser } from "fast-xml-parser";
import { supabase } from "@/integrations/supabase/client";
import { getOficinaId } from "@/lib/patio";
import { generateSku } from "@/components/BarcodeScanner";
import { useSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, FileSpreadsheet, FileCode2, Upload, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/estoque/importar")({
  head: () => ({
    meta: [
      { title: "Importar Estoque — PatioFlow" },
      { name: "description", content: "Importe peças em massa via CSV ou XML de NFe." },
    ],
  }),
  component: ImportarEstoque,
});

type CsvRow = { nome: string; quantidade: number; custo: number };
type NfeRow = { nome: string; codigo: string; quantidade: number; custo: number };

function ImportarEstoque() {
  const { data: me } = useSession();
  const readOnly = me?.role === "mecanico";

  if (readOnly) {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        <p className="text-sm text-muted-foreground">Você não tem permissão para importar estoque.</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <Link to="/estoque" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2">
            <ArrowLeft className="h-3 w-3" /> Voltar ao estoque
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Importar estoque
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Cadastre peças em massa a partir de uma planilha CSV ou de uma Nota Fiscal Eletrônica (XML).
          </p>
        </div>
      </div>

      <Tabs defaultValue="csv" className="w-full">
        <TabsList className="grid grid-cols-2 w-full max-w-md">
          <TabsTrigger value="csv" className="gap-2"><FileSpreadsheet className="h-4 w-4" /> CSV</TabsTrigger>
          <TabsTrigger value="xml" className="gap-2"><FileCode2 className="h-4 w-4" /> XML (NFe)</TabsTrigger>
        </TabsList>

        <TabsContent value="csv" className="mt-6">
          <CsvImporter />
        </TabsContent>
        <TabsContent value="xml" className="mt-6">
          <NfeImporter />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------------- Dropzone ---------------- */
function Dropzone({
  accept,
  onFile,
  file,
  onClear,
  hint,
}: {
  accept: string;
  onFile: (f: File) => void;
  file: File | null;
  onClear: () => void;
  hint: string;
}) {
  const [drag, setDrag] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDrag(false);
      const f = e.dataTransfer.files?.[0];
      if (f) onFile(f);
    },
    [onFile],
  );

  if (file) {
    return (
      <div className="flex items-center justify-between border border-border rounded-md px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <Upload className="h-4 w-4 text-muted-foreground shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-medium truncate">{file.name}</div>
            <div className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</div>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onClear}><X className="h-4 w-4" /></Button>
      </div>
    );
  }

  return (
    <label
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={handleDrop}
      className={`flex flex-col items-center justify-center border border-dashed rounded-md px-6 py-12 text-center cursor-pointer transition-colors ${
        drag ? "border-primary bg-primary/5" : "border-border hover:border-foreground/30"
      }`}
    >
      <Upload className="h-6 w-6 text-muted-foreground mb-3" />
      <div className="text-sm font-medium">Arraste o arquivo aqui ou clique para selecionar</div>
      <div className="text-xs text-muted-foreground mt-1">{hint}</div>
      <input
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
        }}
      />
    </label>
  );
}

/* ---------------- CSV ---------------- */
function CsvImporter() {
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<CsvRow[]>([]);
  const [loading, setLoading] = useState(false);

  function parseFile(f: File) {
    setFile(f);
    Papa.parse<Record<string, string>>(f, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: (res) => {
        const parsed: CsvRow[] = res.data
          .map((r) => ({
            nome: (r["nome"] || r["produto"] || r["nome do produto"] || "").trim(),
            quantidade: Number(String(r["quantidade"] || r["qtd"] || "0").replace(",", ".")) || 0,
            custo: Number(String(r["custo"] || r["valor de custo"] || r["valor"] || "0").replace(",", ".")) || 0,
          }))
          .filter((r) => r.nome);
        setRows(parsed);
        if (!parsed.length) toast.error("Nenhuma linha válida encontrada. Colunas esperadas: nome, quantidade, custo.");
      },
      error: (err) => toast.error(`Erro ao ler CSV: ${err.message}`),
    });
  }

  function clear() {
    setFile(null);
    setRows([]);
  }

  async function confirmar() {
    if (!rows.length) return;
    setLoading(true);
    try {
      const oficina_id = await getOficinaId();
      const payload = rows.map((r) => ({
        oficina_id,
        nome: r.nome,
        sku: generateSku(),
        custo: r.custo,
        preco_venda: r.custo,
        estoque_atual: r.quantidade,
        estoque_minimo: 0,
      }));
      const { error } = await supabase.from("pecas").insert(payload);
      if (error) throw error;
      toast.success(`${payload.length} peça(s) importada(s) com sucesso.`);
      clear();
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao importar");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <Dropzone
        accept=".csv,text/csv"
        onFile={parseFile}
        file={file}
        onClear={clear}
        hint="Arquivo .csv com as colunas: nome, quantidade, custo"
      />

      {rows.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">{rows.length} item(ns) prontos para importar</div>
            <Button onClick={confirmar} disabled={loading}>
              {loading ? "Importando…" : "Confirmar importação"}
            </Button>
          </div>
          <PreviewTable
            columns={["Nome do Produto", "Quantidade", "Custo"]}
            rows={rows.map((r) => [r.nome, String(r.quantidade), `R$ ${r.custo.toFixed(2)}`])}
          />
        </div>
      )}
    </div>
  );
}

/* ---------------- NFe XML ---------------- */
function NfeImporter() {
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<NfeRow[]>([]);
  const [loading, setLoading] = useState(false);

  async function parseFile(f: File) {
    setFile(f);
    try {
      const text = await f.text();
      const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: true });
      const json = parser.parse(text);
      const nfe = json?.nfeProc?.NFe ?? json?.NFe ?? json;
      const det = nfe?.infNFe?.det;
      const items = Array.isArray(det) ? det : det ? [det] : [];
      const parsed: NfeRow[] = items
        .map((item: any) => {
          const prod = item?.prod ?? {};
          return {
            nome: String(prod.xProd ?? "").trim(),
            codigo: String(prod.cProd ?? "").trim(),
            quantidade: Number(prod.qCom ?? 0) || 0,
            custo: Number(prod.vUnCom ?? 0) || 0,
          };
        })
        .filter((r: NfeRow) => r.nome);
      setRows(parsed);
      if (!parsed.length) toast.error("Nenhum produto encontrado na NFe.");
    } catch (e: any) {
      toast.error(`Erro ao ler XML: ${e.message ?? e}`);
    }
  }

  function clear() {
    setFile(null);
    setRows([]);
  }

  async function processar() {
    if (!rows.length) return;
    setLoading(true);
    try {
      const oficina_id = await getOficinaId();
      let criados = 0;
      let atualizados = 0;

      for (const r of rows) {
        // Try to find by codigo_barras (fornecedor code) within the oficina
        const { data: existente } = await supabase
          .from("pecas")
          .select("id, estoque_atual")
          .eq("oficina_id", oficina_id)
          .eq("codigo_barras", r.codigo)
          .maybeSingle();

        if (existente) {
          const novoEstoque = (existente as any).estoque_atual + r.quantidade;
          const { error } = await supabase
            .from("pecas")
            .update({ estoque_atual: novoEstoque, custo: r.custo })
            .eq("id", (existente as any).id);
          if (error) throw error;
          atualizados++;
        } else {
          const { error } = await supabase.from("pecas").insert({
            oficina_id,
            nome: r.nome,
            sku: generateSku(),
            codigo_barras: r.codigo || null,
            custo: r.custo,
            preco_venda: r.custo,
            estoque_atual: r.quantidade,
            estoque_minimo: 0,
          });
          if (error) throw error;
          criados++;
        }
      }
      toast.success(`NFe processada · ${criados} novo(s), ${atualizados} atualizado(s).`);
      clear();
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao processar NFe");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <Dropzone
        accept=".xml,text/xml,application/xml"
        onFile={parseFile}
        file={file}
        onClear={clear}
        hint="Arquivo .xml de Nota Fiscal Eletrônica (NFe)"
      />

      {rows.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">{rows.length} item(ns) encontrados na nota</div>
            <Button onClick={processar} disabled={loading}>
              {loading ? "Processando…" : "Processar NFe"}
            </Button>
          </div>
          <PreviewTable
            columns={["Código", "Nome do Produto", "Quantidade", "Valor Unitário"]}
            rows={rows.map((r) => [r.codigo || "—", r.nome, String(r.quantidade), `R$ ${r.custo.toFixed(2)}`])}
          />
        </div>
      )}
    </div>
  );
}

/* ---------------- Preview Table ---------------- */
function PreviewTable({ columns, rows }: { columns: string[]; rows: string[][] }) {
  return (
    <div className="border border-border rounded-md overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/30">
            <tr>
              {columns.map((c) => (
                <th key={c} className="text-left font-medium px-4 py-2.5 text-muted-foreground">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-border">
                {r.map((cell, j) => (
                  <td key={j} className="px-4 py-2 whitespace-nowrap">{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}