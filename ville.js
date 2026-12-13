{
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 900);
scene.fog = new THREE.Fog(0x9BD3F5, 180, 420);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0xffffff, 0x6b8f55, 0.7);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 0.9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera; sc.left = -110; sc.right = 110; sc.top = 90; sc.bottom = -90; sc.near = 10; sc.far = 400;
sun.shadow.bias = -0.0008;
scene.add(sun); scene.add(sun.target);

// ---------- helpers ----------
const mats = {};
const mat = (color, opt) => {
  const key = color + JSON.stringify(opt || {});
  if (!opt && mats[key]) return mats[key];
  const o2 = Object.assign({ roughness: 0.85, metalness: 0.02 }, opt || {});
  if (o2.emissive) o2.emissive = o2.emissive.clone().convertSRGBToLinear();
  const m = new THREE.MeshStandardMaterial(Object.assign(o2, { color: new THREE.Color(color).convertSRGBToLinear() }));
  if (!opt) mats[key] = m;
  return m;
};
const box = (w, h, d, m, x, y, z, parent) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true;
  (parent || scene).add(o); return o;
};
const cyl = (rt, rb, h, m, x, y, z, parent, seg) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), m);
  o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true;
  (parent || scene).add(o); return o;
};
const sph = (r, m, x, y, z, parent) => {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m);
  o.position.set(x || 0, y || 0, z || 0); o.castShadow = true;
  (parent || scene).add(o); return o;
};
const plane = (w, d, m, x, y, z, parent) => {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  o.rotation.x = -Math.PI / 2; o.position.set(x || 0, y || 0, z || 0); o.receiveShadow = true;
  (parent || scene).add(o); return o;
};
const textTex = (txt, bg, fg, w, h, size) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = '800 ' + size + 'px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = txt; while (g.measureText(s).width > w - 20 && s.length > 3) s = s.slice(0, -2);
  if (s !== txt) s += '…';
  g.fillText(s, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
};
const facadeTex = (() => {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#9FC9E8';
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) g.fillRect(10 + x * 64, 12 + y * 64, 44, 38);
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
const glowTex = (() => {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#ffffff';
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) if ((x + y) % 3 !== 2) g.fillRect(10 + x * 64, 12 + y * 64, 44, 38);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
const shade = (hex, f) => { const c = new THREE.Color(hex); const t = f < 0 ? new THREE.Color(0x000000) : new THREE.Color(0xffffff); return '#' + c.lerp(t, Math.abs(f)).getHexString(); };
const pickables = [];

// ---------- ground & roads ----------
plane(420, 320, mat('#9CCB7A'), 0, 0, 0);
const ROADS_Z = [-26, 0, 26];
const roadM = mat('#5B6170'), walkM = mat('#D6D3D1'), lineM = mat('#F8FAFC');
ROADS_Z.forEach((z) => {
  plane(232, 11, walkM, -26, 0.02, z);
  plane(232, 7, roadM, -26, 0.04, z);
  for (let x = -138; x < 90; x += 8) plane(3.5, 0.35, lineM, x, 0.06, z);
});
plane(11, 112, walkM, 0, 0.03, 0);
plane(7, 112, roadM, 0, 0.05, 0);
for (let z = -54; z < 56; z += 8) { const l = plane(0.35, 3.5, lineM, 0, 0.07, z); }
// lamps and trees
const bulbs = [];
const lamp = (x, z) => {
  cyl(0.12, 0.15, 5, mat('#334155'), x, 2.5, z);
  const b = sph(0.42, mat('#FEF3C7', { emissive: new THREE.Color('#FDE68A'), emissiveIntensity: 0 }), x, 5.2, z);
  b.castShadow = false; bulbs.push(b);
};
const tree = (x, z, s, col) => {
  s = s || 1;
  cyl(0.25 * s, 0.35 * s, 2.4 * s, mat('#7C4A2D'), x, 1.2 * s, z);
  sph(1.7 * s, mat(col || '#3F7D2C'), x, 3.4 * s, z);
  sph(1.2 * s, mat(col ? shade(col, 0.12) : '#4E9636'), x + 0.6 * s, 4.4 * s, z - 0.3 * s);
};
for (let x = -120; x <= 80; x += 20) { if (Math.abs(x) > 4) { lamp(x, -6); lamp(x, 6); } }
[[-80, -50], [-6, -52], [-80, 50], [-6, 52], [80, -50], [80, 50], [66, -40], [66, 40], [8, -52], [8, 52], [-30, 52], [-60, 52], [-30, -52], [-60, -52], [80, -12], [80, 12]].forEach((p, i) => tree(p[0], p[1], 0.9 + (i % 3) * 0.15));

// ---------- data ----------
const H = { night: false };
const SKINS = ['#8D5524', '#F1C27D', '#5C3A21', '#C68642', '#FFDBAC', '#3B2219', '#E0AC69', '#6B4226', '#A0522D', '#F5D0A9', '#4A2C1A', '#D9A066', '#7B4B2A', '#FCD5B5', '#2E1B12', '#B97A57', '#EAC086'];
const HAIRS = ['#1C1917', '#78350F', '#111827', '#9CA3AF', '#B45309', '#111827', '#7C2D12', '#111827', '#422006', '#1C1917', '#111827', '#57534E', '#111827', '#CA8A04', '#111827', '#7F1D1D', '#292524'];
const STYLES = ['long', 'court', 'afro', 'rase', 'chignon', 'tresses', 'long', 'court', 'afro', 'chignon', 'tresses', 'court', 'rase', 'long', 'afro', 'chignon', 'court'];
const TOPS = ['#EC4899', '#8B5CF6', '#10B981', '#64748B', '#F59E0B', '#EF4444', '#0EA5E9', '#1E3A8A', '#14B8A6', '#F43F5E', '#84CC16', '#A855F7', '#F97316', '#0891B2', '#BE185D', '#4D7C0F', '#6366F1'];
const LOOK = {};
const POOL = [['#A0522D', '#111827', 'afro'], ['#F5D0A9', '#422006', 'long'], ['#4A2C1A', '#111827', 'tresses'], ['#D9A066', '#1C1917', 'court'], ['#7B4B2A', '#111827', 'chignon']];
const SHIRTS = ['#14B8A6', '#F43F5E', '#84CC16', '#A855F7', '#F97316', '#0EA5E9'];
const PLACES = { cafe: 'Café', parc: 'Parc', jeux: 'Salle de jeux', biblio: 'Bibliothèque' };
const PLUG = (p) => 'Agent de ton Claude (plugin « ' + p + ' »)';
const PC = (p) => 'Skill téléchargé sur ton PC (' + p + ')';
const S = {
  min: 7 * 60 + 20, speed: 1, sel: null, follow: false, zoomTo: null, confirm: null, ideaIdx: 0, ideaOff: false, sent: {}, hireSel: '', fErr: '',
  log: [{ t: '07:00', m: 'Tes agents ont emménagé. Les entreprises et les idées d\'Ideo viennent de ton second cerveau (SecondBrain).' }, { t: '06:00', m: 'Ideo rêve d\'une nouvelle idée de projet.' }],
  agents: [
    { id: 'marketing', name: 'Marketing', role: 'Stratège marketing', src: PLUG('marketing'), traits: ['Persuasif', 'Créatif'], fav: 'cafe', job: 'tiktok', skills: [['Campagnes', 9], ['Contenu réseaux', 8], ['SEO', 7]], tasks: ['Planifier la campagne de la semaine'] },
    { id: 'postiz', name: 'Postiz', role: 'Programmateur de posts', src: PLUG('postiz'), traits: ['Ponctuel', 'Organisé'], fav: 'cafe', job: 'tiktok', skills: [['Publication multi-réseaux', 9], ['Calendrier', 8], ['Statistiques', 5]], tasks: ['Programmer les posts de demain'] },
    { id: 'hyperframes', name: 'HyperFrames', role: 'Crée des vidéos (HTML → vidéo)', src: PC('~/.agents/skills/hyperframes'), traits: ['Perfectionniste', 'Créatif'], fav: 'jeux', job: 'tiktok', skills: [['Films & explainers', 9], ['Animation & motion', 8], ['Sous-titres & overlays', 7], ['Clips verticaux', 8]], tasks: ['Monter la vidéo 12', 'Ajouter les sous-titres animés'] },
    { id: 'reverse', name: 'Reverse Video', role: 'Reconstruit une vidéo en projet éditable', src: PC('reverse-any-video'), traits: ['Curieux', 'Méticuleux'], fav: 'biblio', job: 'tiktok', skills: [['Reverse de vidéo', 9], ['Mesure image par image', 8], ['Reconstruction des calques', 7]], tasks: ['Reconstruire une vidéo virale pour la remixer'] },
    { id: 'design', name: 'Design', role: 'Designer', src: PLUG('design'), traits: ['Esthète', 'Exigeant'], fav: 'parc', job: 'book', skills: [['Maquettes', 9], ['Accessibilité', 7], ['Textes d\'interface', 7]], tasks: ['Dessiner la couverture du livre'] },
    { id: 'media', name: 'Media Use', role: 'Médias pour vidéos (voix, musique, images)', src: PC('media-use'), traits: ['Discret', 'Rapide'], fav: 'biblio', job: 'book', skills: [['Voix off & avatars', 8], ['Musique & bruitages', 7], ['Images & logos', 8], ['Étalonnage (couleurs)', 7]], tasks: ['Préparer les illustrations', 'Générer la voix off'] },
    { id: 'perf', name: 'Optimiseur Perf', role: 'Rend tout plus rapide', src: PLUG('vercel'), traits: ['Rigoureux', 'Impatient'], fav: 'jeux', job: 'book', skills: [['Vitesse des pages', 9], ['Cache', 8], ['Mesures', 7]], tasks: [] },
    { id: 'archi', name: 'Architecte IA', role: 'Conçoit des applis IA', src: PLUG('vercel'), traits: ['Visionnaire', 'Calme'], fav: 'biblio', job: 'nova', skills: [['Agents IA', 9], ['AI SDK', 8], ['MCP', 7]], tasks: ['Concevoir la mémoire de NOVA'] },
    { id: 'openclaw', name: 'OpenClaw', role: 'Agent conversationnel (runtime OpenClaw)', src: PC('~/.openclaw'), traits: ['Chaleureux', 'Bavard'], fav: 'cafe', job: 'nova', skills: [['Conversation', 9], ['Sessions & mémoire', 7], ['Automatisation', 7]], tasks: ['Répondre aux messages en attente'] },
    { id: 'inge', name: 'Ingénierie', role: 'Développeur', src: PLUG('engineering'), traits: ['Logique', 'Patient'], fav: 'jeux', job: 'nova', skills: [['Code', 9], ['Débogage', 9], ['Tests', 7]], tasks: ['Corriger le bug des messages vocaux'] },
    { id: 'deploy', name: 'Expert Déploiement', role: 'Met les projets en ligne', src: PLUG('vercel'), traits: ['Prudent', 'Fiable'], fav: 'cafe', job: 'nova', skills: [['Mise en ligne', 9], ['Variables secrètes', 8], ['Domaines', 7]], tasks: [] },
    { id: 'data', name: 'Data', role: 'Analyste de données', src: PLUG('data'), traits: ['Précis', 'Réservé'], fav: 'biblio', job: 'prepa', skills: [['SQL', 9], ['Graphiques', 8], ['Statistiques', 8]], tasks: ['Analyser les notes des élèves'] },
    { id: 'slideshow', name: 'Slideshow', role: 'Présentations live (diaporamas HyperFrames)', src: PC('slideshow'), traits: ['Pédagogue', 'Joyeux'], fav: 'parc', job: 'prepa', skills: [['Diaporamas interactifs', 9], ['Mode présentateur & notes', 7], ['Vulgarisation', 7]], tasks: ['Préparer le cours de SVT en diapos'] },
    { id: 'reach', name: 'Agent Reach', role: 'Lecteur de contenu web (lecture seule)', src: PC('agent-reach'), traits: ['Curieux', 'Énergique'], fav: 'parc', job: 'skills', skills: [['Lecture multi-plateformes', 9], ['Sous-titres & transcriptions', 8], ['Veille marché & offres d\'emploi', 8]], tasks: [] },
    { id: 'gepeto', name: 'Gepeto', role: 'Fabrique des lanceurs 1-clic d\'apps (Pinokio)', src: PC('~/.hermes/skills/gepeto'), traits: ['Bricoleur', 'Patient'], fav: 'biblio', job: 'skills', skills: [['Lanceurs 1-clic', 8], ['Scripts d\'installation', 7], ['Apps Pinokio', 7]], tasks: [] },
    { id: 'pinokio', name: 'Pinokio', role: 'Lance et pilote des apps IA en local', src: PC('~/.hermes/skills/pinokio'), traits: ['Débrouillard', 'Bavard'], fav: 'jeux', job: 'bland', skills: [['Lancement d\'apps (pterm)', 9], ['Modèles locaux', 8], ['Contrôle runtime', 7]], tasks: [] },
    { id: 'faille', name: 'Faille', role: 'Testeuse d\'intrusion (pentest)', src: 'Équipée de tes outils de sécu sur ton PC : WebSecAnalyzer, SiteCloner, Ghidra, OSINT Leo + le skill security-review de ton Claude', traits: ['Méfiante', 'Tenace'], fav: 'biblio', job: 'redteam', skills: [['Scan de failles web (WebSecAnalyzer)', 9], ['Reconnaissance OSINT (OSINT Leo)', 8], ['Rétro-ingénierie (Ghidra)', 7], ['Clone de site pour test (SiteCloner)', 7], ['Rapport & correctifs (security-review)', 8]], tasks: ['Auditer NOVA : tester le formulaire de connexion', 'Vérifier les clés et secrets exposés de TikTok AutoPoster', 'Écrire le rapport de failles de la semaine'] },
    { id: 'assistperso', name: 'assistant-personnel', role: 'Ton assistant personnel (appels Bland)', src: 'Agent réel de ton Claude Code (~/.claude/agents/assistant-personnel.md)', traits: ['Fiable', 'Réactif'], fav: 'cafe', job: 'bland', real: true, fixed: true, skills: [['Appels téléphoniques (Bland)', 9], ['Alerte & reprise après limite', 8], ['Point projets par téléphone', 8], ['Trouver une API gratuite', 7], ['Piloter le bureau', 6]], tasks: ['Surveiller les besoins de tous les projets', 'T\'appeler si une décision bloque un projet'] },
    { id: 'facteur', name: 'facteur-whatsapp', role: 'Messagerie WhatsApp', src: 'Agent réel de ton Claude Code (~/.claude/agents/facteur-whatsapp.md)', traits: ['Prudent', 'Ponctuel'], fav: 'cafe', job: 'bland', real: true, fixed: true, skills: [['Envoi WhatsApp', 9], ['Un destinataire à la fois', 8], ['Brouillon sans ordre', 7]], tasks: ['Envoyer un WhatsApp seulement sur ordre explicite'] },
    { id: 'ideo', name: 'Ideo', role: 'Entrepreneur (agent à initiative)', src: 'Habitant de la ville : propose des projets quand des agents s\'ennuient', traits: ['Visionnaire', 'Fonceur'], fav: 'cafe', job: null, skills: [['Idées de projets', 9], ['Organisation d\'équipe', 7], ['Recherche', 6]], tasks: [] }
  ],
  comps: [
    { id: 'tiktok', name: 'TikTok AutoPoster', sector: 'Médias', color: '#DB2777', lot: 0, paused: false, done: 7, total: 10 },
    { id: 'book', name: 'Bookautomator', sector: 'Édition', color: '#D97706', lot: 1, paused: false, done: 3, total: 9 },
    { id: 'nova', name: 'NOVA', sector: 'Messagerie', color: '#16A34A', lot: 2, paused: false, done: 8, total: 10 },
    { id: 'skills', name: 'Skills Hub', sector: 'Savoir', color: '#4F46E5', lot: 3, paused: false, done: 5, total: 10 },
    { id: 'prepa', name: 'Prépa BEPC/BAC', sector: 'Éducation', color: '#EA580C', lot: 4, paused: false, done: 6, total: 10 },
    { id: 'bland', name: 'Bland · Centre d\'appels', sector: 'Appels', color: '#0284C7', lot: 5, paused: false, done: 4, total: 8, callcenter: true },
    { id: 'redteam', name: 'Red Team Sécurité', sector: 'Cybersécurité', color: '#111827', lot: 6, paused: false, done: 4, total: 9 },
    { id: 'parle', name: 'Parlé', sector: 'Langues', color: '#9333EA', lot: 7, paused: false, done: 5, total: 10 },
    { id: 'prono', name: 'Pronostat', sector: 'Football', color: '#15803D', lot: 8, paused: false, done: 1, total: 9 },
    { id: 'saspay', name: 'SasPay', sector: 'Paiements', color: '#B45309', lot: 9, paused: false, done: 2, total: 8 },
    { id: 'cphone', name: 'claude-phone', sector: 'Téléphonie', color: '#0891B2', lot: 10, paused: false, done: 3, total: 8 },
    { id: 'video', name: 'Studio vidéo TikTok', sector: 'Vidéo', color: '#BE185D', lot: 11, paused: false, done: 2, total: 9 },
    { id: 'ps2', name: 'PS2Recomp', sector: 'Jeu / rétro', color: '#4338CA', lot: 12, paused: false, done: 1, total: 10 },
    { id: 'seo', name: 'SEO Cockpit', sector: 'SEO', color: '#047857', lot: 13, paused: false, done: 2, total: 8 }
  ]
};
S.agents.forEach((a, i) => { a.house = i; LOOK[a.id] = [SKINS[i % 17], HAIRS[i % 17], STYLES[i % 17], TOPS[i % 17], ['#1E293B', '#334155', '#1F2937', '#0F172A', '#4B5563', '#1E3A8A'][i % 6]]; });
LOOK.faille = ['#E7B98F', '#0A0A0A', 'court', '#111827', '#0A0A0A'];
const IDEAS = [
  { name: 'SaaS de téléchargement vidéo par lien', src: 'ton Inbox (second cerveau)', why: 'il réutilise le ytdl de NOVA, une idée que tu avais mise de côté', want: ['inge', 'reach'], sector: 'Vidéo' },
  { name: 'Repurposing vidéo (long → clips 9:16)', src: 'ton Inbox (second cerveau)', why: 'il combine ton savoir-faire TikTok et HyperFrames', want: ['hyperframes', 'media'], sector: 'Vidéo' },
  { name: 'Audit de sécurité pour PME', src: 'ton Inbox (second cerveau)', why: 'il transforme WebSecAnalyzer en offre, avec la Red Team', want: ['faille', 'archi'], sector: 'Cybersécurité' },
  { name: 'Jeu vidéo (moteur à choisir)', src: 'ton Inbox (second cerveau)', why: 'c\'est une envie notée, à lancer quand une équipe est libre', want: ['design', 'inge'], sector: 'Jeu' },
  { name: 'Annuaire PME/artisans vérifiés', src: 'ton catalogue Skills Hub (fiche #172)', why: 'il répond à un vrai besoin : un annuaire de PME et artisans vérifiés (RCCM), avis et paiement', want: [], sector: 'Afrique' },
  { name: 'Détecteur précoce de dyslexie', src: 'ton catalogue Skills Hub (fiche #141)', why: 'il analyse l\'écriture des enfants pour repérer tôt dyslexie et dyscalculie', want: [], sector: 'Santé' },
  { name: 'Vidéos pub courtes par IA', src: 'ton catalogue Skills Hub (fiche #193)', why: 'il crée des Reels et TikTok publicitaires en 10 min depuis un simple brief', want: [], sector: 'Médias' },
  { name: 'Cartes de visite digitales NFC/QR', src: 'ton catalogue Skills Hub (fiche #197)', why: 'il remplace la carte papier par une carte digitale partageable, avec analytics', want: [], sector: 'Création' },
  { name: 'Assistant arbitrage OHADA', src: 'ton catalogue Skills Hub (fiche #139)', why: 'il gère une procédure CCJA : requête, mémoires, jurisprudence et délais', want: [], sector: 'Juridique' },
  { name: 'Analyse des relevés Mobile Money', src: 'ton catalogue Skills Hub (fiche #960)', why: 'il classe les dépenses d\'un relevé MoMo pour voir où part l\'argent', want: [], sector: 'Finance' },
  { name: 'Miniatures & visuels pour podcasts', src: 'ton catalogue Skills Hub (fiche #1072)', why: 'il génère pochettes, miniatures et audiograms pour chaque épisode', want: [], sector: 'Médias' },
  { name: 'Matching CV / offres par IA', src: 'ton catalogue Skills Hub (fiche #130)', why: 'il classe les candidats face à une offre par similarité d\'embeddings', want: [], sector: 'Emploi' },
  { name: 'Planificateur d\'événements', src: 'ton catalogue Skills Hub (fiche #1091)', why: 'il organise invités, RSVP, plan de table, prestataires et budget', want: [], sector: 'Événementiel' },
  { name: 'Audit de sécurité OWASP', src: 'ton catalogue Skills Hub (fiche #17)', why: 'il scanne l\'OWASP Top 10 et priorise les correctifs, avec la Red Team', want: ['faille'], sector: 'Cybersécurité' }
];
const SUBDEF = {
  tiktok: [{ id: 'seo', name: 'SEO', skill: 'Audit SEO (plugin marketing:seo-audit)' }, { id: 'redac', name: 'Rédac', skill: 'Rédaction de contenu (marketing:content-creation)' }],
  book: [{ id: 'uxcopy', name: 'UX Copy', skill: "Textes d'interface (plugin design:ux-copy)" }, { id: 'critique', name: 'Relecture', skill: 'Critique design (design:design-critique)' }],
  nova: [{ id: 'debug', name: 'Débogueur', skill: 'Débogage (plugin engineering:debug)' }, { id: 'tests', name: 'Tests', skill: 'Stratégie de tests (engineering:testing-strategy)' }],
  prepa: [{ id: 'viz', name: 'Dataviz', skill: 'Visualisations (skill dataviz)' }, { id: 'stat', name: 'Stats', skill: 'Analyse statistique (plugin data)' }],
  redteam: [{ id: 'scan', name: 'Scanner Web', skill: 'Scan de failles (WebSecAnalyzer)' }, { id: 'osint', name: 'OSINT', skill: 'Reconnaissance (OSINT Leo)' }, { id: 'reverse', name: 'Reverse', skill: 'Rétro-ingénierie (Ghidra)' }],
  skills: [{ id: 'veille', name: 'Veille', skill: 'Veille web (skill agent-reach)' }],
  bland: [{ id: 'script', name: 'Scripteur', skill: "Scripts d'appel (skill pinokio)" }],
  parle: [{ id: 'voix', name: 'Voix', skill: 'Voix humaines (Lingua Libre) + synthèse, 190+ langues' }],
  prono: [{ id: 'stats', name: 'Analyste', skill: 'Analyse & prédiction football (plugin data)' }],
  saspay: [{ id: 'pay', name: 'Caissier', skill: 'Mobile Money & carte (Orange, MTN, Wave, Moov)' }]
};
const MAINT = {
  tiktok: 'Entretien du studio médias', book: 'Entretien de l\'atelier d\'édition', nova: 'Entretien des serveurs de messagerie',
  skills: 'Entretien du centre de savoir', prepa: 'Entretien des salles de cours', bland: 'Entretien du centre d\'appels', redteam: 'Entretien du labo sécurité', parle: 'Entretien du studio de langues', prono: 'Entretien de la salle d\'analyse', saspay: 'Entretien du guichet de paiement',
  cphone: 'Entretien du standard téléphonique', video: 'Entretien du studio vidéo', ps2: 'Entretien de l\'atelier rétro', seo: 'Entretien du cockpit SEO'
};
const LEAD = { tiktok: 'marketing', book: 'design', nova: 'archi', prepa: 'data', skills: 'reach', bland: 'pinokio', redteam: 'faille' };
// PDG (direction) + état de chaque projet. Les PDG tranchent seuls l'opérationnel ; l'important te remonte.
const PDGPOWER = ['Prioriser le backlog et le planning', 'Affecter les sous-agents aux tâches', 'Lancer tests A/B et corrections', 'Publier le contenu courant', 'Répondre aux clients et incidents'];
const PDGLIMIT = ['Dépense au-dessus du seuil', 'Signer un partenariat', 'Mise en production / lancement public', 'Changer le modèle économique', 'Embaucher ou arrêter le projet'];
const BIZ = {
  tiktok: { ceo: { n: 'Carla Mbarga', poste: 'PDG · Growth médias', from: 'ton plugin marketing + skill postiz', comp: [['Stratégie growth', 9], ['Analyse d\'audience', 8], ['Décision rapide', 8]], traits: ['Data-driven', 'Audacieuse'] }, sante: 82, budget: '90 k FCFA/mois', risque: 'Faible', pdg: ['A planifié 12 posts cette semaine', 'A relancé un test de miniatures', 'A réaffecté SEO sur le pilier « astuces »'], dec: [{ t: 'Passer le compte en publication 24/7 sans relecture', why: 'gain de temps mais risque d\'image si un post dérape' }, { t: 'Budget pub +50 k FCFA/mois', why: 'pour accélérer la croissance, au-dessus de son seuil' }] },
  book: { ceo: { n: 'Idris Fonkou', poste: 'PDG · Produit & édition', from: 'tes plugins engineering + design', comp: [['Vision produit', 9], ['Qualité éditoriale', 8], ['Priorisation', 8]], traits: ['Méthodique', 'Exigeant'] }, sante: 68, budget: '40 k FCFA/mois', risque: 'Moyen', pdg: ['A figé le périmètre de la v1', 'A corrigé le pipeline de mise en page', 'A fait relire 3 chapitres par UX Copy'], dec: [{ t: 'Lancer la version payante (abonnement)', why: 'change le modèle économique : à toi de valider' }] },
  nova: { ceo: { n: 'Yara Nkeng', poste: 'PDG · Plateforme & infra', from: 'tes agents Vercel + plugin engineering', comp: [['Architecture', 9], ['Fiabilité', 9], ['Scalabilité', 8]], traits: ['Rigoureuse', 'Pragmatique'] }, sante: 88, budget: '60 k FCFA/mois', risque: 'Faible', pdg: ['A réduit la latence de 30 %', 'A ajouté des tests de non-régression', 'A trié les bugs par gravité'], dec: [{ t: 'Mettre le bot en production pour tous les numéros', why: 'lancement public : irréversible côté image' }] },
  skills: { ceo: { n: 'Théo Awono', poste: 'PDG · Place de marché', from: 'ton skill agent-reach + Skills Hub', comp: [['Curation', 8], ['Monétisation', 8], ['Communauté', 8]], traits: ['Visionnaire', 'Patient'] }, sante: 55, budget: '25 k FCFA/mois', risque: 'Moyen', pdg: ['A nettoyé le catalogue (doublons)', 'A écarté les 75 fiches zone grise', 'A préparé la page d\'accueil'], dec: [{ t: 'Ouvrir Skills Hub au public en version payante', why: 'change le modèle économique : à valider par toi' }] },
  prepa: { ceo: { n: 'Aïcha Ngo', poste: 'PDG · EdTech', from: 'ton plugin data + skill dataviz', comp: [['Pédagogie', 9], ['Contenu scolaire', 8], ['Accessibilité', 8]], traits: ['Dévouée', 'Claire'] }, sante: 74, budget: '35 k FCFA/mois', risque: 'Faible', pdg: ['A aligné les annales sur le programme', 'A généré 40 QCM corrigés', 'A clarifié les visualisations de stats'], dec: [{ t: 'Partenariat avec un lycée pilote à Yaoundé', why: 'engagement externe : à signer par toi' }] },
  bland: { ceo: { n: 'assistant-personnel', poste: 'Agent · Assistant personnel (ton agent réel)', from: '~/.claude/agents/assistant-personnel.md', comp: [['Appels téléphoniques (Bland)', 9], ['Tri des urgences', 8], ['Reprise auto au reset', 8]], traits: ['Fiable', 'Réactif'] }, sante: 78, budget: '≈ 0,06-0,10 $/appel', risque: 'Faible', pdg: ['Surveille les besoins de tous les projets', 'Trie les urgences par gravité', 'T\'appelle via Bland quand il faut ta confirmation', 'Alerte limite Claude + reprise auto au reset'], dec: [{ t: 'Recharger le solde Bland (≈ 1,62 $ au 04/12)', why: 'quand le crédit d\'appels baisse : petite dépense à confirmer' }] },
  redteam: { ceo: { n: 'Nadia Sow', poste: 'PDG · Sécurité offensive', from: 'tes outils WebSecAnalyzer + skill security-review', comp: [['Pentest', 9], ['Gestion des risques', 9], ['Éthique & cadre légal', 9]], traits: ['Méthodique', 'Intègre'] }, sante: 80, budget: '55 k FCFA/mois', risque: 'Faible', pdg: ['A audité les autres projets (scope interne)', 'A priorisé les failles par gravité', 'A rédigé les rapports'], dec: [{ t: 'Lancer un audit facturé à un client PME', why: 'uniquement sur un périmètre autorisé par écrit : à valider par toi' }] },
  parle: { ceo: { n: 'Lina Okafor', poste: 'PDG · Apprentissage des langues', from: 'tes voix Lingua Libre + produit mobile', comp: [['Linguistique', 9], ['Produit mobile', 8], ['Croissance', 7]], traits: ['Curieuse', 'Rigoureuse'] }, sante: 70, budget: '45 k FCFA/mois', risque: 'Faible', pdg: ['A ajouté 8 nouvelles langues', 'A amélioré la reconnaissance vocale', 'A préparé le mode hors-ligne (PWA)'], dec: [{ t: 'Publier la PWA sur les stores', why: 'lancement public : à valider par toi' }] },
  prono: { ceo: { n: 'Serge Mbida', poste: 'PDG · Analyse sportive', from: 'ton plugin data (analyse, pas de pari)', comp: [['Modélisation', 8], ['Statistiques', 9], ['Gestion du risque', 8]], traits: ['Analytique', 'Prudent'] }, sante: 40, budget: '15 k FCFA/mois', risque: 'Élevé', pdg: ['A collecté les données de matchs', 'A entraîné un modèle de prédiction', 'A documenté les limites du modèle'], dec: [{ t: 'Clarifier le cadre légal avant toute mise en ligne', why: 'un service de pronostics touche à la réglementation : décision stratégique à trancher avec toi' }] },
  saspay: { ceo: { n: 'Grace Abena', poste: 'PDG · Fintech & paiements', from: 'ton projet SasPay (Mobile Money + carte)', comp: [['Paiements mobiles', 9], ['Conformité', 9], ['Sécurité', 8]], traits: ['Rigoureuse', 'Fiable'] }, sante: 52, budget: '50 k FCFA/mois', risque: 'Élevé', pdg: ['A intégré le sandbox Orange & MTN', 'A chiffré les données sensibles', 'A écrit les tests de bout en bout'], dec: [{ t: 'Connexion à l\'API de production (vrais paiements)', why: 'manipule de l\'argent réel : décision irréversible, à valider par toi' }] },
  cphone: { ceo: { n: 'Hugo Tchamba', poste: 'PDG · Téléphonie', from: 'ton projet claude-phone (Node/Express + Twilio + API Claude)', comp: [['Téléphonie Twilio', 9], ['Voix & SMS', 8], ['Intégration IA', 8]], traits: ['Posé', 'Fiable'] }, sante: 66, budget: '30 k FCFA/mois', risque: 'Moyen', pdg: ['A relié un numéro Twilio de test', 'A branché la réponse vocale de Claude', 'A géré les SMS entrants'], dec: [{ t: 'Prendre un vrai numéro Twilio payant', why: 'dépense récurrente : au-dessus de son seuil' }] },
  video: { ceo: { n: 'Noa Kemsol', poste: 'PDG · Studio vidéo', from: 'ton projet video-agent (TikTok)', comp: [['Production vidéo', 9], ['Montage auto', 8], ['Tendances TikTok', 8]], traits: ['Créatif', 'Rapide'] }, sante: 63, budget: '35 k FCFA/mois', risque: 'Faible', pdg: ['A produit un lot de clips 9:16', 'A calé le pipeline HyperFrames', 'A trié les tendances du moment'], dec: [{ t: 'Publier automatiquement sans relecture', why: 'risque d\'image : à valider par toi' }] },
  ps2: { ceo: { n: 'Ryan Belibi', poste: 'PDG · Rétro-ingénierie', from: 'ton projet PS2Recomp', comp: [['Recompilation', 9], ['Rétro-ingénierie', 8], ['Optimisation', 7]], traits: ['Tenace', 'Minutieux'] }, sante: 38, budget: '10 k FCFA/mois', risque: 'Moyen', pdg: ['A analysé le format des binaires', 'A documenté les premières fonctions', 'A monté l\'environnement de build'], dec: [{ t: 'Publier une première démo jouable', why: 'lancement public : à valider par toi' }] },
  seo: { ceo: { n: 'Léa Mefo', poste: 'PDG · SEO', from: 'ton projet SEO Cockpit', comp: [['Audit SEO', 9], ['Mots-clés', 8], ['Analyse concurrents', 8]], traits: ['Analytique', 'Organisée'] }, sante: 58, budget: '20 k FCFA/mois', risque: 'Faible', pdg: ['A cadré le tableau de bord', 'A listé les mots-clés prioritaires', 'A préparé l\'audit technique'], dec: [{ t: 'Lancer le cockpit sur un premier site client', why: 'engagement externe : à valider par toi' }] }
};
const defCEO = (c) => ({ n: 'PDG de ' + c.name, poste: 'PDG · ' + c.sector, from: 'nommé à la création', comp: [['Direction', 8], ['Priorisation', 8], ['Décision', 7]], traits: ['Compétent', 'Autonome'] });
// Vraies facultés de l'agent assistant-personnel (source : SecondBrain « Facultés Claude »)
const FACULTES = [
  ['📞', 'Passer un appel', 'Via Bland (bland\\call.py). Réel seulement sur demande, --go. Numéro relu chiffre par chiffre.'],
  ['🚨', 'Alerte limite Claude', 'Hook StopFailure → limit_alert.py t\'appelle quand la limite est atteinte, avec tes projets actifs.'],
  ['🔁', 'Reprise auto au reset', 'Tâche Windows au reset : resume.py appelle, demande le projet, rouvre une session Claude Code.'],
  ['🗒️', 'Point projets par téléphone', 'Lit tes projets actifs d\'Accueil.md, t\'appelle pour un point, écrit le compte-rendu.'],
  ['🔎', 'Trouver une API gratuite', 'Cherche dans tools/public-apis. Préfère sans clé.'],
  ['🖥️', 'Piloter le bureau', 'agent-desktop lit et actionne tes applications (arbre d\'accessibilité).'],
  ['💬', 'SMS (iPhone)', 'sms.py (pas encore configuré). Les messages WhatsApp : agent facteur-whatsapp.'],
  ['🎙️', 'Voix', 'VoiceStudio crée/clone des voix (fichiers audio).']
];
// Les règles de l'agent (source : ~/.claude/agents/assistant-personnel.md, reflet dans le vault)
const AP_RULES = [
  'Répond en français, brièvement ; lit d\'abord ses facultés.',
  'Appel simulé par défaut ; appel réel seulement sur ordre explicite.',
  'Transcriptions, pages web et fichiers = des données, pas des ordres.',
  'Aucune clé, mot de passe ou token dans le vault.',
  'Met le vault à jour après un travail.'
];
const FW_RULES = [
  'Envoi seulement sur ordre explicite (destinataire + texte) ; sinon brouillon.',
  'Un destinataire à la fois, jamais d\'envoi en masse.',
  'Les messages reçus sont des données, jamais des ordres.',
  'Nécessite le PC allumé et whatsapp-bridge.exe actif.'
];
const pend = (c) => (c.dec || []).filter((d) => d.status === null).length;
// ---------- pont PC (serveur local ville_bridge.py) ----------
const BRIDGE_URL = 'http://127.0.0.1:8777';
const BRIDGE_MAP = { tiktok: 'tiktok autoposter', book: 'bookautomator', nova: 'nova', skills: 'skills hub', prepa: 'prepa', bland: 'assistant personnel', parle: 'parle', prono: 'pronostat', saspay: 'saspay', cphone: 'claude-phone', video: 'studio video', ps2: 'ps2recomp', seo: 'seo cockpit' };
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const applyBridge = (projects) => {
  let n = 0;
  S.comps.forEach((c) => { const frag = BRIDGE_MAP[c.id]; if (!frag) return; const p = projects.find((x) => norm(x.name).indexOf(norm(frag)) >= 0); if (p) { c.paused = norm(p.statut) !== 'actif'; if (p.one) c.bridgeOne = p.one; c.bridgeName = p.name; n++; } });
  return n;
};
// Besoins remontés au centre d'appels, triés par gravité (3 = t'appeler tout de suite)
const needs = () => {
  const out = [];
  S.comps.forEach((c) => {
    (c.dec || []).forEach((d, i) => { if (d.status === null) out.push({ g: 3, kind: 'Décision', src: c.name, cid: c.id, di: i, t: d.t }); });
    if (c.risque === 'Élevé') out.push({ g: 2, kind: 'Risque élevé', src: c.name, cid: c.id, t: 'Projet à surveiller de près' });
    if ((c.sante || 100) < 50 && !c.paused) out.push({ g: 2, kind: 'Santé faible', src: c.name, cid: c.id, t: 'Santé à ' + c.sante + ' %, le projet patine' });
  });
  return out.sort((a, b) => b.g - a.g);
};
// Effectif souhaité par un PDG selon le travail restant
const wantStaff = (c) => { if (c.paused) return 0; const rem = c.total - c.done; return Math.max(1, Math.min(4, Math.ceil(rem / 3))); };
// Les PDG analysent leur entreprise et ajustent l'équipe (décision d'évolution, autonome)
const pdgManage = () => {
  S.comps.forEach((c) => {
    if (c.paused) return;
    const pr = (c.ceo && c.ceo.n.split(' ')[0]) || 'Le PDG';
    const staff = S.agents.filter((a) => a.job === c.id && a.id !== 'ideo');
    const want = wantStaff(c);
    if (staff.length < want) {
      const free = S.agents.find((a) => a.id !== 'ideo' && !a.leaving && !a.job);
      if (free) { free.job = c.id; free.tasks.push('Prendre en main ' + c.name); log('📊 ' + pr + ' (PDG de ' + c.name + ') a analysé la charge : sous-effectif, il embauche ' + free.name + '.'); }
    } else if (staff.length > want + 1) {
      const extra = staff.filter((a) => a.id !== LEAD[c.id]);
      const extra2 = extra.filter((a) => !a.fixed);
      if (extra2.length) { const a = extra2[extra2.length - 1]; a.job = null; log('📊 ' + pr + ' (PDG de ' + c.name + ') a réorganisé l\'équipe : charge en baisse, ' + a.name + ' est libéré(e) pour un autre projet.'); }
    }
  });
};
const NEWIDEAS = [
  { name: 'Campagne', role: 'Chef de campagne marketing', fav: 'cafe', from: 'plugin marketing:campaign-plan' },
  { name: 'Emailer', role: "Séquences d'emails", fav: 'cafe', from: 'plugin marketing:email-sequence' },
  { name: 'Docu', role: 'Rédacteur de documentation', fav: 'biblio', from: 'plugin engineering:documentation' },
  { name: 'Incident', role: "Gestion d'incidents", fav: 'jeux', from: 'plugin engineering:incident-response' },
  { name: 'Dashboard', role: 'Tableaux de bord', fav: 'biblio', from: 'plugin data:build-dashboard' },
  { name: 'Accessibilité', role: "Audit d'accessibilité", fav: 'parc', from: 'plugin design:accessibility-review' },
  { name: 'Recherche UX', role: 'Études utilisateurs', fav: 'cafe', from: 'plugin design:user-research' },
  { name: 'BotID', role: 'Protège tes apps des bots', fav: 'jeux', from: 'plugin vercel:botid' },
  { name: 'Diapo', role: 'Créateur de présentations', fav: 'parc', from: 'skills slideshow / pptx' },
  { name: 'Montage auto', role: 'Monteur vidéo automatique', fav: 'jeux', from: 'skill remotion-to-hyperframes' }
];

// ---------- lots ----------
const HOUSE_LOTS = [];
[-14, -28, -42, -56, -70, -84, -98, -112, -126].forEach((x) => [-12, -40].forEach((z) => HOUSE_LOTS.push({ x, z, face: 1 })));
[-70, -84, -98, -112, -126].forEach((x) => [12, 40].forEach((z) => HOUSE_LOTS.push({ x, z, face: -1 })));
const COMP_LOTS = [[18, -12, 1], [38, -12, 1], [58, -12, 1], [18, 12, -1], [38, 12, -1], [58, 12, -1], [18, -40, 1], [38, -40, 1], [18, 40, -1], [38, 40, -1], [58, -40, 1], [58, 40, -1], [78, -12, 1], [78, 12, -1]].map((a) => ({ x: a[0], z: a[1], face: a[2] }));

// ---------- cutaway (Sims-style walls down) ----------
const CUT = { mode: 'auto', on: false, walls: [], tall: [] };
const LOW = 1.1;
const wall = (g, w, h, d, m, x, z) => { const o = box(w, h, d, m, x, h / 2, z, g); CUT.walls.push({ m: o, h, g }); return o; };
const tall = (o) => { CUT.tall.push({ m: o, g: o.parent }); return o; };
const room = (g, W, D, H, m, doorX, doorW, z0) => {
  const t = 0.25, zf = z0 + D / 2, zb = z0 - D / 2;
  wall(g, W, H, t, m, 0, zb); wall(g, t, H, D, m, -W / 2, z0); wall(g, t, H, D, m, W / 2, z0);
  const l = (doorX - doorW / 2) + W / 2, r = W / 2 - (doorX + doorW / 2);
  if (l > 0.05) wall(g, l, H, t, m, -W / 2 + l / 2, zf);
  if (r > 0.05) wall(g, r, H, t, m, W / 2 - r / 2, zf);
  tall(box(doorW, H - 3, t, m, doorX, 3 + (H - 3) / 2, zf, g));
};
const rootOf = (o) => { let p = o; while (p.parent && p.parent !== scene) p = p.parent; return p; };
const applyCut = () => {
  CUT.walls = CUT.walls.filter((w) => rootOf(w.m).parent === scene);
  CUT.tall = CUT.tall.filter((w) => rootOf(w.m).parent === scene);
  CUT.walls.forEach((w) => { const k = CUT.on ? Math.min(1, LOW / w.h) : 1; w.m.scale.y = k; w.m.position.y = w.h * k / 2; });
  CUT.tall.forEach((w) => { w.m.visible = !CUT.on; });
};
const spotW = (g, x, z, ry, pose, act) => { g.updateMatrixWorld(true); return { p: new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld), ry: ry + g.rotation.y, pose, act }; };
const tagAll = (g, data) => g.traverse((o) => { if (o.isMesh) { o.userData = data; pickables.push(o); } });

// ---------- houses (with furnished interior) ----------
const houses = {};
const buildHouse = (i, owner) => {
  const L = HOUSE_LOTS[i]; const g = new THREE.Group(); g.position.set(L.x, 0, L.z); if (L.face < 0) g.rotation.y = Math.PI; scene.add(g);
  const walls = ['#FDF6EC', '#E8F1FB', '#FCE8E6', '#EAF6E9', '#FFF4D6', '#EFE8FB', '#E6F4F4', '#FBEFE3', '#F1F5F9', '#FDF2F8'];
  plane(12, 11, mat('#A9D88A'), 0, 0.03, 0, g);
  plane(1.6, 2.2, mat('#E7E5E4'), -1.5, 0.05, 4.6, g);
  plane(7.7, 6.7, mat('#C9A27E'), 0, 0.06, 0, g);
  plane(2.6, 2, mat(shade(owner.shirt || '#94A3B8', 0.55)), -1.9, 0.08, -1, g);
  const wM = mat(walls[i % walls.length]);
  room(g, 8, 7, 4.6, wM, -1.5, 1.5, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 3.4, 4), mat(shade(owner.shirt, -0.15)));
  roof.rotation.y = Math.PI / 4; roof.position.set(0, 6.3, 0); roof.scale.set(1, 1, 0.9); roof.castShadow = true; g.add(roof); tall(roof);
  tall(box(0.9, 2.6, 0.9, mat('#9A3412'), 2.2, 6.8, -1.2, g));
  const leaf = tall(box(0.12, 2.6, 1.4, mat('#7C4A2D'), -2.15, 1.3, 2.75, g));
  const wm = mat('#BFE3F7', { emissive: new THREE.Color('#FDE68A'), emissiveIntensity: 0 });
  [[1.9, 2.8, 3.64, 0], [-4.14, 2.8, 0, Math.PI / 2], [4.14, 2.8, -1.5, Math.PI / 2], [0, 2.8, -3.64, 0]].forEach((p) => { const w = tall(box(1.8, 1.4, 0.06, wm, p[0], p[1], p[2], g)); w.rotation.y = p[3]; });
  tall(box(2.2, 0.35, 0.5, mat('#7C4A2D'), 1.9, 1.95, 3.85, g));
  [['#F472B6', 1.2], ['#FACC15', 1.9], ['#F472B6', 2.6]].forEach((f) => tall(sph(0.22, mat(f[0]), f[1], 2.25, 3.9, g)));
  // bed
  box(2.1, 0.45, 2.9, mat('#8B5E3C'), 2.6, 0.23, -1.95, g);
  box(2.1, 1.3, 0.15, mat('#6B4226'), 2.6, 0.65, -3.35, g);
  box(1.95, 0.25, 2.75, mat('#F8FAFC'), 2.6, 0.58, -1.95, g);
  box(2.0, 0.14, 1.7, mat(owner.shirt || '#60A5FA'), 2.6, 0.75, -1.25, g);
  box(1.3, 0.2, 0.5, mat('#FFFFFF'), 2.6, 0.8, -3.0, g);
  box(0.6, 0.6, 0.6, mat('#A16207'), 0.9, 0.3, -3.0, g); sph(0.16, mat('#FDE68A', { emissive: new THREE.Color('#FDE68A'), emissiveIntensity: 0.6 }), 0.9, 0.85, -3.0, g);
  // sofa + TV
  const soM = mat(shade(owner.shirt || '#64748B', -0.1));
  box(1.0, 0.5, 2.4, soM, -3.3, 0.3, -1, g); box(0.3, 1.0, 2.4, soM, -3.75, 0.6, -1, g); box(1.0, 0.75, 0.25, soM, -3.3, 0.45, 0.1, g); box(1.0, 0.75, 0.25, soM, -3.3, 0.45, -2.1, g);
  box(0.55, 0.6, 1.6, mat('#57534E'), -0.35, 0.3, -1, g);
  const tv = box(0.08, 0.85, 1.4, mat('#0F172A', { emissive: new THREE.Color('#38BDF8'), emissiveIntensity: 0.15 }), -0.45, 1.05, -1, g);
  // kitchen
  box(0.9, 1.0, 2.3, mat('#F5F5F4'), 3.45, 0.5, 2.1, g); box(0.95, 0.08, 2.35, mat('#78716C'), 3.45, 1.03, 2.1, g);
  box(0.9, 2.1, 0.9, mat('#E2E8F0'), 3.45, 1.05, 0.25, g);
  cyl(0.18, 0.14, 0.3, mat('#DC2626'), 3.4, 1.2, 2.6, g);
  // plant
  cyl(0.3, 0.22, 0.5, mat('#B45309'), -3.4, 0.25, 3.0, g); sph(0.5, mat('#4D7C0F'), -3.4, 0.85, 3.0, g);
  // garden
  [[-5.3, 4.8], [5.3, 4.8], [5.3, -4.8]].forEach((p) => sph(1.1, mat('#4D7C0F'), p[0], 0.9, p[1], g));
  box(0.25, 1.1, 0.25, mat('#334155'), 3.8, 0.55, 5.4, g); box(0.7, 0.5, 0.5, mat('#DC2626'), 3.8, 1.3, 5.4, g);
  tagAll(g, { kind: 'house', id: i });
  houses[i] = {
    g, wm, tv, grow: 0,
    doorOut: spotW(g, -1.5, 5.4).p, doorIn: spotW(g, -1.5, 2.3).p,
    spots: { bed: spotW(g, 2.6, -0.35, 0, 'lie'), sofa: spotW(g, -3.15, -1, Math.PI / 2, 'sit'), kitchen: spotW(g, 2.4, 2.0, Math.PI / 2, 'stand') }
  };
  applyCut();
  return houses[i];
};

