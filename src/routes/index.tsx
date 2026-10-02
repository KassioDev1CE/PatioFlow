import { createFileRoute, Link } from "@tanstack/react-router";
import { Wrench, Camera, Timer, ShieldCheck, ArrowRight, MessageCircle, Zap, TrendingUp, Lock, Users, CheckCircle2, DollarSign, Star, Clock, Phone, CalendarCheck, ChevronDown, Shield, Car, FileText, Bell } from "lucide-react";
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

const AGENDA_URL = "/agendar";

function Landing() {
  return (
    <div className="min-h-screen text-foreground relative overflow-hidden">
      <div className="absolute inset-0 -z-10 opacity-40 pointer-events-none" style={{
        backgroundImage: "radial-gradient(600px 300px at 20% 10%, color-mix(in oklab, var(--color-primary) 25%, transparent), transparent 60%), radial-gradient(500px 300px at 90% 30%, color-mix(in oklab, var(--color-primary) 15%, transparent), transparent 60%)"
      }} />

      {/* HEADER */}
      <header className="border-b border-border/40 backdrop-blur-md sticky top-0 z-40 bg-background/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3 gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl text-primary-foreground shadow-lg" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
              <Wrench className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
              PatioFlow
            </span>
          </Link>
          <nav className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
            <Link to="/acompanhar">
              <Button variant="ghost" size="sm" className="text-xs sm:text-sm h-9 text-muted-foreground hover:text-foreground">
                Acompanhar
              </Button>
            </Link>
            <Link to="/agendar">
              <Button variant="outline" size="sm" className="text-xs sm:text-sm h-9 border-primary/40 text-primary hover:bg-primary/10 hover:border-primary/60">
                Agendar
              </Button>
            </Link>
            <Link to="/auth">
              <Button size="sm" className="gap-1.5 text-xs sm:text-sm h-9 font-semibold" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
                <span className="hidden sm:inline">Entrar</span>
                <span className="sm:hidden">Login</span>
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6">

        {/* HERO */}
        <section className="text-center max-w-4xl mx-auto pt-16 pb-20 sm:pt-24 sm:pb-28">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary mb-8">
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
            Mais de 40 oficinas já usam
          </span>

          <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-black leading-[0.92] tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Sua oficina perde{" "}
            <span className="relative inline-block">
              <span className="relative z-10 text-status-late">R$ 3.000/mês</span>
              <span className="absolute inset-0 -z-0 blur-2xl opacity-30 bg-status-late" />
            </span>
            <br className="hidden sm:block" />
            <span className="bg-clip-text text-transparent" style={{ backgroundImage: "var(--gradient-primary)" }}>
              sem perceber.
            </span>
          </h1>

          <p className="mt-8 text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Carro esquecido no pátio. Orçamento sem resposta. Peça que sumiu do estoque.
            <strong className="text-foreground font-semibold"> O PatioFlow resolve isso hoje — em 5 minutos você começa.</strong>
          </p>

          <div className="mt-12 flex flex-col sm:flex-row gap-4 justify-center items-center">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
              <Button size="lg" className="gap-2 shadow-xl h-14 px-10 text-base font-bold w-full sm:w-auto" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
                <Zap className="h-5 w-5" /> Testar Grátis agora <ArrowRight className="h-5 w-5" />
              </Button>
            </a>
            <Link to="/agendar" className="w-full sm:w-auto">
              <Button size="lg" variant="outline" className="gap-2 h-14 px-8 text-base font-semibold w-full border-2 border-primary/30 hover:border-primary hover:bg-primary/5">
                <CalendarCheck className="h-5 w-5" /> Agendar Serviço
              </Button>
            </Link>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-status-ok" /> Sem cartão</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-status-ok" /> Setup em 5 min</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-status-ok" /> Suporte de verdade</span>
          </div>
        </section>

        {/* PROVA SOCIAL */}
        <section className="pb-16 flex flex-wrap justify-center gap-8 sm:gap-14">
          {[
            { value: "+40", label: "oficinas ativas" },
            { value: "+2.500", label: "OS/mês" },
            { value: "+40%", label: "orçamentos aprovados" },
            { value: "4.9★", label: "nota média" },
          ].map((s) => (
            <div key={s.label} className="text-center group">
              <div className="text-4xl sm:text-5xl font-black tracking-tight transition-transform group-hover:scale-105" style={{ fontFamily: "Sora, sans-serif" }}>{s.value}</div>
              <div className="text-sm text-muted-foreground mt-1">{s.label}</div>
            </div>
          ))}
        </section>

        {/* COMO FUNCIONA */}
        <section className="pb-20">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold">Simples assim</p>
            <h2 className="mt-4 text-4xl sm:text-5xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
              Funciona em 3 passos.
            </h2>
            <p className="mt-3 text-muted-foreground">Sem complicação. Sem treinamento. Sem desculpa.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            {[
              {
                step: "01",
                icon: <Zap className="h-7 w-7" />,
                title: "Conecta em 5 minutos",
                desc: "Cadastra seus mecânicos, cadastra os clientes. Pronto — o resto o PatioFlow faz sozinho.",
              },
              {
                step: "02",
                icon: <Car className="h-7 w-7" />,
                title: "Carro chega, OS abre",
                desc: "Mecânico abre a OS no celular com 4 fotos da vistoria. Cliente assina na tela — sem papel, sem WhatsApp perdido.",
              },
              {
                step: "03",
                icon: <TrendingUp className="h-7 w-7" />,
                title: "Seus lucros aparecem",
                desc: "Semáforo do pátio, estoque automático e financeiro. Você para de perder dinheiro e começa a controlar.",
              },
            ].map((p) => (
              <div key={p.step} className="relative rounded-2xl border border-border/70 bg-card/70 p-8 backdrop-blur-md hover:border-primary/50 hover:-translate-y-1.5 transition-all duration-300 text-center group">
                <div className="absolute top-5 right-5 text-7xl font-black opacity-[0.04] select-none" style={{ fontFamily: "Sora, sans-serif" }}>{p.step}</div>
                <div className="relative flex h-14 w-14 mx-auto mb-5 items-center justify-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/25 transition-all group-hover:bg-primary/25 group-hover:scale-110">
                  {p.icon}
                </div>
                <h3 className="text-xl font-bold mb-3 tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>{p.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-10">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              <Button size="lg" className="gap-2 h-12 px-8 font-semibold" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
                <MessageCircle className="h-5 w-5" /> Falar no WhatsApp agora <ArrowRight className="h-5 w-5" />
              </Button>
            </a>
          </div>
        </section>

        {/* DORES */}
        <section className="pb-20">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs uppercase tracking-[0.2em] text-status-late font-semibold">O problema</p>
            <h2 className="mt-4 text-4xl sm:text-5xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
              Você já passou por isso:
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { emoji: "💸", title: "Cliente reclamou de dano que não foi você?", desc: "Vistoria fotográfica na entrada blinda sua oficina. Foto entra no sistema, não tem discussão.", color: "late" },
              { emoji: "📉", title: "Orçamento fica dias sem resposta?", desc: "Cliente aprova pelo WhatsApp com 1 clique e assina digitalmente. Zero fricção, zero desculpa.", color: "warn" },
              { emoji: "🔥", title: "Carro travado no pátio há semanas?", desc: "Semáforo do pátio mostra em vermelho o que está atrasado. Impossível esquecer um carro.", color: "late" },
              { emoji: "🧾", title: "Estoque sumindo sem controle?", desc: "Toda peça usada baixa automaticamente. Alerta quando o estoque zera. Fim do 'sumiu misteriosamente'.", color: "warn" },
              { emoji: "👥", title: "Não sabe quem fez o quê?", desc: "Auditoria completa: cada ação do mecânico e do atendente fica registrada, com data e hora.", color: "late" },
              { emoji: "💰", title: "Inadimplência comendo o caixa?", desc: "Gestão de A Prazo com aprovação do dono, cobrança automática e relatório de recebíveis.", color: "late" },
            ].map((d) => (
              <div key={d.title} className="rounded-2xl border border-border/70 bg-card/60 p-6 backdrop-blur-md hover:border-primary/40 hover:-translate-y-1 transition-all duration-300 cursor-default">
                <div className="text-3xl mb-4">{d.emoji}</div>
                <div className="font-bold text-base leading-snug tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>{d.title}</div>
                <p className="text-sm text-muted-foreground mt-2.5 leading-relaxed">{d.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* DEPOIMENTOS */}
        <section className="pb-20">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold">Depoimentos</p>
            <h2 className="mt-4 text-4xl sm:text-5xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
              Quem usa, aprova.
            </h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { name: "Roberto M.", role: "Proprietário, Oficina Express", quote: "Parecia complicado, mas em 10 min já estava funcionando. Minha taxa de aprovação de orçamento subiu de 55% pra 82% em 2 meses.", stars: 5 },
              { name: "Fernanda L.", role: "Atendente, Auto Center Norte", quote: "Não preciso mais correr atrás de cliente. O cliente vem até mim pelo link de acompanhamento. Perco 80% menos tempo no WhatsApp.", stars: 5 },
              { name: "Carlos S.", role: "Mecânico, Auto Service", quote: "Abro a OS no celular, gravo as fotos, baixo a peça — tudo no app. Não preciso mais papel nem ir no computador.", stars: 5 },
            ].map((d) => (
              <div key={d.name} className="rounded-2xl border border-border/70 bg-card/70 p-6 backdrop-blur-md flex flex-col">
                <div className="flex gap-1 mb-4">
                  {Array.from({ length: d.stars }).map((_, i) => <Star key={i} className="h-4 w-4 fill-primary text-primary" />)}
                </div>
                <p className="text-sm leading-relaxed text-foreground/90 flex-1">"{d.quote}"</p>
                <div className="mt-5 pt-4 border-t border-border/50 flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                    {d.name.charAt(0)}
                  </div>
                  <div>
                    <div className="font-semibold text-sm">{d.name}</div>
                    <div className="text-xs text-muted-foreground">{d.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* FEATURES */}
        <section className="pb-20">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold">Recursos</p>
            <h2 className="mt-4 text-4xl sm:text-5xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
              Tudo que sua oficina precisa.
            </h2>
            <p className="mt-3 text-muted-foreground">Nada que você não vai usar.</p>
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

        {/* FAQ */}
        <section className="pb-20 max-w-3xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold">Dúvidas comuns</p>
            <h2 className="mt-4 text-4xl sm:text-5xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
              Respondi antes que você pergunte.
            </h2>
          </div>
          <div className="space-y-3">
            {[
              { q: "É difícil de aprender?", a: "Não. Um mecânico de 58 anos que mal usava celular conseguiu usar em 5 minutos. A interface é simples e direta." },
              { q: "Meus dados estão seguros?", a: "Sim. Criptografia de ponta, backup automático e conformidade com a LGPD. Seus dados são seus." },
              { q: "Preciso de computador?", a: "Não. Funciona 100% no celular. Android e iPhone. Muitos donos de oficina só usam o celular mesmo." },
              { q: "Quanto custa?", a: "Planos a partir de R$ 99/mês para oficinas pequenas. Sem mensalidade escondida, sem taxa de setup." },
              { q: "Funciona com meu CNPJ?", a: "Funciona com qualquer tipo de oficina: MEI, LTDA, EIRELI. CNPJ único ou múltiplas filiais." },
              { q: "E se eu quiser cancelar?", a: "Cancela quando quiser, sem multa, sem burocracia. Seus dados são exportados em até 48h." },
            ].map((faq) => (
              <details key={faq.q} className="group rounded-xl border border-border/70 bg-card/50 backdrop-blur-sm">
                <summary className="flex cursor-pointer items-center justify-between gap-4 px-5 py-4 font-semibold text-sm tracking-tight hover:text-primary transition-colors list-none">
                  <span>{faq.q}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed border-t border-border/50 pt-3">
                  {faq.a}
                </div>
              </details>
            ))}
          </div>
        </section>

        {/* CTA FINAL */}
        <section className="pb-20 text-center rounded-3xl border border-primary/30 p-12 sm:p-16 relative overflow-hidden" style={{ background: "linear-gradient(135deg, oklch(0.30 0.12 275) 0%, oklch(0.22 0.08 275) 100%)" }}>
          <div className="absolute inset-0 opacity-15 pointer-events-none" style={{
            backgroundImage: "radial-gradient(400px 200px at 30% 50%, white, transparent 70%), radial-gradient(300px 200px at 80% 20%, white, transparent 60%)"
          }} />
          <div className="relative">
            <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-white/10 mb-6">
              <Zap className="h-7 w-7 text-primary-foreground" />
            </div>
            <h2 className="text-3xl sm:text-5xl font-black text-primary-foreground leading-tight tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
              Cada dia sem PatioFlow<br />é dinheiro escorrendo pelo ralo.
            </h2>
            <p className="mt-5 text-lg text-primary-foreground/85 max-w-xl mx-auto">
              5 minutos de setup. Sem compromisso. Veja funcionando no seu celular antes de decidir.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center">
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
                <Button size="lg" variant="secondary" className="gap-2 h-14 px-10 text-base font-bold w-full shadow-2xl">
                  <MessageCircle className="h-5 w-5" /> Falar no WhatsApp agora
                </Button>
              </a>
              <Link to="/agendar" className="w-full sm:w-auto">
                <Button size="lg" variant="outline" className="gap-2 h-14 px-8 text-base font-semibold w-full border-white/30 text-primary-foreground hover:bg-white/10">
                  <CalendarCheck className="h-5 w-5" /> Agendar Serviço
                </Button>
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-primary-foreground/70">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-status-ok" /> Sem cartão de crédito</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-status-ok" /> Setup em 5 minutos</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-status-ok" /> Cancela quando quiser</span>
            </div>
          </div>
        </section>

        <footer className="py-10 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} PatioFlow · Feito para oficinas que querem crescer.
        </footer>
      </main>
    </div>
  );
}

function Feature({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3.5 rounded-xl border border-border/60 bg-card/50 p-5 backdrop-blur-sm hover:border-primary/50 hover:bg-card/70 transition-all duration-200 group">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/20 transition-all group-hover:bg-primary/25 group-hover:scale-110">
        {icon}
      </div>
      <div>
        <div className="font-semibold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>{title}</div>
        <div className="text-sm text-muted-foreground mt-0.5">{desc}</div>
      </div>
    </div>
  );
}
