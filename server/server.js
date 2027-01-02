import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import fs from 'fs';
import OpenAI from 'openai';
import { rateLimit } from 'express-rate-limit';

const app = express();

// Requests reach Render through Cloudflare and Render's own proxies. Trusting only their addresses
// makes req.ip the visitor's: the last address in X-Forwarded-For that isn't a proxy's. Anything a
// visitor adds to that header comes before it, so they can't pose as someone else. (A number of
// proxies isn't used: Render doesn't document how many there are.)
// Cloudflare's ranges: https://www.cloudflare.com/ips/
app.set('trust proxy', [
  'loopback', 'linklocal', 'uniquelocal',
  '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18',
  '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17',
  '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
  '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32',
  '2a06:98c0::/29', '2c0f:f248::/32',
]);

// Only this site's pages may call the chat, and localhost while developing
const ORIGINS = ['https://raffyorbe.com', 'https://www.raffyorbe.com', /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
app.use(cors({ origin: ORIGINS }));

// The OpenAI balance is prepaid, so these limits keep abuse from draining it and taking AI Raffy
// offline. The counts are in memory: they start over when the server restarts. The page shows its own
// message on a 429 (LIMIT_MESSAGE in scripts/index.js); change them together.
const WINDOW_MS = 10 * 60 * 1000;
const VISITOR_LIMIT = 20;  // questions per visitor every 10 minutes
const SERVER_LIMIT = 200;  // and for everyone together, since CORS doesn't stop scripts

const limits = { windowMs: WINDOW_MS, standardHeaders: 'draft-6', legacyHeaders: false };
const tooMany = { error: 'That’s a lot of questions! Give me a few minutes, or book a call.' };
const visitorLimit = rateLimit({ ...limits, limit: VISITOR_LIMIT, message: tooMany });
const serverLimit = rateLimit({ ...limits, limit: SERVER_LIMIT, message: tooMany, standardHeaders: false, keyGenerator: () => 'everyone' });

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Load markdown reference once at startup
import path from 'path';

let referenceText = '';
const secretPath = '/etc/secrets/ai-raffy.md';
const localPath = path.join(process.cwd(), '..', 'references', 'ai-raffy.md');

try {
  const referencePath = fs.existsSync(secretPath) ? secretPath : localPath;
  referenceText = fs.readFileSync(referencePath, 'utf8');
  console.log(`Reference file loaded from ${referencePath}`);
} catch (err) {
  console.error('Error loading reference file:', err);
}

// The conversation so far, sent by the page so follow-up questions make sense: the last few
// questions and replies, oldest first. It comes from the browser, so anything that isn't a plain
// question or reply is dropped, and long ones are cut (each one adds to the cost of a request).
const MAX_HISTORY_MESSAGES = 10; // 5 questions and their replies
const MAX_HISTORY_CHARS = 2000;  // per message
const MAX_QUESTION_CHARS = 1000; // the chat input has the same limit
// Tokens for a reply and the model's reasoning before it. Normal replies take a few hundred.
const MAX_REPLY_TOKENS = 2000;

// Fits a question and that history, even in scripts that take 3 bytes a character
const parseBody = bodyParser.json({ limit: '100kb' });

function checkQuestion(req, res, next) {
  const message = req.body?.message;
  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Ask a question in text.' });
  }
  if (message.length > MAX_QUESTION_CHARS) {
    return res.status(400).json({ error: `Keep questions under ${MAX_QUESTION_CHARS} characters.` });
  }
  next();
}

function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-MAX_HISTORY_MESSAGES)
    .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
    .map(({ role, content }) => ({ role, content: content.slice(0, MAX_HISTORY_CHARS) }));
}

// A visitor over their own limit doesn't use up everyone's, and neither does a question that's turned down
app.post('/api/chat', visitorLimit, parseBody, checkQuestion, serverLimit, async (req, res) => {
  try {
    const { message, history } = req.body;
    console.log("Received message:", message);

    const completion = await client.chat.completions.create({
      model: 'gpt-6-luna',
      max_completion_tokens: MAX_REPLY_TOKENS,
      messages: [
        { role: 'system', content: referenceText },
        ...cleanHistory(history),
        { role: 'user', content: message },
      ],
    });

    res.json(completion);
  } catch (error) {
    console.error("Error processing request:", error);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// A body that's too big or isn't JSON
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  res.status(error.status || 500).json({ error: error.status === 413 ? 'That message is too long.' : 'Something went wrong' });
});

app.listen(3000, () => console.log('Server running on http://localhost:3000'));
