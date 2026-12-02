-- Gamigo Arcade Hub — Optional Cloudflare D1 Persistence Schema
-- Run via:
--   npx wrangler d1 create gamigo-db
--   npx wrangler d1 execute gamigo-db --file=./db/schema.sql
-- Then bind "DB" (D1) and optional "AVATARS" (R2) inside wrangler.jsonc.

CREATE TABLE IF NOT EXISTS profiles (
  player_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL,
  avatar_url TEXT NOT NULL,
  color TEXT NOT NULL,
  theme TEXT NOT NULL DEFAULT 'obsidian',
  coins INTEGER NOT NULL DEFAULT 1250,
  xp INTEGER NOT NULL DEFAULT 0,
  equipped_frame TEXT NOT NULL DEFAULT 'default',
  unlocked_cosmetics TEXT NOT NULL DEFAULT '["frame:default"]',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS friends (
  user_id TEXT NOT NULL,
  friend_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, friend_id)
);

CREATE TABLE IF NOT EXISTS match_history (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  game_id TEXT NOT NULL,
  winner_ids TEXT NOT NULL,
  players_json TEXT NOT NULL,
  played_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  player_id TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
