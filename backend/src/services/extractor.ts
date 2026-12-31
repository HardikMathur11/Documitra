import * as cheerio from 'cheerio';
import { env } from '../config/env.js';
import { assertSafeUrl } from './ssrf.js';
import { cleanText } from './chunker.js';

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const pdfParseMod = (await import('pdf-parse')) as unknown as {
    default?: (buf: Buffer) => Promise<{ text: string }>;
  };
  const pdfParse = pdfParseMod.default ?? (pdfParseMod as unknown as (buf: Buffer) => Promise<{ text: string }>);
  const data = await pdfParse(buffer);
  return cleanText(data.text || '');
}

export async function extractUrlText(rawUrl: string): Promise<{ text: string; title?: string }> {
  const safeUrl = await assertSafeUrl(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.URL_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      redirect: 'manual',
      headers: { 'User-Agent': 'VartaDeskBot/1.0 (+document-ingestion)' },
    });

    if (response.status >= 300 && response.status < 400) {
      throw new Error('Redirects are blocked; please provide the final URL');
    }
    if (!response.ok) {
      throw new Error(`Failed to fetch URL (HTTP ${response.status})`);
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > env.MAX_URL_BYTES) {
      throw new Error(`Page exceeds maximum allowed size (${env.MAX_URL_BYTES} bytes)`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('Empty response body');

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > env.MAX_URL_BYTES) {
        await reader.cancel();
        throw new Error(`Page exceeds maximum allowed size (${env.MAX_URL_BYTES} bytes)`);
      }
      chunks.push(value);
    }

    const html = Buffer.concat(chunks).toString('utf8');
    const $ = cheerio.load(html);
    $('script, style, nav, footer, header, noscript, iframe, svg').remove();
    const title = $('title').first().text().trim() || undefined;
    const text = cleanText($('body').text());
    return { text, title };
  } finally {
    clearTimeout(timer);
  }
}
