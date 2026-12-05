import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type { TravelMode } from './src/types/travel.ts';
import {
  fetchCurrencyRate,
  isAmadeusConfigured,
} from './server/integrations.ts';
import {
  orchestrateTravelPlan,
  runDestinationResearchAgent,
  runFlightResearchAgent,
  runHotelResearchAgent,
  runLocalExperienceAgent,
  runTravelAssistantAgent,
  runWeatherResearchAgent,
} from './server/orchestrator.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function validTravelMode(val: unknown): TravelMode {
  if (val === 'solo' || val === 'couple' || val === 'family' || val === 'group') {
    return val;
  }
  return 'solo';
}

function cleanStr(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const geminiKey = process.env.GEMINI_API_KEY;
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
      amadeusConfigured: isAmadeusConfigured(),
      weatherProvider: 'Open-Meteo (Live)',
      fxProvider: 'Frankfurter ECB (Live)',
      mapsOsmProvider: 'OpenStreetMap Overpass & Nominatim',
    });
  });

  // Streaming Multi-Agent Orchestrator Endpoint (SSE)
  app.post('/api/planner/stream', async (req: Request, res: Response) => {
    const prompt = cleanStr(req.body?.prompt, 2000);
    const destination = cleanStr(req.body?.destination, 120);
    if (!prompt && !destination) {
      res.status(400).json({ error: 'Please provide a travel request or destination.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: unknown) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const origin = cleanStr(req.body?.origin, 120);
      const startDate = cleanStr(req.body?.startDate, 30);
      const currency = cleanStr(req.body?.currency, 6).toUpperCase() || 'USD';
      const durationRaw = Number(req.body?.durationDays);
      const budgetRaw = Number(req.body?.budgetAmount);
      const preferences = Array.isArray(req.body?.preferences)
        ? req.body.preferences
            .filter((p: unknown): p is string => typeof p === 'string')
            .slice(0, 10)
        : [];

      await orchestrateTravelPlan(
        {
          prompt:
            prompt ||
            `Plan a ${durationRaw || 5}-day trip to ${destination} from ${origin || 'New York'}`,
          origin: origin || undefined,
          destination: destination || undefined,
          startDate: startDate || undefined,
          durationDays: Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : undefined,
          budgetAmount: Number.isFinite(budgetRaw) && budgetRaw > 0 ? budgetRaw : undefined,
          currency,
          travelMode: validTravelMode(req.body?.travelMode),
          preferences,
        },
        (evt) => sendEvent(evt)
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Multi-agent orchestration failed.';
      sendEvent({ type: 'error', message });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Individual Agent Endpoints
  app.post('/api/agents/destination', async (req: Request, res: Response) => {
    try {
      const destination = cleanStr(req.body?.destination, 120);
      if (!destination) {
        res.status(400).json({ error: 'Destination name is required.' });
        return;
      }
      const preferences = Array.isArray(req.body?.preferences)
        ? req.body.preferences.filter((p: unknown): p is string => typeof p === 'string').slice(0, 8)
        : ['history', 'culture', 'food'];
      const result = await runDestinationResearchAgent({
        destination,
        destinations: [destination],
        preferences,
        travelMode: validTravelMode(req.body?.travelMode),
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Destination research failed.',
      });
    }
  });

  app.post('/api/agents/flights', async (req: Request, res: Response) => {
    try {
      const origin = cleanStr(req.body?.origin, 120);
      const destination = cleanStr(req.body?.destination, 120);
      const startDate = cleanStr(req.body?.startDate, 30) || new Date().toISOString().slice(0, 10);
      const endDate = cleanStr(req.body?.endDate, 30) || startDate;
      const currency = cleanStr(req.body?.currency, 6).toUpperCase() || 'USD';
      if (!origin || !destination) {
        res.status(400).json({ error: 'Both origin and destination are required.' });
        return;
      }
      const result = await runFlightResearchAgent({
        origin,
        destination,
        startDate,
        endDate,
        currency,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Flight research failed.',
      });
    }
  });

  app.post('/api/agents/hotels', async (req: Request, res: Response) => {
    try {
      const destination = cleanStr(req.body?.destination, 120);
      const startDate = cleanStr(req.body?.startDate, 30) || new Date().toISOString().slice(0, 10);
      const endDate = cleanStr(req.body?.endDate, 30) || startDate;
      const budgetAmount = Number(req.body?.budgetAmount) || 2000;
      const durationDays = Math.max(1, Number(req.body?.durationDays) || 5);
      const currency = cleanStr(req.body?.currency, 6).toUpperCase() || 'USD';
      if (!destination) {
        res.status(400).json({ error: 'Destination is required.' });
        return;
      }
      const result = await runHotelResearchAgent({
        destination,
        startDate,
        endDate,
        budgetAmount,
        durationDays,
        currency,
        travelMode: validTravelMode(req.body?.travelMode),
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Hotel research failed.',
      });
    }
  });

  app.post('/api/agents/weather', async (req: Request, res: Response) => {
    try {
      const destination = cleanStr(req.body?.destination, 120);
      const startDate = cleanStr(req.body?.startDate, 30) || new Date().toISOString().slice(0, 10);
      const endDate = cleanStr(req.body?.endDate, 30) || startDate;
      if (!destination) {
        res.status(400).json({ error: 'Destination is required.' });
        return;
      }
      const result = await runWeatherResearchAgent({
        destination,
        startDate,
        endDate,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Weather lookup failed.',
      });
    }
  });

  app.post('/api/agents/experiences', async (req: Request, res: Response) => {
    try {
      const destination = cleanStr(req.body?.destination, 120);
      const preferences = Array.isArray(req.body?.preferences)
        ? req.body.preferences.filter((p: unknown): p is string => typeof p === 'string').slice(0, 8)
        : ['food', 'culture', 'local life'];
      if (!destination) {
        res.status(400).json({ error: 'Destination is required.' });
        return;
      }
      const result = await runLocalExperienceAgent({
        destination,
        preferences,
        travelMode: validTravelMode(req.body?.travelMode),
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Local experience discovery failed.',
      });
    }
  });

  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    try {
      const message = cleanStr(req.body?.message, 2000);
      if (!message) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }
      const history = Array.isArray(req.body?.history)
        ? req.body.history
            .filter(
              (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
                typeof m === 'object' &&
                m !== null &&
                ((m as { role?: unknown }).role === 'user' ||
                  (m as { role?: unknown }).role === 'assistant') &&
                typeof (m as { content?: unknown }).content === 'string'
            )
            .slice(-10)
        : [];

      const result = await runTravelAssistantAgent({
        message,
        history,
        tripContext: req.body?.tripContext,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Assistant request failed.',
      });
    }
  });

  app.get('/api/currency/convert', async (req: Request, res: Response) => {
    const from = cleanStr(req.query.from, 6).toUpperCase() || 'USD';
    const to = cleanStr(req.query.to, 6).toUpperCase() || 'EUR';
    const amount = Number(req.query.amount);
    const validAmount = Number.isFinite(amount) && amount >= 0 ? amount : 100;

    const fx = await fetchCurrencyRate(from, to);
    res.json({
      from,
      to,
      amount: validAmount,
      rate: fx.rate,
      convertedAmount: Math.round(validAmount * fx.rate * 100) / 100,
      date: fx.date,
      live: fx.live,
    });
  });

  // Frontend Vite / Static Production Serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TravelMate AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TravelMate AI server:', err);
  process.exit(1);
});
