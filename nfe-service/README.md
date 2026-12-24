# PatioFlow · Microserviço `nfephp-org/sped-nfe`

Como o runtime principal do PatioFlow é Node.js 22 e o repositório **`nfephp-org/sped-nfe`** é uma biblioteca **PHP 8.1+** (com `ext-soap`, `ext-openssl`, `ext-dom` e certificado digital A1 `.pfx`), este diretório traz um microserviço HTTP pronto para rodar em Docker e conectar ao PatioFlow.

## Variáveis de ambiente do microserviço PHP
- `NFE_PFX_BASE64`: arquivo `.pfx` do certificado digital A1 codificado em Base64.
- `NFE_PFX_PASSWORD`: senha do certificado digital A1.
- `NFE_SERVICE_TOKEN`: token secreto para autenticar chamadas vindas do PatioFlow (Bearer).

## Como subir com Docker
```bash
cd nfe-service
docker build -t patioflow-nfe .
docker run -d -p 8080:8080 \
  -e NFE_PFX_BASE64="..." \
  -e NFE_PFX_PASSWORD="..." \
  -e NFE_SERVICE_TOKEN="troque-por-um-token-forte" \
  patioflow-nfe
```

## Como conectar ao PatioFlow (AI Studio Secrets)
Configure os dois secrets no ambiente do PatioFlow:
- `NFE_PHP_SERVICE_URL` — ex.: `https://sua-api-nfe.exemplo.com`
- `NFE_PHP_SERVICE_TOKEN` — mesmo valor de `NFE_SERVICE_TOKEN`

Sem essas variáveis configuradas, o PatioFlow continua funcionando normalmente gerando o **XML SEFAZ 4.00**, **Chave de Acesso (Módulo 11)** e **DANFE em PDF** marcados como **Rascunho (sem valor fiscal)**.

## Banco de dados Supabase
Execute a migration `supabase/migrations/20261224000000_notas_fiscais.sql` no seu projeto Supabase para persistir configurações fiscais e notas na nuvem (enquanto ela não for aplicada, o módulo usa `localStorage` automaticamente).
