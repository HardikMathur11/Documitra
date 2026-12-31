import { Router } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { Chunk, DocumentModel } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { enqueueIngestJob } from '../services/ingest.js';
import { assertSafeUrl } from '../services/ssrf.js';
import { vectorStore } from '../services/vectorStore.js';

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_PDF_SIZE_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const name = file.originalname.toLowerCase();
    if (
      file.mimetype === 'application/pdf' ||
      file.mimetype === 'text/plain' ||
      file.mimetype === 'text/markdown' ||
      name.endsWith('.pdf') ||
      name.endsWith('.txt') ||
      name.endsWith('.md')
    ) {
      cb(null, true);
    } else {
      cb(new HttpError(400, 'Only PDF, TXT, and MD files are supported'));
    }
  },
});

const textDocSchema = z.object({
  title: z.string().min(1).max(200),
  type: z.literal('text'),
  text: z.string().min(1).max(200_000),
});

const urlDocSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  type: z.literal('url'),
  url: z.string().url().max(2000),
});

router.get('/', async (req, res, next) => {
  try {
    const documents = await DocumentModel.find({ userId: req.user!.id }).sort({ createdAt: -1 }).lean();
    res.json({ documents });
  } catch (err) {
    next(err);
  }
});

router.post('/', upload.single('file'), async (req, res, next) => {
  try {
    const userId = req.user!.id;

    if (req.file) {
      const name = req.file.originalname.toLowerCase();
      const title = (req.body.title as string | undefined)?.trim() || req.file.originalname;

      if (name.endsWith('.pdf') || req.file.mimetype === 'application/pdf') {
        const doc = await DocumentModel.create({
          userId,
          title: title.slice(0, 200),
          type: 'pdf',
          status: 'processing',
        });
        enqueueIngestJob(userId, doc._id.toString(), { type: 'pdf', buffer: req.file.buffer });
        res.status(202).json({ document: doc });
        return;
      }

      const doc = await DocumentModel.create({
        userId,
        title: title.slice(0, 200),
        type: 'text',
        status: 'processing',
      });
      enqueueIngestJob(userId, doc._id.toString(), {
        type: 'text',
        text: req.file.buffer.toString('utf8'),
      });
      res.status(202).json({ document: doc });
      return;
    }

    if (req.body?.type === 'url') {
      const data = urlDocSchema.parse(req.body);
      await assertSafeUrl(data.url);
      const doc = await DocumentModel.create({
        userId,
        title: data.title ?? new URL(data.url).hostname,
        type: 'url',
        sourceUrl: data.url,
        status: 'processing',
      });
      enqueueIngestJob(userId, doc._id.toString(), { type: 'url', url: data.url });
      res.status(202).json({ document: doc });
      return;
    }

    const data = textDocSchema.parse(req.body);
    const doc = await DocumentModel.create({
      userId,
      title: data.title,
      type: 'text',
      status: 'processing',
    });
    enqueueIngestJob(userId, doc._id.toString(), { type: 'text', text: data.text });
    res.status(202).json({ document: doc });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new HttpError(404, 'Document not found');
    }
    const doc = await DocumentModel.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
    if (!doc) throw new HttpError(404, 'Document not found');

    await Chunk.deleteMany({ documentId: doc._id, userId: req.user!.id });
    if (vectorStore.deleteByDocument) {
      await vectorStore.deleteByDocument(doc._id.toString());
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
