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
    <div className="min-h-screen text-foreground relative overflow-hidden">
      <div className="absolute inset-0 -z-10 opacity-40 pointer-events-none" style={{
        backgroundImage: "radial-gradient(600px 300px at 20% 10%, color-mix(in oklab, var(--color-primary) 25%, transparent), transparent 60%), radial-gradient(500px 300px at 90% 30%, color-mix(in oklab, var(--color-primary) 15%, transparent), transparent 60%)"
      }} />
      <header className="border-b border-border/40 backdrop-blur-md sticky top-0 z-40 bg-background/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-4 gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground shadow-lg" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
              <Wrench className="h-5 w-5" />
            </div>
            <span className="text-lg sm:text-xl font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
              PatioFlow
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/acompanhar"><Button variant="ghost" size="sm">Acompanhar</Button></Link>
            <Link to="/auth"><Button variant="default" size="sm">Entrar</Button></Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-24">
        <section className="grid gap-8 md:gap-10 md:grid-cols-2 md:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" /> Feito para oficinas mecânicas
            </span>
            <h1
              className="mt-5 text-4xl sm:text-5xl md:text-6xl font-bold leading-[1.05] tracking-tight"
              style={{ fontFamily: "Sora, sans-serif" }}
            >
              O pátio inteiro <span className="bg-clip-text text-transparent" style={{ backgroundImage: "var(--gradient-primary)" }}>na palma da sua mão.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-muted-foreground max-w-lg">
              Do check-in fotográfico ao pagamento — sem papel, sem enrolação, sem cliente perguntando "e o meu carro?".
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/auth">
                <Button size="lg" className="gap-2 shadow-lg" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
                  Começar grátis <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/acompanhar">
                <Button size="lg" variant="outline" className="gap-2">
                  Sou cliente — acompanhar
                </Button>
              </Link>
            </div>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur-md" style={{ boxShadow: "var(--shadow-card)" }}>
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
    <div className="flex items-start gap-3 rounded-xl border border-border/50 bg-background/40 p-4 hover:border-primary/40 transition-colors">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary ring-1 ring-primary/20">
        {icon}
      </div>
      <div>
        <div className="font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>{title}</div>
        <div className="text-sm text-muted-foreground">{desc}</div>
      </div>
    </div>
  );
}
