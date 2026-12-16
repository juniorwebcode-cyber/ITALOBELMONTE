// Vercel Serverless Function for sending real newsletter confirmation & PDF delivery emails via Resend.
// Set RESEND_API_KEY (and optionally NEWSLETTER_FROM_EMAIL) in Vercel Project Environment Variables.

interface NewsletterPayload {
  email?: string;
  subject?: string;
  bodyText?: string;
  brandName?: string;
  pdfTitle?: string;
  pdfUrl?: string;
  confirmUrl?: string;
  unsubscribeUrl?: string;
}

interface ReqLike {
  method?: string;
  body?: unknown;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(url.trim());
}

export default async function handler(req: ReqLike, res: ResLike) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const body = (typeof req.body === 'object' && req.body !== null
    ? req.body
    : {}) as NewsletterPayload;

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    res.status(400).json({ ok: false, error: 'E-mail inválido.' });
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    res.status(200).json({
      ok: true,
      delivered: false,
      reason: 'RESEND_API_KEY não configurada no ambiente.',
    });
    return;
  }

  const from =
    process.env.NEWSLETTER_FROM_EMAIL || 'Italo Belmonte <onboarding@resend.dev>';
  const brandName = escapeHtml(
    (body.brandName || 'Italo Belmonte').trim().slice(0, 100)
  );
  const subject = (
    body.subject || 'Bem-vindo(a) às Cartas da Meia-Noite — Seu PDF gratuito'
  )
    .trim()
    .slice(0, 160);
  const pdfTitle = escapeHtml(
    (body.pdfTitle || 'Contos da Madrugada — Edição Gratuita').trim().slice(0, 140)
  );
  const pdfUrl =
    typeof body.pdfUrl === 'string' && isSafeHttpUrl(body.pdfUrl)
      ? body.pdfUrl.trim()
      : '';
  const confirmUrl =
    typeof body.confirmUrl === 'string' && isSafeHttpUrl(body.confirmUrl)
      ? body.confirmUrl.trim()
      : '';
  const unsubscribeUrl =
    typeof body.unsubscribeUrl === 'string' && isSafeHttpUrl(body.unsubscribeUrl)
      ? body.unsubscribeUrl.trim()
      : '';

  const messageParagraphs = escapeHtml(
    (
      body.bodyText ||
      'Obrigado por se inscrever! Abaixo você encontra seu acesso para baixar o PDF gratuito de contos.'
    )
      .trim()
      .slice(0, 3000)
  )
    .split(/\n+/)
    .filter(Boolean)
    .map(
      (line) =>
        `<p style="margin:0 0 14px;color:#d6d3cd;font-size:15px;line-height:1.65;">${line}</p>`
    )
    .join('');

  const html = `
    <div style="background:#050507;color:#f2efe9;padding:32px 16px;font-family:Georgia,serif;">
      <div style="max-width:560px;margin:0 auto;background:#0b0c10;border:1px solid #222430;border-radius:14px;padding:32px;">
        <p style="margin:0 0 8px;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#d4404a;font-family:sans-serif;">
          ${brandName}
        </p>
        <h1 style="margin:0 0 20px;font-size:26px;color:#f2efe9;font-weight:600;">
          ${escapeHtml(subject)}
        </h1>
        ${messageParagraphs}
        ${
          confirmUrl
            ? `<div style="margin:24px 0;">
                <a href="${escapeHtml(confirmUrl)}" style="display:inline-block;background:#9e1b24;color:#f2efe9;text-decoration:none;padding:12px 22px;border-radius:10px;font-family:sans-serif;font-size:13px;font-weight:600;">
                  Confirmar inscrição e liberar PDF
                </a>
              </div>`
            : ''
        }
        ${
          pdfUrl
            ? `<div style="margin:20px 0;padding:16px;background:#07080c;border:1px solid #242632;border-radius:10px;">
                <p style="margin:0 0 8px;font-size:13px;color:#f2efe9;font-family:sans-serif;">
                  <strong>Material gratuito:</strong> ${pdfTitle}
                </p>
                <a href="${escapeHtml(pdfUrl)}" style="color:#f3a6ac;font-family:sans-serif;font-size:13px;">
                  Clique aqui para baixar o PDF →
                </a>
              </div>`
            : ''
        }
        ${
          unsubscribeUrl
            ? `<p style="margin:28px 0 0;padding-top:16px;border-top:1px solid #1a1b22;font-size:11px;color:#84817a;font-family:sans-serif;">
                Caso não deseje mais receber nossos e-mails, <a href="${escapeHtml(unsubscribeUrl)}" style="color:#b5b2aa;">descadastre-se aqui</a>.
              </p>`
            : ''
        }
      </div>
    </div>
  `;

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject,
        html,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      res.status(200).json({
        ok: true,
        delivered: false,
        reason: `Falha no provedor de e-mail: ${errText.slice(0, 120)}`,
      });
      return;
    }

    res.status(200).json({ ok: true, delivered: true });
  } catch {
    res.status(200).json({
      ok: true,
      delivered: false,
      reason: 'Erro de conexão ao enviar e-mail.',
    });
  }
}
