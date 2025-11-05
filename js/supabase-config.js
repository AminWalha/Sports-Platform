// Configuration Supabase (Créer compte gratuit sur https://supabase.com)
const SUPABASE_URL = 'https://vhzbsdjtdxymeibxvtdf.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZoemJzZGp0ZHh5bWVpYnh2dGRmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjIzNjM0NTYsImV4cCI6MjA3NzkzOTQ1Nn0.QkASyGzUTDyCGym_Ey7bosBMvGOcMzYHNZimVhqGPZw';

const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Helper functions
async function getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    return user;
}

async function checkAuth() {
    const user = await getCurrentUser();
    if (!user) {
        window.location.href = 'login.html';
        return null;
    }
    return user;
}
