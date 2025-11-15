<?php
// ... (En-têtes CORS inchangés) ...

function ajuster_note_deux_candidats($notes, $moyenne_cible, $seuil = 16.0) {
    if (!is_array($notes) || count($notes) < 2) {
        throw new Exception("Veuillez fournir au moins deux notes valides.");
    }

    $total_coefficients = 0.0;
    $total_actuel = 0.0;
    
    // 1. Initialisation et calculs de base
    foreach ($notes as &$note) {
        $note['valeur'] = (float)$note['valeur'];
        $note['coefficient'] = (float)$note['coefficient'];
        $total_coefficients += $note['coefficient'];
        $total_actuel += $note['valeur'] * $note['coefficient'];
        $note['ancienne_note'] = $note['valeur']; 
        $note['nouvelle_note'] = $note['valeur'];
    }
    unset($note);

    $moyenne_actuelle = $total_coefficients > 0 ? $total_actuel / $total_coefficients : 0.0;
    
    // --- VÉRIFICATIONS DES PLAFONDS GLOBAUX ---
    $ecart_moyen_demande = $moyenne_cible - $moyenne_actuelle;
    
    // 1. REFUS STRICT SI L'ÉCART DÉPASSE +0.5
    if ($ecart_moyen_demande > 0.5 + 0.0001) {
        throw new Exception("L'écart demandé (+" . round($ecart_moyen_demande, 2) . ") dépasse la limite stricte de +0.5 points sur la moyenne.");
    }
    
    // Si la cible était inférieure à l'ancienne moyenne (pas d'augmentation demandée)
    if ($ecart_moyen_demande <= 0.0001) {
        throw new Exception("La moyenne cible est déjà atteinte ou dépassée."); 
    }

    // Plafonnement de l'écart à +1.5 (gardé pour référence)
    $moyenne_cible_max_flexible = $moyenne_actuelle + 1.5;
    $moyenne_cible_effective = min($moyenne_cible, $moyenne_cible_max_flexible); 
    $delta_points_necessaire = ($moyenne_cible_effective - $moyenne_actuelle) * $total_coefficients;
    
    
    // 2. Identification des deux meilleurs candidats (faible coefficient)
    $candidats_modifiables = [];
    foreach ($notes as $index => $note) {
        if ($note['valeur'] < $seuil) {
            $candidats_modifiables[] = [
                'index' => $index,
                'coeff' => $note['coefficient'],
                'valeur' => $note['valeur']
            ];
        }
    }
    
    if (count($candidats_modifiables) < 2) {
        throw new Exception("Pas assez de notes modifiables pour ajuster deux candidats."); 
    }

    // Tri par coefficient croissant et sélection des 2 premiers
    usort($candidats_modifiables, function($a, $b) {
        return $a['coeff'] <=> $b['coeff'];
    });
    
    $candidat1 = $candidats_modifiables[0];
    $candidat2 = $candidats_modifiables[1];
    
    $index1 = $candidat1['index'];
    $index2 = $candidat2['index'];
    $coeff1 = $candidat1['coeff'];
    $coeff2 = $candidat2['coeff'];
    $valeur1 = $candidat1['valeur'];
    $valeur2 = $candidat2['valeur'];
    
    $total_coeff_cibles = $coeff1 + $coeff2;
    $max_augmentation_par_note = 1.5; // La contrainte de +1.5 par note
    
    // 3. Répartition initiale du Delta
    $points1_initiaux = $delta_points_necessaire * ($coeff1 / $total_coeff_cibles);
    $points2_initiaux = $delta_points_necessaire * ($coeff2 / $total_coeff_cibles);
    
    $nouvelle_valeur1 = $valeur1 + ($points1_initiaux / $coeff1);
    $nouvelle_valeur2 = $valeur2 + ($points2_initiaux / $coeff2);
    
    $delta_restant = 0.0;

    // --- 4. VÉRIFICATION ET RECYCLAGE (Itératif Simplifié) ---
    
    // Vérification Note 1
    $augmentation1 = $nouvelle_valeur1 - $valeur1;
    if ($augmentation1 > $max_augmentation_par_note + 0.0001 || $nouvelle_valeur1 > 20.0) {
        // Plafonner la note à la limite la plus basse (20 ou +1.5)
        $limite1 = min(20.0, $valeur1 + $max_augmentation_par_note);
        $points_perdus1 = ($nouvelle_valeur1 - $limite1) * $coeff1;
        $delta_restant += $points_perdus1;
        $nouvelle_valeur1 = $limite1;
    }

    // Vérification Note 2
    $augmentation2 = $nouvelle_valeur2 - $valeur2;
    if ($augmentation2 > $max_augmentation_par_note + 0.0001 || $nouvelle_valeur2 > 20.0) {
        $limite2 = min(20.0, $valeur2 + $max_augmentation_par_note);
        $points_perdus2 = ($nouvelle_valeur2 - $limite2) * $coeff2;
        $delta_restant += $points_perdus2;
        $nouvelle_valeur2 = $limite2;
    }
    
    // --- 5. TENTATIVE DE RÉINJECTION DU DELTA RESTANT (Le plus efficace) ---
    if ($delta_restant > 0.0001) {
        // Le delta restant doit être redistribué proportionnellement sur les notes qui n'ont pas encore atteint leur limite.
        $coeff_restant = 0.0;
        
        $note1_peut_monter = ($nouvelle_valeur1 < 20.0 && $nouvelle_valeur1 < $valeur1 + $max_augmentation_par_note);
        $note2_peut_monter = ($nouvelle_valeur2 < 20.0 && $nouvelle_valeur2 < $valeur2 + $max_augmentation_par_note);
        
        if ($note1_peut_monter) $coeff_restant += $coeff1;
        if ($note2_peut_monter) $coeff_restant += $coeff2;
        
        if ($coeff_restant > 0.0) {
             // Redistribution finale du Delta restant
            if ($note1_peut_monter) {
                $points_a_ajouter = $delta_restant * ($coeff1 / $coeff_restant);
                $nouvelle_valeur1 += ($points_a_ajouter / $coeff1);
            }
            if ($note2_peut_monter) {
                $points_a_ajouter = $delta_restant * ($coeff2 / $coeff_restant);
                $nouvelle_valeur2 += ($points_a_ajouter / $coeff2);
            }
        }
    }

    // --- 6. APPLICATION FINALE ---
    $notes[$index1]['nouvelle_note'] = round(min(20.0, $nouvelle_valeur1), 2);
    $notes[$index2]['nouvelle_note'] = round(min(20.0, $nouvelle_valeur2), 2);
    
    // Calcul de la nouvelle moyenne (basé sur les notes ajustées et arrondies)
    $total_nouvelle = 0.0;
    foreach ($notes as $note) {
        $total_nouvelle += $note['nouvelle_note'] * $note['coefficient'];
    }
    
    $nouvelle_moyenne = $total_coefficients > 0 ? $total_nouvelle / $total_coefficients : 0.0;

    return [
         "ancienne_moyenne" => round($moyenne_actuelle, 2),
         "nouvelle_moyenne" => round($nouvelle_moyenne, 2), // Afficher la moyenne réelle atteinte
         "moyenne_cible" => $moyenne_cible, 
         "details" => $notes 
    ];
}

// --- 2. GESTION DE LA REQUÊTE ---
try {
    // ... (Logique de lecture des données et de gestion des erreurs inchangée)
    $input = file_get_contents('php://input');
    if ($input === false || empty($input)) {
         throw new Exception("Aucune donnée reçue ou données vides.");
    }
    
    $data = json_decode($input, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        throw new Exception("Données JSON invalides : " . json_last_error_msg());
    }

    $notes_input = $data['notes'] ?? [];
    $moyenne_cible = $data['moyenne_cible'] ?? 0.0;
    $seuil = $data['seuil'] ?? 16.0; 
    
    $resultats = ajuster_note_deux_candidats($notes_input, (float)$moyenne_cible, (float)$seuil);

    echo json_encode($resultats);

} catch (Exception $e) {
    http_response_code(400); 
    echo json_encode(['error' => $e->getMessage()]);
}
?>