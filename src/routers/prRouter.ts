import crypto from 'node:crypto';
import express from 'express';
import { waitUntil } from '@vercel/functions';
import { Octokit } from 'octokit';
import { handlePRWebhook } from '../pr_analyzer/handler.js';
import { getUsersCollection } from '../auth/users.js';
import { cacheDelete, cacheGet, cacheSet } from '../utils/redis.js';
import { requireUser } from '../utils/middlewares.js';
import { getUserIdFromToken } from '../auth/jwt.js';

const ANALYZED_ACTIONS = ['opened', 'reopened', 'synchronize'];

const router = express.Router();

export function parseRepoString(raw: unknown) {
  if (typeof raw !== 'string') return null;
  const parts = raw
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '')
    .replace(/\/+$/, '')
    .split('/');
  const valid = (p: string) =>
    /^[A-Za-z0-9_.-]+$/.test(p) && p !== '.' && p !== '..';
  if (parts.length !== 2 || !parts.every(valid)) return null;
  return {
    owner: parts[0],
    repo: parts[1],
    fullName: `${parts[0]}/${parts[1]}`,
  };
}

export function isValidSignature(
  body: Buffer,
  signature: string,
  secret: string,
) {
  const expected = Buffer.from(
    `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`,
  );
  const given = Buffer.from(signature);
  return (
    given.length === expected.length &&
    crypto.timingSafeEqual(given, expected)
  );
}

async function findUser(userId: string) {
  const users = await getUsersCollection();
  return { users, record: await users.findOne({ _id: userId }) };
}

async function findHook(
  octo: Octokit,
  owner: string,
  repo: string,
  hookId?: number,
) {
  const hooks = await octo.request('GET /repos/{owner}/{repo}/hooks', {
    owner,
    repo,
    per_page: 100,
  });
  return hooks.data.find(
    (h: { id: number; config?: { url?: string } }) =>
      h.id === hookId || h.config?.url === process.env.WEBHOOK_URL,
  );
}

router.post('/connect', requireUser, async (req, res) => {
  const target = parseRepoString(req.body?.repo);
  if (!target)
    return res
      .status(400)
      .json({ error: 'Invalid repo format. Expected owner/repo' });

  const { users, record } = await findUser(req.userId!);
  const token = record?.oauth?.github?.githubAccessToken;
  if (!token)
    return res.status(400).json({ error: 'GitHub is not connected' });

  const url = process.env.WEBHOOK_URL;
  const secret = process.env.WEBHOOK_SECRET;
  if (!url || !secret)
    return res
      .status(503)
      .json({ error: 'Webhooks are not configured on the server' });

  const { owner, repo, fullName } = target;
  const octo = new Octokit({ auth: token });
  const config = { url, secret, content_type: 'json' };
  let webhookId: number;

  try {
    const existing = await findHook(octo, owner, repo);
    if (existing) {
      await octo.request('PATCH /repos/{owner}/{repo}/hooks/{hook_id}', {
        owner,
        repo,
        hook_id: existing.id,
        config,
        events: ['pull_request'],
        active: true,
      });
      webhookId = existing.id;
    } else {
      const created = await octo.request(
        'POST /repos/{owner}/{repo}/hooks',
        {
          owner,
          repo,
          config,
          events: ['pull_request'],
        },
      );
      webhookId = created.data.id;
    }
  } catch (err: any) {
    console.error('Webhook setup failed:', fullName, err?.message);
    return res
      .status(502)
      .json({
        error:
          'GitHub rejected the webhook. Check your access to this repository.',
      });
  }

  await users.updateOne(
    { _id: req.userId! },
    {
      $set: { prAnalyzer: { connected: true, repo: fullName, webhookId } },
    },
  );
  res.json({ message: 'Repository connected.', webhookId });
});

