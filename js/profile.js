// ===== LOAD USER PROFILE =====

async function loadProfile() {
    const user = await checkAuth();
    if (!user) return;
    
    try {
        // Get user profile from database
        const { data: profile, error } = await supabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .single();
        
        if (error) throw error;
        
        // Display profile information
        document.getElementById('profile-username').textContent = profile.username;
        document.getElementById('profile-email').textContent = profile.email;
        document.getElementById('profile-phone').textContent = profile.phone;
        
        // Format member since date
        const memberSince = new Date(profile.created_at);
        document.getElementById('profile-since').textContent = memberSince.toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
        
        // Check if phone can be updated
        checkPhoneUpdateEligibility(profile.phone_last_updated);
        
        // Load statistics
        await loadUserStats(user.id);
        
        // Load upcoming matches
        await loadUpcomingMatches(user.id);
        
    } catch (error) {
        console.error('Error loading profile:', error);
        showAlert('Erreur lors du chargement du profil', 'danger');
    }
}

// ===== CHECK PHONE UPDATE ELIGIBILITY =====

function checkPhoneUpdateEligibility(lastUpdated) {
    const updateBtn = document.querySelector('[data-bs-target="#updatePhoneModal"]');
    if (!updateBtn) return;
    
    if (!lastUpdated) {
        updateBtn.disabled = false;
        return;
    }
    
    const lastUpdateDate = new Date(lastUpdated);
    const now = new Date();
    
    // Calculate months difference [web:103]
    const monthsDiff = (now.getFullYear() - lastUpdateDate.getFullYear()) * 12 
                      + now.getMonth() - lastUpdateDate.getMonth();
    
    if (monthsDiff < 1) {
        updateBtn.disabled = true;
        updateBtn.title = 'Vous pouvez modifier votre téléphone une fois par mois';
        
        // Show remaining days
        const daysRemaining = 30 - Math.floor((now - lastUpdateDate) / (1000 * 60 * 60 * 24));
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert alert-warning mt-3';
        alertDiv.innerHTML = `
            <i class="bi bi-info-circle"></i> 
            Vous pourrez modifier votre numéro dans <strong>${daysRemaining} jours</strong>
        `;
        document.querySelector('.card-body').appendChild(alertDiv);
    }
}

// ===== LOAD USER STATISTICS =====

