// =====================================================
// AfroFinTek — Edge Function: notify-new-contact
// =====================================================
// Esta função recebe um webhook do Supabase quando um
// novo contacto é inserido na tabela 'contacts', e envia
// um email de notificação via Resend.
//
// Variáveis de ambiente necessárias (definir no Supabase):
//   - RESEND_API_KEY        (obrigatória)
//   - NOTIFICATION_EMAIL    (destino — ex: contacto@afrofintek.com)
//   - FROM_EMAIL            (remetente — ex: AfroFinTek <noreply@afrofintek.com>)
//   - WEBHOOK_SECRET        (opcional — para validar pedidos do Supabase)
// =====================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESEND_API_KEY     = Deno.env.get("RESEND_API_KEY");
const NOTIFICATION_EMAIL = Deno.env.get("NOTIFICATION_EMAIL") ?? "contacto@afrofintek.com";
const FROM_EMAIL         = Deno.env.get("FROM_EMAIL") ?? "AfroFinTek <onboarding@resend.dev>";
const WEBHOOK_SECRET     = Deno.env.get("WEBHOOK_SECRET");

interface Contact {
  id: string;
  created_at: string;
  name: string;
  organization: string | null;
  email: string;
  phone: string | null;
  country: string | null;
  interest_type: string;
  message: string;
  user_agent: string | null;
  referrer: string | null;
}

