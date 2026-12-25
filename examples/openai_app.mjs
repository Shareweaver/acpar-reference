// An ordinary OpenAI-style app in JavaScript. Only baseURL is special.
// npm install openai

import OpenAI from 'openai';

const client = new OpenAI({ baseURL: 'http://127.0.0.1:11435/v1', apiKey: 'unused' });
const answer = await client.chat.completions.create({
  model: process.env.MODEL || 'llama3.2',
  messages: [{ role: 'user', content: 'Say hello in five words.' }],
});
console.log(answer.choices[0].message.content);
