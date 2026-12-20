import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '512kb' }));

const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: geminiApiKey,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-helium';

const StatsPayloadSchema = z.object({
  rangeLabel: z.string().min(1).max(100),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalSneezes: z.number().int().min(0).max(50000),
  detailedSneezes: z.number().int().min(0).max(50000),
  shabbatSneezes: z.number().int().min(0).max(50000),
  shabbatDaysLogged: z.number().int().min(0).max(400),
  holidayDaysLogged: z.number().int().min(0).max(400),
  activeDays: z.number().int().min(0).max(400),
  totalDaysInRange: z.number().int().min(1).max(4000),
  avgPerDay: z.number().min(0).max(5000),
  avgIntensity: z.number().min(0).max(5),
  maxIntensity: z.number().int().min(0).max(5),
  totalShocked: z.number().int().min(0).max(100000),
  maxShockedSingle: z.number().int().min(0).max(500),
  triggerCounts: z.record(z.string(), z.number().int().min(0)),
  intensityCounts: z.record(z.string(), z.number().int().min(0)),
  peakDay: z
    .object({
      dateKey: z.string(),
      count: z.number().int().min(0),
      isShabbat: z.boolean(),
    })
    .nullable(),
  recentOtherNotes: z.array(z.string().max(120)).max(20).default([]),
});

const WrappedRequestSchema = z.object({
  stats: StatsPayloadSchema,
});

const DisplayFormatSchema = z.enum([
  'scientific',
  'news',
  'sports',
  'weather',
  'poem',
  'haiku',
  'monologue',
  'social',
  'custom',
]);

const DisplayRequestSchema = z.object({
  format: DisplayFormatSchema,
  customPrompt: z.string().max(400).optional(),
  stats: StatsPayloadSchema,
});

const WRAPPED_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Punchy pop-poster headline for the Wrapped deck.' },
    archetype: { type: 'string', description: 'Playful 2-4 word sneeze persona title.' },
    archetypeBlurb: { type: 'string', description: '1-2 witty sentences defining the persona.' },
    slides: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: {
            type: 'string',
            enum: ['cover', 'volume', 'triggers', 'shocked', 'shabbat', 'finale'],
          },
          kicker: { type: 'string', description: 'Short 2-4 word category label.' },
          headline: { type: 'string', description: 'Short bold headline (under 10 words).' },
          bigStat: { type: 'string', description: 'One punchy hero value like 42 or 2.3/day.' },
          body: { type: 'string', description: 'Fun, witty 2-3 sentence commentary.' },
        },
        required: ['kind', 'kicker', 'headline', 'bigStat', 'body'],
      },
    },
  },
  required: ['title', 'archetype', 'archetypeBlurb', 'slides'],
};

