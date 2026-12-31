import { Router, type Response } from 'express';
import { z } from 'zod';
import { Message } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { buildRagMessages, getLastTenMessages, retrieveContext } from '../services/rag.js';
import { getLLMClient } from '../services/groq.js';

const router = Router();
router.use(requireAuth);

const chatSchema = z.object({
  question: z.string().min(1).max(2000),
});

function writeSse(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

router.get('/messages', async (req, res, next) => {
  try {
    const messages = await Message.find({ userId: req.user!.id }).sort({ createdAt: 1 }).limit(200).lean();
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

router.delete('/messages', async (req, res, next) => {
  try {
    await Message.deleteMany({ userId: req.user!.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/chat', async (req, res, next) => {
  try {
    const { question } = chatSchema.parse(req.body);
    const userId = req.user!.id;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const history = await getLastTenMessages(userId);
    await Message.create({ userId, role: 'user', text: question, answered: true });

    const retrieval = await retrieveContext(userId, question);

    const sourcesPayload = retrieval.hasContext
      ? retrieval.results.map((r) => ({
          documentId: r.documentId,
          title: r.title,
          snippet: r.text.slice(0, 260),
          score: Number(r.score.toFixed(3)),
        }))
      : [];

    const promptMessages = buildRagMessages(
      history,
      retrieval.results,
      question,
      retrieval.documentTitles,
      req.user!.name
    );
    const llm = getLLMClient();

    let fullText = '';
    try {
      for await (const token of llm.streamChat(promptMessages, { maxTokens: 1024 })) {
        fullText += token;
        writeSse(res, 'token', { text: token });
      }
    } catch (err) {
      writeSse(res, 'error', {
        message: err instanceof Error ? err.message : 'The AI provider is temporarily unavailable.',
      });
      res.end();
      return;
    }

    const assistantMsg = await Message.create({
      userId,
      role: 'assistant',
      text: fullText,
      sources: sourcesPayload,
      answered: true,
    });

    writeSse(res, 'sources', { sources: sourcesPayload });
    writeSse(res, 'done', {
      messageId: assistantMsg._id.toString(),
      answered: true,
      usedDocuments: retrieval.hasContext,
      bestScore: retrieval.bestScore,
    });
    res.end();
  } catch (err) {
    next(err);
  }
});

export default router;