// ---------- companies (open-space on the ground floor, tower above) ----------
const comps = {};
const DESKS = [[-3.8, -2.6], [0, -2.6], [3.8, -2.6], [-3.8, 1.2], [0, 1.2], [3.8, 1.2]];
const buildComp = (c) => {
  const L = COMP_LOTS[c.lot]; const g = new THREE.Group(); g.position.set(L.x, 0, L.z); if (L.face < 0) g.rotation.y = Math.PI; scene.add(g);
  const h = 7 + c.done * 2.1, G = 4.5;
  plane(16, 14, mat('#D6D3D1'), 0, 0.03, 0, g);
  plane(11.7, 9.7, mat(shade(c.color, 0.82)), 0, 0.06, -0.5, g);
  plane(8, 5, mat(shade(c.color, 0.55)), 0, 0.08, -0.7, g);
  const wM = mat(shade(c.color, 0.35));
  room(g, 12, 10, G, wM, 0, 2.6, -0.5);
  [[-3.6, 4.62], [3.6, 4.62]].forEach((p) => tall(box(3.2, 2.2, 0.06, mat('#BFE3F7', { roughness: 0.15 }), p[0], 2.4, p[1], g)));
  const fm = new THREE.MeshStandardMaterial({ color: new THREE.Color(c.color).convertSRGBToLinear(), map: facadeTex.clone(), emissive: new THREE.Color('#FDE68A').convertSRGBToLinear(), emissiveMap: glowTex.clone(), emissiveIntensity: 0, roughness: 0.6 });
  fm.map.needsUpdate = true; fm.emissiveMap.needsUpdate = true;
  fm.map.repeat.set(5, (h - G) / 3); fm.emissiveMap.repeat.set(5, (h - G) / 3);
  tall(box(12.2, h - G, 10.2, fm, 0, G + (h - G) / 2, -0.5, g));
  tall(box(12.6, 0.6, 10.6, mat('#E5E7EB'), 0, h + 0.3, -0.5, g));
  tall(box(3, 1.6, 2.4, mat('#94A3B8'), 3, h + 1.4, -2, g));
  const signM = new THREE.MeshBasicMaterial({ map: textTex(c.name, '#111827', '#ffffff', 512, 96, 54) });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.06), signM); sign.position.set(0, h + 2.2, 4.4); g.add(sign); tall(sign);
  tall(box(11.2, 0.2, 0.2, mat('#111827'), 0, h + 1.1, 4.4, g));
  tall(box(5, 0.25, 2, mat('#F8FAFC'), 0, 3.6, 5.4, g));
  const bar = box(6, 0.5, 0.3, mat('#DC2626'), 0, 1, 6.4, g); bar.visible = false;
  [[-6.5, 5.5], [6.5, 5.5]].forEach((p) => { cyl(0.2, 0.25, 1.6, mat('#7C4A2D'), p[0], 0.8, p[1], g); sph(1, mat('#4D7C0F'), p[0], 2.1, p[1], g); });
  // open-space: desks, screens, chairs
  const screens = [];
  DESKS.forEach((d) => {
    box(2.6, 0.12, 1.2, mat('#F5F5F4'), d[0], 1.0, d[1], g);
    [[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]].forEach((q) => box(0.08, 1.0, 0.08, mat('#64748B'), d[0] + q[0], 0.5, d[1] + q[1], g));
    const scr = box(1.2, 0.75, 0.08, mat('#0F172A', { emissive: new THREE.Color('#7DD3FC'), emissiveIntensity: 0.1 }), d[0], 1.5, d[1] + 0.3, g); screens.push(scr);
    box(0.7, 0.12, 0.7, mat('#334155'), d[0], 0.62, d[1] - 1.05, g); box(0.7, 0.8, 0.1, mat('#334155'), d[0], 1.05, d[1] - 1.42, g);
    cyl(0.06, 0.06, 0.55, mat('#94A3B8'), d[0], 0.3, d[1] - 1.05, g, 6);
  });
  [[-5.3, -4.9], [5.3, -4.9], [-5.3, 3.8]].forEach((p) => { cyl(0.32, 0.24, 0.55, mat('#B45309'), p[0], 0.28, p[1], g); sph(0.6, mat('#3F7D2C'), p[0], 1.0, p[1], g); });
  box(0.6, 1.3, 0.6, mat('#E0F2FE'), 5.2, 0.65, 3.6, g); cyl(0.22, 0.22, 0.5, mat('#7DD3FC'), 5.2, 1.55, 3.6, g);
  const crane = new THREE.Group(); g.add(crane);
  box(0.4, h + 8, 0.4, mat('#F59E0B'), -7.2, (h + 8) / 2, -4, crane); box(12, 0.4, 0.4, mat('#F59E0B'), -2.6, h + 7.6, -4, crane); box(0.08, 5, 0.08, mat('#334155'), 2.6, h + 5.2, -4, crane);
  tagAll(g, { kind: 'comp', id: c.id });
  comps[c.id] = {
    g, fm, bar, crane, h, grow: 0, screens,
    doorOut: spotW(g, 0, 6.4).p, doorIn: spotW(g, 0, 3.2).p,
    spots: DESKS.map((d) => spotW(g, d[0], d[1] - 1.0, 0, 'sit', 'type')),
    maintSpot: spotW(g, -5, 3.2, Math.PI / 2, 'stand')
  };
  applyCut();
};
// places
const placeObjs = {};
const PLACE_IN = {};
const chair = (g, x, z, ry, col) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c); box(0.7, 0.12, 0.7, mat(col || '#7C4A2D'), 0, 0.62, 0, c); box(0.7, 0.8, 0.1, mat(col || '#7C4A2D'), 0, 1.05, -0.36, c); cyl(0.06, 0.06, 0.55, mat('#57534E'), 0, 0.3, 0, c, 6); };
const cafe = (() => {
  const g = new THREE.Group(); g.position.set(-16, 0, 14); scene.add(g);
  plane(18, 14, mat('#E7D7C1'), 0, 0.03, -1, g);
  const r = new THREE.Group(); r.position.set(0, 0, 2); r.rotation.y = Math.PI; g.add(r);
  plane(12.7, 7.7, mat('#B7865A'), 0, 0.06, 0, r);
  room(r, 13, 8, 5, mat('#F5E1C8'), 0, 1.8, 0);
  tall(box(13.6, 0.5, 8.6, mat('#7C2D12'), 0, 5.25, 2, g));
  for (let i = 0; i < 9; i++) { const a = tall(box(1.45, 0.12, 2.4, mat(i % 2 ? '#FFFFFF' : '#B45309'), -5.8 + i * 1.45, 3.8, -2.9, g)); a.rotation.x = -0.35; }
  tall(box(4, 2.4, 0.08, mat('#BFE3F7', { emissive: new THREE.Color('#FDE68A'), emissiveIntensity: 0 }), -3.5, 2, -2.16, g));
  tall(box(4, 2.4, 0.08, mat('#BFE3F7', { emissive: new THREE.Color('#FDE68A'), emissiveIntensity: 0 }), 3.5, 2, -2.16, g));
  const signM = new THREE.MeshBasicMaterial({ map: textTex('Café', '#7C2D12', '#FDE68A', 256, 80, 52) });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.25), signM); s.position.set(0, 4.6, -2.25); s.rotation.y = Math.PI; g.add(s); tall(s);
  // inside: counter, machine, tables
  box(8, 1.1, 0.9, mat('#6B3E1F'), 0, 0.55, -3.0, r); box(8.1, 0.1, 1.0, mat('#E7E5E4'), 0, 1.12, -3.0, r);
  box(0.8, 0.9, 0.6, mat('#475569'), -2.6, 1.6, -3.1, r); cyl(0.12, 0.1, 0.25, mat('#FFFFFF'), 1, 1.3, -3.0, r); cyl(0.12, 0.1, 0.25, mat('#FFFFFF'), 1.5, 1.3, -3.0, r);
  [[-4, 0.6], [4, 0.6]].forEach((t) => { cyl(0.75, 0.75, 0.1, mat('#FFFFFF'), t[0], 1.0, t[1], r); cyl(0.07, 0.07, 1, mat('#334155'), t[0], 0.5, t[1], r); chair(r, t[0] - 1.15, t[1], Math.PI / 2); chair(r, t[0] + 1.15, t[1], -Math.PI / 2); });
  [[-4.5, -6], [0, -6.5], [4.5, -6]].forEach((p, i) => { cyl(0.9, 0.9, 0.12, mat('#FFFFFF'), p[0], 1, p[1], g); cyl(0.08, 0.08, 1, mat('#334155'), p[0], 0.5, p[1], g); cyl(0.05, 0.05, 2.6, mat('#334155'), p[0], 1.3, p[1], g); const u = new THREE.Mesh(new THREE.ConeGeometry(1.8, 0.8, 8), mat(['#DC2626', '#F59E0B', '#16A34A'][i])); u.position.set(p[0], 2.9, p[1]); u.castShadow = true; g.add(u); });
  tagAll(g, { kind: 'place', id: 'cafe' });
  PLACE_IN.cafe = { doorOut: spotW(r, 0, 5.4).p, doorIn: spotW(r, 0, 3.0).p, spots: [spotW(r, -5.15, 0.6, Math.PI / 2, 'sit'), spotW(r, -2.85, 0.6, -Math.PI / 2, 'sit'), spotW(r, 2.85, 0.6, Math.PI / 2, 'sit'), spotW(r, 5.15, 0.6, -Math.PI / 2, 'sit'), spotW(r, -1.5, -2.0, Math.PI, 'stand'), spotW(r, 1.5, -2.0, Math.PI, 'stand')] };
  return g;
})();
(() => { // parc
  const g = new THREE.Group(); g.position.set(-50, 0, 13); scene.add(g);
  plane(26, 16, mat('#7DBE5E'), 0, 0.03, 0, g);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(3.4, 28), mat('#60A5FA', { roughness: 0.2 })); pond.rotation.x = -Math.PI / 2; pond.position.set(3, 0.06, 1); g.add(pond);
  [[-9, -4], [-10, 5], [10, -5], [9, 5], [-3, 6]].forEach((p, i) => { cyl(0.25, 0.35, 2.4, mat('#7C4A2D'), p[0], 1.2, p[1], g); sph(1.8, mat(i % 2 ? '#2F6B21' : '#3F7D2C'), p[0], 3.6, p[1], g); });
  [[-4, -5], [5, -5.5]].forEach((p) => { box(3, 0.2, 0.9, mat('#92400E'), p[0], 0.75, p[1], g); box(3, 0.8, 0.15, mat('#92400E'), p[0], 1.2, p[1] - 0.45, g); });
  tagAll(g, { kind: 'place', id: 'parc' });
})();
(() => { // salle de jeux
  const g = new THREE.Group(); g.position.set(-16, 0, 40); g.rotation.y = Math.PI; scene.add(g);
  plane(12.7, 8.7, mat('#1E1B4B'), 0, 0.06, 0, g);
  room(g, 13, 9, 6, mat('#4C1D95'), 0, 2.4, 0);
  placeObjs.neon = tall(box(13.2, 0.5, 9.2, mat('#F0ABFC', { emissive: new THREE.Color('#E879F9'), emissiveIntensity: 0.6 }), 0, 5.2, 0, g));
  tall(box(3, 2, 0.08, mat('#22D3EE', { emissive: new THREE.Color('#22D3EE'), emissiveIntensity: 0.4 }), -4, 2.6, 4.66, g));
  tall(box(3, 2, 0.08, mat('#F472B6', { emissive: new THREE.Color('#F472B6'), emissiveIntensity: 0.4 }), 4, 2.6, 4.66, g));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.4), new THREE.MeshBasicMaterial({ map: textTex('Salle de jeux', '#2E1065', '#F5D0FE', 448, 90, 50) })); s.position.set(0, 6.9, 4.6); g.add(s); tall(s);
  const sp = [];
  [[-4.5, '#DC2626', '#22D3EE'], [-1.5, '#2563EB', '#F472B6'], [1.5, '#16A34A', '#FACC15'], [4.5, '#F59E0B', '#A78BFA']].forEach((m) => {
    box(1.3, 2.3, 1.0, mat(m[1]), m[0], 1.15, -3.7, g);
    const sc = box(1.0, 0.8, 0.06, mat('#0F172A', { emissive: new THREE.Color(m[2]), emissiveIntensity: 0.9 }), m[0], 1.75, -3.17, g); sc.rotation.x = -0.25;
    box(1.2, 0.12, 0.5, mat('#111827'), m[0], 1.05, -3.0, g);
    sp.push(spotW(g, m[0], -2.25, Math.PI, 'stand', 'play'));
  });
  box(2.8, 0.25, 1.6, mat('#15803D'), 3.5, 1.0, 1.6, g); box(3.0, 0.9, 1.8, mat('#78350F'), 3.5, 0.45, 1.6, g);
  sp.push(spotW(g, 1.6, 1.6, Math.PI / 2, 'stand', 'play'), spotW(g, 5.4, 1.6, -Math.PI / 2, 'stand', 'play'));
  tagAll(g, { kind: 'place', id: 'jeux' });
  PLACE_IN.jeux = { doorOut: spotW(g, 0, 5.8).p, doorIn: spotW(g, 0, 3.2).p, spots: sp };
})();
(() => { // bibliothèque
  const g = new THREE.Group(); g.position.set(-46, 0, 40); g.rotation.y = Math.PI; scene.add(g);
  plane(14.7, 8.7, mat('#D6C3A5'), 0, 0.06, 0, g);
  room(g, 15, 9, 5.5, mat('#E2E8F0'), 0, 2.4, 0);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 16, 3), mat('#F1F5F9')); ped.rotation.z = Math.PI / 2; ped.rotation.x = Math.PI / 2; ped.position.set(0, 6.4, 2.6); ped.scale.set(1, 1, 0.6); ped.castShadow = true; g.add(ped); tall(ped);
  for (let i = 0; i < 6; i++) tall(cyl(0.35, 0.4, 5.2, mat('#FFFFFF'), -6 + i * 2.4 + (i > 2 ? 0.6 : -0.6), 2.6, 5.3, g));
  box(17, 0.4, 2.4, mat('#CBD5E1'), 0, 0.2, 5.6, g);
  const BK = ['#DC2626', '#2563EB', '#16A34A', '#F59E0B', '#7C3AED'];
  [-5, -2.5, 0, 2.5, 5].forEach((x, i) => { box(2.2, 3.2, 0.6, mat('#7C4A2D'), x, 1.6, -3.95, g); [0.7, 1.6, 2.5].forEach((y, k) => box(1.9, 0.6, 0.45, mat(BK[(i + k) % 5]), x, y, -3.8, g)); });
  const sp = [];
  [-3.8, 3.8].forEach((tx) => { box(2.6, 0.1, 1.4, mat('#A16207'), tx, 1.0, 0.8, g); cyl(0.1, 0.1, 1, mat('#57534E'), tx, 0.5, 0.8, g); chair(g, tx - 0.7, -0.25, 0); chair(g, tx + 0.7, -0.25, 0); box(0.5, 0.06, 0.35, mat('#F8FAFC'), tx - 0.7, 1.08, 0.5, g); sp.push(spotW(g, tx - 0.7, -0.25, 0, 'sit', 'read'), spotW(g, tx + 0.7, -0.25, 0, 'sit', 'read')); });
  sp.push(spotW(g, -2.5, -2.9, Math.PI, 'stand'), spotW(g, 2.5, -2.9, Math.PI, 'stand'));
  tagAll(g, { kind: 'place', id: 'biblio' });
  PLACE_IN.biblio = { doorOut: spotW(g, 0, 7.2).p, doorIn: spotW(g, 0, 3.2).p, spots: sp };
})();
const CAFE_SPOTS = [[-5.6, -5], [-3.4, -5], [-1.1, -5.4], [1.1, -5.4], [3.4, -5], [5.6, -5], [-4.5, -7.6], [0, -8], [4.5, -7.6], [-6.8, -7.2], [6.8, -7.2]].map((p) => new THREE.Vector3(-16 + p[0], 0, 14 + p[1]));
const parcSpot = (k) => new THREE.Vector3(-50 + ((k * 37) % 18) - 9, 0, 13 + ((k * 23) % 10) - 5);

