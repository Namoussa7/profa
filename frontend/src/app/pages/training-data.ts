/** Teacher coaching content. Text only on purpose: it loads fast on weak mobile networks. */

export interface Lesson{id:string;title:string;minutes:number;body:string[];todo:string}
export interface Module{id:string;title:string;summary:string;level:'Débutant'|'Tous niveaux'|'Confirmé';criterion:'pedagogy'|'punctuality'|'communication'|'progress'|null;lessons:Lesson[]}
export interface Resource{id:string;title:string;use:string;sections:{h:string;lines:string[]}[]}

export const MODULES:Module[]=[
 {id:'premier-cours',title:'Réussir le premier cours',level:'Débutant',criterion:null,
  summary:'Faire le point sur le niveau de l’élève et poser un objectif clair avec la famille dès la première heure.',
  lessons:[
   {id:'diagnostic',title:'Faire le point sur le niveau en 15 minutes',minutes:4,body:[
    'Le premier cours sert d’abord à savoir où en est l’élève. Demandez ses derniers devoirs corrigés et son bulletin : les annotations du professeur de classe en disent souvent plus que la note.',
    'Proposez ensuite trois ou quatre exercices courts, du plus simple au plus difficile, sur le chapitre en cours. Arrêtez-vous dès que l’élève bloque : c’est là que commence votre travail.',
    'Notez ce que l’élève sait faire seul, ce qu’il fait avec de l’aide, et ce qu’il ne sait pas encore faire. Ces trois colonnes serviront de base à vos séances.'],
    todo:'Préparez quatre exercices de difficulté croissante pour votre prochain nouvel élève.'},
   {id:'objectif',title:'Fixer un objectif avec la famille',minutes:3,body:[
    'À la fin du premier cours, prenez cinq minutes avec le parent. Résumez ce que vous avez observé en deux phrases simples, sans jargon.',
    'Proposez un objectif précis et daté : « passer de 8 à 11 en mathématiques au prochain trimestre » ou « maîtriser les fractions avant la composition ». Un objectif vague comme « progresser » ne permet pas à la famille de voir votre travail.',
    'Mettez-vous d’accord sur le rythme (nombre de séances par semaine) et sur la façon dont vous donnerez des nouvelles : un message WhatsApp après chaque cours suffit souvent.'],
    todo:'Écrivez l’objectif convenu dans la fiche de suivi de l’élève.'},
   {id:'seance',title:'Construire une séance d’une heure',minutes:3,body:[
    'Un découpage simple fonctionne pour la plupart des matières : 10 minutes pour revoir la séance précédente, 25 minutes pour la notion du jour, 20 minutes d’exercices faits par l’élève, 5 minutes de bilan.',
    'Pendant les exercices, laissez l’élève chercher. Votre rôle est de poser des questions, pas de donner la réponse.',
    'Terminez toujours par un petit travail à faire avant la prochaine séance, court et réaliste : deux exercices valent mieux qu’une page entière jamais faite.'],
    todo:'Utilisez le plan de séance d’une heure pour votre prochain cours.'}]},
 {id:'expliquer',title:'Expliquer clairement',level:'Tous niveaux',criterion:'pedagogy',
  summary:'Partir d’exemples concrets, vérifier la compréhension et corriger sans décourager.',
  lessons:[
   {id:'concret',title:'Partir d’un exemple de la vie courante',minutes:3,body:[
    'Une notion abstraite passe mieux quand elle s’appuie sur ce que l’élève connaît : les prix au marché pour les pourcentages, le partage d’un plat pour les fractions, le trajet en Sotrama pour la vitesse moyenne.',
    'Commencez par l’exemple, puis donnez la règle, puis revenez à un deuxième exemple différent. L’élève voit ainsi que la règle marche dans plusieurs cas.',
    'Évitez d’enchaîner plusieurs nouvelles notions dans la même séance. Une notion bien comprise vaut mieux que trois survolées.'],
    todo:'Trouvez un exemple de la vie quotidienne pour le prochain chapitre de votre élève.'},
   {id:'verifier',title:'Vérifier que l’élève a compris',minutes:3,body:[
    '« Tu as compris ? » obtient presque toujours « oui ». Demandez plutôt à l’élève de réexpliquer avec ses mots, ou de refaire un exercice semblable sans votre aide.',
    'Observez les hésitations : un élève qui recopie la méthode sans savoir pourquoi n’a pas encore compris.',
    'Si l’explication ne passe pas, changez d’approche plutôt que de répéter la même phrase plus lentement : un schéma, un autre exemple, ou partir de la réponse pour remonter.'],
    todo:'Lors du prochain cours, faites reformuler chaque notion par l’élève.'},
   {id:'erreurs',title:'Corriger sans décourager',minutes:3,body:[
    'Une erreur montre comment l’élève raisonne. Demandez-lui d’expliquer sa démarche avant de corriger : souvent il trouve lui-même où il s’est trompé.',
    'Commencez par ce qui est juste dans sa réponse, puis montrez l’étape qui pose problème. Évitez les comparaisons avec d’autres élèves ou avec ses frères et sœurs.',
    'Gardez une liste des erreurs qui reviennent. Elles indiquent les points à retravailler en priorité.'],
    todo:'Commencez une liste des erreurs fréquentes de chacun de vos élèves.'}]},
 {id:'examens',title:'Préparer au DEF et au BAC',level:'Tous niveaux',criterion:'progress',
  summary:'S’appuyer sur les sujets des années passées, apprendre à gérer le temps et planifier les révisions.',
  lessons:[
   {id:'annales',title:'Travailler avec les sujets des années passées',minutes:4,body:[
    'Les sujets des sessions précédentes montrent les types d’exercices qui reviennent. Classez-les par chapitre pour savoir ce qui tombe le plus souvent.',
    'Faites d’abord travailler l’élève chapitre par chapitre, avec les exercices tirés des sujets. Passez aux sujets complets seulement dans les dernières semaines.',
    'Corrigez avec le barème officiel quand vous l’avez : l’élève comprend ainsi où il perd des points (présentation, unités, justification).'],
    todo:'Rassemblez les sujets des trois dernières sessions dans votre matière.'},
   {id:'temps',title:'Apprendre à gérer le temps de l’épreuve',minutes:3,body:[
    'Beaucoup d’élèves perdent des points parce qu’ils n’ont pas fini. Faites au moins trois sujets complets en temps réel avant l’examen.',
    'Apprenez-leur à lire tout le sujet d’abord, à commencer par les exercices qu’ils maîtrisent, et à garder dix minutes pour se relire.',
    'Après chaque sujet blanc, regardez avec l’élève combien de temps il a passé sur chaque partie.'],
    todo:'Programmez un sujet blanc en temps réel avec chaque candidat.'},
   {id:'planning',title:'Un plan de révision sur huit semaines',minutes:3,body:[
    'Huit semaines avant l’examen, listez avec l’élève tous les chapitres et classez-les : acquis, fragile, pas compris.',
    'Semaines 1 à 5 : les chapitres fragiles et non compris, deux par semaine. Semaines 6 et 7 : sujets complets. Semaine 8 : révisions légères et confiance.',
    'Partagez ce plan avec les parents : ils peuvent suivre l’avancement à la maison.'],
    todo:'Remplissez le calendrier de révision avec votre candidat.'}]},
 {id:'suivi',title:'Suivre et montrer les progrès',level:'Tous niveaux',criterion:'progress',
  summary:'Tenir une fiche de suivi, faire un point régulier et rendre compte aux parents.',
  lessons:[
   {id:'fiche',title:'Tenir une fiche de suivi par élève',minutes:3,body:[
    'Après chaque séance, notez en trois lignes : ce qui a été travaillé, ce qui est acquis, ce qui reste à revoir.',
    'Ajoutez les notes de classe quand l’élève vous les montre. Vous verrez ainsi l’effet de vos cours sur plusieurs semaines.',
    'Cette fiche vous sert aussi à reprendre le fil rapidement si vous avez beaucoup d’élèves.'],
    todo:'Ouvrez une fiche de suivi pour chacun de vos élèves actuels.'},
   {id:'point',title:'Faire un petit point toutes les quatre séances',minutes:2,body:[
    'Toutes les quatre séances, proposez un petit test de dix minutes sur ce qui a été vu. Il ne sert pas à noter l’élève mais à vérifier ce qui tient dans le temps.',
    'Comparez avec le point de départ : l’élève voit qu’il avance, ce qui l’encourage.'],
    todo:'Préparez le premier petit test pour un de vos élèves.'},
   {id:'compte-rendu',title:'Rendre compte aux parents',minutes:3,body:[
    'Une fois par mois, envoyez aux parents un court message : ce qui a été fait, ce qui progresse, ce qui demande encore du travail, et ce que vous prévoyez.',
    'Restez factuel et positif, même quand les résultats tardent. Proposez une solution plutôt que de lister les problèmes.',
    'Les familles qui voient le travail renouvellent plus souvent les cours et laissent de meilleurs avis.'],
    todo:'Envoyez un compte rendu mensuel en utilisant le modèle fourni.'}]},
 {id:'familles',title:'Communiquer avec les familles',level:'Débutant',criterion:'communication',
  summary:'Donner des nouvelles, parler des difficultés et garder une relation de confiance.',
  lessons:[
   {id:'apres-cours',title:'Un message après chaque cours',minutes:2,body:[
    'Deux phrases suffisent : « Aujourd’hui nous avons revu les équations. Awa a bien compris la méthode, il reste à s’entraîner sur les problèmes. »',
    'Envoyez-le le jour même, par la messagerie KalanLink ou WhatsApp selon ce que préfère la famille.'],
    todo:'Envoyez un message à la famille après votre prochain cours.'},
   {id:'difficultes',title:'Parler d’une difficulté',minutes:3,body:[
    'Si l’élève ne fait pas ses devoirs, arrive fatigué ou ne progresse pas, prévenez la famille tôt, avant que la situation ne s’installe.',
    'Décrivez ce que vous observez sans juger l’enfant, puis proposez une solution concrète : changer d’horaire, réduire les devoirs, revoir l’objectif.',
    'Restez joignable, mais fixez vos horaires de réponse pour ne pas être sollicité à toute heure.'],
    todo:'Repérez un élève pour qui une discussion avec la famille serait utile.'}]},
 {id:'ponctualite',title:'Organisation et ponctualité',level:'Débutant',criterion:'punctuality',
  summary:'Planifier ses trajets, prévenir en cas de retard et gérer les annulations.',
  lessons:[
   {id:'trajets',title:'Organiser sa semaine et ses trajets',minutes:3,body:[
    'Regroupez vos élèves par quartier pour limiter les déplacements. Prévoyez une marge de 20 minutes aux heures de pointe et en saison des pluies.',
    'Gardez votre calendrier KalanLink à jour : les familles ne peuvent réserver que les créneaux où vous êtes vraiment libre.'],
    todo:'Mettez à jour vos disponibilités dans votre profil.'},
   {id:'prevenir',title:'Prévenir à temps',minutes:2,body:[
    'Un retard annoncé à l’avance est presque toujours accepté. Un retard non annoncé abîme la confiance, même s’il est court.',
    'Si vous devez annuler, prévenez au moins deux heures avant et proposez tout de suite un autre créneau.'],
    todo:'Enregistrez le numéro de chaque famille pour pouvoir prévenir rapidement.'}]},
 {id:'distance',title:'Cours en ligne avec une connexion faible',level:'Confirmé',criterion:null,
  summary:'Donner un cours à distance qui fonctionne même avec peu de réseau et peu de données.',
  lessons:[
   {id:'peu-de-donnees',title:'Choisir le bon outil',minutes:3,body:[
    'La vidéo consomme beaucoup de données et coupe souvent. Un appel audio accompagné de photos des exercices fonctionne mieux sur un réseau faible.',
    'Envoyez les exercices la veille, en photo ou en document léger, pour que l’élève les télécharge quand il a du réseau.',
    'Pendant le cours, demandez à l’élève de photographier son brouillon pour que vous suiviez son raisonnement.'],
    todo:'Préparez les exercices de votre prochain cours en ligne et envoyez-les la veille.'},
   {id:'coupures',title:'Prévoir les coupures',minutes:2,body:[
    'Convenez à l’avance de ce que l’élève fait si la connexion coupe : continuer l’exercice en cours et rappeler dans cinq minutes.',
    'Gardez des messages vocaux courts pour les explications importantes : l’élève peut les réécouter plus tard.'],
    todo:'Expliquez la règle « en cas de coupure » à vos élèves en ligne.'}]},
];

