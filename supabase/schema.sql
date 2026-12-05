-- ============================================================================
-- KÓRTEX UCUENCA — Esquema PostgreSQL + Row Level Security (Supabase)
-- Multi-estudiante, Offline-First Sync y Plantillas Compartibles de Paralelo
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Perfiles de Estudiantes (vinculados a auth.users)
create table if not exists public.student_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null,
  faculty text not null default 'Facultad de Ciencias Químicas',
  career_id text not null default 'bioquimica-farmacia',
  current_cycle int not null default 1,
  chronotype text not null default 'intermedio' check (chronotype in ('matutino', 'intermedio', 'vespertino')),
  updated_at timestamptz not null default now()
);

alter table public.student_profiles enable row level security;

create policy "Estudiantes leen y editan solo su perfil"
  on public.student_profiles
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Estado Académico y Notas Privadas por Estudiante (Sincronización JSONB Offline-First)
create table if not exists public.student_academic_states (
  student_id uuid primary key references auth.users(id) on delete cascade,
  career_id text not null,
  enrolled_subjects jsonb not null default '[]'::jsonb,
  curriculum_history jsonb not null default '{}'::jsonb,
  custom_careers jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.student_academic_states enable row level security;

create policy "Notas estrictamente privadas por estudiante"
  on public.student_academic_states
  for all
  using (auth.uid() = student_id)
  with check (auth.uid() = student_id);

-- 3. Plantillas Compartibles de Paralelo / Cátedra (Efecto Red UCuenca)
-- Permite que un estudiante configure los 25+25 pts y sílabo de un docente
-- y genere un código corto para sus compañeros SIN exponer sus notas.
create table if not exists public.shared_course_templates (
  share_code text primary key,
  career_id text not null,
  subject_code text not null,
  subject_name text not null,
  professor_name text,
  parallel_label text,
  academic_period text not null default '2026-2027',
  aprov1_categories jsonb not null,
  aprov2_categories jsonb not null,
  syllabus_units jsonb not null default '[]'::jsonb,
  cognitive_profile text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.shared_course_templates enable row level security;

create policy "Cualquier estudiante puede consultar plantillas de paralelo"
  on public.shared_course_templates
  for select
  using (true);

create policy "Usuarios autenticados pueden publicar plantillas de paralelo"
  on public.shared_course_templates
  for insert
  with check (auth.role() = 'authenticated');
