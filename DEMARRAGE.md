# Démarrage et preuves

## Vérification disponible depuis un clone neuf

Une connexion Internet et curl suffisent pour cette lecture publique.

```sh
curl -fsSL --max-time 15 https://api-tn10.kaspa.org/info/blockdag
```

Contrôle effectué le 28 novembre 2026 : le nœud interrogé via l’API a indiqué `networkName=kaspa-testnet-10` et `virtualDaaScore=635369596`. Le score évolue. Cette observation atteste uniquement la réponse de l’API.

## Premier essai de paiement à réaliser

1. Préparer un portefeuille jetable TN10 et l’alimenter en TKAS. Conserver sa clé hors du dépôt. [Procédure testnet](https://www.kaspa-402.org/get-started)
2. Choisir un marchand qui annonce bien TN10. Lire le devis du jour, l’adresse de règlement et le prix. [SDK et exemple de paiement exact](https://kaspa-x402.org/)
3. Vérifier que le solde couvre le prix et les frais et que le mandat autorise la ressource. Faire l’essai via le client compatible retenu par l’équipe.
4. Consigner version du client, commande expurgée, réseau, TXID, index de sortie, prix, frais, statut d’acceptation et contenu ou empreinte de la livraison. Garder une capture datée pour une répétition hors ligne.

**Passation initiale.** Le dépôt contient le contrat de travail et la lecture TN10 reproductible. Le prochain jalon est un achat accepté et livré par un marchand TN10 depuis le client du projet. Ajouter les commandes d’installation, de lancement et de test du wallet au moment où elles existent.
