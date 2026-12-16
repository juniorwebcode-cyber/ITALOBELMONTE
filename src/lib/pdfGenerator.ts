/**
 * Generates a clean, valid PDF 1.4 Blob containing complimentary dark short stories
 * by Italo Belmonte when a custom uploaded PDF URL is not configured in Admin.
 */

function escapePdfText(input: string): string {
  // Normalize common Portuguese diacritics for WinAnsi PDF font compatibility
  const map: Record<string, string> = {
    '—': '-',
    '–': '-',
    '“': '"',
    '”': '"',
    '‘': "'",
    '’': "'",
    '…': '...',
  };
  let text = input;
  for (const [k, v] of Object.entries(map)) {
    text = text.split(k).join(v);
  }
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    const ch = text[i];
    if (ch === '\\' || ch === '(' || ch === ')') {
      out += `\\${ch}`;
    } else if (code >= 32 && code <= 255) {
      out += ch;
    } else {
      out += ' ';
    }
  }
  return out;
}

function wrapLines(paragraph: string, maxChars: number): string[] {
  const words = paragraph.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = w;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function createComplimentaryStoriesPdfBlob(titleLabel?: string): Blob {
  const title = titleLabel?.trim() || 'Contos da Madrugada - Edicao de Cortesia';
  const sections = [
    {
      heading: 'ITALO BELMONTE',
      sub: title,
      paragraphs: [
        'Edicao gratuita exclusiva para leitores inscritos na newsletter oficial de Italo Belmonte.',
        '---',
        'CONTO 01: O QUARTO DO FUNDO DO CORREDOR',
        'A lampada da cozinha piscava exatamente as tres e dezessete todas as noites, nao por defeito na fiacao, mas porque alguem ainda insistia em girar o interruptor antes de atravessar o corredor.',
        'Daniel tentou anotar os intervalos num caderno cinza. Na primeira semana, eram sete segundos de silêncio entre o estalo e o rangido do assoalho. Na segunda, o assoalho deixou de ranger, como se quem caminhasse pela casa tivesse aprendido exatamente onde as tabuas cediam.',
        'Quando sua irma ligou na quinta-feira perguntando se ele ja havia trocado a fechadura da porta dos fundos, Daniel olhou para a mesa. A chave de latao continuava sobre o pires de porcelana, exatamente onde o pai a deixara antes da internacao. Ainda assim, havia pegadas umidas de sereno secando diante do espelho da sala.',
        'O terror nunca chega anunciando seu nome. Ele entra aos poucos, ocupando apenas o espaco que voce finge nao estar vazio.',
        '---',
        'PREVIA EXTRA: SEQUESTRO (CONTO COMPLETO NO SITE)',
        'A chuva cobria a rodovia estadual quando o carro vermelho desacelerou cem metros antes da curva sem iluminacao. Dentro do porta-luvas, o telefone continuava vibrando com chamadas sem identificador.',
        'Continue acompanhando os lancamentos oficiais, incluindo o romance Agonizante Victor, diretamente pelo site e pelas redes oficiais @italo.belmonte.',
      ],
    },
  ];

  const allLines: { text: string; size: number; bold?: boolean }[] = [];
  for (const sec of sections) {
    allLines.push({ text: sec.heading, size: 18, bold: true });
    allLines.push({ text: sec.sub, size: 12, bold: true });
    allLines.push({ text: '', size: 10 });
    for (const p of sec.paragraphs) {
      if (p === '---') {
        allLines.push({ text: '__________________________________________________________', size: 10 });
        allLines.push({ text: '', size: 8 });
      } else {
        const wrapped = wrapLines(p, 76);
        for (const line of wrapped) {
          allLines.push({ text: line, size: 11, bold: line.startsWith('CONTO') || line.startsWith('PREVIA') });
        }
        allLines.push({ text: '', size: 8 });
      }
    }
  }

  // Split into pages (~42 lines per page)
  const pagesLines: typeof allLines[] = [];
  let currentPage: typeof allLines = [];
  for (const l of allLines) {
    currentPage.push(l);
    if (currentPage.length >= 42) {
      pagesLines.push(currentPage);
      currentPage = [];
    }
  }
  if (currentPage.length > 0) pagesLines.push(currentPage);

  // Build PDF objects manually using Latin-1 byte encoding
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Font Regular, 4: Font Bold
  const pageObjStart = 5;
  const kidsRefs: string[] = [];

  pagesLines.forEach((_, idx) => {
    kidsRefs.push(`${pageObjStart + idx * 2} 0 R`);
  });

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [ ${kidsRefs.join(' ')} ] /Count ${pagesLines.length} >>\nendobj\n`);
  objects.push(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>\nendobj\n`);
  objects.push(`4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`);

  pagesLines.forEach((lines, idx) => {
    const pageId = pageObjStart + idx * 2;
    const contentId = pageId + 1;
    let stream = 'BT\n';
    let y = 760;
    for (const line of lines) {
      const font = line.bold ? '/F2' : '/F1';
      stream += `${font} ${line.size} Tf\n1 0 0 1 56 ${y} Tm\n(${escapePdfText(line.text)}) Tj\n`;
      y -= line.size + 5;
    }
    stream += 'ET\n';

    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`
    );
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i += 1) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }

  return new Blob([bytes], { type: 'application/pdf' });
}

export function triggerFreePdfDownload(customUrl?: string, customTitle?: string): void {
  const cleanUrl = customUrl?.trim();
  if (cleanUrl && /^https?:\/\//i.test(cleanUrl)) {
    const link = document.createElement('a');
    link.href = cleanUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.download = 'contos-italo-belmonte.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  const blob = createComplimentaryStoriesPdfBlob(customTitle);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'contos-gratuitos-italo-belmonte.pdf';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
