import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { RequireRole } from "@/components/RequireRole";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Code2,
  Copy,
  FileDown,
  FileText,
  Pencil,
  Plus,
  Search,
  Send,
  Settings2,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  atualizarNotaFiscal,
  buildNfeXml400,
  carregarConfigFiscal,
  DEFAULT_FISCAL_CONFIG,
  downloadXmlFile,
  excluirNotaFiscalRascunho,
  formatChaveAcesso,
  FORMAS_PAGAMENTO_SEFAZ,
  getFormaPagamentoLabel,
  isValidCpfCnpj,
  listarNotasFiscais,
  mapFormaPagamentoToSefaz,
  onlyDigits,
  salvarConfigFiscal,
  salvarNotaFiscal,
  UF_IBGE_MAP,
  UFS_BRASIL,
  type FiscalConfig,
  type NfeAmbiente,
  type NfeDestinatario,
  type NfeItem,
  type NfeModelo,
  type NfeOrigemTipo,
  type NotaFiscalRecord,
} from "@/lib/nfe";
import { exportDanfePdf } from "@/lib/danfe";
import { cancelarNfeSped, transmitirNfeSped, verificarServicoNfe } from "@/lib/nfe.functions";
import { listarVendasPdv } from "@/lib/pdv";

export const Route = createFileRoute("/_authenticated/notas-fiscais")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["os"] === "string" ? { os: search["os"] } : {}),
    ...(typeof search["venda"] === "string" ? { venda: search["venda"] } : {}),
  }),
  head: () => ({
    meta: [
      { name: "description", content: "Emissão e gestão de NF-e e NFC-e integrada ao nfephp-org/sped-nfe." },
      { property: "og:title", content: "Notas Fiscais — PatioFlow" },
      { property: "og:description", content: "Gere XML 4.00, DANFE em PDF e transmita notas fiscais via sped-nfe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Notas Fiscais — PatioFlow" },
    ],
  }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <NotasFiscaisPage />
    </RequireRole>
  ),
});

const brl = (n: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n ?? 0));

function statusBadge(status: NotaFiscalRecord["status"]) {
  if (status === "autorizada") return <Badge className="bg-status-ok text-white hover:bg-status-ok/90">Autorizada</Badge>;
  if (status === "rejeitada") return <Badge variant="destructive">Rejeitada</Badge>;
  if (status === "cancelada") return <Badge variant="outline" className="text-muted-foreground">Cancelada</Badge>;
  return <Badge variant="secondary">Rascunho XML</Badge>;
}

function emptyItem(cfg: FiscalConfig): NfeItem {
  return {
    codigo: "",
    descricao: "",
    ncm: cfg.ncm_padrao || "87089990",
    cfop: cfg.cfop_padrao || "5102",
    unidade: "UN",
    quantidade: 1,
    valor_unitario: 0,
    desconto: 0,
    csosn: cfg.csosn_padrao || "102",
    cst: cfg.cst_padrao || "00",
  };
}

