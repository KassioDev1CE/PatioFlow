import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "@tanstack/react-router";
import { RequireRole } from "@/components/RequireRole";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({ meta: [
      { name: "description", content: "Clientes e controle de crédito da oficina." },
      { property: "og:title", content: "Clientes — PatioFlow" },
      { property: "og:description", content: "Clientes e controle de crédito da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },{ title: "Clientes — PatioFlow" }] }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <Clientes />
    </RequireRole>
  ),
});

function Clientes() {
  const qc = useQueryClient();
  const { data: clientes = [] } = useQuery({
    queryKey: ["clientes"],
    queryFn: async () => (await supabase.from("clientes").select("*").order("nome")).data ?? [],
  });

  async function updateCredito(id: string, status_credito: string) {
    await supabase.from("clientes").update({ status_credito }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["clientes"] });
  }

  return (
    <div className="p-4 sm:p-6 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6" style={{ fontFamily: "Sora, sans-serif" }}>Clientes</h1>
      <Card>
        <CardHeader><CardTitle>{clientes.length} cadastrados</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {clientes.map((c: any) => (
            <div key={c.id} className="flex items-center justify-between p-3 border border-border rounded-lg">
              <Link to="/clientes/$id" params={{ id: c.id }} className="min-w-0 hover:underline">
                <div className="font-medium truncate">{c.nome}</div>
                <div className="text-sm text-muted-foreground truncate">{c.whatsapp}</div>
              </Link>
              <div className="flex items-center gap-2">
                {c.inadimplente && <Badge variant="destructive">Inadimplente</Badge>}
                <Select value={c.status_credito} onValueChange={(v) => updateCredito(c.id, v)}>
                  <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Apenas À Vista">Apenas À Vista</SelectItem>
                    <SelectItem value="Liberado para A Prazo">Liberado para A Prazo</SelectItem>
                    <SelectItem value="Bloqueado">Bloqueado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ))}
          {clientes.length === 0 && <p className="text-muted-foreground text-sm">Nenhum cliente ainda. Abra uma OS para cadastrar.</p>}
        </CardContent>
      </Card>
    </div>
  );
}