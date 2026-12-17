# Scénario du tuto vidéo du Vote de confiance (agileroy.github.io/vote-confiance), en mode démo.
# L'onglet filmé est l'animateur ; il passe une fois sur la vue participant. Quatre participants invisibles
# (PEERS) votent et commentent dans d'autres onglets du même navigateur (mode démo partagé par localStorage).
# Événements propres à ce moteur (screencast_multi.py) :
#   ('code', t) lit le code de la salle · ('nav', '?demo&salle={code}', t) change l'adresse de l'onglet filmé
#   ('peers', '?demo&salle={code}', t) ouvre la salle chez les participants · ('peer', i, js, t) action d'un participant
NAME = 'vote-confiance'
URL = 'http://localhost:8765/?demo'
FILES = {}
PEERS = 4
DEFAULT_DURS = [8.5, 6, 9, 8.5, 8, 7.5, 10.5, 7, 7, 7]



def hands():
    from subprocess import check_output
    import json
    return check_output(['node', '-e', """
import('/home/claude/vote-confiance/site/js/hand.js').then(({handShapes}) => {
  const svg = (n) => '<svg viewBox="-2 0 42 44" class="' + (n <= 2 ? 'dim' : '') + '">' + handShapes(n).map(({tag, attrs}) =>
    '<' + tag + ' ' + Object.entries(attrs).map(([k, v]) => k + '="' + v + '"').join(' ') + '/>').join('') + '</svg>';
  console.log('<div class="hands">' + [1, 2, 3, 4, 5].map(svg).join('') + '</div>');
})"""]).decode().strip()


H = hands()
INTRO = {'k': 'intro', 'html': f'{H}<div class="k">TUTO · BOÎTE À OUTILS</div><h1>Vote de confiance</h1><p>Avant de s\'engager, on y croit vraiment ?</p>'}
OUTRO = {'k': 'outro', 'html': f'{H}<h1>À vous de jouer !</h1><p>Anonyme, sans compte, depuis le téléphone.</p><div class="u">agileroy.github.io/vote-confiance</div>'}

vote = lambda v: f'document.querySelector(\'.finger-button[data-value="{v}"]\').click()'


def comment(txt):
    return ("(() => { const c = document.getElementById('comment-input'); c.value = " + repr(txt) +
            "; c.dispatchEvent(new Event('input')); document.getElementById('comment-submit').click(); })()")


# L'onglet filmé tourne en local en mode démo : on affiche l'adresse publique (texte et QR code).
PUBLIC = ("(() => { const code = document.getElementById('join-code').textContent.trim();"
          " const u = 'https://agileroy.github.io/vote-confiance/?salle=' + code;"
          " document.getElementById('join-url').textContent = u.replace('https://', '');"
          " const q = window.qrcode(0, 'M'); q.addData(u); q.make();"
          " document.getElementById('qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); })()")


