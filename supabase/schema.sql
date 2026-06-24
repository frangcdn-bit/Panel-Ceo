-- ============================================================
-- PANEL CEO — ESQUEMA DE BASE DE DATOS (Supabase / Postgres)
-- ============================================================
-- Cómo usarlo:
-- 1. Entra en tu proyecto de Supabase → SQL Editor.
-- 2. Pega este archivo completo y dale a "Run".
-- 3. Eso crea las tablas, activa seguridad por fila (RLS) y
--    deja solo a usuarios autenticados leer y escribir.
-- ============================================================

-- Extensión para generar UUIDs
create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- TABLA: clientes
-- ------------------------------------------------------------
create table if not exists clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  ticket text,
  avatar text,
  fuente text not null,
  tipo_inbound text,
  setter text,
  closer text,
  facturado numeric not null default 0,
  recolectado numeric not null default 0,
  metodo_pago text,
  tipo_venta text default 'nuevo',
  fecha date not null default current_date,
  notas text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- TABLA: inversiones (publicidad)
-- ------------------------------------------------------------
create table if not exists inversiones (
  id uuid primary key default gen_random_uuid(),
  canal text not null,
  importe numeric not null default 0,
  fecha date not null default current_date,
  notas text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- TABLA: gastos operativos
-- ------------------------------------------------------------
create table if not exists gastos (
  id uuid primary key default gen_random_uuid(),
  concepto text not null,
  categoria text not null default 'otros',
  importe numeric not null default 0,
  fecha date not null default current_date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Trigger para mantener updated_at en clientes
-- ------------------------------------------------------------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_clientes_updated_at on clientes;
create trigger trg_clientes_updated_at
  before update on clientes
  for each row execute function set_updated_at();

-- ------------------------------------------------------------
-- SEGURIDAD: Row Level Security
-- Solo usuarios autenticados (login con email) pueden leer y
-- escribir. Esto cubre a CEO, COO y Mano Derecha, que entrarán
-- cada uno con su propia cuenta.
-- ------------------------------------------------------------
alter table clientes enable row level security;
alter table inversiones enable row level security;
alter table gastos enable row level security;

-- Lectura: cualquier usuario autenticado ve todo (panel compartido)
create policy "Usuarios autenticados leen clientes"
  on clientes for select
  to authenticated
  using (true);

create policy "Usuarios autenticados leen inversiones"
  on inversiones for select
  to authenticated
  using (true);

create policy "Usuarios autenticados leen gastos"
  on gastos for select
  to authenticated
  using (true);

-- Escritura: cualquier usuario autenticado puede insertar/editar/borrar
create policy "Usuarios autenticados insertan clientes"
  on clientes for insert
  to authenticated
  with check (true);

create policy "Usuarios autenticados editan clientes"
  on clientes for update
  to authenticated
  using (true);

create policy "Usuarios autenticados borran clientes"
  on clientes for delete
  to authenticated
  using (true);

create policy "Usuarios autenticados insertan inversiones"
  on inversiones for insert
  to authenticated
  with check (true);

create policy "Usuarios autenticados borran inversiones"
  on inversiones for delete
  to authenticated
  using (true);

create policy "Usuarios autenticados insertan gastos"
  on gastos for insert
  to authenticated
  with check (true);

create policy "Usuarios autenticados borran gastos"
  on gastos for delete
  to authenticated
  using (true);

-- ------------------------------------------------------------
-- REALTIME: para que CEO, COO y Mano Derecha veáis los cambios
-- al instante sin recargar la página
-- ------------------------------------------------------------
alter publication supabase_realtime add table clientes;
alter publication supabase_realtime add table inversiones;
alter publication supabase_realtime add table gastos;
