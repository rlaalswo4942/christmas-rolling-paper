create table if not exists members (
  id uuid primary key default gen_random_uuid(), -- 로그인 표 노릇도 하므로 남에게 보내지 않는다
  name text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists letters (
  id serial primary key,
  member_id uuid not null references members (id),
  kind text not null,
  name text not null,
  message text not null,
  created_at timestamptz not null default now()
);
