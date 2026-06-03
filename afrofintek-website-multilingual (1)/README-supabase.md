# AfroFinTek — Setup do formulário com Supabase

## Passo a passo (5–10 minutos)

### 1. Criar projeto Supabase

1. Vai a https://supabase.com e faz login
2. Clica **"New Project"**
3. Preenche:
   - **Name:** `afrofintek-website`
   - **Database Password:** gera uma forte e guarda em local seguro
   - **Region:** `West EU (Ireland)` — mais próximo de Angola/Portugal
   - **Pricing Plan:** Free (suficiente até 500 MB de dados, vais demorar meses a chegar lá só com formulários)
4. Clica **"Create new project"** e aguarda ~2 minutos a provisionar

### 2. Criar a tabela `contacts`

1. No projeto, abre **SQL Editor** (ícone `<>` na barra lateral)
2. Clica **"New query"**
3. Abre o ficheiro `supabase-setup.sql` (incluído neste pacote), copia todo o conteúdo
4. Cola no editor e clica **"Run"** (ou Cmd+Enter)
5. Deves ver "Success. No rows returned"

Para confirmar:
- Vai a **Table Editor** na barra lateral
- Deves ver a tabela `contacts` listada

### 3. Obter as credenciais

1. Na barra lateral, **Project Settings** → **API**
2. Copia dois valores:
   - **Project URL** (algo como `https://xyzabc.supabase.co`)
   - **anon public** key (string longa que começa com `eyJhbGc...`)

⚠️ **NÃO** copies a `service_role` key — essa nunca deve aparecer no frontend. Só a `anon public`.

### 4. Configurar o site

Abre o ficheiro `afrofintek.html` num editor de texto.

Procura por esta linha (perto do fim, na secção `<!-- Supabase -->`):
```js
const SUPABASE_URL      = 'https://YOUR_PROJECT_REF.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_ANON_PUBLIC_KEY';
```

Substitui pelos valores que copiaste:
```js
const SUPABASE_URL      = 'https://xyzabc.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGc...';
```

Guarda o ficheiro.

### 5. Testar

1. Abre o `afrofintek.html` no navegador (ou faz deploy)
2. Scroll até à secção "Contactos"
3. Preenche o formulário com dados de teste
4. Clica "Enviar mensagem"
5. Deves ver a mensagem verde de sucesso

### 6. Ver os contactos recebidos

No Supabase Dashboard:
- **Table Editor** → tabela **contacts**
- Vês cada submissão com data, tipo de interesse, etc.

Podes filtrar por `status` (`novo`, `em_contacto`, `qualificado`, `fechado`, `spam`) e atualizar manualmente conforme vais respondendo.

## Funcionalidades incluídas

✅ **Validação client-side** (campos obrigatórios, formato de email)
✅ **Validação server-side** via constraints SQL (CHECK no email, comprimento, tipo de interesse)
✅ **Honeypot anti-spam** — campo invisível que bots preenchem mas humanos não veem
✅ **Rate limiting** — máximo 5 submissões do mesmo email por hora (configurável no SQL)
✅ **Row Level Security** — ninguém consegue ler os contactos via API pública, só tu no dashboard
✅ **Estados visuais** — loading spinner, mensagem de sucesso/erro, scroll suave
✅ **Captura de metadata** — user_agent e referrer para análise
✅ **Sistema de estados** — campo `status` para acompanhamento (novo → em_contacto → qualificado → fechado)

## Notificações por email (opcional, +5 min)

Para receberes um email cada vez que alguém submete o formulário:

### Opção A: Supabase Database Webhooks + Resend
1. Cria conta gratuita em https://resend.com (3 000 emails/mês grátis)
2. No Supabase → **Database** → **Webhooks** → **Create a new webhook**
3. Trigger: `INSERT` na tabela `contacts`
4. URL: endpoint Resend ou função própria

### Opção B: Supabase Edge Function (mais robusto)
Pede-me que crio o código da Edge Function que envia email via Resend ou SendGrid.

## Exportar contactos

No dashboard Supabase:
- **Table Editor** → tabela `contacts` → menu de 3 pontos → **Export to CSV**

Ou via SQL Editor:
```sql
SELECT * FROM contacts ORDER BY created_at DESC;
```

## Próximos passos sugeridos

1. Configurar notificações por email
2. Adicionar campo `notes` para anotações internas sobre cada contacto
3. Integrar com CRM (HubSpot, Pipedrive) via Supabase webhooks
4. Dashboard interno para gerir leads (Retool, Appsmith ou React custom)
