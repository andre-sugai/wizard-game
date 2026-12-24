-- Multiplayer online rooms & seats for WIZARD 16-Bit
-- All access is routed exclusively through the `wizard-room` Edge Function
-- using the service role key so private player hands are never exposed directly.

CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (char_length(code) BETWEEN 4 AND 8),
  status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'playing', 'finished')),
  config jsonb NOT NULL,
  host_token text NOT NULL,
  state jsonb,
  version integer NOT NULL DEFAULT 1,
  trick_ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.room_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  seat_index integer NOT NULL CHECK (seat_index >= 0 AND seat_index <= 5),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 24),
  avatar_id text NOT NULL,
  is_bot boolean NOT NULL DEFAULT false,
  player_token text NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, seat_index),
  UNIQUE (room_id, player_token)
);

CREATE INDEX IF NOT EXISTS idx_rooms_code ON public.rooms(code);
CREATE INDEX IF NOT EXISTS idx_room_players_room_id ON public.room_players(room_id);

-- Strict RLS: no public anon/authenticated policies.
-- Only the server-side Edge Function (`service_role`) may read or mutate rooms.
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_players ENABLE ROW LEVEL SECURITY;
