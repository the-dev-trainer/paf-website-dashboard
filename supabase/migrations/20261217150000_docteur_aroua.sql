    -- The dashboard shows the name stored in the database: Aroua is a doctor, not a
    -- coach. Her account, clients and consultations do not change. Safe to run again.
    update public.coaches set name = 'Docteur Aroua' where name = 'Coach Aroua';

    -- Same name in the activity already recorded.
    update public.activity_log set message = replace(message, 'Coach Aroua', 'Docteur Aroua')
    where message like '%Coach Aroua%';
