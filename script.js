// NOTE IMPORTANTE : Base de votre URL PHP/API.
// Changez cette URL si votre projet n'est pas dans le répertoire 'mon_projet_notes'.
const API_BASE_URL = 'http://localhost/bulletin/api/calculer.php'; 

// Sélecteurs DOM
const notesContainer = document.getElementById('notes-container');
const ajouterMatiereBtn = document.getElementById('ajouter-matiere');
const calculerMoyenneBtn = document.getElementById('calculer-moyenne');
const exporterPdfBtn = document.getElementById('exporter-pdf');
const chargerHistoriqueBtn = document.getElementById('charger-historique');
const resultatsSection = document.getElementById('resultats');
const erreurMessage = document.getElementById('message-erreur');

// --- Fonctions de gestion de l'UI ---

const displayError = (message) => {
    erreurMessage.textContent = message;
    erreurMessage.style.display = 'block';
    resultatsSection.classList.add('hidden');
};

const hideError = () => {
    erreurMessage.textContent = '';
    erreurMessage.style.display = 'none';
};

const createNoteRow = (matiere = '', valeur = 10, coefficient = 1) => {
    const row = document.createElement('div');
    row.className = 'note-row';
    row.innerHTML = `
        <input type="text" placeholder="Matière" class="input-matiere" value="${matiere}">
        <input type="number" placeholder="Note" class="input-valeur" value="${valeur}" min="0" max="20" step="0.01">
        <input type="number" placeholder="Coeff." class="input-coefficient" value="${coefficient}" min="1" step="1">
        <button class="btn remove-btn" title="Supprimer la matière">X</button>
    `;
    
    row.querySelector('.remove-btn').addEventListener('click', () => {
        notesContainer.removeChild(row);
    });
    notesContainer.appendChild(row);
};

// Initialisation des notes de démonstration
document.addEventListener('DOMContentLoaded', () => {
    createNoteRow('Maths', 12.52, 3);
    createNoteRow('Physique', 14.0, 4);
    createNoteRow('Français', 10.5, 2);
    createNoteRow('Anglais', 11.0, 3);
    ajouterMatiereBtn.addEventListener('click', () => createNoteRow('', 10, 1));
});

// --- 1. Logique d'envoi et de réception (API) ---

const getNotesData = () => {
    const notes = [];
    const noteRows = notesContainer.querySelectorAll('.note-row');
    
    noteRows.forEach(row => {
        const matiere = row.querySelector('.input-matiere').value.trim();
        const valeur = parseFloat(row.querySelector('.input-valeur').value);
        const coefficient = parseInt(row.querySelector('.input-coefficient').value);
        
        if (matiere && !isNaN(valeur) && !isNaN(coefficient) && coefficient > 0) {
            notes.push({ matiere, valeur, coefficient });
        }
    });
    return notes;
};

calculerMoyenneBtn.addEventListener('click', async () => {
    hideError();
    const notes = getNotesData();
    const moyenneCible = parseFloat(document.getElementById('moyenne-cible').value);
    const seuil = parseFloat(document.getElementById('seuil-ajustement').value);
    
    if (notes.length === 0) {
        return displayError("Veuillez ajouter au moins une matière valide.");
    }

    try {
        // Envoi des données à l'API PHP
        const response = await fetch(API_BASE_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                notes, 
                moyenne_cible: moyenneCible, 
                seuil 
            }),
        });

        let data;
        try {
            data = await response.json();
        } catch (e) {
            console.error("Erreur de lecture de la réponse (non-JSON):", e);
            // Cela peut arriver si l'API PHP renvoie une erreur PHP non formatée
            return displayError(`Erreur: Le serveur n'a pas renvoyé de JSON valide. Statut: ${response.status}. Vérifiez le fichier calculer.php.`);
        }
        
        if (response.ok) { 
            displayResults(data);
        } else {
            // Le backend PHP renvoie les erreurs dans data.error
            displayError(data.error || `Erreur de traitement: ${response.status}`);
        }
    } catch (error) {
        console.error('Erreur réseau:', error);
        displayError("Erreur de connexion au serveur API. Vérifiez l'URL et le statut du backend (XAMPP/MAMP).");
    }
});

// --- Affichage des Résultats ---

