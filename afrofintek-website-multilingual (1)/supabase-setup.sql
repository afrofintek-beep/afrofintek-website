-- =====================================================
-- AfroFinTek — Setup da tabela de contactos no Supabase
-- =====================================================
-- 1. Abre o teu projeto Supabase
-- 2. Vai a "SQL Editor" → "New query"
-- 3. Cola este script todo e clica "Run"
-- =====================================================

-- Criar a tabela contacts
CREATE TABLE IF NOT EXISTS public.contacts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Dados do contacto
  name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  organization  TEXT CHECK (char_length(organization) <= 160),
  email         TEXT NOT NULL CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  phone         TEXT CHECK (char_length(phone) <= 40),
  country       TEXT CHECK (char_length(country) <= 80),

  -- Tipo de interesse (limitado aos valores do formulário)
  interest_type TEXT NOT NULL CHECK (interest_type IN (
    'Investidor',
    'Governo / Instituição',
    'Parceiro',
    'Empresa',
    'Imprensa',
    'Outro'
  )),

  message       TEXT NOT NULL CHECK (char_length(message) BETWEEN 5 AND 5000),

  -- Metadata útil para análise
  user_agent    TEXT,
  referrer      TEXT,
  status        TEXT NOT NULL DEFAULT 'novo' CHECK (status IN ('novo', 'em_contacto', 'qualificado', 'fechado', 'spam'))
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS contacts_created_at_idx  ON public.contacts (created_at DESC);
CREATE INDEX IF NOT EXISTS contacts_interest_idx    ON public.contacts (interest_type);
CREATE INDEX IF NOT EXISTS contacts_status_idx      ON public.contacts (status);

-- =====================================================
-- Row Level Security (RLS)
-- =====================================================
-- Ativar RLS — sem isto qualquer pessoa com a anon key consegue ler tudo
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

-- Política: qualquer pessoa (anónimo) PODE INSERIR
CREATE POLICY "Anyone can submit contact form"
  ON public.contacts
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Política: NINGUÉM pode ler via API pública
-- (só tu vês os contactos no dashboard Supabase, ou com service_role key no backend)
-- Não criamos política de SELECT, logo nada é retornável.

-- =====================================================
-- Rate limiting opcional (proteção anti-spam adicional)
-- =====================================================
-- Bloquear mais de 5 submissões do mesmo email em 1 hora
CREATE OR REPLACE FUNCTION public.check_contact_rate_limit()
RETURNS TRIGGER AS $$
DECLARE
  recent_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO recent_count
  FROM public.contacts
  WHERE email = NEW.email
    AND created_at > now() - INTERVAL '1 hour';

  IF recent_count >= 5 THEN
    RAISE EXCEPTION 'Demasiadas submissões num curto período. Tenta novamente mais tarde.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER contacts_rate_limit_trigger
  BEFORE INSERT ON public.contacts
  FOR EACH ROW
  EXECUTE FUNCTION public.check_contact_rate_limit();

-- =====================================================
-- Pronto! Verificar que tudo correu bem:
-- =====================================================
-- SELECT count(*) FROM public.contacts; -- deve retornar 0
-- SELECT * FROM pg_policies WHERE tablename = 'contacts';