def scenes(D):
    S = []
    # 0 · Titre, puis l'accueil
    d = D[0]; S.append((d, [('card', INTRO, -1, d - 2.6),
        ('js', "(() => { const st = document.createElement('style'); st.textContent = '.hero{grid-template-columns:1fr}.hero-video{display:none}'; document.head.append(st); })()", 0),
        ('spot', ['.hero-lede'], d - 2.3, d + .2, 'De <b>1 à 5 doigts</b>, en secret, puis un <b>verdict</b>.', 'below', 10)]))
    # 1 · Créer le vote
    d = D[1]; S.append((d, [('stepl', 'Animer', 0, d),
        ('scroll', '#create-form', .1, .9, 200), ('move', '#title-input', .5, .9), ('click', '#title-input', 1.4),
        ('type', '#title-input', 'Objectifs du trimestre', 1.5, 14),
        ('spot', ['#create-form'], .8, d - 1.2, 'Sur quoi porte le vote, puis <b>Créer un vote</b>.', 'above', 10),
        ('move', '#create-submit', d - 2.2, .8), ('click', '#create-submit', d - 1.1)]))
    # 2 · Projeter, rejoindre, copier le lien
    d = D[2]; S.append((d, [('stepl', 'Animer', 0, d), ('js', PUBLIC, 0), ('code', .1), ('peers', '?demo&salle={code}', .3),
        ('spot', ['.join-panel'], .4, d * .55, 'QR code, adresse ou <b>code de 4 lettres</b>.', 'right', 8),
        ('move', '#join-copy', d * .5, .9), ('click', '#join-copy', d * .5 + 1.1),
        ('spot', ['.join-url', '#copy-status'], d * .55, d + .2, 'Le lien se <b>copie en un clic</b>.', 'right', 8)]))
    # 3 · Vue participant : voter
    d = D[3]; S.append((d, [('nav', '?demo&salle={code}', 0), ('stepl', 'Participer', 0, d),
        ('peer', 0, vote(2), 1.0), ('peer', 1, vote(2), 2.2), ('peer', 2, vote(3), 3.6), ('peer', 3, vote(1), 4.8),
        ('spot', ['#fingers'], .3, d + .2, 'De <b>c\'est bloquant</b> à <b>très confiant</b>.', 'right', 8),
        ('move', '.finger-button[data-value="4"]', d * .45, 1.0), ('click', '.finger-button[data-value="4"]', d * .45 + 1.2)]))
    # 4 · Commentaire anonyme
    d = D[4]; S.append((d, [('stepl', 'Participer', 0, d),
        ('scroll', '#comment-form', .1, 1.0, 150),
        ('peer', 0, comment('Dépendance avec l\'équipe Paiement non levée'), .8), ('peer', 3, comment('La capacité du sprint 3 est trop juste'), 1.6),
        ('spot', ['#comment-form'], .9, d - 2.4, 'Ce qui vous ferait <b>monter d\'un doigt</b>.', 'above', 8),
        ('move', '#comment-input', 1.2, .8), ('click', '#comment-input', 2.0),
        ('type', '#comment-input', 'Le périmètre du lot 2 est flou', 2.1, 16),
        ('move', '#comment-submit', d - 2.6, .7), ('click', '#comment-submit', d - 1.8),
        ('spot', ['.anon-note'], d - 2.3, d + .2, '<b>Anonyme</b> : personne ne relie vote et commentaire.', 'above', 8)]))
    # 5 · Animateur : compteurs, révéler
    d = D[5]; S.append((d, [('nav', '?demo&animer={code}', 0), ('js', PUBLIC, .05), ('stepl', 'Animer', 0, d),
        ('spot', ['#counters'], .3, d * .6, 'Rien n\'est dévoilé : <b>des compteurs</b>.', 'below', 8),
        ('move', '#reveal', d * .55, .9), ('spot', ['#reveal'], d * .6, d + .2, None, 'below', 8), ('click', '#reveal', d - .9)]))
    # 6 · Verdict, votes à écouter, commentaires
    d = D[6]; S.append((d, [('stepl', 'Animer', 0, d),
        ('scroll', '#host-results', .1, 1.0, 130),
        ('spot', ['#host-results .verdict', '#host-results .average'], .9, d * .42, '<b>2,4 sur 5</b> : sous le seuil de 3.', 'right', 8),
        ('spot', ['#host-results .low-alert'], d * .42, d * .72, 'Les votes à <b>1 ou 2</b> : à écouter.', 'below', 8),
        ('spot', ['#host-results .comments'], d * .72, d + .2, 'Les commentaires, <b>sans auteur</b>.', 'below', 8)]))
    # 7 · Nouveau tour
    d = D[7]; S.append((d, [('stepl', 'Animer', 0, d),
        ('scroll', 'body', .1, .9, 0), ('move', '#new-round', .6, .9), ('click', '#new-round', 1.7),
        ('spot', ['#host-rounds', '#live-title', '#counters'], 2.2, d + .2, '<b>Tour 2</b> : chacun revote, à partir de zéro.', 'below', 8),
        ('peer', 0, vote(4), 3.0), ('peer', 1, vote(3), 3.6), ('peer', 2, vote(4), 4.2), ('peer', 3, vote(2), 4.8)]))
    # 8 · Révéler le tour 2 : la frise
    d = D[8]; S.append((d, [('stepl', 'Animer', 0, d),
        ('move', '#reveal', .2, .7), ('click', '#reveal', 1.0),
        ('spot', ['#host-rounds'], 1.6, d * .6, 'La <b>frise</b> : l\'évolution d\'un tour à l\'autre.', 'below', 8),
        ('spot', ['#host-results .verdict'], d * .6, d + .2, 'Cette fois, <b>l\'équipe s\'engage</b>.', 'right', 8)]))
    # 9 · Synthèse et fin
    d = D[9]; S.append((d, [('stepl', 'Animer', 0, d - 2.8),
        ('move', '#copy-summary', .3, .9), ('click', '#copy-summary', 1.3),
        ('spot', ['#copy-summary'], 1.0, d - 2.8, 'La <b>synthèse</b>, prête pour le compte rendu.', 'below', 8),
        ('card', OUTRO, d - 2.8, d + 5)]))
    return S