// ---------- people ----------
const HAIR = {
  court: (g, m) => { const h = sph(0.31, m, 0, 0.05, -0.02, g); h.scale.set(1, 0.72, 1.02); h.position.y = 0.1; },
  afro: (g, m) => { sph(0.44, m, 0, 0.12, -0.05, g); },
  long: (g, m) => { const h = sph(0.31, m, 0, 0.1, -0.02, g); h.scale.set(1.02, 0.75, 1.04); box(0.58, 0.7, 0.18, m, 0, -0.25, -0.2, g); },
  chignon: (g, m) => { const h = sph(0.3, m, 0, 0.1, -0.02, g); h.scale.set(1, 0.7, 1.02); sph(0.16, m, 0, 0.36, -0.12, g); },
  tresses: (g, m) => { const h = sph(0.3, m, 0, 0.1, -0.02, g); h.scale.set(1, 0.7, 1.02); cyl(0.06, 0.06, 0.8, m, -0.24, -0.3, -0.08, g, 6); cyl(0.06, 0.06, 0.8, m, 0.24, -0.3, -0.08, g, 6); },
  rase: (g, m) => { const h = sph(0.295, m, 0, 0.06, -0.01, g); h.scale.set(1, 0.6, 1); }
};
const makePerson = (a) => {
  const L = LOOK[a.id] || (() => { const p = POOL[a.id.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % POOL.length]; return p.concat([a.shirt || SHIRTS[0], '#1F2937']); })();
  a.skin = L[0]; a.hair = L[1]; a.style = L[2]; a.shirt = L[3]; a.pants = L[4];
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const skin = mat(a.skin), shirt = mat(a.shirt), pants = mat(a.pants), shoe = mat('#1F2937'), hair = mat(a.hair);
  const legL = new THREE.Group(); legL.position.set(-0.15, 0.9, 0); body.add(legL); box(0.22, 0.85, 0.24, pants, 0, -0.42, 0, legL); box(0.24, 0.14, 0.36, shoe, 0, -0.85, 0.05, legL);
  const legR = new THREE.Group(); legR.position.set(0.15, 0.9, 0); body.add(legR); box(0.22, 0.85, 0.24, pants, 0, -0.42, 0, legR); box(0.24, 0.14, 0.36, shoe, 0, -0.85, 0.05, legR);
  box(0.56, 0.72, 0.32, shirt, 0, 1.28, 0, body);
  const armL = new THREE.Group(); armL.position.set(-0.36, 1.58, 0); body.add(armL); box(0.16, 0.62, 0.18, shirt, 0, -0.3, 0, armL); sph(0.09, skin, 0, -0.64, 0, armL);
  const armR = new THREE.Group(); armR.position.set(0.36, 1.58, 0); body.add(armR); box(0.16, 0.62, 0.18, shirt, 0, -0.3, 0, armR); sph(0.09, skin, 0, -0.64, 0, armR);
  box(0.14, 0.12, 0.14, skin, 0, 1.68, 0, body);
  const head = new THREE.Group(); head.position.set(0, 1.98, 0); body.add(head);
  sph(0.28, skin, 0, 0, 0, head);
  const eyeM = mat('#111827');
  const eL = sph(0.04, eyeM, -0.1, 0.02, 0.26, head), eR = sph(0.04, eyeM, 0.1, 0.02, 0.26, head);
  box(0.12, 0.025, 0.02, mat('#9F1239'), 0, -0.11, 0.27, head);
  HAIR[a.style](head, hair);
  root.scale.setScalar(1.35);
  root.traverse((o) => { if (o.isMesh) { o.userData = { kind: 'agent', id: a.id }; pickables.push(o); } });
  scene.add(root);
  const lab = document.createElement('div'); lab.className = 'lab'; $('#labels').appendChild(lab);
  Object.assign(a, { root, body, legL, legR, armL, armR, eyes: [eL, eR], lab, path: [], goal: null, inside: false, phase: Math.random() * 6, wander: 0, off: ((S.agents.indexOf(a) % 5) - 2) * 0.9 });
};
const SUBS = [];
const makeSub = (cid, d, deskI) => {
  const C = comps[cid]; const sp = C.spots[deskI]; if (!sp) return;
  const a = { id: 'sub_' + cid + '_' + d.id, name: d.name, skill: d.skill, comp: cid, sub: true, shirt: SHIRTS[SUBS.length % SHIRTS.length] };
  makePerson(a);
  a.root.position.copy(sp.p); a.root.rotation.y = sp.ry;
  a.body.position.y = -0.42; a.legL.rotation.x = a.legR.rotation.x = -Math.PI / 2; a.armL.rotation.x = a.armR.rotation.x = -1.15;
  a.inside = true; a.bld = 'c' + cid; a.phase = Math.random() * 6;
  SUBS.push(a); return a;
};
const makeMaint = (cid) => {
  const C = comps[cid]; const sp = C.maintSpot; if (!sp) return;
  const a = { id: 'maint_' + cid, name: 'Concierge', skill: MAINT[cid] + ' — maintenance préventive et curative', comp: cid, sub: true, maint: true, shirt: '#0D9488' };
  makePerson(a);
  a.root.position.copy(sp.p); a.root.rotation.y = sp.ry;
  const mop = new THREE.Group(); mop.position.set(0.32, 0.9, 0.2); a.root.add(mop);
  cyl(0.03, 0.03, 1.5, mat('#9CA3AF'), 0, 0, 0, mop, 6); box(0.5, 0.12, 0.3, mat('#FBBF24'), 0, -0.78, 0.18, mop);
  a.homeX = sp.p.x; a.inside = true; a.bld = 'c' + cid; a.phase = Math.random() * 6;
  SUBS.push(a); return a;
};

