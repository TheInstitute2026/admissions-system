
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://vmasypspuyfjwsriznnb.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZtYXN5cHNwdXlmandzcml6bm5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg5MTE2NzcsImV4cCI6MjA4NDQ4NzY3N30.0zqB4kJTB_OINmKxdvMkHYiJlCiNHuomM60cUcG8meI'

if (!supabaseUrl || !supabaseAnonKey) {
    console.warn('Supabase credentials missing!')
}

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function checkSchema() {
    console.log('Checking applicants table schema...');

    // Try to select the specific column
    const { data: appData, error: appError } = await supabase
        .from('applicants')
        .select('work_experience')
        .limit(1);

    if (appError) {
        console.error('Error selecting work_experience:', appError.message);
    } else {
        console.log('Successfully selected work_experience column. Data:', appData);
    }
}

checkSchema();
