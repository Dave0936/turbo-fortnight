-- The owner can remove a client for good (src/worker/services/clients.ts). Who
-- they were is erased, and the row stays so their past visits still have one.
alter table clients add column if not exists removed_at timestamptz;

-- Two removed clients both have no mobile, so only the others need their own.
drop index if exists clients_mobile_uq;
create unique index if not exists clients_mobile_uq on clients (tenant_id, mobile) where removed_at is null;