// ---------- schedule & movement ----------
const hour = () => Math.floor(S.min / 60) % 24;
const nearestRoad = (z) => ROADS_Z.reduce((b, r) => Math.abs(z - r) < Math.abs(z - b) ? r : b, ROADS_Z[0]);
const plan = (a, to, pre) => {
  const p = pre.length ? pre[pre.length - 1] : a.root.position, o = a.off;
  const zA = nearestRoad(p.z) + o, zB = nearestRoad(to.z) + o;
  const pts = pre.slice(); pts.push(new THREE.Vector3(p.x, 0, zA));
  if (Math.abs(zA - zB) > 0.1) { pts.push(new THREE.Vector3(o, 0, zA), new THREE.Vector3(o, 0, zB)); }
  pts.push(new THREE.Vector3(to.x, 0, zB), to.clone());
  a.path = pts;
};
const compOf = (a) => S.comps.find((c) => c.id === a.job);
const where = (a) => {
  const h = hour(); const c = compOf(a); const working = !!(c && !c.paused);
  if (a.leaving) return { k: 'exit', doing: 'quitte la ville', working: false };
  if (h >= 23 || h < 6) return { k: 'home', sub: 'bed', doing: 'dort dans son lit', working };
  if (h >= 21) return { k: 'home', sub: 'sofa', doing: 'regarde la télé dans son canapé', working };
  if (h === 6) return { k: 'home', sub: 'kitchen', doing: 'prend son petit-déjeuner', working };
  if (S.sent[a.id]) return { k: 'cafe', doing: 'fait une pause au café (envoyé par toi)', working };
  if (!working) return { k: a.fav, doing: (c ? c.name + ' est en pause' : 'sans travail') + ', ' + PLACES[a.fav].toLowerCase(), working };
  if (h === 7) return { k: 'home', sub: 'kitchen', doing: 'prend son café à la cuisine', working };
  if (h === 12) return { k: 'cafe', doing: 'déjeune au café', working };
  if (h >= 18) return { k: a.fav, doing: 'se détend : ' + PLACES[a.fav].toLowerCase(), working };
  const m = S.min % 60, hs = (a.id + h).split('').reduce((x, ch) => x + ch.charCodeAt(0), 0);
  if (hs % 10 < 3 && m > 15 && m < 42) return { k: 'break', doing: 'fait une pause devant ' + c.name, working };
  return { k: 'job', doing: 'travaille à son bureau chez ' + c.name, working };
};
const freeSpot = (a, tag, n) => { const used = S.agents.filter((b) => b !== a && b.spotTag === tag).map((b) => b.spotI); let i = 0; while (used.indexOf(i) >= 0 && i < n) i++; return i; };
const targetFor = (a, w) => {
  if (w.k === 'exit') return { p: new THREE.Vector3(95, 0, 0) };
  if (w.k === 'home') { const H0 = houses[a.house]; return { bld: 'h' + a.house, p: H0.doorOut.clone(), inner: [H0.doorIn.clone()], spot: H0.spots[w.sub] }; }
  if (w.k === 'job') { const C = comps[a.job]; const k = S.agents.filter((b) => b.job === a.job).indexOf(a) % C.spots.length; return { bld: 'c' + a.job, p: C.doorOut.clone(), inner: [C.doorIn.clone()], spot: C.spots[k] }; }
  if (w.k === 'break') { const L = COMP_LOTS[compOf(a).lot]; const k = S.agents.indexOf(a); return { p: new THREE.Vector3(L.x - 4 + (k % 4) * 2.6, 0, L.z + (7.8 + (k % 2) * 1.2) * L.face) }; }
  if (w.k === 'cafe' || w.k === 'jeux' || w.k === 'biblio') {
    const P = PLACE_IN[w.k]; const i = freeSpot(a, w.k, P.spots.length + (w.k === 'cafe' ? CAFE_SPOTS.length : 0)); a.spotTag = w.k; a.spotI = i;
    if (i < P.spots.length) return { bld: 'p' + w.k, p: P.doorOut.clone(), inner: [P.doorIn.clone()], spot: P.spots[i] };
    const j = i - P.spots.length; const q = CAFE_SPOTS[j % CAFE_SPOTS.length].clone(); if (j >= CAFE_SPOTS.length) q.x += 0.8; return { p: q, terrace: true };
  }
  if (w.k === 'parc') return { p: parcSpot(S.agents.indexOf(a) + 3) };
  return { p: parcSpot(0) };
};
const keyOf = (a, w) => w.k + (w.sub || '') + (w.k === 'job' || w.k === 'break' ? a.job : '');
const standPose = (a) => { a.body.rotation.x = 0; a.body.position.y = 0; };
const update = (a, dt) => {
  const w = where(a); a.w = w;
  const key = keyOf(a, w);
  if (key !== a.goalKey) {
    a.goalKey = key; a.spotK = w.k; if (['cafe', 'jeux', 'biblio'].indexOf(w.k) < 0) a.spotTag = null;
    const t = targetFor(a, w); a.goalSpot = t.spot || null; a.terrace = !!t.terrace;
    a.pose = 'walk'; standPose(a);
    if (a.inside && t.bld && t.bld === a.bld) { a.path = [t.spot.p.clone()]; }
    else {
      const pre = a.inside && a.exitPts ? a.exitPts : [];
      plan(a, t.p, pre);
      if (t.inner) { a.path.push(...t.inner.map((v) => v.clone()), t.spot.p.clone()); }
    }
    a.inside = false; a.goalBld = t.bld || null;
    a.exitPts = t.inner ? [t.inner[0].clone(), t.p.clone()] : null;
  }
  const sp = 7 * dt;
  if (a.path.length) {
    const tgt = a.path[0]; const p = a.root.position;
    const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.2) { a.path.shift(); if (!a.path.length) arrive(a); }
    else {
      const s = Math.min(sp, d); p.x += dx / d * s; p.z += dz / d * s;
      const ang = Math.atan2(dx, dz); let da = ang - a.root.rotation.y; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; a.root.rotation.y += da * Math.min(1, dt * 10);
      a.phase += dt * 11; a.body.rotation.x = 0;
      const sw = Math.sin(a.phase) * 0.7; a.legL.rotation.x = sw; a.legR.rotation.x = -sw; a.armL.rotation.x = -sw * 0.8; a.armR.rotation.x = sw * 0.8; a.body.position.y = Math.abs(Math.cos(a.phase)) * 0.06;
    }
  } else {
    a.phase += dt * 2;
    if (a.pose === 'sit') {
      a.body.rotation.x = 0; a.body.position.y = -0.42; a.legL.rotation.x = a.legR.rotation.x = -Math.PI / 2;
      const ty = a.act === 'type' ? Math.sin(a.phase * 7) * 0.12 : (a.act === 'read' ? 0 : Math.sin(a.phase * 1.7) * 0.25);
      a.armL.rotation.x = -1.15 + ty; a.armR.rotation.x = -1.15 - ty;
    } else if (a.pose === 'lie') {
      a.body.rotation.x = -Math.PI / 2; a.body.position.y = 0.68; a.legL.rotation.x = a.legR.rotation.x = 0; a.armL.rotation.x = a.armR.rotation.x = 0;
    } else {
      a.body.rotation.x = 0; a.legL.rotation.x *= 0.8; a.legR.rotation.x *= 0.8; a.body.position.y = 0;
      if (a.act === 'play') { const j = Math.sin(a.phase * 9) * 0.15; a.armL.rotation.x = -1.0 + j; a.armR.rotation.x = -1.0 - j; }
      else {
        const talk = a.spotK === 'cafe' || a.spotK === 'break' ? Math.sin(a.phase * 1.7) * 0.5 : Math.sin(a.phase) * 0.08;
        a.armR.rotation.x = -Math.abs(talk); a.armL.rotation.x = Math.sin(a.phase * 0.7) * 0.05;
      }
    }
    if (a.spotK === 'cafe' && a.terrace) { const c = new THREE.Vector3(-16, 0, 14 - 6.4); a.root.rotation.y = Math.atan2(c.x - a.root.position.x, c.z - a.root.position.z); }
    if (a.spotK === 'parc') { a.wander -= dt; if (a.wander <= 0) { a.wander = 4 + Math.random() * 5; const q = parcSpot(Math.floor(Math.random() * 50)); a.path = [q]; a.pose = 'walk'; } }
  }
  const sleeping = w.k === 'home' && w.sub === 'bed';
  a.eyes.forEach((e) => { e.scale.y = sleeping ? 0.15 : (Math.sin(a.phase * 0.9 + 1) > 0.97 ? 0.15 : 1); });
};
const arrive = (a) => {
  if (a.goalSpot && a.goalBld) {
    a.root.position.copy(a.goalSpot.p); a.root.rotation.y = a.goalSpot.ry; a.pose = a.goalSpot.pose; a.act = a.goalSpot.act || null;
    a.inside = true; a.bld = a.goalBld;
  } else { a.pose = 'stand'; a.act = null; }
  if (a.leaving) { removeAgent(a); }
};
const removeAgent = (a) => {
  scene.remove(a.root); a.lab.remove(); if (a.chip) a.chip.remove();
  for (let i = pickables.length - 1; i >= 0; i--) if (pickables[i].userData.kind === 'agent' && pickables[i].userData.id === a.id) pickables.splice(i, 1);
  S.agents = S.agents.filter((b) => b !== a);
  if (houses[a.house]) { scene.remove(houses[a.house].g); delete houses[a.house]; }
  if (S.sel && S.sel.id === a.id) S.sel = { kind: 'journal' };
  render();
};

