-- KlinikFlow: 2-minute default room changeover
--
-- Aligns the database's no-prediction slot fallback with QUEUE_CHANGEOVER_MINUTES=2
-- (5 consultation fallback minutes + 2 room-changeover minutes = 7 minutes).

create or replace function private.fallback_minutes()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 7;
$$;
