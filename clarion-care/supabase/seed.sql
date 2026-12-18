-- Clarion Care demo scenario: Forth Valley Care, Margaret (82), at 1:35 PM today.
-- Matches src/lib/demo-seed.ts so local demo mode and Supabase tell the same story.
--
-- To sign in as the admin or as David, change the emails below to addresses you can receive,
-- then sign in at /admin/login or /family/login. claim_my_memberships() links the rows to your account.

do $$
declare
  org uuid := '0f0a0000-0000-4000-8000-000000000001';
  other_org uuid := '0f0a0000-0000-4000-8000-000000000002';
  m uuid := '0f0a0000-0000-4000-8000-0000000000a1';
  w uuid := '0f0a0000-0000-4000-8000-0000000000a2';
  j uuid := '0f0a0000-0000-4000-8000-0000000000a3';
  today date := (now() at time zone 'Europe/London')::date;
begin
  insert into public.organisations (id, name, type) values
    (org, 'Forth Valley Care', 'provider'),
    -- A second tenant, to show that RLS keeps organisations apart.
    (other_org, 'Clackmannanshire Council', 'council');

  insert into public.org_members (org_id, role, name, email) values
    (org, 'org_admin', 'Fiona Grant', 'fiona@forthvalleycare.example'),
    (org, 'coordinator', 'Ravi Shah', 'ravi@forthvalleycare.example'),
    (other_org, 'org_admin', 'Euan Reid', 'euan@clacks.example');

  insert into public.households
    (id, org_id, slug, tablet_token, display_name, age, display_mode, qr_active, accessibility_prefs,
     next_visit_label, next_visit_time, next_visit_note) values
    (m, org, 'margaret-demo', '8a6f3c1e-2b4d-4e5f-9a10-c1a210000001', 'Margaret', 82, 'good_day', true,
     '{"tremor_debounce": true, "one_handed_dock": "none", "voice_on": false}',
     'David', (today + time '18:00') at time zone 'Europe/London', 'Bringing fish and chips for tea'),
    (w, org, 'william-k7p2qd', '8a6f3c1e-2b4d-4e5f-9a10-c1a210000002', 'William', 88, 'good_day', true,
     '{"tremor_debounce": false, "one_handed_dock": "right", "voice_on": true}',
     'Aisha', (today + time '16:30') at time zone 'Europe/London', 'Tea-time visit'),
    (j, org, 'jean-m4w9tx', '8a6f3c1e-2b4d-4e5f-9a10-c1a210000003', 'Jean', 79, 'tough_day', false,
     '{"tremor_debounce": false, "one_handed_dock": "none", "voice_on": false}',
     'Tom', (today + time '19:00') at time zone 'Europe/London', 'Evening check-in'),
    ('0f0a0000-0000-4000-8000-0000000000a9', other_org, 'isla-x3k8vb', gen_random_uuid(), 'Isla', 90, 'good_day', true,
     default, null, null, null);

  insert into public.circle_members (id, household_id, name, relationship, calls_them, role, email, phone) values
    ('0f0a0000-0000-4000-8000-0000000000c1', m, 'David', 'Son', 'Mum', 'poa_admin', 'david@example.com', '07700 900123'),
    ('0f0a0000-0000-4000-8000-0000000000c2', m, 'Claire', 'Sister', 'Margaret', 'family', 'claire@example.com', '07700 900456'),
    ('0f0a0000-0000-4000-8000-0000000000c3', m, 'Sarah', 'Care Team', null, 'carer_qr', null, null),
    ('0f0a0000-0000-4000-8000-0000000000c4', w, 'Aisha', 'Care Team', null, 'carer_qr', null, null),
    ('0f0a0000-0000-4000-8000-0000000000c5', w, 'Morag', 'Daughter', 'Dad', 'poa_admin', 'morag@example.com', '07700 900789'),
    ('0f0a0000-0000-4000-8000-0000000000c6', j, 'Tom', 'Nephew', 'Auntie Jean', 'family', 'tom@example.com', null);

  -- Link "who's coming next" to the person, so their photo can show on the tablet.
  update public.households set next_visit_member_id = '0f0a0000-0000-4000-8000-0000000000c1' where id = m;
  update public.households set next_visit_member_id = '0f0a0000-0000-4000-8000-0000000000c4' where id = w;
  update public.households set next_visit_member_id = '0f0a0000-0000-4000-8000-0000000000c6' where id = j;

  insert into public.visit_logs (household_id, visitor_name, visitor_role, status_chips, note, logged_at, visitor_member_id) values
    (m, 'Sarah', 'Care Team', array['Meds Prompted', 'Drank Fluids'],
     'Morning tablets with toast. Listening to the radio.', (today + time '08:40') at time zone 'Europe/London',
     '0f0a0000-0000-4000-8000-0000000000c3'),
    (m, 'Sarah', 'Care Team', array['Meds Prompted', 'Ate Lunch', 'Drank Fluids', 'Low on Milk'],
     'Ate half her sandwich and drank a full mug of tea. Very settled today.', (today + time '13:15') at time zone 'Europe/London',
     '0f0a0000-0000-4000-8000-0000000000c3'),
    (w, 'Aisha', 'Care Team', array['Meds Prompted', 'Ate Lunch'],
     'Cheerful, did the crossword together.', (today + time '10:40') at time zone 'Europe/London',
     '0f0a0000-0000-4000-8000-0000000000c4');

  insert into public.emergency_sheets
    (household_id, baseline_summary, acute_alert, critical_meds, allergies, lpa_holder, gp_phone, agency_phone) values
    (m, 'Recognises family, walks with wheeled frame', 'Sudden disorientation + fall',
     '[{"name": "Apixaban 5mg", "note": "Blood Thinner — Head-Injury Alert"}, {"name": "Donepezil 10mg"}]',
     array['Penicillin'], 'David (Son)', '01786 000111', '01786 000222'),
    (w, 'Independent indoors, hard of hearing (left ear)', null, '[{"name": "Metformin 500mg"}]',
     '{}', 'Morag (Daughter)', '01786 000333', '01786 000222'),
    (j, 'Chats happily, needs reminders for meals', null, '[]', array['Latex'], null, '01786 000444', '01786 000222');
end $$;
