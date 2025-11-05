let chatSubscription = null;

// Initialiser le chat
async function initChat(groupId) {
    const user = await checkAuth();
    if (!user) return;
    
    // Charger messages existants
    await loadMessages(groupId);
    
    // S'abonner aux nouveaux messages en temps réel
    chatSubscription = supabase
        .channel(`group-${groupId}`)
        .on('postgres_changes', {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `group_id=eq.${groupId}`
        }, (payload) => {
            displayMessage(payload.new);
        })
        .subscribe();
    
    // Gérer envoi de message
    document.getElementById('send-message-btn')?.addEventListener('click', () => sendMessage(groupId));
    document.getElementById('message-input')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessage(groupId);
    });
}

async function loadMessages(groupId) {
    try {
        const { data: messages, error } = await supabase
            .from('messages')
            .select(`
                *,
                author:users(username)
            `)
            .eq('group_id', groupId)
            .order('created_at', { ascending: true })
            .limit(100);
        
        if (error) throw error;
        
        const container = document.getElementById('chat-messages');
        if (!container) return;
        
        container.innerHTML = messages.map(msg => createMessageHTML(msg)).join('');
        scrollToBottom();
        
    } catch (error) {
        console.error('Erreur chargement messages:', error);
    }
}

async function sendMessage(groupId) {
    const input = document.getElementById('message-input');
    const content = input?.value.trim();
    
    if (!content) return;
    
    const user = await getCurrentUser();
    
    try {
        const { error } = await supabase
            .from('messages')
            .insert([{
                content: content,
                user_id: user.id,
                group_id: groupId,
                created_at: new Date().toISOString()
            }]);
        
        if (error) throw error;
        
        input.value = '';
        
    } catch (error) {
        showAlert('Erreur envoi message: ' + error.message, 'danger');
    }
}

function displayMessage(message) {
    const container = document.getElementById('chat-messages');
    if (!container) return;
    
    container.innerHTML += createMessageHTML(message);
    scrollToBottom();
}

function createMessageHTML(message) {
    const date = new Date(message.created_at);
    return `
        <div class="message mb-2 p-2 bg-light rounded">
            <strong>${message.author?.username || 'Utilisateur'}</strong>
            <small class="text-muted">${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small>
            <p class="mb-0">${message.content}</p>
        </div>
    `;
}

function scrollToBottom() {
    const container = document.getElementById('chat-messages');
    if (container) {
        container.scrollTop = container.scrollHeight;
    }
}

// Nettoyer à la fermeture
window.addEventListener('beforeunload', () => {
    if (chatSubscription) {
        supabase.removeChannel(chatSubscription);
    }
});