async function loadUserStats(userId) {
    try {
        // Get all memberships
        const { data: memberships, error: memberError } = await supabase
            .from('group_members')
            .select('*, group:groups(match_date)')
            .eq('user_id', userId);
        
        if (memberError) throw memberError;
        
        // Get created groups
        const { data: createdGroups, error: groupError } = await supabase
            .from('groups')
            .select('id')
            .eq('creator_id', userId);
        
        if (groupError) throw groupError;
        
        // Calculate statistics
        const stats = {
            total: memberships.length,
            confirmed: memberships.filter(m => m.status === 'confirmed').length,
            pending: memberships.filter(m => m.status === 'pending').length,
            created: createdGroups.length
        };
        
        // Display statistics
        document.getElementById('stat-total').textContent = stats.total;
        document.getElementById('stat-confirmed').textContent = stats.confirmed;
        document.getElementById('stat-pending').textContent = stats.pending;
        document.getElementById('stat-created').textContent = stats.created;
        
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// ===== LOAD UPCOMING MATCHES =====

async function loadUpcomingMatches(userId) {
    try {
        const { data: memberships, error } = await supabase
            .from('group_members')
            .select(`
                *,
                group:groups(
                    id,
                    name,
                    sport,
                    match_date,
                    location,
                    format
                )
            `)
            .eq('user_id', userId)
            .order('joined_at', { ascending: false });
        
        if (error) throw error;
        
        // Filter only upcoming matches
        const now = new Date();
        const upcoming = memberships
            .filter(m => m.group && new Date(m.group.match_date) > now)
            .sort((a, b) => new Date(a.group.match_date) - new Date(b.group.match_date));
        
        const container = document.getElementById('upcoming-matches');
        
        if (upcoming.length === 0) {
            container.innerHTML = `
                <li class="list-group-item text-center text-muted py-4">
                    <i class="bi bi-calendar-x display-4"></i>
                    <p class="mt-2 mb-0">Aucun match à venir</p>
                    <a href="dashboard.html" class="btn btn-primary btn-sm mt-2">
                        Explorer les groupes
                    </a>
                </li>
            `;
            return;
        }
        
        container.innerHTML = upcoming.map(membership => {
            const group = membership.group;
            const matchDate = new Date(group.match_date);
            const statusClass = membership.status === 'confirmed' ? 'success' : 'warning';
            const statusIcon = membership.status === 'confirmed' ? 'check-circle-fill' : 'clock';
            
            return `
                <li class="list-group-item">
                    <div class="d-flex justify-content-between align-items-start">
                        <div class="flex-grow-1">
                            <h6 class="mb-1">
                                <a href="group-details.html?id=${group.id}" class="text-decoration-none">
                                    ${group.name}
                                </a>
                            </h6>
                            <p class="mb-1 text-muted small">
                                <i class="bi bi-trophy"></i> ${group.sport} (${group.format})
                            </p>
                            <p class="mb-1 text-muted small">
                                <i class="bi bi-calendar"></i> ${matchDate.toLocaleDateString('fr-FR', {
                                    weekday: 'long',
                                    day: 'numeric',
                                    month: 'long',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                })}
                            </p>
                            <p class="mb-0 text-muted small">
                                <i class="bi bi-geo-alt"></i> ${group.location}
                            </p>
                        </div>
                        <span class="badge bg-${statusClass}">
                            <i class="bi bi-${statusIcon}"></i> ${membership.status}
                        </span>
                    </div>
                    ${membership.status === 'pending' ? `
                        <button class="btn btn-success btn-sm mt-2 w-100" onclick="confirmFromProfile('${group.id}')">
                            <i class="bi bi-check-circle"></i> Confirmer ma présence
                        </button>
                    ` : ''}
                </li>
            `;
        }).join('');
        
    } catch (error) {
        console.error('Error loading upcoming matches:', error);
    }
}

// ===== CONFIRM ATTENDANCE FROM PROFILE =====

async function confirmFromProfile(groupId) {
    const user = await getCurrentUser();
    if (!user) return;
    
    try {
        const { error } = await supabase
            .from('group_members')
            .update({
                status: 'confirmed',
                confirmed_at: new Date().toISOString()
            })
            .eq('group_id', groupId)
            .eq('user_id', user.id);
        
        if (error) throw error;
        
        showAlert('Présence confirmée avec succès!', 'success');
        
        // Reload stats and matches
        await loadUserStats(user.id);
        await loadUpcomingMatches(user.id);
        
    } catch (error) {
        showAlert('Erreur: ' + error.message, 'danger');
    }
}

// ===== UPDATE PHONE NUMBER =====

document.getElementById('update-phone-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const user = await getCurrentUser();
    if (!user) return;
    
    const newPhone = document.getElementById('new-phone').value.trim();
    
    if (!newPhone) {
        showAlert('Veuillez entrer un numéro de téléphone valide', 'warning');
        return;
    }
    
    try {
        // Check if update is allowed (within 30 days) [web:98][web:105]
        const { data: currentProfile, error: fetchError } = await supabase
            .from('users')
            .select('phone_last_updated')
            .eq('id', user.id)
            .single();
        
        if (fetchError) throw fetchError;
        
        if (currentProfile.phone_last_updated) {
            const lastUpdate = new Date(currentProfile.phone_last_updated);
            const now = new Date();
            const daysDiff = Math.floor((now - lastUpdate) / (1000 * 60 * 60 * 24));
            
            if (daysDiff < 30) {
                showAlert(`Vous devez attendre ${30 - daysDiff} jours avant de pouvoir modifier votre numéro`, 'warning');
                return;
            }
        }
        
        // Update phone number
        const { error: updateError } = await supabase
            .from('users')
            .update({
                phone: newPhone,
                phone_last_updated: new Date().toISOString()
            })
            .eq('id', user.id);
        
        if (updateError) throw updateError;
        
        showAlert('Numéro de téléphone mis à jour avec succès!', 'success');
        
        // Close modal
        const modal = bootstrap.Modal.getInstance(document.getElementById('updatePhoneModal'));
        modal.hide();
        
        // Reload profile
        setTimeout(() => {
            location.reload();
        }, 1500);
        
    } catch (error) {
        showAlert('Erreur: ' + error.message, 'danger');
    }
});

// ===== LOAD ADDITIONAL USER ACTIVITIES =====

async function loadUserActivities(userId) {
    try {
        // Get recent messages count
        const { count: messagesCount, error: msgError } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', userId);
        
        if (msgError) throw msgError;
        
        // Get groups where user is moderator
        const { count: modCount, error: modError } = await supabase
            .from('group_members')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', userId)
            .eq('role', 'moderator');
        
        if (modError) throw modError;
        
        // Display additional stats if elements exist
        const messagesElement = document.getElementById('stat-messages');
        const modElement = document.getElementById('stat-moderator');
        
        if (messagesElement) messagesElement.textContent = messagesCount || 0;
        if (modElement) modElement.textContent = modCount || 0;
        
    } catch (error) {
        console.error('Error loading activities:', error);
    }
}

// ===== DELETE ACCOUNT (Optional) =====

async function deleteAccount() {
    const confirmed = confirm(
        'Êtes-vous sûr de vouloir supprimer votre compte?\n\n' +
        'Cette action est irréversible et supprimera:\n' +
        '- Votre profil\n' +
        '- Vos groupes créés\n' +
        '- Vos messages\n' +
        '- Toutes vos données'
    );
    
    if (!confirmed) return;
    
    const user = await getCurrentUser();
    if (!user) return;
    
    try {
        // Delete user data from database
        const { error: deleteError } = await supabase
            .from('users')
            .delete()
            .eq('id', user.id);
        
        if (deleteError) throw deleteError;
        
        // Sign out
        await supabase.auth.signOut();
        
        showAlert('Compte supprimé avec succès', 'info');
        
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 2000);
        
    } catch (error) {
        showAlert('Erreur lors de la suppression: ' + error.message, 'danger');
    }
}

