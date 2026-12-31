import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/index.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';

const router = Router();

const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Enter a valid email address').max(254),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});

router.post('/signup', async (req, res, next) => {
  try {
    const { name, email, password } = signupSchema.parse(req.body);
    const normalized = email.toLowerCase().trim();

    const existing = await User.findOne({ email: normalized });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name: name.trim(), email: normalized, passwordHash });
    const authUser = { id: user._id.toString(), name: user.name, email: user.email };
    const token = signAuthToken(authUser);

    res.status(201).json({ token, user: authUser });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const normalized = email.toLowerCase().trim();

    const user = await User.findOne({ email: normalized });
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const authUser = { id: user._id.toString(), name: user.name, email: user.email };
    const token = signAuthToken(authUser);

    res.json({ token, user: authUser });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user!.id).select('name email createdAt').lean();
    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: { id: user._id.toString(), name: user.name, email: user.email } });
  } catch (err) {
    next(err);
  }
});

export default router;
