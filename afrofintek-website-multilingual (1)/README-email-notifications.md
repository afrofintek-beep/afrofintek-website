# AfroFinTek — Notificações por email (Supabase + Resend)

Setup completo: ~10 minutos.

## Arquitetura

```
Formulário web
    ↓ INSERT
Supabase (tabela contacts)
    ↓ Database Webhook
Edge Function: notify-new-contact
    ↓ Resend API
Email para contacto@afrofintek.com
```

Vantagens deste padrão:
- **Chave Resend nunca aparece no frontend** (fica como secret na Edge Function)
- **Retries automáticos** se a função falhar
- **Logs** no dashboard Supabase para debugging
- **Não bloqueia** o utilizador — o formulário responde imediatamente, o email envia em background

---

## Passo 1 — Criar conta Resend (2 min)

1. Vai a https://resend.com e cria conta (free tier: 3 000 emails/mês, suficiente para anos de leads)
2. No dashboard, vai a **API Keys** → **Create API Key**
3. Nome: `afrofintek-prod`. Permissions: `Sending access`
4. Copia a chave (começa por `re_...`) e guarda em local seguro — só a vês uma vez

### Domínio (recomendado, mas opcional para testes)

Para emails chegarem com `noreply@afrofintek.com` em vez do domínio default do Resend:

1. Resend → **Domains** → **Add Domain**
2. Domínio: `afrofintek.com`
3. Resend dá-te 3 registos DNS (SPF, DKIM, MX) para adicionar no painel do teu domínio
4. Verifica e aguarda ~10 min

**Sem domínio verificado:** podes enviar para o teu próprio email apenas (Resend permite isto para testes), com `from: "onboarding@resend.dev"`.

**Com domínio verificado:** podes enviar para qualquer destinatário e o email aparece como `AfroFinTek <noreply@afrofintek.com>`.

---

## Passo 2 — Instalar Supabase CLI (3 min)

A Edge Function tem de ser deployed via CLI. No teu computador (não no servidor):

```bash
# macOS
brew install supabase/tap/supabase

# Windows (com scoop)
scoop install supabase

# Linux ou outros
npm install -g supabase
```

Verifica:
```bash
supabase --version
```

---

## Passo 3 — Inicializar projeto local (1 min)

Cria uma pasta para o projeto (ou usa a do site):

```bash
cd /caminho/para/o/teu/projeto/afrofintek
supabase init
supabase login          # autentica com o teu dashboard
supabase link --project-ref XYZABC    # XYZABC é a parte antes de .supabase.co no Project URL
```

Cria a pasta da função:
```bash
mkdir -p supabase/functions/notify-new-contact
```

Copia o ficheiro `index.ts` (incluído neste pacote) para:
```
supabase/functions/notify-new-contact/index.ts
```

---

## Passo 4 — Configurar secrets (1 min)

Os secrets ficam encriptados no Supabase, nunca aparecem no código.

```bash
supabase secrets set RESEND_API_KEY="re_xxxxxxxxxxxx"
supabase secrets set NOTIFICATION_EMAIL="contacto@afrofintek.com"
supabase secrets set FROM_EMAIL="AfroFinTek <noreply@afrofintek.com>"
supabase secrets set WEBHOOK_SECRET="$(openssl rand -hex 32)"   # gera string aleatória
```

**Importante:**
- Substitui `re_xxxxxxxxxxxx` pela chave Resend real
- Se ainda não verificaste o domínio, usa `FROM_EMAIL="AfroFinTek <onboarding@resend.dev>"`
- Guarda o `WEBHOOK_SECRET` gerado — vais precisar no Passo 6

Verifica que ficaram definidos:
```bash
supabase secrets list
```

---

## Passo 5 — Deploy da Edge Function (1 min)

```bash
supabase functions deploy notify-new-contact --no-verify-jwt
```

A flag `--no-verify-jwt` é importante — o webhook do Supabase não envia JWT, autenticamos com o `WEBHOOK_SECRET` no header.

