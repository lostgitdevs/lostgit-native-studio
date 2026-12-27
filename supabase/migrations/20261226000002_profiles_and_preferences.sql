-- 002_profiles_and_preferences.sql
-- Table 01: profiles | Table 02: user_preferences

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE CHECK (char_length(username) BETWEEN 2 AND 48),
  full_name text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT '',
  avatar_path text NULL,
  bio text NOT NULL DEFAULT '' CHECK (char_length(bio) <= 500),
  designation text NOT NULL DEFAULT '' CHECK (char_length(designation) <= 120),
  website_url text NOT NULL DEFAULT '' CHECK (char_length(website_url) <= 255),
  github_url text NOT NULL DEFAULT '' CHECK (char_length(github_url) <= 255),
  linkedin_url text NOT NULL DEFAULT '' CHECK (char_length(linkedin_url) <= 255),
  country text NOT NULL DEFAULT '',
  timezone text NOT NULL DEFAULT 'UTC',
  preferred_language text NOT NULL DEFAULT 'en',
  onboarding_completed boolean NOT NULL DEFAULT false,
  last_seen_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT profiles_id_matches_user_id CHECK (id = user_id)
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.user_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  theme text NOT NULL DEFAULT 'dark' CHECK (theme IN ('light', 'dark', 'system')),
  language text NOT NULL DEFAULT 'en',
  editor_preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  notification_preferences jsonb NOT NULL DEFAULT '{"emailInvites": true, "buildAlerts": true}'::jsonb,
  motion_preferences jsonb NOT NULL DEFAULT '{"reducedMotion": false}'::jsonb,
  default_platform text NOT NULL DEFAULT 'both' CHECK (default_platform IN ('android', 'ios', 'both')),
  default_device text NOT NULL DEFAULT 'pixel-9',
  last_workspace_id uuid NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
