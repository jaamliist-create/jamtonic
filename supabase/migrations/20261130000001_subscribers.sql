-- Abonnés, annonces de concert et alertes du band.
--   * Le vote et la suggestion restent anonymes : un abonné n'est jamais relié à un participant.
--   * Aucun envoi au public sans le geste d'un membre.
--   * La liste des courriels n'est lisible que par le propriétaire technique.

-- ---------------------------------------------------------------- lieu : adresse
alter table public.concert_sessions
  add column address text check (address is null or char_length(address) <= 200);

-- La colonne s'ajoute en fin de liste : « create or replace » suffit.
create or replace view public.public_concerts
with (security_invoker = false) as
  select c.slug, c.name, c.venue, c.starts_on, c.starts_at, c.status, c.voting_open, c.address
  from public.concert_sessions c
  where c.listed and c.status in ('programmee', 'active');

-- Le type de retour change : la fonction est recréée, avec ses privilèges.
drop function public.public_get_session(text);
create function public.public_get_session(p_slug text)
returns table (
  slug text, name text, venue text, address text, starts_on date, starts_at time,
  status public.session_status, voting_open boolean, max_votes_per_participant integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.slug, c.name, c.venue, c.address, c.starts_on, c.starts_at,
         c.status, c.voting_open, c.max_votes_per_participant
  from public.concert_sessions c
  where c.slug = p_slug and c.status <> 'brouillon'
$$;
revoke execute on function public.public_get_session(text) from public, anon, authenticated;
grant execute on function public.public_get_session(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------- préférence d'alerte des membres
alter table public.profiles
  add column notify_suggestions boolean not null default true;
grant update (notify_suggestions) on public.profiles to authenticated;

-- ---------------------------------------------------------------- abonnés
create type public.subscriber_status as enum ('en_attente', 'confirme', 'desabonne');

create table public.subscribers (
  id uuid primary key default gen_random_uuid(),
  -- Toujours en minuscules, sans espaces : l'unicité ne dépend pas de la casse.
  email text not null unique
    check (email = lower(btrim(email)) and char_length(email) between 3 and 254 and position('@' in email) > 1),
  status public.subscriber_status not null default 'en_attente',
  source text not null check (source in ('accueil', 'soiree')),
  session_id uuid references public.concert_sessions (id) on delete set null,
  -- Preuve du consentement : le texte exact présenté et le moment.
  consent_text text not null check (char_length(consent_text) between 1 and 500),
  consent_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);
create index subscribers_status_idx on public.subscribers (status, created_at desc);

-- Une ligne par annonce reçue : personne ne reçoit deux fois le même concert.
create table public.concert_announcements (
  session_id uuid not null references public.concert_sessions (id) on delete cascade,
  subscriber_id uuid not null references public.subscribers (id) on delete cascade,
  sent_at timestamptz not null default now(),
  sent_by uuid references public.profiles (id) on delete set null,
  primary key (session_id, subscriber_id)
);
create index concert_announcements_subscriber_idx on public.concert_announcements (subscriber_id);

alter table public.subscribers enable row level security;
alter table public.concert_announcements enable row level security;

revoke all on public.subscribers, public.concert_announcements from anon, authenticated;
grant all on public.subscribers, public.concert_announcements to service_role;

-- Seul le propriétaire technique lit et efface les abonnés. Les autres membres
-- ne voient que des nombres (announcement_summary). Les annonces : serveur seulement.
grant select, delete on public.subscribers to authenticated;
create policy subscribers_select_owner on public.subscribers for select to authenticated
  using ((select public.is_owner()));
create policy subscribers_delete_owner on public.subscribers for delete to authenticated
  using ((select public.is_owner()));

-- ---------------------------------------------------------------- écritures publiques (service_role)
-- Abonnement. Résultats : pending (courriel de confirmation à envoyer) | already | invalid.
-- Le serveur répond la même chose au visiteur dans tous les cas.
create function public.subscribe_public(
  p_email text, p_source text, p_consent text, p_slug text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_source text := case when p_source = 'soiree' then 'soiree' else 'accueil' end;
  v_session uuid;
  v_sub public.subscribers;
begin
  if char_length(v_email) not between 3 and 254 or position('@' in v_email) < 2
     or char_length(coalesce(p_consent, '')) not between 1 and 500 then
    return jsonb_build_object('result', 'invalid');
  end if;

  -- Les demandes jamais confirmées ne sont pas gardées plus de 30 jours.
  delete from public.subscribers
   where status = 'en_attente' and consent_at < now() - interval '30 days' and email <> v_email;

  if p_slug is not null then
    select id into v_session from public.concert_sessions
     where slug = p_slug and status <> 'brouillon';
  end if;
  if v_session is null then
    v_source := 'accueil';
  end if;

  select * into v_sub from public.subscribers where email = v_email for update;

  if not found then
    insert into public.subscribers (email, source, session_id, consent_text)
    values (v_email, v_source, v_session, p_consent)
    returning * into v_sub;
    return jsonb_build_object('result', 'pending', 'id', v_sub.id);
  end if;

  if v_sub.status = 'confirme' then
    return jsonb_build_object('result', 'already');
  end if;

  -- En attente ou désabonné : nouveau consentement, nouvelle confirmation.
  update public.subscribers
     set status = 'en_attente', consent_text = p_consent, consent_at = now(),
         source = v_source, session_id = v_session,
         confirmed_at = null, unsubscribed_at = null
   where id = v_sub.id;
  return jsonb_build_object('result', 'pending', 'id', v_sub.id);
end $$;

-- Confirmation (depuis le lien signé). Résultats : confirmed | not_found.
-- Un désabonné ne redevient pas abonné avec un vieux lien : il doit se réinscrire.
create function public.confirm_subscriber(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.subscriber_status;
begin
  select status into v_status from public.subscribers where id = p_id for update;
  if not found or v_status = 'desabonne' then
    return 'not_found';
  end if;
  if v_status = 'en_attente' then
    update public.subscribers set status = 'confirme', confirmed_at = now() where id = p_id;
  end if;
  return 'confirmed';
end $$;

-- Désabonnement : effet immédiat. Résultats : unsubscribed | not_found.
create function public.unsubscribe_subscriber(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.subscribers
     set status = 'desabonne', unsubscribed_at = coalesce(unsubscribed_at, now())
   where id = p_id;
  if not found then
    return 'not_found';
  end if;
  return 'unsubscribed';
end $$;

-- Destinataires d'une annonce : confirmés, pas encore notifiés pour ce concert.
create function public.announcement_recipients(p_session uuid)
returns table (id uuid, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.email
  from public.subscribers s
  where s.status = 'confirme'
    and not exists (
      select 1 from public.concert_announcements a
       where a.session_id = p_session and a.subscriber_id = s.id
    )
  order by s.confirmed_at
$$;

-- Courriels des membres actifs qui veulent l'alerte de suggestion.
-- Le domaine interne des identifiants ne reçoit rien : il est écarté ici.
create function public.suggestion_alert_recipients(p_internal_domain text)
returns table (email text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.email::text
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.is_active and p.notify_suggestions
    and u.email is not null
    and u.email not like '%@' || p_internal_domain
$$;

-- ---------------------------------------------------------------- lecture membre : des nombres seulement
create function public.announcement_summary(p_session uuid)
returns table (confirmed bigint, pending bigint, sent bigint, last_sent_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_member() then
    raise exception 'Accès réservé aux membres' using errcode = '42501';
  end if;
  return query
  select
    (select count(*) from public.subscribers s where s.status = 'confirme'),
    (select count(*) from public.subscribers s
      where s.status = 'confirme'
        and not exists (
          select 1 from public.concert_announcements a
           where a.session_id = p_session and a.subscriber_id = s.id
        )),
    (select count(*) from public.concert_announcements a where a.session_id = p_session),
    (select max(a.sent_at) from public.concert_announcements a where a.session_id = p_session);
end $$;

-- ---------------------------------------------------------------- privilèges d'exécution
revoke execute on function
  public.subscribe_public(text, text, text, text),
  public.confirm_subscriber(uuid),
  public.unsubscribe_subscriber(uuid),
  public.announcement_recipients(uuid),
  public.suggestion_alert_recipients(text),
  public.announcement_summary(uuid)
  from public, anon, authenticated;

grant execute on function
  public.subscribe_public(text, text, text, text),
  public.confirm_subscriber(uuid),
  public.unsubscribe_subscriber(uuid),
  public.announcement_recipients(uuid),
  public.suggestion_alert_recipients(text),
  public.announcement_summary(uuid)
  to service_role;

grant execute on function public.announcement_summary(uuid) to authenticated;