router.post('/disconnect', requireUser, async (req, res) => {
  const { users, record } = await findUser(req.userId!);
  const token = record?.oauth?.github?.githubAccessToken;
  if (!token)
    return res.status(400).json({ error: 'GitHub is not connected' });

  const target = parseRepoString(
    record?.prAnalyzer?.repo ?? req.body?.repo,
  );
  if (!target) return res.status(400).json({ error: 'Repo is required' });

  const { owner, repo } = target;
  const octo = new Octokit({ auth: token });
  try {
    const hook = await findHook(
      octo,
      owner,
      repo,
      record?.prAnalyzer?.webhookId,
    );
    if (hook) {
      await octo.request('DELETE /repos/{owner}/{repo}/hooks/{hook_id}', {
        owner,
        repo,
        hook_id: hook.id,
      });
    }
  } catch (err: any) {
    console.error('Failed to delete webhook:', err?.message);
  }

  await users.updateOne(
    { _id: req.userId! },
    { $unset: { prAnalyzer: '' } },
  );
  await cacheDelete(`repos:${req.userId}`);
  res.json({ message: 'Repository disconnected.' });
});

router.get('/status', async (req, res) => {
  const userId =
    req.headers.authorization &&
    getUserIdFromToken(req.headers.authorization);
  if (!userId) return res.json({ connected: false, repo: '' });

  const { record } = await findUser(userId);
  res.json({
    connected: record?.prAnalyzer?.connected || false,
    repo: record?.prAnalyzer?.repo || '',
  });
});

router.get('/fetch/:repo', requireUser, async (req, res) => {
  const target = parseRepoString(req.params.repo);
  if (!target) return res.status(400).json({ error: 'Repo is required' });

  // Use the caller's own token so people only see repositories they can already access.
  const { record } = await findUser(req.userId!);
  const token = record?.oauth?.github?.githubAccessToken;
  if (!token)
    return res.status(400).json({ error: 'GitHub is not connected' });

  const cacheKey = `prs:${req.userId}:${target.fullName}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.json(cached);

  try {
    const prs = await new Octokit({ auth: token }).request(
      'GET /repos/{owner}/{repo}/pulls',
      {
        owner: target.owner,
        repo: target.repo,
        state: 'open',
      },
    );
    const response = { prs: prs.data };
    await cacheSet(cacheKey, response, 180);
    res.json(response);
  } catch (err: any) {
    console.error('Failed to fetch pull requests:', err?.message);
    res.status(502).json({ error: 'Failed to fetch pull requests' });
  }
});

router.get('/repos', requireUser, async (req, res) => {
  const { record } = await findUser(req.userId!);
  const token = record?.oauth?.github?.githubAccessToken;
  if (!token)
    return res.status(400).json({ error: 'GitHub is not connected' });

  const cacheKey = `repos:${req.userId}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return res.json(cached);

  try {
    const repos = await new Octokit({ auth: token }).request(
      'GET /user/repos',
      {
        per_page: 100,
        sort: 'updated',
      },
    );
    const response = { repos: repos.data, userId: record.oauth.github.id };
    await cacheSet(cacheKey, response, 180);
    res.json(response);
  } catch (err: any) {
    console.error('Failed to list repos:', err?.message);
    res
      .status(502)
      .json({
        error:
          'Failed to load repositories. Try signing in with GitHub again.',
      });
  }
});

router.post('/webhook', (req, res) => {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret)
    return res.status(503).send('Webhook secret is not configured.');
  if (
    !req.rawBody ||
    !isValidSignature(
      req.rawBody,
      req.get('x-hub-signature-256') ?? '',
      secret,
    )
  ) {
    return res.status(401).send('Invalid signature.');
  }
  if (req.get('x-github-event') === 'ping')
    return res.status(200).send('pong');

  const { action, pull_request: pr } = req.body ?? {};
  if (!pr) return res.status(400).send('No pull request data found.');
  if (pr.state !== 'open' || !ANALYZED_ACTIONS.includes(action)) {
    return res.status(200).send('No action taken.');
  }

  // Keeps the function alive after the response so the analysis can finish.
  waitUntil(
    handlePRWebhook(pr).catch((error) =>
      console.error('Error handling PR webhook:', error),
    ),
  );
  res.status(202).send('PR received.');
});

export default router;
