// Charger groupes publics
async function loadPublicGroups() {
    try {
        const { data: groups, error } = await supabase
            .from('groups')
            .select(`
                *,
                creator:users!groups_creator_id_fkey(username),
                members:group_members(count)
            `)
            .eq('is_public', true)
            .gt('match_date', new Date().toISOString())
            .order('match_date', { ascending: true })
            .limit(20);
        
        if (error) throw error;
        
        const container = document.getElementById('public-groups');
        if (!container) return;
        
        container.innerHTML = groups.map(group => createGroupCard(group)).join('');
        
    } catch (error) {
        console.error('Erreur chargement groupes:', error);
    }
}

function createGroupCard(group) {
    const matchDate = new Date(group.match_date);
    const membersCount = group.members[0]?.count || 0;
    
    return `
        <div class="col-md-4 mb-4">
            <div class="card h-100 shadow-sm hover-card">
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start mb-2">
                        <h5 class="card-title mb-0">${group.name}</h5>
                        <span class="badge bg-primary">${group.sport}</span>
                    </div>
                    <p class="text-muted small mb-2">Par ${group.creator.username}</p>
                    
                    <div class="mb-3">
                        <p class="mb-1"><i class="bi bi-trophy"></i> <strong>Format:</strong> ${group.format}</p>
                        <p class="mb-1"><i class="bi bi-calendar"></i> <strong>Date:</strong> ${matchDate.toLocaleDateString('fr-FR', { 
                            day: '2-digit', 
                            month: 'short', 
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                        })}</p>
                        <p class="mb-1"><i class="bi bi-geo-alt"></i> <strong>Lieu:</strong> ${group.location}</p>
                        <p class="mb-1"><i class="bi bi-people"></i> <strong>Joueurs:</strong> ${membersCount}/${group.max_players}</p>
                    </div>
                    
                    <div class="d-flex gap-2">
                        <a href="group-details.html?id=${group.id}" class="btn btn-primary btn-sm flex-grow-1">
                            Voir détails
                        </a>
                        ${membersCount < group.max_players 
                            ? '<span class="badge bg-success align-self-center">Disponible</span>'
                            : '<span class="badge bg-danger align-self-center">Complet</span>'
                        }
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Créer un groupe
document.getElementById('create-group-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const user = await checkAuth();
    if (!user) return;
    
    const formData = {
        name: document.getElementById('name').value,
        sport: document.getElementById('sport').value,
        format: document.getElementById('format').value,
        is_public: document.getElementById('is-public').checked,
        location: document.getElementById('location').value,
        match_date: document.getElementById('match-date').value,
        max_players: parseInt(document.getElementById('max-players').value),
        description: document.getElementById('description').value,
        creator_id: user.id,
        created_at: new Date().toISOString()
    };
    
    // Calculer deadline (1h30 avant match)
    const matchDate = new Date(formData.match_date);
    const deadline = new Date(matchDate.getTime() - (90 * 60 * 1000));
    formData.confirmation_deadline = deadline.toISOString();
    
    try {
        // Créer groupe
        const { data: group, error: groupError } = await supabase
            .from('groups')
            .insert([formData])
            .select()
            .single();
        
        if (groupError) throw groupError;
        
        // Ajouter créateur comme membre
        const { error: memberError } = await supabase
            .from('group_members')
            .insert([{
                group_id: group.id,
                user_id: user.id,
                status: 'confirmed',
                role: 'moderator',
                confirmed_at: new Date().toISOString(),
                joined_at: new Date().toISOString()
            }]);
        
        if (memberError) throw memberError;
        
        showAlert('Groupe créé avec succès!', 'success');
        setTimeout(() => window.location.href = `group-details.html?id=${group.id}`, 1500);
        
    } catch (error) {
        showAlert('Erreur: ' + error.message, 'danger');
    }
});

// Rejoindre un groupe
async function joinGroup(groupId) {
    const user = await checkAuth();
    if (!user) return;
    
    try {
        const { error } = await supabase
            .from('group_members')
            .insert([{
                group_id: groupId,
                user_id: user.id,
                status: 'pending',
                joined_at: new Date().toISOString()
            }]);
        
        if (error) throw error;
        
        showAlert('Vous avez rejoint le groupe! N\'oubliez pas de confirmer votre présence.', 'success');
        setTimeout(() => location.reload(), 1500);
        
    } catch (error) {
        if (error.code === '23505') {
            showAlert('Vous êtes déjà membre de ce groupe.', 'warning');
        } else {
            showAlert('Erreur: ' + error.message, 'danger');
        }
    }
}

// Confirmer présence
async function confirmAttendance(groupId) {
    const user = await checkAuth();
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
        
        showAlert('Présence confirmée!', 'success');
        setTimeout(() => location.reload(), 1500);
        
    } catch (error) {
        showAlert('Erreur: ' + error.message, 'danger');
    }
}

// Initialiser au chargement
if (document.getElementById('public-groups')) {
    loadPublicGroups();
}