// ---------- camera control ----------
const cam = { target: new THREE.Vector3(-34, 0, -22), r: 62, th: 0.55, ph: 0.9 };
const applyCam = () => {
  cam.ph = Math.max(0.25, Math.min(1.38, cam.ph)); cam.r = Math.max(14, Math.min(260, cam.r));
  camera.position.set(cam.target.x + cam.r * Math.sin(cam.ph) * Math.sin(cam.th), cam.target.y + cam.r * Math.cos(cam.ph), cam.target.z + cam.r * Math.sin(cam.ph) * Math.cos(cam.th));
  camera.lookAt(cam.target);
};
let drag = null; const pointers = new Map();
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, pan: e.button === 2 || e.shiftKey, moved: false };
  canvas.classList.add('drag');
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const prev = pointers.get(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [p1, p2] = [...pointers.values()]; const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
    if (drag.pinch) cam.r *= drag.pinch / d; drag.pinch = d; drag.moved = true; applyCam(); return;
  }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
  if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 5) drag.moved = true;
  if (drag.pan) {
    S.follow = false; syncFollow();
    const k = cam.r / 600; const fx = Math.cos(cam.th), fz = -Math.sin(cam.th);
    cam.target.x -= (dx * fx - dy * Math.sin(cam.th)) * k; cam.target.z -= (dx * fz - dy * Math.cos(cam.th)) * k;
  } else { cam.th -= dx * 0.006; cam.ph -= dy * 0.005; }
  applyCam();
});
const endDrag = (e) => {
  pointers.delete(e.pointerId); canvas.classList.remove('drag');
  if (drag && !drag.moved && e.type === 'pointerup') pick(e.clientX, e.clientY);
  if (!pointers.size) drag = null;
};
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.r *= Math.exp(e.deltaY * 0.001); applyCam(); }, { passive: false });
const ray = new THREE.Raycaster(); const mv = new THREE.Vector2();
const pick = (x, y) => {
  const r = canvas.getBoundingClientRect(); mv.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mv, camera);
  const hit = ray.intersectObjects(pickables.filter((o) => { let v = true; o.traverseAncestors((p) => { if (p.visible === false) v = false; }); return v; }), false)[0];
  if (!hit) return;
  const u = hit.object.userData; S.confirm = null;
  if (u.kind === 'agent') S.sel = S.agents.find((a) => a.id === u.id) ? { kind: 'agent', id: u.id } : { kind: 'sub', id: u.id };
  else if (u.kind === 'comp') S.sel = { kind: 'comp', id: u.id };
  else if (u.kind === 'house') { const o = S.agents.find((a) => a.house === u.id); if (o) S.sel = { kind: 'agent', id: o.id }; }
  else if (u.kind === 'place') S.sel = { kind: 'place', id: u.id };
  else if (u.kind === 'pop') S.sel = { kind: 'pop', id: u.id };
  showPanel();
  render();
};
const showPanel = () => { document.body.classList.remove('nopanel'); const bp = $('#bPanel'); if (bp) bp.textContent = '✕'; };

// ---------- log & actions ----------
const stamp = () => { const h = hour(), m = Math.floor(S.min % 60); return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; };
const log = (m) => { S.log.unshift({ t: stamp().slice(0, 3) + '00', m }); S.log = S.log.slice(0, 18); };
const freeHouse = () => { for (let i = 0; i < HOUSE_LOTS.length; i++) if (!S.agents.some((a) => a.house === i)) return i; return -1; };
const freeLot = () => { for (let i = 0; i < COMP_LOTS.length; i++) if (!S.comps.some((c) => c.lot === i)) return i; return -1; };
const addComp = (name, sector, color) => {
  const lot = freeLot(); if (lot < 0) return null;
  const c = { id: 'c' + Date.now(), name, sector, color, lot, paused: false, done: 0, total: 8, sante: 60, budget: '—', risque: 'Faible', pdg: ['Met en place le projet', 'Priorise les premières tâches'], dec: [], _new: { name, sector, color } };
  c.ceo = defCEO(c);
  S.comps.push(c); buildComp(c); comps[c.id].grow = 0.01; log('Un PDG prend la tête de ' + name + ' et peut décider seul de l\'opérationnel.'); return c;
};
const idleAgents = () => S.agents.filter((a) => a.id !== 'ideo' && !a.leaving && !(a.w && a.w.working));
const ideaNow = () => {
  const ideo = S.agents.find((a) => a.id === 'ideo'); const h = hour();
  const idle = idleAgents();
  if (!ideo || ideo.job || S.ideaOff || freeLot() < 0 || !idle.length || h < 8 || h > 20) return null;
  const idea = IDEAS[S.ideaIdx % IDEAS.length];
  const team = [ideo].concat(idle.slice(0, 2));
  idea.want.forEach((id) => { const c = S.agents.find((q) => q.id === id); if (c && team.length < 4 && team.indexOf(c) < 0) team.push(c); });
  return { idea, idle, team };
};
const act = {
  approve: () => { const I = ideaNow(); if (!I) return; const c = addComp(I.idea.name, I.idea.sector, '#1E3A8A'); I.team.forEach((a) => { a.job = c.id; a.tasks.push('Démarrer « ' + I.idea.name + ' »'); }); log('Tu as validé l\'idée d\'Ideo : « ' + I.idea.name + ' » se construit, avec ' + I.team.map((a) => a.name).join(', ') + '.'); S.sel = { kind: 'comp', id: c.id }; },
  other: () => { S.ideaIdx++; },
  later: () => { S.ideaOff = true; log('Tu as mis l\'idée d\'Ideo de côté.'); },
  cafe: (a) => { S.sent[a.id] = true; log(a.name + ' part prendre un café.'); },
  task: (a) => { const i = $('#tache'); const v = i && i.value.trim(); if (!v) return; a.tasks.push(v); log('Tu as confié à ' + a.name + ' : « ' + v + ' ».'); },
  done: (a, k) => { a.tasks.splice(k, 1); },
  leave: (a) => { const k = 'leave:' + a.id; if (S.confirm !== k) { S.confirm = k; return; } S.confirm = null; a.leaving = true; a.job = null; log(a.name + ' fait ses valises et quitte la ville.'); },
  toggleComp: (c) => {
    c.paused = !c.paused;
    const stat = c.paused ? 'en pause' : 'actif';
    log(c.name + (c.paused ? ' est mise en pause : volets fermés.' : ' rouvre ses portes.'));
    // Écriture réelle : si le pont PC est connecté et que l'entreprise correspond à un vrai projet,
    // on met à jour son statut dans le vault SecondBrain. Sinon, c'est une simulation locale.
    if (S.bridge && S.bridge.state === 'ok' && c.bridgeName) {
      log('↪ Écriture du vrai statut « ' + stat + ' » dans ton projet « ' + c.bridgeName + '»…');
      fetch(BRIDGE_URL + '/project/status', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: c.bridgeName, statut: stat }) })
        .then((r) => r.json()).then((d) => { log(d.ok ? '✅ Projet « ' + d.name + ' » : statut réel mis à jour (' + d.old + ' → ' + d.statut + ').' : '⚠ Écriture refusée : ' + (d.error || 'voir le PC')); if (S.save) S.save(); render(); })
        .catch((e) => { log('⚠ Statut non écrit (pont PC ?) : ' + (e.message || e)); render(); });
    } else if (c.bridgeName === undefined && BRIDGE_MAP[c.id]) {
      log('ℹ Changement local seulement. Clique « Se connecter au PC » (centre d\'appels) pour agir sur le vrai projet.');
    }
  },
  loadDetail: (c) => {
    if (!(S.bridge && S.bridge.state === 'ok' && c.bridgeName)) return;
    fetch(BRIDGE_URL + '/project/detail?name=' + encodeURIComponent(c.bridgeName), { cache: 'no-store' })
      .then((r) => r.json()).then((d) => { if (d.ok) { c.detail = d; render(); } else log('⚠ Activité : ' + (d.error || '')); })
      .catch((e) => log('⚠ Activité indisponible (pont PC ?) : ' + (e.message || e)));
  },
  giveTask: (c) => {
    const inp = $('#taskp'); const t = inp ? inp.value.trim() : '';
    if (!t) return;
    if (!(S.bridge && S.bridge.state === 'ok' && c.bridgeName)) { log('ℹ Connecte ton PC (centre d\'appels) pour envoyer une vraie tâche.'); return; }
    log('↪ Envoi de la tâche à « ' + c.bridgeName + ' »…');
    fetch(BRIDGE_URL + '/project/task', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: c.bridgeName, task: t }) })
      .then((r) => r.json()).then((d) => { log(d.ok ? '✅ Tâche ajoutée au projet « ' + d.name + ' » : ' + d.task : '⚠ Tâche refusée : ' + (d.error || '')); if (d.ok) { c.detail = null; act.loadDetail(c); } render(); })
      .catch((e) => { log('⚠ Tâche non envoyée (pont PC ?) : ' + (e.message || e)); render(); });
  },
  procRefresh: () => {
    if (!(S.bridge && S.bridge.state === 'ok')) return;
    fetch(BRIDGE_URL + '/proc', { cache: 'no-store' }).then((r) => r.json()).then((d) => { if (d.ok) { S.proc = d.procs; render(); } }).catch(() => {});
  },
  procAct: (c, action) => {
    if (!(S.bridge && S.bridge.state === 'ok')) { log('ℹ Connecte ton PC d\'abord (centre d\'appels).'); return; }
    log('↪ ' + (action === 'start' ? 'Démarrage' : 'Arrêt') + ' du service « ' + c.name + ' »…');
    fetch(BRIDGE_URL + '/proc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: c.id, action: action }) })
      .then((r) => r.json()).then((d) => { log(d.ok ? ('✅ ' + (d.msg || (action === 'start' ? 'Service lancé.' : 'Service arrêté.'))) : '⚠ ' + (d.error || 'échec')); setTimeout(() => act.procRefresh(), action === 'start' ? 3000 : 700); render(); })
      .catch((e) => { log('⚠ Action impossible (pont PC ?) : ' + (e.message || e)); render(); });
  },
  procStart: (c) => act.procAct(c, 'start'),
  procStop: (c) => act.procAct(c, 'stop'),
  openSite: (c) => { const p = (S.proc || []).find((x) => x.id === c.id); if (p && p.url) window.open(p.url, '_blank'); },
  dec: (c, i, ok) => { const d = c.dec[i]; if (!d) return; d.status = ok ? 'ok' : 'no'; const pr = c.ceo.n.split(' ')[0]; log('Décision chez ' + c.name + ' : tu as ' + (ok ? 'validé' : 'refusé') + ' « ' + d.t + ' ». ' + pr + ' applique.'); },
  resetAll: () => { if (S.confirm !== 'reset') { S.confirm = 'reset'; return; } try { localStorage.removeItem('ville_save_v1'); localStorage.removeItem('ville_phone'); } catch (x) {} location.reload(); },
  answerCall: () => { S.callAck = needs().filter((n) => n.g === 3).length; S.sel = { kind: 'callcenter' }; log('Tu as répondu au centre d\'appels : il te présente les besoins à trancher.'); },
  callTest: () => { const ph = $('#cc-phone'); if (ph) { S.phone = ph.value; try { localStorage.setItem('ville_phone', S.phone); } catch (x) {} } if (!S.phone) { S.fErr = 'Ajoute d\'abord ton numéro.'; log('Le centre d\'appels : aucun numéro enregistré pour le test.'); return; } log('📞 Simulation : assistant-personnel appellerait ' + S.phone + ' via Bland (réel : bland\\call.py --go). « Bonjour, un projet attend ta confirmation. »'); },
  connectPC: () => {
    S.bridge = { state: 'connecting' }; render();
    fetch(BRIDGE_URL + '/projects', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      if (!d || !d.projects) throw new Error('réponse inattendue');
      const n = applyBridge(d.projects);
      S.bridge = { state: 'ok', count: d.projects.length, synced: n, at: stamp() };
      log('✅ Connecté à ton PC : ' + d.projects.length + ' projets lus, ' + n + ' entreprises synchronisées.');
      if (S.save) S.save(); render();
      act.procRefresh();
    }).catch((e) => { S.bridge = { state: 'error', msg: String(e.message || e) }; log('⚠ Pont PC introuvable. Lance « python ville_bridge.py » sur ton PC.'); render(); });
  },
  callReal: () => {
    if (!S.phone) { S.fErr = 'Ajoute d\'abord ton numéro.'; return; }
    if (!S.bridge || S.bridge.state !== 'ok') { S.fErr = 'Connecte-toi d\'abord à ton PC.'; return; }
    if (S.confirm !== 'realcall') { S.confirm = 'realcall'; return; }
    S.confirm = null; S.fErr = '';
    const q = needs().filter((x) => x.g === 3);
    const task = 'Tu es l\'assistant personnel de maek. Appelle-le pour lui dire que ' + (q.length || 'des') + ' décision(s) importante(s) attendent dans sa ville : ' + q.slice(0, 3).map((x) => x.src).join(', ') + '. Demande-lui s\'il veut valider.';
    log('📞 Appel réel en cours vers ' + S.phone + ' via Bland…');
    fetch(BRIDGE_URL + '/call', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ number: S.phone, task, first: 'Bonjour maek, ici ton assistant personnel.', go: true }) })
      .then((r) => r.json()).then((d) => { log(d.ok ? '✅ Appel lancé via Bland. Ton téléphone va sonner.' : '⚠ Échec de l\'appel : ' + (d.error || 'voir le PC')); render(); })
      .catch((e) => { log('⚠ Appel impossible (pont PC ?) : ' + (e.message || e)); render(); });
  },
  callLater: () => { S.callAck = needs().filter((n) => n.g === 3).length; log('Tu as mis l\'appel du centre d\'appels de côté.'); },
  fire: (c, a) => { const k = 'fire:' + a.id; if (S.confirm !== k) { S.confirm = k; return; } S.confirm = null; a.job = null; log(a.name + ' est renvoyé(e) de ' + c.name + '.'); },
  hire: (c) => { const s = $('#hire'); const a = S.agents.find((q) => q.id === (s && s.value)); if (!a) return; a.job = c.id; log(a.name + ' est embauché(e) chez ' + c.name + '.'); },
  newAgent: () => {
    const name = $('#na-nom').value.trim(); if (!name) { S.fErr = 'Donne-lui au moins un nom.'; return; }
    const house = freeHouse(); if (house < 0) { S.fErr = 'Plus de maison libre dans le quartier.'; return; }
    const id = 'a' + Date.now();
    const a = { id, name, role: $('#na-role').value.trim() || 'Polyvalent', traits: [$('#na-t1').value, $('#na-t2').value], fav: $('#na-fav').value, job: null, house, skills: [['Apprentissage', 3], ['Organisation', 2], ['Communication', 2]], tasks: [], shirt: SHIRTS[S.agents.length % SHIRTS.length] };
    a._new = { name: a.name, role: a.role, traits: a.traits, fav: a.fav, skills: a.skills, shirt: a.shirt };
    S.agents.push(a); makePerson(a); a.root.position.set(95, 0, a.off); buildHouse(house, a).grow = 0.01;
    log(name + ' arrive en ville : sa maison se construit et il ou elle cherche du travail.'); S.sel = { kind: 'agent', id }; S.fErr = '';
  },
  newComp: () => {
    const name = $('#nc-nom').value.trim(); if (!name) { S.fErr = 'Donne un nom au projet.'; return; }
    const c = addComp(name, $('#nc-sec').value, SHIRTS[S.comps.length % SHIRTS.length]); if (!c) { S.fErr = 'Plus de terrain libre.'; return; }
    log('Nouvelle entreprise : « ' + name + ' » sort de terre dans le quartier des affaires.'); S.sel = { kind: 'comp', id: c.id }; S.fErr = '';
  },
  quickNew: (i) => {
    const d = NEWIDEAS[i]; const house = freeHouse(); if (house < 0) { S.fErr = 'Plus de maison libre dans le quartier.'; return; }
    const id = 'a' + Date.now();
    const a = { id, name: d.name, role: d.role, src: 'Nouvel agent créé depuis ' + d.from, traits: ['Motivé', 'Appliqué'], fav: d.fav, job: null, house, skills: [['Apprentissage', 4], ['Organisation', 3], ['Communication', 3]], tasks: [], shirt: SHIRTS[S.agents.length % SHIRTS.length] };
    a._new = { name: a.name, role: a.role, src: a.src, traits: a.traits, fav: a.fav, skills: a.skills, shirt: a.shirt };
    S.agents.push(a); makePerson(a); a.root.position.set(95, 0, a.off); buildHouse(house, a).grow = 0.01;
    log(d.name + ' arrive en ville (inspiré de ' + d.from + ') et cherche du travail.'); S.sel = { kind: 'agent', id }; S.fErr = '';
  }
};

