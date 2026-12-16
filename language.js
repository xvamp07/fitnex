(()=>{
const lang=Number(state.settings.lang||0);if(!lang)return;
document.documentElement.lang=lang===1?'en':'fr';
const table=`Sono facoltativi. La dashboard funziona anche senza obiettivi numerici.|Targets are optional.|Les objectifs sont facultatifs.
Usa FITNEX come preferisci.|Customise Fitnex.|Personnalise Fitnex.
Scuro o chiaro|Dark or light|Sombre ou clair
Privacy & backup|Privacy and backup|Confidentialité et sauvegarde
Nessun obiettivo|No target|Aucun objectif
Velocità media|Average speed|Vitesse moyenne
Registra|Log|Enregistrer
Personalizzabili per ogni giorno della settimana|Customise each day of the week|Personnalise chaque jour de la semaine
Seleziona una scheda per vedere gli esercizi|Choose a plan to see its exercises|Choisis un programme pour voir les exercices
Crea una scheda per organizzare i tuoi allenamenti.|Create a plan to organise your workouts.|Crée un programme pour organiser tes séances.
Scrivi squat…|Type squat…|Saisis squat…
Es. squat|E.g. squat|Ex. squat
Note|Notes|Notes
Salva attività|Save activity|Enregistrer
Usa il cronometro o inserisci la durata. Aggiungi i km percorsi per calcolare la media.|Use the timer or enter the duration. Add distance in km to calculate your average.|Utilise le chrono ou saisis la durée et la distance en km pour calculer la moyenne.
Puoi modificare la durata prima di salvare.|You can edit the duration before saving.|Tu peux modifier la durée avant d’enregistrer.
Stima in piano basata sul Compendium 2024 per adulti. Il consumo varia con terreno e persona. La distanza deriva dalla velocità indicata.|Level walking estimate from the 2024 Adult Compendium. Energy varies by person and terrain. Distance uses the speed entered.|Estimation sur terrain plat selon le Compendium adulte 2024. La dépense varie selon la personne et le terrain. La distance dépend de la vitesse saisie.
4 giorni a settimana|4 days a week|4 jours par semaine
Aggiungi schede|Add plans|Ajouter les séances
Copia il diario di oggi|Copy today's diary|Copier le journal du jour
Programma automatico|Automatic schedule|Planning automatique
Cambia scheda|Switch workout|Changer de séance
Apri scheda|View plan|Voir la séance
Prossima scheda|Next workout|Prochaine séance
Riposo|Rest day|Repos
Prossimo esercizio|Next exercise|Prochain exercice
Ultima volta|Last time|Dernière séance
serie registrate|sets logged|séries enregistrées
esercizi|exercises|exercices
Scheda completata|Workout complete|Séance terminée
Home|Home|Accueil
Nutrizione|Nutrition|Nutrition
Allenamento|Training|Entraînement
Analisi|Insights|Analyse
Impostazioni|Settings|Réglages
Lingua|Language|Langue
Colore Fitnex|Fitnex colour|Couleur Fitnex
In movimento|In motion|En mouvement
Avvia attività|Start activity|Démarrer
Riprendi attività|Resume activity|Reprendre
Registra serie|Log sets|Saisir les séries
Ultimi 7 giorni|Last 7 days|7 derniers jours
Giorni attivi|Active days|Jours actifs
Distanza|Distance|Distance
Serie|Sets|Séries
Oggi|Today|Aujourd’hui
Aggiungi cibo|Add food|Ajouter un aliment
Il mio giorno|My day|Ma journée
Passi totali|Total steps|Pas au total
Salva passi|Save steps|Enregistrer les pas
Camminata|Walk|Marche
Obiettivi|Goals|Objectifs
Imposta obiettivi|Set goals|Définir les objectifs
Attività|Activity|Activité
Proteine|Protein|Protéines
Carboidrati|Carbs|Glucides
Grassi|Fat|Lipides
Schede e allenamenti|Plans and workouts|Programmes et séances
Diario e pasti preferiti|Diary and favourite meals|Journal et repas favoris
Diario alimentare|Food diary|Journal alimentaire
Aggiungi cibi, inserisci i grammi e visualizza calorie e macronutrienti.|Log portions to see calories and macros.|Note tes portions pour suivre les calories et les macros.
Codice a barre|Barcode|Code-barres
Nuovo alimento|New food|Nouvel aliment
Obiettivo giornaliero|Daily goal|Objectif quotidien
Non impostato|Not set|Non défini
Obiettivo non impostato|No goal set|Aucun objectif
I pasti della giornata|Today’s meals|Repas du jour
Colazione|Breakfast|Petit déjeuner
Pranzo|Lunch|Déjeuner
Cena|Dinner|Dîner
Spuntini|Snacks|Collations
Nessun alimento registrato|No food logged|Aucun aliment enregistré
Aggiunta rapida|Quick add|Ajout rapide
Alimenti recenti|Recent foods|Aliments récents
Ripeti un pasto|Repeat a meal|Reprendre un repas
I tuoi pasti preferiti|Favourite meals|Repas favoris
Aggiungi al diario|Add to diary|Ajouter au journal
Copia da|Copy from|Copier depuis
Aggiungi a|Add to|Ajouter à
Alimenti e quantità|Foods and portions|Aliments et quantités
Forza e cardio|Strength and cardio|Musculation et cardio
Crea le tue schede, registra serie e kg e controlla i progressi.|Build plans, log sets and track progress.|Crée tes séances et suis tes séries et tes charges.
Nuova scheda|New plan|Nouveau programme
Registra esercizio|Log exercise|Ajouter un exercice
Registro esercizi|Exercise log|Journal des exercices
Giorno|Day|Jour
Cerca nel giorno|Search this day|Rechercher ce jour
Nessun esercizio per questa ricerca.|No matching exercises.|Aucun exercice trouvé.
Registra attività|Log activity|Ajouter une activité
Corsa, camminata e bici|Run, walk and cycle|Course, marche et vélo
Le tue schede|Your plans|Tes programmes
Crea la tua prima scheda|Create your first plan|Crée ton premier programme
Crea scheda|Create plan|Créer un programme
Dettagli scheda|Plan details|Détails du programme
Nessuna scheda selezionata|No plan selected|Aucun programme sélectionné
Progressione dei carichi|Weight history|Évolution des charges
Tocca il nome di un esercizio per vedere i progressi.|Tap an exercise name to see your progress.|Touche le nom d’un exercice pour voir tes progrès.
Tutti gli esercizi registrati|All logged exercises|Tous les exercices enregistrés
Registra la prima serie per vedere qui i tuoi progressi.|Log your first set to see your progress here.|Enregistre ta première série pour voir tes progrès ici.
Il grafico apparirà dalla seconda registrazione.|Your chart will appear after the second entry.|Le graphique apparaîtra dès la deuxième saisie.
Carico massimo per registrazione|Heaviest weight per entry|Charge maximale par saisie
Ripetizioni massime per serie|Most reps in a set|Répétitions maximales par série
Ultimo|Latest|Dernier
Massimo|Highest|Maximum
Variazione|Change|Variation
Modifica esercizio|Edit exercise|Modifier l’exercice
Rimuovi esercizio|Remove exercise|Retirer l’exercice
Aggiungi esercizio|Add exercise|Ajouter un exercice
Scrivi squat…|Type squat…|Écris squat…
Cerca esercizio|Find exercise|Rechercher un exercice
Nessuna serie precedente|No previous sets|Aucune série précédente
Miglior carico per registrazione|Heaviest weight per entry|Charge maximale par saisie
Andamento|Trends|Tendances
Progressi|Progress|Progrès
Confronta attività, carichi e alimentazione nel tempo.|Compare activity, weights and nutrition over time.|Compare tes activités, tes charges et ton alimentation.
Esporta dati|Export data|Exporter les données
Durata totale|Total time|Durée totale
Profilo|Profile|Profil
Personalizza FITNEX e gestisci i tuoi dati in modo sicuro.|Customise Fitnex and manage your data.|Personnalise Fitnex et gère tes données.
Riferimenti giornalieri|Daily targets|Repères quotidiens
Salva riferimenti|Save targets|Enregistrer les objectifs
Aspetto|Appearance|Apparence
Tema|Theme|Thème
Cambia tema|Change theme|Changer de thème
Esporta backup|Export backup|Exporter la sauvegarde
Importa backup|Import backup|Importer la sauvegarde
Cancella tutti i dati|Delete all data|Supprimer toutes les données
Disponibile offline|Available offline|Disponible hors ligne
Salva|Save|Enregistrer
Annulla|Cancel|Annuler
Chiudi|Close|Fermer
Modifica|Edit|Modifier
Elimina|Delete|Supprimer
Salva modifiche|Save changes|Enregistrer les modifications
Salva allenamento|Save workout|Enregistrer la séance
Modifica allenamento|Edit workout|Modifier la séance
Esercizio|Exercise|Exercice
Data|Date|Date
Nome|Name|Nom
Note (facoltative)|Notes (optional)|Notes (facultatif)
Serie effettive|Completed sets|Séries réalisées
Aggiungi serie|Add set|Ajouter une série
Inserisci il peso e le reps di ogni serie|Enter weight and reps for each set|Indique la charge et les répétitions
Corsa|Run|Course
Bici|Cycling|Vélo
Minuti|Minutes|Minutes
Secondi|Seconds|Secondes
Avvia|Start|Démarrer
Pausa|Pause|Pause
Riprendi|Resume|Reprendre
Azzera|Reset|Réinitialiser
Salva attività|Save activity|Enregistrer
Dove|Where|Lieu
Fuori|Outdoors|En extérieur
Andatura indicativa|Walking pace|Allure indicative
Lenta|Slow|Lente
Normale|Normal|Normale
Veloce|Brisk|Rapide
Velocità modificabile|Speed|Vitesse
Pendenza|Incline|Inclinaison
Salva camminata|Save walk|Enregistrer la marche
Passo medio|Average pace|Allure moyenne
Velocità media|Average speed|Vitesse moyenne
Salva alimento|Save food|Enregistrer l’aliment
Aggiungi alimento|Add food|Ajouter un aliment
Pasto|Meal|Repas
Quantità|Amount|Quantité
Grammatura|Weight|Poids
Facoltativo|Optional|Facultatif
Nessun obiettivo|No goal|Aucun objectif
Mantenimento|Maintenance|Maintien
Surplus|Surplus|Excédent
Ho almeno 18 anni e voglio le stime per adulti|I am 18 or older and want adult estimates|J’ai au moins 18 ans et je souhaite les estimations pour adultes
Confronto facoltativo|Optional comparison|Comparaison facultative
Obiettivo|Goal|Objectif
kcal registrate|kcal logged|kcal enregistrées
al riferimento|to target|avant l’objectif
oltre il riferimento|above target|au-dessus de l’objectif
Passi salvati|Steps saved|Pas enregistrés
Camminata salvata|Walk saved|Marche enregistrée
DATI LOCALI|LOCAL DATA|DONNÉES LOCALES`.split('\n').map(x=>x.split('|'));
const map=new Map(table.map(r=>[r[0],r[lang]]));
function tr(s){let k=s.trim();if(!k)return s;let v=map.get(k);
if(!v&&/^(lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica) /.test(k)&&k===fullDate(TODAY()))v=new Date().toLocaleDateString(document.documentElement.lang,{weekday:'long',month:'long',day:'numeric'});
if(!v)for(const [a,b] of map){if(k.startsWith(a+' ·')||k.startsWith(a+' (')||k.startsWith(a+' →')){v=b+k.slice(a.length);break}}
return s.replace(k,v||k).replace('kcal registrate',map.get('kcal registrate')).replace('al riferimento',map.get('al riferimento')).replace('oltre il riferimento',map.get('oltre il riferimento'))}
function visit(n){if(n.nodeType===3){if(n.parentElement?.closest('script,style,textarea,.row-title,.exercise-name,.fxmeal-name'))return;let t=tr(n.data);if(t!==n.data)n.data=t;return}
if(n.nodeType!==1||n.matches('script,style,textarea'))return;
if(n.tagName==='OPTION'&&!n.hasAttribute('value'))n.value=n.textContent;
for(let a of ['placeholder','aria-label','title'])if(n.hasAttribute(a))n.setAttribute(a,tr(n.getAttribute(a)));
Array.from(n.childNodes).forEach(visit)}
visit(document.body);new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(visit))).observe(document.body,{childList:true,subtree:true});
})();
