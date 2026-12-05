// Edge Function save-bird: POST { bird } → the bird checked against the student's items and
// stored on their profile. Logic: _shared/bird.ts. Deploy with _shared/. Docs: docs/server.md.
import { saveBird } from '../_shared/bird.ts';
import { serveBirds } from '../_shared/supabase.ts';

Deno.serve((req) => serveBirds(req, (db, user, body) => saveBird(db, user, body)));