function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'The Gemini API key was rejected. Please verify your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini free-tier quota limit reached. Please try again shortly or upgrade in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: raw || 'Failed to generate response from Gemini.',
  };
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/gemini/wrapped', async (req: Request, res: Response) => {
  const parsed = WrappedRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Wrapped stats payload.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: 'GEMINI_API_KEY is not configured. Please check Settings > Secrets.',
    });
    return;
  }

  const { stats } = parsed.data;
  const statsSummary = JSON.stringify(stats, null, 2);

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction:
        'You are the playful, razor-sharp copywriter behind BlessYou Sneeze Wrapped (inspired by Spotify Wrapped). ' +
        'Write punchy, witty, warm, strictly grounded commentary using ONLY the numbers provided. ' +
        'Never invent triggers, dates, or counts not in the JSON. ' +
        'Always generate exactly 6 slides in this exact order of kinds: cover, volume, triggers, shocked, shabbat, finale. ' +
        'On the "shabbat" slide, respectfully and warmly acknowledge Shabbat and holiday minimalist days ' +
        '(where only total counts are logged with zero triggers, intensity, or shocked people), ' +
        'and reflect how those quiet days factor into the total count. If shabbatSneezes is 0, playfully note every sneeze had full field-report details instead. ' +
        'Keep every body concise (2-3 crisp sentences max) and keep headlines bold and poster-worthy.',
      input: `Generate a fun BlessYou Sneeze Wrapped summary for the date range "${stats.rangeLabel}" (${stats.startDate} to ${stats.endDate}). Here are the real aggregated stats:\n${statsSummary}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: WRAPPED_JSON_SCHEMA,
      },
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
      return;
    }

    const wrapped = JSON.parse(text);
    res.json({ wrapped });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

const FORMAT_INSTRUCTIONS: Record<z.infer<typeof DisplayFormatSchema>, string> = {
  scientific:
    'Format the user’s real sneeze stats as a crisp, tongue-in-cheek peer-reviewed Scientific Lab Report with Abstract, Observations, Data Table (plain aligned text), and Conclusion.',
  news:
    'Format the user’s real sneeze stats as an urgent Breaking News Bulletin complete with Headline, Dateline, Lead Paragraph, On-the-Scene Quotes/Facts from the stats, and Sign-off.',
  sports:
    'Format the user’s real sneeze stats like an electrifying Sports Commentary Play-by-Play recap with Matchup Headline, Key Plays, Crowd Shock Stats, and Post-Game Takeaway.',
  weather:
    'Format the user’s real sneeze stats as a lively Weather & Atmospheric Forecast ("Partly sneezy with scattered shock fronts"), including High/Low intensity, Outlook, and Advisory.',
  poem:
    'Format the user’s real sneeze stats as a witty, rhythmic rhyming poem (3-4 crisp stanzas) incorporating the real numbers and Shabbat/holiday counts accurately.',
  haiku:
    'Format the user’s real sneeze stats as a curated trio of classic 5-7-5 Haikus (one on volume, one on triggers/intensity, one on shocked people or quiet Shabbat days).',
  monologue:
    'Format the user’s real sneeze stats as a theatrical, over-the-top Dramatic Stage Monologue with concise stage directions in brackets.',
  social:
    'Format the user’s real sneeze stats as a punchy, ready-to-share Social Media Card post (short headline, 3 crisp highlight lines, and a funny sign-off; under 90 words).',
  custom:
    'Format the user’s real sneeze stats creatively according to the user’s custom request while staying 100% faithful to the actual numbers provided.',
};

app.post('/api/gemini/display', async (req: Request, res: Response) => {
  const parsed = DisplayRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid display request payload.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: 'GEMINI_API_KEY is not configured. Please check Settings > Secrets.',
    });
    return;
  }

  const { format, customPrompt, stats } = parsed.data;
  if (format === 'custom' && (!customPrompt || customPrompt.trim().length < 2)) {
    res.status(400).json({ error: 'Please enter a custom format instruction.' });
    return;
  }

  const instruction = FORMAT_INSTRUCTIONS[format];
  const userRequestLine =
    format === 'custom'
      ? `Custom format instruction from user: "${customPrompt!.trim()}"`
      : `Chosen format: ${format}`;

  try {
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      system_instruction:
        `${instruction} ` +
        'Use plain, clean formatting with short section lines and NO markdown code fences or raw asterisks clutter. ' +
        'Always stay faithful to the exact statistics provided — never invent numbers. ' +
        'Include Shabbat/holiday minimalist sneeze counts accurately when shabbatSneezes > 0, acknowledging them respectfully as detail-free totals. ' +
        'Keep the whole piece tight, fun, and easy to read on a phone screen (under 240 words).',
      input: `${userRequestLine}\nDate range: ${stats.rangeLabel} (${stats.startDate} to ${stats.endDate})\nStats JSON:\n${JSON.stringify(stats, null, 2)}`,
      store: false,
    });

    const content = interaction.output_text?.trim();
    if (!content) {
      res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
      return;
    }

    res.json({ content });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`BlessYou server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BlessYou server:', err);
  process.exit(1);
});