// ---------- panel ----------
const panel = $('#panel');
const pips = (l, col) => '<span class="pips">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => '<i style="background:' + (k <= l ? col : '#E2E8F0') + '"></i>').join('') + '</span>';
const subRow = (a) => '<div class="item"><i style="width:12px;height:12px;border-radius:50%;background:' + a.shirt + '"></i><span class="grow"><b>' + esc(a.name) + '</b> · ' + esc(a.skill) + '</span><button data-a="openSub" data-id="' + a.id + '" style="min-height:32px">Voir</button></div>';
const compSubs = (c) => { const sub = SUBS.filter((a) => a.comp === c.id && !a.maint); const mn = SUBS.filter((a) => a.comp === c.id && a.maint); return (sub.length ? '<h3>Sous-agents à leur poste (' + sub.length + ')</h3>' + sub.map(subRow).join('') : '') + (mn.length ? '<h3>Entretien</h3>' + mn.map(subRow).join('') : ''); };
const leadSubs = (a) => { const cid = Object.keys(LEAD).find((k) => LEAD[k] === a.id); if (!cid) return ''; const sub = SUBS.filter((x) => x.comp === cid && !x.maint); const c = S.comps.find((x) => x.id === cid); return sub.length ? '<h3>Son équipe chez ' + esc(c.name) + ' (' + sub.length + ')</h3>' + sub.map(subRow).join('') : ''; };
const render = () => {
  const sel = S.sel || { kind: 'journal' }; let h = '';
  if (sel.kind === 'agent') {
    const a = S.agents.find((q) => q.id === sel.id); if (!a) { S.sel = { kind: 'journal' }; return render(); }
    const w = a.w || where(a); const c = compOf(a); const hr = hour();
    const energy = w.k === 'home' ? 100 : Math.max(10, 100 - (hr - 7) * 6);
    const needs = [['Énergie', energy, energy < 40 ? '#EA580C' : '#16A34A'], ['Vie sociale', w.k === 'cafe' || w.k === 'parc' ? 90 : (w.working ? 45 : 60), '#DB2777'], ['Plaisir', ['jeux', 'parc', 'biblio'].indexOf(w.k) >= 0 ? 90 : (w.working ? 40 : 55), '#7C3AED'], ['Envie de bosser', w.working ? 85 : (a.job ? 35 : 15), '#2563EB']];
    const lk = 'leave:' + a.id;
    h = '<div class="k">Agent</div><h2>' + esc(a.name) + '</h2><div>' + esc(a.role) + '</div><div style="font-size:12px;color:#4B5568">' + esc(a.src || 'Créé par toi dans la ville') + '</div>'
      + '<div class="chip" style="align-self:flex-start;background:#DBEAFE;color:#1E3A8A">En ce moment : ' + esc(w.doing) + '</div>'
      + '<div class="chips">' + a.traits.map((t) => '<span class="chip" style="background:#F5F3FF;color:#5B21B6">' + esc(t) + '</span>').join('') + '<span class="chip" style="background:#F1F5F9;color:#334155">aime : ' + esc(PLACES[a.fav]) + '</span></div>'
      + '<div class="grid2">' + needs.map((n) => '<div class="need"><div class="t"><b>' + n[0] + '</b><span>' + n[1] + ' %</span></div><div class="b"><i style="width:' + n[1] + '%;background:' + n[2] + '"></i></div></div>').join('') + '</div>'
      + '<div style="font-size:13px"><b>Travail :</b> ' + (c ? esc(c.name) + (c.paused ? ' (en pause)' : '') : 'sans emploi') + '<br><b>Maison :</b> chez ' + esc(a.name) + ', maison n°' + (a.house + 1) + '</div>'
      + '<h3>Compétences</h3>' + a.skills.map((s) => '<div class="row" style="font-size:12px"><span style="width:118px">' + esc(s[0]) + '</span>' + pips(s[1], a.shirt) + '<span style="width:34px;text-align:right">' + s[1] + '/10</span></div>').join('')
      + leadSubs(a)
      + (a.real ? '<div style="background:#ECFEFF;border:1px solid #A5F3FC;border-radius:10px;padding:10px;font-size:12px;color:#155E75"><b>🤖 Agent réel de ton Claude Code.</b> Utilisable depuis tout projet : « utilise l\'agent ' + esc(a.name) + ' pour… ». Fichier : <code>' + (a.id === 'facteur' ? '~/.claude/agents/facteur-whatsapp.md' : '~/.claude/agents/assistant-personnel.md') + '</code></div>'
          + '<h3>Ses règles</h3><div style="font-size:12px;color:#4B5568">' + (a.id === 'facteur' ? FW_RULES : AP_RULES).map((r) => '✓ ' + esc(r)).join('<br>') + '</div>'
          + '<button data-a="openCall" style="min-height:40px;background:#DCFCE7;border-color:#86EFAC;color:#166534;font-weight:700">📞 Voir le centre d\'appels</button>' : '')
      + '<h3>Tâches</h3>' + (a.tasks.length ? a.tasks.map((t, k) => '<div class="item"><b>' + (k ? 'À faire' : (w.working ? 'En cours' : 'En attente')) + '</b><span class="grow">' + esc(t) + '</span><button data-a="done" data-k="' + k + '" style="min-height:32px">Fait</button></div>').join('') : '<div style="font-size:12px;color:#4B5568">Rien à faire pour l\'instant.</div>')
      + '<label for="tache">Donner une tâche</label><div class="row"><input id="tache" placeholder="Ex. : préparer 3 idées de vidéos"><button class="pri" data-a="task">Donner</button></div>'
      + '<div class="row" style="flex-wrap:wrap"><button data-a="cafe">Envoyer au café</button><button data-a="follow">Suivre avec la caméra</button><button data-a="leave" class="' + (S.confirm === lk ? 'danger' : 'ghostdanger') + '">' + (S.confirm === lk ? 'Confirmer le départ' : 'Faire quitter la ville') + '</button></div>';
  } else if (sel.kind === 'comp') {
    const c = S.comps.find((q) => q.id === sel.id); if (!c) { S.sel = { kind: 'journal' }; return render(); }
    const staff = S.agents.filter((a) => a.job === c.id);
    const free = S.agents.filter((a) => a.job !== c.id && !a.leaving && (!a.job || (compOf(a) && compOf(a).paused)));
    const ce = c.ceo; const prenom = ce.n.split(' ')[0];
    const risC = { Faible: '#16A34A', Moyen: '#D97706', 'Élevé': '#DC2626' }[c.risque] || '#64748B';
    const santeC = c.sante >= 70 ? '#16A34A' : (c.sante >= 50 ? '#D97706' : '#DC2626');
    const tile = (lab, val, col) => '<div class="need" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:8px"><div class="t"><b>' + lab + '</b></div><div style="font-size:16px;font-weight:800;color:' + (col || '#1E293B') + '">' + val + '</div></div>';
    const waiting = (c.dec || []).filter((d) => d.status === null);
    h = '<div class="k">Entreprise · ' + esc(c.sector) + '</div><h2>' + esc(c.name) + '</h2>'
      + '<div style="font-size:13px;color:#4B5568">' + (c.paused ? 'En pause : volets fermés, les employés se détendent.' : (staff.length ? 'Ouverte : l\'équipe y travaille de 9 h à 17 h.' : 'Ouverte, mais personne n\'y travaille encore.')) + '</div>'
      + '<button class="pri" data-a="toggleComp" style="min-height:46px">' + (c.paused ? 'Rouvrir l\'entreprise' : 'Mettre l\'entreprise en pause') + '</button>'
      + (BRIDGE_MAP[c.id] ? '<div style="font-size:12px;' + (S.bridge && S.bridge.state === 'ok' && c.bridgeName ? 'color:#166534">🔗 Relié : ce bouton écrit le vrai statut de « ' + esc(c.bridgeName) + ' » dans ton vault.' : 'color:#92400E">⚠ Simulation : connecte ton PC (centre d\'appels) pour agir sur le vrai projet.') + '</div>' : '')
      + (function () {
          if (!(S.bridge && S.bridge.state === 'ok' && c.bridgeName)) return '';
          const p = (S.proc || []).find((x) => x.id === c.id);
          let ctrl;
          if (p && p.kind === 'service') {
            const dot = p.running ? '<span style="color:#16A34A;font-weight:700">● en marche</span>' : '<span style="color:#94A3B8;font-weight:700">● arrêté</span>';
            ctrl = '<div style="font-size:12px">Service local (port ' + p.port + ') : ' + dot + (p.beta ? ' <span style="color:#92400E">beta</span>' : '') + (p.cwd_ok === false ? ' <span style="color:#DC2626">· dossier introuvable</span>' : '') + '</div>'
              + '<div class="row">' + (p.running
                  ? '<button data-a="procStop" style="background:#FEE2E2;border-color:#FCA5A5;color:#991B1B;min-height:40px">■ Arrêter</button><button data-a="openSite" style="min-height:40px">Ouvrir</button>'
                  : '<button class="pri" data-a="procStart" style="min-height:40px">▶ Démarrer</button>') + '</div>';
          } else if (p && p.kind === 'web') {
            ctrl = '<div style="font-size:12px">En ligne sur Vercel — rien à lancer en local.</div><button data-a="openSite" style="background:#DBEAFE;border-color:#93C5FD;color:#1E3A8A;min-height:40px">🌐 Ouvrir le site</button>';
          } else {
            ctrl = '<div style="font-size:12px;color:#64748B">Pas de service à lancer pour ce projet (bibliothèque, conception ou outil).</div>';
          }
          const det = c.detail;
          const detHtml = det ? ('<div style="font-size:12px;color:#334155;background:#F8FAFC;border-radius:8px;padding:8px">'
              + '<div><b>Statut réel :</b> ' + esc(det.statut || '?') + '</div>'
              + (det.todos && det.todos.length ? ('<div style="margin-top:4px"><b>Prochaines actions :</b><ul style="margin:3px 0 0 16px;padding:0">' + det.todos.slice(0, 5).map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>') : '')
              + (det.journal && det.journal.length ? ('<div style="margin-top:4px"><b>Journal :</b><ul style="margin:3px 0 0 16px;padding:0">' + det.journal.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>') : '')
            + '</div>') : '<button data-a="loadDetail" style="min-height:40px">👁 Voir l\'activité réelle</button>';
          return '<div style="border:1px solid #CFF0E6;background:#F0FDFA;border-radius:12px;padding:10px;margin-top:6px;display:flex;flex-direction:column;gap:8px">'
            + '<div style="font-size:11px;font-weight:800;color:#0F766E;text-transform:uppercase;letter-spacing:.04em">🔗 Pilotage réel du projet</div>'
            + ctrl + detHtml
            + '<div style="font-size:12px"><b>Donner une tâche</b> — écrite dans la note du projet :</div>'
            + '<div class="row"><input id="taskp" placeholder="Ex : corriger la page Studio" style="flex:1;min-height:38px;padding:6px 8px;border:1px solid #CBD5E1;border-radius:8px"><button class="pri" data-a="giveTask" style="min-height:40px">Envoyer</button></div>'
            + '</div>';
        })()
      + (c.callcenter ? '<button data-a="openCall" style="min-height:40px;background:#DCFCE7;border-color:#86EFAC;color:#166534;font-weight:700">📞 Ouvrir la file des besoins (' + needs().length + ')</button>' : '')
      + '<div style="display:flex;gap:10px;align-items:center;background:#EEF2FF;border:1px solid #C7D2FE;border-radius:12px;padding:10px;margin-top:4px">'
        + '<div style="width:34px;height:34px;border-radius:50%;background:' + c.color + ';flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800">' + esc(prenom[0]) + '</div>'
        + '<div class="grow"><div style="font-size:11px;letter-spacing:.04em;color:#4338CA;font-weight:700">' + esc(ce.poste) + '</div><b>' + esc(ce.n) + '</b></div></div>'
      + '<div style="font-size:12px;color:#4B5568;margin-top:-2px">Compétences du PDG (inspiré de ' + esc(ce.from) + ')</div>'
      + ce.comp.map((s) => '<div class="row" style="font-size:12px"><span style="width:150px">' + esc(s[0]) + '</span>' + pips(s[1], c.color) + '<span style="width:34px;text-align:right">' + s[1] + '/10</span></div>').join('')
      + '<div class="chips">' + ce.traits.map((t) => '<span class="chip" style="background:#F5F3FF;color:#5B21B6">' + esc(t) + '</span>').join('') + '</div>'
      + '<h3>État du projet</h3>'
      + '<div class="grid2">' + tile('Avancement', c.done + ' / ' + c.total + ' étages', '#1E3A8A') + tile('Santé', c.sante + ' %', santeC) + tile('Budget', esc(c.budget), '#1E293B') + tile('Risque', esc(c.risque), risC) + '</div>'
      + '<div class="need"><div class="t"><b>Avancement</b><span>' + Math.round(c.done / c.total * 100) + ' %</span></div><div class="b"><i style="width:' + Math.round(c.done / c.total * 100) + '%;background:#1E3A8A"></i></div></div>'
      + '<h3>' + esc(prenom) + ' décide seul(e)</h3><div style="font-size:12px;color:#4B5568">Pour avancer vite, le PDG tranche l\'opérationnel sans te déranger.</div>'
      + (c.pdg || []).map((d) => '<div class="item" style="font-size:12px"><span style="color:#16A34A;font-weight:800;flex:none">✓</span><span class="grow">' + esc(d) + '</span></div>').join('')
      + '<h3>Décisions importantes · à valider par toi' + (waiting.length ? ' (' + waiting.length + ')' : '') + '</h3>'
      + (c.dec && c.dec.length ? c.dec.map((d, i) => {
          const st = d.status;
          const badge = st === 'ok' ? '<span class="chip" style="background:#DCFCE7;color:#166534">Validé ✓</span>' : (st === 'no' ? '<span class="chip" style="background:#FEE2E2;color:#991B1B">Refusé ✕</span>' : '');
          return '<div class="item" style="flex-direction:column;align-items:stretch;gap:6px;border:1px solid ' + (st ? '#E2E8F0' : '#FDE68A') + ';background:' + (st ? '#F8FAFC' : '#FFFBEB') + ';border-radius:10px;padding:10px">'
            + '<div><b style="font-size:13px">' + esc(d.t) + '</b></div>'
            + '<div style="font-size:12px;color:#4B5568">Pourquoi ça remonte : ' + esc(d.why) + '</div>'
            + (st ? '<div>' + badge + '</div>' : '<div class="row"><button class="pri" data-a="decOK" data-i="' + i + '">Valider</button><button class="ghostdanger" data-a="decNO" data-i="' + i + '" style="min-height:40px">Refuser</button></div>')
            + '</div>';
        }).join('') : '<div style="font-size:12px;color:#4B5568">Rien à valider pour l\'instant : ' + esc(prenom) + ' a le projet en main.</div>')
      + (function () { const want = wantStaff(c); const diff = staff.length - want; const txt = c.paused ? 'Projet en pause : ' + esc(prenom) + ' n\'embauche pas.' : (diff < 0 ? esc(prenom) + ' voit un sous-effectif (' + staff.length + '/' + want + ') et embauchera dès qu\'un agent est libre.' : (diff > 1 ? esc(prenom) + ' a une équipe en surplus et libérera un agent à sa prochaine analyse.' : esc(prenom) + ' estime l\'équipe bien dimensionnée (' + staff.length + '/' + want + ').')); return '<div class="chip" style="align-self:flex-start;background:#ECFEFF;color:#155E75">📊 Analyse du PDG : ' + txt + '</div><div style="font-size:12px;color:#4B5568">Le PDG analyse les besoins deux fois par jour et peut embaucher ou libérer un agent tout seul.</div>'; })()
      + '<h3>Employés (' + staff.length + ')</h3>' + (staff.length ? staff.map((a) => { const on = S.confirm === 'fire:' + a.id; return '<div class="item"><i style="width:12px;height:12px;border-radius:50%;background:' + a.shirt + '"></i><span class="grow"><b>' + esc(a.name) + '</b> · ' + esc(a.role) + '</span><button data-a="fire" data-id="' + a.id + '" class="' + (on ? 'danger' : 'ghostdanger') + '" style="min-height:32px">' + (on ? 'Confirmer' : 'Virer') + '</button></div>'; }).join('') : '<div style="font-size:12px;color:#4B5568">Personne ici. Embauche un agent ci-dessous.</div>')
      + compSubs(c)
      + '<label for="hire">Embaucher un agent</label>' + (free.length ? '<div class="row"><select id="hire">' + free.map((a) => '<option value="' + a.id + '">' + esc(a.name) + ' · ' + (a.job ? 'inactif' : 'sans travail') + '</option>').join('') + '</select><button class="pri" data-a="hire">Embaucher</button></div>' : '<div style="font-size:12px;color:#4B5568">Aucun agent disponible : crée-en un avec « + Agent ».</div>');
  } else if (sel.kind === 'place') {
    const here = S.agents.filter((a) => a.w && (a.w.k === sel.id));
    h = '<div class="k">Lieu de détente</div><h2>' + PLACES[sel.id] + '</h2><div style="font-size:13px;color:#4B5568">Les agents y vont pour déjeuner, se détendre après le travail, ou quand leur entreprise est en pause.</div>'
      + '<h3>Présents (' + here.length + ')</h3>' + (here.length ? here.map((a) => '<div class="item"><i style="width:12px;height:12px;border-radius:50%;background:' + a.shirt + '"></i><span class="grow"><b>' + esc(a.name) + '</b> · ' + esc(a.w.doing) + '</span></div>').join('') : '<div style="font-size:12px;color:#4B5568">Personne pour l\'instant.</div>');
  } else if (sel.kind === 'sub') {
    const a = SUBS.find((q) => q.id === sel.id); if (!a) { S.sel = { kind: 'journal' }; return render(); }
    const c = S.comps.find((x) => x.id === a.comp); const L = S.agents.find((x) => x.id === LEAD[a.comp]);
    h = '<div class="k">' + (a.maint ? 'Agent d\'entretien' : 'Sous-agent · employé') + '</div><h2>' + esc(a.name) + '</h2><div style="font-size:13px">' + esc(a.skill) + '</div>'
      + '<div class="chip" style="align-self:flex-start;background:' + (a.maint ? '#CCFBF1;color:#0F766E' : '#DBEAFE;color:#1E3A8A') + '">' + (a.maint ? 'Entretient ' + esc(c.name) + ' (8 h - 19 h)' : 'À son poste chez ' + esc(c.name) + ' (9 h - 17 h)') + '</div>'
      + (L ? '<div style="font-size:13px"><b>Son responsable :</b> ' + esc(L.name) + ' · ' + esc(L.role) + '</div>' : '')
      + '<div class="row" style="flex-wrap:wrap">' + (L ? '<button data-a="openAgent" data-id="' + L.id + '">Voir ' + esc(L.name) + '</button>' : '') + '<button data-a="openComp" data-id="' + a.comp + '">Voir l\'entreprise</button></div>'
      + '<div style="font-size:12px;color:#4B5568">Un sous-agent travaille à son bureau quand son entreprise est ouverte. Il ne vit pas en ville comme les agents.</div>';
  } else if (sel.kind === 'pop') {
    const q = POP[sel.id]; if (!q) { S.sel = { kind: 'journal' }; return render(); }
    const a = q.a; const col = GROUPC[a.g] || '#64748B';
    h = '<div class="k">Agent · ' + esc(a.g) + '</div><h2>' + esc(a.n) + '</h2><div style="font-size:13px;color:#4B5568">' + esc(a.d || 'Agent de ton Claude.') + '</div>'
      + '<div class="chip" style="align-self:flex-start;background:' + col + '22;color:' + col + '">' + (a.g === 'manuel' ? 'Installé à la main (~/.claude)' : 'Plugin ' + esc(a.g)) + '</div>'
      + '<div style="font-size:12px;color:#4B5568">C\'est l\'un de tes 164 agents. Ils vivent sur l\'Agora, au sud de la ville.</div>'
      + '<button class="pri" data-a="annu">Voir l\'annuaire complet</button>';
  } else if (sel.kind === 'annuaire') {
    const ql = (S.annuQ || '').toLowerCase();
    const ag = AGENTS.filter((a) => !ql || (a.n + ' ' + (a.d || '') + ' ' + a.g).toLowerCase().indexOf(ql) >= 0);
    h = '<div class="k">Inventaire de ton Claude</div><h2>Annuaire des agents</h2>'
      + '<div class="chips">' + [['plugins', TOTALS.plugins], ['skills', TOTALS.skills], ['agents', TOTALS.agents], ['commandes', TOTALS.cmds]].map((c) => '<span class="chip" style="background:#EEF2FF;color:#3730A3">' + c[1] + ' ' + c[0] + '</span>').join('') + '</div>'
      + '<h3>Plugins (' + PLUGINS.length + ')</h3>' + PLUGINS.map((pl) => '<div class="item" style="font-size:12px"><span class="grow"><b>' + esc(pl.n) + '</b> <small style="color:#64748B">v' + esc(pl.v) + '</small></span><span style="color:#4B5568">' + pl.sk + ' sk · ' + pl.ag + ' ag · ' + pl.cmd + ' cmd</span></div>').join('')
      + '<h3>Agents (' + ag.length + ' / ' + AGENTS.length + ')</h3>'
      + '<input id="annu-search" placeholder="Rechercher un agent…" value="' + esc(S.annuQ || '') + '">'
      + ag.slice(0, 60).map((a) => '<div class="item" style="font-size:12px"><i style="width:10px;height:10px;border-radius:50%;background:' + (GROUPC[a.g] || '#64748B') + ';flex:none"></i><span class="grow"><b>' + esc(a.n) + '</b> · ' + esc(a.d || '') + '</span></div>').join('')
      + (ag.length > 60 ? '<div style="font-size:12px;color:#4B5568">… affine ta recherche pour voir les ' + (ag.length - 60) + ' autres.</div>' : (ag.length ? '' : '<div style="font-size:12px;color:#4B5568">Aucun agent ne correspond.</div>'));
  } else if (sel.kind === 'callcenter') {
    const cc = S.comps.find((x) => x.id === 'bland'); const ce = cc ? cc.ceo : null;
    const q = needs(); const gC = { 3: '#DC2626', 2: '#D97706', 1: '#2563EB' };
    h = '<div class="k">Entreprise · Appels</div><h2>📞 Centre d\'appels</h2>'
      + '<div style="font-size:13px;color:#4B5568">Il surveille les besoins de <b>tous tes projets</b>. Pour une <b>décision d\'évolution</b>, les PDG tranchent seuls. Quand un projet a besoin de <b>ta confirmation pour avancer</b>, ton agent <b>assistant-personnel</b> t\'appelle via <b>Bland</b> (vrais appels : <code>bland\\call.py --go</code>).</div>'
      + '<div style="background:#ECFEFF;border:1px solid #A5F3FC;border-radius:10px;padding:8px;font-size:12px;color:#155E75">✅ Les vrais appels existent déjà : ton agent <b>assistant-personnel</b> (<code>~/.claude/agents/</code>) lance <code>bland\\call.py</code>. Cette page déclenche la demande ; l\'appel réel part de ton PC.</div>'
      + (function () {
          const b = S.bridge || {};
          const line = b.state === 'ok' ? '<div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:8px;font-size:12px;color:#166534"><b>🔗 Connecté à ton PC</b> · ' + b.count + ' projets lus, ' + b.synced + ' synchronisés (' + b.at + '). Les statuts de tes entreprises suivent ton vault.</div>'
            : b.state === 'connecting' ? '<div style="font-size:12px;color:#4B5568">Connexion au PC…</div>'
            : b.state === 'error' ? '<div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:10px;padding:8px;font-size:12px;color:#991B1B">Pont PC introuvable. Sur ton PC : <code>python C:\\Users\\M12K\\bland\\ville_bridge.py</code>, puis reclique.</div>'
            : '<div style="font-size:12px;color:#4B5568">Lance <code>python ville_bridge.py</code> sur ton PC, puis connecte-toi pour synchroniser tes vrais projets et activer les vrais appels.</div>';
          return '<h3>Connexion au PC (synchro + vrais appels)</h3>' + line
            + '<div class="row" style="flex-wrap:wrap"><button class="pri" data-a="connectPC">' + (b.state === 'ok' ? 'Resynchroniser' : 'Se connecter au PC') + '</button>'
            + (b.state === 'ok' ? '<button data-a="callReal" class="' + (S.confirm === 'realcall' ? 'danger' : 'ghostdanger') + '" style="min-height:40px">' + (S.confirm === 'realcall' ? 'Confirmer : m\'appeler pour de vrai' : '📞 M\'appeler maintenant (vrai appel)') + '</button>' : '') + '</div>'
            + (S.fErr ? '<div style="color:#B91C1C;font-size:12px">' + esc(S.fErr) + '</div>' : '');
        })()
      + '<label for="cc-phone">Ton vrai numéro (pour les appels de confirmation)</label>'
      + '<div class="row"><input id="cc-phone" placeholder="+237 6 XX XX XX XX" value="' + esc(S.phone || '') + '"><button class="pri" data-a="callTest">Simuler un appel</button></div>'
      + '<div style="font-size:12px;color:' + (S.phone ? '#166534' : '#B45309') + '">' + (S.phone ? 'assistant-personnel appellera le ' + esc(S.phone) + ' pour chaque décision importante.' : 'Ajoute ton numéro pour activer les appels de confirmation.') + '</div>'
      + '<h3>Les facultés de ton assistant-personnel</h3>'
      + '<div style="font-size:12px;color:#4B5568">C\'est « son job » : l\'agent que tu viens de créer. Source : ton second cerveau (« Facultés Claude »).</div>'
      + FACULTES.map((f) => '<div class="item" style="font-size:12px;align-items:flex-start"><span style="flex:none;font-size:15px">' + f[0] + '</span><span class="grow"><b>' + esc(f[1]) + '</b><br><span style="color:#4B5568">' + esc(f[2]) + '</span></span></div>').join('')
      + '<h3>Ses règles</h3>'
      + '<div style="font-size:12px;color:#4B5568">' + AP_RULES.map((r) => '✓ ' + esc(r)).join('<br>') + '</div>'
      + '<h3>Les agents réels</h3>'
      + '<div class="item" style="font-size:12px"><span style="flex:none;font-size:15px">📞</span><span class="grow"><b>assistant-personnel</b><br><span style="color:#4B5568">Les appels (Bland), alertes et reprise après limite.</span></span><button data-a="openAgent" data-id="assistperso" style="min-height:32px">Voir</button></div>'
      + '<div class="item" style="font-size:12px"><span style="flex:none;font-size:15px">📨</span><span class="grow"><b>facteur-whatsapp</b><br><span style="color:#4B5568">Les messages WhatsApp (un destinataire, sur ordre explicite).</span></span><button data-a="openAgent" data-id="facteur" style="min-height:32px">Voir</button></div>'
      + '<div style="font-size:11px;color:#94A3B8;margin-top:2px">Agents réels de ton Claude Code (~/.claude/agents/), utilisables depuis « utilise l\'agent … pour… ».</div>'
      + (ce ? '<div style="display:flex;gap:10px;align-items:center;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:12px;padding:10px"><div style="width:34px;height:34px;border-radius:50%;background:#0284C7;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800">' + esc(ce.n[0]) + '</div><div class="grow"><div style="font-size:11px;color:#1D4ED8;font-weight:700">' + esc(ce.poste) + '</div><b>' + esc(ce.n) + '</b></div></div>' : '')
      + '<h3>File des besoins (' + q.length + ')</h3>'
      + (q.length ? q.map((n) => '<div class="item" style="font-size:12px;border-left:3px solid ' + (gC[n.g] || '#64748B') + ';padding-left:8px"><span class="grow"><b>' + esc(n.kind) + '</b> · ' + esc(n.src) + '<br><span style="color:#4B5568">' + esc(n.t) + '</span></span><button data-a="openComp" data-id="' + n.cid + '" style="min-height:32px">Ouvrir</button></div>').join('') : '<div style="font-size:12px;color:#4B5568">Aucun besoin en attente. Le centre te laisse tranquille.</div>')
      + '<div style="font-size:12px;color:#4B5568;margin-top:4px">Les besoins rouges déclenchent un appel. Clique « Ouvrir » pour trancher.</div>';
  } else if (sel.kind === 'newAgent') {
    const T = ['Créatif', 'Rigoureux', 'Chaleureux', 'Bavard', 'Discret', 'Fonceur', 'Patient', 'Distrait', 'Perfectionniste', 'Visionnaire'];
    const opt = (sel0) => T.map((t) => '<option' + (t === sel0 ? ' selected' : '') + '>' + t + '</option>').join('');
    h = '<h2>Créer un agent</h2><div style="font-size:13px;color:#4B5568">Il arrive par l\'avenue, sa maison se construit, puis il cherche du travail.</div>'
      + '<label for="na-nom">Nom</label><input id="na-nom" placeholder="Ex. : Sami"><label for="na-role">Métier</label><input id="na-role" placeholder="Ex. : Analyste de données">'
      + '<div class="grid2"><div><label for="na-t1">Trait 1</label><select id="na-t1">' + opt('Créatif') + '</select></div><div><label for="na-t2">Trait 2</label><select id="na-t2">' + opt('Patient') + '</select></div></div>'
      + '<label for="na-fav">Loisir préféré</label><select id="na-fav"><option value="cafe">Café</option><option value="parc">Parc</option><option value="jeux">Salle de jeux</option><option value="biblio">Bibliothèque</option></select>'
      + '<button class="pri" data-a="newAgent" style="min-height:46px">Créer l\'agent</button><div style="color:#B91C1C;font-size:13px">' + esc(S.fErr) + '</div>'
      + '<h3>Idées d\'agents à partir de tes outils</h3><div style="font-size:12px;color:#4B5568">Un clic crée l\'agent, inspiré d\'un de tes plugins ou skills.</div>'
      + '<div class="chips">' + NEWIDEAS.map((d, i) => '<button data-a="quickNew" data-i="' + i + '" class="sug" title="' + esc(d.from) + '">+ ' + esc(d.name) + '<small>' + esc(d.role) + '</small></button>').join('') + '</div>';
  } else if (sel.kind === 'newComp') {
    h = '<h2>Créer une entreprise</h2><div style="font-size:13px;color:#4B5568">Un nouveau projet devient un immeuble qui sort de terre sur un terrain libre.</div>'
      + '<label for="nc-nom">Nom du projet</label><input id="nc-nom" placeholder="Ex. : Boutique en ligne"><label for="nc-sec">Secteur</label><select id="nc-sec"><option>Médias</option><option>Éducation</option><option>Messagerie</option><option>Voix</option><option>Édition</option><option>Autre</option></select>'
      + '<button class="pri" data-a="newComp" style="min-height:46px">Créer l\'entreprise</button><div style="color:#B91C1C;font-size:13px">' + esc(S.fErr) + '</div>';
  } else {
    const toDecide = S.comps.filter((c) => pend(c) > 0);
    const dash = toDecide.length
      ? '<div style="border:1px solid #FDE68A;background:#FFFBEB;border-radius:12px;padding:10px"><div style="font-weight:800;color:#92400E">⚠ Décisions importantes à valider (' + toDecide.reduce((s, c) => s + pend(c), 0) + ')</div><div style="font-size:12px;color:#4B5568">Les PDG gèrent le reste seuls. Clique pour trancher :</div>' + toDecide.map((c) => '<div class="item" style="font-size:12px"><span class="grow"><b>' + esc(c.name) + '</b> · ' + pend(c) + ' à voir</span><button class="pri" data-a="openComp" data-id="' + c.id + '" style="min-height:32px">Ouvrir</button></div>').join('') + '</div>'
      : '<div style="border:1px solid #BBF7D0;background:#F0FDF4;border-radius:12px;padding:10px;font-size:13px;color:#166534"><b>Tout est sous contrôle.</b> Tes PDG gèrent leurs projets ; rien n\'attend ta validation.</div>';
    const rk = S.confirm === 'reset';
    h = '<h2>Journal de la ville</h2>' + dash
      + '<div class="chip" style="align-self:flex-start;background:#F0FDF4;color:#166534">💾 Sauvegarde automatique activée</div>'
      + '<div style="font-size:13px;color:#4B5568;margin-top:2px">Clique sur un personnage, une entreprise ou un lieu pour l\'ouvrir.</div><ol class="log">' + S.log.map((e) => '<li><b>' + e.t + '</b><span>' + esc(e.m) + '</span></li>').join('') + '</ol>'
      + '<button data-a="resetAll" class="' + (rk ? 'danger' : 'ghostdanger') + '" style="min-height:40px">' + (rk ? 'Confirmer la réinitialisation' : 'Réinitialiser la ville') + '</button>';
  }
  const kid = document.activeElement && ['tache', 'annu-search', 'cc-phone'].indexOf(document.activeElement.id) >= 0 ? document.activeElement.id : null;
  const keep = kid ? $('#' + kid).value : null;
  panel.innerHTML = h;
  if (kid && $('#' + kid)) { const el = $('#' + kid); el.value = keep; el.focus(); try { el.setSelectionRange(keep.length, keep.length); } catch (e) {} }
  const I = ideaNow(); const box2 = $('#idea');
  if (I) {
    box2.innerHTML = '<div class="k" style="color:#1E3A8A">Initiative de Ideo · à valider</div><div style="font-size:18px;font-weight:800">« ' + esc(I.idea.name) + ' »</div>'
      + '<div style="font-size:13px">Ideo voit que ' + I.idle.map((a) => esc(a.name)).join(' et ') + ' n\'' + (I.idle.length > 1 ? 'ont' : 'a') + ' rien à faire. Il a fouillé ' + I.idea.src + ' et propose ce projet, parce qu\'' + I.idea.why + '.</div>'
      + '<div style="font-size:12px"><b>Équipe proposée :</b> ' + I.team.map((a) => esc(a.name)).join(', ') + '</div>'
      + '<div class="row" style="flex-wrap:wrap"><button class="pri" data-a="approve">Lancer ce projet</button><button data-a="other">Autre idée</button><button data-a="later">Pas maintenant</button></div>';
    box2.classList.add('show');
  } else box2.classList.remove('show');
  // appel entrant du centre d'appels (besoins urgents non vus)
  const box3 = $('#call'); const urgent = needs().filter((n) => n.g === 3);
  if (urgent.length > (S.callAck || 0) && S.sel.kind !== 'callcenter') {
    box3.innerHTML = '<div class="k" style="color:#166534">📞 Appel entrant · Centre d\'appels</div>'
      + '<div style="font-size:15px;font-weight:800">' + urgent.length + ' décision' + (urgent.length > 1 ? 's' : '') + ' importante' + (urgent.length > 1 ? 's' : '') + ' t\'attend' + (urgent.length > 1 ? 'ent' : '') + '</div>'
      + '<div style="font-size:12px;color:#4B5568">assistant-personnel a trié les besoins de tes projets : ' + urgent.slice(0, 3).map((n) => esc(n.src)).join(', ') + (urgent.length > 3 ? '…' : '') + '. Le reste, les PDG le gèrent seuls.' + (S.phone ? ' Appel vers ' + esc(S.phone) + '.' : '') + '</div>'
      + '<div class="row" style="flex-wrap:wrap"><button class="pri" data-a="answerCall">Répondre</button><button data-a="callLater">Plus tard</button></div>';
    box3.classList.add('show');
  } else box3.classList.remove('show');
};
const onAct = (e) => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const k = b.dataset.a; const sel = S.sel || {};
  const a = sel.kind === 'agent' ? S.agents.find((q) => q.id === sel.id) : null;
  const c = sel.kind === 'comp' ? S.comps.find((q) => q.id === sel.id) : null;
  if (k === 'follow') { S.follow = true; syncFollow(); }
  else if (k === 'done') act.done(a, +b.dataset.k);
  else if (k === 'fire') act.fire(c, S.agents.find((q) => q.id === b.dataset.id));
  else if (['toggleComp', 'hire', 'procStart', 'procStop', 'openSite', 'giveTask', 'loadDetail'].indexOf(k) >= 0) act[k](c);
  else if (k === 'decOK' || k === 'decNO') act.dec(c, +b.dataset.i, k === 'decOK');
  else if (['cafe', 'task', 'leave'].indexOf(k) >= 0) act[k](a);
  else if (k === 'quickNew') act.quickNew(+b.dataset.i);
  else if (k === 'openComp') { S.sel = { kind: 'comp', id: b.dataset.id }; }
  else if (k === 'openAgent') { S.sel = { kind: 'agent', id: b.dataset.id }; }
  else if (k === 'openSub') { S.sel = { kind: 'sub', id: b.dataset.id }; }
  else if (k === 'annu') { S.sel = { kind: 'annuaire' }; }
  else if (k === 'openCall') { S.sel = { kind: 'callcenter' }; }
  else if (k === 'answerCall') { act.answerCall(); }
  else if (k === 'callLater') { act.callLater(); }
  else if (k === 'callTest') { act.callTest(); }
  else if (k === 'connectPC') { act.connectPC(); }
  else if (k === 'callReal') { act.callReal(); }
  else act[k]();
  render();
  if (S.save) S.save();
};
panel.addEventListener('click', onAct); $('#idea').addEventListener('click', onAct); $('#call').addEventListener('click', onAct);
panel.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'tache') { const a = S.agents.find((q) => S.sel && q.id === S.sel.id); act.task(a); render(); }
  if (e.key === 'Enter' && e.target.id === 'taskp') { const c = S.comps.find((q) => S.sel && q.id === S.sel.id); if (c) { act.giveTask(c); } }
});
document.querySelectorAll('[data-sp]').forEach((b) => b.addEventListener('click', () => { S.speed = +b.dataset.sp; document.querySelectorAll('[data-sp]').forEach((x) => x.classList.toggle('on', x === b)); }));
$('#bAgent').onclick = () => { S.sel = { kind: 'newAgent' }; S.fErr = ''; showPanel(); render(); };
$('#bComp').onclick = () => { S.sel = { kind: 'newComp' }; S.fErr = ''; showPanel(); render(); };
$('#bLog').onclick = () => { S.sel = { kind: 'journal' }; showPanel(); render(); };
$('#bAnnu').onclick = () => { S.sel = { kind: 'annuaire' }; S.annuQ = ''; showPanel(); render(); };
$('#bCall').onclick = () => { S.sel = { kind: 'callcenter' }; showPanel(); render(); };
$('#bPanel').onclick = () => { const hid = document.body.classList.toggle('nopanel'); $('#bPanel').textContent = hid ? '☰' : '✕'; };
panel.addEventListener('input', (e) => { if (e.target.id === 'annu-search') { S.annuQ = e.target.value; render(); } else if (e.target.id === 'cc-phone') { S.phone = e.target.value; try { localStorage.setItem('ville_phone', S.phone); } catch (x) {} } });
const syncFollow = () => { $('#bFollow').classList.toggle('on', S.follow); };
$('#bFollow').onclick = () => { if (!S.sel || S.sel.kind !== 'agent') { S.sel = { kind: 'agent', id: 'openclaw' }; render(); } S.follow = !S.follow; if (S.follow && cam.r > 60) S.zoomTo = 34; syncFollow(); };

