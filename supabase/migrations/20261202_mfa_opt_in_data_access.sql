-- A verified MFA factor requires an aal2 session for private Tile data.
-- Users without a verified factor can continue with aal1.
drop policy if exists "MFA protects Tile backups" on public.tile_backups;
create policy "MFA protects Tile backups" on public.tile_backups
as restrictive for all to authenticated
using (
  array[(select auth.jwt()->>'aal')] <@ (
    select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
    from auth.mfa_factors
    where user_id = (select auth.uid()) and status = 'verified'
  )
)
with check (
  array[(select auth.jwt()->>'aal')] <@ (
    select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
    from auth.mfa_factors
    where user_id = (select auth.uid()) and status = 'verified'
  )
);

drop policy if exists "MFA protects timetable shares" on public.tile_timetable_shares;
create policy "MFA protects timetable shares" on public.tile_timetable_shares
as restrictive for all to authenticated
using (
  array[(select auth.jwt()->>'aal')] <@ (
    select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
    from auth.mfa_factors
    where user_id = (select auth.uid()) and status = 'verified'
  )
)
with check (
  array[(select auth.jwt()->>'aal')] <@ (
    select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
    from auth.mfa_factors
    where user_id = (select auth.uid()) and status = 'verified'
  )
);