// ===== HELPER FUNCTIONS =====

function showAlert(message, type) {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show position-fixed`;
    alertDiv.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    alertDiv.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    document.body.appendChild(alertDiv);
    
    setTimeout(() => {
        alertDiv.remove();
    }, 5000);
}

// ===== FORMAT RELATIVE TIME =====

function getRelativeTime(date) {
    const now = new Date();
    const diffMs = date - now;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    
    if (diffDays > 7) {
        return date.toLocaleDateString('fr-FR');
    } else if (diffDays > 1) {
        return `Dans ${diffDays} jours`;
    } else if (diffDays === 1) {
        return 'Demain';
    } else if (diffHours > 1) {
        return `Dans ${diffHours} heures`;
    } else if (diffMinutes > 0) {
        return `Dans ${diffMinutes} minutes`;
    } else {
        return 'Maintenant';
    }
}

// ===== EXPORT PROFILE DATA (GDPR Compliance) =====

async function exportProfileData() {
    const user = await getCurrentUser();
    if (!user) return;
    
    try {
        // Get all user data
        const { data: profile, error: profileError } = await supabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .single();
        
        const { data: groups, error: groupsError } = await supabase
            .from('groups')
            .select('*')
            .eq('creator_id', user.id);
        
        const { data: memberships, error: membershipsError } = await supabase
            .from('group_members')
            .select('*, group:groups(name)')
            .eq('user_id', user.id);
        
        const { data: messages, error: messagesError } = await supabase
            .from('messages')
            .select('*')
            .eq('user_id', user.id);
        
        if (profileError || groupsError || membershipsError || messagesError) {
            throw new Error('Erreur lors de l\'exportation des données');
        }
        
        // Create JSON file
        const exportData = {
            profile: profile,
            groups_created: groups,
            memberships: memberships,
            messages: messages,
            export_date: new Date().toISOString()
        };
        
        // Download as JSON file
        const dataStr = JSON.stringify(exportData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `sports-platform-data-${user.id}.json`;
        link.click();
        
        showAlert('Données exportées avec succès!', 'success');
        
    } catch (error) {
        showAlert('Erreur lors de l\'exportation: ' + error.message, 'danger');
    }
}

// ===== INITIALIZE PROFILE PAGE =====

if (window.location.pathname.includes('profile.html')) {
    loadProfile();
}
