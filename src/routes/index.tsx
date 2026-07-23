import { createFileRoute, Link } from "@tanstack/react-router";
import { Wrench, Camera, Timer, ShieldCheck, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PatioFlow — Controle total do pátio da sua oficina" },
      { name: "description", content: "Ordens de serviço, vistoria com fotos, orçamento com evidência dupla e painel de pátio em um só sistema." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground" style={{ fontFamily: "Inter, sans-serif" }}>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wrench className="h-5 w-5" />
            </div>
            <span className="text-xl font-semibold" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
              PatioFlow
            </span>
          </div>
          <Link to="/auth">
            <Button variant="default">Entrar</Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-20">
        <section className="grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <span className="inline-flex items-center rounded-full bg-accent/20 px-3 py-1 text-xs font-medium text-accent-foreground">
              Feito para oficinas mecânicas
            </span>
            <h1
              className="mt-4 text-5xl font-bold leading-tight tracking-tight"
              style={{ fontFamily: "Space Grotesk, sans-serif" }}
            >
              O pátio inteiro na palma da sua mão.
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Do check-in fotográfico ao pagamento — sem papel, sem enrolação, sem cliente perguntando "e o meu carro?".
            </p>
            <div className="mt-8 flex gap-3">
              <Link to="/auth">
                <Button size="lg" className="gap-2">
                  Começar grátis <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="grid gap-4">
              <Feature icon={<Camera className="h-5 w-5" />} title="Vistoria com fotos" desc="Blinde a oficina contra falsos danos." />
              <Feature icon={<ShieldCheck className="h-5 w-5" />} title="Evidência dupla" desc="Foto da peça antes e depois." />
              <Feature icon={<Timer className="h-5 w-5" />} title="Semáforo do pátio" desc="Alerta quando um carro trava." />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function Feature({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-background p-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
        {icon}
      </div>
      <div>
        <div className="font-semibold" style={{ fontFamily: "Space Grotesk, sans-serif" }}>{title}</div>
        <div className="text-sm text-muted-foreground">{desc}</div>
      </div>
    </div>
  );
}
