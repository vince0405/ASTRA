import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';

function createFakeSupabase() {
  const conversations = new Map();
  const messages = new Map();

  return {
    conversations,
    messages,
    from(table) {
      if (table === 'conversations') {
        return {
          async upsert(row) {
            conversations.set(row.id, { ...row, updated_at: new Date().toISOString() });
            return { data: [conversations.get(row.id)], error: null };
          },
        };
      }
      if (table === 'messages') {
        return {
          upsert(rows) {
            const saved = rows.map((r) => {
              const item = {
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                deleted_at: null,
                ...r,
              };
              messages.set(item.id, item);
              return item;
            });
            return {
              async select() {
                return { data: saved, error: null };
              },
            };
          },
          select() {
            return {
              eq() {
                return {
                  is() {
                    return {
                      order() {
                        return {
                          async limit() {
                            return { data: Array.from(messages.values()), error: null };
                          },
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };
}

test('Bridge API /health, JWT auth, /ingest (role mapping + idempotent upsert), and /chat', async () => {
  const fakeDb = createFakeSupabase();
  const app = buildApp({
    logger: false,
    authVerifier: async (authHeader) => {
      if (authHeader !== 'Bearer valid-jwt') {
        const err = new Error('Invalid token');
        err.statusCode = 401;
        throw err;
      }
      return {
        user: { id: '11111111-1111-4111-8111-111111111111', email: 'ghost@astra.local' },
        accessToken: 'valid-jwt',
        supabase: fakeDb,
      };
    },
    replyGenerator: async ({ userText }) => `Echo from ASTRA: ${userText}`,
  });

  // 1. /health, /, and /download
  const healthRes = await app.inject({ method: 'GET', url: '/health' });
  assert.equal(healthRes.statusCode, 200);
  assert.equal(healthRes.json().status, 'ok');

  const homeRes = await app.inject({ method: 'GET', url: '/' });
  assert.equal(homeRes.statusCode, 200);
  assert.match(homeRes.body, /Download ASTRA Android APK/);
  assert.match(homeRes.body, /href="\/download"/);

  const downloadRes = await app.inject({ method: 'GET', url: '/download' });
  assert.equal(downloadRes.statusCode, 302);
  assert.match(downloadRes.headers.location, /\.apk$/);

  // 2. Unauthorized check
  const unauthRes = await app.inject({
    method: 'POST',
    url: '/ingest',
    payload: {},
  });
  assert.equal(unauthRes.statusCode, 401);

  // 3. /ingest maps desktop 'model' role to 'assistant'
  const convId = '22222222-2222-4222-8222-222222222222';
  const msg1Id = '33333333-3333-4333-8333-333333333333';
  const msg2Id = '44444444-4444-4444-8444-444444444444';

  const ingestRes = await app.inject({
    method: 'POST',
    url: '/ingest',
    headers: { authorization: 'Bearer valid-jwt' },
    payload: {
      conversation_id: convId,
      title: 'Desktop Sync',
      messages: [
        { id: msg1Id, role: 'user', content: 'Hello Astra' },
        { id: msg2Id, role: 'model', content: 'Hi Ghost!' },
      ],
    },
  });
  assert.equal(ingestRes.statusCode, 200);
  const ingestBody = ingestRes.json();
  assert.equal(ingestBody.upserted_count, 2);
  assert.equal(ingestBody.messages[1].role, 'assistant');

  // 4. /chat upserts user + assistant message
  const chatMsgId = '55555555-5555-4555-8555-555555555555';
  const chatReplyId = '66666666-6666-4666-8666-666666666666';
  const chatRes = await app.inject({
    method: 'POST',
    url: '/chat',
    headers: { authorization: 'Bearer valid-jwt' },
    payload: {
      conversation_id: convId,
      message_id: chatMsgId,
      assistant_message_id: chatReplyId,
      content: 'How are you?',
    },
  });
  assert.equal(chatRes.statusCode, 200);
  const chatBody = chatRes.json();
  assert.equal(chatBody.user_message.id, chatMsgId);
  assert.equal(chatBody.assistant_message.id, chatReplyId);
  assert.equal(chatBody.assistant_message.content, 'Echo from ASTRA: How are you?');

  await app.close();
});
