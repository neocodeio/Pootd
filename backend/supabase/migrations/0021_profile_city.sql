-- ============================================================================
-- Pootd — profile city
-- Run after 0020_profile_expertise.sql in the Supabase SQL Editor.
-- Safe to re-run.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Column
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists city text not null default '';

-- 0001_init.sql granted only the original profile columns, so every new column
-- needs its own grant or an update that sends it is rejected.
grant update (city) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Validation
-- ---------------------------------------------------------------------------

-- A free-text city label ("جدة", "الرياض", "Berlin"), 40 characters at most
-- after trimming. The frontend mirrors this in `normalizeCity` /
-- `MAX_CITY_LENGTH` (`frontend/src/lib/validation.ts`).
alter table public.profiles drop constraint if exists profiles_city_check;
alter table public.profiles
  add constraint profiles_city_check
  check (char_length(btrim(city)) <= 40);