Deves ver:
```
Deployed Function notify-new-contact in [TIME] seconds.
URL: https://XYZABC.supabase.co/functions/v1/notify-new-contact
```

**Copia este URL** — vais precisar no próximo passo.

---

## Passo 6 — Configurar Database Webhook (2 min)

1. No dashboard Supabase → **Database** → **Webhooks** → **Create a new webhook**

2. Preenche:
   - **Name:** `notify-new-contact`
   - **Table:** `contacts`
   - **Events:** marca apenas **Insert**
   - **Type:** `HTTP Request`
   - **Method:** `POST`
   - **URL:** o URL da Edge Function (do passo anterior)
   - **HTTP Headers:** adiciona um header:
     - Key: `x-webhook-secret`
     - Value: o valor do `WEBHOOK_SECRET` que definiste no Passo 4
   - **HTTP Params:** deixa vazio
   - **Timeout:** `5000`

3. Clica **Create webhook**

---

## Passo 7 — Testar (1 min)

Abre o site e submete o formulário com dados de teste.

Em segundos deves receber um email bonito no `NOTIFICATION_EMAIL` configurado.

### Não recebeste nada?

1. **Logs da Edge Function:** Supabase Dashboard → **Edge Functions** → `notify-new-contact` → **Logs**
2. **Logs do Webhook:** Dashboard → **Database** → **Webhooks** → clica no webhook → vê histórico de envios e respostas HTTP
3. **Resend dashboard:** vê se o email foi processado em https://resend.com/emails

### Problemas comuns

| Sintoma | Causa | Solução |
|---|---|---|
| `401 Unauthorized` nos logs | Webhook secret diferente | Confirma que o header `x-webhook-secret` no webhook = secret na Edge Function |
| `Resend error: from must be a verified domain` | Domínio não verificado | Usa `FROM_EMAIL="AfroFinTek <onboarding@resend.dev>"` até verificares o domínio |
| Webhook não dispara | Tabela ou evento errado | Confirma que está em `contacts` e evento `INSERT` |
| Email vai para spam | Domínio sem SPF/DKIM | Verifica o domínio no Resend (DNS records) |

---

## Personalização

### Notificar múltiplos emails
No `index.ts`, muda:
```ts
to: [NOTIFICATION_EMAIL]
```
para:
```ts
to: [NOTIFICATION_EMAIL, "outro@afrofintek.com", "comercial@afrofintek.com"]
```
Depois redeploy: `supabase functions deploy notify-new-contact --no-verify-jwt`

### Filtrar por tipo de interesse
Se quiseres notificações diferentes para investidores vs empresas, antes do bloco `fetch` adiciona:
```ts
if (c.interest_type === "Investidor") {
  // enviar para investidores@afrofintek.com
} else if (c.interest_type === "Imprensa") {
  // enviar para press@afrofintek.com
}
```

### Adicionar CC ou BCC
```ts
body: JSON.stringify({
  from: FROM_EMAIL,
  to: [NOTIFICATION_EMAIL],
  cc: ["arquivo@afrofintek.com"],
  bcc: ["admin@afrofintek.com"],
  reply_to: c.email,
  // ...
})
```

---

## Custos

- **Supabase Free:** 500 K Edge Function invocations/mês, 2 GB transferência. Mesmo com 100 contactos/dia (3 000/mês), continuas no free.
- **Resend Free:** 3 000 emails/mês, 100/dia. Suficiente para escalar.

Sem custos até ao primeiro impacto sério.

---

## Próximos passos opcionais

1. **Auto-responder ao utilizador** — segundo email para `c.email` a confirmar que recebemos
2. **Integração CRM** — webhook secundário para HubSpot/Pipedrive
3. **Slack/Discord notifications** — chamada à API do Slack na Edge Function
4. **Análise de sentimento da mensagem** — chamar a Anthropic API para classificar urgência

Pede-me qualquer destes quando quiseres.
