import { createFileRoute, Link } from "@tanstack/react-router";
import { Wrench, Camera, Timer, ShieldCheck, ArrowRight, MessageCircle, Zap, TrendingUp, Lock, Users, CheckCircle2, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PatioFlow — O software que sua oficina precisa para lucrar mais" },
      { name: "description", content: "Pare de perder dinheiro com retrabalho, cliente sumido e OS bagunçada. PatioFlow organiza seu pátio, fecha mais orçamentos e blinda a oficina contra golpes." },
      { property: "og:title", content: "PatioFlow — Sua oficina finalmente sob controle" },
      { property: "og:description", content: "O sistema que transforma pátio bagunçado em máquina de lucro." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const WHATSAPP_URL = "https://wa.me/5588988718484?text=" + encodeURIComponent(
  "Olá! Vi o PatioFlow e quero testar o sistema na minha oficina. Pode me passar mais informações?"
);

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
        {/* HERO agressivo */}
        <section className="text-center max-w-4xl mx-auto">
          <span className="inline-flex items-center gap-2 rounded-full border border-status-late/40 bg-status-late/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-status-late">
            <span className="h-1.5 w-1.5 rounded-full bg-status-late animate-pulse" /> Chega de perder dinheiro
          </span>
          <h1 className="mt-6 text-4xl sm:text-6xl md:text-7xl font-black leading-[0.95] tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Sua oficina está{" "}
            <span className="bg-clip-text text-transparent" style={{ backgroundImage: "var(--gradient-primary)" }}>
              vazando lucro
            </span>
            <br />todo santo dia.
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Cliente sumido, orçamento perdido no WhatsApp, mecânico enrolando, peça faltando no estoque.
            <strong className="text-foreground"> O PatioFlow acaba com isso hoje.</strong>
          </p>
          <div className="mt-10 flex flex-wrap gap-3 justify-center">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              <Button size="lg" className="gap-2 shadow-lg h-14 px-8 text-base font-bold" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
                <MessageCircle className="h-5 w-5" /> Quero testar agora <ArrowRight className="h-5 w-5" />
              </Button>
            </a>
            <Link to="/acompanhar">
              <Button size="lg" variant="outline" className="gap-2 h-14 px-6">
                Sou cliente — acompanhar OS
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            ⚡ Setup em 5 minutos · Sem cartão · Suporte por WhatsApp
          </p>
        </section>

        {/* DORES */}
        <section className="mt-24 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { emoji: "💸", title: "Cliente reclamou de dano que não foi você?", desc: "Vistoria fotográfica na entrada blinda sua oficina. Foto entra no sistema, não tem discussão." },
            { emoji: "📉", title: "Orçamento fica dias sem resposta?", desc: "Cliente aprova pelo WhatsApp com 1 clique e assina digitalmente. Zero fricção, zero desculpa." },
            { emoji: "🔥", title: "Carro travado no pátio há semanas?", desc: "Semáforo do pátio mostra em vermelho o que está atrasado. Impossível esquecer um carro." },
            { emoji: "🧾", title: "Estoque sumindo sem controle?", desc: "Toda peça usada baixa automaticamente. Alerta quando o estoque zera. Fim do 'sumiu misteriosamente'." },
            { emoji: "👥", title: "Não sabe quem fez o quê?", desc: "Auditoria completa: cada ação do mecânico e do atendente fica registrada, com data e hora." },
            { emoji: "💰", title: "Inadimplência comendo o caixa?", desc: "Gestão de A Prazo com aprovação do dono, cobrança automática e relatório de recebíveis." },
          ].map((d) => (
            <div key={d.title} className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur-md hover:border-primary/40 hover:-translate-y-1 transition-all">
              <div className="text-3xl mb-3">{d.emoji}</div>
              <div className="font-bold text-base leading-snug" style={{ fontFamily: "Sora, sans-serif" }}>{d.title}</div>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{d.desc}</p>
            </div>
          ))}
        </section>

        {/* NUMBERS */}
        <section className="mt-24 rounded-3xl border border-primary/30 p-8 sm:p-12" style={{ background: "linear-gradient(135deg, color-mix(in oklab, var(--color-primary) 15%, transparent), transparent 70%)" }}>
          <div className="grid gap-6 sm:grid-cols-3 text-center">
            <div>
              <div className="text-5xl font-black" style={{ fontFamily: "Sora, sans-serif" }}>+40%</div>
              <p className="text-sm text-muted-foreground mt-2">de orçamentos aprovados com evidência fotográfica</p>
            </div>
            <div>
              <div className="text-5xl font-black" style={{ fontFamily: "Sora, sans-serif" }}>-60%</div>
              <p className="text-sm text-muted-foreground mt-2">de tempo parado no pátio com o semáforo</p>
            </div>
            <div>
              <div className="text-5xl font-black" style={{ fontFamily: "Sora, sans-serif" }}>0</div>
              <p className="text-sm text-muted-foreground mt-2">discussões sobre danos com vistoria digital</p>
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section className="mt-24">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs uppercase tracking-widest text-primary font-semibold">O sistema completo</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>
              Tudo o que sua oficina precisa. Nada que você não vai usar.
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Feature icon={<Camera className="h-5 w-5" />} title="Vistoria com IA" desc="4 fotos + IA identifica avarias." />
            <Feature icon={<ShieldCheck className="h-5 w-5" />} title="Evidência dupla" desc="Antes e depois de cada peça." />
            <Feature icon={<Timer className="h-5 w-5" />} title="Semáforo do pátio" desc="Verde, amarelo, vermelho." />
            <Feature icon={<MessageCircle className="h-5 w-5" />} title="Aprovação WhatsApp" desc="Cliente aprova em 1 clique." />
            <Feature icon={<TrendingUp className="h-5 w-5" />} title="Estoque automático" desc="Baixa e alerta de mínimo." />
            <Feature icon={<Users className="h-5 w-5" />} title="Área do mecânico" desc="Cada um só vê o que é seu." />
            <Feature icon={<Lock className="h-5 w-5" />} title="Auditoria total" desc="Toda ação fica registrada." />
            <Feature icon={<DollarSign className="h-5 w-5" />} title="Financeiro & A Prazo" desc="Gestão de recebíveis pronta." />
          </div>
        </section>

        {/* CTA FINAL */}
        <section className="mt-24 text-center rounded-3xl border border-primary/40 p-10 sm:p-16" style={{ background: "var(--gradient-primary)" }}>
          <Zap className="h-12 w-12 mx-auto mb-4 text-primary-foreground" />
          <h2 className="text-3xl sm:text-5xl font-black text-primary-foreground leading-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Cada dia sem PatioFlow<br />é dinheiro escorrendo pelo ralo.
          </h2>
          <p className="mt-4 text-lg text-primary-foreground/90 max-w-xl mx-auto">
            Fale com a gente pelo WhatsApp e veja funcionando no seu celular em menos de 5 minutos.
          </p>
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-block mt-8">
            <Button size="lg" variant="secondary" className="gap-2 h-14 px-10 text-base font-bold shadow-2xl">
              <MessageCircle className="h-5 w-5" /> Falar no WhatsApp agora
            </Button>
          </a>
          <div className="mt-6 flex items-center justify-center gap-6 text-xs text-primary-foreground/80">
            <span className="flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Sem cartão</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Suporte real</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Cancela quando quiser</span>
          </div>
        </section>

        <footer className="mt-16 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} PatioFlow · Feito para oficinas que querem crescer.
        </footer>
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
