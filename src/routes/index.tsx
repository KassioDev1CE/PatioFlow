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
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground shadow-lg" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
              <Wrench className="h-5 w-5" />
            </div>
            <span className="text-lg sm:text-xl font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
              PatioFlow
            </span>
          </div>
          <nav className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
            <Link to="/agendar">
              <Button variant="default" size="sm" className="gap-1.5 text-xs sm:text-sm h-9" style={{ background: "var(--gradient-primary)" }}>
                <CalendarCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Agendar Serviço</span>
                <span className="sm:hidden">Agendar</span>
              </Button>
            </Link>
            <Link to="/acompanhar">
              <Button variant="outline" size="sm" className="text-xs sm:text-sm h-9 border-primary/40 text-primary hover:bg-primary/10">
                Acompanhar
              </Button>
            </Link>
            <Link to="/auth">
              <Button variant="ghost" size="sm" className="text-xs sm:text-sm h-9">
                Entrar
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-24">

        {/* HERO — AGRESSIVO */}
        <section className="text-center max-w-4xl mx-auto">
          <span className="inline-flex items-center gap-2 rounded-full border border-status-late/40 bg-status-late/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-status-late mb-6">
            <span className="h-1.5 w-1.5 rounded-full bg-status-late animate-pulse" /> Mais de 40 oficinas já usam
          </span>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-black leading-[0.95] tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Sua oficina perde <span className="text-status-late">R$ 3.000/mês</span><br />
            <span className="bg-clip-text text-transparent" style={{ backgroundImage: "var(--gradient-primary)" }}>
              sem perceber.
            </span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Carro esquecido no pátio. Orçamento sem resposta. Peça que sumiu do estoque.
            <strong className="text-foreground"> O PatioFlow resolve isso hoje — em 5 minutos você começa.</strong>
          </p>

          <div className="mt-10 flex flex-wrap gap-3 justify-center">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              <Button size="lg" className="gap-2 shadow-lg h-14 px-8 text-base font-bold" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
                <Zap className="h-5 w-5" /> Testar Grátis agora <ArrowRight className="h-5 w-5" />
              </Button>
            </a>
            <Link to="/agendar">
              <Button size="lg" variant="outline" className="gap-2 h-14 px-6 border-primary/50 hover:border-primary">
                <CalendarCheck className="h-5 w-5" /> Agendar Serviço
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            ⚡ Sem cartão · ✅ Setup em 5 min · 💬 Suporte de verdade pelo WhatsApp
          </p>
        </section>

        {/* PROVA SOCIAL */}
        <section className="mt-12 flex flex-wrap justify-center gap-6 sm:gap-10">
          {[
            { value: "+40", label: "oficinas ativas" },
            { value: "+2.500", label: "OS gerenciadas/mês" },
            { value: "+40%", label: "orçamentos aprovados" },
            { value: "4.9", label: "nota média" },
          ].map((s) => (
            <div key={s.label} className="text-center">
              <div className="text-3xl sm:text-4xl font-black" style={{ fontFamily: "Sora, sans-serif" }}>{s.value}</div>
              <div className="text-sm text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </section>

        {/* COMO FUNCIONA — 3 PASSOS */}
        <section className="mt-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs uppercase tracking-widest text-primary font-semibold">Simples assim</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>
              Funciona em 3 passos. Sem complicação.
            </h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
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
              <div key={p.step} className="relative rounded-2xl border border-border/60 bg-card/60 p-8 backdrop-blur-md hover:border-primary/40 hover:-translate-y-1 transition-all text-center">
                <div className="absolute top-4 right-4 text-6xl font-black opacity-5" style={{ fontFamily: "Sora, sans-serif" }}>{p.step}</div>
                <div className="flex h-14 w-14 mx-auto mb-4 items-center justify-center rounded-xl bg-primary/20 text-primary ring-1 ring-primary/30">
                  {p.icon}
                </div>
                <h3 className="text-xl font-bold mb-2" style={{ fontFamily: "Sora, sans-serif" }}>{p.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-8">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              <Button size="lg" className="gap-2 shadow-lg h-12" style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-elegant)" }}>
                <MessageCircle className="h-5 w-5" /> Quero começar agora — falar no WhatsApp <ArrowRight className="h-5 w-5" />
              </Button>
            </a>
          </div>
        </section>

        {/* DORES — PROBLEMAS */}
        <section className="mt-24">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs uppercase tracking-widest text-status-late font-semibold">O problema</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>
              Você já passou por isso:
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { emoji: "💸", title: "Cliente reclamou de dano que não foi você?", desc: "Vistoria fotográfica na entrada blinda sua oficina. Foto entra no sistema, não tem discussão.", color: "status-late" },
              { emoji: "📉", title: "Orçamento fica dias sem resposta?", desc: "Cliente aprova pelo WhatsApp com 1 clique e assina digitalmente. Zero fricção, zero desculpa.", color: "status-warn" },
              { emoji: "🔥", title: "Carro travado no pátio há semanas?", desc: "Semáforo do pátio mostra em vermelho o que está atrasado. Impossível esquecer um carro.", color: "status-late" },
              { emoji: "🧾", title: "Estoque sumindo sem controle?", desc: "Toda peça usada baixa automaticamente. Alerta quando o estoque zera. Fim do 'sumiu misteriosamente'.", color: "status-warn" },
              { emoji: "👥", title: "Não sabe quem fez o quê?", desc: "Auditoria completa: cada ação do mecânico e do atendente fica registrada, com data e hora.", color: "status-late" },
              { emoji: "💰", title: "Inadimplência comendo o caixa?", desc: "Gestão de A Prazo com aprovação do dono, cobrança automática e relatório de recebíveis.", color: "status-late" },
            ].map((d) => (
              <div key={d.title} className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur-md hover:border-primary/40 hover:-translate-y-1 transition-all">
                <div className="text-3xl mb-3">{d.emoji}</div>
                <div className="font-bold text-base leading-snug" style={{ fontFamily: "Sora, sans-serif" }}>{d.title}</div>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{d.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* DEPOIMENTOS */}
        <section className="mt-24">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs uppercase tracking-widest text-primary font-semibold">Depoimentos</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>
              Quem usa, aprova.
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { name: "Roberto M.", role: "Proprietário, Oficina Express", quote: "Parecia complicado, mas em 10 min já estava funcionando. Minha taxa de aprovação de orçamento subiu de 55% pra 82% em 2 meses.", stars: 5 },
              { name: "Fernanda L.", role: "Atendente, Auto Center Norte", quote: "Não preciso mais correr atrás de cliente. O cliente vem até mim pelo link de acompanhamento. Perco 80% menos tempo no WhatsApp.", stars: 5 },
              { name: "Carlos S.", role: "Mecânico, Auto Service", quote: "Abro a OS no celular, gravo as fotos, baixo a peça — tudo no app. Não preciso mais papel nem ir no computador.", stars: 5 },
            ].map((d) => (
              <div key={d.name} className="rounded-2xl border border-border/60 bg-card/60 p-6 backdrop-blur-md">
                <div className="flex gap-1 mb-3">
                  {Array.from({ length: d.stars }).map((_, i) => <Star key={i} className="h-4 w-4 fill-primary text-primary" />)}
                </div>
                <p className="text-sm leading-relaxed italic text-muted-foreground">"{d.quote}"</p>
                <div className="mt-4 pt-4 border-t border-border/40">
                  <div className="font-semibold text-sm">{d.name}</div>
                  <div className="text-xs text-muted-foreground">{d.role}</div>
                </div>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-muted-foreground mt-4">
            * Depoimentos ilustrativos — substitua pelos depoimentos reais dos seus clientes
          </p>
        </section>

        {/* FEATURES */}
        <section className="mt-24">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs uppercase tracking-widest text-primary font-semibold">Recursos</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>
              Tudo que sua oficina precisa. Nada que não vai usar.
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

        {/* FAQ — OBJEÇÕES */}
        <section className="mt-24 max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs uppercase tracking-widest text-primary font-semibold">Dúvidas comuns</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>
              Respondi antes que você pergunte.
            </h2>
          </div>
          <div className="space-y-3">
            {[
              { q: "É difícil de aprender?", a: "Não. Um mecânico de 58 anos que mal usava celular conseguiu usar em 5 minutos. A interface é simples e direta." },
              { q: "Meus dados estão seguros?", a: "Sim. Criptografia de ponta, backup automático e conformidade com a LGPD. Seus dados são seus." },
              { q: "Preciso de computador?", a: "Não. Funciona 100% no celular. Android e iPhone. Muitos donos de oficina só usam o celular mesmo." },
              { q: "Quanto custa?", a: "Planos a partir de R$ 99/mês para oficinas pequenas. Sem mensalidade escondida, sem taxa de_setup." },
              { q: "Funciona com meu CNPJ?", a: "Funciona com qualquer tipo de oficina: MEI, LTDA, EIRELI. CNPJ único ou múltiplas filiais." },
              { q: "E se eu quiser cancelar?", a: "Cancela quando quiser, sem multa, sem burocracia. Seus dados são exportados em até 48h." },
            ].map((faq) => (
              <details key={faq.q} className="group rounded-xl border border-border/60 bg-card/40 backdrop-blur-sm">
                <summary className="flex cursor-pointer items-center justify-between gap-4 p-5 font-semibold list-none hover:text-primary transition-colors">
                  <span>{faq.q}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-5 pb-5 text-sm text-muted-foreground leading-relaxed">
                  {faq.a}
                </div>
              </details>
            ))}
          </div>
        </section>

        {/* CTA FINAL */}
        <section className="mt-24 text-center rounded-3xl border border-primary/40 p-10 sm:p-16 relative overflow-hidden" style={{ background: "var(--gradient-primary)" }}>
          <div className="absolute inset-0 opacity-10 pointer-events-none" style={{
            backgroundImage: "radial-gradient(400px 200px at 30% 50%, white, transparent 70%), radial-gradient(300px 200px at 80% 20%, white, transparent 60%)"
          }} />
          <Zap className="h-12 w-12 mx-auto mb-4 text-primary-foreground relative" />
          <h2 className="text-3xl sm:text-5xl font-black text-primary-foreground leading-tight relative" style={{ fontFamily: "Sora, sans-serif" }}>
            Cada dia sem PatioFlow<br />é dinheiro escorrendo pelo ralo.
          </h2>
          <p className="mt-4 text-lg text-primary-foreground/90 max-w-xl mx-auto relative">
            5 minutos de setup. Sem compromisso. Veja funcionando no seu celular antes de decidir.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 justify-center relative">
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              <Button size="lg" variant="secondary" className="gap-2 h-14 px-10 text-base font-bold shadow-2xl">
                <MessageCircle className="h-5 w-5" /> Falar no WhatsApp agora
              </Button>
            </a>
            <Link to="/agendar">
              <Button size="lg" variant="outline" className="gap-2 h-14 px-8 text-base font-bold border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10">
                <CalendarCheck className="h-5 w-5" /> Agendar Serviço
              </Button>
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-primary-foreground/80 relative">
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Sem cartão de crédito</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Setup em 5 minutos</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Suporte real por WhatsApp</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Cancela quando quiser</span>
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
