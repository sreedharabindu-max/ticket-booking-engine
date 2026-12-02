const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');

const router = express.Router();

function signToken(user) {
  const secret = process.env.JWT_SECRET || 'super_secret_jwt_key_2026';
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    secret,
    { expiresIn: '7d' }
  );
}

router.post('/signup', async (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email is required' });
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim();

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const { rows } = await pool.resilientQuery(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, created_at`,
      [trimmedName, normalizedEmail, passwordHash]
    );

    const user = rows[0];
    const token = signToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const { rows } = await pool.resilientQuery(
      `SELECT id, name, email, password_hash, created_at
       FROM users
       WHERE email = $1`,
      [normalizedEmail]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userRecord = rows[0];
    const isMatch = await bcrypt.compare(password, userRecord.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      created_at: userRecord.created_at,
    };
    const token = signToken(user);
    return res.status(200).json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/google', async (req, res) => {
  const { id_token, email, name } = req.body || {};

  let googleEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  let googleName = typeof name === 'string' ? name.trim() : '';

  try {
    // If an id_token is supplied, verify it via Google tokeninfo endpoint
    if (id_token && typeof id_token === 'string') {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(id_token)}`
      );
      if (!verifyRes.ok) {
        return res.status(401).json({ error: 'Invalid Google ID token' });
      }
      const tokenInfo = await verifyRes.json();
      if (process.env.GOOGLE_CLIENT_ID && tokenInfo.aud !== process.env.GOOGLE_CLIENT_ID) {
        return res.status(401).json({ error: 'Google token audience mismatch' });
      }
      googleEmail = String(tokenInfo.email || '').trim().toLowerCase();
      googleName = String(tokenInfo.name || googleEmail.split('@')[0] || 'Google User').trim();
    }

    if (!googleEmail || !googleEmail.includes('@')) {
      return res.status(400).json({ error: 'Valid Google email is required' });
    }
    if (!googleName) {
      googleName = googleEmail.split('@')[0];
    }

    const existing = await pool.resilientQuery(
      `SELECT id, name, email, created_at FROM users WHERE email = $1`,
      [googleEmail]
    );

    let user;
    if (existing.rows.length > 0) {
      user = existing.rows[0];
    } else {
      const placeholderHash = await bcrypt.hash(crypto.randomUUID(), 10);
      const inserted = await pool.resilientQuery(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, name, email, created_at`,
        [googleName.slice(0, 100), googleEmail, placeholderHash]
      );
      user = inserted.rows[0];
    }

    const token = signToken(user);
    return res.status(200).json({ token, user, provider: 'google' });
  } catch (err) {
    console.error('Google auth error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
