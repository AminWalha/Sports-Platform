// Inscription
document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const email = document.getElementById('email').value;
    const phone = document.getElementById('phone').value;
    const password = document.getElementById('password').value;
    
    try {
        // 1. Créer utilisateur avec Supabase Auth
        const { data, error } = await supabase.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    username: username,
                    phone: phone
                },
                emailRedirectTo: window.location.origin + '/dashboard.html'
            }
        });
        
        if (error) throw error;
        
        // 2. Créer profil dans table users
        const { error: profileError } = await supabase
            .from('users')
            .insert([{
                id: data.user.id,
                username: username,
                email: email,
                phone: phone,
                phone_last_updated: new Date().toISOString(),
                is_banned: false,
                ban_until: null,
                created_at: new Date().toISOString()
            }]);
        
        if (profileError) throw profileError;
        
        showAlert('Inscription réussie! Vérifiez votre email pour confirmer votre compte.', 'success');
        setTimeout(() => window.location.href = 'login.html', 2000);
        
    } catch (error) {
        showAlert('Erreur: ' + error.message, 'danger');
    }
});

// Connexion
document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: password
        });
        
        if (error) throw error;
        
        // Vérifier si banni
        const { data: userData, error: userError } = await supabase
            .from('users')
            .select('is_banned, ban_until')
            .eq('id', data.user.id)
            .single();
        
        if (userError) throw userError;
        
        if (userData.is_banned && userData.ban_until && new Date(userData.ban_until) > new Date()) {
            await supabase.auth.signOut();
            showAlert('Votre compte est suspendu jusqu\'au ' + new Date(userData.ban_until).toLocaleDateString('fr-FR'), 'danger');
            return;
        }
        
        window.location.href = 'dashboard.html';
        
    } catch (error) {
        showAlert('Erreur: ' + error.message, 'danger');
    }
});

// Déconnexion
document.getElementById('logout-btn')?.addEventListener('click', async () => {
    await supabase.auth.signOut();
    window.location.href = 'index.html';
});

// Helper pour afficher alertes
function showAlert(message, type) {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show position-fixed`;
    alertDiv.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    alertDiv.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    document.body.appendChild(alertDiv);
    setTimeout(() => alertDiv.remove(), 5000);
}
