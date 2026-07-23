
# PatioFlow — MVP do fluxo de OS (multi-tenant)

Como você já criou tabelas no seu Supabase, precisamos alinhar: o Lovable usa uma instância própria (Lovable Cloud). Vou habilitar o Lovable Cloud e recriar o schema lá, adaptado para multi-tenant. Assim auth, storage e RLS ficam integrados ao app. Suas tabelas antigas ficam intocadas no seu projeto pessoal.

## O que vou construir

### Backend (Lovable Cloud / Postgres)
- Tabela `oficinas` (tenant): nome, criada_por.
- Tabela `profiles` (1:1 com auth.users): nome, oficina_id.
- Tabela `user_roles` + enum `app_role` (`owner`, `atendente`, `mecanico`) com função `has_role` (padrão seguro).
- Tabelas do domínio, todas com `oficina_id`:
  - `clientes` (nome, whatsapp, status_credito, inadimplente)
  - `veiculos` (placa, modelo, ano, km, cliente_id)
  - `ordens_servico` (veiculo_id, status, tempo_limite_minutos, resumo_ia, status_updated_at)
  - `itens_orcamento` (os_id, nome, valor, status_item, foto_antiga_url, foto_nova_url)
  - `financeiro_receber` (os_id, valor_total, vencimento, status_pagamento, solicitacao_prazo)
  - `vistoria_fotos` (os_id, url, lado) — para as 4 fotos + avarias assinadas
- RLS: cada usuário só vê linhas da própria oficina (via `profiles.oficina_id`). Grants padrão para `authenticated`.
- Storage: bucket privado `evidencias-oficina` com políticas por oficina (path prefixado por `oficina_id/os_id/...`).
- Trigger `handle_new_user`: cria profile + oficina "Minha Oficina" no primeiro signup, atribui role `owner`.
- Trigger em `ordens_servico` para atualizar `status_updated_at` quando `status` mudar.

### Auth
- E-mail/senha + Google (via `configure_social_auth`).
- Rota pública `/auth` (login/cadastro).
- Layout protegido `_authenticated` (gerenciado pela integração).

### Frontend (rotas)
- `/` — landing pública curta com CTA "Entrar".
- `/auth` — login/cadastro.
- `/_authenticated/dashboard` — Painel de Pátio (Kanban por status com semáforo: verde/amarelo/vermelho conforme `tempo_limite_minutos` vs `status_updated_at`).
- `/_authenticated/os/nova` — abrir OS (buscar/cadastrar cliente+veículo, registrar sintomas).
- `/_authenticated/os/$id` — detalhe da OS com abas:
  - **Vistoria**: upload das 4 fotos (frente/trás/lados), lista de avarias, botão "Assinar" (assinatura em canvas → salva PNG).
  - **Orçamento**: adicionar itens (nome, valor, foto antes/depois), status por item, total.
  - **Execução**: mudar status (Entrada → Orçamento → Em Execução → Aguardando Peça → Pronto → Finalizado).
  - **Financeiro**: gerar cobrança, escolher À Vista / A Prazo (A Prazo entra em fila de aprovação do caixa).
- `/_authenticated/clientes` — lista + edição de status de crédito.
- `/_authenticated/financeiro` — contas a receber, aprovações A Prazo pendentes.

### Design system
- Tema claro industrial: superfícies neutras, primária azul-aço, acento âmbar para alertas, vermelho para gargalo.
- Semáforo com tokens semânticos (`--status-ok`, `--status-warn`, `--status-late`).
- Tipografia: Space Grotesk (títulos) + Inter (corpo).

### Fora deste MVP (próximas iterações)
- IA Gemini (análise de vistoria, tradução comercial da OS, cobrança humanizada).
- WhatsApp/Pix reais (por enquanto botões geram link `wa.me` e texto copiável).
- Módulo Leva-e-Traz, régua de cobrança automática, pós-venda preditivo.

## Detalhes técnicos

- Migração única criando enum, tabelas, grants, RLS, triggers e bucket policies.
- Server functions (`createServerFn`) só para operações que precisam de service role (não há muitas aqui; a maior parte é chamada do browser sob RLS).
- Upload de fotos: `supabase.storage.from('evidencias-oficina').upload(path, file)` no browser; URL assinada para exibir.
- Semáforo: cálculo client-side comparando `now - status_updated_at` vs `tempo_limite_minutos` (verde <70%, amarelo 70-100%, vermelho >100%).
- TanStack Query para todas as leituras; `queryClient.invalidateQueries` após mutações.

Confirma que posso seguir com este escopo (multi-tenant no Lovable Cloud + Google/email auth + fluxo de OS com fotos, sem WhatsApp/Pix/IA nesta primeira entrega)?