export const RESOURCES:Resource[]=[
 {id:'plan-seance',title:'Plan de séance d’une heure',use:'À remplir avant chaque cours',sections:[
  {h:'Informations',lines:['Élève :','Date :','Niveau et matière :','Objectif de la séance :']},
  {h:'Déroulé',lines:['0–10 min · Rappel de la séance précédente :','10–35 min · Notion du jour :','35–55 min · Exercices faits par l’élève :','55–60 min · Bilan et travail à faire :']},
  {h:'Après la séance',lines:['Ce qui est acquis :','Ce qui reste à revoir :','Message envoyé à la famille : oui / non']}]},
 {id:'fiche-suivi',title:'Fiche de suivi de l’élève',use:'Une fiche par élève, complétée après chaque séance',sections:[
  {h:'Élève',lines:['Nom :','Classe :','Établissement :','Objectif convenu avec la famille :','Date de l’objectif :']},
  {h:'Point de départ',lines:['Ce qu’il sait faire seul :','Ce qu’il fait avec de l’aide :','Ce qu’il ne sait pas encore faire :']},
  {h:'Séances',lines:['Date · Travaillé · Acquis · À revoir','Date · Travaillé · Acquis · À revoir','Date · Travaillé · Acquis · À revoir','Date · Travaillé · Acquis · À revoir']},
  {h:'Notes de classe',lines:['Date · Matière · Note','Date · Matière · Note']}]},
 {id:'compte-rendu',title:'Modèle de compte rendu aux parents',use:'À envoyer une fois par mois',sections:[
  {h:'Message',lines:['Bonjour [nom du parent],','Ce mois-ci, nous avons travaillé : [chapitres].','[Prénom] progresse sur : [points positifs].','Il faut encore travailler : [points à revoir].','Le mois prochain, je prévois : [programme].','Je reste disponible pour en parler. [Votre nom]']}]},
 {id:'diagnostic',title:'Grille de diagnostic du premier cours',use:'Pour le premier cours avec un nouvel élève',sections:[
  {h:'Documents consultés',lines:['Dernier bulletin : oui / non','Devoirs corrigés : oui / non','Cahier de cours : oui / non']},
  {h:'Exercices proposés',lines:['Exercice 1 (facile) · réussi / avec aide / non','Exercice 2 · réussi / avec aide / non','Exercice 3 · réussi / avec aide / non','Exercice 4 (difficile) · réussi / avec aide / non']},
  {h:'Conclusion',lines:['Point fort :','Difficulté principale :','Objectif proposé à la famille :','Rythme convenu :']}]},
 {id:'revision',title:'Calendrier de révision DEF / BAC sur 8 semaines',use:'À remplir avec le candidat, copie pour les parents',sections:[
  {h:'Chapitres',lines:['Acquis :','Fragiles :','Pas compris :']},
  {h:'Programme',lines:['Semaine 1 :','Semaine 2 :','Semaine 3 :','Semaine 4 :','Semaine 5 :','Semaine 6 · sujet complet n°1 :','Semaine 7 · sujets complets n°2 et 3 :','Semaine 8 · révisions légères :']}]},
];

export const CRITERION_LABEL:{[k:string]:string}={pedagogy:'Clarté des explications',punctuality:'Ponctualité',communication:'Communication avec la famille',progress:'Progrès de l’élève'};