const displayResults = (data) => {
    resultatsSection.classList.remove('hidden');
    
    // Utilisation des nouvelles clés et s'assurer que ce sont des nombres (ou 0)
    const ancienneMoyenne = (data.ancienne_moyenne || 0).toFixed(2);
    const nouvelleMoyenne = (data.nouvelle_moyenne || 0).toFixed(2);
    
    document.getElementById('ancienne-moyenne').textContent = ancienneMoyenne;
    document.getElementById('nouvelle-moyenne').textContent = nouvelleMoyenne;
    
    const tableBody = document.querySelector('#tableau-notes-modifiees tbody');
    tableBody.innerHTML = ''; 
    
    // Le PHP renvoie les notes sous la clé 'details'
    const details = data.details; 

    if (!details || details.length === 0) {
        return displayError("Erreur: Les données de notes détaillées sont manquantes ou vides.");
    }

    details.forEach(note => {
        const row = tableBody.insertRow();
        
        // Assurez-vous que les valeurs sont des nombres (ou 0 par défaut)
        const ancienneNote = parseFloat(note.ancienne_note) || 0;
        const nouvelleNote = parseFloat(note.nouvelle_note) || ancienneNote; 
        
        // Calcul de l'écart
        const ecart = (nouvelleNote - ancienneNote).toFixed(2);

        row.insertCell().textContent = note.matiere;
        row.insertCell().textContent = note.coefficient;
        row.insertCell().textContent = ancienneNote.toFixed(2);
        row.insertCell().innerHTML = `<strong>${nouvelleNote.toFixed(2)}</strong>`;
        row.insertCell().textContent = (parseFloat(ecart) > 0 ? `+${ecart}` : ecart);
        
        // Mise en évidence si la note a changé
        if (ancienneNote.toFixed(2) !== nouvelleNote.toFixed(2)) {
            row.style.backgroundColor = '#fff3cd'; 
        }
    });
};

// --- 2. Gestion de l'Historique (Simplifié pour PHP) ---

// NOTE: Ceci est un modèle. L'enregistrement de l'historique nécessite une base de données MySQL 
// et un fichier PHP dédié (ex: api/historique.php).

chargerHistoriqueBtn.addEventListener('click', async () => {
    // Si vous n'avez pas de BDD, ceci ne fera qu'afficher un message
    document.getElementById('historique-list').innerHTML = '<p class="error-message">L\'historique nécessite une base de données (MySQL) et un script PHP d\'API dédié.</p>';
    
    /* try {
        const response = await fetch(`${API_BASE_URL_HISTORIQUE}`); 
        // ... (Logique de gestion de la réponse)
    } catch (error) {
        console.error('Erreur lors du chargement de l\'historique:', error);
    }
    */
});

// --- 3. Exportation en PDF ---

exporterPdfBtn.addEventListener('click', () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    const ancienneMoyenne = document.getElementById('ancienne-moyenne').textContent;
    const nouvelleMoyenne = document.getElementById('nouvelle-moyenne').textContent;
    const date = new Date().toLocaleDateString();

    let y = 10;
    
    doc.setFontSize(16);
    doc.text(`Rapport d'Ajustement de Moyenne - ${date}`, 10, y);
    y += 10;
    doc.setFontSize(12);
    doc.text(`Ancienne Moyenne: ${ancienneMoyenne}`, 10, y);
    y += 7;
    doc.text(`Nouvelle Moyenne: ${nouvelleMoyenne}`, 10, y);
    y += 10;
    
    const tableHeader = ['Matière', 'Coeff.', 'Ancienne Note', 'Nouvelle Note', 'Écart'];
    const tableData = [];
    document.querySelectorAll('#tableau-notes-modifiees tbody tr').forEach(row => {
        const rowData = [];
        row.querySelectorAll('td').forEach(cell => rowData.push(cell.textContent.trim()));
        tableData.push(rowData);
    });

    let tableY = y + 5;
    doc.setFontSize(10);
    // Utilisation d'une méthode pour aligner les colonnes (plus simple que doc.autoTable pour un besoin basique)
    const colWidths = [40, 20, 30, 30, 20]; 
    let x = 10;
    tableHeader.forEach((header, index) => {
        doc.text(header, x, tableY);
        x += colWidths[index];
    });
    tableY += 5;
    doc.line(10, tableY, 200, tableY); 
    tableY += 3;

    tableData.forEach(row => {
        x = 10;
        row.forEach((cell, index) => {
            doc.text(cell, x, tableY);
            x += colWidths[index];
        });
        tableY += 5;
    });

    doc.save(`Rapport_Ajustement_Moyenne_${date}.pdf`);
});