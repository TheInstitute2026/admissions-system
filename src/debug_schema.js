
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function debug() {
    console.log("Fetching one applicant...");
    const { data, error } = await supabase.from('applicants').select('*').limit(1);

    if (error) {
        console.error("Error:", error);
    } else {
        console.log("Data:", data);
        if (data.length > 0) {
            console.log("Keys:", Object.keys(data[0]));
        }
    }
}

debug();
