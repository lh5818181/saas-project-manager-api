import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import type { FakePrisma } from './fakePrisma';

// Prisma de verdade é substituído pelo fake em memória (sem PostgreSQL).
vi.mock('../config/database', async () => {
  const { createFakePrisma } = await import('./fakePrisma.js');
  const fake = createFakePrisma();
  (globalThis as any).__fakeDb = fake;
  return { prisma: fake.prisma };
});

import { app } from '../app';

const PASSWORD = 'Senha1234';

function fakeDb(): FakePrisma {
  return (globalThis as any).__fakeDb;
}

async function register(email: string, password = PASSWORD) {
  return request(app)
    .post('/api/auth/register')
    .send({ name: 'Usuário Teste', email, password });
}

async function verifyUser(userId: string) {
  const token = jwt.sign({ userId, type: 'VERIFICATION' }, process.env.JWT_SECRET!);
  return request(app).get('/api/auth/verify').query({ token });
}

async function login(email: string, password = PASSWORD) {
  return request(app).post('/api/auth/login').send({ email, password });
}

describe('auth', () => {
  beforeEach(() => {
    fakeDb().store.users.length = 0;
  });

  it('registra um usuário e não devolve o hash da senha', async () => {
    const res = await register('ana@example.com');
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.email).toBe('ana@example.com');
    expect(res.body.passwordHash).toBeUndefined();
  });

  it('rejeita registro com e-mail já usado', async () => {
    await register('duplicado@example.com');
    const res = await register('duplicado@example.com');
    expect(res.status).toBe(400);
  });

  it('rejeita registro com e-mail inválido', async () => {
    const res = await register('nao-e-email');
    expect(res.status).toBe(400);
  });

  it('rejeita registro com senha fraca (menos de 8 caracteres)', async () => {
    const res = await register('fraca@example.com', 'Ab1');
    expect(res.status).toBe(400);
  });

  it('rejeita registro com senha sem maiúscula e sem número', async () => {
    const res = await register('fraca2@example.com', 'senhafraca');
    expect(res.status).toBe(400);
  });

  it('faz login com credenciais válidas e devolve access + refresh token', async () => {
    await register('login@example.com');
    const res = await login('login@example.com');
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.refreshToken).toBeDefined();
    expect(res.body.user.email).toBe('login@example.com');
  });

  it('rejeita login com senha errada', async () => {
    await register('errada@example.com');
    const res = await login('errada@example.com', 'SenhaErrada1');
    expect(res.status).toBe(401);
  });

  it('rejeita login com e-mail desconhecido', async () => {
    const res = await login('ninguem@example.com');
    expect(res.status).toBe(401);
  });

  it('verifica o e-mail com token válido e libera o acesso', async () => {
    const reg = await register('verificar@example.com');
    const res = await verifyUser(reg.body.id);
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/verificado/i);

    const loginRes = await login('verificar@example.com');
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.userId).toBe(reg.body.id);
  });

  it('rejeita verificação com token inválido', async () => {
    const res = await request(app)
      .get('/api/auth/verify')
      .query({ token: 'token-invalido' });
    expect(res.status).toBe(400);
  });

  it('bloqueia /me sem token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('bloqueia /me com e-mail ainda não verificado', async () => {
    await register('nao-verificado@example.com');
    const loginRes = await login('nao-verificado@example.com');
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`);
    expect(res.status).toBe(403);
  });

  it('responde ao health check', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('OK');
  });
});