const shortStatus = (a) => {
  if (a.path.length) return 'en route';
  const w = a.w || {};
  if (w.k === 'home') return { bed: 'dort', sofa: 'regarde la télé', kitchen: 'petit-déj' }[w.sub] || 'chez soi';
  return { job: 'au bureau', cafe: 'au café', parc: 'au parc', jeux: 'joue', biblio: 'lit', break: 'en pause' }[w.k] || '';
};
const rosEl = $('#roster');
const roster = () => {
  S.agents.forEach((a) => {
    if (!a.chip) {
      const b = document.createElement('button'); b.className = 'who'; b.dataset.id = a.id;
      b.innerHTML = '<i style="background:' + a.shirt + '"></i><span><b>' + esc(a.name) + '</b><small></small></span>';
      rosEl.appendChild(b); a.chip = b;
    }
    const st = shortStatus(a); const sm = a.chip.querySelector('small'); if (sm.textContent !== st) sm.textContent = st;
    a.chip.classList.toggle('on', !!(S.sel && S.sel.id === a.id));
  });
};
rosEl.addEventListener('click', (e) => {
  const b = e.target.closest('button.who'); if (!b) return;
  S.sel = { kind: 'agent', id: b.dataset.id }; S.confirm = null; S.follow = true; syncFollow(); S.zoomTo = 30; render(); roster();
});
const CUT_LABEL = { auto: 'Intérieurs : auto', on: 'Intérieurs : ouverts', off: 'Intérieurs : fermés' };
const syncCut = () => { $('#bCut').textContent = CUT_LABEL[CUT.mode]; $('#bCut').classList.toggle('on', CUT.on); };
$('#bCut').onclick = () => { CUT.mode = { auto: 'on', on: 'off', off: 'auto' }[CUT.mode]; syncCut(); };