function NotasFiscaisPage() {
  const qc = useQueryClient();
  const { os: queryOsId, venda: queryVendaId } = Route.useSearch();
  const initialTab = queryOsId || queryVendaId ? "nova" : "notas";
  const [tab, setTab] = useState<string>(initialTab);
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<string>("todas");

  const checkService = useServerFn(verificarServicoNfe);
  const transmitirFn = useServerFn(transmitirNfeSped);
  const cancelarFn = useServerFn(cancelarNfeSped);

  const { data: serviceStatus } = useQuery({
    queryKey: ["nfe-service-status"],
    queryFn: () => checkService(),
    staleTime: 60_000,
    retry: false,
  });

  const { data: configRes } = useQuery({
    queryKey: ["fiscal-config"],
    queryFn: carregarConfigFiscal,
  });

  const { data: notasRes } = useQuery({
    queryKey: ["notas-fiscais"],
    queryFn: listarNotasFiscais,
  });

  const { data: ordens = [] } = useQuery({
    queryKey: ["nfe-ordens-origem"],
    queryFn: async () => {
      const { data } = await supabase
        .from("ordens_servico")
        .select("id, status, created_at, veiculos(placa, modelo, clientes(nome, whatsapp)), itens_orcamento(id, nome_item, valor, quantidade, status_item, peca_id)")
        .order("created_at", { ascending: false })
        .limit(60);
      return (data ?? []) as any[];
    },
  });

  const { data: pdvRes } = useQuery({
    queryKey: ["nfe-pdv-origem"],
    queryFn: listarVendasPdv,
  });

  const { data: oficinaRow } = useQuery({
    queryKey: ["nfe-oficina-info"],
    queryFn: async () => {
      const { data } = await supabase.from("oficinas").select("nome, cidade, whatsapp").limit(1).maybeSingle();
      return data;
    },
  });

  const vendas = pdvRes?.vendas ?? [];
  const notas = notasRes?.notas ?? [];
  const cloudReady = (configRes?.cloudReady ?? true) && (notasRes?.cloudReady ?? true);

  // ==================== Form: Configuração Fiscal ====================
  const [config, setConfig] = useState<FiscalConfig>(DEFAULT_FISCAL_CONFIG);
  const [salvandoConfig, setSalvandoConfig] = useState(false);

  useEffect(() => {
    if (!configRes?.config) return;
    setConfig((prev) => ({
      ...DEFAULT_FISCAL_CONFIG,
      ...configRes.config,
      razao_social: configRes.config.razao_social || oficinaRow?.nome || prev.razao_social,
      nome_fantasia: configRes.config.nome_fantasia || oficinaRow?.nome || prev.nome_fantasia,
      municipio: configRes.config.municipio || oficinaRow?.cidade || prev.municipio,
      telefone: configRes.config.telefone || oficinaRow?.whatsapp || prev.telefone,
    }));
  }, [configRes, oficinaRow]);

  // ==================== Form: Nova Nota ====================
  const [origemTipo, setOrigemTipo] = useState<NfeOrigemTipo>(queryOsId ? "os" : queryVendaId ? "pdv" : "avulsa");
  const [origemId, setOrigemId] = useState<string>(queryOsId ?? queryVendaId ?? "");
  const [modelo, setModelo] = useState<NfeModelo>("55");
  const [ambiente, setAmbiente] = useState<NfeAmbiente>("homologacao");
  const [natureza, setNatureza] = useState<string>("VENDA DE MERCADORIA");
  const [formaPag, setFormaPag] = useState<string>("17");
  const [observacao, setObservacao] = useState<string>("");
  const [dest, setDest] = useState<NfeDestinatario>({
    nome: "Consumidor final",
    documento: "",
    inscricao_estadual: "",
    email: "",
    telefone: "",
    logradouro: "",
    numero: "",
    bairro: "",
    municipio: "",
    uf: "CE",
    cep: "",
  });
  const [itens, setItens] = useState<NfeItem[]>([emptyItem(DEFAULT_FISCAL_CONFIG)]);
  const [gerando, setGerando] = useState(false);
  const [notaEditando, setNotaEditando] = useState<NotaFiscalRecord | null>(null);

  // Modais
  const [notaXml, setNotaXml] = useState<NotaFiscalRecord | null>(null);
  const [notaCancelar, setNotaCancelar] = useState<NotaFiscalRecord | null>(null);
  const [justificativaCancel, setJustificativaCancel] = useState("");
  const [notaExcluir, setNotaExcluir] = useState<NotaFiscalRecord | null>(null);
  const [transmitindoId, setTransmitindoId] = useState<string | null>(null);

  useEffect(() => {
    if (configRes?.config) {
      setAmbiente(configRes.config.ambiente);
      setNatureza(configRes.config.natureza_operacao_padrao || "VENDA DE MERCADORIA");
    }
  }, [configRes?.config?.ambiente, configRes?.config?.natureza_operacao_padrao]);

  function preencherDeOs(osId: string) {
    const os = ordens.find((o) => o.id === osId);
    if (!os) return;
    setOrigemTipo("os");
    setOrigemId(os.id);
    const cliente = os.veiculos?.clientes;
    setDest((d) => ({
      ...d,
      nome: cliente?.nome || "Consumidor final",
      telefone: cliente?.whatsapp || d.telefone,
    }));
    const aprovados = (os.itens_orcamento ?? []).filter((i: any) => i.status_item === "Aprovado");
    const baseItens = aprovados.length > 0 ? aprovados : (os.itens_orcamento ?? []);
    if (baseItens.length > 0) {
      setItens(
        baseItens.map((it: any, idx: number) => ({
          codigo: String(it.peca_id || idx + 1).slice(0, 8),
          descricao: it.nome_item,
          ncm: config.ncm_padrao || "87089990",
          cfop: config.cfop_padrao || "5102",
          unidade: "UN",
          quantidade: Math.max(1, Number(it.quantidade || 1)),
          valor_unitario: Number(it.valor || 0) / Math.max(1, Number(it.quantidade || 1)),
          desconto: 0,
          csosn: config.csosn_padrao || "102",
          cst: config.cst_padrao || "00",
        })),
      );
    }
    setNatureza("VENDA DE MERCADORIA / SERVICO");
    setObservacao(`Referente a OS #${String(os.id).slice(0, 8).toUpperCase()} - Veiculo placa ${os.veiculos?.placa ?? ""}`);
  }

  function preencherDeVendaPdv(vendaId: string) {
    const venda = vendas.find((v) => v.id === vendaId);
    if (!venda) return;
    setOrigemTipo("pdv");
    setOrigemId(venda.id);
    setDest((d) => ({
      ...d,
      nome: venda.cliente_nome || "Consumidor final",
    }));
    setFormaPag(mapFormaPagamentoToSefaz(venda.forma_pagamento));
    const descPorItem = venda.itens.length > 0 ? venda.desconto / venda.itens.length : 0;
    setItens(
      venda.itens.map((it, idx) => ({
        codigo: String(it.sku || it.peca_id || idx + 1).slice(0, 12),
        descricao: it.nome_peca,
        ncm: config.ncm_padrao || "87089990",
        cfop: config.cfop_padrao || "5102",
        unidade: "UN",
        quantidade: Math.max(1, Number(it.quantidade || 1)),
        valor_unitario: Number(it.preco_unitario || 0),
        desconto: Number(descPorItem.toFixed(2)),
        csosn: config.csosn_padrao || "102",
        cst: config.cst_padrao || "00",
      })),
    );
    setModelo("65");
    setNatureza("VENDA DE MERCADORIA");
    setObservacao(venda.observacao || `Referente a Venda PDV #${String(venda.id).slice(0, 8).toUpperCase()}`);
  }

  // Prefill automático se veio de ?os=... ou ?venda=...
  useEffect(() => {
    if (queryOsId && ordens.length > 0) {
      preencherDeOs(queryOsId);
      setTab("nova");
    }
  }, [queryOsId, ordens.length]);

  useEffect(() => {
    if (queryVendaId && vendas.length > 0) {
      preencherDeVendaPdv(queryVendaId);
      setTab("nova");
    }
  }, [queryVendaId, vendas.length]);

  const totaisNovaNota = useMemo(() => {
    let subtotal = 0;
    let desconto = 0;
    for (const it of itens) {
      const sub = Math.max(0, Number(it.quantidade || 0)) * Math.max(0, Number(it.valor_unitario || 0));
      subtotal += sub;
      desconto += Math.min(sub, Math.max(0, Number(it.desconto || 0)));
    }
    return { subtotal, desconto, total: Math.max(0, subtotal - desconto) };
  }, [itens]);

  const notasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return notas.filter((n) => {
      if (filtroStatus !== "todas" && n.status !== filtroStatus) return false;
      if (!q) return true;
      return (
        String(n.numero).includes(q) ||
        n.chave_acesso.toLowerCase().includes(q) ||
        (n.destinatario_json?.nome ?? "").toLowerCase().includes(q)
      );
    });
  }, [notas, busca, filtroStatus]);

  const kpis = useMemo(() => {
    const autorizadas = notas.filter((n) => n.status === "autorizada");
    const rascunhos = notas.filter((n) => n.status === "rascunho");
    const totalAutorizado = autorizadas.reduce((s, n) => s + Number(n.total || 0), 0);
    return {
      qtdAutorizadas: autorizadas.length,
      qtdRascunhos: rascunhos.length,
      totalAutorizado,
      qtdTotal: notas.length,
    };
  }, [notas]);

  async function handleSalvarConfig() {
    if (config.cnpj && !isValidCpfCnpj(config.cnpj)) {
      return toast.error("CNPJ inválido. Verifique os dígitos informados.");
    }
    setSalvandoConfig(true);
    try {
      const { persistedInCloud } = await salvarConfigFiscal(config);
      qc.invalidateQueries({ queryKey: ["fiscal-config"] });
      toast.success(
        persistedInCloud
          ? "Configuração fiscal salva na nuvem."
          : "Configuração fiscal salva localmente (execute a migration SQL para salvar no Supabase).",
      );
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao salvar configuração fiscal.");
    } finally {
      setSalvandoConfig(false);
    }
  }

  function resetarFormularioNota() {
    setNotaEditando(null);
    setOrigemTipo("avulsa");
    setOrigemId("");
    setModelo("55");
    setAmbiente(config.ambiente);
    setNatureza(config.natureza_operacao_padrao || "VENDA DE MERCADORIA");
    setFormaPag("17");
    setObservacao("");
    setDest({
      nome: "Consumidor final",
      documento: "",
      inscricao_estadual: "",
      email: "",
      telefone: "",
      logradouro: "",
      numero: "",
      bairro: "",
      municipio: "",
      uf: config.uf || "CE",
      cep: "",
    });
    setItens([emptyItem(config)]);
  }

  function iniciarEdicao(n: NotaFiscalRecord) {
    setNotaEditando(n);
    setOrigemTipo(n.origem_tipo);
    setOrigemId(n.origem_id ?? "");
    setModelo(n.modelo);
    setAmbiente(n.ambiente);
    setNatureza(n.natureza_operacao || config.natureza_operacao_padrao || "VENDA DE MERCADORIA");
    setFormaPag(n.forma_pagamento_sefaz || "17");
    setObservacao(n.observacao ?? "");
    setDest({
      nome: n.destinatario_json?.nome || "Consumidor final",
      documento: n.destinatario_json?.documento || "",
      inscricao_estadual: n.destinatario_json?.inscricao_estadual || "",
      email: n.destinatario_json?.email || "",
      telefone: n.destinatario_json?.telefone || "",
      logradouro: n.destinatario_json?.logradouro || "",
      numero: n.destinatario_json?.numero || "",
      bairro: n.destinatario_json?.bairro || "",
      municipio: n.destinatario_json?.municipio || "",
      codigo_municipio_ibge: n.destinatario_json?.codigo_municipio_ibge || "",
      uf: n.destinatario_json?.uf || config.uf || "CE",
      cep: n.destinatario_json?.cep || "",
    });
    setItens(
      n.itens_json && n.itens_json.length > 0
        ? n.itens_json.map((it) => ({ ...it }))
        : [emptyItem(config)],
    );
    setTab("nova");
  }

  async function handleGerarNota(transmitirAgora: boolean) {
    const itensValidos = itens.filter((i) => i.descricao.trim() && i.quantidade > 0);
    if (itensValidos.length === 0) {
      return toast.error("Adicione ao menos um item com descrição e quantidade.");
    }
    if (dest.documento && !isValidCpfCnpj(dest.documento)) {
      return toast.error("CPF/CNPJ do destinatário inválido.");
    }
    const cnpjEmit = onlyDigits(config.cnpj || notaEditando?.emitente_json?.cnpj || "");
    if (transmitirAgora && (!cnpjEmit || !isValidCpfCnpj(cnpjEmit))) {
      setTab("config");
      return toast.error("Configure um CNPJ válido do emitente antes de transmitir.");
    }

    const editando = notaEditando;
    const serie = editando
      ? editando.serie
      : modelo === "65"
        ? config.serie_nfce
        : config.serie_nfe;
    const numero = editando
      ? editando.numero
      : modelo === "65"
        ? config.proximo_numero_nfce
        : config.proximo_numero_nfe;

    const configParaXml: FiscalConfig = editando
      ? {
          ...config,
          cnpj: config.cnpj || editando.emitente_json?.cnpj || "",
          razao_social: config.razao_social || editando.emitente_json?.razao_social || "",
          nome_fantasia: config.nome_fantasia || editando.emitente_json?.nome_fantasia || "",
        }
      : config;

    setGerando(true);
    try {
      const built = buildNfeXml400({
        config: configParaXml,
        modelo,
        serie,
        numero,
        ambiente,
        naturezaOperacao: natureza,
        formaPagamentoSefaz: formaPag,
        destinatario: dest,
        itens: itensValidos,
        observacao,
      });

      let status: NotaFiscalRecord["status"] = "rascunho";
      let protocolo: string | null = null;
      let cstat: string | null = null;
      let motivo: string | null = "XML 4.00 gerado localmente (aguardando transmissão via nfephp-org/sped-nfe).";
      let xmlAutorizado: string | null = null;

      if (transmitirAgora) {
        const res = await transmitirFn({
          data: {
            chaveAcesso: built.chave,
            modelo,
            ambiente,
            uf: configParaXml.uf,
            cnpj: cnpjEmit,
            razaoSocial: configParaXml.razao_social || configParaXml.nome_fantasia || "OFICINA EMITENTE",
            xml: built.xml,
          },
        });
        status = res.status;
        protocolo = res.protocolo;
        cstat = res.cstat;
        motivo = res.motivo;
        xmlAutorizado = res.xmlAutorizado;
        if (res.ok) {
          toast.success(`Nota ${modelo === "65" ? "NFC-e" : "NF-e"} #${numero} autorizada pela SEFAZ!`);
        } else if (!res.configured) {
          toast.warning(res.motivo);
        } else {
          toast.error(`Rejeitada: ${res.motivo}`);
        }
      } else {
        toast.success(
          editando
            ? `Alterações salvas na nota #${numero}.`
            : `Rascunho XML 4.00 (#${numero}) gerado com sucesso.`,
        );
      }

      if (editando) {
        await atualizarNotaFiscal(editando, {
          modelo,
          ambiente,
          status,
          protocolo,
          cstat,
          motivo_status: motivo,
          natureza_operacao: natureza,
          forma_pagamento_sefaz: formaPag,
          destinatario_json: dest,
          itens_json: itensValidos,
          subtotal: built.subtotal,
          desconto: built.desconto,
          total: built.total,
          xml_conteudo: built.xml,
          xml_autorizado: xmlAutorizado,
          observacao,
          chave_acesso: built.chave,
        });
        setNotaEditando(null);
      } else {
        await salvarNotaFiscal({
          origem_tipo: origemTipo,
          origem_id: origemId || null,
          modelo,
          serie,
          numero,
          chave_acesso: built.chave,
          protocolo,
          ambiente,
          status,
          cstat,
          motivo_status: motivo,
          natureza_operacao: natureza,
          forma_pagamento_sefaz: formaPag,
          emitente_json: {
            razao_social: config.razao_social || oficinaRow?.nome || "Oficina",
            nome_fantasia: config.nome_fantasia || oficinaRow?.nome || "",
            cnpj: config.cnpj,
            inscricao_estadual: config.inscricao_estadual,
            inscricao_municipal: config.inscricao_municipal,
            uf: config.uf,
            municipio: config.municipio,
            logradouro: config.logradouro,
            numero: config.numero,
            complemento: config.complemento,
            bairro: config.bairro,
            cep: config.cep,
            telefone: config.telefone,
          },
          destinatario_json: dest,
          itens_json: itensValidos,
          subtotal: built.subtotal,
          desconto: built.desconto,
          total: built.total,
          xml_conteudo: built.xml,
          xml_autorizado: xmlAutorizado,
          observacao,
        });

        // Avança numeração sequencial apenas para notas novas
        const nextCfg: FiscalConfig =
          modelo === "65"
            ? { ...config, proximo_numero_nfce: numero + 1 }
            : { ...config, proximo_numero_nfe: numero + 1 };
        setConfig(nextCfg);
        await salvarConfigFiscal(nextCfg).catch(() => {});
      }

      qc.invalidateQueries({ queryKey: ["notas-fiscais"] });
      qc.invalidateQueries({ queryKey: ["fiscal-config"] });
      resetarFormularioNota();
      setTab("notas");
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao salvar nota fiscal.");
    } finally {
      setGerando(false);
    }
  }

  async function handleTransmitirExistente(nota: NotaFiscalRecord) {
    const cnpjEmit = onlyDigits(nota.emitente_json?.cnpj || config.cnpj);
    if (!isValidCpfCnpj(cnpjEmit)) {
      setTab("config");
      return toast.error("Configure um CNPJ válido antes de transmitir.");
    }
    setTransmitindoId(nota.id);
    try {
      const res = await transmitirFn({
        data: {
          chaveAcesso: nota.chave_acesso,
          modelo: nota.modelo,
          ambiente: nota.ambiente,
          uf: nota.emitente_json?.uf || config.uf,
          cnpj: cnpjEmit,
          razaoSocial: nota.emitente_json?.razao_social || config.razao_social || "OFICINA",
          xml: nota.xml_conteudo,
        },
      });
      await atualizarNotaFiscal(nota, {
        status: res.status,
        cstat: res.cstat,
        protocolo: res.protocolo,
        motivo_status: res.motivo,
        xml_autorizado: res.xmlAutorizado,
      });
      qc.invalidateQueries({ queryKey: ["notas-fiscais"] });
      if (res.ok) toast.success(`Nota #${nota.numero} autorizada!`);
      else if (!res.configured) toast.warning(res.motivo);
      else toast.error(res.motivo);
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao transmitir nota.");
    } finally {
      setTransmitindoId(null);
    }
  }

  async function handleConfirmarCancelamento() {
    if (!notaCancelar) return;
    if (justificativaCancel.trim().length < 15) {
      return toast.error("A justificativa precisa ter ao menos 15 caracteres (regra SEFAZ).");
    }
    try {
      const res = await cancelarFn({
        data: {
          chaveAcesso: notaCancelar.chave_acesso,
          protocolo: notaCancelar.protocolo || "",
          justificativa: justificativaCancel.trim(),
          modelo: notaCancelar.modelo,
          ambiente: notaCancelar.ambiente,
          uf: notaCancelar.emitente_json?.uf || config.uf,
          cnpj: onlyDigits(notaCancelar.emitente_json?.cnpj || config.cnpj),
          razaoSocial: notaCancelar.emitente_json?.razao_social || config.razao_social || "OFICINA",
        },
      });
      if (!res.ok) {
        return toast.error(res.motivo);
      }
      await atualizarNotaFiscal(notaCancelar, {
        status: "cancelada",
        motivo_status: res.motivo,
        justificativa_cancelamento: justificativaCancel.trim(),
      });
      qc.invalidateQueries({ queryKey: ["notas-fiscais"] });
      toast.success("Nota fiscal cancelada na SEFAZ.");
      setNotaCancelar(null);
      setJustificativaCancel("");
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao cancelar nota.");
    }
  }

  async function handleConfirmarExclusao() {
    if (!notaExcluir) return;
    const isRejeitada = notaExcluir.status === "rejeitada";
    try {
      await excluirNotaFiscalRascunho(notaExcluir);
      if (notaEditando?.id === notaExcluir.id) {
        resetarFormularioNota();
      }
      qc.invalidateQueries({ queryKey: ["notas-fiscais"] });
      toast.success(isRejeitada ? "Nota rejeitada excluída." : "Rascunho excluído.");
      setNotaExcluir(null);
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao excluir nota.");
    }
  }

  function updateItem(idx: number, patch: Partial<NfeItem>) {
    setItens((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">Fiscal · SEFAZ 4.00</p>
          <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Notas Fiscais
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            NF-e (Modelo 55) e NFC-e (Modelo 65) com XML 4.00, DANFE em PDF e integração{" "}
            <span className="font-mono text-xs">nfephp-org/sped-nfe</span>.
          </p>
        </div>
        <Button
          onClick={() => {
            if (notaEditando) resetarFormularioNota();
            setTab("nova");
          }}
          className="shrink-0"
        >
          <Plus className="h-4 w-4 mr-1.5" /> Nova Nota Fiscal
        </Button>
      </div>

      {/* Status da ponte PHP sped-nfe */}
      <div
        className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
          serviceStatus?.reachable
            ? "border-status-ok/30 bg-status-ok/5 text-foreground"
            : "border-amber-500/30 bg-amber-500/5 text-foreground"
        }`}
      >
        {serviceStatus?.reachable ? (
          <CheckCircle2 className="h-4 w-4 text-status-ok shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
        )}
        <div className="flex-1 min-w-0">
          <span className="font-medium">
            {serviceStatus?.reachable ? "SEFAZ / sped-nfe conectado" : "Modo Rascunho XML 4.00"}
          </span>
          <span className="text-muted-foreground">
            {" "}
            —{" "}
            {serviceStatus?.message ??
              "Gere XML 4.00 e DANFE em PDF agora. Para assinatura A1 e transmissão real à SEFAZ, conecte o microserviço PHP sped-nfe."}
          </span>
          {!cloudReady && (
            <div className="text-xs text-amber-600 dark:text-amber-400 mt-1">
              Armazenamento local ativo até que a migration{" "}
              <code className="font-mono">20261224000000_notas_fiscais.sql</code> seja aplicada no Supabase.
            </div>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-border rounded-lg border border-border overflow-hidden shadow-[var(--shadow-card)]">
        <div className="bg-card px-4 py-3.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total autorizado</span>
            <span className="h-2 w-2 rounded-full bg-status-ok" />
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
            {brl(kpis.totalAutorizado)}
          </div>
          <div className="text-[11px] text-muted-foreground">{kpis.qtdAutorizadas} nota(s) autorizada(s)</div>
        </div>
        <div className="bg-card px-4 py-3.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Rascunhos XML</span>
            <span className="h-2 w-2 rounded-full bg-status-warn" />
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
            {kpis.qtdRascunhos}
          </div>
          <div className="text-[11px] text-muted-foreground">Aguardando transmissão sped-nfe</div>
        </div>
        <div className="bg-card px-4 py-3.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Próxima numeração</span>
            <span className="h-2 w-2 rounded-full bg-primary" />
          </div>
          <div className="text-lg font-bold tracking-tight tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
            NF-e #{config.proximo_numero_nfe} · NFC-e #{config.proximo_numero_nfce}
          </div>
          <div className="text-[11px] text-muted-foreground">
            Ambiente: {config.ambiente === "producao" ? "Produção" : "Homologação"}
          </div>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="notas">
            <FileText className="h-4 w-4 mr-1.5" /> Notas ({kpis.qtdTotal})
          </TabsTrigger>
          <TabsTrigger value="nova">
            {notaEditando ? (
              <>
                <Pencil className="h-4 w-4 mr-1.5" /> Editando #{notaEditando.numero}
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 mr-1.5" /> Nova Nota
              </>
            )}
          </TabsTrigger>
          <TabsTrigger value="config">
            <Settings2 className="h-4 w-4 mr-1.5" /> Configuração Fiscal
          </TabsTrigger>
        </TabsList>

        {/* ==================== ABA: LISTAGEM ==================== */}
        <TabsContent value="notas" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Documentos fiscais</CardTitle>
                <CardDescription>Baixe o XML 4.00, imprima o DANFE (PDF) ou transmita via sped-nfe.</CardDescription>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative w-full sm:w-64">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar nº, cliente ou chave..."
                    className="pl-9"
                  />
                </div>
                <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                  <SelectTrigger className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todos status</SelectItem>
                    <SelectItem value="rascunho">Rascunho</SelectItem>
                    <SelectItem value="autorizada">Autorizada</SelectItem>
                    <SelectItem value="rejeitada">Rejeitada</SelectItem>
                    <SelectItem value="cancelada">Cancelada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {notasFiltradas.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground space-y-3">
                  <FileText className="h-10 w-10 mx-auto opacity-30" />
                  <p className="text-sm">Nenhuma nota fiscal encontrada ainda.</p>
                  <Button size="sm" variant="outline" onClick={() => setTab("nova")}>
                    <Plus className="h-4 w-4 mr-1.5" /> Gerar primeira nota
                  </Button>
                </div>
              ) : (
                notasFiltradas.map((n) => (
                  <div
                    key={n.id}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 border border-border rounded-lg bg-background/40"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
                          {n.modelo === "65" ? "NFC-e" : "NF-e"} #{n.numero}
                        </span>
                        <Badge variant="outline" className="text-[11px]">
                          Série {n.serie}
                        </Badge>
                        {statusBadge(n.status)}
                        <Badge variant="outline" className="text-[11px] uppercase">
                          {n.ambiente}
                        </Badge>
                        {n.origem_tipo !== "avulsa" && (
                          <Badge variant="outline" className="text-[11px]">
                            Origem: {n.origem_tipo.toUpperCase()}
                          </Badge>
                        )}
                      </div>
                      <div className="text-sm font-medium truncate">
                        {n.destinatario_json?.nome || "Consumidor final"} ·{" "}
                        <span className="text-primary font-bold tabular-nums">{brl(n.total)}</span>
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground flex items-center gap-1.5 flex-wrap">
                        <span>Chave: {formatChaveAcesso(n.chave_acesso)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(n.chave_acesso);
                            toast.success("Chave de acesso copiada.");
                          }}
                          className="hover:text-foreground"
                          title="Copiar chave"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                      {n.motivo_status && (
                        <div className="text-xs text-muted-foreground">{n.motivo_status}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <Button size="sm" variant="outline" onClick={() => exportDanfePdf(n)}>
                        <FileDown className="h-3.5 w-3.5 mr-1" /> PDF (DANFE)
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setNotaXml(n)}>
                        <Code2 className="h-3.5 w-3.5 mr-1" /> XML
                      </Button>
                      {(n.status === "rascunho" || n.status === "rejeitada") && (
                        <Button size="sm" variant="outline" onClick={() => iniciarEdicao(n)}>
                          <Pencil className="h-3.5 w-3.5 mr-1" /> Editar
                        </Button>
                      )}
                      {(n.status === "rascunho" || n.status === "rejeitada") && (
                        <Button
                          size="sm"
                          disabled={transmitindoId === n.id}
                          onClick={() => handleTransmitirExistente(n)}
                        >
                          <Send className="h-3.5 w-3.5 mr-1" />
                          {transmitindoId === n.id ? "Enviando..." : "Transmitir"}
                        </Button>
                      )}
                      {n.status === "autorizada" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            setNotaCancelar(n);
                            setJustificativaCancel("");
                          }}
                        >
                          <Ban className="h-3.5 w-3.5 mr-1" /> Cancelar
                        </Button>
                      )}
                      {(n.status === "rascunho" || n.status === "rejeitada") && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setNotaExcluir(n)}
                          title={n.status === "rejeitada" ? "Excluir nota rejeitada" : "Excluir rascunho"}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==================== ABA: NOVA NOTA ==================== */}
        <TabsContent value="nova" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {notaEditando
                  ? `Editar ${notaEditando.modelo === "65" ? "NFC-e" : "NF-e"} #${notaEditando.numero}`
                  : "Dados da Nota Fiscal"}
              </CardTitle>
              <CardDescription>
                {notaEditando
                  ? "Ajuste destinatário, itens ou impostos e salve mantendo a mesma série e numeração."
                  : "Importe automaticamente de uma Ordem de Serviço ou Venda PDV, ou preencha manualmente."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {notaEditando && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
                  <div>
                    <span className="font-semibold">
                      Editando {notaEditando.modelo === "65" ? "NFC-e" : "NF-e"} #{notaEditando.numero}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      (Série {notaEditando.serie} · {notaEditando.status === "rejeitada" ? "Rejeitada" : "Rascunho"}). A numeração será preservada ao salvar.
                    </span>
                  </div>
                  <Button size="sm" variant="outline" onClick={resetarFormularioNota}>
                    Cancelar edição
                  </Button>
                </div>
              )}
              {/* Origem */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Origem</Label>
                  <Select
                    value={origemTipo}
                    onValueChange={(v) => {
                      setOrigemTipo(v as NfeOrigemTipo);
                      setOrigemId("");
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="avulsa">Avulsa</SelectItem>
                      <SelectItem value="os">Ordem de Serviço (OS)</SelectItem>
                      <SelectItem value="pdv">Venda de Balcão (PDV)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {origemTipo === "os" && (
                  <div className="space-y-1.5 md:col-span-2">
                    <Label>Selecionar OS</Label>
                    <Select value={origemId} onValueChange={preencherDeOs}>
                      <SelectTrigger>
                        <SelectValue placeholder="Escolha uma OS para importar itens..." />
                      </SelectTrigger>
                      <SelectContent>
                        {ordens.map((os) => (
                          <SelectItem key={os.id} value={os.id}>
                            #{String(os.id).slice(0, 8).toUpperCase()} · {os.veiculos?.placa ?? "SEM PLACA"} ·{" "}
                            {os.veiculos?.clientes?.nome ?? "Cliente"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {origemTipo === "pdv" && (
                  <div className="space-y-1.5 md:col-span-2">
                    <Label>Selecionar Venda PDV</Label>
                    <Select value={origemId} onValueChange={preencherDeVendaPdv}>
                      <SelectTrigger>
                        <SelectValue placeholder="Escolha uma venda PDV..." />
                      </SelectTrigger>
                      <SelectContent>
                        {vendas.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            #{String(v.id).slice(0, 8).toUpperCase()} · {v.cliente_nome} · {brl(v.total)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {/* Modelo / Ambiente / Natureza / Pagamento */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <Label>Modelo</Label>
                  <Select value={modelo} onValueChange={(v) => setModelo(v as NfeModelo)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="55">55 — NF-e (A4)</SelectItem>
                      <SelectItem value="65">65 — NFC-e (Consumidor)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Ambiente</Label>
                  <Select value={ambiente} onValueChange={(v) => setAmbiente(v as NfeAmbiente)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="homologacao">Homologação (testes)</SelectItem>
                      <SelectItem value="producao">Produção (valor fiscal)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Forma de pagamento</Label>
                  <Select value={formaPag} onValueChange={setFormaPag}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FORMAS_PAGAMENTO_SEFAZ.map((f) => (
                        <SelectItem key={f.code} value={f.code}>
                          {f.code} — {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Natureza da operação</Label>
                  <Input value={natureza} onChange={(e) => setNatureza(e.target.value)} />
                </div>
              </div>

              {/* Destinatário */}
              <div className="space-y-3 border-t border-border pt-4">
                <h3 className="text-sm font-semibold">Destinatário / Cliente</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1.5 lg:col-span-2">
                    <Label>Nome / Razão Social</Label>
                    <Input value={dest.nome} onChange={(e) => setDest({ ...dest, nome: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>CPF / CNPJ {modelo === "65" ? "(opcional)" : ""}</Label>
                    <Input
                      value={dest.documento}
                      onChange={(e) => setDest({ ...dest, documento: e.target.value })}
                      placeholder="Somente números ou formatado"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Telefone</Label>
                    <Input value={dest.telefone ?? ""} onChange={(e) => setDest({ ...dest, telefone: e.target.value })} />
                  </div>
                  <div className="space-y-1.5 lg:col-span-2">
                    <Label>Logradouro</Label>
                    <Input value={dest.logradouro ?? ""} onChange={(e) => setDest({ ...dest, logradouro: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Número</Label>
                    <Input value={dest.numero ?? ""} onChange={(e) => setDest({ ...dest, numero: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Bairro</Label>
                    <Input value={dest.bairro ?? ""} onChange={(e) => setDest({ ...dest, bairro: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Município</Label>
                    <Input value={dest.municipio ?? ""} onChange={(e) => setDest({ ...dest, municipio: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>UF</Label>
                    <Select value={dest.uf || config.uf} onValueChange={(v) => setDest({ ...dest, uf: v })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {UFS_BRASIL.map((uf) => (
                          <SelectItem key={uf} value={uf}>
                            {uf}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>CEP</Label>
                    <Input value={dest.cep ?? ""} onChange={(e) => setDest({ ...dest, cep: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>E-mail</Label>
                    <Input value={dest.email ?? ""} onChange={(e) => setDest({ ...dest, email: e.target.value })} />
                  </div>
                </div>
              </div>

              {/* Itens */}
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Itens da Nota</h3>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setItens((prev) => [...prev, emptyItem(config)])}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar item
                  </Button>
                </div>

                <div className="space-y-2.5">
                  {itens.map((it, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-2 sm:grid-cols-12 gap-2 p-3 border border-border rounded-lg bg-background/40 items-end"
                    >
                      <div className="col-span-2 sm:col-span-4 space-y-1">
                        <Label className="text-[11px]">Descrição</Label>
                        <Input
                          value={it.descricao}
                          onChange={(e) => updateItem(idx, { descricao: e.target.value })}
                          placeholder="Ex: Pastilha de freio dianteira"
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-2 space-y-1">
                        <Label className="text-[11px]">NCM</Label>
                        <Input value={it.ncm} onChange={(e) => updateItem(idx, { ncm: e.target.value })} />
                      </div>
                      <div className="col-span-1 sm:col-span-1 space-y-1">
                        <Label className="text-[11px]">CFOP</Label>
                        <Input value={it.cfop} onChange={(e) => updateItem(idx, { cfop: e.target.value })} />
                      </div>
                      <div className="col-span-1 sm:col-span-1 space-y-1">
                        <Label className="text-[11px]">Qtd</Label>
                        <Input
                          type="number"
                          min={0.01}
                          step="any"
                          value={it.quantidade}
                          onChange={(e) => updateItem(idx, { quantidade: Number(e.target.value) })}
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-2 space-y-1">
                        <Label className="text-[11px]">V. Unit (R$)</Label>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={it.valor_unitario}
                          onChange={(e) => updateItem(idx, { valor_unitario: Number(e.target.value) })}
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-1 space-y-1">
                        <Label className="text-[11px]">Desc.</Label>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={it.desconto}
                          onChange={(e) => updateItem(idx, { desconto: Number(e.target.value) })}
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-1 flex justify-end">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={itens.length === 1}
                          onClick={() => setItens((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Observação e Totais */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 border-t border-border pt-4 items-end">
                <div className="lg:col-span-2 space-y-1.5">
                  <Label>Informações complementares (infCpl)</Label>
                  <Textarea
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
                    placeholder="Observações da nota, placa do veículo, número da OS..."
                    rows={2}
                  />
                </div>
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-3.5 space-y-1 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{brl(totaisNovaNota.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Desconto</span>
                    <span className="tabular-nums">- {brl(totaisNovaNota.desconto)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base text-primary pt-1 border-t border-primary/20">
                    <span>Total da Nota</span>
                    <span className="tabular-nums">{brl(totaisNovaNota.total)}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground pt-1">
                    Pagamento: {getFormaPagamentoLabel(formaPag)}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
                {notaEditando && (
                  <Button variant="ghost" disabled={gerando} onClick={resetarFormularioNota}>
                    Cancelar edição
                  </Button>
                )}
                <Button variant="outline" disabled={gerando} onClick={() => handleGerarNota(false)}>
                  <Code2 className="h-4 w-4 mr-1.5" />
                  {gerando
                    ? "Salvando..."
                    : notaEditando
                      ? "Salvar alterações (XML 4.00)"
                      : "Gerar Rascunho XML 4.00"}
                </Button>
                <Button disabled={gerando} onClick={() => handleGerarNota(true)}>
                  <Send className="h-4 w-4 mr-1.5" />
                  {gerando
                    ? "Processando..."
                    : notaEditando
                      ? "Salvar e Transmitir (sped-nfe)"
                      : "Gerar e Transmitir (sped-nfe)"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==================== ABA: CONFIGURAÇÃO FISCAL ==================== */}
        <TabsContent value="config" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Dados do Emitente</CardTitle>
              <CardDescription>
                Informações usadas no cabeçalho do XML SEFAZ 4.00 e no DANFE. O certificado digital A1 (`.pfx`) e sua
                senha ficam exclusivamente no microserviço PHP <code className="font-mono">nfe-service/</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5 lg:col-span-2">
                  <Label>Razão Social</Label>
                  <Input
                    value={config.razao_social}
                    onChange={(e) => setConfig({ ...config, razao_social: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Nome Fantasia</Label>
                  <Input
                    value={config.nome_fantasia}
                    onChange={(e) => setConfig({ ...config, nome_fantasia: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>CNPJ</Label>
                  <Input
                    value={config.cnpj}
                    onChange={(e) => setConfig({ ...config, cnpj: e.target.value })}
                    placeholder="00.000.000/0001-00"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Inscrição Estadual (IE)</Label>
                  <Input
                    value={config.inscricao_estadual}
                    onChange={(e) => setConfig({ ...config, inscricao_estadual: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Regime Tributário (CRT)</Label>
                  <Select
                    value={String(config.regime_tributario)}
                    onValueChange={(v) => setConfig({ ...config, regime_tributario: Number(v) as 1 | 2 | 3 | 4 })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 — Simples Nacional</SelectItem>
                      <SelectItem value="2">2 — Simples Nacional (excesso)</SelectItem>
                      <SelectItem value="3">3 — Regime Normal</SelectItem>
                      <SelectItem value="4">4 — MEI</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 lg:col-span-2">
                  <Label>Logradouro</Label>
                  <Input
                    value={config.logradouro}
                    onChange={(e) => setConfig({ ...config, logradouro: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Número</Label>
                  <Input value={config.numero} onChange={(e) => setConfig({ ...config, numero: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Bairro</Label>
                  <Input value={config.bairro} onChange={(e) => setConfig({ ...config, bairro: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Município</Label>
                  <Input
                    value={config.municipio}
                    onChange={(e) => setConfig({ ...config, municipio: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Código Município IBGE (7 dígitos)</Label>
                  <Input
                    value={config.codigo_municipio_ibge}
                    onChange={(e) => setConfig({ ...config, codigo_municipio_ibge: e.target.value })}
                    placeholder="Ex: 2304400"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>UF</Label>
                  <Select
                    value={config.uf}
                    onValueChange={(v) =>
                      setConfig({ ...config, uf: v, codigo_uf_ibge: UF_IBGE_MAP[v] ?? config.codigo_uf_ibge })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {UFS_BRASIL.map((uf) => (
                        <SelectItem key={uf} value={uf}>
                          {uf} ({UF_IBGE_MAP[uf]})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>CEP</Label>
                  <Input value={config.cep} onChange={(e) => setConfig({ ...config, cep: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Telefone</Label>
                  <Input
                    value={config.telefone}
                    onChange={(e) => setConfig({ ...config, telefone: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-border pt-4">
                <div className="space-y-1.5">
                  <Label>Série NF-e (55)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={config.serie_nfe}
                    onChange={(e) => setConfig({ ...config, serie_nfe: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Próx. nº NF-e</Label>
                  <Input
                    type="number"
                    min={1}
                    value={config.proximo_numero_nfe}
                    onChange={(e) => setConfig({ ...config, proximo_numero_nfe: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Série NFC-e (65)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={config.serie_nfce}
                    onChange={(e) => setConfig({ ...config, serie_nfce: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Próx. nº NFC-e</Label>
                  <Input
                    type="number"
                    min={1}
                    value={config.proximo_numero_nfce}
                    onChange={(e) => setConfig({ ...config, proximo_numero_nfce: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>CFOP padrão</Label>
                  <Input
                    value={config.cfop_padrao}
                    onChange={(e) => setConfig({ ...config, cfop_padrao: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>NCM padrão</Label>
                  <Input
                    value={config.ncm_padrao}
                    onChange={(e) => setConfig({ ...config, ncm_padrao: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>CSOSN padrão</Label>
                  <Input
                    value={config.csosn_padrao}
                    onChange={(e) => setConfig({ ...config, csosn_padrao: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Ambiente padrão</Label>
                  <Select
                    value={config.ambiente}
                    onValueChange={(v) => setConfig({ ...config, ambiente: v as NfeAmbiente })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="homologacao">Homologação</SelectItem>
                      <SelectItem value="producao">Produção</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end">
                <Button disabled={salvandoConfig} onClick={handleSalvarConfig}>
                  {salvandoConfig ? "Salvando..." : "Salvar configuração fiscal"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog: Visualizar / Baixar XML */}
      <Dialog open={Boolean(notaXml)} onOpenChange={(o) => !o && setNotaXml(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              XML SEFAZ 4.00 — {notaXml?.modelo === "65" ? "NFC-e" : "NF-e"} #{notaXml?.numero}
            </DialogTitle>
            <DialogDescription className="font-mono text-xs break-all">
              {notaXml ? formatChaveAcesso(notaXml.chave_acesso) : ""}
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-96 overflow-auto rounded-md border border-border bg-muted/40 p-3 text-xs font-mono leading-relaxed">
            {notaXml?.xml_autorizado || notaXml?.xml_conteudo}
          </pre>
          <DialogFooter className="gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={() => {
                if (!notaXml) return;
                exportDanfePdf(notaXml);
              }}
            >
              <FileDown className="h-4 w-4 mr-1.5" /> Baixar PDF (DANFE)
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (!notaXml) return;
                navigator.clipboard?.writeText(notaXml.xml_autorizado || notaXml.xml_conteudo);
                toast.success("XML copiado.");
              }}
            >
              <Copy className="h-4 w-4 mr-1.5" /> Copiar XML
            </Button>
            <Button
              onClick={() => {
                if (!notaXml) return;
                downloadXmlFile(
                  `${notaXml.modelo === "65" ? "NFCe" : "NFe"}-${notaXml.chave_acesso}.xml`,
                  notaXml.xml_autorizado || notaXml.xml_conteudo,
                );
              }}
            >
              <FileDown className="h-4 w-4 mr-1.5" /> Baixar XML
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Cancelar Nota */}
      <Dialog open={Boolean(notaCancelar)} onOpenChange={(o) => !o && setNotaCancelar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar nota #{notaCancelar?.numero}</DialogTitle>
            <DialogDescription>
              O cancelamento é enviado à SEFAZ através do microserviço PHP sped-nfe. A justificativa exige no mínimo 15
              caracteres.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Justificativa do cancelamento</Label>
            <Textarea
              value={justificativaCancel}
              onChange={(e) => setJustificativaCancel(e.target.value)}
              placeholder="Ex: Emitida com erro de preenchimento dos itens do orçamento."
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotaCancelar(null)}>
              Voltar
            </Button>
            <Button variant="destructive" onClick={handleConfirmarCancelamento}>
              <XCircle className="h-4 w-4 mr-1.5" /> Confirmar cancelamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AlertDialog: Excluir rascunho ou rejeitada */}
      <AlertDialog open={Boolean(notaExcluir)} onOpenChange={(o) => !o && setNotaExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir {notaExcluir?.status === "rejeitada" ? "nota rejeitada" : "rascunho"} #{notaExcluir?.numero}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação remove a nota {notaExcluir?.status === "rejeitada" ? "rejeitada" : "em rascunho"} do sistema.
              Notas autorizadas pela SEFAZ não podem ser excluídas — utilize a opção Cancelar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmarExclusao} className="bg-destructive text-destructive-foreground">
              Excluir nota
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
