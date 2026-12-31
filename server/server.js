import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import fs from 'fs';
import OpenAI from 'openai';

const app = express();
app.use(cors());
app.use(bodyParser.json());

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

function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-MAX_HISTORY_MESSAGES)
    .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
    .map(({ role, content }) => ({ role, content: content.slice(0, MAX_HISTORY_CHARS) }));
}

app.post('/api/chat', async (req, res) => {
  try {
    const { message, history } = req.body;
    console.log("Received message:", message);

    const completion = await client.chat.completions.create({
      model: 'gpt-6-luna',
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

app.listen(3000, () => console.log('Server running on http://localhost:3000'));
