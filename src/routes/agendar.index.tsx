import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Wrench, Search, MapPin, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/agendar/")({
  head: () => ({
    meta: [
      { title: "Agende seu serviço em uma oficina — PatioFlow" },
      { name: "description", content: "Encontre sua oficina e reserve um horário na hora, sem esperar resposta." },
      { property: "og:title", content: "Agende seu serviço em uma oficina — PatioFlow" },
      { property: "og:description", content: "Encontre sua oficina e reserve um horário na hora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Diretorio,
});

function Diretorio() {
  const [busca, setBusca] = useState("");
  const { data = [], isLoading } = useQuery({
    queryKey: ["oficinas-publicas", busca],
    queryFn: async () => (await supabase.rpc("listar_oficinas_publicas", { _busca: busca.trim() })).data ?? [],
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground" style={{ background: "var(--gradient-primary)" }}>
            <Wrench className="h-4 w-4" />
          </div>
          <span className="font-bold text-lg" style={{ fontFamily: "Sora, sans-serif" }}>PatioFlow</span>
        </div>
      </header>
      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-2" style={{ fontFamily: "Sora, sans-serif" }}>Escolha sua oficina</h1>
          <p className="text-muted-foreground">Reserve um horário em segundos, sem precisar esperar resposta.</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Nome da oficina ou cidade" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <div className="space-y-2">
          {isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
          {!isLoading && data.length === 0 && <p className="text-sm text-muted-foreground text-center">Nenhuma oficina encontrada.</p>}
          {data.map((o: any) => (
            <Link key={o.slug} to="/agendar/$slug" params={{ slug: o.slug }}>
              <Card className="hover:border-primary/60 transition-colors">
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{o.nome}</div>
                    {o.cidade && <div className="text-sm text-muted-foreground flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{o.cidade}</div>}
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
