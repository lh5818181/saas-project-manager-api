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

// Cria um usuário verificado e devolve um access token válido.
async function authToken(email: string): Promise<string> {
  const reg = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Dono', email, password: PASSWORD });
  const token = jwt.sign(
    { userId: reg.body.id, type: 'VERIFICATION' },
    process.env.JWT_SECRET!,
  );
  await request(app).get('/api/auth/verify').query({ token });
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email, password: PASSWORD });
  return loginRes.body.accessToken;
}

async function createProject(token: string, name = 'Projeto A') {
  return request(app)
    .post('/api/projects')
    .set('Authorization', `Bearer ${token}`)
    .send({ name, description: 'Projeto de teste' });
}

describe('projects', () => {
  beforeEach(() => {
    fakeDb().store.users.length = 0;
    fakeDb().store.projects.length = 0;
    fakeDb().store.members.length = 0;
  });

  it('cria um projeto para o usuário autenticado', async () => {
    const token = await authToken('dono@example.com');
    const res = await createProject(token);
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Projeto A');
    expect(res.body.ownerId).toBeDefined();
  });

  it('bloqueia criação de projeto sem token', async () => {
    const res = await request(app)
      .post('/api/projects')
      .send({ name: 'Projeto A' });
    expect(res.status).toBe(401);
  });

  it('bloqueia criação de projeto com e-mail não verificado', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Novo', email: 'novo@example.com', password: PASSWORD });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'novo@example.com', password: PASSWORD });
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
      .send({ name: 'Projeto A' });
    expect(res.status).toBe(403);
  });

  it('rejeita criação de projeto sem nome', async () => {
    const token = await authToken('sem-nome@example.com');
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'sem nome' });
    expect(res.status).toBe(400);
  });

  it('lista apenas os projetos do usuário (não os de outros)', async () => {
    const tokenA = await authToken('a@example.com');
    const tokenB = await authToken('b@example.com');
    await createProject(tokenA, 'Projeto de A');
    await createProject(tokenB, 'Projeto de B');

    const res = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('Projeto de A');
  });

  it('permite ao dono atualizar o projeto', async () => {
    const token = await authToken('dono2@example.com');
    const created = await createProject(token);
    const res = await request(app)
      .put(`/api/projects/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Projeto Renomeado' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Projeto Renomeado');
  });

  it('impede que outro usuário atualize o projeto', async () => {
    const tokenA = await authToken('dono3@example.com');
    const tokenB = await authToken('intruso@example.com');
    const created = await createProject(tokenA);
    const res = await request(app)
      .put(`/api/projects/${created.body.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Tentativa de invasão' });
    expect(res.status).toBe(403);
  });

  it('impede que outro usuário exclua o projeto', async () => {
    const tokenA = await authToken('dono4@example.com');
    const tokenB = await authToken('intruso2@example.com');
    const created = await createProject(tokenA);
    const res = await request(app)
      .delete(`/api/projects/${created.body.id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(res.status).toBe(403);
  });

  it('permite ao dono excluir o projeto', async () => {
    const token = await authToken('dono5@example.com');
    const created = await createProject(token);
    const res = await request(app)
      .delete(`/api/projects/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(204);

    const list = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${token}`);
    expect(list.body).toHaveLength(0);
  });
});
