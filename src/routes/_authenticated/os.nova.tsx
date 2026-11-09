import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getOficinaId } from "@/lib/patio";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { RequireRole } from "@/components/RequireRole";

export const Route = createFileRoute("/_authenticated/os/nova")({
  head: () => ({ meta: [
      { name: "description", content: "Abertura de ordem de serviço para clientes e veículos." },
      { property: "og:title", content: "Nova OS — PatioFlow" },
      { property: "og:description", content: "Abertura de ordem de serviço para clientes e veículos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },{ title: "Nova OS — PatioFlow" }] }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <NovaOS />
    </RequireRole>
  ),
});

const soDigitos = (v: string) => v.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");

function NovaOS() {
  const navigate = useNavigate();
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [placa, setPlaca] = useState("");
  const [modelo, setModelo] = useState("");
  const [ano, setAno] = useState<string>("");
  const [km, setKm] = useState<string>("");
  const [sintomas, setSintomas] = useState("");
  const [limite, setLimite] = useState("120");
  const [saving, setSaving] = useState(false);

  const { data: clientes = [] } = useQuery({
    queryKey: ["clientes"],
    queryFn: async () => (await supabase.from("clientes").select("id, nome, whatsapp").order("nome")).data ?? [],
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const oficina_id = await getOficinaId();
      let cliente_id = clientes.find((c: any) => c.whatsapp === whatsapp)?.id;
      if (!cliente_id) {
        const { data, error } = await supabase.from("clientes").insert({ oficina_id, nome, whatsapp }).select("id").single();
        if (error) throw error;
        cliente_id = data.id;
      }
      const { data: veic, error: veicErr } = await supabase
        .from("veiculos")
        .upsert({ oficina_id, cliente_id, placa: placa.toUpperCase(), modelo, ano: ano ? +ano : null, quilometragem: km ? +km : null }, { onConflict: "oficina_id,placa" })
        .select("id").single();
      if (veicErr) throw veicErr;
      const { data: os, error: osErr } = await supabase
        .from("ordens_servico")
        .insert({ oficina_id, veiculo_id: veic.id, sintomas, tempo_limite_minutos: +limite })
        .select("id").single();
      if (osErr) throw osErr;
      toast.success("OS criada!");
      navigate({ to: "/os/$id", params: { id: os.id } });
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-3xl font-bold mb-6" style={{ fontFamily: "Sora, sans-serif" }}>
        Nova Ordem de Serviço
      </h1>
      <Card>
        <CardHeader><CardTitle>Entrada no pátio</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Cliente</Label><Input required value={nome} onChange={(e) => setNome(e.target.value)} /></div>
              <div><Label>WhatsApp</Label><Input required value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="11999999999" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Placa</Label><Input required value={placa} onChange={(e) => setPlaca(e.target.value)} /></div>
              <div><Label>Modelo</Label><Input required value={modelo} onChange={(e) => setModelo(e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>Ano</Label><Input type="number" value={ano} onChange={(e) => setAno(e.target.value)} /></div>
              <div><Label>KM</Label><Input type="number" value={km} onChange={(e) => setKm(e.target.value)} /></div>
              <div><Label>Limite (min)</Label><Input type="number" value={limite} onChange={(e) => setLimite(e.target.value)} /></div>
            </div>
            <div>
              <Label>Sintomas relatados</Label>
              <Textarea value={sintomas} onChange={(e) => setSintomas(e.target.value)} rows={4} placeholder="Cliente relata barulho ao frear..." />
            </div>
            <Button type="submit" disabled={saving} className="w-full">Abrir OS</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}