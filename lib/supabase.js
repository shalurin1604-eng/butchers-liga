import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://fprojvsnpoawwupjgocx.supabase.co';
const supabaseKey = 'sb_publishable_BkNbXrVXqChJztFjYx1MJQ_QXx9LAUe';

export const supabase = createClient(supabaseUrl, supabaseKey);
