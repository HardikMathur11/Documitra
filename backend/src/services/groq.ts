import Groq from 'groq-sdk';
import { env } from '../config/env.js';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMClient {
  streamChat(messages: ChatMessage[], options: { maxTokens: number }): AsyncIterable<string>;
}

class GroqLLMClient implements LLMClient {
  private client: Groq | null = null;

  private getClient(): Groq {
    if (!env.GROQ_API_KEY) {
      throw new Error('GROQ_API_KEY is not configured');
    }
    if (!this.client) {
      this.client = new Groq({ apiKey: env.GROQ_API_KEY });
    }
    return this.client;
  }

  async *streamChat(messages: ChatMessage[], options: { maxTokens: number }): AsyncIterable<string> {
    const client = this.getClient();
    const stream = await client.chat.completions.create({
      model: env.GROQ_MODEL,
      messages,
      max_tokens: options.maxTokens,
      temperature: 0.2,
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) yield delta;
    }
  }
}

const activeClient: LLMClient = new GroqLLMClient();

export function getLLMClient(): LLMClient {
  return activeClient;
}