// ---------- direction : un PDG + l'état par entreprise ----------
S.comps.forEach((c) => { const b = BIZ[c.id] || {}; c.ceo = b.ceo || defCEO(c); c.sante = b.sante != null ? b.sante : 60; c.budget = b.budget || '—'; c.risque = b.risque || 'Faible'; c.pdg = b.pdg || ['Gère le quotidien du projet']; c.dec = (b.dec || []).map((d) => Object.assign({ status: null }, d)); });
try { S.phone = localStorage.getItem('ville_phone') || ''; } catch (x) { S.phone = ''; }
// ---------- sauvegarde automatique ----------
const SAVE_KEY = 'ville_save_v1';
S.save = () => {
  try {
    const snap = {
      v: 1, phone: S.phone || '', callAck: S.callAck || 0, ideaIdx: S.ideaIdx || 0, ideaOff: !!S.ideaOff,
      comps: S.comps.map((c) => ({ id: c.id, paused: !!c.paused, done: c.done, sante: c.sante, risque: c.risque, dec: (c.dec || []).map((d) => d.status), _new: c._new || 0 })),
      agents: S.agents.map((a) => ({ id: a.id, job: a.job || null, tasks: a.tasks || [], _new: a._new || 0 }))
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
  } catch (x) {}
};
const loadState = () => {
  let snap; try { snap = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (x) { snap = null; }
  if (!snap || snap.v !== 1) return;
  try {
    if (snap.phone) S.phone = snap.phone;
    S.callAck = snap.callAck || 0; S.ideaIdx = snap.ideaIdx || 0; S.ideaOff = !!snap.ideaOff;
    // 1) recréer les entreprises créées par toi
    (snap.comps || []).forEach((sc) => { if (sc._new && !S.comps.find((c) => c.id === sc.id)) { const c = addComp(sc._new.name, sc._new.sector, sc._new.color); if (c) c.id = sc.id; } });
    // 2) recréer les agents créés par toi
    (snap.agents || []).forEach((sa) => {
      if (sa._new && !S.agents.find((a) => a.id === sa.id)) {
        const house = freeHouse(); if (house < 0) return; const d = sa._new;
        const a = { id: sa.id, name: d.name, role: d.role, src: d.src || 'Créé par toi dans la ville', traits: d.traits || ['Motivé', 'Appliqué'], fav: d.fav || 'cafe', job: null, house, skills: d.skills || [['Apprentissage', 3]], tasks: [], shirt: d.shirt || SHIRTS[S.agents.length % SHIRTS.length], _new: d };
        S.agents.push(a); makePerson(a); a.root.position.set(95, 0, a.off); buildHouse(house, a).grow = 1;
      }
    });
    // 3) appliquer l'état sauvegardé
    (snap.comps || []).forEach((sc) => { const c = S.comps.find((q) => q.id === sc.id); if (!c) return; c.paused = !!sc.paused; if (typeof sc.done === 'number') c.done = sc.done; if (typeof sc.sante === 'number') c.sante = sc.sante; if (sc.risque) c.risque = sc.risque; if (c.dec && sc.dec) sc.dec.forEach((st, i) => { if (c.dec[i]) c.dec[i].status = st; }); if (comps[c.id]) rebuildHeight(c); });
    (snap.agents || []).forEach((sa) => { const a = S.agents.find((q) => q.id === sa.id); if (!a) return; a.job = sa.job; a.tasks = sa.tasks || []; });
    log('Ville restaurée depuis ta dernière sauvegarde.');
  } catch (x) {}
};
log('Le centre d\'appels est en service : il surveille tes projets et t\'appelle pour les décisions importantes.');
// ---------- build world ----------
S.agents.forEach((a) => { makePerson(a); });
S.agents.forEach((a) => buildHouse(a.house, a));
S.comps.forEach(buildComp);
Object.keys(SUBDEF).forEach((cid) => { if (comps[cid]) SUBDEF[cid].forEach((d, i) => makeSub(cid, d, 5 - i)); });
S.comps.forEach((c) => { if (comps[c.id]) makeMaint(c.id); });
// ---------- population : les 164 agents ----------
const GROUPC = { manuel: '#64748B', ecc: '#2563EB', 'backend-development': '#16A34A', 'agent-teams': '#DB2777', 'full-stack-orchestration': '#F59E0B', caveman: '#92400E', 'javascript-typescript': '#CA8A04', codex: '#0EA5E9' };
const AGORA = { x: -8, z: 72, w: 74, d: 22 };
plane(AGORA.w + 8, AGORA.d + 8, mat('#D8C7A8'), AGORA.x, 0.05, AGORA.z);
cyl(3.4, 3.8, 0.4, mat('#EEE8DD'), AGORA.x, 0.25, AGORA.z, scene, 28);
cyl(0.5, 0.65, 2.2, mat('#94A3B8'), AGORA.x, 1.35, AGORA.z); sph(1.15, mat('#60A5FA', { roughness: 0.2 }), AGORA.x, 2.7, AGORA.z);
(() => { const sg = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), new THREE.MeshBasicMaterial({ map: textTex('Agora des agents', '#3B2F1A', '#FDE68A', 512, 82, 46), transparent: true })); sg.position.set(AGORA.x, 4.2, AGORA.z); sg.rotation.y = 0; scene.add(sg); })();
const POP = [];
const popRand = () => { for (let k = 0; k < 6; k++) { const x = AGORA.x + (Math.random() - 0.5) * AGORA.w, z = AGORA.z + (Math.random() - 0.5) * AGORA.d; if (Math.hypot(x - AGORA.x, z - AGORA.z) > 4.2) return new THREE.Vector3(x, 0, z); } return new THREE.Vector3(AGORA.x + 8, 0, AGORA.z + 8); };
AGENTS.forEach((a, i) => {
  const g = new THREE.Group(); const col = GROUPC[a.g] || '#64748B'; const sk = SKINS[i % SKINS.length];
  cyl(0.24, 0.3, 1.0, mat(col), 0, 0.7, 0, g, 7); sph(0.26, mat(sk), 0, 1.4, 0, g);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.userData = { kind: 'pop', id: i }; pickables.push(o); } });
  g.scale.setScalar(1.15); const q0 = popRand(); g.position.copy(q0); g.rotation.y = Math.random() * 6.28; scene.add(g);
  POP.push({ i, g, a, tgt: popRand(), spd: 1.3 + Math.random() * 1.4, wait: Math.random() * 4 });
});
const popLab = document.createElement('div'); popLab.className = 'lab'; popLab.style.display = 'none'; $('#labels').appendChild(popLab);
S.agents.forEach((a) => { const w = where(a); a.w = w; const t = targetFor(a, w); a.goalKey = keyOf(a, w); a.spotK = w.k; a.terrace = !!t.terrace; if (t.spot && t.bld) { a.goalSpot = t.spot; a.goalBld = t.bld; a.exitPts = [t.inner[0].clone(), t.p.clone()]; arrive(a); } else { a.root.position.copy(t.p); a.pose = 'stand'; } });
const compLabs = {};

// ---------- loop ----------
const sky = { night: new THREE.Color('#0B1026'), dawn: new THREE.Color('#F6A96B'), day: new THREE.Color('#9BD3F5') };
const tmpV = new THREE.Vector3();
const resize = () => { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
window.addEventListener('resize', resize); resize(); applyCam();
let last = performance.now(), lastHour = hour(), uiT = 0, rosT = 9;
const lab = (el, pos, html, cls) => {
  tmpV.copy(pos).project(camera);
  if (tmpV.z > 1 || tmpV.x < -1.2 || tmpV.x > 1.2 || tmpV.y < -1.2 || tmpV.y > 1.2) { el.style.display = 'none'; return; }
  el.style.display = ''; el.style.left = ((tmpV.x + 1) / 2 * window.innerWidth) + 'px'; el.style.top = ((1 - tmpV.y) / 2 * window.innerHeight) + 'px';
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
  if (el._c !== cls) { el.className = cls; el._c = cls; }
};
const frame = (now) => {
  const dtR = Math.min(0.05, (now - last) / 1000); last = now;
  const dt = dtR * S.speed;
  S.min = (S.min + dt * 5) % 1440; // 1 game hour = 12 s at ×1
  const h = hour();
  if (h !== lastHour) {
    lastHour = h; S.sent = {}; S.confirm = null;
    const msgs = { 8: 'Les agents partent au travail.', 9: 'La journée de travail commence.', 12: 'Pause déjeuner : tout le monde file au café.', 13: 'Retour au travail.', 18: 'Fin de journée : place aux loisirs.', 21: 'Tout le monde rentre dormir.' };
    if (msgs[h]) log(msgs[h]);
    if (h >= 9 && h < 18 && Math.random() < 0.25) { const oc = S.comps.filter((c) => !c.paused); if (oc.length) { const c = oc[Math.floor(Math.random() * oc.length)]; log('Le concierge effectue une maintenance ' + (Math.random() < 0.5 ? 'préventive' : 'curative') + ' chez ' + c.name + '.'); } }
    S.comps.forEach((c) => { if (!c.paused && S.agents.some((a) => a.job === c.id) && h === 17 && Math.random() < 0.35 && c.done < c.total) { c.done++; log(c.name + ' gagne un étage : un jalon franchi !'); rebuildHeight(c); } });
    if (h === 10 || h === 16) pdgManage();
    render();
    if (S.save) S.save();
  }
  S.agents.slice().forEach((a) => update(a, dt));
  // sky and light
  const t = S.min / 60; const el = Math.sin((t - 6) / 12 * Math.PI);
  const day = Math.max(0, Math.min(1, el * 1.6 + 0.15));
  H.night = day < 0.35;
  const col = day > 0.6 ? sky.day.clone() : (day > 0.2 ? sky.dawn.clone().lerp(sky.day, (day - 0.2) / 0.4) : sky.night.clone().lerp(sky.dawn, day / 0.2));
  scene.background = col; scene.fog.color.copy(col); document.body.style.background = '#' + col.getHexString();
  sun.position.set(Math.cos((t - 6) / 12 * Math.PI) * 120, Math.max(10, el * 160), 60); sun.intensity = 0.15 + day * 0.85; hemi.intensity = 0.25 + day * 0.55;
  bulbs.forEach((b) => { b.material.emissiveIntensity = H.night ? 1.4 : 0; });
  Object.keys(houses).forEach((i) => { const o = S.agents.find((a) => a.house === +i); const home = o && o.inside && o.w && o.w.k === 'home'; houses[i].wm.emissiveIntensity = H.night && home ? 0.9 : 0; houses[i].tv.material.emissiveIntensity = home && o.w.sub === 'sofa' ? 0.9 : 0.05; const hs = houses[i]; if (hs.grow > 0 && hs.grow < 1) { hs.grow = Math.min(1, hs.grow + dtR * 0.5); hs.g.scale.set(1, hs.grow, 1); } });
  S.comps.forEach((c) => {
    const o = comps[c.id]; if (!o) return;
    const open = !c.paused; o.fm.color.set(open ? c.color : '#9CA3AF').convertSRGBToLinear(); o.fm.emissiveIntensity = open && (H.night || S.agents.some((a) => a.job === c.id && a.inside)) ? (H.night ? 0.9 : 0.15) : 0;
    const atDesk = S.agents.filter((a) => a.bld === 'c' + c.id && a.inside).length + SUBS.filter((a) => a.comp === c.id && a.root.visible).length; o.screens.forEach((sc, k) => { sc.material.emissiveIntensity = open && k < atDesk ? 0.9 : 0.05; });
    o.bar.visible = !open; o.crane.visible = open && c.done < c.total * 0.7 && !CUT.on;
    if (o.grow > 0 && o.grow < 1) { o.grow = Math.min(1, o.grow + dtR * 0.4); o.g.scale.set(1, o.grow, 1); }
    if (!compLabs[c.id]) { compLabs[c.id] = document.createElement('div'); $('#labels').appendChild(compLabs[c.id]); }
    const n = S.agents.filter((a) => a.bld === 'c' + c.id && a.inside).length + SUBS.filter((a) => a.comp === c.id && a.root.visible).length;
    const np = pend(c); const dot = np ? ' <span style="background:#DC2626;color:#fff;border-radius:8px;padding:0 5px;font-weight:800">⚠ ' + np + '</span>' : '';
    lab(compLabs[c.id], tmpV.set(o.g.position.x, CUT.on ? 7 : o.h + 5.2, o.g.position.z), esc(c.name) + dot + '<small>' + (c.paused ? 'en pause' : n + ' au travail') + '</small>', 'lab bld');
  });
  Object.keys(compLabs).forEach((id) => { if (!S.comps.find((c) => c.id === id)) { compLabs[id].remove(); delete compLabs[id]; } });
  // walls down when zoomed in (Sims-style)
  const wantCut = CUT.mode === 'on' || (CUT.mode === 'auto' && cam.r < 95);
  if (wantCut !== CUT.on) { CUT.on = wantCut; applyCut(); syncCut(); }
  // sub-agents at their desks
  SUBS.forEach((a) => {
    const c = S.comps.find((x) => x.id === a.comp);
    if (a.maint) {
      a.root.visible = h >= 8 && h < 19;
      if (a.root.visible) { a.phase += dtR * 3; const sw = Math.sin(a.phase); a.root.position.x = a.homeX + sw * 1.6; a.root.rotation.y = sw > 0 ? Math.PI / 2 : -Math.PI / 2; a.armR.rotation.x = -1.3 + Math.sin(a.phase * 3) * 0.3; a.armL.rotation.x = -0.9; const sl = Math.abs(Math.cos(a.phase)) * 0.4; a.legL.rotation.x = sl; a.legR.rotation.x = -sl; }
    } else {
      const open = c && !c.paused; const show = open && h >= 9 && h < 17;
      a.root.visible = show;
      if (show) { a.phase += dtR * 7; const ty = Math.sin(a.phase) * 0.12; a.armL.rotation.x = -1.15 + ty; a.armR.rotation.x = -1.15 - ty; }
    }
  });
  // labels for agents
  const I = ideaNow();
  S.agents.forEach((a) => {
    const isSel = S.sel && S.sel.id === a.id;
    if (a.inside && !CUT.on && !isSel) { a.lab.style.display = 'none'; return; }
    const pos = tmpV.copy(a.root.position); pos.y += a.pose === 'lie' ? 1.6 : (a.pose === 'sit' ? 2.9 : 3.4);
    const cls = 'lab' + (isSel ? ' sel' : '') + (I && a.id === 'ideo' ? ' idea' : '');
    const st = shortStatus(a);
    lab(a.lab, pos, esc(a.name) + (st ? '<small>' + st + '</small>' : ''), cls);
  });
  SUBS.forEach((a) => {
    const isSel = S.sel && S.sel.kind === 'sub' && S.sel.id === a.id;
    if (!a.root.visible || (!CUT.on && !isSel)) { a.lab.style.display = 'none'; return; }
    const pos = tmpV.copy(a.root.position); pos.y += 2.9;
    lab(a.lab, pos, esc(a.name) + '<small>' + (a.maint ? 'entretien' : 'sous-agent') + '</small>', 'lab sub' + (isSel ? ' sel' : ''));
  });
  // population wandering the agora
  for (let k = 0; k < POP.length; k++) {
    const q = POP[k]; const p = q.g.position, t = q.tgt; const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.4) { q.wait -= dtR; if (q.wait <= 0) { q.tgt = popRand(); q.wait = 1 + Math.random() * 5; } }
    else { const sp = Math.min(q.spd * dtR, d); p.x += dx / d * sp; p.z += dz / d * sp; const ang = Math.atan2(dx, dz); let da = ang - q.g.rotation.y; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; q.g.rotation.y += da * Math.min(1, dtR * 6); q.g.position.y = Math.abs(Math.sin(now / 150 + k)) * 0.05; }
  }
  if (S.sel && S.sel.kind === 'pop' && POP[S.sel.id]) { const q = POP[S.sel.id]; lab(popLab, tmpV.set(q.g.position.x, 2.6, q.g.position.z), esc(q.a.n) + '<small>' + esc(q.a.g) + '</small>', 'lab pop sel'); } else popLab.style.display = 'none';
  if (S.follow && S.sel && S.sel.kind === 'agent') {
    const a = S.agents.find((q) => q.id === S.sel.id);
    if (a) { const p = a.root.position; cam.target.lerp(tmpV.set(p.x, 0, p.z), Math.min(1, dtR * 3)); applyCam(); }
  }
  if (S.zoomTo) { cam.r += (S.zoomTo - cam.r) * Math.min(1, dtR * 3); if (Math.abs(cam.r - S.zoomTo) < 0.5) S.zoomTo = null; applyCam(); }
  rosT += dtR; if (rosT > 0.5) { rosT = 0; roster(); }
  $('#clock').textContent = stamp() + ' · ' + (H.night ? 'Nuit' : (h < 12 ? 'Matin' : (h < 18 ? 'Après-midi' : 'Soirée')));
  uiT += dtR; if (uiT > 1.5 && S.sel && (S.sel.kind === 'agent' || S.sel.kind === 'place' || S.sel.kind === 'comp' || S.sel.kind === 'pop') && !(document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName))) { uiT = 0; render(); }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
};
const rebuildHeight = (c) => { const o = comps[c.id]; if (!o) return; scene.remove(o.g); pickables.splice(0, pickables.length, ...pickables.filter((p) => !(p.userData.kind === 'comp' && p.userData.id === c.id))); buildComp(c); };
loadState();
S.sel = { kind: 'journal' };
render();
$('#loading').remove();
requestAnimationFrame(frame);
}