interface WebhookPayload {
  type: "INSERT" | "UPDATE" | "DELETE";
  table: string;
  schema: string;
  record: Contact;
  old_record: Contact | null;
}

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-secret"
      }
    });
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  // Validação opcional do webhook secret
  if (WEBHOOK_SECRET) {
    const provided = req.headers.get("x-webhook-secret");
    if (provided !== WEBHOOK_SECRET) {
      console.warn("Webhook secret inválido ou em falta");
      return new Response("Unauthorized", { status: 401 });
    }
  }

  if (!RESEND_API_KEY) {
    console.error("RESEND_API_KEY não configurada");
    return new Response("Server misconfigured", { status: 500 });
  }

  try {
    const payload: WebhookPayload = await req.json();

    // Só processar inserts na tabela contacts
    if (payload.type !== "INSERT" || payload.table !== "contacts") {
      return new Response(JSON.stringify({ skipped: true }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    const c = payload.record;
    const subject = `🔔 Novo contacto AfroFinTek — ${c.name} (${c.interest_type})`;
    const html = buildEmailHTML(c);
    const text = buildEmailText(c);

    // Enviar via Resend
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [NOTIFICATION_EMAIL],
        reply_to: c.email,
        subject,
        html,
        text
      })
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error("Erro Resend:", res.status, errBody);
      return new Response(JSON.stringify({ error: "resend_failed", detail: errBody }), {
        status: 502,
        headers: { "Content-Type": "application/json" }
      });
    }

    const data = await res.json();
    console.log("Email enviado:", data.id);

    return new Response(JSON.stringify({ success: true, email_id: data.id }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    console.error("Erro:", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
});

// =====================================================
// Templates de email
// =====================================================

function buildEmailHTML(c: Contact): string {
  const interestColors: Record<string, string> = {
    "Investidor": "#D9A441",
    "Governo / Instituição": "#5BA3D9",
    "Parceiro": "#6BCB7A",
    "Empresa": "#F4C766",
    "Imprensa": "#E89D6A",
    "Outro": "#8995A3"
  };
  const interestColor = interestColors[c.interest_type] || "#D9A441";
  const createdAt = new Date(c.created_at).toLocaleString("pt-PT", {
    timeZone: "Africa/Luanda",
    dateStyle: "medium",
    timeStyle: "short"
  });

  return `<!DOCTYPE html>
<html lang="pt">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Novo contacto AfroFinTek</title>
</head>
<body style="margin:0;padding:0;background:#06111F;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#E8EEF5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#06111F;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background:#0B1B2E;border-radius:16px;overflow:hidden;border:1px solid rgba(217,225,234,0.10);">

          <!-- Cabeçalho -->
          <tr>
            <td style="padding:32px 36px 24px;border-bottom:1px solid rgba(217,225,234,0.10);">
              <div style="font-size:11px;letter-spacing:0.24em;text-transform:uppercase;color:#D9A441;font-weight:600;margin-bottom:6px;">AfroFinTek · Novo contacto</div>
              <h1 style="margin:0;font-size:24px;font-weight:600;color:#FFFFFF;line-height:1.2;">${escapeHtml(c.name)}</h1>
              <div style="margin-top:10px;display:inline-block;padding:5px 12px;border-radius:999px;background:rgba(217,164,65,0.12);border:1px solid rgba(217,164,65,0.3);color:${interestColor};font-size:12px;font-weight:600;letter-spacing:0.05em;">${escapeHtml(c.interest_type)}</div>
            </td>
          </tr>

          <!-- Dados do contacto -->
          <tr>
            <td style="padding:28px 36px 8px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                ${row("Email",        `<a href="mailto:${encodeURIComponent(c.email)}" style="color:#F4C766;text-decoration:none;">${escapeHtml(c.email)}</a>`)}
                ${c.organization ? row("Organização", escapeHtml(c.organization)) : ""}
                ${c.phone ? row("Telefone", `<a href="tel:${encodeURIComponent(c.phone)}" style="color:#F4C766;text-decoration:none;">${escapeHtml(c.phone)}</a>`) : ""}
                ${c.country ? row("País", escapeHtml(c.country)) : ""}
                ${row("Recebido em", createdAt)}
              </table>
            </td>
          </tr>

          <!-- Mensagem -->
          <tr>
            <td style="padding:8px 36px 28px;">
              <div style="font-size:11px;letter-spacing:0.2em;text-transform:uppercase;color:#8995A3;font-weight:600;margin-bottom:10px;">Mensagem</div>
              <div style="padding:18px 20px;border-left:2px solid #D9A441;background:rgba(217,164,65,0.04);border-radius:0 8px 8px 0;font-size:15px;line-height:1.6;color:#E8EEF5;white-space:pre-wrap;">${escapeHtml(c.message)}</div>
            </td>
          </tr>

          <!-- Ação -->
          <tr>
            <td style="padding:0 36px 32px;" align="center">
              <a href="mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent("Re: contacto AfroFinTek")}" style="display:inline-block;padding:14px 28px;background:#D9A441;color:#06111F;text-decoration:none;border-radius:999px;font-weight:600;font-size:14px;">Responder a ${escapeHtml(c.name.split(" ")[0])}</a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 36px 28px;border-top:1px solid rgba(217,225,234,0.10);font-size:12px;color:#8995A3;line-height:1.6;">
              <div>Esta notificação foi gerada automaticamente quando ${escapeHtml(c.name)} submeteu o formulário em <strong style="color:#D9E1EA;">afrofintek.com</strong>.</div>
              ${c.referrer ? `<div style="margin-top:6px;">Origem: ${escapeHtml(c.referrer)}</div>` : ""}
              <div style="margin-top:14px;color:#5b6671;">© AfroFinTek · Tecnologia financeira para uma África mais conectada.</div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function row(label: string, value: string): string {
  return `<tr>
    <td style="padding:8px 0;width:140px;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#8995A3;font-weight:600;vertical-align:top;">${label}</td>
    <td style="padding:8px 0;font-size:15px;color:#E8EEF5;vertical-align:top;">${value}</td>
  </tr>`;
}

function buildEmailText(c: Contact): string {
  const createdAt = new Date(c.created_at).toLocaleString("pt-PT", {
    timeZone: "Africa/Luanda"
  });
  return `Novo contacto AfroFinTek
========================

Nome: ${c.name}
Tipo: ${c.interest_type}
Email: ${c.email}
${c.organization ? `Organização: ${c.organization}\n` : ""}${c.phone ? `Telefone: ${c.phone}\n` : ""}${c.country ? `País: ${c.country}\n` : ""}Recebido em: ${createdAt}

Mensagem:
---------
${c.message}

---
Para responder, basta usar "Responder" no teu cliente de email — o reply-to está configurado para ${c.email}.
`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
