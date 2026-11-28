# Consignes pour les agents de code

Vérifie les affirmations, challenge les hypothèses et indique les limites observées. Privilégie un résultat reproductible à une estimation optimiste. Écris en français dans la documentation d’équipe.

1. Lis [le README](README.md) et [le produit](PRODUIT.md). Identifie la première tâche ouverte compatible avec la demande dans [le plan](IMPLEMENTATION_PLAN.md). Les consignes explicites de l’utilisateur définissent le travail de la session.
2. Pour le wallet et MCP, lis [l’architecture](ARCHITECTURE.md) et [les contrats](API_CONTRACTS.md). Un changement de schéma, d’état ou de limite doit mettre à jour les exemples et les appelants concernés.
3. Travaille sur TN10 pour le parcours hackathon. Utilise un signataire de test dédié. Les clés, seeds, codes de jumelage, jetons de session et données brutes des clients restent hors du dépôt, des prompts, des logs et des réponses MCP. Vérifie les fichiers à publier.
4. Fais les calculs en sompis entiers. Inclus les frais réseau dans le plafond. Le wallet authentifie le mandat, contrôle le destinataire, la ressource et la transaction finale avant signature. Le modèle choisit la tâche et les outils.
5. Préserve la cohérence des réservations après deux appels simultanés, une coupure ou un redémarrage. Teste le parcours nominal, le dépassement, la répétition d’une commande et l’état réseau inconnu.
6. Vérifie les versions du SDK et du protocole dans leur documentation avant intégration. Note dans [DEMARRAGE.md](DEMARRAGE.md) la commande, le réseau, la version et le résultat réellement observé. Identifie clairement simulation, lecture publique, paiement et livraison.
7. Coche un jalon après son test d’acceptation. Une restriction de covenant exige une preuve réseau de la règle testée. En fin de session, indique ce qui fonctionne, comment le reproduire et le prochain blocage.
