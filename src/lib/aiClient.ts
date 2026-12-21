import type { AggregatedStats, DisplayFormat, WrappedData } from '../types';

const STATIC_HOST_MESSAGE =
  'AI generation needs the BlessYou backend server running with a Gemini API key. On static GitHub Pages hosting, tracking, Shabbat/Chag mode, backdating, trends, and CSV export all work directly in your browser.';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(STATIC_HOST_MESSAGE);
  }

  const contentType = res.headers.get('content-type') || '';
  if ((res.status === 404 || res.status === 405) && !contentType.includes('application/json')) {
    throw new Error(STATIC_HOST_MESSAGE);
  }

  if (!contentType.includes('application/json')) {
    throw new Error(STATIC_HOST_MESSAGE);
  }

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Request failed. Please try again.');
  }
  return data as T;
}

export async function requestWrappedSummary(stats: AggregatedStats): Promise<WrappedData> {
  const data = await postJson<{ wrapped?: WrappedData }>('/api/gemini/wrapped', { stats });
  if (!data?.wrapped || !Array.isArray(data.wrapped.slides)) {
    throw new Error('Unexpected response format from Gemini.');
  }
  return data.wrapped;
}

export async function requestDisplayFormat(params: {
  format: DisplayFormat;
  customPrompt?: string;
  stats: AggregatedStats;
}): Promise<string> {
  const data = await postJson<{ content?: string }>('/api/gemini/display', params);
  if (typeof data?.content !== 'string' || data.content.trim().length === 0) {
    throw new Error('Gemini returned an empty response. Please try again.');
  }
  return data.content;
}
