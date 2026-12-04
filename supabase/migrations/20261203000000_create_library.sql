begin;

create table public.platforms (
  id bigint generated always as identity primary key,
  name text not null constraint platforms_name_not_blank check (btrim(name) <> ''),
  created_at timestamptz not null default now()
);

create unique index platforms_unique_name on public.platforms (lower(btrim(name)));

create table public.games (
  id bigint generated always as identity primary key,
  title text not null constraint games_title_not_blank check (btrim(title) <> ''),
  genre text not null constraint games_genre_not_blank check (btrim(genre) <> ''),
  platform_id bigint not null references public.platforms(id) on delete restrict,
  status text not null default 'Pendiente'
    constraint games_allowed_status check (status in ('Pendiente', 'Jugando', 'Terminado')),
  release_year integer,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index games_platform_id_idx on public.games (platform_id);

create function public.set_game_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger games_set_updated_at
before update on public.games
for each row execute function public.set_game_updated_at();

alter table public.platforms enable row level security;
alter table public.games enable row level security;

revoke all on table public.platforms, public.games from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.platforms, public.games to service_role;

revoke all on sequence public.platforms_id_seq, public.games_id_seq from public, anon, authenticated, service_role;
grant usage on sequence public.platforms_id_seq, public.games_id_seq to service_role;

revoke execute on function public.set_game_updated_at() from public, anon, authenticated;

commit;
