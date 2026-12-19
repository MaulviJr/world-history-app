import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(supabaseUrl, supabaseKey);


function fetch_entity(entity: string, id: string) {
  return supabase.from(entity).select('*').eq('id', id).single();
}

function fetch_entities() {
  return supabase.from('entities_full').select('*');
}

// i have to log fetch_entities for checking if it works, but i don't want to log it in production
if (import.meta.env.DEV) {
  fetch_entities().then((data) => console.log(data));
}