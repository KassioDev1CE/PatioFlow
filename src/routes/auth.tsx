import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Wrench } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — PatioFlow" },
      { name: "description", content: "Acesse o painel da sua oficina." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nome, setNome] = useState("");
  const [oficinaNome, setOficinaNome] = useState("");
  const [codigoConvite, setCodigoConvite] = useState("");
  const [temConvite, setTemConvite] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard" });
    });
  }, [navigate]);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return toast.error(error.message);
    navigate({ to: "/dashboard" });
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          nome,
          oficina_nome: oficinaNome || "Minha Oficina",
          codigo_convite: codigoConvite.trim() || undefined,
        },
      },
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Conta criada! Faça login.");
  }

  async function handleGoogle() {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) return toast.error("Erro no login com Google");
    if (result.redirected) return;
    navigate({ to: "/dashboard" });
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Wrench className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl" style={{ fontFamily: "Sora, sans-serif" }}>
            PatioFlow
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="signin">
            <TabsList className="w-full">
              <TabsTrigger value="signin" className="flex-1">Entrar</TabsTrigger>
              <TabsTrigger value="signup" className="flex-1">Cadastrar</TabsTrigger>
            </TabsList>
            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-3 mt-4">
                <div><Label>E-mail</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div><Label>Senha</Label><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                <Button type="submit" className="w-full" disabled={loading}>Entrar</Button>
              </form>
            </TabsContent>
            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-3 mt-4">
                <div><Label>Seu nome</Label><Input required value={nome} onChange={(e) => setNome(e.target.value)} /></div>
                {!temConvite && (
                  <div><Label>Nome da oficina</Label><Input required={!temConvite} value={oficinaNome} onChange={(e) => setOficinaNome(e.target.value)} /></div>
                )}
                <div className="flex items-center gap-2 text-sm">
                  <input id="tc" type="checkbox" checked={temConvite} onChange={(e) => setTemConvite(e.target.checked)} />
                  <label htmlFor="tc" className="text-muted-foreground cursor-pointer">Tenho um código de convite (entrar numa oficina existente)</label>
                </div>
                {temConvite && (
                  <div><Label>Código de convite</Label><Input required value={codigoConvite} onChange={(e) => setCodigoConvite(e.target.value.toUpperCase())} placeholder="Ex: MEC-XXXXX" /></div>
                )}
                <div><Label>E-mail</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div><Label>Senha</Label><Input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                <Button type="submit" className="w-full" disabled={loading}>Criar conta</Button>
              </form>
            </TabsContent>
          </Tabs>
          <div className="my-4 flex items-center gap-2 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> OU <div className="h-px flex-1 bg-border" />
          </div>
          <Button variant="outline" className="w-full" onClick={handleGoogle}>
            Continuar com Google
          </Button>
          <div className="mt-4 pt-4 border-t border-border flex flex-col gap-2 text-center text-xs">
            <Link to="/acompanhar" className="text-primary hover:underline font-medium">
              É cliente? Acompanhe sua OS pela placa →
            </Link>
            <Link to="/" className="text-muted-foreground hover:underline">← Voltar para a página inicial</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}