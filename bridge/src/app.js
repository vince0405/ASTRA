import crypto from 'node:crypto';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { verifyBearerToken } from './supabase.js';
import { generateAstraReply } from './gemini.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeRole(role) {
  if (role === 'model' || role === 'assistant') return 'assistant';
  if (role === 'user') return 'user';
  return null;
}

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export function buildApp({
  authVerifier = verifyBearerToken,
  replyGenerator = generateAstraReply,
  logger = true,
} = {}) {
  const app = Fastify({ logger });

  app.register(cors, {
    origin: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.get('/health', async () => ({
    status: 'ok',
    service: 'astra-bridge',
    timestamp: new Date().toISOString(),
  }));

  async function requireAuth(request, reply) {
    try {
      const auth = await authVerifier(request.headers.authorization);
      request.user = auth.user;
      request.accessToken = auth.accessToken;
      request.supabase = auth.supabase;
    } catch (err) {
      reply.code(err.statusCode || 401).send({
        error: 'Unauthorized',
        message: err.message || 'Invalid JWT',
      });
    }
  }

  app.post('/ingest', { preHandler: requireAuth }, async (request, reply) => {
    const body = request.body || {};
    const conversationId = body.conversation_id;

    if (!isValidUuid(conversationId)) {
      return reply.code(400).send({
        error: 'BadRequest',
        message: 'conversation_id must be a valid UUID',
      });
    }

    const rawMessages = Array.isArray(body.messages)
      ? body.messages
      : body.id
      ? [
          {
            id: body.id,
            role: body.role,
            content: body.content,
            created_at: body.created_at,
            deleted_at: body.deleted_at,
          },
        ]
      : [];

    if (rawMessages.length === 0) {
      return reply.code(400).send({
        error: 'BadRequest',
        message: 'Provide a non-empty messages array or single message fields',
      });
    }

    const normalizedMessages = [];
    for (const msg of rawMessages) {
      if (!isValidUuid(msg?.id)) {
        return reply.code(400).send({
          error: 'BadRequest',
          message: `Invalid message id UUID: ${msg?.id}`,
        });
      }
      const role = normalizeRole(msg?.role);
      if (!role) {
        return reply.code(400).send({
          error: 'BadRequest',
          message: `Invalid message role: ${msg?.role}. Must be user, assistant, or model.`,
        });
      }
      if (typeof msg?.content !== 'string') {
        return reply.code(400).send({
          error: 'BadRequest',
          message: `Message ${msg.id} content must be a string`,
        });
      }

      const row = {
        id: msg.id,
        conversation_id: conversationId,
        role,
        content: msg.content,
      };
      if (msg.created_at) row.created_at = msg.created_at;
      if (msg.deleted_at !== undefined) row.deleted_at = msg.deleted_at;
      normalizedMessages.push(row);
    }

    const conversationRow = {
      id: conversationId,
      user_id: request.user.id,
      title:
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim()
          : normalizedMessages[0].content.slice(0, 60) || 'Desktop Chat',
    };
    if (body.deleted_at !== undefined) {
      conversationRow.deleted_at = body.deleted_at;
    }

    const { error: convError } = await request.supabase
      .from('conversations')
      .upsert(conversationRow, { onConflict: 'id' });

    if (convError) {
      return reply.code(500).send({
        error: 'DatabaseError',
        message: convError.message,
      });
    }

    const { data: upsertedMessages, error: msgError } = await request.supabase
      .from('messages')
      .upsert(normalizedMessages, { onConflict: 'id' })
      .select('*');

    if (msgError) {
      return reply.code(500).send({
        error: 'DatabaseError',
        message: msgError.message,
      });
    }

    return {
      ok: true,
      conversation_id: conversationId,
      upserted_count: upsertedMessages?.length ?? normalizedMessages.length,
      messages: upsertedMessages ?? normalizedMessages,
    };
  });

  app.post('/chat', { preHandler: requireAuth }, async (request, reply) => {
    const body = request.body || {};
    const conversationId = body.conversation_id;
    const messageId = body.message_id || body.id;
    const assistantMessageId =
      body.assistant_message_id || crypto.randomUUID();
    const content =
      typeof body.content === 'string' ? body.content.trim() : '';

    if (!isValidUuid(conversationId) || !isValidUuid(messageId)) {
      return reply.code(400).send({
        error: 'BadRequest',
        message: 'conversation_id and message_id must be valid client-generated UUIDs',
      });
    }

    if (!isValidUuid(assistantMessageId)) {
      return reply.code(400).send({
        error: 'BadRequest',
        message: 'assistant_message_id must be a valid UUID',
      });
    }

    if (!content) {
      return reply.code(400).send({
        error: 'BadRequest',
        message: 'content must be a non-empty string',
      });
    }

    const conversationTitle =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim()
        : content.slice(0, 60);

    const { error: convError } = await request.supabase
      .from('conversations')
      .upsert(
        {
          id: conversationId,
          user_id: request.user.id,
          title: conversationTitle,
        },
        { onConflict: 'id' }
      );

    if (convError) {
      return reply.code(500).send({
        error: 'DatabaseError',
        message: convError.message,
      });
    }

    const { data: userRows, error: userMsgError } = await request.supabase
      .from('messages')
      .upsert(
        [
          {
            id: messageId,
            conversation_id: conversationId,
            role: 'user',
            content,
          },
        ],
        { onConflict: 'id' }
      )
      .select('*');

    if (userMsgError) {
      return reply.code(500).send({
        error: 'DatabaseError',
        message: userMsgError.message,
      });
    }

    const { data: historyRows } = await request.supabase
      .from('messages')
      .select('id, role, content, created_at')
      .eq('conversation_id', conversationId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true })
      .limit(30);

    const replyText = await replyGenerator({
      history: historyRows || [],
      userText: content,
    });

    const { data: assistantRows, error: assistantMsgError } =
      await request.supabase
        .from('messages')
        .upsert(
          [
            {
              id: assistantMessageId,
              conversation_id: conversationId,
              role: 'assistant',
              content: replyText,
            },
          ],
          { onConflict: 'id' }
        )
        .select('*');

    if (assistantMsgError) {
      return reply.code(500).send({
        error: 'DatabaseError',
        message: assistantMsgError.message,
      });
    }

    return {
      ok: true,
      conversation_id: conversationId,
      user_message: userRows?.[0] || {
        id: messageId,
        conversation_id: conversationId,
        role: 'user',
        content,
      },
      assistant_message: assistantRows?.[0] || {
        id: assistantMessageId,
        conversation_id: conversationId,
        role: 'assistant',
        content: replyText,
      },
    };
  });

  return app;
}
